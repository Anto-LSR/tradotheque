import { Component, OnInit, OnDestroy, inject, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, RouterLink, Router } from '@angular/router';
import { DbService } from '../../services/db';
import { AuthService } from '../../services/auth';
import { SeoService } from '../../services/seo';
import { JamViewModeService } from '../../services/jam-view-mode';
import { JamSession, JamParticipant, RepertoireEntry, Instrument, JamSuggestion, JamFixedTune } from '../../models/models';
import { SearchBar } from '../../components/search-bar/search-bar';
import { Observable, Subscription, firstValueFrom, of, BehaviorSubject, combineLatest, Subject } from 'rxjs';
import { take, map, debounceTime, distinctUntilChanged, switchMap as rxSwitchMap } from 'rxjs/operators';
import { JamParticipantListComponent } from '../../components/jam-participant-list/jam-participant-list';
import { JamTuneListComponent } from '../../components/jam-tune-list/jam-tune-list';
import { JamShareModalComponent } from '../../components/jam-share-modal/jam-share-modal';
import { JoinSessionModalComponent } from '../../components/join-session-modal/join-session-modal';
import { JamTuneDetailsModalComponent, TuneDetailsUpdate } from '../../components/jam-tune-details-modal/jam-tune-details-modal';
import { TranslateModule, TranslateService } from '@ngx-translate/core';
import { FormsModule } from '@angular/forms';
import { Tune } from '../../models/models';
import { jsPDF } from 'jspdf';
import { DatePipe } from '@angular/common';
import { SanitizeUrlPipe } from '../../pipes/sanitize-url.pipe';

@Component({
  selector: 'app-jam-session',
  standalone: true,
  imports: [
    CommonModule,
    RouterLink,
    FormsModule,
    JamParticipantListComponent,
    JamTuneListComponent,
    JamShareModalComponent,
    JoinSessionModalComponent,
    JamTuneDetailsModalComponent,
    TranslateModule,
    SearchBar,
    SanitizeUrlPipe
  ],
  templateUrl: './jam-session.html',
})
export class JamSessionComponent implements OnInit, OnDestroy {
  public route = inject(ActivatedRoute);
  private router = inject(Router);
  public db = inject(DbService);
  public auth = inject(AuthService);
  public translate = inject(TranslateService);
  private seo = inject(SeoService);
  private jamViewModeService = inject(JamViewModeService);
  private cdr = inject(ChangeDetectorRef);
  private datePipe = new DatePipe('fr-FR');

  sessionId!: string;
  session$!: Observable<JamSession | undefined>;
  isCreator$!: Observable<boolean>;
  isModerator$!: Observable<boolean>;
  isInvitedMember$!: Observable<boolean>;
  canSuggest$!: Observable<boolean>;
  canModerate$!: Observable<boolean>;
  isBanned = false;
  isMemberInvite = false; // ← NOUVEAU

  participants$ = new BehaviorSubject<JamParticipant[]>([]);
  commonTunes$ = new BehaviorSubject<any[]>([]);
  excludedParticipantKeys = new Set<string>();

  showJoinModal = false;
  showShareModal = false;
  showParticipantsModal = false;
  showTuneDetailsModal = false;
  showYoutubeModal = false;
  currentYoutubeUrl: string | null = null;
  tuneToEdit: JamFixedTune | null = null;

  isRefreshing = false;
  lastRefreshDate: Date | null = null;

  // Mode de vue : 'edit' (mode normal avec toutes les actions) ou 'jam' (vue simplifiée pour jouer)
  viewMode: 'edit' | 'jam' = 'edit';

  onlyEveryoneKnows = false;
  instruments = Object.values(Instrument);

  searchTerm = '';
  searchResults$!: Observable<Tune[]>;
  private searchSubject = new Subject<string>();

  private sub = new Subscription();

  ngOnInit() {
    this.sessionId = this.route.snapshot.paramMap.get('sessionId')!;
    this.isMemberInvite = this.route.snapshot.queryParamMap.get('member') === '1'; // ← NOUVEAU

    const cachedFilters = localStorage.getItem('jam_filters');
    if (cachedFilters) {
      try {
        const filters = JSON.parse(cachedFilters);
        this.onlyEveryoneKnows = !!filters.onlyEveryoneKnows;
        if (filters.excludedParticipantKeys) {
          this.excludedParticipantKeys = new Set(filters.excludedParticipantKeys);
        }
      } catch (e) {}
    }

    // Restaurer le mode de vue depuis localStorage
    const cachedViewMode = localStorage.getItem(`jam_view_mode_${this.sessionId}`);
    if (cachedViewMode === 'jam' || cachedViewMode === 'edit') {
      this.viewMode = cachedViewMode;
    }
    // Notifier le service du mode de vue initial (asynchrone pour éviter NG0100)
    setTimeout(() => this.jamViewModeService.setViewMode(this.viewMode), 0);

    this.session$ = this.db.getJamSession(this.sessionId);

    this.isCreator$ = combineLatest([
      this.session$,
      this.auth.user$
    ]).pipe(
      map(([session, user]) => !!session && !!user && session.createdBy === user.uid)
    );

    this.isModerator$ = combineLatest([
      this.session$,
      this.auth.user$
    ]).pipe(
      map(([session, user]) => !!session && !!user && (session.moderators || []).includes(user.uid))
    );

    this.canModerate$ = combineLatest([
      this.isCreator$,
      this.isModerator$
    ]).pipe(
      map(([isCreator, isModerator]) => isCreator || isModerator)
    );

    this.isInvitedMember$ = combineLatest([this.session$, this.auth.user$]).pipe(
      map(([session, user]) =>
        !!session && !!user && (session.invitedMembers || []).includes(user.uid)
      )
    );

    this.canSuggest$ = combineLatest([this.canModerate$, this.isInvitedMember$]).pipe(
      map(([canModerate, isInvited]) => canModerate || isInvited)
    );

    // Suivre les participants et les morceaux (si fermé) en temps réel
    this.sub.add(
      this.session$.pipe(
        rxSwitchMap(session => {
          if (!session) return of(null);
          const participants = session.participants;
          const userIds = participants.filter(p => p.userId).map(p => p.userId) as string[];

          if (userIds.length === 0) return of(session);

          // On pourrait optimiser en ne récupérant les profils que si nécessaire,
          // mais pour la simplicité on les récupère tous.
          return combineLatest(userIds.map(id => this.db.getUserProfile(id))).pipe(
            map(profiles => {
              const updatedParticipants = participants.map(p => {
                if (!p.userId) return p;
                const profile = profiles.find(pr => pr?.uid === p.userId);
                return {
                  ...p,
                  displayName: profile ? this.auth.getUserDisplayName(profile) : p.displayName
                };
              });
              return { ...session, participants: updatedParticipants };
            })
          );
        })
      ).subscribe(session => {
        if (session) {
          this.seo.updateTags({
            title: session.sessionName || undefined,
            titleKey: session.sessionName ? undefined : 'PAGES.JAM',
            descriptionKey: 'JAM.SUBTITLE',
            url: `/jam/${this.sessionId}`
          });

          // Déterminer si les participants ont changé (pour rafraîchir les morceaux)
          const currentParticipantsJson = JSON.stringify(this.participants$.value);
          const newParticipantsJson = JSON.stringify(session.participants);
          const participantsChanged = currentParticipantsJson !== newParticipantsJson;

          this.participants$.next(session.participants);
          this.checkUserInSession(session);

          if (session.isClosed) {
            this.updateCommonTunesFromFixed(session);
          } else if (participantsChanged) {
            this.refreshTunes();
          }
        }
      })
    );

    // Recherche de morceaux
    this.searchResults$ = this.searchSubject.pipe(
      debounceTime(300),
      distinctUntilChanged(),
      rxSwitchMap(term => term.length >= 2 ? this.db.searchTunes(term) : of([]))
    );
  }

  ngOnDestroy() {
    this.sub.unsubscribe();
    // Réinitialiser le mode de vue lors de la sortie de la page
    this.jamViewModeService.setViewMode(null);
  }

  onSearch(term: string) {
    this.searchSubject.next(term);
  }

  async addTune(tune: Tune) {
    this.searchTerm = '';
    this.searchSubject.next('');
    try {
      await this.db.addTuneToJamSession(this.sessionId, { id: tune.id, name: tune.name });
    } catch (e) {
      console.error(e);
      alert("Erreur lors de l'ajout du morceau.");
    }
  }

  async removeTune(tuneId: string) {
    try {
      await this.db.removeTuneFromJamSession(this.sessionId, tuneId);
    } catch (e) {
      console.error(e);
      alert("Erreur lors de la suppression du morceau.");
    }
  }

  private updateCommonTunesFromFixed(session: JamSession) {
    const sortedTunes = (session.fixedTunes || [])
      .map(t => ({
        id: t.id,
        name: t.name,
        // Inclure les informations spécifiques aux sessions fermées
        key: (t as any).key,
        note: (t as any).note,
        referenceVersionId: (t as any).referenceVersionId,
        referenceVersionInfo: (t as any).referenceVersionInfo,
        // Champs de calcul conservés pour l'affichage unifié
        count: null,
        ratio: 1,
        knownBy: []
      }))
      .sort((a, b) => a.name.localeCompare(b.name));
    this.commonTunes$.next(sortedTunes);
    this.refreshTunes();
  }

  async checkUserInSession(session: JamSession) {
    const user = await firstValueFrom(this.auth.user$);
    const storedGuestName = localStorage.getItem(`jam_guest_${this.sessionId}`);

    // Vérifier si l'utilisateur est banni
    if (user && (session.bannedUsers || []).includes(user.uid)) {
      this.isBanned = true;
      return;
    }

    const isInSession = session.participants.some(p =>
      (user && p.userId === user.uid) || (storedGuestName && p.displayName === storedGuestName && p.userId === null)
    );

    if (!isInSession && !session.isClosed) {
      if (user) {
        // Rejoindre normalement — inchangé
        const profile = await firstValueFrom(this.auth.profile$);
        let instrument = '';
        const cachedGuestInfo = localStorage.getItem('jam_guest_info');
        if (cachedGuestInfo) {
          try { instrument = JSON.parse(cachedGuestInfo).instrument || ''; } catch(e) {}
        }
        await this.db.joinJamSession(this.sessionId, {
          userId: user.uid,
          displayName: this.auth.getUserDisplayName(profile),
          joinedAt: new Date(),
          instrument
        });
      } else if (this.isMemberInvite) {
        // Non connecté + ?member=1 sur session ouverte → login avec redirectUrl
        this.router.navigate(['/auth'], {
          queryParams: { redirectUrl: `/jam/${this.sessionId}?member=1` }
        });
      } else if (!this.showJoinModal) {
        // Non connecté sans invitation → modale guest inchangée
        this.showJoinModal = true;
      }
    } else if (session.isClosed && this.isMemberInvite && user) {
      const isAlreadyParticipant = session.participants.some(p => p.userId === user.uid);
      const isAlreadyInvited = (session.invitedMembers || []).includes(user.uid);

      // Ne rien faire si déjà participant ET déjà invité
      if (isAlreadyParticipant && isAlreadyInvited) return;

      const profile = await firstValueFrom(this.auth.profile$);
      await this.db.joinAsInvitedMember(this.sessionId, {
        userId: user.uid,
        displayName: this.auth.getUserDisplayName(profile),
        joinedAt: new Date(),
        instrument: ''
      });

    } else if (session.isClosed && this.isMemberInvite && !user) {
      this.router.navigate(['/auth'], {
        queryParams: { redirectUrl: `/jam/${this.sessionId}?member=1` }
      });
    }
    // Sinon (session fermée, pas de ?member=1) : consultation simple, comportement inchangé
  }

  async onGuestJoin(data: {displayName: string, instrument: string}) {
    this.showJoinModal = false;
    const { displayName, instrument } = data;
    localStorage.setItem(`jam_guest_${this.sessionId}`, displayName);
    const guestInfo = { displayName, instrument };
    localStorage.setItem('jam_guest_info', JSON.stringify(guestInfo));
    await this.db.joinJamSession(this.sessionId, {
      userId: null,
      displayName,
      joinedAt: new Date(),
      instrument
    });
  }

  async onUpdateParticipantInstrument(p: JamParticipant, instrument: string) {
    const guestInfo = { displayName: p.displayName, instrument };
    localStorage.setItem('jam_guest_info', JSON.stringify(guestInfo));
    await this.db.updateJamParticipantInstrument(this.sessionId, p, instrument);
  }

  async refreshTunes() {
    const session = await firstValueFrom(this.session$);
    if (!session) return;

    this.isRefreshing = true;
    try {
      const participants = this.participants$.value;

      // Filtrer les participants exclus
      const filteredParticipants = participants.filter(p => {
        const key = p.userId || p.displayName;
        return !this.excludedParticipantKeys.has(key);
      });

      const userIds = filteredParticipants.map(p => p.userId).filter(id => id !== null) as string[];

      if (userIds.length === 0) {
        this.commonTunes$.next([]);
        this.lastRefreshDate = new Date();
        return;
      }

      const repertoires = await this.db.getRepertoiresForUsers(userIds);
      const profiles = await Promise.all(userIds.map(id => this.db.getUserProfile(id).pipe(take(1)).toPromise()));

      const userMap = new Map<string, string>();
      participants.forEach(p => {
        if (p.userId) {
          const profile = profiles.find(pr => pr?.uid === p.userId);
          userMap.set(p.userId, profile ? this.auth.getUserDisplayName(profile) : p.displayName);
        }
      });

      const tuneDetails: Record<string, { name: string, count: number, knownBy: { userId?: string, displayName: string, instruments: string[] }[] }> = {};

      // Initialiser avec les fixedTunes si la session est fermée
      if (session.isClosed && session.fixedTunes) {
        session.fixedTunes.forEach(t => {
          tuneDetails[t.id] = { name: t.name, count: 0, knownBy: [] };
        });
      }

      repertoires.forEach((rep, userId) => {
        const displayName = userMap.get(userId) || 'Anonyme';
        const participant = participants.find(p => p.userId === userId);
        const selectedInstrument = participant?.instrument;

        rep.forEach(entry => {
          // Vérification de l'instrument si spécifié
          const knowsWithInstrument = !selectedInstrument ||
                                      (entry.instruments && entry.instruments.includes(selectedInstrument));

          if (!knowsWithInstrument) return;

          if (session.isClosed) {
            if (tuneDetails[entry.tuneId]) {
              tuneDetails[entry.tuneId].count++;
              tuneDetails[entry.tuneId].knownBy.push({
                userId,
                displayName,
                instruments: entry.instruments || []
              });
            }
          } else {
            if (!tuneDetails[entry.tuneId]) {
              tuneDetails[entry.tuneId] = { name: entry.tuneName, count: 0, knownBy: [] };
            }
            tuneDetails[entry.tuneId].count++;
            tuneDetails[entry.tuneId].knownBy.push({
              userId,
              displayName,
              instruments: entry.instruments || []
            });
          }
        });
      });

      const totalParticipants = userIds.length;
      // Construire la liste finale en préservant, pour les sessions fermées,
      // les métadonnées (key, note, referenceVersion*) définies par les modérateurs.
      const fixed = (session.fixedTunes || []) as any[];
      let sortedTunes = Object.entries(tuneDetails)
        .map(([id, data]) => {
          const base = {
            id,
            name: data.name,
            count: data.count,
            ratio: totalParticipants > 0 ? data.count / totalParticipants : 0,
            knownBy: data.knownBy
          } as any;

          if (session.isClosed) {
            const src = fixed.find(t => t.id === id) || {};
            return {
              ...base,
              key: src.key,
              note: src.note,
              referenceVersionId: src.referenceVersionId,
              referenceVersionInfo: src.referenceVersionInfo,
            };
          }

          return base;
        });

      // Filtre "Tout le monde connaît"
      if (this.onlyEveryoneKnows) {
        sortedTunes = sortedTunes.filter(t => t.count === totalParticipants);
      }

      if (session.isClosed) {
        sortedTunes.sort((a, b) => a.name.localeCompare(b.name));
      } else {
        sortedTunes = sortedTunes
          .filter(t => t.count > 0)
          .sort((a, b) => b.ratio - a.ratio || a.name.localeCompare(b.name));
      }

      this.commonTunes$.next(sortedTunes);
      this.lastRefreshDate = new Date();
    } catch (e) {
      console.error(e);
    } finally {
      this.isRefreshing = false;
    }
  }

  updateFilters() {
    const filters = {
      onlyEveryoneKnows: this.onlyEveryoneKnows,
      excludedParticipantKeys: Array.from(this.excludedParticipantKeys)
    };
    localStorage.setItem('jam_filters', JSON.stringify(filters));
    this.refreshTunes();
  }

  toggleParticipantFilter(p: JamParticipant) {
    const key = p.userId || p.displayName;
    if (this.excludedParticipantKeys.has(key)) {
      this.excludedParticipantKeys.delete(key);
    } else {
      this.excludedParticipantKeys.add(key);
    }
    this.updateFilters();
  }

  async toggleModeration(userId: string) {
    const session = await firstValueFrom(this.session$);
    if (!session) return;
    const isMod = (session.moderators || []).includes(userId);
    if (isMod) {
      await this.db.removeModerator(this.sessionId, userId);
    } else {
      await this.db.addModerator(this.sessionId, userId);
    }
  }

  async banParticipant(participant: JamParticipant) {
    if (!participant.userId) return;

    let displayName = participant.displayName;
    const profile = await firstValueFrom(this.db.getUserProfile(participant.userId).pipe(take(1)));
    if (profile) {
      displayName = this.auth.getUserDisplayName(profile);
    }

    const confirmMessage = this.translate.instant('JAM.BAN_CONFIRM', { name: displayName });
    if (confirm(confirmMessage)) {
      await this.db.banUser(this.sessionId, participant.userId);
    }
  }

  async toggleSaveSession(currentSavedState: boolean) {
    try {
      await this.db.toggleSaveJamSession(this.sessionId, !currentSavedState);
    } catch (e) {
      console.error(e);
      alert("Erreur lors de la sauvegarde de la session.");
    }
  }

  exportSetlist(sessionName: string | undefined) {
    const tunes = this.commonTunes$.value;
    if (!tunes || tunes.length === 0) return;

    const doc = new jsPDF();
    const title = sessionName || this.translate.instant('JAM.SETLIST_TITLE');
    const dateStr = this.datePipe.transform(new Date(), 'dd/MM/yyyy HH:mm') || '';
    const generatedStr = this.translate.instant('JAM.SETLIST_GENERATED');

    // Titre
    doc.setFontSize(22);
    doc.setFont('helvetica', 'bold');
    doc.text(title, 20, 20);

    // Date
    doc.setFontSize(12);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(100);
    doc.text(dateStr, 20, 30);

    // Liste des morceaux
    doc.setFontSize(14);
    doc.setTextColor(0);
    let y = 45;
    tunes.forEach((tune, index) => {
      if (y > 270) {
        doc.addPage();
        y = 20;
      }
      doc.text(`${index + 1}. ${tune.name}`, 20, y);
      y += 10;
    });

    // Pied de page
    const pageCount = (doc as any).internal.getNumberOfPages();
    for (let i = 1; i <= pageCount; i++) {
      doc.setPage(i);
      doc.setFontSize(10);
      doc.setTextColor(150);
      doc.text(generatedStr, 20, 285);
      doc.text(`${i} / ${pageCount}`, 190, 285, { align: 'right' });
    }

    const fileNameDate = this.datePipe.transform(new Date(), 'yyyy-MM-dd') || '';
    const safeSessionName = (sessionName || 'setlist').replace(/[^a-z0-9]/gi, '_').toLowerCase();
    doc.save(`setlist-${safeSessionName}-${fileNameDate}.pdf`);
  }

  pendingSuggestions(session: JamSession): JamSuggestion[] {
    return (session.suggestions || []).filter(s => s.status === 'pending');
  }

  async onSuggestTune(tune: { id: string; name: string }): Promise<void> {
    const user = await firstValueFrom(this.auth.user$);
    if (!user || !this.sessionId) return;
    await this.db.suggestTune(this.sessionId, tune, {
      uid: user.uid,
      displayName: user.displayName ?? 'Anonyme'
    });
  }

  async onAcceptSuggestion(suggestion: JamSuggestion): Promise<void> {
    if (!this.sessionId) return;
    await this.db.acceptSuggestion(this.sessionId, suggestion);
  }

  async onRejectSuggestion(suggestion: JamSuggestion): Promise<void> {
    if (!this.sessionId) return;
    await this.db.rejectSuggestion(this.sessionId, suggestion);
  }

  async onInviteParticipant(participant: JamParticipant): Promise<void> {
    if (!this.sessionId || !participant.userId) return;
    await this.db.inviteParticipant(this.sessionId, participant.userId);
  }

  // Ouvrir la modale d'édition des détails d'un morceau
  openTuneDetailsModal(tune: JamFixedTune) {
    this.tuneToEdit = tune;
    this.showTuneDetailsModal = true;
  }

  // Fermer la modale d'édition des détails
  closeTuneDetailsModal() {
    this.showTuneDetailsModal = false;
    this.tuneToEdit = null;
  }

  // Sauvegarder les détails d'un morceau
  async saveTuneDetails(details: TuneDetailsUpdate) {
    if (!this.tuneToEdit) return;

    try {
      await this.db.updateJamTuneDetails(this.sessionId, this.tuneToEdit.id, details as any);
      this.closeTuneDetailsModal();
      // Forcer le rechargement pour afficher les versions de référence
      await this.refreshTunes();
    } catch (e) {
      console.error(e);
      alert("Erreur lors de l'enregistrement des détails du morceau.");
    }
  }

  // Lecture de la version de référence (YouTube): affiche la vidéo dans une modal iframe
  async onPlayReference(tune: { referenceVersionId?: string; referenceVersionInfo?: { id: string; mediaType: string } }) {
    try {
      // Essayer d'abord referenceVersionId, puis referenceVersionInfo.id en fallback
      const versionId = tune?.referenceVersionId || tune?.referenceVersionInfo?.id;
      if (!versionId) return;
      const version = await firstValueFrom(this.db.getVersionById(versionId));
      if (version && version.mediaType === 'youtube' && version.youtubeUrl) {
        this.currentYoutubeUrl = this.getYoutubeEmbedUrl(version.youtubeUrl);
        this.showYoutubeModal = true;
        // Forcer la détection de changements pour afficher la modale immédiatement
        this.cdr.detectChanges();
      } else if (version && version.tuneId) {
        // Fallback: ouvrir la page du morceau si ce n'est pas une vidéo YouTube
        this.router.navigate(['/tune', version.tuneId]);
      }
    } catch (e) {
      console.error('Error opening reference version', e);
    }
  }

  // Convertir une URL YouTube standard en URL d'embed
  getYoutubeEmbedUrl(url: string): string {
    // Extraire l'ID de la vidéo depuis différents formats d'URL YouTube
    let videoId = '';

    // Format: https://www.youtube.com/watch?v=VIDEO_ID
    // Format: https://m.youtube.com/watch?v=VIDEO_ID
    const watchMatch = url.match(/[?&]v=([^&]+)/);
    if (watchMatch) {
      videoId = watchMatch[1];
    }

    // Format: https://youtu.be/VIDEO_ID
    const shortMatch = url.match(/youtu\.be\/([^?&]+)/);
    if (shortMatch) {
      videoId = shortMatch[1];
    }

    // Format: https://www.youtube.com/embed/VIDEO_ID
    const embedMatch = url.match(/youtube\.com\/embed\/([^?&]+)/);
    if (embedMatch) {
      videoId = embedMatch[1];
    }

    return `https://www.youtube.com/embed/${videoId}`;
  }

  // Fermer la modal YouTube
  closeYoutubeModal() {
    this.showYoutubeModal = false;
    this.currentYoutubeUrl = null;
  }

  trackById(index: number, item: any): string {
    return item.id || index.toString();
  }

  // Basculer entre mode édition et mode vue jam
  toggleViewMode() {
    this.viewMode = this.viewMode === 'edit' ? 'jam' : 'edit';
    localStorage.setItem(`jam_view_mode_${this.sessionId}`, this.viewMode);
    // Notifier le service du changement de mode
    this.jamViewModeService.setViewMode(this.viewMode);
  }
}

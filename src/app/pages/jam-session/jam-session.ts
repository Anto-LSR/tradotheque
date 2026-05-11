import { Component, OnInit, OnDestroy, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { DbService } from '../../services/db';
import { AuthService } from '../../services/auth';
import { JamSession, JamParticipant, RepertoireEntry } from '../../models/models';
import { Observable, Subscription, firstValueFrom, of, BehaviorSubject, combineLatest, Subject } from 'rxjs';
import { take, map, debounceTime, distinctUntilChanged, switchMap as rxSwitchMap } from 'rxjs/operators';
import { JamParticipantListComponent } from '../../components/jam-participant-list/jam-participant-list';
import { JamTuneListComponent } from '../../components/jam-tune-list/jam-tune-list';
import { JamShareModalComponent } from '../../components/jam-share-modal/jam-share-modal';
import { JoinSessionModalComponent } from '../../components/join-session-modal/join-session-modal';
import { TranslateModule } from '@ngx-translate/core';
import { FormsModule } from '@angular/forms';
import { Tune } from '../../models/models';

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
    TranslateModule
  ],
  templateUrl: './jam-session.html',
})
export class JamSessionComponent implements OnInit, OnDestroy {
  private route = inject(ActivatedRoute);
  private db = inject(DbService);
  private auth = inject(AuthService);

  sessionId!: string;
  session$!: Observable<JamSession | undefined>;
  isCreator$!: Observable<boolean>;

  participants$ = new BehaviorSubject<JamParticipant[]>([]);
  commonTunes$ = new BehaviorSubject<any[]>([]);

  showJoinModal = false;
  showShareModal = false;

  isRefreshing = false;
  lastRefreshDate: Date | null = null;

  searchTerm = '';
  searchResults$!: Observable<Tune[]>;
  private searchSubject = new Subject<string>();

  private sub = new Subscription();

  ngOnInit() {
    this.sessionId = this.route.snapshot.paramMap.get('sessionId')!;

    this.session$ = this.db.getJamSession(this.sessionId);

    this.isCreator$ = combineLatest([
      this.session$,
      this.auth.user$
    ]).pipe(
      map(([session, user]) => !!session && !!user && session.createdBy === user.uid)
    );

    // Suivre les participants et les morceaux (si fermé) en temps réel
    this.sub.add(
      this.session$.subscribe(session => {
        if (session) {
          this.participants$.next(session.participants);
          this.checkUserInSession(session);
          if (session.isClosed) {
            this.updateCommonTunesFromFixed(session);
          }
        }
      })
    );

    // Premier rafraîchissement pour les sessions non fermées
    this.sub.add(
      combineLatest([this.session$, this.participants$]).pipe(take(2)).subscribe(([session, participants]) => {
        if (session && !session.isClosed && participants.length > 0) {
          this.refreshTunes();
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

    const isInSession = session.participants.some(p =>
      (user && p.userId === user.uid) || (storedGuestName && p.displayName === storedGuestName && p.userId === null)
    );

    if (!isInSession && !session.isClosed) {
      if (user) {
        await this.db.joinJamSession(this.sessionId, {
          userId: user.uid,
          displayName: user.displayName || 'Anonyme',
          joinedAt: new Date()
        });
      } else if (!this.showJoinModal) {
        this.showJoinModal = true;
      }
    }
  }

  async onGuestJoin(displayName: string) {
    this.showJoinModal = false;
    localStorage.setItem(`jam_guest_${this.sessionId}`, displayName);
    await this.db.joinJamSession(this.sessionId, {
      userId: null,
      displayName,
      joinedAt: new Date()
    });
  }

  async refreshTunes() {
    const session = await firstValueFrom(this.session$);
    if (!session) return;

    this.isRefreshing = true;
    try {
      const participants = this.participants$.value;
      const userIds = participants.map(p => p.userId).filter(id => id !== null) as string[];

      if (userIds.length === 0) {
        this.commonTunes$.next([]);
        this.lastRefreshDate = new Date();
        return;
      }

      const repertoires = await this.db.getRepertoiresForUsers(userIds);

      const userMap = new Map<string, string>();
      participants.forEach(p => {
        if (p.userId) userMap.set(p.userId, p.displayName);
      });

      const tuneDetails: Record<string, { name: string, count: number, knownBy: { displayName: string, instruments: string[] }[] }> = {};

      // Initialiser avec les fixedTunes si la session est fermée
      if (session.isClosed && session.fixedTunes) {
        session.fixedTunes.forEach(t => {
          tuneDetails[t.id] = { name: t.name, count: 0, knownBy: [] };
        });
      }

      repertoires.forEach((rep, index) => {
        const userId = userIds[index];
        const displayName = userMap.get(userId) || 'Anonyme';

        rep.forEach(entry => {
          if (session.isClosed) {
            if (tuneDetails[entry.tuneId]) {
              tuneDetails[entry.tuneId].count++;
              tuneDetails[entry.tuneId].knownBy.push({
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
              displayName,
              instruments: entry.instruments || []
            });
          }
        });
      });

      const totalParticipants = userIds.length;
      let sortedTunes = Object.entries(tuneDetails)
        .map(([id, data]) => ({
          id,
          name: data.name,
          count: data.count,
          ratio: data.count / totalParticipants,
          knownBy: data.knownBy
        }));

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

  async toggleSaveSession(currentSavedState: boolean) {
    try {
      await this.db.toggleSaveJamSession(this.sessionId, !currentSavedState);
    } catch (e) {
      console.error(e);
      alert("Erreur lors de la sauvegarde de la session.");
    }
  }
}

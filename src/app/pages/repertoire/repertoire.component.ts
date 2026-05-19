import { Component, OnInit, OnDestroy, inject, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { TranslateModule } from '@ngx-translate/core';
import { DbService } from '../../services/db';
import { AuthService } from '../../services/auth';
import { RepertoireModalService } from '../../services/repertoire-modal.service';
import { RepertoireEntry, UserProfile } from '../../models/models';
import { Observable, of, Subject, switchMap, map } from 'rxjs';
import { takeUntil, take } from 'rxjs/operators';

import { DatePickerDirective } from '../../directives/date-picker.directive';
import { CommonTunesComponent } from '../../components/common-tunes/common-tunes';

@Component({
  selector: 'app-repertoire',
  standalone: true,
  imports: [CommonModule, TranslateModule, RouterLink, FormsModule, DatePickerDirective, CommonTunesComponent],
  templateUrl: './repertoire.component.html'
})
export class RepertoireComponent implements OnInit, OnDestroy {
  profile$: Observable<UserProfile | undefined> = of(undefined);
  learnedTunes: RepertoireEntry[] = [];
  toLearnTunes: RepertoireEntry[] = [];
  filteredLearned: RepertoireEntry[] = [];
  filteredToLearn: RepertoireEntry[] = [];
  searchQuery = '';
  practicingId: string | null = null;
  isOwner = false;
  currentUser: any = null;
  commonTuneIds: Set<string> = new Set();
  sharePanelOpen = false;
  generatingLink = false;
  copied = false;
  shareUrl = '';

  private destroy$ = new Subject<void>();
  private route = inject(ActivatedRoute);
  private db = inject(DbService);
  private auth = inject(AuthService);
  private modalService = inject(RepertoireModalService);
  private cdr = inject(ChangeDetectorRef);

  ngOnInit(): void {
    const userId = this.route.snapshot.paramMap.get('userId')!;

    this.auth.user$.pipe(takeUntil(this.destroy$)).subscribe(user => {
      this.currentUser = user;
      this.isOwner = user?.uid === userId;
      this.cdr.markForCheck();
    });

    this.profile$ = this.db.getUserProfile(userId);

    this.auth.user$.pipe(
      takeUntil(this.destroy$),
      switchMap(user => {
        if (user && user.uid !== userId) {
          return this.db.getRepertoire(user.uid);
        }
        return of([]);
      })
    ).subscribe(myEntries => {
      const learned = myEntries.filter(e => (e.status ?? 'learned') === 'learned');
      this.commonTuneIds = new Set(learned.map(e => e.tuneId));
      this.cdr.markForCheck();
    });

    this.profile$.pipe(takeUntil(this.destroy$)).subscribe(profile => {
      if (profile?.shareToken) {
        this.shareUrl = `${window.location.origin}/repertoire/share/${profile.shareToken}`;
      } else {
        this.shareUrl = '';
      }
      this.cdr.markForCheck();
    });

    this.db.getRepertoire(userId).pipe(takeUntil(this.destroy$)).subscribe(entries => {
      this.learnedTunes = entries.filter(e => (e.status ?? 'learned') === 'learned');
      this.toLearnTunes = entries.filter(e => e.status === 'to_learn');
      this.onSearch();
      this.cdr.markForCheck();
    });
  }

  // Utilisé par le template pour forcer un rafraîchissement si nécessaire
  // Bien que l'abonnement ci-dessus devrait suffire si DbService émet les nouvelles données
  refreshData(): void {
    const userId = this.route.snapshot.paramMap.get('userId')!;
    this.db.getRepertoire(userId).pipe(take(1)).subscribe(entries => {
      this.learnedTunes = entries.filter(e => (e.status ?? 'learned') === 'learned');
      this.toLearnTunes = entries.filter(e => e.status === 'to_learn');
      this.onSearch();
      this.cdr.markForCheck();
    });
  }

  onSearch(): void {
    const q = this.searchQuery.toLowerCase().trim();
    if (!q) {
      this.filteredLearned = this.learnedTunes;
      this.filteredToLearn = this.toLearnTunes;
      return;
    }
    this.filteredLearned = this.learnedTunes.filter(e =>
      e.tuneName.toLowerCase().includes(q)
    );
    this.filteredToLearn = this.toLearnTunes.filter(e =>
      e.tuneName.toLowerCase().includes(q)
    );
  }

  clearSearch(): void {
    this.searchQuery = '';
    this.onSearch();
  }

  async markAsLearned(entry: RepertoireEntry): Promise<void> {
    if (!this.currentUser || this.practicingId) return;

    const instruments = await this.modalService.open(entry.tuneId, entry.tuneName, entry.instruments ?? []);
    if (instruments === null) return; // Annulé

    this.practicingId = entry.id;
    this.cdr.markForCheck();
    try {
      await this.db.setRepertoireStatus(
        this.currentUser.uid,
        entry.tuneId,
        entry.tuneName,
        'learned',
        instruments
      );
      // Forcer le rafraîchissement car getRepertoire (from getRepertoireDoc) n'est pas forcément temps réel
      this.refreshData();
    } finally {
      this.practicingId = null;
      this.cdr.markForCheck();
    }
  }

  async markAsPracticed(entry: RepertoireEntry, date: Date = new Date()): Promise<void> {
    if (!this.currentUser || this.practicingId) return;
    this.practicingId = entry.id;
    try {
      await this.db.markAsPracticed(this.currentUser.uid, entry.tuneId, date);

      // Mettre à jour localement dans les deux listes possibles
      const learnedIdx = this.learnedTunes.findIndex(e => e.id === entry.id);
      if (learnedIdx !== -1) {
        this.learnedTunes[learnedIdx] = { ...this.learnedTunes[learnedIdx], lastPracticedAt: date };
      }

      const toLearnIdx = this.toLearnTunes.findIndex(e => e.id === entry.id);
      if (toLearnIdx !== -1) {
        this.toLearnTunes[toLearnIdx] = { ...this.toLearnTunes[toLearnIdx], lastPracticedAt: date };
      }

      this.onSearch(); // rafraîchir les listes filtrées
    } finally {
      this.practicingId = null;
      this.cdr.markForCheck();
    }
  }

  onDateSelected(date: Date, entry: RepertoireEntry): void {
    this.markAsPracticed(entry, date);
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  openSharePanel(): void {
    this.sharePanelOpen = !this.sharePanelOpen;
    this.cdr.markForCheck();
  }

  async generateLink(): Promise<void> {
    const userId = this.route.snapshot.paramMap.get('userId')!;
    this.generatingLink = true;
    this.cdr.markForCheck();
    try {
      const token = await this.db.generateShareToken(userId);
      this.shareUrl = `${window.location.origin}/repertoire/share/${token}`;
      // On rafraîchit le profil dans le cache/cache stream
      this.profile$ = this.db.getUserProfile(userId);
      this.cdr.markForCheck();
    } finally {
      this.generatingLink = false;
      this.cdr.markForCheck();
    }
  }

  async copyLink(): Promise<void> {
    await navigator.clipboard.writeText(this.shareUrl);
    this.copied = true;
    this.cdr.markForCheck();
    setTimeout(() => {
      this.copied = false;
      this.cdr.markForCheck();
    }, 2000);
  }

  async revokeLink(): Promise<void> {
    const userId = this.route.snapshot.paramMap.get('userId')!;
    await this.db.revokeShareToken(userId);
    this.shareUrl = '';
    this.profile$ = this.db.getUserProfile(userId);
    this.cdr.markForCheck();
  }
}

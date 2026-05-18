import { Component, OnInit, OnDestroy, inject, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { TranslateModule } from '@ngx-translate/core';
import { DbService } from '../../services/db';
import { AuthService } from '../../services/auth';
import { RepertoireEntry, UserProfile } from '../../models/models';
import { Observable, of, Subject } from 'rxjs';
import { takeUntil } from 'rxjs/operators';

@Component({
  selector: 'app-repertoire',
  standalone: true,
  imports: [CommonModule, TranslateModule, RouterLink],
  templateUrl: './repertoire.component.html'
})
export class RepertoireComponent implements OnInit, OnDestroy {
  profile$: Observable<UserProfile | undefined> = of(undefined);
  learnedTunes: RepertoireEntry[] = [];
  toLearnTunes: RepertoireEntry[] = [];
  isOwner = false;
  sharePanelOpen = false;
  generatingLink = false;
  copied = false;
  shareUrl = '';

  private destroy$ = new Subject<void>();
  private route = inject(ActivatedRoute);
  private db = inject(DbService);
  private auth = inject(AuthService);
  private cdr = inject(ChangeDetectorRef);

  ngOnInit(): void {
    const userId = this.route.snapshot.paramMap.get('userId')!;

    this.auth.user$.pipe(takeUntil(this.destroy$)).subscribe(user => {
      this.isOwner = user?.uid === userId;
      this.cdr.markForCheck();
    });

    this.profile$ = this.db.getUserProfile(userId);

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
      this.cdr.markForCheck();
    });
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

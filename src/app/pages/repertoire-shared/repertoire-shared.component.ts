import { Component, OnInit, OnDestroy, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { TranslateModule } from '@ngx-translate/core';
import { DbService } from '../../services/db';
import { RepertoireEntry, UserProfile } from '../../models/models';
import { Subject } from 'rxjs';
import { takeUntil } from 'rxjs/operators';

@Component({
  selector: 'app-repertoire-shared',
  standalone: true,
  imports: [CommonModule, TranslateModule, RouterLink],
  templateUrl: './repertoire-shared.component.html'
})
export class RepertoireSharedComponent implements OnInit, OnDestroy {
  profile: UserProfile | null = null;
  learnedTunes: RepertoireEntry[] = [];
  loading = true;
  error = false;

  private destroy$ = new Subject<void>();
  private route = inject(ActivatedRoute);
  private db = inject(DbService);

  async ngOnInit(): Promise<void> {
    const token = this.route.snapshot.paramMap.get('token')!;

    try {
      this.profile = await this.db.getUserByShareToken(token);
      if (!this.profile) {
        this.error = true;
        this.loading = false;
        return;
      }

      this.db.getRepertoire(this.profile.uid).pipe(takeUntil(this.destroy$)).subscribe(entries => {
        this.learnedTunes = entries.filter(e => (e.status ?? 'learned') === 'learned');
        this.loading = false;
      });
    } catch (err) {
      console.error(err);
      this.error = true;
      this.loading = false;
    }
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }
}

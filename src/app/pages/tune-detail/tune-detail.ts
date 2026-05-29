import { Component, inject, OnInit, OnDestroy, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { DbService } from '../../services/db';
import { AuthService } from '../../services/auth';
import { SeoService } from '../../services/seo';
import { Tune, Version, Instrument, TUNINGS } from '../../models/models';
import { Observable, switchMap, map, of, combineLatest, BehaviorSubject, tap, shareReplay } from 'rxjs';
import { VersionCard } from '../../components/version-card/version-card';
import { EmptyStateComponent } from '../../components/empty-state/empty-state';
import { KnowTuneButtonComponent } from '../../components/know-tune-button/know-tune-button';
import { AddVersionActionComponent } from '../../components/add-version-banner/add-version-action';

import { TranslateModule } from '@ngx-translate/core';

export interface FilterOption {
  value: string;
  count: number;
}

@Component({
  selector: 'app-tune-detail',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink, VersionCard, EmptyStateComponent, TranslateModule, KnowTuneButtonComponent, AddVersionActionComponent],
  templateUrl: './tune-detail.html',
  styleUrl: './tune-detail.css',
})
export class TuneDetailComponent implements OnInit, OnDestroy {
  private route = inject(ActivatedRoute);
  private db = inject(DbService);
  private seo = inject(SeoService);
  private auth = inject(AuthService);
  private cdr = inject(ChangeDetectorRef);

  tune$!: Observable<Tune | undefined>;
  versions: Version[] = [];
  likedVersionIds: Set<string> = new Set();
  currentUser: any = null;

  versions$!: Observable<Version[]>;
  filteredVersions$!: Observable<Version[]>;

  availableInstruments$!: Observable<FilterOption[]>;
  availableTunings$!: Observable<FilterOption[]>;

  selectedInstrument$ = new BehaviorSubject<string | null>(null);
  selectedTuning$ = new BehaviorSubject<string | null>(null);

  // Tunearch
  isEditingTunearch = false;
  tunearchUrlInput = '';
  isSavingTunearch = false;

  startEditingTunearch(currentUrl: string | undefined) {
    this.tunearchUrlInput = currentUrl || '';
    this.isEditingTunearch = true;
  }

  cancelEditingTunearch() {
    this.isEditingTunearch = false;
  }

  async saveTunearch(tuneId: string) {
    if (this.tunearchUrlInput && !this.tunearchUrlInput.startsWith('https://tunearch.org/')) {
      // Simple validation
      return;
    }

    this.isSavingTunearch = true;
    try {
      await this.db.updateTune(tuneId, { tunearchUrl: this.tunearchUrlInput });
      this.isEditingTunearch = false;
    } catch (err) {
      console.error('Error updating Tunearch URL:', err);
    } finally {
      this.isSavingTunearch = false;
      this.cdr.detectChanges();
    }
  }

  ngOnInit() {
    this.auth.user$.subscribe(user => {
      this.currentUser = user;
      this.loadLikes();
    });

    this.tune$ = this.route.paramMap.pipe(
      switchMap(params => {
        const id = params.get('id');
        return id ? this.db.getTuneById(id) : of(undefined);
      }),
      tap(tune => {
        if (tune) {
          const url = `/tune/${tune.id}`;
          this.seo.updateTags({
            titleKey: 'PAGES.TUNE_DETAIL',
            descriptionKey: 'TUNE_DETAIL.DESCRIPTION_SEO',
            titleParams: {
              name: tune.name,
              aliases: tune.aliases?.join(', ') || ''
            },
            url: url
          });

          this.seo.setJsonLd({
            "@context": "https://schema.org",
            "@type": "MusicComposition",
            "name": tune.name,
            "alternateName": tune.aliases || [],
            "url": `https://sallysgarden.net${url}`
          });
        }
      })
    );

    this.versions$ = this.route.paramMap.pipe(
      switchMap(params => {
        const id = params.get('id');
        return id ? this.db.getVersionsByTune(id) : of([]);
      }),
      tap(versions => {
        this.versions = versions;
        this.loadLikes();
      }),
      shareReplay(1)
    );

    this.availableInstruments$ = this.versions$.pipe(
      map(versions => {
        const counts = versions.reduce((acc, v) => {
          acc[v.instrument] = (acc[v.instrument] || 0) + 1;
          return acc;
        }, {} as Record<string, number>);

        return Object.entries(counts).map(([value, count]) => ({ value, count }))
          .sort((a, b) => b.count - a.count);
      })
    );

    this.availableTunings$ = combineLatest([
      this.versions$,
      this.selectedInstrument$
    ]).pipe(
      map(([versions, selectedInstrument]) => {
        if (!selectedInstrument) return [];

        const counts = versions
          .filter(v => v.instrument === selectedInstrument)
          .reduce((acc, v) => {
            acc[v.tuning] = (acc[v.tuning] || 0) + 1;
            return acc;
          }, {} as Record<string, number>);

        return Object.entries(counts).map(([value, count]) => ({ value, count }))
          .sort((a, b) => b.count - a.count);
      })
    );

    this.filteredVersions$ = combineLatest([
      this.versions$,
      this.selectedInstrument$,
      this.selectedTuning$
    ]).pipe(
      map(([versions, instrument, tuning]) => {
        return versions.filter(v => {
          const matchInstrument = !instrument || v.instrument === instrument;
          const matchTuning = !tuning || v.tuning === tuning;
          return matchInstrument && matchTuning;
        });
      })
    );
  }

  selectInstrument(instrument: string | null) {
    if (this.selectedInstrument$.value === instrument) {
      this.selectedInstrument$.next(null);
    } else {
      this.selectedInstrument$.next(instrument);
    }
    this.selectedTuning$.next(null);
  }

  selectTuning(tuning: string | null) {
    if (this.selectedTuning$.value === tuning) {
      this.selectedTuning$.next(null);
    } else {
      this.selectedTuning$.next(tuning);
    }
  }

  async loadLikes() {
    if (this.currentUser && this.versions.length > 0) {
      const versionIds = this.versions.map(v => v.id);
      this.likedVersionIds = await this.db.getLikedVersionIds(this.currentUser.uid, versionIds);
      this.cdr.detectChanges();
    }
  }

  isLiked(versionId: string): boolean {
    return this.likedVersionIds.has(versionId);
  }

  async onLikeToggle(versionId: string) {
    if (!this.currentUser) {
      alert("Vous devez être connecté pour liker une version.");
      return;
    }

    const wasLiked = this.likedVersionIds.has(versionId);

    // Optimistic update
    if (wasLiked) {
      this.likedVersionIds.delete(versionId);
    } else {
      this.likedVersionIds.add(versionId);
    }
    this.cdr.detectChanges();

    try {
      await this.db.toggleLike(this.currentUser.uid, versionId, wasLiked);
    } catch (e) {
      // Rollback
      if (wasLiked) {
        this.likedVersionIds.add(versionId);
      } else {
        this.likedVersionIds.delete(versionId);
      }
      this.cdr.detectChanges();
    }
  }

  trackByVersionId(index: number, version: Version): string {
    return version.id;
  }

  trackByValue(index: number, item: any): string {
    return item.value || item;
  }

  ngOnDestroy() {
    this.seo.removeJsonLd();
  }
}

import { Component, inject, OnInit, OnDestroy, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, Router } from '@angular/router';
import { DbService } from '../../services/db';
import { SeoService } from '../../services/seo';
import { Tune, Instrument, TUNINGS } from '../../models/models';
import { SearchBar } from '../../components/search-bar/search-bar';
import { TuneCard } from '../../components/tune-card/tune-card';
import { EmptyStateComponent } from '../../components/empty-state/empty-state';
import { AddVersionActionComponent } from '../../components/add-version-banner/add-version-action';
import { Observable, Subscription, of, catchError, forkJoin } from 'rxjs';
import { map, switchMap, tap } from 'rxjs/operators';

import { TranslateModule } from '@ngx-translate/core';

@Component({
  selector: 'app-search',
  standalone: true,
  imports: [CommonModule, SearchBar, TuneCard, EmptyStateComponent, TranslateModule, AddVersionActionComponent],
  templateUrl: './search.html',
  styleUrl: './search.css',
})
export class SearchComponent implements OnInit, OnDestroy {
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private dbService = inject(DbService);
  private seo = inject(SeoService);
  private cdr = inject(ChangeDetectorRef);

  searchTerm = '';
  selectedAuthor = '';
  results: Tune[] = [];
  filteredResults: Tune[] = [];
  totalCount = 0;
  loading = false;
  loadingMore = false;
  hasSearched = false;

  lastVisible: any = null;
  canLoadMore = false;
  pageSize = 20;

  instruments = Object.values(Instrument);
  selectedInstrument: Instrument | null = null;
  selectedTuning: string | null = null;

  private sub = new Subscription();

  ngOnInit() {
    this.seo.updateTags({
      titleKey: 'PAGES.SEARCH',
      descriptionKey: 'SEARCH.DESCRIPTION_SEO',
      url: '/search'
    });
    this.sub.add(
      this.route.queryParams.pipe(
        tap((params: any) => {
          this.loading = true;
          this.hasSearched = true;
          this.searchTerm = (params['q'] as string) || '';
          this.selectedAuthor = (params['author'] as string) || '';
          this.selectedInstrument = (params['instrument'] as Instrument) || null;
          this.selectedTuning = (params['tuning'] as string) || null;

          // Reset pour nouvelle recherche
          this.results = [];
          this.filteredResults = [];
          this.lastVisible = null;
          this.canLoadMore = false;
        }),
        switchMap(() => this.performSearch())
      ).subscribe({
        next: () => {
          this.loading = false;
          this.cdr.detectChanges();
        },
        error: (err) => {
          console.error("Erreur globale recherche:", err);
          this.results = [];
          this.filteredResults = [];
          this.loading = false;
          this.loadingMore = false;
        }
      })
    );
  }

  performSearch(loadMore = false): Observable<any> {
    if (loadMore) {
      this.loadingMore = true;
    } else {
      this.loading = true;
      this.totalCount = 0; // Reset count for new search
    }

    let searchObs: Observable<{ results: Tune[], lastVisible: any }>;

    if (this.searchTerm) {
      searchObs = this.dbService.searchTunesPaginated(this.searchTerm, this.pageSize, this.lastVisible);
    } else if (this.selectedInstrument) {
      searchObs = this.dbService.getTunesByFiltersPaginated(this.selectedInstrument, this.pageSize, this.lastVisible);
    } else {
      searchObs = this.dbService.getAllTunesPaginated(this.pageSize, this.lastVisible);
    }

    if (!loadMore) {
      return forkJoin({
        search: searchObs,
        count: this.dbService.getTunesCount(this.searchTerm, this.selectedInstrument)
      }).pipe(
        tap(res => {
          this.results = res.search.results;
          this.totalCount = res.count;
          this.lastVisible = res.search.lastVisible;
          // Si on a moins de résultats que la pageSize, c'est qu'il n'y en a plus
          this.canLoadMore = res.search.results.length === this.pageSize;

          this.applyFilters();
          this.loading = false;
          this.cdr.detectChanges();
        }),
        catchError(err => {
          console.error("Erreur recherche:", err);
          this.loading = false;
          return of({ search: { results: [], lastVisible: null }, count: 0 });
        })
      );
    } else {
      return searchObs.pipe(
        tap(res => {
          this.results = [...this.results, ...res.results];
          this.lastVisible = res.lastVisible;
          // Si on a moins de résultats que la pageSize, c'est qu'il n'y en a plus
          this.canLoadMore = res.results.length === this.pageSize;

          this.applyFilters();
          this.loadingMore = false;
          this.cdr.detectChanges();
        }),
        catchError(err => {
          console.error("Erreur recherche:", err);
          this.loadingMore = false;
          return of({ results: [], lastVisible: null });
        })
      );
    }
  }

  loadMore() {
    if (this.canLoadMore && !this.loadingMore) {
      this.performSearch(true).subscribe();
    }
  }

  ngOnDestroy() {
    this.sub.unsubscribe();
  }

  toggleInstrument(instrument: Instrument) {
    const newInstrument = this.selectedInstrument === instrument ? null : instrument;
    this.router.navigate([], {
      queryParams: { instrument: newInstrument, tuning: null },
      queryParamsHandling: 'merge'
    }).then(() => this.cdr.detectChanges());
  }

  toggleTuning(tuning: string) {
    const newTuning = this.selectedTuning === tuning ? null : tuning;
    this.router.navigate([], {
      queryParams: { tuning: newTuning },
      queryParamsHandling: 'merge'
    }).then(() => this.cdr.detectChanges());
  }

  setAuthor(author: string) {
    this.router.navigate([], {
      queryParams: { author: author || null },
      queryParamsHandling: 'merge'
    }).then(() => this.cdr.detectChanges());
  }

  resetFilters() {
    this.router.navigate([], {
      queryParams: { q: null, author: null, instrument: null, tuning: null },
      queryParamsHandling: 'merge'
    }).then(() => this.cdr.detectChanges());
  }

  get tuningsForSelectedInstrument(): string[] {
    return this.selectedInstrument ? TUNINGS[this.selectedInstrument] || [] : [];
  }

  applyFilters() {
    if (!this.results) {
      this.filteredResults = [];
      return;
    }

    this.filteredResults = this.results.filter(tune => {
      if (!tune) return false;

      // Protection contre les données mal formées
      const tuneInstruments = Array.isArray(tune.instruments) ? tune.instruments : [];
      const tuneTunings = Array.isArray(tune.tunings) ? tune.tunings : [];
      const tuneAuthors = Array.isArray(tune.authors) ? tune.authors : [];
      const tuneName = tune.name || '';
      const tuneAliases = Array.isArray(tune.aliases) ? tune.aliases : [];

      const matchInstrument = !this.selectedInstrument ||
        tuneInstruments.includes(this.selectedInstrument);

      const matchTuning = !this.selectedTuning ||
        tuneTunings.includes(this.selectedTuning);

      const matchAuthor = !this.selectedAuthor ||
        tuneAuthors.some(a => a.toLowerCase().includes(this.selectedAuthor.toLowerCase()));

      const matchSearch = !this.searchTerm ||
        tuneName.toLowerCase().includes(this.searchTerm.toLowerCase()) ||
        tuneAliases.some(a => typeof a === 'string' && a.toLowerCase().includes(this.searchTerm.toLowerCase()));

      return matchInstrument && matchTuning && matchSearch && matchAuthor;
    });
  }

  trackByTuneId(index: number, tune: Tune): string {
    return tune.id;
  }

  trackByValue(index: number, item: any): string {
    return item;
  }
}

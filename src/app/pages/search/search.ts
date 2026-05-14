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
import { Subscription, of, catchError } from 'rxjs';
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
  loading = false;
  hasSearched = false;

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
        }),
        switchMap((params: any) => {
          if (this.searchTerm) {
            // Recherche par nom (Firestore)
            return this.dbService.searchTunes(this.searchTerm, 50).pipe(
              catchError(err => {
                console.error("Erreur recherche nom:", err);
                return of([]);
              })
            );
          } else if (this.selectedInstrument) {
            // Recherche par instrument (Firestore)
            return this.dbService.getTunesByFilters(this.selectedInstrument, 50).pipe(
              catchError(err => {
                console.error("Erreur recherche instrument:", err);
                return of([]);
              })
            );
          } else {
            // Par défaut, afficher tous les morceaux par ordre alphabétique
            return this.dbService.getAllTunes(100).pipe(
              catchError(err => {
                console.error("Erreur récupération tous les morceaux:", err);
                return of([]);
              })
            );
          }
        })
      ).subscribe({
        next: (results: Tune[]) => {
          this.results = results || [];
          this.loading = false;
          try {
            this.applyFilters();
            this.cdr.detectChanges();
          } catch (e) {
            this.filteredResults = [];
          }
        },
        error: (err) => {
          console.error("Erreur globale recherche:", err);
          this.results = [];
          this.filteredResults = [];
          this.loading = false;
        }
      })
    );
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

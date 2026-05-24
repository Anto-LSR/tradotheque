import { Component, inject, Input, Output, EventEmitter } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { DbService } from '../../services/db';
import { Tune } from '../../models/models';
import { Observable, of, Subject } from 'rxjs';
import { debounceTime, distinctUntilChanged, switchMap, catchError } from 'rxjs/operators';

import { TranslateModule } from '@ngx-translate/core';

@Component({
  selector: 'app-search-bar',
  standalone: true,
  imports: [CommonModule, FormsModule, TranslateModule],
  templateUrl: './search-bar.html',
  styleUrl: './search-bar.css',
})
export class SearchBar {
  private router = inject(Router);
  private dbService = inject(DbService);

  @Input() placeholder: string = 'SEARCH_BAR.PLACEHOLDER';
  @Output() tuneSelected = new EventEmitter<Tune>();

  searchTerm = '';
  suggestions$: Observable<Tune[]> = of([]);
  private searchSubject = new Subject<string>();
  showSuggestions = false;

  constructor() {
    this.suggestions$ = this.searchSubject.pipe(
      debounceTime(300),
      distinctUntilChanged(),
      switchMap(term => term.length >= 2 ? this.dbService.searchTunes(term) : of([])),
      catchError(() => of([]))
    );
  }

  onSearchInput() {
    this.searchSubject.next(this.searchTerm);
    this.showSuggestions = true;
  }

  onSearchSubmit() {
    if (this.searchTerm.trim()) {
      this.router.navigate(['/search'], { queryParams: { q: this.searchTerm } });
      this.showSuggestions = false;
    }
  }

  selectSuggestion(tune: Tune) {
    if (this.tuneSelected.observed) {
      this.tuneSelected.emit(tune);
      this.searchTerm = '';
      this.showSuggestions = false;
    } else {
      this.router.navigate(['/tune', tune.id]);
      this.searchTerm = '';
      this.showSuggestions = false;
    }
  }

  hideSuggestions() {
    // Petit délai pour permettre le clic sur une suggestion
    setTimeout(() => this.showSuggestions = false, 200);
  }
}

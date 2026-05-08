import { Component, inject, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { DbService } from '../../services/db';
import { Tune, Version, Instrument, TUNINGS } from '../../models/models';
import { Observable, switchMap, map, of, combineLatest, BehaviorSubject } from 'rxjs';
import { VersionCard } from '../../components/version-card/version-card';
import { EmptyStateComponent } from '../../components/empty-state/empty-state';

import { TranslateModule } from '@ngx-translate/core';

@Component({
  selector: 'app-tune-detail',
  standalone: true,
  imports: [CommonModule, RouterLink, VersionCard, EmptyStateComponent, TranslateModule],
  templateUrl: './tune-detail.html',
  styleUrl: './tune-detail.css',
})
export class TuneDetailComponent implements OnInit {
  private route = inject(ActivatedRoute);
  private db = inject(DbService);

  tune$!: Observable<Tune | undefined>;
  versions$!: Observable<Version[]>;
  filteredVersions$!: Observable<Version[]>;

  instruments = Object.values(Instrument);
  selectedInstrument$ = new BehaviorSubject<string | null>(null);
  selectedTuning$ = new BehaviorSubject<string | null>(null);

  availableTunings$!: Observable<string[]>;

  ngOnInit() {
    this.tune$ = this.route.paramMap.pipe(
      switchMap(params => {
        const id = params.get('id');
        return id ? this.db.getTuneById(id) : of(undefined);
      })
    );

    this.versions$ = this.route.paramMap.pipe(
      switchMap(params => {
        const id = params.get('id');
        return id ? this.db.getVersionsByTune(id) : of([]);
      })
    );

    this.availableTunings$ = this.selectedInstrument$.pipe(
      map(instrument => instrument ? (TUNINGS[instrument] || []) : [])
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

  trackByVersionId(index: number, version: Version): string {
    return version.id;
  }
}

import { Component, Input, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { DbService } from '../../services/db';
import { AuthService } from '../../services/auth';
import { RepertoireEntry } from '../../models/models';
import { Observable, combineLatest, map, of, switchMap } from 'rxjs';
import { TranslateModule } from '@ngx-translate/core';

@Component({
  selector: 'app-common-tunes',
  standalone: true,
  imports: [CommonModule, RouterLink, TranslateModule],
  templateUrl: './common-tunes.html',
})
export class CommonTunesComponent implements OnInit {
  @Input({ required: true }) userId!: string;
  commonTunes$!: Observable<RepertoireEntry[]>;
  private db = inject(DbService);
  private auth = inject(AuthService);

  ngOnInit() {
    this.commonTunes$ = this.auth.user$.pipe(
      switchMap(currentUser => {
        if (!currentUser || currentUser.uid === this.userId) return of([]);

        return combineLatest([
          this.db.getRepertoire(currentUser.uid),
          this.db.getRepertoire(this.userId)
        ]).pipe(
          map(([myRep, theirRep]) => {
            const myLearned = myRep.filter(e => (e.status ?? 'learned') === 'learned');
            const theirLearned = theirRep.filter(e => (e.status ?? 'learned') === 'learned');
            const myTuneIds = new Set(myLearned.map(e => e.tuneId));
            return theirLearned.filter(e => myTuneIds.has(e.tuneId));
          })
        );
      })
    );
  }
}

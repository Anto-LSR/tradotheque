import { Component, Input, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { DbService } from '../../services/db';
import { RepertoireEntry } from '../../models/models';
import { map, Observable } from 'rxjs';
import { TranslateModule } from '@ngx-translate/core';

@Component({
  selector: 'app-repertoire-list',
  standalone: true,
  imports: [CommonModule, RouterLink, TranslateModule],
  templateUrl: './repertoire-list.html',
})
export class RepertoireListComponent implements OnInit {
  @Input({ required: true }) userId!: string;
  repertoire$!: Observable<RepertoireEntry[]>;
  private db = inject(DbService);

  ngOnInit() {
    if (!this.userId) return;
    this.repertoire$ = this.db.getRepertoire(this.userId).pipe(
      map(entries => entries.filter(e => (e.status ?? 'learned') === 'learned'))
    );
  }

  trackById(index: number, item: any): string {
    return item.id || item.tuneId || index.toString();
  }
}

import { Component, Input, Output, EventEmitter } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { TranslateModule } from '@ngx-translate/core';

@Component({
  selector: 'app-jam-tune-list',
  standalone: true,
  imports: [CommonModule, RouterLink, TranslateModule],
  templateUrl: './jam-tune-list.html'
})
export class JamTuneListComponent {
  @Input() tunes: any[] = [];
  @Input() isRefreshing = false;
  @Input() isClosed = false;
  @Input() lastRefreshDate: Date | null = null;
  @Input() totalParticipants = 0;
  @Input() isCreator = false;
  @Output() refresh = new EventEmitter<void>();
  @Output() removeTune = new EventEmitter<string>();

  expandedTuneId: string | null = null;

  toggleExpand(tuneId: string) {
    if (this.expandedTuneId === tuneId) {
      this.expandedTuneId = null;
    } else {
      this.expandedTuneId = tuneId;
    }
  }

  get minutesSinceRefresh(): number {
    if (!this.lastRefreshDate) return 0;
    return Math.floor((new Date().getTime() - this.lastRefreshDate.getTime()) / 60000);
  }
}

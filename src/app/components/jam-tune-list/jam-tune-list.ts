import { Component, Input, Output, EventEmitter, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { TranslateModule } from '@ngx-translate/core';
import { JamFixedTune } from '../../models/models';

@Component({
  selector: 'app-jam-tune-list',
  standalone: true,
  imports: [CommonModule, RouterLink, TranslateModule],
  templateUrl: './jam-tune-list.html'
})
export class JamTuneListComponent implements OnInit {
  @Input() tunes: any[] = [];
  @Input() isRefreshing = false;
  @Input() isClosed = false;
  @Input() lastRefreshDate: Date | null = null;
  @Input() totalParticipants = 0;
  @Input() isCreator = false;
  @Input() canModerate = false; // Nouveau: indique si l'utilisateur peut modérer
  @Input() sessionId: string = '';
  @Input() viewMode: 'edit' | 'jam' = 'edit'; // Mode de vue: 'edit' (normal) ou 'jam' (simplifié)
  @Output() refresh = new EventEmitter<void>();
  @Output() removeTune = new EventEmitter<string>();
  @Output() editTuneDetails = new EventEmitter<JamFixedTune>(); // Nouveau: pour éditer les détails
  @Output() playReference = new EventEmitter<JamFixedTune>(); // Nouveau: lancer la vidéo de référence

  expandedTuneId: string | null = null;
  // Menu d'actions mobile (kebab)
  openMenuForId: string | null = null;
  // Filtre par tonalité
  selectedKey: string | null = null; // null = toutes tonalités, '__NO_KEY__' = sans tonalité

  ngOnInit(): void {
    // Restaurer filtre par tonalité par session si disponible
    if (this.sessionId) {
      const saved = localStorage.getItem(this.keyFilterStorageKey);
      if (saved !== null) {
        this.selectedKey = saved === 'null' ? null : saved;
      }
    }
  }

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

  // Émet l'événement pour éditer les détails d'un morceau
  onEditDetails(tune: JamFixedTune, event: Event) {
    event.stopPropagation();
    this.editTuneDetails.emit(tune);
  }

  // Émet l'événement pour lancer la vidéo de référence
  onPlayReference(tune: JamFixedTune, event: Event) {
    event.stopPropagation();
    this.playReference.emit(tune);
  }

  // ─────────────────────────────────────────────
  // Menu mobile (kebab)
  // ─────────────────────────────────────────────
  toggleMenu(tuneId: string, event: Event) {
    event.stopPropagation();
    this.openMenuForId = this.openMenuForId === tuneId ? null : tuneId;
  }

  closeMenu() {
    this.openMenuForId = null;
  }

  onMenuPlay(tune: JamFixedTune, event: Event) {
    this.onPlayReference(tune, event);
    this.closeMenu();
  }

  onMenuEdit(tune: JamFixedTune, event: Event) {
    this.onEditDetails(tune, event);
    this.closeMenu();
  }

  onMenuRemove(tuneId: string, event: Event) {
    event.stopPropagation();
    this.removeTune.emit(tuneId);
    this.closeMenu();
  }

  // ─────────────────────────────────────────────
  // Filtre par tonalité
  // ─────────────────────────────────────────────
  get availableKeys(): string[] {
    const set = new Set<string>();
    (this.tunes || []).forEach(t => {
      if (t && typeof t.key === 'string' && t.key.trim().length > 0) {
        set.add(t.key.trim());
      }
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }

  get hasNoKeyItems(): boolean {
    return (this.tunes || []).some(t => !t?.key);
  }

  get displayedTunes(): any[] {
    if (!this.selectedKey) return this.tunes;
    if (this.selectedKey === '__NO_KEY__') {
      return (this.tunes || []).filter(t => !t?.key);
    }
    return (this.tunes || []).filter(t => t?.key === this.selectedKey);
  }

  onSelectKey(key: string | null) {
    this.selectedKey = key;
    if (this.sessionId) {
      localStorage.setItem(this.keyFilterStorageKey, String(key));
    }
  }

  private get keyFilterStorageKey(): string {
    return `jam_key_filter_${this.sessionId}`;
  }

  // trackBy pour la liste des tonalités
  trackByKey(index: number, key: string): string {
    return key;
  }
}

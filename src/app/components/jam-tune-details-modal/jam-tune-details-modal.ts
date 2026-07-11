import { Component, EventEmitter, Input, OnInit, Output, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { TranslateModule } from '@ngx-translate/core';
import { Version, JamFixedTune, JamReferenceVersionInfo } from '../../models/models';
import { DbService } from '../../services/db';
import { firstValueFrom } from 'rxjs';

export interface TuneDetailsUpdate {
  key?: string;
  note?: string;
  referenceVersionId?: string;
  referenceVersionInfo?: JamReferenceVersionInfo;
}

@Component({
  selector: 'app-jam-tune-details-modal',
  standalone: true,
  imports: [CommonModule, FormsModule, TranslateModule],
  templateUrl: './jam-tune-details-modal.html'
})
export class JamTuneDetailsModalComponent implements OnInit {
  @Input() tune!: JamFixedTune;
  @Output() close = new EventEmitter<void>();
  @Output() save = new EventEmitter<TuneDetailsUpdate>();

  private db = inject(DbService);

  key = '';
  note = '';
  selectedVersionId = '';
  versions: Version[] = [];
  isLoading = true;

  // Tonalités communes
  readonly commonKeys = [
    '', 'A', 'Am', 'Bb', 'B', 'Bm', 'C', 'Cm', 'D', 'Dm', 'Eb', 'E', 'Em', 'F', 'Fm', 'F#m', 'G', 'Gm'
  ];

  ngOnInit() {
    // Initialiser avec les valeurs existantes
    this.key = this.tune.key || '';
    this.note = this.tune.note || '';
    this.selectedVersionId = this.tune.referenceVersionId || '';

    // Charger les versions disponibles pour ce morceau
    this.loadVersions();
  }

  async loadVersions() {
    this.isLoading = true;
    try {
      this.versions = await firstValueFrom(this.db.getVersionsByTune(this.tune.id));
    } catch (e) {
      console.error('Error loading versions:', e);
      this.versions = [];
    } finally {
      this.isLoading = false;
    }
  }

  onSave() {
    const selectedVersion = this.versions.find(v => v.id === this.selectedVersionId);

    const update: TuneDetailsUpdate = {
      key: this.key || undefined,
      note: this.note || undefined,
      referenceVersionId: this.selectedVersionId || undefined,
      referenceVersionInfo: selectedVersion ? {
        id: selectedVersion.id,
        instrument: selectedVersion.instrument,
        authorDisplayName: selectedVersion.authorDisplayName,
        mediaType: selectedVersion.mediaType
      } : undefined
    };

    this.save.emit(update);
  }

  onCancel() {
    this.close.emit();
  }

  onBackdropClick(event: MouseEvent) {
    if ((event.target as HTMLElement).classList.contains('modal-backdrop')) {
      this.close.emit();
    }
  }

  clearReferenceVersion() {
    this.selectedVersionId = '';
  }
}

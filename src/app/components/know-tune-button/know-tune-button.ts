import { Component, Input, OnInit, OnDestroy, HostListener, ViewChild, ElementRef, inject, ChangeDetectorRef, ChangeDetectionStrategy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { TranslateModule } from '@ngx-translate/core';
import { Subject, of } from 'rxjs';
import { takeUntil, switchMap } from 'rxjs/operators';
import { DbService } from '../../services/db';
import { AuthService } from '../../services/auth';
import { RepertoireEntry } from '../../models/models';
import { RepertoireModalService } from '../../services/repertoire-modal.service';

@Component({
  selector: 'app-know-tune-button',
  standalone: true,
  imports: [CommonModule, TranslateModule],
  templateUrl: './know-tune-button.html',
  styleUrl: './know-tune-button.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class KnowTuneButtonComponent implements OnInit, OnDestroy {
  @Input({ required: true }) tuneId!: string;
  @Input({ required: true }) tuneName!: string;

  @ViewChild('buttonContainer') buttonContainer!: ElementRef;

  currentUser: any = null;
  entry: RepertoireEntry | undefined = undefined;
  pickerOpen = false;
  loading = false;
  private destroy$ = new Subject<void>();

  private auth = inject(AuthService);
  private db = inject(DbService);
  private modalService = inject(RepertoireModalService);
  private cdr = inject(ChangeDetectorRef);

  ngOnInit(): void {
    this.auth.user$.pipe(
      takeUntil(this.destroy$),
      switchMap(user => {
        this.currentUser = user;
        if (!user) {
          this.entry = undefined;
          this.cdr.markForCheck();
          return of(undefined);
        }
        return this.db.getRepertoireEntry(user.uid, this.tuneId);
      })
    ).subscribe(entry => {
      this.entry = entry;
      this.cdr.markForCheck();
    });
  }

  openPicker(event: Event): void {
    event.stopPropagation();
    if (!this.currentUser) return; // bouton disabled, cas de sécurité
    this.pickerOpen = !this.pickerOpen;
    this.cdr.markForCheck();
  }

  // Marquer "À travailler" — pas de modale instruments
  async handleSetToLearn(event: Event): Promise<void> {
    event.stopPropagation();
    this.pickerOpen = false;
    if (!this.currentUser || this.loading) return;
    this.loading = true;
    this.cdr.markForCheck();
    try {
      await this.db.setRepertoireStatus(this.currentUser.uid, this.tuneId, this.tuneName, 'to_learn');
      this.db.getRepertoireEntry(this.currentUser.uid, this.tuneId).subscribe(e => {
        this.entry = e;
        this.cdr.markForCheck();
      });
    } finally {
      this.loading = false;
      this.cdr.markForCheck();
    }
  }

  // Marquer "Appris" — ouvrir modale instruments
  async handleSetLearned(event: Event): Promise<void> {
    event.stopPropagation();
    this.pickerOpen = false;
    if (!this.currentUser || this.loading) return;

    const currentInstruments = this.entry?.instruments ?? [];
    const instruments = await this.modalService.open(this.tuneId, this.tuneName, currentInstruments);
    if (instruments === null) return; // annulé

    this.loading = true;
    this.cdr.markForCheck();
    try {
      await this.db.setRepertoireStatus(
        this.currentUser.uid, this.tuneId, this.tuneName, 'learned', instruments
      );
      this.db.getRepertoireEntry(this.currentUser.uid, this.tuneId).subscribe(e => {
        this.entry = e;
        this.cdr.markForCheck();
      });
    } finally {
      this.loading = false;
      this.cdr.markForCheck();
    }
  }

  // Modifier les instruments (état learned uniquement)
  async handleEditInstruments(event: Event): Promise<void> {
    event.stopPropagation();
    this.pickerOpen = false;
    if (!this.currentUser || this.loading) return;

    const currentInstruments = this.entry?.instruments ?? [];
    const instruments = await this.modalService.open(this.tuneId, this.tuneName, currentInstruments);
    if (instruments === null) return;

    this.loading = true;
    this.cdr.markForCheck();
    try {
      await this.db.updateRepertoireInstruments(this.currentUser.uid, this.tuneId, instruments);
      this.db.getRepertoireEntry(this.currentUser.uid, this.tuneId).subscribe(e => {
        this.entry = e;
        this.cdr.markForCheck();
      });
    } finally {
      this.loading = false;
      this.cdr.markForCheck();
    }
  }

  async handleRemove(event: Event): Promise<void> {
    event.stopPropagation();
    this.pickerOpen = false;
    if (!this.currentUser || this.loading) return;
    this.loading = true;
    this.cdr.markForCheck();
    try {
      await this.db.removeFromRepertoire(this.currentUser.uid, this.tuneId);
      this.entry = undefined;
    } finally {
      this.loading = false;
      this.cdr.markForCheck();
    }
  }

  @HostListener('document:click', ['$event'])
  onDocumentClick(event: Event): void {
    if (this.buttonContainer && !this.buttonContainer.nativeElement.contains(event.target)) {
      this.pickerOpen = false;
      this.cdr.markForCheck();
    }
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }
}

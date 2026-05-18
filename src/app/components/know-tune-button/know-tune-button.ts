import { Component, Input, OnInit, OnDestroy, HostListener, ViewChild, ElementRef, inject, ChangeDetectorRef, ChangeDetectionStrategy, Output, EventEmitter, TemplateRef, ViewContainerRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { TranslateModule } from '@ngx-translate/core';
import { Overlay, OverlayRef, OverlayModule, FlexibleConnectedPositionStrategy } from '@angular/cdk/overlay';
import { TemplatePortal } from '@angular/cdk/portal';
import { Subject, of } from 'rxjs';
import { takeUntil, switchMap } from 'rxjs/operators';
import { DbService } from '../../services/db';
import { AuthService } from '../../services/auth';
import { RepertoireEntry } from '../../models/models';
import { RepertoireModalService } from '../../services/repertoire-modal.service';

@Component({
  selector: 'app-know-tune-button',
  standalone: true,
  imports: [CommonModule, TranslateModule, OverlayModule],
  templateUrl: './know-tune-button.html',
  styleUrl: './know-tune-button.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class KnowTuneButtonComponent implements OnInit, OnDestroy {
  @Input({ required: true }) tuneId!: string;
  @Input({ required: true }) tuneName!: string;
  @Output() pickerToggle = new EventEmitter<boolean>();

  @ViewChild('buttonContainer') buttonContainer!: ElementRef;
  @ViewChild('pickerTemplate') pickerTemplate!: TemplateRef<any>;

  currentUser: any = null;
  entry: RepertoireEntry | undefined = undefined;
  pickerOpen = false;
  loading = false;
  buttonWidth = 0;
  buttonHeight = 0;
  private destroy$ = new Subject<void>();
  private overlayRef: OverlayRef | null = null;

  private auth = inject(AuthService);
  private db = inject(DbService);
  private modalService = inject(RepertoireModalService);
  private cdr = inject(ChangeDetectorRef);
  private overlay = inject(Overlay);
  private viewContainerRef = inject(ViewContainerRef);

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
    if (!this.currentUser) return;

    if (this.pickerOpen) {
      this.closePicker();
    } else {
      this.openOverlay();
    }
  }

  private openOverlay(): void {
    const rect = this.buttonContainer.nativeElement.getBoundingClientRect();
    this.buttonWidth = rect.width;
    this.buttonHeight = rect.height;

    const positionStrategy = this.overlay.position()
      .flexibleConnectedTo(this.buttonContainer)
      .withPositions([
        {
          originX: 'start',
          originY: 'top',
          overlayX: 'start',
          overlayY: 'top',
        }
      ]);

    this.overlayRef = this.overlay.create({
      positionStrategy,
      hasBackdrop: true,
      backdropClass: 'cdk-overlay-transparent-backdrop',
      scrollStrategy: this.overlay.scrollStrategies.reposition()
    });

    this.overlayRef.backdropClick().subscribe(() => this.closePicker());

    const portal = new TemplatePortal(this.pickerTemplate, this.viewContainerRef);
    this.overlayRef.attach(portal);

    this.pickerOpen = true;
    this.pickerToggle.emit(true);
    this.cdr.markForCheck();
  }

  private closePicker(): void {
    if (this.overlayRef) {
      this.overlayRef.dispose();
      this.overlayRef = null;
    }
    this.pickerOpen = false;
    this.pickerToggle.emit(false);
    this.cdr.markForCheck();
  }

  // Marquer "À travailler" — pas de modale instruments
  async handleSetToLearn(event: Event): Promise<void> {
    event.stopPropagation();
    this.closePicker();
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
    this.closePicker();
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
    this.closePicker();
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
    this.closePicker();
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

  ngOnDestroy(): void {
    if (this.overlayRef) {
      this.overlayRef.dispose();
    }
    this.destroy$.next();
    this.destroy$.complete();
  }
}

import { Component, Input, OnInit, OnDestroy, inject, DestroyRef, ChangeDetectionStrategy, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { TranslateModule, TranslateService } from '@ngx-translate/core';
import { DbService } from '../../services/db';
import { AuthService } from '../../services/auth';
import { Observable, of, Subscription } from 'rxjs';
import { switchMap } from 'rxjs/operators';
import { RepertoireEntry } from '../../models/models';
import { RepertoireModalService } from '../../services/repertoire-modal.service';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';

@Component({
  selector: 'app-know-tune-button',
  standalone: true,
  imports: [CommonModule, TranslateModule],
  templateUrl: './know-tune-button.html',
  styleUrl: './know-tune-button.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class KnowTuneButtonComponent implements OnInit, OnDestroy {
  @Input() tuneId!: string;
  @Input() tuneName!: string;

  private db = inject(DbService);
  private auth = inject(AuthService);
  private translate = inject(TranslateService);
  private modalService = inject(RepertoireModalService);
  private destroyRef = inject(DestroyRef);
  private cdr = inject(ChangeDetectorRef);

  private currentUser: any = null;
  public isInRepertoire = false;
  public currentEntry: RepertoireEntry | undefined = undefined;

  ngOnInit() {
    this.auth.user$.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(user => {
      this.currentUser = user;
      if (!user) {
        this.isInRepertoire = false;
        this.currentEntry = undefined;
        this.cdr.markForCheck();
        return;
      }

      this.db.isInRepertoire(user.uid, this.tuneId)
        .pipe(takeUntilDestroyed(this.destroyRef))
        .subscribe(val => {
          this.isInRepertoire = val;
          this.cdr.markForCheck();
        });

      this.db.getRepertoireEntry(user.uid, this.tuneId)
        .pipe(takeUntilDestroyed(this.destroyRef))
        .subscribe(val => {
          this.currentEntry = val;
          this.cdr.markForCheck();
        });
    });
  }

  ngOnDestroy() {}

  async toggle(event: Event) {
    event.stopPropagation();
    if (!this.currentUser) {
      alert(this.translate.instant('KNOW_TUNE.LOGIN_REQUIRED'));
      return;
    }

    if (this.isInRepertoire) {
      // Si déjà dans le répertoire, on supprime directement
      const confirmMsg = this.translate.instant('KNOW_TUNE.REMOVE_CONFIRM', { name: this.tuneName });
      if (confirm(confirmMsg)) {
        try {
          // Optimistic update
          const oldStatus = this.isInRepertoire;
          this.isInRepertoire = false;
          await this.db.toggleRepertoire(this.currentUser.uid, this.tuneId, this.tuneName, true);
        } catch (e) {
          console.error(e);
          // Rollback
          this.isInRepertoire = true;
          alert(this.translate.instant('KNOW_TUNE.ERROR_UPDATE'));
        }
      }
    } else {
      // Si pas dans le répertoire, on ouvre la modale via le service global
      const instruments = await this.modalService.open(this.tuneId, this.tuneName, []);
      if (instruments) {
        this.onModalValidate(instruments);
      }
    }
  }

  async editInstruments(event: Event) {
    event.stopPropagation();
    if (this.currentEntry) {
      const initialInstruments = this.currentEntry.instruments || [];
      const instruments = await this.modalService.open(this.tuneId, this.tuneName, initialInstruments);
      if (instruments) {
        this.onModalValidate(instruments);
      }
    }
  }

  async onModalValidate(instruments: string[]) {
    if (!this.currentUser) return;

    try {
      // Optimistic update
      this.isInRepertoire = true;
      await this.db.toggleRepertoire(this.currentUser.uid, this.tuneId, this.tuneName, false, instruments);
      // Re-fetch entry to get updated instruments and correctly sync state
      this.db.getRepertoireEntry(this.currentUser.uid, this.tuneId)
        .pipe(takeUntilDestroyed(this.destroyRef))
        .subscribe(entry => {
          this.currentEntry = entry;
          this.cdr.markForCheck();
        });
    } catch (e) {
      console.error(e);
      this.isInRepertoire = false;
      alert(this.translate.instant('KNOW_TUNE.ERROR_SAVE'));
    }
  }
}

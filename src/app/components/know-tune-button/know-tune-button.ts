import { Component, Input, OnInit, OnDestroy, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { TranslateModule, TranslateService } from '@ngx-translate/core';
import { DbService } from '../../services/db';
import { AuthService } from '../../services/auth';
import { Observable, of, Subscription } from 'rxjs';
import { switchMap } from 'rxjs/operators';
import { InstrumentSelectModalComponent } from '../instrument-select-modal/instrument-select-modal';
import { RepertoireEntry } from '../../models/models';

@Component({
  selector: 'app-know-tune-button',
  standalone: true,
  imports: [CommonModule, InstrumentSelectModalComponent, TranslateModule],
  templateUrl: './know-tune-button.html',
  styleUrl: './know-tune-button.css'
})
export class KnowTuneButtonComponent implements OnInit, OnDestroy {
  @Input() tuneId!: string;
  @Input() tuneName!: string;

  private db = inject(DbService);
  private auth = inject(AuthService);
  private translate = inject(TranslateService);

  isInRepertoire$: Observable<boolean> = of(false);
  currentEntry$: Observable<RepertoireEntry | undefined> = of(undefined);

  showModal = false;
  existingInstruments: string[] = [];

  private currentUser: any = null;
  private isInRepertoire = false;
  private currentEntry: RepertoireEntry | undefined = undefined;
  private sub = new Subscription();

  ngOnInit() {
    this.isInRepertoire$ = this.auth.user$.pipe(
      switchMap(user => {
        if (!user) return of(false);
        return this.db.isInRepertoire(user.uid, this.tuneId);
      })
    );

    this.currentEntry$ = this.auth.user$.pipe(
      switchMap(user => {
        if (!user) return of(undefined);
        return this.db.getRepertoireEntry(user.uid, this.tuneId);
      })
    );

    // Maintien de l'état local pour une réponse synchrone aux clics
    this.sub.add(this.auth.user$.subscribe(user => this.currentUser = user));
    this.sub.add(this.isInRepertoire$.subscribe(val => this.isInRepertoire = val));
    this.sub.add(this.currentEntry$.subscribe(val => this.currentEntry = val));
  }

  ngOnDestroy() {
    this.sub.unsubscribe();
  }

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
          await this.db.toggleRepertoire(this.currentUser.uid, this.tuneId, this.tuneName, true);
        } catch (e) {
          console.error(e);
          alert(this.translate.instant('KNOW_TUNE.ERROR_UPDATE'));
        }
      }
    } else {
      // Si pas dans le répertoire, on ouvre la modale
      this.existingInstruments = [];
      this.showModal = true;
    }
  }

  editInstruments(event: Event) {
    event.stopPropagation();
    if (this.currentEntry) {
      this.existingInstruments = this.currentEntry.instruments || [];
      this.showModal = true;
    }
  }

  async onModalValidate(instruments: string[]) {
    if (!this.currentUser) return;

    try {
      await this.db.toggleRepertoire(this.currentUser.uid, this.tuneId, this.tuneName, false, instruments);
      this.showModal = false;
    } catch (e) {
      console.error(e);
      alert(this.translate.instant('KNOW_TUNE.ERROR_SAVE'));
    }
  }

  onModalCancel() {
    this.showModal = false;
  }
}

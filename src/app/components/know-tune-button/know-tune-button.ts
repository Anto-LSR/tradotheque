import { Component, Input, OnInit, OnDestroy, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { TranslateModule, TranslateService } from '@ngx-translate/core';
import { DbService } from '../../services/db';
import { AuthService } from '../../services/auth';
import { Observable, of, Subscription } from 'rxjs';
import { switchMap } from 'rxjs/operators';
import { RepertoireEntry } from '../../models/models';
import { RepertoireModalService } from '../../services/repertoire-modal.service';

@Component({
  selector: 'app-know-tune-button',
  standalone: true,
  imports: [CommonModule, TranslateModule],
  templateUrl: './know-tune-button.html',
  styleUrl: './know-tune-button.css'
})
export class KnowTuneButtonComponent implements OnInit, OnDestroy {
  @Input() tuneId!: string;
  @Input() tuneName!: string;

  private db = inject(DbService);
  private auth = inject(AuthService);
  private translate = inject(TranslateService);
  private modalService = inject(RepertoireModalService);

  isInRepertoire$: Observable<boolean> = of(false);
  currentEntry$: Observable<RepertoireEntry | undefined> = of(undefined);

  private sub = new Subscription();
  private currentUser: any = null;
  private isInRepertoire = false;
  private currentEntry: RepertoireEntry | undefined = undefined;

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
      await this.db.toggleRepertoire(this.currentUser.uid, this.tuneId, this.tuneName, false, instruments);
    } catch (e) {
      console.error(e);
      alert(this.translate.instant('KNOW_TUNE.ERROR_SAVE'));
    }
  }
}

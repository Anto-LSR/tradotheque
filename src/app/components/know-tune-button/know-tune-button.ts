import { Component, Input, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { DbService } from '../../services/db';
import { AuthService } from '../../services/auth';
import { firstValueFrom, Observable, of } from 'rxjs';
import { map, switchMap } from 'rxjs/operators';

@Component({
  selector: 'app-know-tune-button',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './know-tune-button.html',
  styleUrl: './know-tune-button.css'
})
export class KnowTuneButtonComponent implements OnInit {
  @Input() tuneId!: string;
  @Input() tuneName!: string;

  private db = inject(DbService);
  private auth = inject(AuthService);

  isInRepertoire$: Observable<boolean> = of(false);

  ngOnInit() {
    this.isInRepertoire$ = this.auth.user$.pipe(
      switchMap(user => {
        if (!user) return of(false);
        return this.db.isInRepertoire(user.uid, this.tuneId);
      })
    );
  }

  async toggle(event: Event) {
    event.stopPropagation();
    const user = await firstValueFrom(this.auth.user$);
    if (!user) {
      alert("Connectez-vous pour gérer votre répertoire !");
      return;
    }

    const currentState = await firstValueFrom(this.isInRepertoire$);
    try {
      await this.db.toggleRepertoire(user.uid, this.tuneId, this.tuneName, currentState);
    } catch (e) {
      console.error(e);
      alert("Une erreur est survenue lors de la mise à jour du répertoire.");
    }
  }
}

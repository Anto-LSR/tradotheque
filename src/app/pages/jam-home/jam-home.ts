import { Component, inject, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router, RouterLink } from '@angular/router';
import { DbService } from '../../services/db';
import { AuthService } from '../../services/auth';
import { SeoService } from '../../services/seo';
import { FormsModule } from '@angular/forms';
import { TranslateModule } from '@ngx-translate/core';
import { firstValueFrom, Observable, of } from 'rxjs';
import { JamSession } from '../../models/models';
import { switchMap, take } from 'rxjs/operators';

import { JamClosedOptionsModalComponent } from '../../components/jam-closed-options-modal/jam-closed-options-modal';

@Component({
  selector: 'app-jam-home',
  standalone: true,
  imports: [CommonModule, FormsModule, TranslateModule, RouterLink, JamClosedOptionsModalComponent],
  templateUrl: './jam-home.html',
})
export class JamHomeComponent implements OnInit {
  public db = inject(DbService);
  public auth = inject(AuthService);
  public router = inject(Router);
  private seo = inject(SeoService);

  sessionName = '';
  joinCode = '';
  isClosed = false;
  isCreating = false;
  showClosedOptionsModal = false;

  activeSessions$: Observable<JamSession[]> = this.auth.user$.pipe(
    switchMap(user => {
      if (!user) return of([]);
      return this.db.getJamSessionsByUser(user.uid);
    })
  );

  savedSessions$: Observable<JamSession[]> = this.auth.user$.pipe(
    switchMap(user => {
      if (!user) return of([]);
      return this.db.getSavedJamSessions(user.uid);
    })
  );

  ngOnInit() {
    this.seo.updateTags({
      title: 'Jam Collaborative',
      description: 'Créez ou rejoignez une session de jam collaborative pour découvrir les morceaux communs entre musiciens sur Sally\'s Garden.',
      url: '/jam'
    });
  }

  async createSession() {
    const user = await firstValueFrom(this.auth.user$);
    if (!user) {
      this.router.navigate(['/auth'], { queryParams: { returnUrl: '/jam' } });
      return;
    }

    if (this.isClosed) {
      this.showClosedOptionsModal = true;
      return;
    }

    this.executeCreateSession([]);
  }

  async onClosedOptionsSelected(importRepertoire: boolean) {
    this.showClosedOptionsModal = false;
    let initialTunes: { id: string, name: string }[] = [];

    if (importRepertoire) {
      const user = await firstValueFrom(this.auth.user$);
      if (user) {
        const repertoire = await firstValueFrom(this.db.getRepertoire(user.uid).pipe(take(1)));
        initialTunes = repertoire.map(r => ({ id: r.tuneId, name: r.tuneName }));
      }
    }

    this.executeCreateSession(initialTunes);
  }

  private async executeCreateSession(initialTunes: { id: string, name: string }[] = []) {
    const user = await firstValueFrom(this.auth.user$);
    if (!user) return;

    this.isCreating = true;
    try {
      const sessionId = await this.db.createJamSession(user.uid, this.sessionName, this.isClosed, initialTunes);
      this.router.navigate(['/jam', sessionId]);
    } catch (e) {
      console.error(e);
      alert("Erreur lors de la création de la session.");
    } finally {
      this.isCreating = false;
    }
  }

  joinSession() {
    if (!this.joinCode.trim()) return;
    this.router.navigate(['/jam', this.joinCode.trim()]);
  }
}

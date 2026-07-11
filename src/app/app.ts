import { Component, inject, OnInit } from '@angular/core';
import { RouterOutlet, RouterLink, RouterLinkActive, Router } from '@angular/router';
import { AuthService } from './services/auth';
import { JamViewModeService } from './services/jam-view-mode';
import { CommonModule } from '@angular/common';
import { TranslateModule, TranslateService } from '@ngx-translate/core';
import { Observable } from 'rxjs';

import { WelcomeModalComponent } from './components/welcome-modal/welcome-modal';
import { InstrumentSelectModalComponent } from './components/instrument-select-modal/instrument-select-modal';
import { RepertoireModalService, ModalData } from './services/repertoire-modal.service';
import { RepertoireInstrumentInfo } from './models/models';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [RouterOutlet, RouterLink, RouterLinkActive, CommonModule, TranslateModule, WelcomeModalComponent, InstrumentSelectModalComponent],
  templateUrl: './app.html',
  styleUrl: './app.css'
})
export class App implements OnInit {
  authService = inject(AuthService);
  private router = inject(Router);
  private translate = inject(TranslateService);
  private modalService = inject(RepertoireModalService);
  private jamViewModeService = inject(JamViewModeService);
  title = "Sally's garden";
  showWelcomeModal = false;
  repertoireModalData: ModalData | null = null;

  // Observable du mode de vue jam (pour masquer le menu en mode jam)
  jamViewMode$: Observable<'edit' | 'jam' | null> = this.jamViewModeService.viewMode$;

  constructor() {
    this.translate.addLangs(['fr', 'en']);
    this.translate.setDefaultLang('fr');

    const savedLang = localStorage.getItem('lang');
    const browserLang = this.translate.getBrowserLang();
    const langToUse = savedLang || (browserLang?.match(/en|fr/) ? browserLang : 'fr');
    this.translate.use(langToUse);
  }

  ngOnInit() {
    // Vérification de la première visite pour la modale de bienvenue
    const welcomed = localStorage.getItem('sallys-garden-welcomed');
    if (!welcomed) {
      this.showWelcomeModal = true;
    }

    // Redirection globale lors de la déconnexion
    this.authService.user$.subscribe(user => {
      if (!user) {
        const url = this.router.url;
        if (url === '/settings' || url === '/submit' || url.startsWith('/edit/')) {
          this.router.navigate(['/']);
        }
      }
    });

    this.modalService.modalState$.subscribe(data => {
      this.repertoireModalData = data;
    });
  }

  switchLanguage(lang: string) {
    this.translate.use(lang);
    localStorage.setItem('lang', lang);
  }

  getCurrentLang(): string {
    return this.translate.currentLang || 'fr';
  }

  closeWelcomeModal() {
    this.showWelcomeModal = false;
    localStorage.setItem('sallys-garden-welcomed', 'true');
  }

  handleRepertoireModalValidate(result: { instruments: string[], details: RepertoireInstrumentInfo[] }) {
    if (this.repertoireModalData) {
      this.repertoireModalData.resolve(result);
      this.modalService.close(result);
    }
  }

  handleRepertoireModalCancel() {
    if (this.repertoireModalData) {
      this.repertoireModalData.resolve(null);
      this.modalService.close(null);
    }
  }
}

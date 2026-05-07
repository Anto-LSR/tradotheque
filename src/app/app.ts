import { Component, inject, OnInit } from '@angular/core';
import { RouterOutlet, RouterLink, RouterLinkActive, Router } from '@angular/router';
import { AuthService } from './services/auth';
import { CommonModule } from '@angular/common';
import { TranslateModule, TranslateService } from '@ngx-translate/core';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [RouterOutlet, RouterLink, RouterLinkActive, CommonModule, TranslateModule],
  templateUrl: './app.html',
  styleUrl: './app.css'
})
export class App implements OnInit {
  authService = inject(AuthService);
  private router = inject(Router);
  private translate = inject(TranslateService);
  title = "Sally's garden";

  constructor() {
    this.translate.addLangs(['fr', 'en']);
    this.translate.setDefaultLang('fr');

    const savedLang = localStorage.getItem('lang');
    const browserLang = this.translate.getBrowserLang();
    const langToUse = savedLang || (browserLang?.match(/en|fr/) ? browserLang : 'fr');
    this.translate.use(langToUse);
  }

  ngOnInit() {
    // Redirection globale lors de la déconnexion
    this.authService.user$.subscribe(user => {
      if (!user) {
        const url = this.router.url;
        if (url === '/settings' || url === '/submit' || url.startsWith('/edit/')) {
          this.router.navigate(['/']);
        }
      }
    });
  }

  switchLanguage(lang: string) {
    this.translate.use(lang);
    localStorage.setItem('lang', lang);
  }

  getCurrentLang(): string {
    return this.translate.currentLang || 'fr';
  }
}

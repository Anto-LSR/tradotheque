import { Component, inject, OnInit } from '@angular/core';
import { RouterOutlet, RouterLink, RouterLinkActive, Router } from '@angular/router';
import { AuthService } from './services/auth';
import { AsyncPipe } from '@angular/common';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [RouterOutlet, RouterLink, RouterLinkActive, AsyncPipe],
  templateUrl: './app.html',
  styleUrl: './app.css'
})
export class App implements OnInit {
  authService = inject(AuthService);
  private router = inject(Router);
  title = 'Tradothèque';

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
}

import { Component, inject, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';
import { DbService } from '../../services/db';
import { AuthService } from '../../services/auth';
import { filter, switchMap } from 'rxjs';

@Component({
  selector: 'app-admin',
  standalone: true,
  imports: [CommonModule, RouterModule],
  template: `
<div class="min-h-screen bg-gray-50 pb-20 md:pb-0 md:flex">

  <!-- Sidebar desktop (md+) -->
  <aside class="hidden md:flex md:flex-col w-56 bg-white border-r border-gray-200 shrink-0 sticky top-0 h-screen">
    <div class="p-4 border-b border-gray-100">
      <span class="text-xs font-bold text-gray-400 uppercase tracking-wider">Administration</span>
    </div>
    <nav class="p-2 flex flex-col gap-1">
      <a routerLink="reports" routerLinkActive="bg-primary-50 text-primary-700"
        class="flex items-center gap-2 px-3 py-2 rounded-xl text-sm font-medium text-gray-600 hover:bg-gray-50 transition-colors">
        <i class="fas fa-flag w-4"></i>
        Signalements
        @if (unresolvedCount > 0) {
          <span class="ml-auto px-2 py-0.5 rounded-full text-xs font-bold bg-red-100 text-red-600">
            {{ unresolvedCount }}
          </span>
        }
      </a>
      <a routerLink="tunes" routerLinkActive="bg-primary-50 text-primary-700"
        class="flex items-center gap-2 px-3 py-2 rounded-xl text-sm font-medium text-gray-600 hover:bg-gray-50 transition-colors">
        <i class="fas fa-music w-4"></i>
        Morceaux
      </a>
    </nav>
  </aside>

  <!-- Contenu principal -->
  <main class="flex-1 p-4 md:p-8 min-w-0">
    <!-- Header mobile -->
    <div class="flex items-center gap-3 mb-6 md:hidden">
      <span class="text-xs font-bold text-gray-400 uppercase tracking-wider">Admin</span>
    </div>
    <router-outlet></router-outlet>
  </main>

  <!-- Barre de navigation bottom (mobile uniquement) -->
  <nav class="fixed bottom-0 left-0 right-0 z-40 bg-white border-t border-gray-200 flex md:hidden">
    <a routerLink="reports" routerLinkActive="text-primary-600"
      class="flex-1 flex flex-col items-center justify-center py-3 gap-1 text-gray-400 transition-colors">
      <div class="relative">
        <i class="fas fa-flag text-lg"></i>
        @if (unresolvedCount > 0) {
          <span class="absolute -top-1 -right-2 w-4 h-4 rounded-full text-[10px] font-bold bg-red-500 text-white flex items-center justify-center">
            {{ unresolvedCount }}
          </span>
        }
      </div>
      <span class="text-[10px] font-bold">Signalements</span>
    </a>
    <a routerLink="tunes" routerLinkActive="text-primary-600"
      class="flex-1 flex flex-col items-center justify-center py-3 gap-1 text-gray-400 transition-colors">
      <i class="fas fa-music text-lg"></i>
      <span class="text-[10px] font-bold">Morceaux</span>
    </a>
  </nav>

</div>
  `
})
export class AdminComponent implements OnInit {
  private db = inject(DbService);
  private authService = inject(AuthService);
  unresolvedCount = 0;

  ngOnInit() {
    this.authService.profile$.pipe(
      filter(profile => !!profile && profile.role === 'admin'),
      switchMap(() => this.db.getReports(true))
    ).subscribe({
      next: reports => {
        this.unresolvedCount = reports.length;
      },
      error: err => {
        console.error('AdminComponent error:', err);
      }
    });
  }
}

import { Component, inject, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { DbService } from '../../../services/db';
import { Report, Version } from '../../../models/models';
import { take, switchMap, BehaviorSubject } from 'rxjs';

@Component({
  selector: 'app-admin-reports',
  standalone: true,
  imports: [CommonModule, RouterModule, FormsModule],
  template: `
<div class="w-full">
  <div class="flex items-center justify-between mb-6 flex-wrap gap-3">
    <h1 class="text-xl md:text-2xl font-black text-gray-900">Signalements</h1>
    <label class="flex items-center gap-2 text-sm text-gray-500 cursor-pointer">
      <input type="checkbox" [(ngModel)]="showResolved" (change)="onFilterChange()">
      Afficher les traités
    </label>
  </div>

  @if (reports.length === 0) {
    <div class="text-center py-16 text-gray-400">
      <i class="fas fa-check-circle text-4xl mb-3 text-green-400"></i>
      <p>{{ showResolved ? 'Aucun signalement traité' : 'Aucun signalement en attente' }}</p>
    </div>
  }

  <div class="space-y-3">
    @for (report of reports; track report.id) {
      <div class="bg-white border border-gray-100 rounded-2xl p-4 shadow-sm"
           [class.opacity-60]="report.resolved">

        <!-- Badges + date -->
        <div class="flex items-center gap-2 mb-2 flex-wrap">
          @if (report.resolved) {
            <span class="px-2 py-0.5 rounded-full text-xs font-bold bg-green-100 text-green-600">Traité</span>
          } @else {
            <span class="px-2 py-0.5 rounded-full text-xs font-bold bg-red-100 text-red-600">En attente</span>
          }
          <span class="text-xs text-gray-400">{{ report.createdAt | date:'dd/MM/yyyy HH:mm' }}</span>
        </div>

        <!-- Raison -->
        <p class="font-medium text-gray-900 mb-2">{{ report.reason }}</p>

        <!-- Lien vers la version -->
        <a [routerLink]="['/tune', report.targetId]"
           class="text-xs text-primary-600 hover:underline block mb-3">
          Voir la version signalée →
        </a>

        <!-- Actions — pleine largeur sur mobile, inline sur desktop -->
        @if (!report.resolved) {
          <div class="flex flex-col sm:flex-row gap-2">
            <button (click)="resolve(report)"
              class="flex-1 flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl text-sm font-bold text-green-600 bg-green-50 hover:bg-green-100 border border-green-200 transition-colors">
              <i class="fas fa-check"></i> Marquer traité
            </button>
            <button (click)="deleteReportedVersion(report)"
              class="flex-1 flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl text-sm font-bold text-red-500 bg-red-50 hover:bg-red-100 border border-red-100 transition-colors">
              <i class="fas fa-trash"></i> Supprimer la version
            </button>
          </div>
        }

      </div>
    }
  </div>
</div>
  `
})
export class AdminReportsComponent implements OnInit {
  private db = inject(DbService);
  reports: Report[] = [];
  showResolved = false;
  private showResolved$ = new BehaviorSubject<boolean>(false);

  ngOnInit() {
    this.showResolved$.pipe(
      switchMap(showResolved => this.db.getReports(!showResolved))
    ).subscribe({
      next: reports => {
        this.reports = reports;
      },
      error: err => {
        console.error('AdminReportsComponent error:', err);
      }
    });
  }

  onFilterChange() {
    this.showResolved$.next(this.showResolved);
  }

  loadReports() {
    this.onFilterChange();
  }

  async resolve(report: Report) {
    if (!report.id) return;
    try {
      await this.db.resolveReport(report.id);
    } catch (e) {
      console.error('Error resolving report', e);
    }
  }

  async deleteReportedVersion(report: Report) {
    if (!confirm('Voulez-vous vraiment supprimer cette version ?')) return;

    try {
      // On a besoin du tuneId pour appeler deleteVersion
      // On doit d'abord récupérer la version
      this.db.getVersionById(report.targetId).pipe(take(1)).subscribe(async version => {
        if (version) {
          await this.db.deleteVersion(version.id, version.tuneId, version.likesCount);
          if (report.id) {
            await this.db.resolveReport(report.id);
          }
        }
      });
    } catch (e) {
      console.error('Error deleting reported version', e);
    }
  }
}

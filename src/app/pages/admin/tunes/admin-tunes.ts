import { Component, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { DbService } from '../../../services/db';
import { Tune, Version } from '../../../models/models';
import { SearchBar } from '../../../components/search-bar/search-bar';
import { firstValueFrom, take } from 'rxjs';

@Component({
  selector: 'app-admin-tunes',
  standalone: true,
  imports: [CommonModule, FormsModule, SearchBar],
  template: `
<div class="w-full">
  <h1 class="text-xl md:text-2xl font-black text-gray-900 mb-6">Gestion des morceaux</h1>

  <div class="bg-white border border-gray-100 rounded-2xl p-4 md:p-6 shadow-sm mb-6">
    <p class="text-xs font-bold text-gray-400 uppercase tracking-wider mb-4">Rechercher un morceau</p>
    <app-search-bar (tuneSelected)="onTuneSelected($event)" placeholder="Rechercher par nom..."></app-search-bar>
  </div>

  @if (selectedTune) {
    <div class="bg-white border border-gray-100 rounded-2xl shadow-sm overflow-hidden">

      <!-- Header morceau -->
      <div class="p-4 border-b border-gray-100 bg-gray-50/30">
        <h2 class="text-lg font-black text-gray-900">{{ selectedTune.name }}</h2>
        <p class="text-xs text-gray-400 mt-1">{{ selectedTune.versionsCount }} version(s) · {{ selectedTune.totalLikes }} like(s)</p>
        <p class="text-[10px] text-gray-300 mt-1">ID: {{ selectedTune.id }}</p>
      </div>

      <!-- Aliases -->
      <div class="p-4 border-b border-gray-100">
        <h3 class="text-xs font-bold text-gray-400 uppercase tracking-wider mb-3">Aliases</h3>
        <div class="flex flex-wrap gap-2 mb-3">
          @for (alias of selectedTune.aliases; track alias) {
            <span class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-gray-100 text-sm text-gray-700">
              {{ alias }}
              <button (click)="removeAlias(alias)"
                class="text-gray-400 hover:text-red-500 transition-colors ml-1 min-w-[20px] min-h-[20px] flex items-center justify-center">
                ×
              </button>
            </span>
          }
        </div>
        <!-- Input ajout alias -->
        <div class="flex gap-2">
          <input [(ngModel)]="newAlias" placeholder="Nouvel alias..."
            (keyup.enter)="addAlias()"
            class="flex-1 min-w-0 px-3 py-2 text-sm border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-primary-200">
          <button (click)="addAlias()"
            class="px-4 py-2 text-sm font-bold text-white bg-primary-600 rounded-xl hover:bg-primary-700 transition-colors shrink-0">
            Ajouter
          </button>
        </div>
      </div>

      <!-- Actions sur le morceau : pleine largeur, empilées -->
      <div class="p-4 border-b border-gray-100 flex flex-col gap-2">
        <h3 class="text-xs font-bold text-gray-400 uppercase tracking-wider mb-1">Actions</h3>

        <!-- Boutons d'action rapides -->
        <div class="flex flex-wrap gap-2 mb-2">
          <button (click)="startRename()"
            class="flex-1 min-h-[44px] px-4 py-2 text-sm font-bold text-blue-600 bg-blue-50 border border-blue-100 rounded-xl hover:bg-blue-100 transition-colors">
            <i class="fas fa-edit mr-1"></i> Renommer
          </button>
          <button (click)="startMerge()"
            class="flex-1 min-h-[44px] px-4 py-2 text-sm font-bold text-amber-600 bg-amber-50 border border-amber-200 rounded-xl hover:bg-amber-100 transition-colors">
            <i class="fas fa-code-merge mr-1"></i> Fusionner
          </button>
        </div>

        <!-- Supprimer le morceau -->
        <button (click)="deleteTune()"
          class="w-full min-h-[44px] flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-bold text-red-500 bg-red-50 border border-red-100 rounded-xl hover:bg-red-100 transition-colors">
          <i class="fas fa-trash"></i> Supprimer ce morceau et toutes ses versions
        </button>
      </div>

      <!-- Rename Section (conditionnel) -->
      @if (isRenaming) {
        <div class="p-4 border-b border-gray-100 bg-blue-50/50">
          <h3 class="text-sm font-bold text-blue-800 mb-3">Renommer le morceau</h3>
          <div class="flex flex-col gap-2">
            <input [(ngModel)]="newName" [placeholder]="selectedTune.name"
              class="w-full px-3 py-2 text-sm border border-blue-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-200">
            <div class="flex gap-2">
              <button (click)="renameTune()"
                class="flex-1 py-2.5 text-sm font-bold text-white bg-blue-600 rounded-xl hover:bg-blue-700 transition-colors">
                Confirmer
              </button>
              <button (click)="isRenaming = false"
                class="flex-1 py-2.5 text-sm font-bold text-gray-600 bg-white border border-gray-200 rounded-xl hover:bg-gray-50 transition-colors">
                Annuler
              </button>
            </div>
          </div>
        </div>
      }

      <!-- Panel fusion (conditionnel) -->
      @if (isMerging) {
        <div class="p-4 border-b border-gray-100 bg-amber-50/50">
          <h3 class="text-sm font-bold text-amber-800 mb-2">Fusionner "{{ selectedTune.name }}" dans :</h3>
          <app-search-bar (tuneSelected)="onTargetTuneSelected($event)" class="block mb-3"></app-search-bar>
          @if (targetTune) {
            <div class="bg-white border border-amber-200 rounded-xl p-3 mb-3 text-sm text-amber-800 shadow-sm">
              Les versions de <strong>{{ selectedTune.name }}</strong> seront déplacées vers <strong>{{ targetTune.name }}</strong>.
              <strong>{{ selectedTune.name }}</strong> sera supprimé. Cette action est irréversible.
            </div>
            <div class="flex gap-2">
              <button (click)="mergeTunes()"
                class="flex-1 py-2.5 text-sm font-bold text-white bg-amber-500 rounded-xl hover:bg-amber-600 transition-colors">
                Confirmer la fusion
              </button>
              <button (click)="isMerging = false; targetTune = null"
                class="flex-1 py-2.5 text-sm font-bold text-gray-600 bg-white border border-gray-200 rounded-xl hover:bg-gray-50 transition-colors">
                Annuler
              </button>
            </div>
          }
        </div>
      }

      <!-- Liste des versions -->
      <div class="p-4">
        <h3 class="text-xs font-bold text-gray-400 uppercase tracking-wider mb-3">
          Versions ({{ versions.length }})
        </h3>
        <div class="space-y-2">
          @for (version of versions; track version.id) {
            <div class="flex flex-col sm:flex-row sm:items-center gap-3 p-3 bg-gray-50 rounded-xl border border-gray-100">

              <!-- Infos version -->
              <div class="flex-1 min-w-0">
                <div class="flex items-center gap-2 flex-wrap">
                  <span class="font-bold text-sm text-gray-900">{{ version.instrument }}</span>
                  <span class="px-2 py-0.5 rounded-lg bg-white border border-gray-200 text-[10px] font-medium text-gray-500">{{ version.tuning }}</span>
                </div>
                <div class="flex items-center gap-3 mt-1">
                  <span class="text-[10px] text-primary-600 font-bold">{{ version.likesCount }} ❤</span>
                  <span class="text-[10px] text-gray-400 truncate">Par {{ version.authorDisplayName }}</span>
                </div>
              </div>

              <!-- Actions version : pleine largeur sur mobile -->
              <div class="flex gap-2 sm:flex-shrink-0">
                <button (click)="startReassign(version)"
                  class="flex-1 sm:flex-none min-h-[44px] px-4 py-2 text-xs font-bold text-primary-600 bg-primary-50 border border-primary-100 rounded-xl hover:bg-primary-100 transition-colors">
                  Réaffecter
                </button>
                <button (click)="deleteVersion(version)"
                  class="min-h-[44px] px-3 py-2 text-xs font-bold text-red-400 bg-red-50 border border-red-100 rounded-xl hover:bg-red-100 transition-colors">
                  <i class="fas fa-trash"></i>
                </button>
              </div>

            </div>

            <!-- Panel réaffectation inline (conditionnel) -->
            @if (reassigningVersion?.id === version.id) {
              <div class="p-3 bg-primary-50 border border-primary-100 rounded-xl mt-1 shadow-sm">
                <p class="text-xs font-bold text-primary-700 mb-2">Réaffecter vers quel morceau ?</p>
                <app-search-bar (tuneSelected)="reassignTo($event)" class="block"></app-search-bar>
                <button (click)="reassigningVersion = null" class="mt-2 text-[10px] text-primary-400 hover:underline">Annuler</button>
              </div>
            }
          } @empty {
            <div class="p-8 text-center text-gray-400 text-sm italic">Aucune version pour ce morceau</div>
          }
        </div>
      </div>

    </div>
  }
</div>
  `
})
export class AdminTunesComponent {
  private db = inject(DbService);

  selectedTune: Tune | null = null;
  versions: Version[] = [];
  newAlias = '';

  isRenaming = false;
  newName = '';

  isMerging = false;
  targetTune: Tune | null = null;

  reassigningVersion: Version | null = null;

  async onTuneSelected(tune: Tune) {
    this.selectedTune = tune;
    this.isRenaming = false;
    this.isMerging = false;
    this.reassigningVersion = null;
    this.loadVersions();
  }

  loadVersions() {
    if (!this.selectedTune) return;
    this.db.getVersionsByTune(this.selectedTune.id).pipe(take(1)).subscribe(versions => {
      this.versions = versions;
    });
  }

  async addAlias() {
    if (!this.selectedTune || !this.newAlias.trim()) return;
    try {
      await this.db.addAlias(this.selectedTune.id, this.newAlias);
      this.selectedTune.aliases = [...(this.selectedTune.aliases || []), this.newAlias.trim()];
      this.newAlias = '';
    } catch (e) {
      console.error('Error adding alias', e);
    }
  }

  async removeAlias(alias: string) {
    if (!this.selectedTune) return;
    try {
      await this.db.removeAlias(this.selectedTune.id, alias);
      this.selectedTune.aliases = this.selectedTune.aliases.filter(a => a !== alias);
    } catch (e) {
      console.error('Error removing alias', e);
    }
  }

  startRename() {
    if (!this.selectedTune) return;
    this.isRenaming = true;
    this.newName = this.selectedTune.name;
  }

  async renameTune() {
    if (!this.selectedTune || !this.newName.trim()) return;
    if (!confirm(`Renommer "${this.selectedTune.name}" en "${this.newName}" ?`)) return;

    try {
      await this.db.renameTune(this.selectedTune.id, this.newName);
      this.selectedTune.name = this.newName.trim();
      this.isRenaming = false;
    } catch (e) {
      console.error('Error renaming tune', e);
    }
  }

  startMerge() {
    this.isMerging = true;
    this.targetTune = null;
  }

  onTargetTuneSelected(tune: Tune) {
    this.targetTune = tune;
  }

  async mergeTunes() {
    if (!this.selectedTune || !this.targetTune) return;
    if (this.selectedTune.id === this.targetTune.id) return;

    const msg = `Les versions de "${this.selectedTune.name}" seront déplacées vers "${this.targetTune.name}". "${this.selectedTune.name}" sera supprimé. Cette action est irréversible. Confirmer ?`;
    if (!confirm(msg)) return;

    try {
      await this.db.mergeTunes(this.selectedTune.id, this.targetTune.id);
      this.selectedTune = null;
      this.isMerging = false;
      alert('Fusion effectuée avec succès');
    } catch (e) {
      console.error('Error merging tunes', e);
    }
  }

  async deleteTune() {
    if (!this.selectedTune) return;
    const msg = `Supprimer "${this.selectedTune.name}" et ses ${this.versions.length} versions ? Cette action est irréversible.`;
    if (!confirm(msg)) return;

    try {
      await this.db.deleteTune(this.selectedTune.id);
      this.selectedTune = null;
      alert('Morceau supprimé');
    } catch (e) {
      console.error('Error deleting tune', e);
    }
  }

  startReassign(version: Version) {
    this.reassigningVersion = version;
  }

  async reassignTo(targetTune: Tune) {
    if (!this.reassigningVersion || !this.selectedTune) return;
    if (targetTune.id === this.selectedTune.id) {
      this.reassigningVersion = null;
      return;
    }

    try {
      await this.db.reassignVersion(
        this.reassigningVersion.id,
        this.selectedTune.id,
        targetTune.id,
        this.reassigningVersion
      );
      this.versions = this.versions.filter(v => v.id !== this.reassigningVersion?.id);
      this.reassigningVersion = null;
    } catch (e) {
      console.error('Error reassigning version', e);
    }
  }

  async deleteVersion(version: Version) {
    if (!this.selectedTune) return;
    if (!confirm('Supprimer cette version ?')) return;

    try {
      await this.db.deleteVersion(version.id, this.selectedTune.id, version.likesCount);
      this.versions = this.versions.filter(v => v.id !== version.id);
    } catch (e) {
      console.error('Error deleting version', e);
    }
  }
}

import { Component, Input, OnInit, inject, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { TranslateModule } from '@ngx-translate/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { Tune, TuneWiki, WikiHistory } from '../../models/models';
import { DbService } from '../../services/db';
import { AuthService } from '../../services/auth';
import { Timestamp } from '@angular/fire/firestore';

@Component({
  selector: 'app-tune-wiki',
  standalone: true,
  imports: [CommonModule, FormsModule, TranslateModule],
  templateUrl: './tune-wiki.html'
})
export class TuneWikiComponent implements OnInit {
  @Input({ required: true }) tune!: Tune;

  private db = inject(DbService);
  private auth = inject(AuthService);

  isEditing = signal(false);
  isLoading = signal(false);
  showHistory = signal(false);
  selectedHistoryId = signal<string | null>(null);
  isCollapsed = signal(false);
  history = signal<WikiHistory[]>([]);
  success = signal<string | null>(null);

  wikiForm: TuneWiki = {
    origin: '',
    history: '',
    characteristics: '',
    variants: '',
    sources: ''
  };

  profile = toSignal(this.auth.profile$);
  isAdmin = computed(() => this.profile()?.role === 'admin');

  hasWiki = computed(() => {
    const w = this.tune.wiki;
    return !!(w && (w.origin || w.history || w.characteristics || w.variants || w.sources));
  });

  ngOnInit() {
    this.resetForm();
    this.initCollapseState();
  }

  initCollapseState() {
    const saved = localStorage.getItem(`wiki_collapsed_${this.tune.id}`);
    if (saved !== null) {
      this.isCollapsed.set(saved === 'true');
    }
  }

  toggleCollapse() {
    const newState = !this.isCollapsed();
    this.isCollapsed.set(newState);
    localStorage.setItem(`wiki_collapsed_${this.tune.id}`, String(newState));
  }

  resetForm() {
    if (this.tune.wiki) {
      this.wikiForm = { ...this.tune.wiki };
    } else {
      this.wikiForm = {
        origin: '',
        history: '',
        characteristics: '',
        variants: '',
        sources: ''
      };
    }
  }

  startEditing() {
    if (!this.profile()) {
       // On pourrait émettre un événement pour demander la connexion
       // ou afficher un message. L'énoncé dit "même pattern que pour les likes"
       // Dans Sally's Garden, les likes redirigent vers /auth si pas connecté
       // Je vais laisser le bouton désactivé ou gérer la redirection.
       return;
    }
    this.resetForm();
    this.isEditing.set(true);
  }

  cancelEditing() {
    this.isEditing.set(false);
    this.resetForm();
  }

  async saveWiki() {
    this.isLoading.set(true);
    try {
      await this.db.updateTuneWiki(this.tune.id, this.wikiForm, this.tune);
      this.tune.wiki = { ...this.wikiForm };
      // Mettre à jour les champs de tracking localement pour l'affichage immédiat
      this.tune.wikiLastEditedAt = Timestamp.now();
      const p = this.profile();
      this.tune.wikiLastEditorName = p ? (p.pseudonym || p.displayName || 'Anonyme') : 'Anonyme';

      this.isEditing.set(false);
      this.showSuccess('COMMON.SUCCESS');
    } catch (e) {
      console.error(e);
    } finally {
      this.isLoading.set(false);
    }
  }

  showSuccess(msg: string) {
    this.success.set(msg);
    setTimeout(() => this.success.set(null), 3000);
  }

  loadHistory() {
    this.showHistory.set(true);
    this.selectedHistoryId.set(null);
    this.db.getWikiHistory(this.tune.id).subscribe(h => {
      this.history.set(h);
    });
  }

  toggleHistoryEntry(id: string) {
    if (this.selectedHistoryId() === id) {
      this.selectedHistoryId.set(null);
    } else {
      this.selectedHistoryId.set(id);
    }
  }

  async restoreVersion(version: WikiHistory) {
    if (!this.isAdmin()) return;

    this.isLoading.set(true);
    try {
      await this.db.restoreWikiVersion(this.tune.id, version.snapshot, this.tune);
      this.tune.wiki = { ...version.snapshot };
      this.tune.wikiLastEditedAt = Timestamp.now();
      const p = this.profile();
      this.tune.wikiLastEditorName = p ? (p.pseudonym || p.displayName || 'Anonyme') : 'Anonyme';

      this.showHistory.set(false);
      this.showSuccess('COMMON.SUCCESS');
    } catch (e) {
      console.error(e);
    } finally {
      this.isLoading.set(false);
    }
  }

  formatDate(date: any): string {
    if (!date) return '';
    const d = date.toDate ? date.toDate() : new Date(date);
    return d.toLocaleDateString();
  }
}

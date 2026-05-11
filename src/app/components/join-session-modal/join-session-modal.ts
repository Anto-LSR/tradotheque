import { Component, Output, EventEmitter } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { TranslateModule } from '@ngx-translate/core';

@Component({
  selector: 'app-join-session-modal',
  standalone: true,
  imports: [CommonModule, FormsModule, TranslateModule],
  template: `
    <div class="fixed inset-0 z-[100] overflow-y-auto bg-black/60 backdrop-blur-sm">
      <div class="flex min-h-full items-center justify-center p-4">
        <div class="bg-white rounded-3xl w-full max-w-md p-8 shadow-2xl animate-in zoom-in duration-300">
        <h2 class="text-2xl font-black text-gray-900 mb-2">{{ 'JAM.GUEST_JOIN_TITLE' | translate }}</h2>
        <p class="text-gray-500 mb-8">{{ 'JAM.SUBTITLE' | translate }}</p>

        <form (ngSubmit)="submit()">
          <div class="mb-8">
            <label class="block text-sm font-bold text-gray-700 mb-2">{{ 'JAM.GUEST_PSEUDO_LABEL' | translate }}</label>
            <input
              type="text"
              [(ngModel)]="displayName"
              name="displayName"
              [placeholder]="'JAM.GUEST_PSEUDO_PLACEHOLDER' | translate"
              class="w-full px-4 py-3 rounded-2xl border border-gray-200 focus:border-primary-500 focus:ring-4 focus:ring-primary-100 outline-none transition-all"
              required
              #inputField
            >
          </div>

          <button
            type="submit"
            [disabled]="!displayName.trim()"
            class="w-full py-4 bg-primary-600 hover:bg-primary-700 disabled:bg-gray-300 text-white font-black rounded-2xl shadow-lg shadow-primary-200 transition-all active:scale-[0.98]"
          >
            {{ 'JAM.GUEST_JOIN_BUTTON' | translate }}
          </button>
        </form>
      </div>
    </div>
  </div>
  `
})
export class JoinSessionModalComponent {
  displayName = '';
  @Output() join = new EventEmitter<string>();

  submit() {
    if (this.displayName.trim()) {
      this.join.emit(this.displayName.trim());
    }
  }
}

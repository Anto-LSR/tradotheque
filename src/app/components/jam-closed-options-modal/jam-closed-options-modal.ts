import { Component, Output, EventEmitter } from '@angular/core';
import { CommonModule } from '@angular/common';
import { TranslateModule } from '@ngx-translate/core';

@Component({
  selector: 'app-jam-closed-options-modal',
  standalone: true,
  imports: [CommonModule, TranslateModule],
  template: `
    <div class="fixed inset-0 z-[100] overflow-y-auto bg-black/60 backdrop-blur-sm">
      <div class="flex min-h-full items-center justify-center p-4">
        <div class="bg-white rounded-3xl w-full max-w-md p-8 shadow-2xl animate-in zoom-in duration-300">
        <div class="w-16 h-16 bg-amber-100 text-amber-600 rounded-2xl flex items-center justify-center mb-6">
          <svg xmlns="http://www.w3.org/2000/svg" class="h-8 w-8" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253" />
          </svg>
        </div>

        <h2 class="text-2xl font-black text-gray-900 mb-2">{{ 'JAM.CLOSED_OPTIONS_TITLE' | translate }}</h2>
        <p class="text-gray-500 mb-8">{{ 'JAM.CLOSED_OPTIONS_HELP' | translate }}</p>

        <div class="flex flex-col gap-3">
          <button
            (click)="select.emit(true)"
            class="w-full py-4 bg-primary-600 hover:bg-primary-700 text-white font-black rounded-2xl shadow-lg shadow-primary-200 transition-all active:scale-[0.98] flex items-center justify-center gap-2"
          >
            <svg xmlns="http://www.w3.org/2000/svg" class="h-5 w-5" viewBox="0 0 20 20" fill="currentColor">
              <path fill-rule="evenodd" d="M3 17a1 1 0 011-1h12a1 1 0 110 2H4a1 1 0 01-1-1zM6.293 6.707a1 1 0 010-1.414l3-3a1 1 0 011.414 0l3 3a1 1 0 01-1.414 1.414L11 5.414V13a1 1 0 11-2 0V5.414L7.707 6.707a1 1 0 01-1.414 0z" clip-rule="evenodd" />
            </svg>
            {{ 'JAM.CLOSED_OPTIONS_IMPORT' | translate }}
          </button>

          <button
            (click)="select.emit(false)"
            class="w-full py-4 bg-gray-100 hover:bg-gray-200 text-gray-700 font-bold rounded-2xl transition-all active:scale-[0.98]"
          >
            {{ 'JAM.CLOSED_OPTIONS_EMPTY' | translate }}
          </button>

          <button
            (click)="cancel.emit()"
            class="mt-2 text-sm text-gray-400 hover:text-gray-600 font-medium transition-colors"
          >
            {{ 'COMMON.CANCEL' | translate }}
          </button>
        </div>
      </div>
    </div>
  </div>
  `
})
export class JamClosedOptionsModalComponent {
  @Output() select = new EventEmitter<boolean>();
  @Output() cancel = new EventEmitter<void>();
}

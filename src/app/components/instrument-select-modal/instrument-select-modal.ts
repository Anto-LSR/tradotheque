import { Component, Input, Output, EventEmitter, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { TranslateModule } from '@ngx-translate/core';
import { Instrument, RepertoireInstrumentInfo, TUNINGS } from '../../models/models';

@Component({
  selector: 'app-instrument-select-modal',
  standalone: true,
  imports: [CommonModule, TranslateModule, FormsModule],
  template: `
    <div class="fixed inset-0 z-[100] overflow-y-auto bg-black/60 backdrop-blur-sm" (click)="onCancel()">
      <div class="flex min-h-full items-center justify-center p-4">
        <div class="bg-white rounded-3xl w-full max-w-md p-8 shadow-2xl" (click)="$event.stopPropagation()">
          <div class="flex justify-between items-center mb-6">
            <h2 class="text-2xl font-black text-gray-900">{{ 'REPERTOIRE_MODAL.TITLE' | translate }}</h2>
            <button (click)="onCancel()" class="p-2 -mr-2 text-gray-400 hover:text-gray-600 transition-colors">
              <svg xmlns="http://www.w3.org/2000/svg" class="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>

          <p class="text-gray-600 mb-8">{{ 'REPERTOIRE_MODAL.SUBTITLE' | translate }}</p>

          <div class="grid grid-cols-1 gap-4 mb-8">
            <div *ngFor="let instrument of instruments" class="flex flex-col gap-2">
              <button
                (click)="toggleInstrument(instrument)"
                class="flex items-center justify-between p-4 rounded-2xl border-2 transition-all text-left"
                [class.border-indigo-600]="isSelected(instrument)"
                [class.bg-indigo-50]="isSelected(instrument)"
                [class.border-gray-100]="!isSelected(instrument)"
                [class.hover:border-indigo-200]="!isSelected(instrument)"
              >
                <span class="font-bold" [class.text-indigo-700]="isSelected(instrument)" [class.text-gray-700]="!isSelected(instrument)">
                  {{ 'INSTRUMENTS.' + instrument | translate }}
                </span>
                <div
                  class="w-6 h-6 rounded-full border-2 flex items-center justify-center transition-all"
                  [class.bg-indigo-600]="isSelected(instrument)"
                  [class.border-indigo-600]="isSelected(instrument)"
                  [class.border-gray-300]="!isSelected(instrument)"
                >
                  <svg *ngIf="isSelected(instrument)" xmlns="http://www.w3.org/2000/svg" class="h-4 w-4 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path stroke-linecap="round" stroke-linejoin="round" stroke-width="3" d="M5 13l4 4L19 7" />
                  </svg>
                </div>
              </button>

              <!-- Accordage et Tonalité si sélectionné -->
              <div *ngIf="isSelected(instrument)" class="grid grid-cols-2 gap-2 px-2 pb-2 animate-in fade-in slide-in-from-top-2">
                <div class="flex flex-col gap-1">
                  <label class="text-[10px] font-bold text-gray-400 uppercase tracking-wider ml-1">{{ 'COMMON.TUNING' | translate }}</label>
                  <select
                    [(ngModel)]="detailsMap[instrument].tuning"
                    class="w-full p-2 bg-gray-50 border border-gray-100 rounded-xl text-xs focus:ring-2 focus:ring-indigo-500 outline-none"
                  >
                    <option [value]="undefined">{{ 'SUBMIT_PAGE.CHOOSE_TUNING' | translate }}</option>
                    <option *ngFor="let t of getTunings(instrument)" [value]="t">{{ t }}</option>
                  </select>
                </div>
                <div class="flex flex-col gap-1">
                  <label class="text-[10px] font-bold text-gray-400 uppercase tracking-wider ml-1">{{ 'COMMON.KEY' | translate }}</label>
                  <input
                    type="text"
                    [(ngModel)]="detailsMap[instrument].key"
                    [placeholder]="'Ex: G, D, Am...'"
                    class="w-full p-2 bg-gray-50 border border-gray-100 rounded-xl text-xs focus:ring-2 focus:ring-indigo-500 outline-none"
                  >
                </div>
              </div>
            </div>
          </div>

          <div class="flex gap-4">
            <button
              (click)="onCancel()"
              class="flex-1 px-6 py-4 rounded-2xl font-bold text-gray-500 hover:bg-gray-100 transition-colors"
            >
              {{ 'REPERTOIRE_MODAL.CANCEL' | translate }}
            </button>
            <button
              (click)="onValidate()"
              [disabled]="selectedInstruments.size === 0"
              class="flex-[2] px-6 py-4 rounded-2xl font-bold text-white bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 disabled:cursor-not-allowed shadow-lg shadow-indigo-200 transition-all active:scale-95"
            >
              {{ 'REPERTOIRE_MODAL.VALIDATE' | translate }}
            </button>
          </div>
        </div>
      </div>
    </div>
  `
})
export class InstrumentSelectModalComponent implements OnInit {
  @Input() initialInstruments: string[] = [];
  @Input() initialDetails: RepertoireInstrumentInfo[] = [];
  @Output() validate = new EventEmitter<{ instruments: string[], details: RepertoireInstrumentInfo[] }>();
  @Output() cancel = new EventEmitter<void>();

  instruments = Object.values(Instrument);
  selectedInstruments = new Set<string>();
  detailsMap: Record<string, RepertoireInstrumentInfo> = {};

  ngOnInit() {
    this.instruments.forEach(inst => {
      const existing = this.initialDetails?.find(d => d.instrument === inst);
      this.detailsMap[inst] = existing ? { ...existing } : { instrument: inst };
    });

    this.initialInstruments.forEach(i => this.selectedInstruments.add(i));
  }

  getTunings(instrument: string): string[] {
    return TUNINGS[instrument] || [];
  }

  toggleInstrument(instrument: string) {
    if (this.selectedInstruments.has(instrument)) {
      this.selectedInstruments.delete(instrument);
    } else {
      this.selectedInstruments.add(instrument);
    }
  }

  isSelected(instrument: string): boolean {
    return this.selectedInstruments.has(instrument);
  }

  onValidate() {
    const instruments = Array.from(this.selectedInstruments);
    const details = instruments.map(inst => this.detailsMap[inst]);
    this.validate.emit({ instruments, details });
  }

  onCancel() {
    this.cancel.emit();
  }
}

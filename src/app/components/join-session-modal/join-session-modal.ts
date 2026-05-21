import { Component, Output, EventEmitter, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { TranslateModule } from '@ngx-translate/core';
import { Instrument } from '../../models/models';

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
          <div class="mb-6">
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

          <div class="mb-8">
            <label class="block text-sm font-bold text-gray-700 mb-2">{{ 'JAM.SELECT_INSTRUMENT' | translate }}</label>
            <select
              [(ngModel)]="instrument"
              name="instrument"
              class="w-full px-4 py-3 rounded-2xl border border-gray-200 focus:border-primary-500 focus:ring-4 focus:ring-primary-100 outline-none bg-white appearance-none transition-all"
            >
              <option value="">-- {{ 'JAM.NO_INSTRUMENT' | translate }} --</option>
              <option *ngFor="let inst of instruments" [value]="inst">
                {{ 'INSTRUMENTS.' + inst | translate }}
              </option>
            </select>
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
export class JoinSessionModalComponent implements OnInit {
  displayName = '';
  instrument = '';
  instruments = Object.values(Instrument);

  @Output() join = new EventEmitter<{displayName: string, instrument: string}>();

  ngOnInit() {
    const cached = localStorage.getItem('jam_guest_info');
    if (cached) {
      try {
        const info = JSON.parse(cached);
        this.displayName = info.displayName || '';
        this.instrument = info.instrument || '';
      } catch (e) {}
    }
  }

  submit() {
    if (this.displayName.trim()) {
      const data = {
        displayName: this.displayName.trim(),
        instrument: this.instrument
      };
      localStorage.setItem('jam_guest_info', JSON.stringify(data));
      this.join.emit(data);
    }
  }
}

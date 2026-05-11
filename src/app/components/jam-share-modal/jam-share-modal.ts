import { Component, Input, OnInit, Output, EventEmitter } from '@angular/core';
import { CommonModule } from '@angular/common';
import * as QRCode from 'qrcode';
import { TranslateModule } from '@ngx-translate/core';

@Component({
  selector: 'app-jam-share-modal',
  standalone: true,
  imports: [CommonModule, TranslateModule],
  template: `
    <div class="fixed inset-0 z-[100] overflow-y-auto bg-black/60 backdrop-blur-sm">
      <div class="flex min-h-full items-center justify-center p-4">
        <div class="bg-white rounded-3xl w-full max-w-md p-8 shadow-2xl animate-in zoom-in duration-300">
        <div class="flex justify-between items-center mb-6">
          <h2 class="text-2xl font-black text-gray-900">{{ 'JAM.SHARE' | translate }}</h2>
          <button (click)="close.emit()" class="text-gray-400 hover:text-gray-600">
            <svg xmlns="http://www.w3.org/2000/svg" class="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        <div class="flex flex-col items-center">
          <div class="p-4 bg-gray-50 rounded-3xl mb-6">
            <canvas id="qrcode-canvas"></canvas>
          </div>

          <div class="w-full space-y-4">
            <div>
              <label class="block text-xs font-bold text-gray-400 uppercase tracking-wider mb-2">{{ 'JAM.JOIN_CODE_LABEL' | translate }}</label>
              <div class="flex gap-2">
                <div class="flex-grow px-4 py-3 bg-gray-100 rounded-2xl font-mono font-bold text-center text-lg">{{ sessionId }}</div>
                <button (click)="copyToClipboard(sessionId)" class="px-4 py-3 bg-white border border-gray-200 rounded-2xl hover:bg-gray-50 transition-colors">
                   <svg xmlns="http://www.w3.org/2000/svg" class="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M8 5H6a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2v-1M8 5a2 2 0 002 2h2a2 2 0 002-2M8 5a2 2 0 012-2h2a2 2 0 012 2m0 0h2a2 2 0 012 2v3m2 4H10m0 0l3-3m-3 3l3 3" />
                   </svg>
                </button>
              </div>
            </div>

            <div>
              <label class="block text-xs font-bold text-gray-400 uppercase tracking-wider mb-2">Lien direct</label>
              <div class="flex gap-2">
                <input
                  type="text"
                  [value]="shareUrl"
                  readonly
                  class="flex-grow px-4 py-3 bg-gray-100 rounded-2xl text-sm outline-none overflow-hidden text-ellipsis"
                >
                <button (click)="copyToClipboard(shareUrl)" class="px-4 py-3 bg-white border border-gray-200 rounded-2xl hover:bg-gray-50 transition-colors">
                   <svg xmlns="http://www.w3.org/2000/svg" class="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M8 5H6a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2v-1M8 5a2 2 0 002 2h2a2 2 0 002-2M8 5a2 2 0 012-2h2a2 2 0 012 2m0 0h2a2 2 0 012 2v3m2 4H10m0 0l3-3m-3 3l3 3" />
                   </svg>
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>
  `
})
export class JamShareModalComponent implements OnInit {
  @Input({ required: true }) sessionId!: string;
  @Output() close = new EventEmitter<void>();

  get shareUrl() {
    return window.location.href;
  }

  ngOnInit() {
    setTimeout(() => {
      this.generateQRCode();
    }, 0);
  }

  async generateQRCode() {
    const canvas = document.getElementById('qrcode-canvas');
    if (canvas) {
      await QRCode.toCanvas(canvas, this.shareUrl, {
        width: 200,
        margin: 2,
        color: {
          dark: '#000000',
          light: '#F9FAFB'
        }
      });
    }
  }

  copyToClipboard(text: string) {
    navigator.clipboard.writeText(text).then(() => {
      alert("Copié dans le presse-papier !");
    });
  }
}

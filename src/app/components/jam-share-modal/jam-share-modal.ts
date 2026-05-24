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
        <div class="bg-white rounded-3xl w-full max-w-md p-8 shadow-2xl animate-in zoom-in duration-300 relative">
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

          <div class="w-full space-y-6">
            <!-- Code de session -->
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

            <!-- Lien d'invitation membre -->
            <div>
              <label class="block text-xs font-bold text-gray-400 uppercase tracking-wider mb-2">
                {{ 'JAM.INVITE_LINK_LABEL' | translate }}
              </label>
              <p class="text-xs text-gray-400 mb-2">{{ 'JAM.INVITE_LINK_HINT' | translate }}</p>
              <div class="flex gap-2">
                <input
                  type="text"
                  [value]="memberInviteUrl"
                  readonly
                  class="flex-grow px-4 py-3 bg-amber-50 border border-amber-200 rounded-2xl text-sm outline-none overflow-hidden text-ellipsis"
                >
                <button (click)="copyToClipboard(memberInviteUrl)" class="px-4 py-3 bg-white border border-gray-200 rounded-2xl hover:bg-gray-50 transition-colors">
                  <svg xmlns="http://www.w3.org/2000/svg" class="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M8 5H6a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2v-1M8 5a2 2 0 002 2h2a2 2 0 002-2M8 5a2 2 0 012-2h2a2 2 0 012 2m0 0h2a2 2 0 012 2v3m2 4H10m0 0l3-3m-3 3l3 3" />
                  </svg>
                </button>
              </div>
            </div>

            <!-- Lien de consultation -->
            <div>
              <label class="block text-xs font-bold text-gray-400 uppercase tracking-wider mb-2">
                {{ 'JAM.VIEW_LINK_LABEL' | translate }}
              </label>
              <p class="text-xs text-gray-400 mb-2">{{ 'JAM.VIEW_LINK_HINT' | translate }}</p>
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

        <!-- Toast de confirmation -->
        <div *ngIf="copied" class="absolute bottom-8 left-1/2 -translate-x-1/2 bg-gray-900 text-white px-4 py-2 rounded-full text-xs font-bold shadow-lg animate-in fade-in slide-in-from-bottom-2 duration-300">
          {{ 'COMMON.COPIED' | translate }}
        </div>
      </div>
    </div>
  </div>
  `
})
export class JamShareModalComponent implements OnInit {
  @Input({ required: true }) sessionId!: string;
  @Output() close = new EventEmitter<void>();

  copied = false;

  get shareUrl(): string {
    const url = new URL(window.location.href);
    url.searchParams.delete('member');
    return url.toString();
  }

  get memberInviteUrl(): string {
    const url = new URL(window.location.href);
    url.searchParams.set('member', '1');
    return url.toString();
  }

  ngOnInit() {
    setTimeout(() => {
      this.generateQRCode();
    }, 0);
  }

  async generateQRCode() {
    const canvas = document.getElementById('qrcode-canvas');
    if (canvas) {
      await QRCode.toCanvas(canvas, this.memberInviteUrl, {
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
      this.copied = true;
      setTimeout(() => this.copied = false, 2000);
    });
  }
}

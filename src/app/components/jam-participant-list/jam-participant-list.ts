import { Component, Input, Output, EventEmitter, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { JamParticipant, Instrument } from '../../models/models';
import { TranslateModule } from '@ngx-translate/core';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'app-jam-participant-list',
  standalone: true,
  imports: [CommonModule, TranslateModule, RouterLink],
  template: `
    <div class="bg-white rounded-3xl shadow-sm border border-gray-100 p-6 h-full">
      <h3 class="text-lg font-black text-gray-900 mb-6 flex items-center gap-2">
        <svg xmlns="http://www.w3.org/2000/svg" class="h-6 w-6 text-primary-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197M13 7a4 4 0 11-8 0 4 4 0 018 0z" />
        </svg>
        {{ 'JAM.PARTICIPANTS' | translate }} ({{ participants.length }})
      </h3>

      <div class="space-y-3">
        <div *ngFor="let p of participants" class="flex items-center justify-between p-2 rounded-2xl bg-gray-50 border border-gray-100 gap-3" [ngClass]="{'opacity-50 grayscale-[0.5]': isExcluded(p)}">
          <div class="flex items-center gap-3 min-w-0 flex-1">
            <!-- Checkbox pour filtrage -->
            <button
              (click)="toggleFilter.emit(p)"
              class="w-6 h-6 rounded-lg border-2 flex items-center justify-center transition-all flex-shrink-0"
              [ngClass]="isExcluded(p) ? 'border-gray-300 bg-white' : 'border-primary-500 bg-primary-500 text-white'"
            >
              <svg *ngIf="!isExcluded(p)" xmlns="http://www.w3.org/2000/svg" class="h-4 w-4" viewBox="0 0 20 20" fill="currentColor">
                <path fill-rule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clip-rule="evenodd" />
              </svg>
            </button>

            <div class="relative flex-shrink-0">
              <div class="w-10 h-10 rounded-xl bg-primary-100 text-primary-600 flex items-center justify-center font-bold">
                {{ p.displayName.charAt(0).toUpperCase() }}
              </div>
              <!-- Couronne pour l'OP sur l'avatar -->
              <div *ngIf="p.userId === createdBy" class="absolute -bottom-1 -right-1 bg-amber-400 text-white p-0.5 rounded-full shadow-sm border border-white" [title]="'JAM.CREATOR' | translate">
                <svg xmlns="http://www.w3.org/2000/svg" class="h-3 w-3" viewBox="0 0 20 20" fill="currentColor">
                  <path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.07 3.292a1 1 0 00.95.69h3.462c.969 0 1.371 1.24.588 1.81l-2.8 2.034a1 1 0 00-.364 1.118l1.07 3.292c.3.921-.755 1.688-1.54 1.118l-2.8-2.034a1 1 0 00-1.175 0l-2.8 2.034c-.784.57-1.838-.197-1.539-1.118l1.07-3.292a1 1 0 00-.364-1.118L2.98 8.72c-.783-.57-.38-1.81.588-1.81h3.461a1 1 0 00.951-.69l1.07-3.292z" />
                </svg>
              </div>
            </div>
            <div class="flex flex-col min-w-0">
              <ng-container *ngIf="p.userId; else guestName">
                <a [routerLink]="['/profile', p.userId]" class="font-bold text-gray-900 truncate hover:text-primary-600 transition-colors" [title]="p.displayName">
                  {{ p.displayName }}
                </a>
              </ng-container>
              <ng-template #guestName>
                <span class="font-bold text-gray-900 truncate" [title]="p.displayName">{{ p.displayName }}</span>
              </ng-template>

              <div class="mt-1">
                <ng-container *ngIf="isMe(p) || canModerate; else staticInstrument">
                  <select
                    (change)="onUpdateInstrument(p, $event)"
                    class="text-[10px] px-2 py-0.5 bg-primary-100 text-primary-700 rounded-full font-bold border border-primary-200 uppercase tracking-wider outline-none cursor-pointer"
                  >
                    <option value="">-- {{ 'JAM.NO_INSTRUMENT' | translate }} --</option>
                    <option *ngFor="let inst of instruments" [value]="inst" [selected]="p.instrument === inst">
                      {{ 'INSTRUMENTS.' + inst | translate }}
                    </option>
                  </select>
                </ng-container>
                <ng-template #staticInstrument>
                  <span *ngIf="p.instrument" class="text-[10px] px-2 py-0.5 bg-primary-50 text-primary-700 rounded-full font-bold border border-primary-100 uppercase tracking-wider">
                    {{ 'INSTRUMENTS.' + p.instrument | translate }}
                  </span>
                </ng-template>
              </div>

              <span class="text-[10px] text-gray-500 uppercase font-bold tracking-wider truncate mt-0.5">
                {{ p.userId ? ('JAM.MEMBER' | translate) : ('JAM.GUEST' | translate) }}
              </span>
            </div>
          </div>

          <div class="flex items-center gap-1 flex-shrink-0 justify-end min-w-[88px]">
            <!-- Actions de modération -->
            <button
              *ngIf="p.userId"
              (click)="canModerate && isCreator && p.userId !== currentUserId ? toggleModeration.emit(p.userId) : null"
              [disabled]="!isCreator || p.userId === currentUserId"
              class="w-11 h-11 flex items-center justify-center transition-colors rounded-xl"
              [ngClass]="{
                'text-amber-500 bg-amber-50': isModerator(p.userId),
                'text-gray-300': !isModerator(p.userId),
                'cursor-pointer hover:bg-white hover:shadow-sm': isCreator && p.userId !== currentUserId,
                'cursor-default opacity-50': !isCreator || p.userId === currentUserId
              }"
              [title]="(isModerator(p.userId) ? 'JAM.REMOVE_MODERATION' : 'JAM.GIVE_MODERATION') | translate"
            >
              <svg xmlns="http://www.w3.org/2000/svg" class="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
              </svg>
            </button>

            <button
              *ngIf="canModerate && p.userId !== currentUserId"
              (click)="banParticipant.emit(p)"
              class="w-11 h-11 flex items-center justify-center text-gray-400 hover:text-red-600 hover:bg-white hover:shadow-sm rounded-xl transition-all"
              [title]="'JAM.BAN_USER' | translate"
            >
              <svg xmlns="http://www.w3.org/2000/svg" class="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M13 7a4 4 0 11-8 0 4 4 0 018 0zM9 14a6 6 0 00-6 6v1h12v-1a6 6 0 00-6-6zM21 12h-6" />
              </svg>
            </button>
          </div>
        </div>
      </div>
    </div>
  `
})
export class JamParticipantListComponent implements OnInit {
  @Input() participants: JamParticipant[] = [];
  @Input() moderators: string[] = [];
  @Input() createdBy: string = '';
  @Input() currentUserId: string | null = null;
  @Input() sessionId: string = '';
  @Input() isCreator: boolean = false;
  @Input() canModerate: boolean = false;
  @Input() excludedParticipantKeys: Set<string> = new Set();

  @Output() toggleModeration = new EventEmitter<string>();
  @Output() banParticipant = new EventEmitter<JamParticipant>();
  @Output() updateInstrument = new EventEmitter<{p: JamParticipant, instrument: string}>();
  @Output() toggleFilter = new EventEmitter<JamParticipant>();

  instruments = Object.values(Instrument);
  private myGuestName: string | null = null;

  ngOnInit() {
    this.myGuestName = localStorage.getItem(`jam_guest_${this.sessionId}`);
  }

  isMe(p: JamParticipant): boolean {
    if (this.currentUserId && p.userId === this.currentUserId) return true;
    if (!p.userId && this.myGuestName && p.displayName === this.myGuestName) return true;
    return false;
  }

  isExcluded(p: JamParticipant): boolean {
    const key = p.userId || p.displayName;
    return this.excludedParticipantKeys.has(key);
  }

  onUpdateInstrument(p: JamParticipant, event: any) {
    const instrument = event.target.value;
    this.updateInstrument.emit({p, instrument});
  }

  isModerator(userId: string | null): boolean {
    return !!userId && this.moderators.includes(userId);
  }
}

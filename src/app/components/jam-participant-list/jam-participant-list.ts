import { Component, Input, Output, EventEmitter, OnInit, HostListener } from '@angular/core';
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

      <div class="grid grid-cols-1 gap-3">
        @for (participant of participants; track (participant.userId || participant.displayName)) {
          <div class="flex items-start gap-3 p-4 bg-white rounded-2xl border border-gray-100 shadow-sm transition-all"
               [ngClass]="{'opacity-50 grayscale-[0.5] bg-gray-50/50 border-transparent': isExcluded(participant)}">

            <!-- Checkbox -->
            <div class="flex-shrink-0 mt-1">
              <button
                (click)="toggleFilter.emit(participant)"
                class="w-6 h-6 rounded-full flex items-center justify-center transition-all border-2"
                [ngClass]="isExcluded(participant)
                  ? 'border-gray-300 bg-white text-gray-300'
                  : 'bg-primary-500 border-primary-500 text-white shadow-sm shadow-primary-500/30'">
                <svg class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path stroke-linecap="round" stroke-linejoin="round" stroke-width="3" d="M5 13l4 4L19 7"/>
                </svg>
              </button>
            </div>

            <!-- Avatar -->
            <div class="flex-shrink-0">
              <div class="relative">
                <div class="w-10 h-10 rounded-full bg-primary-100 flex items-center justify-center border border-gray-200 overflow-hidden shadow-sm">
                  <span class="text-primary-700 font-bold text-sm">
                    {{ participant.displayName?.charAt(0)?.toUpperCase() }}
                  </span>
                </div>
                <!-- Couronne pour le créateur -->
                @if (participant.userId === createdBy) {
                  <div class="absolute -top-1 -right-1 bg-amber-400 text-white p-0.5 rounded-full shadow-sm border border-white rotate-12"
                       [title]="'JAM.CREATOR' | translate">
                    <svg xmlns="http://www.w3.org/2000/svg" class="h-3 w-3" viewBox="0 0 20 20" fill="currentColor">
                      <path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.07 3.292a1 1 0 00.95.69h3.462c.969 0 1.371 1.24.588 1.81l-2.8 2.034a1 1 0 00-.364 1.118l1.07 3.292c.3.921-.755 1.688-1.54 1.118l-2.8-2.034a1 1 0 00-1.175 0l-2.8 2.034c-.784.57-1.838-.197-1.539-1.118l1.07-3.292a1 1 0 00-.364-1.118L2.98 8.72c-.783-.57-.38-1.81.588-1.81h3.461a1 1 0 00.951-.69l1.07-3.292z" />
                    </svg>
                  </div>
                }
              </div>
            </div>

            <!-- Infos — prend tout l'espace disponible -->
            <div class="flex-1 min-w-0">

              <!-- Ligne nom + badge rôle -->
              <div class="flex items-center gap-2 flex-wrap">
                @if (participant.userId) {
                  <a [routerLink]="['/profile', participant.userId]"
                     class="font-bold text-gray-900 truncate hover:text-primary-600 transition-colors">
                    {{ participant.displayName }}
                  </a>
                } @else {
                  <span class="font-bold text-gray-900 truncate">{{ participant.displayName }}</span>
                }

                @if (isModerator(participant.userId) || participant.userId === createdBy) {
                  <span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-bold bg-amber-100 text-amber-700 border border-amber-200 flex-shrink-0">
                    <svg class="w-3 h-3" fill="currentColor" viewBox="0 0 20 20">
                      <path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.07 3.292a1 1 0 00.95.69h3.462c.969 0 1.371 1.24.588 1.81l-2.8 2.034a1 1 0 00-.364 1.118l1.07 3.292c.3.921-.755 1.688-1.54 1.118l-2.8-2.034a1 1 0 00-1.175 0l-2.8 2.034c-.784.57-1.838-.197-1.539-1.118l1.07-3.292a1 1 0 00-.364-1.118L2.98 8.72c-.783-.57-.38-1.81.588-1.81h3.461a1 1 0 00.951-.69l1.07-3.292z"/>
                    </svg>
                    {{ 'JAM.MODERATOR' | translate }}
                  </span>
                } @else {
                  <span class="px-2 py-0.5 rounded-full text-xs font-medium bg-gray-100 text-gray-500 flex-shrink-0">
                    {{ (participant.userId ? 'JAM.MEMBER' : 'JAM.GUEST') | translate }}
                  </span>
                }
              </div>

              <!-- Sélecteur instrument -->
              <div class="mt-2">
                @if (isMe(participant) || canModerate) {
                  <div class="relative">
                    <select
                      [value]="participant.instrument || ''"
                      (change)="onInstrumentChange($event, participant)"
                      class="w-full text-sm font-semibold text-primary-700 bg-primary-50 border border-primary-100 rounded-xl px-3 py-2 appearance-none cursor-pointer focus:outline-none focus:ring-2 focus:ring-primary-200">
                      <option value="">-- {{ 'JAM.NO_INSTRUMENT' | translate }} --</option>
                      @for (instrument of instruments; track instrument) {
                        <option [value]="instrument">{{ 'INSTRUMENTS.' + instrument | translate }}</option>
                      }
                    </select>
                    <div class="absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none text-primary-500">
                      <svg xmlns="http://www.w3.org/2000/svg" class="h-4 w-4" viewBox="0 0 20 20" fill="currentColor">
                        <path fill-rule="evenodd" d="M5.293 7.293a1 1 0 011.414 0L10 10.586l3.293-3.293a1 1 0 111.414 1.414l-4 4a1 1 0 01-1.414 0l-4-4a1 1 0 010-1.414z" clip-rule="evenodd" />
                      </svg>
                    </div>
                  </div>
                } @else {
                  <div class="px-3 py-2 bg-gray-50 border border-gray-100 rounded-xl text-sm font-medium text-gray-600">
                    {{ participant.instrument ? ('INSTRUMENTS.' + participant.instrument | translate) : ('JAM.NO_INSTRUMENT' | translate) }}
                  </div>
                }
              </div>

            </div>

            <!-- Actions admin (visible uniquement si canModerate && pas soi-même) -->
            @if (canModerate && participant.userId !== currentUserId) {
              <div class="flex-shrink-0 relative">
                <button
                  (click)="toggleMenu(participant.userId || participant.displayName, $event)"
                  class="p-2 rounded-xl text-gray-400 hover:text-gray-600 hover:bg-gray-100 transition-colors"
                  [title]="'JAM.PARTICIPANT_ACTIONS' | translate">
                  <svg class="w-5 h-5" fill="currentColor" viewBox="0 0 24 24">
                    <path d="M12 5a1.5 1.5 0 110-3 1.5 1.5 0 010 3zm0 7a1.5 1.5 0 110-3 1.5 1.5 0 010 3zm0 7a1.5 1.5 0 110-3 1.5 1.5 0 010 3z"/>
                  </svg>
                </button>

                @if (openMenuId === (participant.userId || participant.displayName)) {
                  <div class="absolute right-0 top-full mt-1 z-50 bg-white border border-gray-200 rounded-xl shadow-lg p-1 min-w-max"
                       (click)="$event.stopPropagation()">

                    <!-- Invitation (Uniquement si participant a un compte et n'est pas déjà modérateur/invité) -->
                    @if (participant.userId && !isModerator(participant.userId) && participant.userId !== createdBy && !isInvited(participant.userId)) {
                      <button (click)="onInviteParticipant(participant)"
                        class="flex items-center gap-2 w-full px-3 py-2 rounded-lg text-sm font-medium text-primary-600 hover:bg-primary-50 transition-colors">
                        <svg class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M18 9v3m0 0v3m0-3h3m-3 0H15m-2-5a4 4 0 11-8 0 4 4 0 018 0zM3 20a6 6 0 0112 0v1H3v-1z" />
                        </svg>
                        {{ 'JAM.INVITE_AS_MEMBER' | translate }}
                      </button>
                    }

                    @if (participant.userId) {
                      @if (!isModerator(participant.userId)) {
                        <button (click)="promoteParticipant(participant)"
                          class="flex items-center gap-2 w-full px-3 py-2 rounded-lg text-sm font-medium text-amber-600 hover:bg-amber-50 transition-colors">
                          <svg class="w-4 h-4" fill="currentColor" viewBox="0 0 20 20">
                            <path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.07 3.292a1 1 0 00.95.69h3.462c.969 0 1.371 1.24.588 1.81l-2.8 2.034a1 1 0 00-.364 1.118l1.07 3.292c.3.921-.755 1.688-1.54 1.118l-2.8-2.034a1 1 0 00-1.175 0l-2.8 2.034c-.784.57-1.838-.197-1.539-1.118l1.07-3.292a1 1 0 00-.364-1.118L2.98 8.72c-.783-.57-.38-1.81.588-1.81h3.461a1 1 0 00.951-.69l1.07-3.292z"/>
                          </svg>
                          {{ 'JAM.PROMOTE_MODERATOR' | translate }}
                        </button>
                      } @else if (participant.userId !== createdBy) {
                        <button (click)="demoteParticipant(participant)"
                          class="flex items-center gap-2 w-full px-3 py-2 rounded-lg text-sm font-medium text-gray-600 hover:bg-gray-50 transition-colors">
                          <svg class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M20 12H4"/>
                          </svg>
                          {{ 'JAM.DEMOTE_MEMBER' | translate }}
                        </button>
                      }

                      <!-- Séparateur -->
                      <div class="border-t border-gray-100 my-1"></div>
                    }

                    <!-- Exclure -->
                    <button (click)="removeParticipant(participant)"
                      class="flex items-center gap-2 w-full px-3 py-2 rounded-lg text-sm font-medium text-red-500 hover:bg-red-50 transition-colors">
                      <svg class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M13 7a4 4 0 11-8 0 4 4 0 018 0zM9 14a6 6 0 00-6 6v1h12v-1a6 6 0 00-6-6zM21 12h-6"/>
                      </svg>
                      {{ 'JAM.REMOVE_PARTICIPANT' | translate }}
                    </button>

                  </div>
                }
              </div>
            }

          </div>
        }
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
  @Input() invitedMembers: string[] = [];
  @Input() excludedParticipantKeys: Set<string> = new Set();

  @Output() toggleFilter = new EventEmitter<JamParticipant>();
  @Output() toggleModeration = new EventEmitter<string>();
  @Output() inviteParticipant = new EventEmitter<JamParticipant>();
  @Output() banParticipant = new EventEmitter<JamParticipant>();
  @Output() updateInstrument = new EventEmitter<{p: JamParticipant, instrument: string}>();

  instruments = Object.values(Instrument);
  private myGuestName: string | null = null;
  openMenuId: string | null = null;

  ngOnInit() {
    this.myGuestName = localStorage.getItem(`jam_guest_${this.sessionId}`);
  }

  toggleMenu(userId: string | null, event: Event): void {
    if (!userId) return;
    event.stopPropagation();
    this.openMenuId = this.openMenuId === userId ? null : userId;
  }

  @HostListener('document:click')
  onDocumentClick(): void {
    this.openMenuId = null;
  }

  promoteParticipant(p: JamParticipant): void {
    if (p.userId) {
      this.toggleModeration.emit(p.userId);
      this.openMenuId = null;
    }
  }

  onInviteParticipant(p: JamParticipant): void {
    this.inviteParticipant.emit(p);
    this.openMenuId = null;
  }

  demoteParticipant(p: JamParticipant): void {
    if (p.userId) {
      this.toggleModeration.emit(p.userId);
      this.openMenuId = null;
    }
  }

  removeParticipant(p: JamParticipant): void {
    this.banParticipant.emit(p);
    this.openMenuId = null;
  }

  onInstrumentChange(event: any, p: JamParticipant): void {
    const instrument = event.target.value;
    this.updateInstrument.emit({p, instrument});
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

  isModerator(userId: string | null): boolean {
    return !!userId && this.moderators.includes(userId);
  }

  isInvited(userId: string | null): boolean {
    return !!userId && this.invitedMembers.includes(userId);
  }
}

import { Component, Input } from '@angular/core';
import { CommonModule } from '@angular/common';
import { JamParticipant } from '../../models/models';
import { TranslateModule } from '@ngx-translate/core';

@Component({
  selector: 'app-jam-participant-list',
  standalone: true,
  imports: [CommonModule, TranslateModule],
  template: `
    <div class="bg-white rounded-3xl shadow-sm border border-gray-100 p-6 h-full">
      <h3 class="text-lg font-black text-gray-900 mb-6 flex items-center gap-2">
        <svg xmlns="http://www.w3.org/2000/svg" class="h-6 w-6 text-primary-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197M13 7a4 4 0 11-8 0 4 4 0 018 0z" />
        </svg>
        {{ 'JAM.PARTICIPANTS' | translate }} ({{ participants.length }})
      </h3>

      <div class="space-y-3">
        <div *ngFor="let p of participants" class="flex items-center gap-3 p-2 rounded-2xl bg-gray-50 border border-gray-100">
          <div class="w-10 h-10 rounded-xl bg-primary-100 text-primary-600 flex items-center justify-center font-bold">
            {{ p.displayName.charAt(0).toUpperCase() }}
          </div>
          <div class="flex flex-col">
            <span class="font-bold text-gray-900">{{ p.displayName }}</span>
            <span class="text-[10px] text-gray-500 uppercase font-bold tracking-wider">
              {{ p.userId ? 'Membre' : 'Invité' }}
            </span>
          </div>
        </div>
      </div>
    </div>
  `
})
export class JamParticipantListComponent {
  @Input() participants: JamParticipant[] = [];
}

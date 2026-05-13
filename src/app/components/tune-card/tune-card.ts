import { Component, Input, ChangeDetectionStrategy } from '@angular/core';
import { Tune } from '../../models/models';
import { RouterLink } from '@angular/router';
import { CommonModule } from '@angular/common';

import { TranslateModule } from '@ngx-translate/core';
import { KnowTuneButtonComponent } from '../know-tune-button/know-tune-button';

@Component({
  selector: 'app-tune-card',
  standalone: true,
  imports: [CommonModule, RouterLink, TranslateModule, KnowTuneButtonComponent],
  templateUrl: './tune-card.html',
  styleUrl: './tune-card.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TuneCard {
  @Input({ required: true }) tune!: Tune;
}

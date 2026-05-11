import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';
import { TranslateModule } from '@ngx-translate/core';

@Component({
  selector: 'app-jam-help',
  standalone: true,
  imports: [CommonModule, RouterModule, TranslateModule],
  templateUrl: './jam-help.html',
  styleUrl: './jam-help.css'
})
export class JamHelpComponent {}

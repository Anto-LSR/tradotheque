import { Component, inject, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';
import { TranslateModule } from '@ngx-translate/core';
import { SeoService } from '../../services/seo';

@Component({
  selector: 'app-jam-help',
  standalone: true,
  imports: [CommonModule, RouterModule, TranslateModule],
  templateUrl: './jam-help.html',
  styleUrl: './jam-help.css'
})
export class JamHelpComponent implements OnInit {
  private seo = inject(SeoService);

  ngOnInit() {
    this.seo.updateTags({
      titleKey: 'PAGES.JAM_HELP',
      descriptionKey: 'JAM_HELP.SUBTITLE',
      url: '/jam-help'
    });
  }
}

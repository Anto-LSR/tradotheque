import { Component, inject, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';
import { TranslateModule } from '@ngx-translate/core';
import { SeoService } from '../../services/seo';

@Component({
  selector: 'app-onboarding-help',
  standalone: true,
  imports: [CommonModule, RouterModule, TranslateModule],
  templateUrl: './onboarding-help.html'
})
export class OnboardingHelpComponent implements OnInit {
  private seo = inject(SeoService);

  ngOnInit() {
    this.seo.updateTags({
      titleKey: 'PAGES.ONBOARDING_HELP',
      descriptionKey: 'ONBOARDING.STEP1_TEXT',
      url: '/onboarding-help'
    });
  }
}

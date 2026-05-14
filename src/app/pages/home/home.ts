import { Component, inject, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { DbService } from '../../services/db';
import { SeoService } from '../../services/seo';
import { Tune, Version } from '../../models/models';
import { SearchBar } from '../../components/search-bar/search-bar';
import { TuneCard } from '../../components/tune-card/tune-card';
import { VersionCard } from '../../components/version-card/version-card';
import { AddVersionActionComponent } from '../../components/add-version-banner/add-version-action';
import { Observable } from 'rxjs';
import { RouterModule } from '@angular/router';

import { TranslateModule } from '@ngx-translate/core';

@Component({
  selector: 'app-home',
  standalone: true,
  imports: [CommonModule, SearchBar, TuneCard, VersionCard, TranslateModule, RouterModule, AddVersionActionComponent],
  templateUrl: './home.html',
  styleUrl: './home.css',
})
export class HomeComponent implements OnInit {
  private dbService = inject(DbService);
  private seo = inject(SeoService);

  popularTunes$!: Observable<Tune[]>;
  recentVersions$!: Observable<Version[]>;

  ngOnInit() {
    this.seo.updateTags({
      titleKey: 'PAGES.HOME',
      descriptionKey: 'HOME.SUBTITLE',
      url: '/'
    });
    this.popularTunes$ = this.dbService.getPopularTunes(6);
    this.recentVersions$ = this.dbService.getRecentVersions(6);
  }

  trackByTuneId(index: number, tune: Tune): string {
    return tune.id;
  }

  trackByVersionId(index: number, version: Version): string {
    return version.id;
  }
}

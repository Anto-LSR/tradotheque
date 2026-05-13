import { Component, inject, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { DbService } from '../../services/db';
import { AuthService } from '../../services/auth';
import { SeoService } from '../../services/seo';
import { UserProfile, Version } from '../../models/models';
import { Observable, switchMap, map, of, combineLatest, tap } from 'rxjs';
import { VersionCard } from '../../components/version-card/version-card';
import { EmptyStateComponent } from '../../components/empty-state/empty-state';
import { RepertoireListComponent } from '../../components/repertoire-list/repertoire-list';
import { CommonTunesComponent } from '../../components/common-tunes/common-tunes';

import { TranslateModule } from '@ngx-translate/core';

@Component({
  selector: 'app-profile',
  standalone: true,
  imports: [CommonModule, RouterLink, VersionCard, EmptyStateComponent, TranslateModule, RepertoireListComponent, CommonTunesComponent],
  templateUrl: './profile.html',
  styleUrl: './profile.css',
})
export class ProfileComponent implements OnInit {
  private route = inject(ActivatedRoute);
  private db = inject(DbService);
  private seo = inject(SeoService);
  auth = inject(AuthService);

  profile$!: Observable<UserProfile | undefined>;
  versions$!: Observable<Version[]>;
  totalLikes$!: Observable<number>;
  isOwnProfile$!: Observable<boolean>;

  ngOnInit() {
    const userId$ = this.route.paramMap.pipe(
      map(params => params.get('userId'))
    );

    this.profile$ = userId$.pipe(
      switchMap(id => id ? this.db.getUserProfile(id) : of(undefined)),
      tap(profile => {
        if (profile) {
          const name = this.auth.getUserDisplayName(profile);
          this.seo.updateTags({
            titleKey: 'PAGES.PROFILE',
            descriptionKey: 'PROFILE.DESCRIPTION_SEO',
            titleParams: { name },
            url: `/profile/${profile.uid}`,
            image: profile.photoURL
          });
        }
      })
    );

    this.versions$ = userId$.pipe(
      switchMap(id => id ? this.db.getVersionsByUser(id) : of([]))
    );

    this.totalLikes$ = this.versions$.pipe(
      map(versions => versions.reduce((sum, v) => sum + (v.likesCount || 0), 0))
    );

    this.isOwnProfile$ = combineLatest([
      this.auth.user$,
      userId$
    ]).pipe(
      map(([user, profileId]) => !!user && user.uid === profileId)
    );
  }

  trackByVersionId(index: number, version: Version): string {
    return version.id;
  }
}

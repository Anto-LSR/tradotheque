import { Component, inject, OnInit, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { DbService } from '../../services/db';
import { AuthService } from '../../services/auth';
import { SeoService } from '../../services/seo';
import { UserProfile, Version } from '../../models/models';
import { Observable, of, combineLatest, Subject } from 'rxjs';
import { switchMap, map, tap, debounceTime, distinctUntilChanged } from 'rxjs/operators';
import { VersionCard } from '../../components/version-card/version-card';
import { EmptyStateComponent } from '../../components/empty-state/empty-state';
import { RepertoireListComponent } from '../../components/repertoire-list/repertoire-list';
import { CommonTunesComponent } from '../../components/common-tunes/common-tunes';

import { TranslateModule } from '@ngx-translate/core';

@Component({
  selector: 'app-profile',
  standalone: true,
  imports: [CommonModule, RouterLink, VersionCard, EmptyStateComponent, TranslateModule, CommonTunesComponent, FormsModule],
  templateUrl: './profile.html',
  styleUrl: './profile.css',
})
export class ProfileComponent implements OnInit {
  private route = inject(ActivatedRoute);
  private db = inject(DbService);
  private seo = inject(SeoService);
  private cdr = inject(ChangeDetectorRef);
  auth = inject(AuthService);

  profile$!: Observable<UserProfile | undefined>;
  versions: Version[] = [];
  isOwnProfile$!: Observable<boolean>;
  userId: string | null = null;

  // Compteurs
  totalLikes = 0;
  contributionsCount = 0;

  // Pagination & Recherche
  loadingMore = false;
  lastVisible: any = null;
  canLoadMore = false;
  pageSize = 3;
  searchTerm = '';
  private searchSubject = new Subject<string>();

  ngOnInit() {
    const userId$ = this.route.paramMap.pipe(
      map(params => params.get('userId')),
      tap(id => {
        if (id !== this.userId) {
          this.userId = id;
          this.resetPagination();
        }
      })
    );

    this.profile$ = userId$.pipe(
      switchMap(id => id ? this.db.getUserProfile(id) : of(undefined)),
      tap(profile => {
        if (profile) {
          this.totalLikes = profile.totalLikesReceived ?? 0;
          this.contributionsCount = profile.contributionsCount ?? 0;

          const name = this.auth.getUserDisplayName(profile);
          this.seo.updateTags({
            titleKey: 'PAGES.PROFILE',
            descriptionKey: 'PROFILE.DESCRIPTION_SEO',
            titleParams: { name },
            url: `/profile/${profile.uid}`,
            image: profile.photoURL
          });
          this.loadInitialVersions();
        }
      })
    );

    this.isOwnProfile$ = combineLatest([
      this.auth.user$,
      userId$
    ]).pipe(
      map(([user, profileId]) => !!user && user.uid === profileId)
    );

    // Setup recherche
    this.searchSubject.pipe(
      debounceTime(300),
      distinctUntilChanged()
    ).subscribe(term => {
      this.searchTerm = term;
      this.resetPagination();
      this.loadMore();
    });
  }

  resetPagination() {
    this.versions = [];
    this.lastVisible = null;
    this.canLoadMore = false;
  }

  loadInitialVersions() {
    if (this.versions.length === 0) {
      this.loadMore();
    }
  }

  loadMore() {
    if (!this.userId || this.loadingMore) return;

    this.loadingMore = true;
    this.db.getVersionsByUserPaginated(this.userId, this.pageSize, this.lastVisible, this.searchTerm).subscribe({
      next: (res) => {
        this.versions = [...this.versions, ...res.results];
        this.lastVisible = res.lastVisible;
        this.canLoadMore = res.results.length === this.pageSize;
        this.loadingMore = false;
        this.cdr.detectChanges();
      },
      error: (err) => {
        console.error("Erreur chargement versions:", err);
        this.loadingMore = false;
        this.cdr.detectChanges();
      }
    });
  }

  onSearchChange(term: string) {
    this.searchSubject.next(term);
  }

  trackByVersionId(index: number, version: Version): string {
    return version.id;
  }
}

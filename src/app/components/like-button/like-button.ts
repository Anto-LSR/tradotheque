import { Component, Input, OnInit, inject, DestroyRef, ChangeDetectionStrategy, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { DbService } from '../../services/db';
import { AuthService } from '../../services/auth';
import { Observable, of, switchMap, take } from 'rxjs';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';

@Component({
  selector: 'app-like-button',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './like-button.html',
  styleUrl: './like-button.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LikeButton implements OnInit {
  @Input({ required: true }) versionId!: string;
  @Input({ required: true }) initialLikesCount: number = 0;

  private db = inject(DbService);
  private auth = inject(AuthService);
  private destroyRef = inject(DestroyRef);
  private cdr = inject(ChangeDetectorRef);

  isLiked: boolean = false;
  likesCount: number = 0;
  userId: string | null = null;

  ngOnInit() {
    this.likesCount = this.initialLikesCount;
    this.auth.user$.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(user => {
      this.userId = user?.uid || null;
      if (!this.userId) {
        this.isLiked = false;
        this.cdr.markForCheck();
        return;
      }

      this.db.isLiked(this.userId, this.versionId)
        .pipe(takeUntilDestroyed(this.destroyRef))
        .subscribe(liked => {
          this.isLiked = liked;
          this.cdr.markForCheck();
        });
    });
  }

  async toggleLike(event: Event) {
    event.stopPropagation();
    if (!this.userId) {
      // Rediriger vers auth ou afficher un message
      alert("Vous devez être connecté pour liker une version.");
      return;
    }

    const currentLiked = this.isLiked;

    // Optimistic UI update
    if (currentLiked) {
      this.likesCount--;
    } else {
      this.likesCount++;
    }
    this.isLiked = !this.isLiked;

    try {
      await this.db.toggleLike(this.userId, this.versionId, currentLiked);
    } catch (e) {
      // Rollback on error
      console.error(e);
      this.isLiked = currentLiked;
      this.likesCount = currentLiked ? this.likesCount + 1 : this.likesCount - 1;
    }
  }
}

import { Component, Input, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { DbService } from '../../services/db';
import { AuthService } from '../../services/auth';
import { Observable, of, switchMap, take } from 'rxjs';

@Component({
  selector: 'app-like-button',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './like-button.html',
  styleUrl: './like-button.css',
})
export class LikeButton implements OnInit {
  @Input({ required: true }) versionId!: string;
  @Input({ required: true }) initialLikesCount: number = 0;

  private db = inject(DbService);
  private auth = inject(AuthService);

  isLiked$!: Observable<boolean>;
  likesCount: number = 0;
  userId: string | null = null;

  ngOnInit() {
    this.likesCount = this.initialLikesCount;
    this.auth.user$.subscribe(user => {
      this.userId = user?.uid || null;
    });

    this.isLiked$ = this.auth.user$.pipe(
      switchMap(user => {
        if (!user) return of(false);
        return this.db.isLiked(user.uid, this.versionId);
      })
    );
  }

  async toggleLike(event: Event) {
    event.stopPropagation();
    if (!this.userId) {
      // Rediriger vers auth ou afficher un message
      alert("Vous devez être connecté pour liker une version.");
      return;
    }

    const currentLiked = await new Promise<boolean>(resolve => {
      this.isLiked$.pipe(take(1)).subscribe(resolve);
    });

    // Optimistic UI update
    if (currentLiked) {
      this.likesCount--;
    } else {
      this.likesCount++;
    }

    await this.db.toggleLike(this.userId, this.versionId, currentLiked);
  }
}

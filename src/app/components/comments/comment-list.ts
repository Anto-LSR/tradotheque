import { Component, Input, inject, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { TranslateModule } from '@ngx-translate/core';
import { DbService } from '../../services/db';
import { AuthService } from '../../services/auth';
import { Comment } from '../../models/models';
import { CommentItemComponent } from './comment-item';
import { CommentFormComponent } from './comment-form';
import { Observable, map, firstValueFrom } from 'rxjs';

interface CommentWithReplies extends Comment {
  replies: Comment[];
}

@Component({
  selector: 'app-comment-list',
  standalone: true,
  imports: [CommonModule, TranslateModule, CommentItemComponent, CommentFormComponent],
  template: `
    <div class="mt-8">
      <h3 class="text-xl font-bold mb-4">{{ 'COMMENTS.TITLE' | translate }}</h3>

      <app-comment-form (submitComment)="onAddComment($event)"></app-comment-form>

      <div class="mt-6 space-y-2">
        <div *ngIf="!(commentsWithReplies$ | async)?.length" class="text-gray-500 py-4 italic">
          {{ 'COMMENTS.NO_COMMENTS' | translate }}
        </div>

        <ng-container *ngFor="let comment of (commentsWithReplies$ | async); trackBy: trackByCommentId">
          <app-comment-item [comment]="comment"></app-comment-item>

          <div *ngIf="comment.replies.length > 0" class="pl-4 md:pl-8 border-l-2 border-gray-100 ml-2 md:ml-4">
            <app-comment-item
              *ngFor="let reply of comment.replies; trackBy: trackByCommentId"
              [comment]="reply"
            ></app-comment-item>
          </div>
        </ng-container>
      </div>
    </div>
  `
})
export class CommentListComponent implements OnInit {
  @Input() versionId!: string;

  db = inject(DbService);
  authService = inject(AuthService);

  commentsWithReplies$!: Observable<CommentWithReplies[]>;

  ngOnInit() {
    this.commentsWithReplies$ = this.db.getCommentsByVersion(this.versionId).pipe(
      map(comments => {
        const rootComments = comments
          .filter(c => !c.parentId)
          .map(root => ({
            ...root,
            replies: comments.filter(c => c.parentId === root.id)
          }));
        return rootComments;
      })
    );
  }

  async onAddComment(content: string) {
    const profile = await firstValueFrom(this.authService.profile$);
    if (!profile) return;

    await this.db.addComment({
      versionId: this.versionId,
      content,
      createdBy: profile.uid,
      authorDisplayName: this.authService.getUserDisplayName(profile)
    });
  }

  trackByCommentId(index: number, comment: Comment): string {
    return comment.id;
  }
}

import { Component, Input, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { TranslateModule, TranslateService } from '@ngx-translate/core';
import { DbService } from '../../services/db';
import { AuthService } from '../../services/auth';
import { Comment } from '../../models/models';
import { CommentFormComponent } from './comment-form';
import { map } from 'rxjs/operators';
import { firstValueFrom } from 'rxjs';

@Component({
  selector: 'app-comment-item',
  standalone: true,
  imports: [CommonModule, TranslateModule, CommentFormComponent],
  template: `
    <div class="flex flex-col gap-2 py-4 border-b border-gray-100 last:border-0" [class.opacity-50]="comment.isDeleted">
      <div class="flex justify-between items-start">
        <div class="flex flex-col">
          <span class="font-bold text-sm">
            {{ comment.isDeleted ? ('COMMENTS.DELETED_MESSAGE' | translate) : comment.authorDisplayName }}
          </span>
          <span class="text-xs text-gray-400">{{ (comment.createdAt?.seconds ? (comment.createdAt.seconds * 1000) : comment.createdAt) | date:'short' }}</span>
        </div>
        <div class="flex items-center gap-2" *ngIf="!comment.isDeleted">
          <button
            type="button"
            *ngIf="(authService.user$ | async)?.uid === comment.createdBy"
            (click)="onDelete()"
            class="text-gray-300 hover:text-red-600 transition-colors"
          >
            <svg xmlns="http://www.w3.org/2000/svg" class="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
            </svg>
          </button>
        </div>
      </div>

      <p class="text-gray-700 whitespace-pre-wrap" [class.italic]="comment.isDeleted">
        {{ comment.isDeleted ? ('COMMENTS.DELETED_MESSAGE' | translate) : comment.content }}
      </p>

      <div class="flex gap-4" *ngIf="!comment.isDeleted">
        <button
          type="button"
          *ngIf="authService.user$ | async"
          (click)="showReplyForm = !showReplyForm"
          class="text-xs font-medium text-gray-500 hover:text-primary transition-colors"
        >
          {{ 'COMMENTS.REPLY' | translate }}
        </button>
      </div>

      <div *ngIf="showReplyForm" class="pl-6 border-l-2 border-gray-100 mt-2">
        <app-comment-form
          [placeholder]="'COMMENTS.REPLY_PLACEHOLDER' | translate"
          [showCancel]="true"
          (submitComment)="onReply($event)"
          (cancel)="showReplyForm = false"
        ></app-comment-form>
      </div>

      <!-- Recursive replies could be here if we want nested structure,
           but for v1 we might just show them flat in the list or one level deep -->
    </div>
  `
})
export class CommentItemComponent {
  @Input() comment!: Comment;

  db = inject(DbService);
  authService = inject(AuthService);
  translate = inject(TranslateService);

  showReplyForm = false;

  async onDelete() {
    if (confirm(this.translate.instant('COMMENTS.DELETE_CONFIRM'))) {
      await this.db.deleteComment(this.comment.id);
    }
  }

  async onReply(content: string) {
    const profile = await firstValueFrom(this.authService.profile$);
    if (!profile) return;

    await this.db.addComment({
      versionId: this.comment.versionId,
      parentId: this.comment.parentId || this.comment.id,
      content,
      createdBy: profile.uid,
      authorDisplayName: this.authService.getUserDisplayName(profile)
    });

    this.showReplyForm = false;
  }
}

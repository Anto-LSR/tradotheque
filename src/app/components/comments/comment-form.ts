import { Component, Input, Output, EventEmitter, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { TranslateModule } from '@ngx-translate/core';
import { AuthService } from '../../services/auth';

@Component({
  selector: 'app-comment-form',
  standalone: true,
  imports: [CommonModule, FormsModule, TranslateModule],
  template: `
    <div class="mt-4">
      <div *ngIf="!(authService.user$ | async)" class="text-sm text-gray-500 italic">
        {{ 'COMMENTS.LOGIN_REQUIRED' | translate }}
      </div>

      <div *ngIf="authService.user$ | async" class="flex flex-col gap-2">
        <textarea
          [(ngModel)]="content"
          [placeholder]="placeholder || ('COMMENTS.PLACEHOLDER' | translate)"
          class="w-full p-3 border rounded-lg focus:ring-2 focus:ring-primary-600 focus:border-transparent resize-none"
          rows="3"
        ></textarea>
        <div class="flex justify-end gap-2">
          <button
            type="button"
            *ngIf="showCancel"
            (click)="onCancel()"
            class="px-4 py-2 text-sm font-medium text-gray-600 hover:text-gray-800"
          >
            {{ 'COMMENTS.CANCEL' | translate }}
          </button>
          <button
            type="button"
            (click)="onSubmit()"
            [disabled]="!content.trim() || isSubmitting"
            class="px-6 py-2 bg-primary-600 text-white rounded-full font-medium hover:bg-primary-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
          >
            {{ isSubmitting ? ('COMMON.LOADING' | translate) : ('COMMENTS.SEND' | translate) }}
          </button>
        </div>
      </div>
    </div>
  `
})
export class CommentFormComponent {
  @Input() placeholder?: string;
  @Input() showCancel = false;
  @Input() initialContent = '';
  @Output() submitComment = new EventEmitter<string>();
  @Output() cancel = new EventEmitter<void>();

  authService = inject(AuthService);
  content = '';
  isSubmitting = false;

  ngOnInit() {
    this.content = this.initialContent;
  }

  onSubmit() {
    if (!this.content.trim()) return;
    this.isSubmitting = true;
    this.submitComment.emit(this.content);
    this.content = '';
    this.isSubmitting = false;
  }

  onCancel() {
    this.cancel.emit();
    this.content = '';
  }
}

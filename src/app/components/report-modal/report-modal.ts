import { Component, Input, Output, EventEmitter } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { TranslateModule } from '@ngx-translate/core';

@Component({
  selector: 'app-report-modal',
  standalone: true,
  imports: [CommonModule, FormsModule, TranslateModule],
  templateUrl: './report-modal.html',
  styleUrl: './report-modal.css',
})
export class ReportModal {
  @Input({ required: true }) versionId!: string;
  @Output() close = new EventEmitter<void>();
  @Output() submit = new EventEmitter<string>();

  reason: string = '';

  onClose() {
    this.close.emit();
  }

  onSubmit() {
    if (this.reason.trim()) {
      this.submit.emit(this.reason);
    }
  }
}

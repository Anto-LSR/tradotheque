import { Component, EventEmitter, Output, inject, HostListener, AfterViewInit, ElementRef, ViewChild } from '@angular/core';
import { CommonModule } from '@angular/common';
import { TranslateModule } from '@ngx-translate/core';
import { Router } from '@angular/router';

@Component({
  selector: 'app-welcome-modal',
  standalone: true,
  imports: [CommonModule, TranslateModule],
  templateUrl: './welcome-modal.html',
  styleUrl: './welcome-modal.css'
})
export class WelcomeModalComponent implements AfterViewInit {
  private router = inject(Router);
  @Output() close = new EventEmitter<void>();
  @ViewChild('nextBtn') nextBtn!: ElementRef<HTMLButtonElement>;

  currentStep = 1;
  totalSteps = 4;

  ngAfterViewInit() {
    this.focusNextBtn();
  }

  focusNextBtn() {
    setTimeout(() => {
      this.nextBtn?.nativeElement?.focus();
    }, 100);
  }

  next() {
    if (this.currentStep < this.totalSteps) {
      this.currentStep++;
      this.focusNextBtn();
    } else {
      this.onClose();
    }
  }

  previous() {
    if (this.currentStep > 1) {
      this.currentStep--;
    }
  }

  skip() {
    this.onClose();
  }

  @HostListener('window:keydown.escape')
  onEscape() {
    this.onClose();
  }

  onClose() {
    this.close.emit();
  }
}

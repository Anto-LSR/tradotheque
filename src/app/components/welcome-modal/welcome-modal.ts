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
  @ViewChild('exploreBtn') exploreBtn!: ElementRef<HTMLButtonElement>;

  ngAfterViewInit() {
    // On laisse un petit délai pour l'animation et le rendu
    setTimeout(() => {
      this.exploreBtn?.nativeElement?.focus();
    }, 100);
  }

  @HostListener('window:keydown.escape')
  onEscape() {
    this.onClose();
  }

  onExplore() {
    this.close.emit();
    this.router.navigate(['/search']);
  }

  onSubmit() {
    this.close.emit();
    this.router.navigate(['/submit']);
  }

  onClose() {
    this.close.emit();
  }
}

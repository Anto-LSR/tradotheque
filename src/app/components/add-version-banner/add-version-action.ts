import { Component, OnInit, ChangeDetectorRef, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { TranslateModule } from '@ngx-translate/core';

@Component({
  selector: 'app-add-version-action',
  standalone: true,
  imports: [CommonModule, RouterLink, TranslateModule],
  templateUrl: './add-version-action.html',
  styleUrl: './add-version-action.css'
})
export class AddVersionActionComponent implements OnInit {
  isVisible = false;
  private readonly STORAGE_KEY = 'hide_add_version_banner';
  private cdr = inject(ChangeDetectorRef);

  ngOnInit() {
    const hiddenUntil = localStorage.getItem(this.STORAGE_KEY);
    const now = Date.now();

    let isExpired = true;
    if (hiddenUntil) {
      if (hiddenUntil === 'true') {
        // Transition depuis l'ancienne logique : on réinitialise pour appliquer la règle de 1h
        isExpired = true;
      } else {
        const timestamp = parseInt(hiddenUntil, 10);
        isExpired = isNaN(timestamp) || now > timestamp;
      }
    }

    if (isExpired) {
      setTimeout(() => {
        this.isVisible = true;
        this.cdr.detectChanges();
      }, 3000);
    }
  }

  dismiss() {
    this.isVisible = false;
    // On masque pendant 1 heure (3600000 ms)
    const expiry = Date.now() + 3600000;
    localStorage.setItem(this.STORAGE_KEY, expiry.toString());
    this.cdr.detectChanges();
  }
}

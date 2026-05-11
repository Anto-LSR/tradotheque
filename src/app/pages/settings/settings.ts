import { Component, inject, OnInit, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { AuthService } from '../../services/auth';
import { UserProfile } from '../../models/models';
import { SeoService } from '../../services/seo';
import { firstValueFrom, filter, take } from 'rxjs';
import { Router } from '@angular/router';

import { TranslateModule } from '@ngx-translate/core';

@Component({
  selector: 'app-settings',
  standalone: true,
  imports: [CommonModule, FormsModule, TranslateModule],
  templateUrl: './settings.html',
  styleUrl: './settings.css',
})
export class SettingsComponent implements OnInit {
  public authService = inject(AuthService);
  private router = inject(Router);
  private cdr = inject(ChangeDetectorRef);
  private seo = inject(SeoService);

  profile: UserProfile | null = null;
  loading = true;
  saving = false;
  success = false;
  error = false;

  async ngOnInit() {
    this.seo.updateTags({
      titleKey: 'PAGES.SETTINGS',
      url: '/settings'
    });
    try {
      // Attendre d'abord l'utilisateur
      const u = await firstValueFrom(this.authService.user$.pipe(
        filter(user => user !== undefined),
        take(1)
      ));

      if (!u) {
        this.router.navigate(['/']);
        return;
      }

      // Puis attendre le profil
      const p = await firstValueFrom(this.authService.profile$.pipe(
        filter(profile => profile !== undefined),
        take(1)
      ));

      if (p) {
        this.profile = { ...p };
      } else {
        this.profile = null;
      }
    } catch (err) {
      this.error = true;
    } finally {
      this.loading = false;
      this.cdr.detectChanges();
    }
  }

  async saveProfile() {
    if (!this.profile) return;

    this.saving = true;
    this.success = false;
    this.error = false;
    this.cdr.detectChanges();

    try {
      await this.authService.updateProfile(this.profile.uid, {
        displayName: this.profile.displayName,
        pseudonym: this.profile.pseudonym || '',
        bio: this.profile.bio || '',
        photoURL: this.profile.photoURL || ''
      });
      this.success = true;
      setTimeout(() => {
        this.success = false;
        this.cdr.detectChanges();
      }, 5000);
    } catch (e) {
      this.error = true;
    } finally {
      this.saving = false;
      this.cdr.detectChanges();
    }
  }
}

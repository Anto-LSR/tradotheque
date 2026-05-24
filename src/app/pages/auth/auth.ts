import { Component, inject, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule, ReactiveFormsModule, FormBuilder, Validators } from '@angular/forms';
import { Router, ActivatedRoute } from '@angular/router';
import { AuthService } from '../../services/auth';
import { SeoService } from '../../services/seo';

import { TranslateModule } from '@ngx-translate/core';

@Component({
  selector: 'app-auth',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, TranslateModule],
  templateUrl: './auth.html',
  styleUrl: './auth.css',
})
export class AuthComponent implements OnInit {
  private authService = inject(AuthService);
  private router = inject(Router);
  private route = inject(ActivatedRoute);
  private fb = inject(FormBuilder);
  private seo = inject(SeoService);

  isLogin = true;
  loading = false;
  errorMessage = '';

  authForm = this.fb.group({
    email: ['', [Validators.required, Validators.email]],
    password: ['', [Validators.required, Validators.minLength(6)]],
    displayName: ['']
  });

  ngOnInit() {
    this.seo.updateTags({
      titleKey: 'PAGES.AUTH',
      url: '/auth'
    });
  }

  toggleMode() {
    this.isLogin = !this.isLogin;
    this.errorMessage = '';
    if (!this.isLogin) {
      this.authForm.get('displayName')?.setValidators([Validators.required]);
    } else {
      this.authForm.get('displayName')?.clearValidators();
    }
    this.authForm.get('displayName')?.updateValueAndValidity();
  }

  private getRedirectUrl(): string {
    const redirectUrl = this.route.snapshot.queryParamMap.get('redirectUrl');
    return redirectUrl || '/';
  }

  async loginWithGoogle() {
    this.loading = true;
    this.errorMessage = '';
    try {
      await this.authService.loginWithGoogle();
      this.router.navigateByUrl(this.getRedirectUrl());
    } catch (error: any) {
      this.handleError(error);
    } finally {
      this.loading = false;
    }
  }

  async onSubmit() {
    if (this.authForm.invalid) return;

    this.loading = true;
    this.errorMessage = '';
    const { email, password, displayName } = this.authForm.value;

    try {
      if (this.isLogin) {
        await this.authService.loginWithEmail(email!, password!);
      } else {
        await this.authService.registerWithEmail(email!, password!, displayName!);
      }
      this.router.navigateByUrl(this.getRedirectUrl());
    } catch (error: any) {
      this.handleError(error);
    } finally {
      this.loading = false;
    }
  }

  private handleError(error: any) {
    console.error('Auth error:', error);
    switch (error.code) {
      case 'auth/user-not-found':
        this.errorMessage = 'Aucun utilisateur trouvé avec cet email.';
        break;
      case 'auth/wrong-password':
        this.errorMessage = 'Mot de passe incorrect.';
        break;
      case 'auth/email-already-in-use':
        this.errorMessage = 'Cet email est déjà utilisé par un autre compte.';
        break;
      case 'auth/invalid-email':
        this.errorMessage = 'Format d\'email invalide.';
        break;
      case 'auth/weak-password':
        this.errorMessage = 'Le mot de passe est trop faible (6 caractères min).';
        break;
      case 'auth/popup-closed-by-user':
        this.errorMessage = 'La fenêtre de connexion Google a été fermée.';
        break;
      default:
        this.errorMessage = 'Une erreur est survenue lors de l\'authentification.';
    }
  }
}

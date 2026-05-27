import { Routes } from '@angular/router';
import { authGuard } from './guards/auth.guard';
import { adminGuard } from './guards/admin.guard';

export const routes: Routes = [
  { path: '', loadComponent: () => import('./pages/home/home').then(m => m.HomeComponent) },
  { path: 'search', loadComponent: () => import('./pages/search/search').then(m => m.SearchComponent) },
  { path: 'how-it-works', loadComponent: () => import('./pages/how-it-works/how-it-works').then(m => m.HowItWorksComponent) },
  { path: 'tune/:id', loadComponent: () => import('./pages/tune-detail/tune-detail').then(m => m.TuneDetailComponent) },
  { path: 'jam', loadComponent: () => import('./pages/jam-home/jam-home').then(m => m.JamHomeComponent), canActivate: [authGuard] },
  { path: 'jam-help', loadComponent: () => import('./pages/jam-help/jam-help').then(m => m.JamHelpComponent) },
  { path: 'onboarding-help', loadComponent: () => import('./pages/onboarding-help/onboarding-help').then(m => m.OnboardingHelpComponent) },
  { path: 'jam/:sessionId', loadComponent: () => import('./pages/jam-session/jam-session').then(m => m.JamSessionComponent) },
  { path: 'submit', loadComponent: () => import('./pages/submit-version/submit-version').then(m => m.SubmitVersionComponent), canActivate: [authGuard] },
  { path: 'edit/:versionId', loadComponent: () => import('./pages/submit-version/submit-version').then(m => m.SubmitVersionComponent), canActivate: [authGuard] },
  { path: 'repertoire/share/:token', loadComponent: () => import('./pages/repertoire-shared/repertoire-shared.component').then(m => m.RepertoireSharedComponent) },
  { path: 'repertoire/:userId', loadComponent: () => import('./pages/repertoire/repertoire.component').then(m => m.RepertoireComponent) },
  { path: 'profile/:userId', loadComponent: () => import('./pages/profile/profile').then(m => m.ProfileComponent) },
  { path: 'settings', loadComponent: () => import('./pages/settings/settings').then(m => m.SettingsComponent), canActivate: [authGuard] },
  { path: 'auth', loadComponent: () => import('./pages/auth/auth').then(m => m.AuthComponent) },
  {
    path: 'admin',
    loadComponent: () => import('./pages/admin/admin')
      .then(m => m.AdminComponent),
    canActivate: [adminGuard],
    children: [
      {
        path: '',
        redirectTo: 'reports',
        pathMatch: 'full'
      },
      {
        path: 'reports',
        loadComponent: () => import('./pages/admin/reports/admin-reports')
          .then(m => m.AdminReportsComponent)
      },
      {
        path: 'tunes',
        loadComponent: () => import('./pages/admin/tunes/admin-tunes')
          .then(m => m.AdminTunesComponent)
      }
    ]
  },
  { path: '**', redirectTo: '' }
];

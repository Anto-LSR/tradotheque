import { Routes } from '@angular/router';
import { HomeComponent } from './pages/home/home';
import { SearchComponent } from './pages/search/search';
import { TuneDetailComponent } from './pages/tune-detail/tune-detail';
import { SubmitVersionComponent } from './pages/submit-version/submit-version';
import { ProfileComponent } from './pages/profile/profile';
import { SettingsComponent } from './pages/settings/settings';
import { AuthComponent } from './pages/auth/auth';
import { HowItWorksComponent } from './pages/how-it-works/how-it-works';
import { JamHomeComponent } from './pages/jam-home/jam-home';
import { JamSessionComponent } from './pages/jam-session/jam-session';
import { JamHelpComponent } from './pages/jam-help/jam-help';
import { OnboardingHelpComponent } from './pages/onboarding-help/onboarding-help';
import { authGuard } from './guards/auth.guard';

export const routes: Routes = [
  { path: '', component: HomeComponent },
  { path: 'search', component: SearchComponent },
  { path: 'how-it-works', component: HowItWorksComponent },
  { path: 'tune/:id', component: TuneDetailComponent },
  { path: 'jam', component: JamHomeComponent, canActivate: [authGuard] },
  { path: 'jam-help', component: JamHelpComponent },
  { path: 'onboarding-help', component: OnboardingHelpComponent },
  { path: 'jam/:sessionId', component: JamSessionComponent },
  { path: 'submit', component: SubmitVersionComponent, canActivate: [authGuard] },
  { path: 'edit/:versionId', component: SubmitVersionComponent, canActivate: [authGuard] },
  { path: 'profile/:userId', component: ProfileComponent },
  { path: 'settings', component: SettingsComponent, canActivate: [authGuard] },
  { path: 'auth', component: AuthComponent },
  { path: '**', redirectTo: '' }
];

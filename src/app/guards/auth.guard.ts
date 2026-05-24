import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { AuthService } from '../services/auth';
import { map, take } from 'rxjs';

export const authGuard = () => {
  const authService = inject(AuthService);
  const router = inject(Router);

  return authService.user$.pipe(
    take(1),
    map(user => {
      if (user) return true;
      // Passer l'URL actuelle complète en redirectUrl
      const currentUrl = router.url;
      router.navigate(['/auth'], {
        queryParams: { redirectUrl: currentUrl }
      });
      return false;
    })
  );
};

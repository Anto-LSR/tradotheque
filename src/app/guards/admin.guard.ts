import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { AuthService } from '../services/auth';
import { map, switchMap, take } from 'rxjs';

export const adminGuard = () => {
  const auth = inject(AuthService);
  const router = inject(Router);

  return auth.user$.pipe(
    take(1),
    switchMap(user => {
      if (!user) {
        router.navigate(['/']);
        return [false];
      }
      return auth.profile$.pipe(
        take(1),
        map(profile => {
          if (profile?.role === 'admin') return true;
          router.navigate(['/']);
          return false;
        })
      );
    })
  );
};

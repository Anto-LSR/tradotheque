import { Injectable, inject } from '@angular/core';
import { Auth, user, GoogleAuthProvider, signInWithPopup, signOut, signInWithEmailAndPassword, createUserWithEmailAndPassword, updateProfile } from '@angular/fire/auth';
import { Firestore, doc, setDoc, getDoc, docData, Timestamp } from '@angular/fire/firestore';
import { Observable, switchMap, of, tap, catchError, shareReplay, distinctUntilChanged, map } from 'rxjs';
import { UserProfile } from '../models/models';

@Injectable({
  providedIn: 'root'
})
export class AuthService {
  private auth = inject(Auth);
  private firestore = inject(Firestore);

  user$ = user(this.auth).pipe(
    distinctUntilChanged((a, b) => a?.uid === b?.uid),
    shareReplay(1)
  );

  profile$: Observable<UserProfile | null> = this.user$.pipe(
    switchMap(u => {
      if (!u) return of(null);
      const userRef = doc(this.firestore, `users/${u.uid}`);
      return (docData(userRef) as Observable<UserProfile>).pipe(
        map(profile => {
          if (!profile) return profile;
          // Convert potential Timestamps
          const converted = { ...profile };
          if (converted.createdAt && typeof (converted.createdAt as any).toDate === 'function') {
            converted.createdAt = (converted.createdAt as any).toDate();
          } else if (converted.createdAt && (converted.createdAt as any).seconds !== undefined) {
            converted.createdAt = new Date((converted.createdAt as any).seconds * 1000);
          }
          return converted;
        }),
        catchError(() => of(null))
      );
    }),
    shareReplay(1)
  );

  async loginWithGoogle() {
    const provider = new GoogleAuthProvider();
    const result = await signInWithPopup(this.auth, provider);
    if (result.user) {
      await this.updateUserData(result.user);
    }
  }

  async loginWithEmail(email: string, pass: string) {
    const result = await signInWithEmailAndPassword(this.auth, email, pass);
    if (result.user) {
      await this.updateUserData(result.user);
    }
  }

  async registerWithEmail(email: string, pass: string, displayName: string) {
    const result = await createUserWithEmailAndPassword(this.auth, email, pass);
    if (result.user) {
      await updateProfile(result.user, { displayName });
      await this.updateUserData(result.user, displayName);
    }
  }

  async logout() {
    await signOut(this.auth);
  }

  async updateProfile(uid: string, data: Partial<UserProfile>) {
    const userRef = doc(this.firestore, `users/${uid}`);
    return setDoc(userRef, data, { merge: true });
  }

  getUserDisplayName(profile: UserProfile | null): string {
    if (!profile) return 'Anonyme';
    return profile.pseudonym || profile.displayName || 'Anonyme';
  }

  private async updateUserData(user: any, displayName?: string) {
    const userRef = doc(this.firestore, `users/${user.uid}`);
    const snap = await getDoc(userRef);

    if (!snap.exists()) {
      const data: UserProfile = {
        uid: user.uid,
        displayName: displayName || user.displayName || 'Anonyme',
        photoURL: user.photoURL || '',
        createdAt: new Date(),
        bio: ''
      };
      return setDoc(userRef, data, { merge: true });
    }
    return;
  }
}

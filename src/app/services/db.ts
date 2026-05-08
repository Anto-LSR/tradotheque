import { Injectable, inject } from '@angular/core';
import {
  Firestore,
  collection,
  collectionData,
  doc,
  docData,
  addDoc,
  updateDoc,
  deleteDoc,
  query,
  where,
  orderBy,
  limit,
  setDoc,
  increment,
  runTransaction,
  arrayUnion,
  getDoc,
  getDocs
} from '@angular/fire/firestore';
import { Observable, firstValueFrom, of } from 'rxjs';
import { map, take } from 'rxjs/operators';
import { Tune, Version, Like, Report, UserProfile, Comment } from '../models/models';

@Injectable({
  providedIn: 'root'
})
export class DbService {
  private firestore = inject(Firestore);

  // Users
  getUserProfile(userId: string): Observable<UserProfile | undefined> {
    const userRef = doc(this.firestore, `users/${userId}`);
    return docData(userRef) as Observable<UserProfile | undefined>;
  }

  // Tunes
  getRecentTunes(n = 6): Observable<Tune[]> {
    const tunesRef = collection(this.firestore, 'tunes');
    const q = query(tunesRef, orderBy('createdAt', 'desc'), limit(n));
    return collectionData(q, { idField: 'id' }) as Observable<Tune[]>;
  }

  getPopularTunes(n = 6): Observable<Tune[]> {
    const tunesRef = collection(this.firestore, 'tunes');
    const q = query(tunesRef, orderBy('totalLikes', 'desc'), limit(n));
    return collectionData(q, { idField: 'id' }) as Observable<Tune[]>;
  }

  getTuneById(id: string): Observable<Tune> {
    const tuneRef = doc(this.firestore, `tunes/${id}`);
    return docData(tuneRef, { idField: 'id' }) as Observable<Tune>;
  }

  getVersionById(id: string): Observable<Version> {
    const versionRef = doc(this.firestore, `versions/${id}`);
    return docData(versionRef, { idField: 'id' }) as Observable<Version>;
  }

  // Versions
  getRecentVersions(n = 6): Observable<Version[]> {
    const versionsRef = collection(this.firestore, 'versions');
    const q = query(versionsRef, orderBy('createdAt', 'desc'), limit(n));
    return collectionData(q, { idField: 'id' }) as Observable<Version[]>;
  }

  getVersionsByTune(tuneId: string): Observable<Version[]> {
    const versionsRef = collection(this.firestore, 'versions');
    const q = query(versionsRef, where('tuneId', '==', tuneId), orderBy('likesCount', 'desc'));
    return collectionData(q, { idField: 'id' }) as Observable<Version[]>;
  }

  getVersionsByUser(userId: string): Observable<Version[]> {
    const versionsRef = collection(this.firestore, 'versions');
    const q = query(versionsRef, where('createdBy', '==', userId), orderBy('createdAt', 'desc'));
    return collectionData(q, { idField: 'id' }) as Observable<Version[]>;
  }

  // Likes
  async toggleLike(userId: string, versionId: string, currentLikeState: boolean) {
    const likeId = `${userId}_${versionId}`;
    const likeRef = doc(this.firestore, `likes/${likeId}`);
    const versionRef = doc(this.firestore, `versions/${versionId}`);

    // On pourrait utiliser une Cloud Function, mais ici on fait une transaction client pour la v1
    try {
      await runTransaction(this.firestore, async (transaction) => {
        const versionSnap = await transaction.get(versionRef);
        if (!versionSnap.exists()) throw "Version non trouvée";

        const tuneId = versionSnap.data()['tuneId'];
        const tuneRef = doc(this.firestore, `tunes/${tuneId}`);

        if (currentLikeState) {
          transaction.delete(likeRef);
          transaction.update(versionRef, { likesCount: increment(-1) });
          transaction.update(tuneRef, { totalLikes: increment(-1) });
        } else {
          transaction.set(likeRef, { userId, versionId, createdAt: new Date() });
          transaction.update(versionRef, { likesCount: increment(1) });
          transaction.update(tuneRef, { totalLikes: increment(1) });
        }
      });
    } catch (e) {
      console.error("Erreur lors du like", e);
    }
  }

  isLiked(userId: string, versionId: string): Observable<boolean> {
    const likeId = `${userId}_${versionId}`;
    const likeRef = doc(this.firestore, `likes/${likeId}`);
    return docData(likeRef).pipe(map(data => !!data));
  }

  async deleteVersion(versionId: string, tuneId: string) {
    const versionRef = doc(this.firestore, `versions/${versionId}`);
    const tuneRef = doc(this.firestore, `tunes/${tuneId}`);

    try {
      await runTransaction(this.firestore, async (transaction) => {
        const versionSnap = await transaction.get(versionRef);
        if (!versionSnap.exists()) return;

        const likes = versionSnap.data()['likesCount'] || 0;

        transaction.delete(versionRef);
        transaction.update(tuneRef, {
          versionsCount: increment(-1),
          totalLikes: increment(-likes)
        });
      });
    } catch (e) {
      console.error("Erreur lors de la suppression", e);
    }
  }

  async reportVersion(reportData: any) {
    const reportsRef = collection(this.firestore, 'reports');
    await addDoc(reportsRef, {
      ...reportData,
      createdAt: new Date(),
      resolved: false
    });
  }

  // Comments
  getCommentsByVersion(versionId: string): Observable<Comment[]> {
    const commentsRef = collection(this.firestore, 'comments');
    const q = query(commentsRef, where('versionId', '==', versionId), orderBy('createdAt', 'asc'));
    return collectionData(q, { idField: 'id' }) as Observable<Comment[]>;
  }

  async addComment(commentData: Partial<Comment>): Promise<string> {
    const commentsRef = collection(this.firestore, 'comments');
    const docRef = await addDoc(commentsRef, {
      ...commentData,
      createdAt: new Date()
    });

    if (commentData.versionId) {
      const versionRef = doc(this.firestore, `versions/${commentData.versionId}`);
      try {
        await updateDoc(versionRef, {
          commentsCount: increment(1)
        });
      } catch (e) {
        console.warn("Could not update commentsCount on version, probably permission issue", e);
      }
    }

    return docRef.id;
  }


  async deleteComment(commentId: string) {
    const commentRef = doc(this.firestore, `comments/${commentId}`);
    try {
      const commentSnap = await getDoc(commentRef);

      if (commentSnap.exists()) {
        const commentData = commentSnap.data() as Comment;
        const versionId = commentData.versionId;

        // Vérifier s'il y a des réponses
        const commentsRef = collection(this.firestore, 'comments');
        const q = query(commentsRef, where('parentId', '==', commentId), limit(1));
        const repliesSnap = await getDocs(q);

        if (!repliesSnap.empty) {
          // S'il y a des réponses, on marque comme supprimé au lieu de supprimer physiquement
          await updateDoc(commentRef, {
            content: '[supprimé]',
            authorDisplayName: '[supprimé]',
            isDeleted: true
          });
        } else {
          // Suppression physique
          await deleteDoc(commentRef);

          if (versionId) {
            const versionRef = doc(this.firestore, `versions/${versionId}`);
            try {
              await updateDoc(versionRef, {
                commentsCount: increment(-1)
              });
            } catch (e) {
              // On log l'erreur de permission mais on ne fait pas planter l'appel
              console.warn("Could not update commentsCount, probably permission issue", e);
            }
          }
        }
      }
    } catch (e) {
      console.error("Erreur lors de la suppression du commentaire", e);
      throw e;
    }
  }

  // Search tunes for autocomplete
  searchTunes(searchTerm: string, maxResults = 5): Observable<Tune[]> {
    const tunesRef = collection(this.firestore, 'tunes');
    const q = query(
      tunesRef,
      where('nameLower', '>=', searchTerm.toLowerCase()),
      where('nameLower', '<=', searchTerm.toLowerCase() + '\uf8ff'),
      limit(maxResults)
    );
    return collectionData(q, { idField: 'id' }) as Observable<Tune[]>;
  }

  // Search authors for autocomplete
  searchAuthors(searchTerm: string, maxResults = 5): Observable<string[]> {
    const term = searchTerm.toLowerCase().trim();
    if (!term) return of([]);

    const versionsRef = collection(this.firestore, 'versions');
    const q = query(
      versionsRef,
      where('authorName', '>=', searchTerm),
      where('authorName', '<=', searchTerm + '\uf8ff'),
      limit(50)
    );

    return collectionData(q).pipe(
      map((versions: any[]) => {
        const authors = versions
          .map(v => v.authorName)
          .filter((name, index, self) => name && self.indexOf(name) === index);
        return authors.slice(0, maxResults);
      })
    );
  }

  async createVersion(versionData: any): Promise<string> {
    const versionsRef = collection(this.firestore, 'versions');
    const docRef = await addDoc(versionsRef, {
      ...versionData,
      createdAt: new Date(),
      likesCount: 0,
      commentsCount: 0
    });

    // Increment versionsCount on tune and update instruments/tunings/authors
    const tuneRef = doc(this.firestore, `tunes/${versionData.tuneId}`);
    const updateData: any = {
      versionsCount: increment(1),
      instruments: arrayUnion(versionData.instrument),
      tunings: arrayUnion(versionData.tuning)
    };

    if (versionData.authorName) {
      updateData.authors = arrayUnion(versionData.authorName);
    }

    await updateDoc(tuneRef, updateData);

    return docRef.id;
  }

  async updateVersion(versionId: string, versionData: any) {
    const versionRef = doc(this.firestore, `versions/${versionId}`);
    const oldVersionSnap = await getDoc(versionRef);

    await updateDoc(versionRef, {
      ...versionData,
      updatedAt: new Date()
    });

    if (oldVersionSnap.exists()) {
      const oldVersion = oldVersionSnap.data() as Version;
      const tuneRef = doc(this.firestore, `tunes/${oldVersion.tuneId}`);
      const updateData: any = {
        instruments: arrayUnion(versionData.instrument),
        tunings: arrayUnion(versionData.tuning)
      };

      if (versionData.authorName) {
        updateData.authors = arrayUnion(versionData.authorName);
      }

      await updateDoc(tuneRef, updateData);
    }
  }

  async createTune(tuneData: any): Promise<string> {
    const tunesRef = collection(this.firestore, 'tunes');
    const docRef = await addDoc(tunesRef, {
      ...tuneData,
      nameLower: tuneData.name.toLowerCase(),
      createdAt: new Date(),
      versionsCount: 0,
      totalLikes: 0,
      instruments: [],
      tunings: [],
      authors: []
    });
    return docRef.id;
  }

  async getTuneByName(name: string): Promise<Tune | null> {
    const tunesRef = collection(this.firestore, 'tunes');
    const q = query(tunesRef, where('nameLower', '==', name.toLowerCase()), limit(1));
    const querySnapshot = await firstValueFrom(collectionData(q, { idField: 'id' }).pipe(take(1)));
    return querySnapshot && querySnapshot.length > 0 ? querySnapshot[0] as Tune : null;
  }

  getTunesByFilters(instrument: string, maxResults = 50): Observable<Tune[]> {
    const tunesRef = collection(this.firestore, 'tunes');
    const q = query(
      tunesRef,
      where('instruments', 'array-contains', instrument),
      limit(maxResults)
    );
    // Note: On pourrait ajouter un orderBy('totalLikes', 'desc') mais cela nécessiterait un index composite
    return collectionData(q, { idField: 'id' }) as Observable<Tune[]>;
  }

  // Get all tunes alphabetically
  getAllTunes(maxResults = 50): Observable<Tune[]> {
    const tunesRef = collection(this.firestore, 'tunes');
    const q = query(
      tunesRef,
      orderBy('nameLower', 'asc'),
      limit(maxResults)
    );
    return collectionData(q, { idField: 'id' }) as Observable<Tune[]>;
  }
}


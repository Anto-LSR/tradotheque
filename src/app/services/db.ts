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
  writeBatch,
  arrayUnion,
  arrayRemove,
  getDoc,
  getDocs,
  startAfter,
  getCountFromServer,
  Timestamp
} from '@angular/fire/firestore';
import { Observable, from, of, shareReplay, BehaviorSubject, firstValueFrom } from 'rxjs';
import { map, take, catchError } from 'rxjs/operators';
import { Tune, TuneWiki, WikiHistory, Version, Like, Report, UserProfile, Comment, RepertoireEntry, JamSession, JamParticipant, RepertoireStatus, RepertoireData, JamSuggestion, RepertoireInstrumentInfo } from '../models/models';
import { AuthService } from './auth';

@Injectable({
  providedIn: 'root'
})
export class DbService {
  private firestore = inject(Firestore);
  private auth = inject(AuthService);

  constructor() {
    // Vider le cache du répertoire quand l'utilisateur change
    this.auth.user$.subscribe(() => {
      this.clearRepertoireCache();
    });
  }

  // ─────────────────────────────────────────────
  // USERS
  // ─────────────────────────────────────────────

  private userProfilesCache = new Map<string, Observable<UserProfile | undefined>>();
  private readonly CACHE_EXPIRATION = 24 * 60 * 60 * 1000; // 24 heures

  private getFromCache<T>(key: string, expirationMs: number = this.CACHE_EXPIRATION): T | null {
    try {
      const cached = localStorage.getItem(key);
      if (!cached) return null;

      const { data, timestamp } = JSON.parse(cached);
      const now = new Date().getTime();

      if (now - timestamp < expirationMs) {
        return this.restoreTimestamps(data) as T;
      }
      localStorage.removeItem(key);
    } catch (e) {
      console.error(`Error reading cache for ${key}`, e);
      localStorage.removeItem(key);
    }
    return null;
  }

  private restoreTimestamps(data: any): any {
    if (data === null || typeof data !== 'object') {
      return data;
    }

    if (data instanceof Timestamp) {
      return data;
    }

    if (Array.isArray(data)) {
      return data.map(item => this.restoreTimestamps(item));
    }

    // Détecter un Timestamp Firebase sérialisé (objet avec seconds et nanoseconds)
    if (
      typeof data.seconds === 'number' &&
      typeof data.nanoseconds === 'number' &&
      typeof data.toDate !== 'function'
    ) {
      return new Timestamp(data.seconds, data.nanoseconds).toDate();
    }

    const restored: any = {};
    for (const key in data) {
      if (Object.prototype.hasOwnProperty.call(data, key)) {
        restored[key] = this.restoreTimestamps(data[key]);
      }
    }
    return restored;
  }

  private saveToCache(key: string, data: any): void {
    try {
      const cacheEntry = {
        data,
        timestamp: new Date().getTime()
      };
      localStorage.setItem(key, JSON.stringify(cacheEntry));
    } catch (e) {
      console.error(`Error saving to cache for ${key}`, e);
    }
  }

  // Ponctuel — le profil n'a pas besoin d'être live
  getUserProfile(userId: string): Observable<UserProfile | undefined> {
    if (this.userProfilesCache.has(userId)) {
      return this.userProfilesCache.get(userId)!;
    }

    const userRef = doc(this.firestore, `users/${userId}`);
    const profile$ = from(getDoc(userRef)).pipe(
      map(snap => snap.exists() ? this.mapData<UserProfile>(snap.data(), snap.id) : undefined),
      shareReplay(1)
    );

    this.userProfilesCache.set(userId, profile$);
    return profile$;
  }

  // ─────────────────────────────────────────────
  // TUNES
  // ─────────────────────────────────────────────

  // Ponctuel — home page, pas besoin de temps réel
  getRecentTunes(n = 6): Observable<Tune[]> {
    const tunesRef = collection(this.firestore, 'tunes');
    const q = query(tunesRef, orderBy('createdAt', 'desc'), limit(n));
    return from(getDocs(q)).pipe(
      map(snap => snap.docs.map(d => this.mapData<Tune>(d.data(), d.id)))
    );
  }

  // Ponctuel — home page, pas besoin de temps réel
  getPopularTunes(n = 6): Observable<Tune[]> {
    const cacheKey = `popular_tunes_${n}`;
    const oneHour = 60 * 60 * 1000;
    const cachedData = this.getFromCache<Tune[]>(cacheKey, oneHour);
    if (cachedData) {
      return of(cachedData);
    }

    const tunesRef = collection(this.firestore, 'tunes');
    const q = query(tunesRef, orderBy('totalLikes', 'desc'), limit(n));
    return from(getDocs(q)).pipe(
      map(snap => {
        const data = snap.docs.map(d => this.mapData<Tune>(d.data(), d.id));
        this.saveToCache(cacheKey, data);
        return data;
      })
    );
  }

  // Ponctuel — la fiche tune charge une fois
  getTuneById(id: string): Observable<Tune> {
    const tuneRef = doc(this.firestore, `tunes/${id}`);
    return from(getDoc(tuneRef)).pipe(
      map(snap => this.mapData<Tune>(snap.data(), snap.id))
    );
  }

  // Ponctuel
  getVersionById(id: string): Observable<Version> {
    const versionRef = doc(this.firestore, `versions/${id}`);
    return from(getDoc(versionRef)).pipe(
      map(snap => this.mapData<Version>(snap.data(), snap.id))
    );
  }

  // ─────────────────────────────────────────────
  // VERSIONS
  // ─────────────────────────────────────────────

  // Ponctuel — home page
  getRecentVersions(n = 6): Observable<Version[]> {
    const cacheKey = `recent_versions_${n}`;
    const oneHour = 60 * 60 * 1000;
    const cachedData = this.getFromCache<Version[]>(cacheKey, oneHour);
    if (cachedData) {
      return of(cachedData);
    }

    const versionsRef = collection(this.firestore, 'versions');
    // On en récupère plus (100 au lieu de n) pour pouvoir filtrer par auteur unique
    const q = query(versionsRef, orderBy('createdAt', 'desc'), limit(100));
    return from(getDocs(q)).pipe(
      map(snap => {
        const allRecent = snap.docs.map(d => this.mapData<Version>(d.data(), d.id));
        const uniqueAuthors = new Set<string>();
        const filtered: Version[] = [];

        // Premier passage : un seul morceau par auteur
        for (const v of allRecent) {
          if (!uniqueAuthors.has(v.createdBy)) {
            uniqueAuthors.add(v.createdBy);
            filtered.push(v);
          }
          if (filtered.length >= n) break;
        }

        // Si on n'a pas atteint 'n', on complète avec les morceaux restants (doublons d'auteurs acceptés)
        if (filtered.length < n) {
          const usedIds = new Set(filtered.map(v => v.id));
          for (const v of allRecent) {
            if (!usedIds.has(v.id)) {
              filtered.push(v);
              usedIds.add(v.id);
            }
            if (filtered.length >= n) break;
          }
        }

        this.saveToCache(cacheKey, filtered);
        return filtered;
      })
    );
  }

  // TEMPS RÉEL conservé — les likes se mettent à jour live sur la fiche morceau
  getVersionsByTune(tuneId: string): Observable<Version[]> {
    const versionsRef = collection(this.firestore, 'versions');
    const q = query(
      versionsRef,
      where('tuneId', '==', tuneId),
      orderBy('likesCount', 'desc'),
      limit(50)
    );
    return (collectionData(q, { idField: 'id' }) as Observable<Version[]>).pipe(
      map(versions => this.deepConvertTimestamps(versions)),
      shareReplay(1)
    );
  }

  // Ponctuel — page profil
  getVersionsByUser(userId: string): Observable<Version[]> {
    const versionsRef = collection(this.firestore, 'versions');
    const q = query(versionsRef, where('createdBy', '==', userId), orderBy('createdAt', 'desc'));
    return from(getDocs(q)).pipe(
      map(snap => snap.docs.map(d => this.mapData<Version>(d.data(), d.id)))
    );
  }

  getVersionsByUserPaginated(userId: string, pageSize = 3, lastVisible?: any, searchTerm?: string): Observable<{results: Version[], lastVisible: any}> {
    const versionsRef = collection(this.firestore, 'versions');
    let q;

    if (searchTerm) {
      // Note: recherche par préfixe sur le nom du morceau (sensible à la casse sans champ tuneNameLower)
      q = query(
        versionsRef,
        where('createdBy', '==', userId),
        where('tuneName', '>=', searchTerm),
        where('tuneName', '<=', searchTerm + '\uf8ff'),
        orderBy('tuneName'),
        limit(pageSize)
      );
    } else {
      q = query(
        versionsRef,
        where('createdBy', '==', userId),
        orderBy('createdAt', 'desc'),
        limit(pageSize)
      );
    }

    if (lastVisible) {
      q = query(q, startAfter(lastVisible));
    }

    return from(getDocs(q)).pipe(
      map(snap => ({
        results: snap.docs.map(d => this.mapData<Version>(d.data(), d.id)),
        lastVisible: snap.docs.length > 0 ? snap.docs[snap.docs.length - 1] : null
      }))
    );
  }

  // ─────────────────────────────────────────────
  // LIKES
  // ─────────────────────────────────────────────

  async toggleLike(userId: string, versionId: string, currentLikeState: boolean) {
    const likeId = `${userId}_${versionId}`;
    const likeRef = doc(this.firestore, `likes/${likeId}`);
    const versionRef = doc(this.firestore, `versions/${versionId}`);

    try {
      await runTransaction(this.firestore, async (transaction) => {
        const versionSnap = await transaction.get(versionRef);
        if (!versionSnap.exists()) throw "Version non trouvée";

        const versionData = versionSnap.data() as Version;
        const tuneId = versionData.tuneId;
        const tuneRef = doc(this.firestore, `tunes/${tuneId}`);
        const authorRef = doc(this.firestore, `users/${versionData.createdBy}`);

        if (currentLikeState) {
          transaction.delete(likeRef);
          transaction.update(versionRef, { likesCount: increment(-1) });
          transaction.update(tuneRef, { totalLikes: increment(-1) });
          transaction.update(authorRef, { totalLikesReceived: increment(-1) });
        } else {
          transaction.set(likeRef, { userId, versionId, createdAt: new Date() });
          transaction.update(versionRef, { likesCount: increment(1) });
          transaction.update(tuneRef, { totalLikes: increment(1) });
          transaction.update(authorRef, { totalLikesReceived: increment(1) });
        }
      });
    } catch (e) {
      console.error("Erreur lors du like", e);
      throw e;
    }
  }

  // Récupérer les IDs de versions likées par l'utilisateur parmi une liste donnée
  async getLikedVersionIds(userId: string, versionIds: string[]): Promise<Set<string>> {
    if (!userId || !versionIds.length) return new Set();

    // Firestore 'in' limite à 30 valeurs
    const chunks: string[][] = [];
    for (let i = 0; i < versionIds.length; i += 30) {
      chunks.push(versionIds.slice(i, i + 30));
    }

    const likedIds = new Set<string>();

    await Promise.all(chunks.map(async (chunk) => {
      const q = query(
        collection(this.firestore, 'likes'),
        where('userId', '==', userId),
        where('versionId', 'in', chunk)
      );
      const snap = await getDocs(q);
      snap.docs.forEach(d => likedIds.add(d.data()['versionId'] as string));
    }));

    return likedIds;
  }

  // Ponctuel — PAS besoin de temps réel, 1 lecture au lieu d'un listener permanent par version
  isLiked(userId: string, versionId: string): Observable<boolean> {
    const likeRef = doc(this.firestore, `likes/${userId}_${versionId}`);
    return from(getDoc(likeRef)).pipe(map(snap => snap.exists()));
  }

  // ─────────────────────────────────────────────
  // VERSIONS — CRUD
  // ─────────────────────────────────────────────

  async deleteVersion(versionId: string, tuneId: string, likesCount: number): Promise<void> {
    // 1. Récupérer tous les likes de cette version
    const likesSnap = await getDocs(
      query(collection(this.firestore, 'likes'), where('versionId', '==', versionId))
    );

    // 2. Récupérer les commentaires de cette version
    const commentsSnap = await getDocs(
      query(collection(this.firestore, 'comments'), where('versionId', '==', versionId))
    );

    // 3. Batch : supprimer version + likes + commentaires + mettre à jour compteurs
    const batch = writeBatch(this.firestore);

    // Supprimer la version
    batch.delete(doc(this.firestore, `versions/${versionId}`));

    // Supprimer les likes
    likesSnap.docs.forEach(d => batch.delete(d.ref));

    // Supprimer les commentaires
    commentsSnap.docs.forEach(d => batch.delete(d.ref));

    // Mettre à jour versionsCount et totalLikes sur le tune
    batch.update(doc(this.firestore, `tunes/${tuneId}`), {
      versionsCount: increment(-1),
      totalLikes: increment(-likesCount)
    });

    await batch.commit();
  }

  async createVersion(versionData: any): Promise<string> {
    const userId = versionData.createdBy;
    const versionsRef = collection(this.firestore, 'versions');
    const docRef = await addDoc(versionsRef, {
      ...versionData,
      createdAt: new Date(),
      likesCount: 0,
      commentsCount: 0
    });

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

    // Fix 1: Incrémenter contributionsCount sur le document user
    const userRef = doc(this.firestore, `users/${userId}`);
    await updateDoc(userRef, {
      contributionsCount: increment(1)
    });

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

  // ─────────────────────────────────────────────
  // REPORTS
  // ─────────────────────────────────────────────

  async reportVersion(reportData: any) {
    const reportsRef = collection(this.firestore, 'reports');
    await addDoc(reportsRef, {
      ...reportData,
      createdAt: new Date(),
      resolved: false
    });
  }

  getReports(onlyUnresolved = true): Observable<Report[]> {
    const reportsRef = collection(this.firestore, 'reports');
    const q = onlyUnresolved
      ? query(reportsRef, where('resolved', '==', false))
      : query(reportsRef, limit(100));

    return (collectionData(q, { idField: 'id' }) as Observable<Report[]>).pipe(
      map(reports => reports.map(r => this.mapData<Report>(r))),
      map(reports => {
        return reports.sort((a, b) => {
          const getTime = (ts: any) => {
            if (!ts) return 0;
            if (ts instanceof Date) return ts.getTime();
            if (typeof ts === 'number') return ts;
            return 0;
          };
          return getTime(b.createdAt) - getTime(a.createdAt);
        });
      }),
      catchError((err: any) => {
        console.error('Error fetching reports:', err);
        return of([]);
      })
    );
  }

  async resolveReport(reportId: string): Promise<void> {
    await updateDoc(doc(this.firestore, `reports/${reportId}`), {
      resolved: true,
      resolvedAt: new Date()
    });
  }

  async addAlias(tuneId: string, alias: string): Promise<void> {
    const tuneRef = doc(this.firestore, `tunes/${tuneId}`);
    await updateDoc(tuneRef, {
      aliases: arrayUnion(alias.trim())
    });
  }

  async removeAlias(tuneId: string, alias: string): Promise<void> {
    const tuneRef = doc(this.firestore, `tunes/${tuneId}`);
    await updateDoc(tuneRef, {
      aliases: arrayRemove(alias.trim())
    });
  }

  async renameTune(tuneId: string, newName: string): Promise<void> {
    const batch = writeBatch(this.firestore);

    // Mettre à jour le tune
    batch.update(doc(this.firestore, `tunes/${tuneId}`), {
      name: newName.trim(),
      nameLower: newName.trim().toLowerCase()
    });

    // Mettre à jour tuneName sur toutes les versions associées
    const versionsSnap = await getDocs(
      query(collection(this.firestore, 'versions'), where('tuneId', '==', tuneId))
    );
    versionsSnap.docs.forEach(v => {
      batch.update(v.ref, { tuneName: newName.trim() });
    });

    // Note: Dans le modèle actuel (répertoire atomique par utilisateur dans users/{uid}/repertoire/data),
    // il n'est pas possible de mettre à jour efficacement le tuneName dans tous les répertoires
    // sans scanner tous les utilisateurs. On accepte cette légère incohérence pour l'instant.

    await batch.commit();
  }

  async reassignVersion(
    versionId: string,
    oldTuneId: string,
    newTuneId: string,
    version: Version
  ): Promise<void> {
    const newTuneSnap = await getDoc(doc(this.firestore, `tunes/${newTuneId}`));
    if (!newTuneSnap.exists()) throw new Error('Morceau cible introuvable');

    const newTune = newTuneSnap.data() as Tune;
    const batch = writeBatch(this.firestore);

    // Mettre à jour la version
    batch.update(doc(this.firestore, `versions/${versionId}`), {
      tuneId: newTuneId,
      tuneName: newTune.name
    });

    // Décrémenter l'ancien tune
    batch.update(doc(this.firestore, `tunes/${oldTuneId}`), {
      versionsCount: increment(-1),
      totalLikes: increment(-(version.likesCount ?? 0))
    });

    // Incrémenter le nouveau tune
    batch.update(doc(this.firestore, `tunes/${newTuneId}`), {
      versionsCount: increment(1),
      totalLikes: increment(version.likesCount ?? 0)
    });

    await batch.commit();
  }

  async mergeTunes(sourceTuneId: string, targetTuneId: string): Promise<void> {
    const [sourceSnap, targetSnap] = await Promise.all([
      getDoc(doc(this.firestore, `tunes/${sourceTuneId}`)),
      getDoc(doc(this.firestore, `tunes/${targetTuneId}`))
    ]);

    if (!sourceSnap.exists() || !targetSnap.exists()) {
      throw new Error('Un des morceaux est introuvable');
    }

    const source = sourceSnap.data() as Tune;
    const target = targetSnap.data() as Tune;

    // Récupérer toutes les versions du morceau source
    const versionsSnap = await getDocs(
      query(collection(this.firestore, 'versions'), where('tuneId', '==', sourceTuneId))
    );

    // Calculer le total des likes des versions source
    const sourceTotalLikes = versionsSnap.docs.reduce(
      (sum, v) => sum + ((v.data() as Version).likesCount ?? 0), 0
    );

    const batch = writeBatch(this.firestore);

    // Réaffecter toutes les versions vers le tune cible
    versionsSnap.docs.forEach(v => {
      batch.update(v.ref, {
        tuneId: targetTuneId,
        tuneName: target.name
      });
    });

    // Note: Dans le modèle actuel (répertoire atomique par utilisateur dans users/{uid}/repertoire/data),
    // il n'est pas possible de mettre à jour efficacement le tuneName dans tous les répertoires.

    // Mettre à jour le tune cible avec les compteurs cumulés
    // + fusionner les aliases du source dans le target
    const mergedAliases = [
      ...new Set([
        ...(target.aliases ?? []),
        ...(source.aliases ?? []),
        source.name  // l'ancien nom devient un alias
      ])
    ];

    batch.update(doc(this.firestore, `tunes/${targetTuneId}`), {
      versionsCount: increment(versionsSnap.size),
      totalLikes: increment(sourceTotalLikes),
      aliases: mergedAliases
    });

    // Supprimer le tune source
    batch.delete(doc(this.firestore, `tunes/${sourceTuneId}`));

    await batch.commit();
  }

  async deleteTune(tuneId: string): Promise<void> {
    // Récupérer toutes les versions
    const versionsSnap = await getDocs(
      query(collection(this.firestore, 'versions'), where('tuneId', '==', tuneId))
    );

    // Pour chaque version, supprimer ses likes et commentaires
    for (const versionDoc of versionsSnap.docs) {
      const version = versionDoc.data() as Version;
      await this.deleteVersion(versionDoc.id, tuneId, version.likesCount ?? 0);
    }

    // Supprimer le tune
    const batch = writeBatch(this.firestore);
    batch.delete(doc(this.firestore, `tunes/${tuneId}`));
    await batch.commit();
  }

  // ─────────────────────────────────────────────
  // COMMENTS
  // ─────────────────────────────────────────────

  // Ponctuel — les commentaires n'ont pas besoin d'être live
  getCommentsByVersion(versionId: string): Observable<Comment[]> {
    const commentsRef = collection(this.firestore, 'comments');
    const q = query(commentsRef, where('versionId', '==', versionId), orderBy('createdAt', 'asc'));
    return from(getDocs(q)).pipe(
      map(snap => snap.docs.map(d => this.mapData<Comment>(d.data(), d.id)))
    );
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
        await updateDoc(versionRef, { commentsCount: increment(1) });
      } catch (e) {
        console.warn("Could not update commentsCount on version", e);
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

        const commentsRef = collection(this.firestore, 'comments');
        const q = query(commentsRef, where('parentId', '==', commentId), limit(1));
        const repliesSnap = await getDocs(q);

        if (!repliesSnap.empty) {
          await updateDoc(commentRef, {
            content: '[supprimé]',
            authorDisplayName: '[supprimé]',
            isDeleted: true
          });
        } else {
          await deleteDoc(commentRef);

          if (versionId) {
            const versionRef = doc(this.firestore, `versions/${versionId}`);
            try {
              await updateDoc(versionRef, { commentsCount: increment(-1) });
            } catch (e) {
              console.warn("Could not update commentsCount", e);
            }
          }
        }
      }
    } catch (e) {
      console.error("Erreur lors de la suppression du commentaire", e);
      throw e;
    }
  }

  // ─────────────────────────────────────────────
  // SEARCH
  // ─────────────────────────────────────────────

  // Ponctuel — recherche à la demande
  searchTunes(searchTerm: string, maxResults = 5): Observable<Tune[]> {
    const tunesRef = collection(this.firestore, 'tunes');
    const q = query(
      tunesRef,
      where('nameLower', '>=', searchTerm.toLowerCase()),
      where('nameLower', '<=', searchTerm.toLowerCase() + '\uf8ff'),
      limit(maxResults)
    );
    return from(getDocs(q)).pipe(
      map(snap => snap.docs.map(d => this.mapData<Tune>(d.data(), d.id)))
    );
  }

  searchTunesPaginated(searchTerm: string, pageSize = 20, lastVisible?: any): Observable<{results: Tune[], lastVisible: any}> {
    const tunesRef = collection(this.firestore, 'tunes');
    let q = query(
      tunesRef,
      where('nameLower', '>=', searchTerm.toLowerCase()),
      where('nameLower', '<=', searchTerm.toLowerCase() + '\uf8ff'),
      orderBy('nameLower', 'asc'),
      limit(pageSize)
    );

    if (lastVisible) {
      q = query(q, startAfter(lastVisible));
    }

    return from(getDocs(q)).pipe(
      map(snap => ({
        results: snap.docs.map(d => this.mapData<Tune>(d.data(), d.id)),
        lastVisible: snap.docs.length > 0 ? snap.docs[snap.docs.length - 1] : null
      }))
    );
  }

  // Ponctuel — autocomplete à la demande
  // Note: limite à 10 (au lieu de 50) pour réduire les lectures
  searchAuthors(searchTerm: string, maxResults = 5): Observable<string[]> {
    const term = searchTerm.toLowerCase().trim();
    if (!term) return of([]);

    const versionsRef = collection(this.firestore, 'versions');
    const q = query(
      versionsRef,
      where('authorName', '>=', searchTerm),
      where('authorName', '<=', searchTerm + '\uf8ff'),
      limit(10) // réduit de 50 à 10
    );

    return from(getDocs(q)).pipe(
      map(snap => {
        const versions = snap.docs.map(d => d.data() as any);
        const authors = versions
          .map((v: any) => v.authorName)
          .filter((name: string, index: number, self: string[]) => name && self.indexOf(name) === index);
        return authors.slice(0, maxResults);
      })
    );
  }

  // Ponctuel
  getTunesByFilters(instrument: string, maxResults = 50): Observable<Tune[]> {
    const tunesRef = collection(this.firestore, 'tunes');
    const q = query(
      tunesRef,
      where('instruments', 'array-contains', instrument),
      limit(maxResults)
    );
    return from(getDocs(q)).pipe(
      map(snap => snap.docs.map(d => this.mapData<Tune>(d.data(), d.id)))
    );
  }

  getTunesByFiltersPaginated(instrument: string, pageSize = 20, lastVisible?: any): Observable<{results: Tune[], lastVisible: any}> {
    const tunesRef = collection(this.firestore, 'tunes');
    let q = query(
      tunesRef,
      where('instruments', 'array-contains', instrument),
      orderBy('nameLower', 'asc'),
      limit(pageSize)
    );

    if (lastVisible) {
      q = query(q, startAfter(lastVisible));
    }

    return from(getDocs(q)).pipe(
      map(snap => ({
        results: snap.docs.map(d => this.mapData<Tune>(d.data(), d.id)),
        lastVisible: snap.docs.length > 0 ? snap.docs[snap.docs.length - 1] : null
      }))
    );
  }

  // Ponctuel
  getAllTunes(maxResults = 50): Observable<Tune[]> {
    const tunesRef = collection(this.firestore, 'tunes');
    const q = query(tunesRef, orderBy('nameLower', 'asc'), limit(maxResults));
    return from(getDocs(q)).pipe(
      map(snap => snap.docs.map(d => this.mapData<Tune>(d.data(), d.id)))
    );
  }

  getAllTunesPaginated(pageSize = 20, lastVisible?: any): Observable<{results: Tune[], lastVisible: any}> {
    const tunesRef = collection(this.firestore, 'tunes');
    let q = query(tunesRef, orderBy('nameLower', 'asc'), limit(pageSize));

    if (lastVisible) {
      q = query(q, startAfter(lastVisible));
    }

    return from(getDocs(q)).pipe(
      map(snap => ({
        results: snap.docs.map(d => this.mapData<Tune>(d.data(), d.id)),
        lastVisible: snap.docs.length > 0 ? snap.docs[snap.docs.length - 1] : null
      }))
    );
  }

  getTunesCount(searchTerm?: string, instrument?: string | null): Observable<number> {
    const tunesRef = collection(this.firestore, 'tunes');
    let q = query(tunesRef);

    if (searchTerm) {
      q = query(
        tunesRef,
        where('nameLower', '>=', searchTerm.toLowerCase()),
        where('nameLower', '<=', searchTerm.toLowerCase() + '\uf8ff')
      );
    } else if (instrument) {
      q = query(
        tunesRef,
        where('instruments', 'array-contains', instrument)
      );
    }

    return from(getCountFromServer(q)).pipe(
      map(snap => snap.data().count)
    );
  }

  // ─────────────────────────────────────────────
  // TUNES — CRUD
  // ─────────────────────────────────────────────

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
    const snap = await getDocs(q);
    if (snap.empty) return null;
    const d = snap.docs[0];
    return this.mapData<Tune>(d.data(), d.id);
  }

  // ─────────────────────────────────────────────
  // PARTAGE
  // ─────────────────────────────────────────────

  // Générer et sauvegarder un shareToken sur le profil utilisateur
  async generateShareToken(userId: string): Promise<string> {
    const token = crypto.randomUUID();
    const userRef = doc(this.firestore, `users/${userId}`);
    await updateDoc(userRef, { shareToken: token, repertoirePublic: true });
    return token;
  }

  // Désactiver le partage (supprimer le token)
  async revokeShareToken(userId: string): Promise<void> {
    const userRef = doc(this.firestore, `users/${userId}`);
    await updateDoc(userRef, { shareToken: null, repertoirePublic: false });
  }

  // Trouver un utilisateur par son shareToken
  async getUserByShareToken(token: string): Promise<UserProfile | null> {
    const q = query(
      collection(this.firestore, 'users'),
      where('shareToken', '==', token),
      limit(1)
    );
    const snap = await getDocs(q);
    if (snap.empty) return null;
    return this.mapData<UserProfile>(snap.docs[0].data(), snap.docs[0].id);
  }

  // ─────────────────────────────────────────────
  // RÉPERTOIRE
  // ─────────────────────────────────────────────

  private repertoireSubject = new BehaviorSubject<RepertoireData>({ entries: [] });
  private currentUserRepertoireId: string | null = null;

  private async getRepertoireDoc(userId: string): Promise<RepertoireData> {
    if (!userId) return { entries: [] };

    if (this.currentUserRepertoireId === userId) {
      return this.repertoireSubject.value;
    }

    const dataRef = doc(this.firestore, `users/${userId}/repertoire/data`);
    try {
      const snap = await getDoc(dataRef);
      const data = snap.exists() ? snap.data() as RepertoireData : { entries: [] };

      // Ne mettre à jour le sujet que si c'est l'utilisateur actuel
      // ou si on n'a pas encore d'utilisateur actuel (premier chargement)
      // Mais attention: on ne veut pas écraser le sujet si on charge juste le répertoire de quelqu'un d'autre
      const currentAuthUser = await firstValueFrom(this.auth.user$.pipe(take(1)));
      if (userId === currentAuthUser?.uid) {
        this.repertoireSubject.next(data);
        this.currentUserRepertoireId = userId;
      }

      return data;
    } catch (e) {
      console.error(`Error fetching repertoire for user ${userId}`, e);
      // Si c'est une erreur de permission, on retourne un répertoire vide au lieu de crasher
      if (e instanceof Error && e.message.includes('permission')) {
        return { entries: [] };
      }
      throw e;
    }
  }

  private async saveRepertoireDoc(userId: string, data: RepertoireData): Promise<void> {
    const dataRef = doc(this.firestore, `users/${userId}/repertoire/data`);
    await setDoc(dataRef, data);

    if (userId === this.currentUserRepertoireId) {
      this.repertoireSubject.next(data);
    }
  }

  // Permet de forcer le rafraîchissement du cache (utile lors du login/logout)
  clearRepertoireCache(): void {
    this.repertoireSubject.next({ entries: [] });
    this.currentUserRepertoireId = null;
  }

  // Observable pour suivre les changements du répertoire de l'utilisateur connecté
  get repertoire$() {
    return this.repertoireSubject.asObservable();
  }

  // Créer ou mettre à jour le statut d'un morceau dans le répertoire
  async setRepertoireStatus(
    userId: string,
    tuneId: string,
    tuneName: string,
    status: RepertoireStatus,
    instruments: string[] = [],
    instrumentDetails: RepertoireInstrumentInfo[] = []
  ): Promise<void> {
    const data = await this.getRepertoireDoc(userId);
    const index = data.entries.findIndex(e => e.tuneId === tuneId);

    if (index > -1) {
      data.entries[index].status = status;
      if (status === 'learned') {
        if (instruments.length > 0) data.entries[index].instruments = instruments;
        if (instrumentDetails.length > 0) data.entries[index].instrumentDetails = instrumentDetails;
      }
    } else {
      data.entries.push({
        id: tuneId,
        tuneId,
        tuneName,
        addedAt: new Date(),
        status,
        instruments,
        instrumentDetails
      });
    }

    await this.saveRepertoireDoc(userId, data);
  }

  // Mettre à jour les instruments et détails d'une entrée existante
  async updateRepertoireDetails(
    userId: string,
    tuneId: string,
    instruments: string[],
    instrumentDetails: RepertoireInstrumentInfo[]
  ): Promise<void> {
    const data = await this.getRepertoireDoc(userId);
    const index = data.entries.findIndex(e => e.tuneId === tuneId);
    if (index > -1) {
      data.entries[index].instruments = instruments;
      data.entries[index].instrumentDetails = instrumentDetails;
      await this.saveRepertoireDoc(userId, data);
    }
  }

  // Conservé pour compatibilité mais utilise la nouvelle méthode en interne si besoin
  async updateRepertoireInstruments(
    userId: string,
    tuneId: string,
    instruments: string[]
  ): Promise<void> {
    const data = await this.getRepertoireDoc(userId);
    const index = data.entries.findIndex(e => e.tuneId === tuneId);
    if (index > -1) {
      data.entries[index].instruments = instruments;
      await this.saveRepertoireDoc(userId, data);
    }
  }

  // Retirer du répertoire (état neutre)
  async removeFromRepertoire(userId: string, tuneId: string): Promise<void> {
    const data = await this.getRepertoireDoc(userId);
    data.entries = data.entries.filter(e => e.tuneId !== tuneId);
    await this.saveRepertoireDoc(userId, data);
  }

  async markAsPracticed(userId: string, tuneId: string, date: Date = new Date()): Promise<void> {
    const data = await this.getRepertoireDoc(userId);
    const index = data.entries.findIndex(e => e.tuneId === tuneId);
    if (index > -1) {
      data.entries[index].lastPracticedAt = date;
      await this.saveRepertoireDoc(userId, data);
    }
  }

  // Ponctuel — PAS besoin de temps réel, 1 lecture au lieu d'un listener permanent par tune
  isInRepertoire(userId: string, tuneId: string): Observable<boolean> {
    if (userId === this.currentUserRepertoireId) {
      return this.repertoireSubject.pipe(
        map(data => data.entries.some(e => e.tuneId === tuneId))
      );
    }
    return from(this.getRepertoireDoc(userId)).pipe(
      map(data => data.entries.some(e => e.tuneId === tuneId))
    );
  }

  // Ponctuel
  getRepertoireEntry(userId: string, tuneId: string): Observable<RepertoireEntry | undefined> {
    const data$ = userId === this.currentUserRepertoireId
      ? this.repertoireSubject.asObservable()
      : from(this.getRepertoireDoc(userId));

    return data$.pipe(
      map(data => {
        const entry = data.entries.find(e => e.tuneId === tuneId);
        if (entry) {
          const e = { ...entry };
          if (!e.id) e.id = e.tuneId;
          if (!e.status) e.status = 'learned';
          return this.deepConvertTimestamps(e);
        }
        return undefined;
      })
    );
  }

  // Ponctuel — page profil
  getRepertoire(userId: string): Observable<RepertoireEntry[]> {
    const data$ = userId === this.currentUserRepertoireId
      ? this.repertoireSubject.asObservable()
      : from(this.getRepertoireDoc(userId));

    return data$.pipe(
      map(data => data.entries.map(e => {
        const entry = { ...e };
        if (!entry.id) entry.id = entry.tuneId;
        if (!entry.status) entry.status = 'learned'; // fallback documents legacy
        return this.deepConvertTimestamps(entry);
      }).sort((a, b) => {
        const timeA = a.addedAt instanceof Date ? a.addedAt.getTime() : 0;
        const timeB = b.addedAt instanceof Date ? b.addedAt.getTime() : 0;
        return timeB - timeA;
      }))
    );
  }

  async getRepertoiresForUsers(userIds: string[]): Promise<Map<string, RepertoireEntry[]>> {
    if (!userIds.length) return new Map();

    const result = new Map<string, RepertoireEntry[]>();

    await Promise.all(
      userIds.map(async (userId) => {
        const data = await this.getRepertoireDoc(userId);
        const learnedEntries = data.entries
          .filter(e => (e.status || 'learned') === 'learned')
          .map(e => {
            const entry = { ...e };
            if (!entry.id) entry.id = entry.tuneId;
            return this.deepConvertTimestamps(entry);
          });
        result.set(userId, learnedEntries);
      })
    );

    return result;
  }

  // ─────────────────────────────────────────────
  // JAM SESSIONS
  // ─────────────────────────────────────────────

  async createJamSession(userId: string, sessionName?: string, isClosed = false, initialTunes: { id: string, name: string }[] = []): Promise<string> {
    const jamSessionsRef = collection(this.firestore, 'jamSessions');
    const now = new Date();
    const expiresAt = new Date(now.getTime() + 24 * 60 * 60 * 1000);

    const userSnap = await getDoc(doc(this.firestore, `users/${userId}`));
    const userData = userSnap.data() as UserProfile;

    const docRef = await addDoc(jamSessionsRef, {
      createdBy: userId,
      createdAt: now,
      expiresAt,
      savedByCreator: false,
      isClosed,
      sessionName: sessionName || '',
      // Champ dénormalisé pour les requêtes efficaces
      participantIds: [userId],
      participants: [{
        userId,
        displayName: userData?.displayName || 'Anonyme',
        joinedAt: now
      }],
      fixedTunes: initialTunes
    });
    return docRef.id;
  }

  // TEMPS RÉEL conservé — la page de jam a besoin d'updates live
  getJamSession(sessionId: string): Observable<JamSession | undefined> {
    const jamRef = doc(this.firestore, `jamSessions/${sessionId}`);
    return (docData(jamRef, { idField: 'id' }) as Observable<JamSession | undefined>).pipe(
      map(data => this.deepConvertTimestamps(data))
    );
  }

  async joinJamSession(sessionId: string, participant: JamParticipant) {
    const jamRef = doc(this.firestore, `jamSessions/${sessionId}`);
    await updateDoc(jamRef, {
      participants: arrayUnion(participant),
      // Mise à jour du champ dénormalisé participantIds
      participantIds: arrayUnion(participant.userId)
    });
  }

  async updateJamParticipantInstrument(sessionId: string, participant: JamParticipant, instrument: string) {
    const jamRef = doc(this.firestore, `jamSessions/${sessionId}`);
    const jamSnap = await getDoc(jamRef);
    if (!jamSnap.exists()) return;

    const session = jamSnap.data() as JamSession;
    const updatedParticipants = session.participants.map(p => {
      const isSameUser = (participant.userId && p.userId === participant.userId) ||
                         (!participant.userId && p.displayName === participant.displayName && p.userId === null);
      if (isSameUser) {
        return { ...p, instrument };
      }
      return p;
    });

    await updateDoc(jamRef, { participants: updatedParticipants });
  }

  async toggleSaveJamSession(sessionId: string, saved: boolean) {
    const jamRef = doc(this.firestore, `jamSessions/${sessionId}`);
    await updateDoc(jamRef, { savedByCreator: saved });
  }

  // Ponctuel — utilise participantIds (dénormalisé) pour éviter de charger toutes les sessions
  getSavedJamSessions(userId: string): Observable<JamSession[]> {
    const jamSessionsRef = collection(this.firestore, 'jamSessions');
    const q = query(
      jamSessionsRef,
      where('createdBy', '==', userId),
      where('savedByCreator', '==', true),
      orderBy('createdAt', 'desc')
    );
    return from(getDocs(q)).pipe(
      map(snap => snap.docs.map(d => this.mapData<JamSession>(d.data(), d.id)))
    );
  }

  async addTuneToJamSession(sessionId: string, tune: { id: string, name: string }) {
    const jamRef = doc(this.firestore, `jamSessions/${sessionId}`);
    await updateDoc(jamRef, { fixedTunes: arrayUnion(tune) });
  }

  async removeTuneFromJamSession(sessionId: string, tuneId: string) {
    const jamRef = doc(this.firestore, `jamSessions/${sessionId}`);
    const jamSnap = await getDoc(jamRef);
    if (!jamSnap.exists()) return;

    const session = jamSnap.data() as JamSession;
    const updatedTunes = (session.fixedTunes || []).filter(t => t.id !== tuneId);
    await updateDoc(jamRef, { fixedTunes: updatedTunes });
  }

  async addModerator(sessionId: string, userId: string) {
    const jamRef = doc(this.firestore, `jamSessions/${sessionId}`);
    await updateDoc(jamRef, { moderators: arrayUnion(userId) });
  }

  async removeModerator(sessionId: string, userId: string) {
    const jamRef = doc(this.firestore, `jamSessions/${sessionId}`);
    const jamSnap = await getDoc(jamRef);
    if (!jamSnap.exists()) return;
    const session = jamSnap.data() as JamSession;
    const updatedModerators = (session.moderators || []).filter(id => id !== userId);
    await updateDoc(jamRef, { moderators: updatedModerators });
  }

  async inviteParticipant(sessionId: string, userId: string): Promise<void> {
    const jamRef = doc(this.firestore, `jamSessions/${sessionId}`);
    await updateDoc(jamRef, {
      invitedMembers: arrayUnion(userId)
    });
  }

  async joinAsInvitedMember(
    sessionId: string,
    participant: JamParticipant
  ): Promise<void> {
    const jamRef = doc(this.firestore, `jamSessions/${sessionId}`);
    const snap = await getDoc(jamRef);
    if (!snap.exists()) return;

    const session = snap.data() as JamSession;

    const isAlreadyParticipant = (session.participants || [])
      .some(p => p.userId === participant.userId);

    const isAlreadyInvited = (session.invitedMembers || [])
      .includes(participant.userId!);

    const updates: Partial<JamSession> = {};

    // N'ajouter dans participants que si pas déjà présent
    if (!isAlreadyParticipant) {
      updates.participants = arrayUnion(participant) as any;
      updates.participantIds = arrayUnion(participant.userId) as any;
    }

    // N'ajouter dans invitedMembers que si pas déjà invité
    if (!isAlreadyInvited) {
      updates.invitedMembers = arrayUnion(participant.userId) as any;
    }

    // Ne faire l'update que si quelque chose a changé
    if (Object.keys(updates).length > 0) {
      await updateDoc(jamRef, updates);
    }
  }

  // Ajouter une suggestion
  async suggestTune(
    sessionId: string,
    tune: { id: string; name: string },
    user: { uid: string; displayName: string }
  ): Promise<void> {
    const jamRef = doc(this.firestore, `jamSessions/${sessionId}`);
    const suggestion: JamSuggestion = {
      tuneId: tune.id,
      tuneName: tune.name,
      suggestedBy: user.uid,
      suggestedByName: user.displayName,
      suggestedAt: new Date(),
      status: 'pending'
    };
    await updateDoc(jamRef, { suggestions: arrayUnion(suggestion) });
  }

  // Accepter une suggestion (modérateur/créateur) → l'ajoute dans fixedTunes
  async acceptSuggestion(sessionId: string, suggestion: JamSuggestion): Promise<void> {
    const jamRef = doc(this.firestore, `jamSessions/${sessionId}`);
    const snap = await getDoc(jamRef);
    if (!snap.exists()) return;

    const session = snap.data() as JamSession;
    const updatedSuggestions = (session.suggestions || []).map(s =>
      s.tuneId === suggestion.tuneId && s.suggestedBy === suggestion.suggestedBy
        ? { ...s, status: 'accepted' as const }
        : s
    );

    await updateDoc(jamRef, {
      suggestions: updatedSuggestions,
      fixedTunes: arrayUnion({ id: suggestion.tuneId, name: suggestion.tuneName })
    });
  }

  // Refuser une suggestion
  async rejectSuggestion(sessionId: string, suggestion: JamSuggestion): Promise<void> {
    const jamRef = doc(this.firestore, `jamSessions/${sessionId}`);
    const snap = await getDoc(jamRef);
    if (!snap.exists()) return;

    const session = snap.data() as JamSession;
    const updatedSuggestions = (session.suggestions || []).map(s =>
      s.tuneId === suggestion.tuneId && s.suggestedBy === suggestion.suggestedBy
        ? { ...s, status: 'rejected' as const }
        : s
    );
    await updateDoc(jamRef, { suggestions: updatedSuggestions });
  }

  async banUser(sessionId: string, userId: string) {
    const jamRef = doc(this.firestore, `jamSessions/${sessionId}`);
    const jamSnap = await getDoc(jamRef);
    if (!jamSnap.exists()) return;
    const session = jamSnap.data() as JamSession;
    const updatedParticipants = session.participants.filter(p => p.userId !== userId);
    const updatedParticipantIds = (session as any).participantIds?.filter((id: string) => id !== userId) || [];
    await updateDoc(jamRef, {
      participants: updatedParticipants,
      participantIds: updatedParticipantIds,
      bannedUsers: arrayUnion(userId)
    });
  }

  // Ponctuel — utilise le champ dénormalisé participantIds au lieu de charger tout
  getJamSessionsByUser(userId: string): Observable<JamSession[]> {
    const jamSessionsRef = collection(this.firestore, 'jamSessions');
    const now = new Date();
    const q = query(
      jamSessionsRef,
      where('participantIds', 'array-contains', userId),
      where('expiresAt', '>', now),
      orderBy('expiresAt', 'asc')
    );
    return from(getDocs(q)).pipe(
      map(snap => snap.docs.map(d => this.mapData<JamSession>(d.data(), d.id)))
    );
  }

  // ─────────────────────────────────────────────
  // WIKI
  // ─────────────────────────────────────────────

  async updateTuneWiki(tuneId: string, newWiki: TuneWiki, oldTune?: Tune) {
    const user = await firstValueFrom(this.auth.user$);
    const profile = await firstValueFrom(this.auth.profile$);
    if (!user) throw new Error('User must be signed in to edit wiki');

    const tuneRef = doc(this.firestore, `tunes/${tuneId}`);
    const historyRef = doc(collection(this.firestore, `tunes/${tuneId}/wikiHistory`));
    const batch = writeBatch(this.firestore);

    const displayName = this.auth.getUserDisplayName(profile);

    // Update tune document
    batch.update(tuneRef, {
      wiki: newWiki,
      wikiLastEditedBy: user.uid,
      wikiLastEditedAt: Timestamp.now(),
      wikiLastEditorName: displayName
    });

    // Save history entry with OLD value and its ORIGINAL metadata
    if (oldTune && oldTune.wiki) {
      batch.set(historyRef, {
        snapshot: oldTune.wiki,
        editedBy: oldTune.wikiLastEditedBy || oldTune.createdBy,
        editorName: oldTune.wikiLastEditorName || 'Anonyme',
        editedAt: oldTune.wikiLastEditedAt || oldTune.createdAt
      });
    }

    return batch.commit();
  }

  getWikiHistory(tuneId: string, limitCount: number = 10): Observable<WikiHistory[]> {
    const historyRef = collection(this.firestore, `tunes/${tuneId}/wikiHistory`);
    const q = query(historyRef, orderBy('editedAt', 'desc'), limit(limitCount));
    return collectionData(q, { idField: 'id' }).pipe(
      map(histories => histories.map(h => this.mapData<WikiHistory>(h)))
    );
  }

  async restoreWikiVersion(tuneId: string, wikiSnapshot: TuneWiki, oldTune?: Tune) {
    const user = await firstValueFrom(this.auth.user$);
    const profile = await firstValueFrom(this.auth.profile$);
    if (!user) throw new Error('User must be signed in to restore wiki');

    const tuneRef = doc(this.firestore, `tunes/${tuneId}`);
    const historyRef = doc(collection(this.firestore, `tunes/${tuneId}/wikiHistory`));
    const batch = writeBatch(this.firestore);

    const displayName = this.auth.getUserDisplayName(profile);

    // Update tune document
    batch.update(tuneRef, {
      wiki: wikiSnapshot,
      wikiLastEditedBy: user.uid,
      wikiLastEditedAt: Timestamp.now(),
      wikiLastEditorName: displayName
    });

    // Save CURRENT (soon to be old) version to history so it can be recovered
    if (oldTune && oldTune.wiki) {
      batch.set(historyRef, {
        snapshot: oldTune.wiki,
        editedBy: oldTune.wikiLastEditedBy || oldTune.createdBy,
        editorName: oldTune.wikiLastEditorName || 'Anonyme',
        editedAt: oldTune.wikiLastEditedAt || oldTune.createdAt
      });
    }

    return batch.commit();
  }

  private mapData<T>(data: any, id?: string): T {
    const res = id ? { ...data, id } : { ...data };
    return this.deepConvertTimestamps(res) as T;
  }

  private deepConvertTimestamps(obj: any): any {
    if (obj === null || obj === undefined || typeof obj !== 'object') {
      return obj;
    }

    // Check if it's a Firestore Timestamp (has toDate method)
    if (typeof obj.toDate === 'function') {
      return obj.toDate();
    }

    // Check if it's a serialized Timestamp (plain object with seconds and nanoseconds)
    // This happens when data is retrieved from localStorage cache
    if (typeof obj.seconds === 'number' && typeof obj.nanoseconds === 'number') {
      return new Date(obj.seconds * 1000 + obj.nanoseconds / 1000000);
    }

    if (Array.isArray(obj)) {
      return obj.map(item => this.deepConvertTimestamps(item));
    }

    const newObj: any = {};
    for (const key of Object.keys(obj)) {
      newObj[key] = this.deepConvertTimestamps(obj[key]);
    }
    return newObj;
  }
}

import { Injectable, inject } from '@angular/core';
import { Auth } from '@angular/fire/auth';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';

@Injectable({
  providedIn: 'root'
})
export class StorageService {
  private auth = inject(Auth);
  private http = inject(HttpClient);
  private apiUrl = '/api/storage';

  /**
   * Upload un fichier audio vers R2 via le proxy.
   * 1. Récupère le token Firebase.
   * 2. Demande une URL signée au proxy.
   * 3. Upload le fichier directement vers R2.
   * 4. Retourne la clé (key) du fichier.
   */
  async uploadTune(file: File): Promise<string> {
    const user = this.auth.currentUser;
    if (!user) throw new Error('Utilisateur non connecté');

    const token = await user.getIdToken();
    const headers = new HttpHeaders().set('Authorization', `Bearer ${token}`);

    // 1. Demander l'URL signée pour l'upload
    const uploadParams = {
      filename: file.name,
      contentType: file.type
    };

    const { url, key } = await firstValueFrom(
      this.http.get<{ url: string, key: string }>(`${this.apiUrl}/upload-url`, {
        headers,
        params: uploadParams
      })
    );

    // 2. Uploader le fichier directement sur R2 via l'URL signée
    // On utilise PUT avec le fichier en body
    await firstValueFrom(
      this.http.put(url, file, {
        headers: new HttpHeaders().set('Content-Type', file.type)
      })
    );

    return key;
  }

  /**
   * Récupère une URL de lecture signée pour une clé R2 donnée.
   * L'URL est éphémère (valide 1h).
   */
  async getAudioUrl(key: string): Promise<string> {
    const user = this.auth.currentUser;
    if (!user) throw new Error('Utilisateur non connecté');

    const token = await user.getIdToken();
    const headers = new HttpHeaders().set('Authorization', `Bearer ${token}`);

    const { url } = await firstValueFrom(
      this.http.get<{ url: string }>(`${this.apiUrl}/file-url`, {
        headers,
        params: { key }
      })
    );

    return url;
  }
}

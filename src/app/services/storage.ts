import { Injectable, inject } from '@angular/core';
import { Storage, ref, uploadBytesResumable, getDownloadURL, deleteObject } from '@angular/fire/storage';

@Injectable({
  providedIn: 'root'
})
export class StorageService {
  private storage = inject(Storage);

  uploadAudio(userId: string, file: File): { progress$: Promise<any>, urlPromise: Promise<string> } {
    const timestamp = Date.now();
    const filePath = `audio/${userId}/${timestamp}_${file.name}`;
    const storageRef = ref(this.storage, filePath);
    const uploadTask = uploadBytesResumable(storageRef, file);

    const progress$ = new Promise<any>((resolve) => {
      uploadTask.on('state_changed',
        (snapshot) => {
          // Calcul de la progression si besoin
        },
        (error) => console.error(error),
        () => resolve(true)
      );
    });

    const urlPromise = (async () => {
      const snapshot = await uploadTask;
      return await getDownloadURL(snapshot.ref);
    })();

    return { progress$, urlPromise };
  }

  async deleteFile(url: string) {
    const storageRef = ref(this.storage, url);
    await deleteObject(storageRef);
  }
}

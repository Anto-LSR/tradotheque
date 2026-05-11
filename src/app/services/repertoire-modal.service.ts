import { Injectable } from '@angular/core';
import { Subject } from 'rxjs';

export interface ModalData {
  tuneId: string;
  tuneName: string;
  initialInstruments: string[];
  resolve: (instruments: string[] | null) => void;
}

@Injectable({
  providedIn: 'root'
})
export class RepertoireModalService {
  private modalSubject = new Subject<ModalData | null>();
  modalState$ = this.modalSubject.asObservable();

  open(tuneId: string, tuneName: string, initialInstruments: string[] = []): Promise<string[] | null> {
    return new Promise((resolve) => {
      this.modalSubject.next({
        tuneId,
        tuneName,
        initialInstruments,
        resolve
      });
    });
  }

  close(result: string[] | null) {
    // Le composant qui affiche la modale appellera cette méthode
    // mais en réalité il appellera directement le 'resolve' passé dans les données
    this.modalSubject.next(null);
  }
}

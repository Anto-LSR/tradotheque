import { Injectable } from '@angular/core';
import { Subject } from 'rxjs';
import { RepertoireInstrumentInfo } from '../models/models';

export interface ModalData {
  tuneId: string;
  tuneName: string;
  initialInstruments: string[];
  initialDetails?: RepertoireInstrumentInfo[];
  resolve: (result: { instruments: string[], details: RepertoireInstrumentInfo[] } | null) => void;
}

@Injectable({
  providedIn: 'root'
})
export class RepertoireModalService {
  private modalSubject = new Subject<ModalData | null>();
  modalState$ = this.modalSubject.asObservable();

  open(
    tuneId: string,
    tuneName: string,
    initialInstruments: string[] = [],
    initialDetails?: RepertoireInstrumentInfo[]
  ): Promise<{ instruments: string[], details: RepertoireInstrumentInfo[] } | null> {
    return new Promise((resolve) => {
      this.modalSubject.next({
        tuneId,
        tuneName,
        initialInstruments,
        initialDetails,
        resolve
      });
    });
  }

  close(result: { instruments: string[], details: RepertoireInstrumentInfo[] } | null) {
    this.modalSubject.next(null);
  }
}

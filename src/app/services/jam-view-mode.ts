import { Injectable } from '@angular/core';
import { BehaviorSubject, Observable } from 'rxjs';

@Injectable({
  providedIn: 'root'
})
export class JamViewModeService {
  private viewModeSubject = new BehaviorSubject<'edit' | 'jam' | null>(null);
  public viewMode$: Observable<'edit' | 'jam' | null> = this.viewModeSubject.asObservable();

  setViewMode(mode: 'edit' | 'jam' | null): void {
    this.viewModeSubject.next(mode);
  }

  getViewMode(): 'edit' | 'jam' | null {
    return this.viewModeSubject.value;
  }
}

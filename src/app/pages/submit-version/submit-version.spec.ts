import { ComponentFixture, TestBed } from '@angular/core/testing';
import { describe, it, expect, beforeEach } from 'vitest';
import { SubmitVersionComponent } from './submit-version';
import { ReactiveFormsModule } from '@angular/forms';
import { DbService } from '../../services/db';
import { AuthService } from '../../services/auth';
import { StorageService } from '../../services/storage';
import { Router } from '@angular/router';
import { of } from 'rxjs';

describe('SubmitVersionComponent', () => {
  let component: SubmitVersionComponent;
  let fixture: ComponentFixture<SubmitVersionComponent>;

  beforeEach(async () => {
    const dbSpy = {
      searchTunes: () => of([]),
      getTuneByName: () => Promise.resolve(null),
    };
    const authSpy = {
      user$: of(null)
    };
    const storageSpy = {};
    const routerSpy = {};

    await TestBed.configureTestingModule({
      imports: [SubmitVersionComponent, ReactiveFormsModule],
      providers: [
        { provide: DbService, useValue: dbSpy },
        { provide: AuthService, useValue: authSpy },
        { provide: StorageService, useValue: storageSpy },
        { provide: Router, useValue: routerSpy }
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(SubmitVersionComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should have youtube as default media type', () => {
    expect(component.submitForm.get('mediaType')?.value).toBe('youtube');
  });
});

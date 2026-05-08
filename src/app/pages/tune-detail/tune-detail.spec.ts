import { ComponentFixture, TestBed } from '@angular/core/testing';

import { TuneDetailComponent } from './tune-detail';

describe('TuneDetailComponent', () => {
  let component: TuneDetailComponent;
  let fixture: ComponentFixture<TuneDetailComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [TuneDetailComponent],
    }).compileComponents();

    fixture = TestBed.createComponent(TuneDetailComponent);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});

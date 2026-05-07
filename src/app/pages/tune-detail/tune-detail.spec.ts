import { ComponentFixture, TestBed } from '@angular/core/testing';

import { TuneDetail } from './tune-detail';

describe('TuneDetail', () => {
  let component: TuneDetail;
  let fixture: ComponentFixture<TuneDetail>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [TuneDetail],
    }).compileComponents();

    fixture = TestBed.createComponent(TuneDetail);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});

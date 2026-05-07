import { ComponentFixture, TestBed } from '@angular/core/testing';

import { InstrumentTuningSelect } from './instrument-tuning-select';

describe('InstrumentTuningSelect', () => {
  let component: InstrumentTuningSelect;
  let fixture: ComponentFixture<InstrumentTuningSelect>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [InstrumentTuningSelect],
    }).compileComponents();

    fixture = TestBed.createComponent(InstrumentTuningSelect);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});

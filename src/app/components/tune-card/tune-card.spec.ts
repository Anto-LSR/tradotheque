import { ComponentFixture, TestBed } from '@angular/core/testing';

import { TuneCard } from './tune-card';

describe('TuneCard', () => {
  let component: TuneCard;
  let fixture: ComponentFixture<TuneCard>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [TuneCard],
    }).compileComponents();

    fixture = TestBed.createComponent(TuneCard);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});

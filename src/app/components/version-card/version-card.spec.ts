import { ComponentFixture, TestBed } from '@angular/core/testing';

import { VersionCard } from './version-card';

describe('VersionCard', () => {
  let component: VersionCard;
  let fixture: ComponentFixture<VersionCard>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [VersionCard],
    }).compileComponents();

    fixture = TestBed.createComponent(VersionCard);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});

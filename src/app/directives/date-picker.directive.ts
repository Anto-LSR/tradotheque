import { Directive, ElementRef, EventEmitter, inject, Input, OnDestroy, OnInit, Output } from '@angular/core';
import flatpickr from 'flatpickr';
import { French } from 'flatpickr/dist/l10n/fr';
import { TranslateService } from '@ngx-translate/core';

@Directive({
  selector: '[appDatePicker]',
  standalone: true
})
export class DatePickerDirective implements OnInit, OnDestroy {
  private el = inject(ElementRef);
  private translate = inject(TranslateService);
  private instance: any;

  @Input() appDatePicker: any; // On peut passer des options supplémentaires si besoin
  @Output() onDateSelected = new EventEmitter<Date>();

  ngOnInit() {
    const lang = this.translate.currentLang || 'fr';

    this.instance = flatpickr(this.el.nativeElement, {
      dateFormat: 'd/m/Y',
      locale: lang === 'fr' ? French : 'default',
      maxDate: 'today',
      disableMobile: true, // On veut utiliser flatpickr même sur mobile pour la cohérence
      onChange: (selectedDates: Date[]) => {
        if (selectedDates.length > 0) {
          this.onDateSelected.emit(selectedDates[0]);
        }
      }
    });
  }

  ngOnDestroy() {
    if (this.instance) {
      this.instance.destroy();
    }
  }
}

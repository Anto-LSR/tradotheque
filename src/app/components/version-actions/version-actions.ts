import { Component, Input, inject, OnInit, Output, EventEmitter } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { TranslateModule, TranslateService } from '@ngx-translate/core';
import { Version } from '../../models/models';
import { AuthService } from '../../services/auth';
import { DbService } from '../../services/db';
import { Observable, map, firstValueFrom } from 'rxjs';

import { ReportModal } from '../report-modal/report-modal';

@Component({
  selector: 'app-version-actions',
  standalone: true,
  imports: [CommonModule, RouterLink, TranslateModule, ReportModal],
  templateUrl: './version-actions.html',
  styleUrl: './version-actions.css'
})
export class VersionActions implements OnInit {
  @Input({ required: true }) version!: Version;
  @Output() menuToggle = new EventEmitter<boolean>();

  public auth = inject(AuthService);
  private db = inject(DbService);
  private translate = inject(TranslateService);

  isAuthor$!: Observable<boolean>;
  showMenu = false;
  showDeleteConfirm = false;
  showReportModal = false;

  ngOnInit() {
    this.isAuthor$ = this.auth.user$.pipe(
      map(user => !!user && user.uid === this.version.createdBy)
    );
  }

  toggleMenu() {
    this.showMenu = !this.showMenu;
    this.menuToggle.emit(this.showMenu);
  }

  closeMenu() {
    this.showMenu = false;
    this.menuToggle.emit(false);
  }

  async confirmDelete() {
    this.showDeleteConfirm = true;
    this.showMenu = false;
    this.menuToggle.emit(false);
  }

  async deleteVersion() {
    await this.db.deleteVersion(this.version.id, this.version.tuneId, this.version.likesCount);
    this.showDeleteConfirm = false;
  }

  async openReportModal() {
    const user = await firstValueFrom(this.auth.user$);
    if (!user) {
      const loginReqMsg = await firstValueFrom(this.translate.get('REPORT.LOGIN_REQUIRED'));
      alert(loginReqMsg);
      return;
    }
    this.showReportModal = true;
    this.showMenu = false;
    this.menuToggle.emit(false);
  }

  async onReportSubmitted(reason: string) {
    const uid = await firstValueFrom(this.auth.user$.pipe(map(u => u?.uid)));
    if (uid) {
      await this.db.reportVersion({
        targetId: this.version.id,
        targetType: 'version',
        reportedBy: uid,
        reason: reason
      });
      const successMsg = await firstValueFrom(this.translate.get('REPORT.SUCCESS'));
      alert(successMsg);
    }
    this.showReportModal = false;
  }
}

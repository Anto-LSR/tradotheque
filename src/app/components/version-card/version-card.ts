import { Component, Input, inject, OnInit, ChangeDetectionStrategy } from '@angular/core';
import { Version, UserProfile } from '../../models/models';
import { RouterLink } from '@angular/router';
import { CommonModule } from '@angular/common';
import { AudioPlayer } from '../audio-player/audio-player';
import { YoutubeEmbed } from '../youtube-embed/youtube-embed';
import { LikeButton } from '../like-button/like-button';
import { CommentListComponent } from '../comments/comment-list';
import { AuthService } from '../../services/auth';
import { DbService } from '../../services/db';
import { Observable, map, of, switchMap, firstValueFrom } from 'rxjs';

import { TranslateModule, TranslateService } from '@ngx-translate/core';

@Component({
  selector: 'app-version-card',
  standalone: true,
  imports: [RouterLink, CommonModule, AudioPlayer, YoutubeEmbed, LikeButton, TranslateModule, CommentListComponent],
  templateUrl: './version-card.html',
  styleUrl: './version-card.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class VersionCard implements OnInit {
  @Input({ required: true }) version!: Version;
  @Input() showTuneName: boolean = true;

  public auth = inject(AuthService);
  private db = inject(DbService);
  public translate = inject(TranslateService);

  isAuthor$!: Observable<boolean>;
  authorProfile$!: Observable<UserProfile | undefined>;
  showComments = false;

  ngOnInit() {
    this.isAuthor$ = this.auth.user$.pipe(
      map(user => !!user && user.uid === this.version.createdBy)
    );

    this.authorProfile$ = this.db.getUserProfile(this.version.createdBy);
  }

  async deleteVersion() {
    const confirmMsg = await firstValueFrom(this.translate.get('VERSION_CARD.DELETE_CONFIRM'));
    if (confirm(confirmMsg)) {
      await this.db.deleteVersion(this.version.id, this.version.tuneId);
    }
  }

  async reportVersion() {
    const reasonMsg = await firstValueFrom(this.translate.get('REPORT.REASON_PROMPT'));
    const reason = prompt(reasonMsg);
    if (reason) {
      const uid = await firstValueFrom(this.auth.user$.pipe(map(u => u?.uid)));
      if (!uid) {
        const loginReqMsg = await firstValueFrom(this.translate.get('REPORT.LOGIN_REQUIRED'));
        alert(loginReqMsg);
        return;
      }
      this.db.reportVersion({
        targetId: this.version.id,
        targetType: 'version',
        reportedBy: uid,
        reason: reason
      });
      const successMsg = await firstValueFrom(this.translate.get('REPORT.SUCCESS'));
      alert(successMsg);
    }
  }
}

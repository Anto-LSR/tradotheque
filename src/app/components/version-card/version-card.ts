import { Component, Input, inject, OnInit } from '@angular/core';
import { Version, UserProfile } from '../../models/models';
import { RouterLink } from '@angular/router';
import { CommonModule } from '@angular/common';
import { AudioPlayer } from '../audio-player/audio-player';
import { YoutubeEmbed } from '../youtube-embed/youtube-embed';
import { LikeButton } from '../like-button/like-button';
import { AuthService } from '../../services/auth';
import { DbService } from '../../services/db';
import { Observable, map, of, switchMap } from 'rxjs';

@Component({
  selector: 'app-version-card',
  standalone: true,
  imports: [RouterLink, CommonModule, AudioPlayer, YoutubeEmbed, LikeButton],
  templateUrl: './version-card.html',
  styleUrl: './version-card.css',
})
export class VersionCard implements OnInit {
  @Input({ required: true }) version!: Version;
  @Input() showTuneName: boolean = true;

  private auth = inject(AuthService);
  private db = inject(DbService);

  isAuthor$!: Observable<boolean>;
  authorProfile$!: Observable<UserProfile | undefined>;

  ngOnInit() {
    this.isAuthor$ = this.auth.user$.pipe(
      map(user => !!user && user.uid === this.version.createdBy)
    );

    this.authorProfile$ = this.db.getUserProfile(this.version.createdBy);
  }

  async deleteVersion() {
    if (confirm('Êtes-vous sûr de vouloir supprimer cette version ?')) {
      await this.db.deleteVersion(this.version.id, this.version.tuneId);
    }
  }

  reportVersion() {
    const reason = prompt('Raison du signalement :');
    if (reason) {
      this.auth.user$.pipe(map(u => u?.uid)).subscribe(uid => {
        if (!uid) {
          alert('Vous devez être connecté pour signaler une version.');
          return;
        }
        this.db.reportVersion({
          targetId: this.version.id,
          targetType: 'version',
          reportedBy: uid,
          reason: reason
        });
        alert('Merci, votre signalement a été pris en compte.');
      });
    }
  }
}

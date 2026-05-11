import { Component, Input, ViewChild, ElementRef, OnDestroy, inject, OnChanges, SimpleChanges, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { StorageService } from '../../services/storage';
import { TranslateModule, TranslateService } from '@ngx-translate/core';
import { Auth } from '@angular/fire/auth';

@Component({
  selector: 'app-audio-player',
  standalone: true,
  imports: [CommonModule, TranslateModule],
  templateUrl: './audio-player.html',
  styleUrl: './audio-player.css',
})
export class AudioPlayer implements OnDestroy, OnChanges {
  @Input() src?: string;
  @Input() audioKey?: string;
  @ViewChild('audioElement') audioElement!: ElementRef<HTMLAudioElement>;

  private storage = inject(StorageService);
  private cdr = inject(ChangeDetectorRef);
  private auth = inject(Auth);
  private translate = inject(TranslateService);

  resolvedSrc?: string;
  isLoading = false;
  isPlaying = false;
  currentTime = 0;
  duration = 0;
  error?: string;

  ngOnChanges(changes: SimpleChanges) {
    if (changes['src'] || changes['audioKey']) {
      this.resolveAudioUrl();
    }
  }

  private async resolveAudioUrl() {
    this.isPlaying = false;
    this.currentTime = 0;
    this.duration = 0;
    this.resolvedSrc = undefined;
    this.error = undefined;

    if (this.src) {
      this.resolvedSrc = this.src;
    } else if (this.audioKey) {
      this.isLoading = true;
      try {
        this.resolvedSrc = await this.storage.getAudioUrl(this.audioKey);
      } catch (err) {
        console.error('Failed to get audio URL from R2', err);
        if (!this.auth.currentUser) {
          this.error = this.translate.instant('AUDIO_PLAYER.LOGIN_TO_PLAY');
        } else {
          this.error = this.translate.instant('AUDIO_PLAYER.LOAD_ERROR');
        }
      } finally {
        this.isLoading = false;
      }
    }
  }

  togglePlay() {
    if (!this.resolvedSrc) return;

    const audio = this.audioElement.nativeElement;
    if (audio.paused) {
      audio.play().catch(err => {
        console.error('Playback failed', err);
      });
    } else {
      audio.pause();
    }
  }

  onLoadedMetadata() {
    this.duration = this.audioElement.nativeElement.duration;
    this.cdr.detectChanges();
  }

  onTimeUpdate() {
    this.currentTime = this.audioElement.nativeElement.currentTime;
    this.cdr.detectChanges();
  }

  onDurationChange() {
    this.duration = this.audioElement.nativeElement.duration;
    this.cdr.detectChanges();
  }

  onEnded() {
    this.isPlaying = false;
    this.currentTime = 0;
    this.cdr.detectChanges();
  }

  onPlay() {
    this.isPlaying = true;
    this.cdr.detectChanges();
  }

  onPause() {
    this.isPlaying = false;
    this.cdr.detectChanges();
  }

  seek(event: any) {
    const audio = this.audioElement.nativeElement;
    const time = parseFloat(event.target.value);
    audio.currentTime = time;
    this.currentTime = time;
  }

  formatTime(time: number): string {
    if (!time || isNaN(time) || time === Infinity) return '0:00';
    const minutes = Math.floor(time / 60);
    const seconds = Math.floor(time % 60);
    return `${minutes}:${seconds.toString().padStart(2, '0')}`;
  }

  ngOnDestroy() {}
}

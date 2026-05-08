import { Component, Input, ViewChild, ElementRef, OnDestroy, inject, OnChanges, SimpleChanges } from '@angular/core';
import { CommonModule } from '@angular/common';
import { StorageService } from '../../services/storage';
import { TranslateModule } from '@ngx-translate/core';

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

  resolvedSrc?: string;
  isLoading = false;
  isPlaying = false;
  currentTime = 0;
  duration = 0;
  error?: string;

  private timer: any;

  ngOnChanges(changes: SimpleChanges) {
    if (changes['src'] || changes['audioKey']) {
      this.resolveAudioUrl();
    }
  }

  private async resolveAudioUrl() {
    this.isPlaying = false;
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
        this.error = "Impossible de charger l'audio.";
      } finally {
        this.isLoading = false;
      }
    }
  }

  togglePlay() {
    if (!this.resolvedSrc) return;

    const audio = this.audioElement.nativeElement;
    if (this.isPlaying) {
      audio.pause();
      this.stopTimer();
    } else {
      audio.play().catch(err => {
        console.error('Playback failed', err);
        this.isPlaying = false;
      });
      this.startTimer();
    }
    this.isPlaying = !this.isPlaying;
  }

  onLoadedMetadata() {
    this.duration = this.audioElement.nativeElement.duration;
  }

  onEnded() {
    this.isPlaying = false;
    this.currentTime = 0;
    this.stopTimer();
  }

  seek(event: any) {
    const audio = this.audioElement.nativeElement;
    const time = event.target.value;
    audio.currentTime = time;
    this.currentTime = time;
  }

  formatTime(time: number): string {
    const minutes = Math.floor(time / 60);
    const seconds = Math.floor(time % 60);
    return `${minutes}:${seconds.toString().padStart(2, '0')}`;
  }

  private startTimer() {
    this.timer = setInterval(() => {
      this.currentTime = this.audioElement.nativeElement.currentTime;
    }, 100);
  }

  private stopTimer() {
    if (this.timer) {
      clearInterval(this.timer);
    }
  }

  ngOnDestroy() {
    this.stopTimer();
  }
}

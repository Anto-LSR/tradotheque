import { Component, Input, ViewChild, ElementRef, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';

import { TranslateModule } from '@ngx-translate/core';

@Component({
  selector: 'app-audio-player',
  standalone: true,
  imports: [CommonModule, TranslateModule],
  templateUrl: './audio-player.html',
  styleUrl: './audio-player.css',
})
export class AudioPlayer implements OnDestroy {
  @Input({ required: true }) src!: string;
  @ViewChild('audioElement') audioElement!: ElementRef<HTMLAudioElement>;

  isPlaying = false;
  currentTime = 0;
  duration = 0;

  private timer: any;

  togglePlay() {
    const audio = this.audioElement.nativeElement;
    if (this.isPlaying) {
      audio.pause();
      this.stopTimer();
    } else {
      audio.play();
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

import { Component, Input, OnInit, inject } from '@angular/core';
import { DomSanitizer, SafeResourceUrl } from '@angular/platform-browser';
import { CommonModule } from '@angular/common';

@Component({
  selector: 'app-youtube-embed',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './youtube-embed.html',
  styleUrl: './youtube-embed.css',
})
export class YoutubeEmbed implements OnInit {
  @Input({ required: true }) url!: string;

  private sanitizer = inject(DomSanitizer);
  safeUrl!: SafeResourceUrl;

  ngOnInit() {
    this.safeUrl = this.sanitizer.bypassSecurityTrustResourceUrl(this.getEmbedUrl(this.url));
  }

  private getEmbedUrl(url: string): string {
    // Basic YouTube URL to embed converter
    let videoId = '';
    if (url.includes('v=')) {
      videoId = url.split('v=')[1].split('&')[0];
    } else if (url.includes('youtu.be/')) {
      videoId = url.split('youtu.be/')[1].split('?')[0];
    } else if (url.includes('embed/')) {
      videoId = url.split('embed/')[1].split('?')[0];
    }
    return `https://www.youtube.com/embed/${videoId}`;
  }
}

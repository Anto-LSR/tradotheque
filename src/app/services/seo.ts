import { Injectable, inject } from '@angular/core';
import { Title, Meta } from '@angular/platform-browser';
import { DOCUMENT } from '@angular/common';
import { TranslateService } from '@ngx-translate/core';

export interface SeoOptions {
  title?: string;
  titleKey?: string;
  titleParams?: any;
  description?: string;
  descriptionKey?: string;
  image?: string;
  url?: string;
  type?: string;
}

@Injectable({
  providedIn: 'root'
})
export class SeoService {
  private title = inject(Title);
  private meta = inject(Meta);
  private document = inject(DOCUMENT);
  private translate = inject(TranslateService);

  private lastOptions?: SeoOptions;

  private readonly siteName = "Sally's Garden";
  private readonly defaultDescription = "Base de données communautaire de morceaux de musique old time. Découvrez des versions de fiddle tunes, banjo et plus encore.";
  private readonly defaultImage = 'https://sallysgarden.net/assets/images/file.svg';
  private readonly baseUrl = 'https://sallysgarden.net';

  constructor() {
    // Update tags when language changes
    this.translate.onLangChange.subscribe(() => {
      if (this.lastOptions) {
        this.updateTags(this.lastOptions);
      }
    });
  }

  updateTags(options: SeoOptions) {
    this.lastOptions = options;

    let titleText = options.title;
    if (options.titleKey) {
      titleText = this.translate.instant(options.titleKey, options.titleParams);
    }

    let descriptionText = options.description;
    if (options.descriptionKey) {
      descriptionText = this.translate.instant(options.descriptionKey, options.titleParams);
    }

    const fullTitle = titleText ? `${titleText} | ${this.siteName}` : this.siteName;
    const description = descriptionText || this.defaultDescription;
    const image = options.image || this.defaultImage;
    const url = options.url ? `${this.baseUrl}${options.url}` : this.baseUrl;
    const type = options.type || 'website';

    // Title
    this.title.setTitle(fullTitle);

    // Standard Meta Tags
    this.meta.updateTag({ name: 'description', content: description });

    // Open Graph
    this.meta.updateTag({ property: 'og:title', content: fullTitle });
    this.meta.updateTag({ property: 'og:description', content: description });
    this.meta.updateTag({ property: 'og:image', content: image });
    this.meta.updateTag({ property: 'og:url', content: url });
    this.meta.updateTag({ property: 'og:type', content: type });

    // Twitter
    this.meta.updateTag({ name: 'twitter:card', content: 'summary_large_image' });
    this.meta.updateTag({ name: 'twitter:title', content: fullTitle });
    this.meta.updateTag({ name: 'twitter:description', content: description });
    this.meta.updateTag({ name: 'twitter:image', content: image });

    // Canonical
    this.updateCanonicalLink(url);
  }

  private updateCanonicalLink(url: string) {
    let link: HTMLLinkElement | null = this.document.querySelector('link[rel="canonical"]');
    if (link) {
      link.setAttribute('href', url);
    } else {
      link = this.document.createElement('link');
      link.setAttribute('rel', 'canonical');
      link.setAttribute('href', url);
      this.document.head.appendChild(link);
    }
  }

  setJsonLd(data: any) {
    this.removeJsonLd();
    const script = this.document.createElement('script');
    script.type = 'application/ld+json';
    script.id = 'json-ld';
    script.text = JSON.stringify(data);
    this.document.head.appendChild(script);
  }

  removeJsonLd() {
    const script = this.document.getElementById('json-ld');
    if (script) {
      script.remove();
    }
  }
}

import { Component, inject, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, ActivatedRoute } from '@angular/router';
import { DbService } from '../../services/db';
import { AuthService } from '../../services/auth';
import { StorageService } from '../../services/storage';
import { SeoService } from '../../services/seo';
import { Instrument, TUNINGS, MediaType, Version } from '../../models/models';
import { Observable, of, Subject, firstValueFrom } from 'rxjs';
import { debounceTime, distinctUntilChanged, switchMap, catchError, take } from 'rxjs/operators';

import { TranslateModule } from '@ngx-translate/core';

@Component({
  selector: 'app-submit-version',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, TranslateModule],
  templateUrl: './submit-version.html',
  styleUrl: './submit-version.css',
})
export class SubmitVersionComponent implements OnInit {
  private fb = inject(FormBuilder);
  private db = inject(DbService);
  private auth = inject(AuthService);
  private storage = inject(StorageService);
  private router = inject(Router);
  private route = inject(ActivatedRoute);
  private seo = inject(SeoService);

  submitForm: FormGroup;
  currentStep = 1;
  totalSteps = 4;

  isEditMode = false;
  isTunePreselected = false;
  versionId: string | null = null;
  existingVersion: Version | null = null;

  instruments = Object.values(Instrument);
  availableTunings: string[] = [];
  tunesSuggestions$: Observable<any[]>;
  authorsSuggestions$: Observable<string[]>;
  private searchTerms = new Subject<string>();
  private authorSearchTerms = new Subject<string>();

  isUploading = false;
  uploadProgress = 0;
  selectedFile: File | null = null;

  error: string | null = null;
  success = false;

  constructor() {
    this.submitForm = this.fb.group({
      tuneName: ['', [Validators.required, Validators.maxLength(100)]],
      instrument: ['', [Validators.required]],
      tuning: ['', [Validators.required]],
      key: ['', [Validators.required]],
      authorName: ['', [Validators.maxLength(100)]],
      description: ['', [Validators.maxLength(1000)]],
      mediaType: ['youtube' as MediaType, [Validators.required]],
      youtubeUrl: ['', [Validators.pattern(/^(https?:\/\/)?(www\.|m\.)?(youtube\.com|youtu\.be)\/.+$/)]],
    });

    this.tunesSuggestions$ = this.searchTerms.pipe(
      debounceTime(300),
      distinctUntilChanged(),
      switchMap((term: string) => term ? this.db.searchTunes(term) : of([])),
      catchError(err => {
        console.error(err);
        return of([]);
      })
    );

    this.authorsSuggestions$ = this.authorSearchTerms.pipe(
      debounceTime(300),
      distinctUntilChanged(),
      switchMap((term: string) => term ? this.db.searchAuthors(term) : of([])),
      catchError(err => {
        console.error(err);
        return of([]);
      })
    );
  }

  ngOnInit() {
    // Surveiller le changement d'instrument pour mettre à jour les accordages
    this.submitForm.get('instrument')?.valueChanges.subscribe(instrument => {
      this.availableTunings = TUNINGS[instrument] || [];
      // On ne réinitialise le tuning que si l'instrument change via l'UI (pas lors du patchValue en édition)
      if (this.submitForm.get('tuning')?.pristine === false) {
        this.submitForm.get('tuning')?.setValue('');
      }
    });

    // Vérifier si on est en mode édition
    this.versionId = this.route.snapshot.paramMap.get('versionId');
    if (this.versionId) {
      this.isEditMode = true;
      this.loadVersion(this.versionId);
    } else {
      // Sinon on vérifie si on a un tuneName en paramètre (venant d'une page Tune)
      const tuneName = this.route.snapshot.queryParamMap.get('tuneName');
      if (tuneName) {
        this.submitForm.patchValue({ tuneName });
        this.isTunePreselected = true;
      }
    }

    this.seo.updateTags({
      titleKey: this.isEditMode ? 'PAGES.EDIT' : 'PAGES.SUBMIT',
      url: this.isEditMode ? `/edit/${this.versionId}` : '/submit'
    });
  }

  async loadVersion(id: string) {
    try {
      const version = await firstValueFrom(this.db.getVersionById(id).pipe(take(1)));
      if (version) {
        // Vérifier que l'utilisateur est bien l'auteur
        const user = await firstValueFrom(this.auth.user$.pipe(take(1)));
        if (!user || user.uid !== version.createdBy) {
          this.error = "Vous n'avez pas l'autorisation d'éditer cette version.";
          this.router.navigate(['/']);
          return;
        }

        this.existingVersion = version;
        this.submitForm.patchValue({
          tuneName: version.tuneName,
          authorName: version.authorName || '',
          instrument: version.instrument,
          tuning: version.tuning,
          key: version.key,
          description: version.description,
          mediaType: version.mediaType,
          youtubeUrl: version.youtubeUrl
        });

        // Si c'est un média audio, on ne peut pas changer le fichier pour l'instant (v1)
        // ou on laisse vide s'il ne veut pas changer.
        // Mais dans ce formulaire actuel, si on est en audio, selectedFile est requis.
        // On va ajuster canGoNext pour permettre de passer sans selectedFile en mode édition.
      }
    } catch (err) {
      console.error(err);
      this.error = "Impossible de charger la version.";
    }
  }

  onSearchTune(term: string) {
    this.searchTerms.next(term);
  }

  selectTune(tune: any) {
    this.submitForm.patchValue({ tuneName: tune.name });
    this.searchTerms.next('');
  }

  onSearchAuthor(term: string) {
    this.authorSearchTerms.next(term);
  }

  selectAuthor(name: string) {
    this.submitForm.patchValue({ authorName: name });
    this.authorSearchTerms.next('');
  }

  onFileSelected(event: any) {
    const file = event.target.files[0];
    if (file) {
      if (file.size > 25 * 1024 * 1024) {
        this.error = "Ce fichier est trop lourd (max 25 Mo)";
        return;
      }
      if (!file.type.startsWith('audio/')) {
        this.error = "Seuls les fichiers audio sont acceptés";
        return;
      }
      this.selectedFile = file;
      this.error = null;
    }
  }

  nextStep() {
    if (this.currentStep < this.totalSteps) {
      this.currentStep++;
    }
  }

  prevStep() {
    if (this.currentStep > 1) {
      this.currentStep--;
    }
  }

  async submit() {
    if (this.submitForm.invalid || this.isUploading) {
      return;
    }

    // En création, le fichier audio est requis si mediaType est audio
    if (!this.isEditMode && this.submitForm.value.mediaType === 'audio' && !this.selectedFile) {
      return;
    }

    this.isUploading = true;
    this.error = null;

    try {
      const profile = await firstValueFrom(this.auth.profile$.pipe(take(1)));
      if (!profile) throw new Error("Utilisateur non connecté");

      let tuneId = this.existingVersion?.tuneId || '';
      const tuneName = this.submitForm.value.tuneName;

      // 1. Gérer le tune (seulement en création ou si le nom a changé - mais le tuneId est lié à la version)
      if (!this.isEditMode) {
        const existingTune = await this.db.getTuneByName(tuneName);
        if (existingTune) {
          tuneId = existingTune.id;
        } else {
          tuneId = await this.db.createTune({
            name: tuneName,
            aliases: [],
            createdBy: profile.uid
          });
        }
      }

      // 2. Gérer le média
      let audioUrl = this.existingVersion?.audioUrl || '';
      let audioKey = this.existingVersion?.audioKey || '';

      if (this.submitForm.value.mediaType === 'audio' && this.selectedFile) {
        audioKey = await this.storage.uploadTune(this.selectedFile);
        audioUrl = ''; // On ne stocke plus d'URL fixe pour R2
      }

      // 3. Créer ou Mettre à jour la version
      if (this.isEditMode && this.versionId) {
        await this.db.updateVersion(this.versionId, {
          authorName: this.submitForm.value.authorName || '',
          instrument: this.submitForm.value.instrument,
          key: this.submitForm.value.key,
          tuning: this.submitForm.value.tuning,
          description: this.submitForm.value.description,
          mediaType: this.submitForm.value.mediaType,
          audioUrl,
          audioKey,
          youtubeUrl: this.submitForm.value.youtubeUrl,
        });
      } else {
        await this.db.createVersion({
          tuneId,
          tuneName,
          authorName: this.submitForm.value.authorName || '',
          instrument: this.submitForm.value.instrument,
          key: this.submitForm.value.key,
          tuning: this.submitForm.value.tuning,
          description: this.submitForm.value.description,
          mediaType: this.submitForm.value.mediaType,
          audioUrl,
          audioKey,
          youtubeUrl: this.submitForm.value.youtubeUrl,
          createdBy: profile.uid,
          authorDisplayName: this.auth.getUserDisplayName(profile)
        });
      }

      this.success = true;
      this.isUploading = false;

      // Redirection après un court délai
      setTimeout(() => {
        this.router.navigate(['/tune', tuneId]);
      }, 2000);

    } catch (err: any) {
      console.error(err);
      this.error = "Une erreur est survenue lors de la publication. Veuillez réessayer.";
      this.isUploading = false;
    }
  }

  get canGoNext(): boolean {
    if (this.currentStep === 1) return !!this.submitForm.get('tuneName')?.value;
    if (this.currentStep === 2) return !!this.submitForm.get('instrument')?.value && !!this.submitForm.get('tuning')?.value && !!this.submitForm.get('key')?.value;
    if (this.currentStep === 3) {
      if (this.submitForm.get('mediaType')?.value === 'audio') {
        return this.isEditMode ? true : !!this.selectedFile;
      }
      if (this.submitForm.get('mediaType')?.value === 'youtube') return !!this.submitForm.get('youtubeUrl')?.value;
    }
    return true;
  }
}

# Specs — Old Time Tunes DB
> Guidelines pour Junie (JetBrains AI) — Angular + Firebase + Cloudflare R2

---

## 1. Vision du projet

Un site communautaire servant de base de données de morceaux de musique *old time* (fiddle tunes, musique des Appalaches). Les utilisateurs peuvent consulter des morceaux, découvrir plusieurs versions par instrument, et contribuer leurs propres enregistrements. Le classement des versions est déterminé par les likes de la communauté.

---

## 2. Exigences UX & Responsive — Priorité absolue

Le site doit être **extrêmement simple et agréable à utiliser**, y compris pour des musiciens peu à l'aise avec la technologie. Chaque décision de design doit favoriser la clarté et la rapidité d'action.

### 2.1 Principes UX généraux

- **Zéro friction** : un utilisateur qui arrive sur le site doit pouvoir écouter une version en moins de 3 clics, sans compte, sans tutoriel.
- **Feedback immédiat** : toute action (like, upload, soumission) doit produire un retour visuel instantané (spinner, animation, toast de confirmation). Ne jamais laisser l'utilisateur dans le doute.
- **États vides soignés** : si une recherche ne retourne rien, si un profil n'a pas encore de contributions — afficher un message clair et bienveillant, pas une page blanche.
- **Erreurs explicites** : les messages d'erreur doivent être en français courant, jamais des codes techniques. Ex : *"Ce fichier est trop lourd (max 25 Mo)"* plutôt que *"Error 413"*.
- **Pas de surcharge cognitive** : limiter le nombre d'actions visibles à l'écran. Les actions secondaires (signaler, éditer, supprimer) sont discrètes et ne polluent pas la lecture.
- **Formulaire de soumission guidé** : progression step-by-step ou mise en avant visuelle de l'étape en cours. L'utilisateur ne doit jamais se sentir perdu dans le formulaire.
- **Confirmation avant destruction** : toute suppression demande une confirmation explicite (modal ou dialog).
- **Authentification non intrusive** : ne pas bloquer la navigation pour les visiteurs. Les incitations à se connecter apparaissent uniquement au moment où l'action le requiert (like, soumission), avec un message contextuel clair.

### 2.2 Responsive — Mobile & Tablette

Le site doit fonctionner parfaitement sur mobile (priorité), tablette et desktop. Approche **mobile-first** dans le CSS Angular.

#### Breakpoints à respecter
| Nom | Largeur |
|---|---|
| Mobile | < 600px |
| Tablette | 600px – 1024px |
| Desktop | > 1024px |

#### Règles par contexte

**Navigation**
- Sur mobile : menu hamburger ou barre de navigation fixe en bas (style app native)
- Le bouton "Ajouter une version" doit être accessible en un tap depuis n'importe quelle page (ex: bouton flottant FAB sur mobile)

**Page d'accueil**
- Barre de recherche pleine largeur, bien visible, avec placeholder explicite
- Grilles : 1 colonne sur mobile, 2 sur tablette, 3 sur desktop

**Fiche morceau**
- Les filtres (instrument, accordage) sont en chips scrollables horizontalement sur mobile, pas en dropdowns qui prennent de la place
- Les `VersionCard` s'empilent en colonne sur mobile
- Le lecteur audio et l'embed YouTube sont full-width sur mobile

**Formulaire de soumission**
- Chaque étape occupe toute la hauteur de l'écran sur mobile (pas de scroll infini)
- La zone d'upload audio doit être tapable facilement (grande zone de touch, pas un petit bouton)
- Les dropdowns instrument/accordage utilisent le sélecteur natif du téléphone (`<select>` natif ou bottom sheet)

**Lecteur audio**
- Contrôles suffisamment grands pour être utilisables au doigt (min 44x44px par cible tactile)
- Pas d'hover-only : tous les états interactifs ont un équivalent touch

**Général**
- Taille de texte minimum : 16px sur mobile (évite le zoom automatique iOS)
- Pas de contenu qui dépasse horizontalement (`overflow-x: hidden` sur le body)
- Les modales/dialogs prennent toute la largeur sur mobile avec padding confortable

---

## 3. Stack technique

| Couche | Techno |
|---|---|
| Frontend | Angular (dernière version stable) |
| Auth | Firebase Authentication (email/password + Google OAuth) |
| Base de données | Cloud Firestore |
| Stockage fichiers audio | Cloudflare R2 |
| Hosting | Serveur Nginx (géré séparément, hors scope du projet Angular) |
| Langue de l'interface | Français et Anglais |

Pas de backend custom. Tout passe par les SDK Firebase et les APIs Cloudflare côté client, avec des Security Rules Firestore et des politiques d'accès R2 pour sécuriser les accès.

> **Déploiement** : le projet Angular est buildé en mode production (`ng build --configuration production`). Les fichiers générés dans `dist/` sont servis par Nginx. La configuration Nginx doit rediriger toutes les routes vers `index.html` pour le routing Angular (`try_files $uri $uri/ /index.html`). Le déploiement Nginx est géré indépendamment du projet.

---

## 4. Modèle de données Firestore

### Collection `tunes`
```
tunes/{tuneId}
  - name: string                  // nom canonique
  - nameLower: string             // nom en minuscules pour la recherche
  - aliases: string[]             // noms alternatifs ("aussi connu sous")
  - authors: string[]             // auteurs dénormalisés (optionnel)
  - instruments: string[]         // instruments présents (optionnel)
  - tunings: string[]             // accordages présents (optionnel)
  - createdAt: timestamp
  - createdBy: userId
  - versionsCount: number         // dénormalisé pour affichage rapide
  - totalLikes: number            // somme des likes de toutes ses versions
  - wiki: {                       // wiki communautaire
      origin: string,
      history: string,
      characteristics: string,
      variants: string,
      sources: string
    }
  - wikiLastEditedBy: userId
  - wikiLastEditedAt: timestamp
  - wikiLastEditorName: string
```

### Collection `wikiHistory` (sous-collection de `tunes`)
```
tunes/{tuneId}/wikiHistory/{historyId}
  - snapshot: { origin, history, characteristics, variants, sources }
  - editedBy: userId
  - editorName: string
  - editedAt: timestamp
```

### Collection `versions`
```
versions/{versionId}
  - tuneId: string                // référence vers tunes/{tuneId}
  - tuneName: string              // dénormalisé pour les requêtes
  - instrument: enum              // voir liste instruments
  - key: string                   // tonalité (ex: G, D, Am...)
  - tuning: string                // accordage (ex: Standard, DADGAD, Cross-G...)
  - description: string           // optionnel, texte libre
  - mediaType: 'audio' | 'youtube'
  - audioUrl: string              // Cloudflare R2 URL (si mediaType = 'audio')
  - audioKey: string              // Clé R2 (si mediaType = 'audio')
  - youtubeUrl: string            // URL YouTube à embedder (si mediaType = 'youtube')
  - likesCount: number
  - commentsCount: number         // nombre de commentaires (optionnel)
  - createdAt: timestamp
  - createdBy: userId
  - authorDisplayName: string     // dénormalisé
  - authorName: string            // nom de l'auteur si différent de l'user (optionnel)
```

### Collection `likes`
```
likes/{userId}_{versionId}
  - userId: string
  - versionId: string
  - createdAt: timestamp
```
> Pattern de clé composée pour garantir l'unicité (1 like par user par version) et permettre les requêtes rapides.

### Collection `comments`
```
comments/{commentId}
  - versionId: string             // référence vers versions/{versionId}
  - parentId: string              // optionnel, pour les réponses (référence vers un autre commentaire)
  - content: string
  - createdAt: timestamp
  - createdBy: userId
  - authorDisplayName: string
  - isDeleted: boolean            // si le commentaire est marqué comme supprimé (optionnel)
```


### Collection `reports` (signalements)
```
reports/{reportId}
  - targetId: string              // versionId signalée
  - targetType: 'version'
  - reportedBy: userId
  - reason: string
  - createdAt: timestamp
  - resolved: boolean
  - resolvedAt: timestamp         // date de résolution (optionnel)
```

### Collection `users`
```
users/{userId}
  - displayName: string
  - pseudonym: string             // optionnel
  - photoURL: string
  - bio: string                   // optionnel
  - createdAt: timestamp
  - shareToken: string            // token pour partage du répertoire (optionnel)
  - repertoirePublic: boolean     // visibilité du répertoire (optionnel)
  - contributionsCount: number    // nombre total de versions publiées (optionnel)
  - totalLikesReceived: number    // somme des likes de toutes ses versions (optionnel)
  - role: 'admin' | 'user'        // rôle utilisateur (admin pour accès panel)
```

### Collection `repertoire`
> Le répertoire est stocké de manière atomique pour l'utilisateur dans le document `users/{userId}/repertoire/data`.
```
repertoire/data (document unique par utilisateur)
  - entries: RepertoireEntry[]
    - tuneId: string
    - tuneName: string
    - addedAt: timestamp
    - status: 'to_learn' | 'learned'
    - instruments: string[]
    - instrumentDetails: [
        {
          instrument: string,
          tuning: string,
          key: string
        }
      ]
    - lastPracticedAt: timestamp
```

### Collection `jamSessions`
```
jamSessions/{sessionId}
  - createdBy: userId
  - createdAt: timestamp
  - expiresAt: timestamp          // createdAt + 24h par défaut
  - savedByCreator: boolean
  - isClosed: boolean             // session fermée (liste fixe)
  - sessionName: string           // optionnel
  - participantIds: string[]      // liste des IDs participants (dénormalisé)
  - participants: [
      {
        userId: string | null,    // null si invité sans compte
        displayName: string,
        joinedAt: timestamp,
        instrument: string        // optionnel
      }
    ]
  - fixedTunes: [                 // pour les sessions fermées ou morceaux acceptés
      {
        id: string,
        name: string
      }
    ]
  - moderators: string[]          // tableau de userId
  - invitedMembers: string[]      // userIds invités (peuvent suggérer)
  - suggestions: [                // liste des suggestions
      {
        tuneId: string,
        tuneName: string,
        suggestedBy: string,
        suggestedByName: string,
        suggestedAt: timestamp,
        status: 'pending' | 'accepted' | 'rejected'
      }
    ]
  - bannedUsers: string[]         // tableau de userId (connectés uniquement)
```

---

## 5. Instruments & accordages

Liste des instruments disponibles (enum fixe dans le code) :

- **Fiddle** — accordages : Standard (GDAE), Cross-G (GDAD), Open-A (AEAE), Dead man's tuning (DDAD), Calico (AEAC#), autre
- **Banjo** — accordages : Open-G (gDGBD), Double-C (gCGBD), Open-D (f#DF#AD), autre
- **Guitare** — accordages : Standard (EADGBe), DADGAD, Drop-D, Open-G, Open-D, autre
- **Dobro / Résonateur** — accordages : Open-G, Open-D, autre
- **Mandoline** — accordages : Standard (GDAE), autre
- **Autre** — accordage : champ texte libre

> Les accordages disponibles sont filtrés dynamiquement selon l'instrument sélectionné.

---

## 6. Pages & routes Angular

| Route | Composant | Description |
|---|---|---|
| `/` | `HomeComponent` | Page d'accueil |
| `/search` | `SearchComponent` | Résultats de recherche |
| `/how-it-works` | `HowItWorksComponent` | Page expliquant le fonctionnement du site |
| `/tune/:id` | `TuneDetailComponent` | Fiche morceau + liste des versions |
| `/submit` | `SubmitVersionComponent` | Formulaire d'ajout de version (auth requis) |
| `/edit/:versionId` | `SubmitVersionComponent` | Formulaire d'édition d'une version (auth requis) |
| `/repertoire/:userId` | `RepertoireComponent` | Page de répertoire d'un utilisateur |
| `/repertoire/share/:token` | `RepertoireSharedComponent` | Vue publique d'un répertoire partagé |
| `/profile/:userId` | `ProfileComponent` | Profil public d'un utilisateur |
| `/settings` | `SettingsComponent` | Paramètres du compte (auth requis) |
| `/auth` | `AuthComponent` | Connexion / inscription |
| `/jam` | `JamHomeComponent` | Créer une session ou rejoindre via code (auth requis pour création) |
| `/jam/:sessionId` | `JamSessionComponent` | Vue d'une session en cours |
| `/jam-help` | `JamHelpComponent` | Page d'aide expliquant le fonctionnement des jams |
| `/onboarding-help` | `OnboardingHelpComponent` | Page d'aide sur le fonctionnement général du site |
| `/admin` | `AdminComponent` | Panel d'administration (accès admin uniquement) |
| `/admin/reports` | `AdminReportsComponent` | Gestion des signalements |
| `/admin/tunes` | `AdminTunesComponent` | Gestion des morceaux et versions |

---

## 7. Fonctionnalités détaillées

### 7.1 Page d'accueil (`/`)
- Barre de recherche centrale (recherche sur `name` et `aliases`)
- Section "Morceaux populaires" : top 6 tunes triés par `totalLikes`
- Section "Ajouts récents" : 6 dernières versions ajoutées (triées par `createdAt` desc)
- **Optimisation lectures** : pour réduire la consommation de lectures Firestore, les résultats des sections "Morceaux populaires" et "Ajouts récents" sont mis en cache localement (localStorage) et rafraîchis toutes les heures.

### 7.2 Recherche
- Recherche en temps réel sur le champ `name` et le tableau `aliases`
- Implémentation : requête Firestore avec `>=` / `<=` sur le nom en minuscules (champ `nameLower` indexé), ou intégration Algolia si la recherche native Firestore est trop limitée
- Suggestion en autocomplete lors de la saisie (dans le formulaire de soumission aussi)
- Filtres disponibles sur la page résultats : **instrument**, **accordage**

### 7.3 Fiche morceau (`/tune/:id`)
- Nom canonique + noms alternatifs affichés
- Liste des versions triées par **likes décroissants** (tri par défaut)
- Filtres locaux : par instrument, par accordage (chips scrollables sur mobile)
- Pour chaque version :
  - Instrument + accordage + tonalité
  - Lecteur audio inline (si `mediaType = 'audio'`)
  - Embed YouTube (si `mediaType = 'youtube'`)
  - Description (si renseignée)
  - Auteur + date
  - Bouton ❤️ Like (auth requis) — toggle, 1 like max par user par version
  - Bouton signalement (auth requis)
  - Boutons éditer / supprimer (visible uniquement pour l'auteur de la version)

### 7.4 Soumission d'une version (`/submit`)
- **Auth obligatoire** — redirection vers `/auth` si non connecté
- Formulaire guidé step-by-step avec progression visuelle claire
- Champ "Nom du morceau" avec **autocomplete** :
  - Recherche dans les tunes existantes pendant la saisie
  - Si le morceau existe → on lui rattache la version
  - Si le morceau n'existe pas → création automatique du document `tune` au submit
- Sélecteur instrument (dropdown / sélecteur natif sur mobile)
- Sélecteur accordage (filtré dynamiquement selon l'instrument)
- Champ tonalité (ex: G, D, Am — liste ou texte libre)
- Champ description (textarea, optionnel)
- Choix du média :
  - **Option A — Fichier audio** : upload drag & drop (desktop) ou grande zone tapable (mobile)
    - Formats acceptés : MP3, WAV, OGG, M4A, FLAC (formats lisibles par les navigateurs)
    - Taille max : **25 Mo**
    - Barre de progression pendant l'upload
    - Stockage : Cloudflare R2 sous `audio/{userId}/{timestamp}_{filename}`
  - **Option B — Lien YouTube** : champ URL, validation du format, prévisualisation de l'embed avant soumission
- Bouton "Publier" — désactivé tant que les champs requis ne sont pas remplis
- Toast de confirmation après publication réussie

### 7.5 Profil utilisateur (`/profile/:userId`)
- Photo + nom d'affichage + bio
- Liste de toutes ses versions soumises (avec lien vers la fiche du morceau)
- Nombre total de likes reçus sur l'ensemble de ses contributions
- **Bouton de déconnexion (visible uniquement sur mobile pour son propre profil)**

### 7.6 Paramètres (`/settings`)
- Modifier nom d'affichage, photo, bio
- Pas de suppression de compte dans la v1

### 7.7 Système de likes
- Un utilisateur connecté peut liker/unliker une version
- Le compteur `likesCount` sur le document `version` est mis à jour via une **transaction Firestore** côté client pour garantir la cohérence
- L'état liké/non-liké est vérifié en lisant `likes/{userId}_{versionId}`

### 7.8 Signalement
- Bouton discret sur chaque version (icône drapeau)
- Modal de confirmation avec champ raison (texte libre)
- Création d'un document dans `reports/`
- Pas d'interface d'admin dans la v1 — les signalements sont consultables directement dans la console Firebase

### 7.9 Commentaires
- Un utilisateur peut commenter une version
- Possibilité de répondre à un commentaire existant
- Les commentaires sont triés par date (du plus ancien au plus récent pour la lecture chronologique)
- Un utilisateur peut supprimer son propre commentaire

### 7.10 Répertoire
- Un utilisateur connecté peut ajouter un morceau à son répertoire via le bouton "Je connais ce morceau" (learned) ou "À apprendre" (to_learn).
- Page dédiée `/repertoire/:userId` permettant de visualiser son répertoire, de filtrer par instrument et par statut.
- Système de partage : génération d'un `shareToken` pour permettre à d'autres utilisateurs de consulter le répertoire via une URL unique.
- Suivi de la pratique : champ `lastPracticedAt` mis à jour lors de l'action de marquage comme pratiqué.
- Affichage du répertoire sur le profil utilisateur.
- Comparaison automatique des répertoires lors de la visite du profil d'un autre musicien ("Morceaux en commun").

### 7.11 Jam Collaborative
- Création d'une session de jam éphémère (24h).
- Deux modes : session ouverte (n'importe qui peut suggérer) ou session fermée (liste de morceaux fixe définie par le créateur).
- Système de rôles :
  - **Créateur/Modérateur** : peut ajouter/supprimer des morceaux, bannir des participants, accepter/rejeter des suggestions.
  - **Membre invité** : peut suggérer des morceaux si la session le permet (identifié par le lien d'invitation `?member=1`).
  - **Participant** : peut voir la liste et le calcul des morceaux connus.
- Partage via lien direct ou QR code.
- Calcul en temps réel des morceaux connus par le plus grand nombre de participants connectés.
- Système de suggestions : les membres invités peuvent proposer des morceaux qui doivent être validés par un modérateur pour entrer dans la liste fixe.
- Support des invités sans compte (peuvent rejoindre et voir la liste, mais ne contribuent pas au calcul car pas de répertoire).
- Actualisation manuelle de la liste des morceaux pour optimiser les performances.

### 7.12 Internationalisation (i18n)
- Support complet du Français et de l'Anglais via `ngx-translate`.
- Détection automatique de la langue du navigateur et possibilité de changer manuellement dans les paramètres.
- Toutes les chaînes de caractères de l'interface doivent être traduites dans les fichiers `assets/i18n/*.json`.

---

## 8. Authentification

- Providers : **Google OAuth** et **Email/Password**.
- Firebase Authentication.
- Guard Angular `authGuard` sur les routes `/submit`, `/edit/:versionId`, `/jam`, `/settings`.
- Après connexion, redirection vers la page précédente via le paramètre `redirectUrl`.
- Profil utilisateur créé dans `users/{uid}` au premier login.
- Gestion du pseudonyme : l'utilisateur peut choisir un pseudonyme qui sera affiché à la place de son nom réel s'il est renseigné.

---

## 9. Sécurité et Règles d'accès

### Firestore Security Rules
```firestore
rules_version = '2';

service cloud.firestore {
  match /databases/{database}/documents {
    
    // Fonctions utilitaires
    function isSignedIn() {
      return request.auth != null;
    }

    function isAdmin() {
      return isSignedIn() &&
        get(/databases/$(database)/documents/users/$(request.auth.uid)).data.get('role', 'user') == 'admin';
    }

    // --- Collection TUNES ---
    match /tunes/{tuneId} {
      allow read: if true;
      allow create: if isSignedIn();
      allow update: if isSignedIn() && (
        request.resource.data.diff(resource.data).affectedKeys().hasAny(['totalLikes', 'versionsCount', 'instruments', 'tunings', 'authors', 'wiki', 'wikiLastEditedBy', 'wikiLastEditedAt', 'wikiLastEditorName']) ||
        resource.data.createdBy == request.auth.uid ||
        isAdmin()
      );
      allow delete: if isAdmin();

      match /wikiHistory/{historyId} {
        allow read: if true;
        allow create: if isSignedIn();
        allow update, delete: if isAdmin();
      }
    }

    // --- Collection VERSIONS ---
    match /versions/{versionId} {
      allow read: if true;
      allow create: if isSignedIn() && request.resource.data.createdBy == request.auth.uid;
      allow update: if isSignedIn() && (
        resource.data.createdBy == request.auth.uid || 
        request.resource.data.diff(resource.data).affectedKeys().hasOnly(['likesCount', 'commentsCount']) ||
        isAdmin()
      );
      allow delete: if isSignedIn() && (resource.data.createdBy == request.auth.uid || isAdmin());
    }

    // --- Collection LIKES ---
    match /likes/{likeId} {
      allow read: if isSignedIn();
      allow create: if isSignedIn() && 
                   request.resource.data.userId == request.auth.uid &&
                   likeId == request.auth.uid + "_" + request.resource.data.versionId;
      allow delete: if isSignedIn() && (resource.data.userId == request.auth.uid || isAdmin());
    }

    // --- Collection COMMENTS ---
    match /comments/{commentId} {
      allow read: if true;
      allow create: if isSignedIn() && request.resource.data.createdBy == request.auth.uid;
      allow update: if isSignedIn() && resource.data.createdBy == request.auth.uid;
      allow delete: if isSignedIn() && resource.data.createdBy == request.auth.uid;
    }

    // --- Collection USERS ---
    match /users/{userId} {
      allow read: if true;
      
      // Création du profil par l'utilisateur lui-même
      allow create: if isSignedIn() && request.auth.uid == userId;
      
      // Mise à jour du profil
      allow update: if isSignedIn() && (
        // L'utilisateur peut tout modifier sur son propre profil
        request.auth.uid == userId || 
        // N'importe quel utilisateur connecté peut modifier UNIQUEMENT le compteur de likes reçus
        // (Indispensable pour que le bouton "Like" fonctionne sur les morceaux des autres)
        request.resource.data.diff(resource.data).affectedKeys().hasOnly(['totalLikesReceived'])
      );

      // Règle pour le répertoire (stocké dans users/{userId}/repertoire/data)
      // Lecture publique autorisée pour permettre le calcul des morceaux communs en Jam et l'affichage des profils.
      match /repertoire/data {
        allow read: if true;
        allow write: if isSignedIn() && request.auth.uid == userId;
      }
    }

    // --- Collection REPORTS ---
    match /reports/{reportId} {
      allow create: if isSignedIn();
      allow read: if isAdmin();
      allow update: if isAdmin();
      allow delete: if false;
    }

    // --- Collection JAM SESSIONS ---
    match /jamSessions/{sessionId} {
      allow read: if true;
      allow create: if isSignedIn();
      allow update: if (
        // Rejoindre la session (participants, participantIds et invitedMembers atomiquement)
        request.resource.data.diff(resource.data).affectedKeys()
          .hasAny(['participants', 'participantIds', 'invitedMembers']) ||
        // Créateur et modérateurs : tout modifier sauf bannedUsers (réservé au créateur)
        (isSignedIn() && (
          resource.data.createdBy == request.auth.uid ||
          (resource.data.moderators != null && request.auth.uid in resource.data.moderators)
        )) ||
        // Membres invités : uniquement le champ suggestions
        (isSignedIn() &&
          resource.data.invitedMembers != null &&
          request.auth.uid in resource.data.invitedMembers &&
          request.resource.data.diff(resource.data).affectedKeys().hasOnly(['suggestions'])
        )
      );
      allow delete: if isSignedIn() && resource.data.createdBy == request.auth.uid;
    }
  }
}
```

### Cloudflare R2 (Storage)
```
// Lecture publique via un domaine personnalisé ou un worker
// Écriture : authentifié via des Presigned URLs générées côté client (ou petit worker de transition)
// Fichier < 25 Mo, type MIME audio/* uniquement
// Suppression : uniquement l'uploader
```

---

## 10. Composants Angular à créer

| Composant | Usage |
|---|---|
| `TuneCardComponent` | Carte morceau (home + search) |
| `VersionCardComponent` | Carte version (tune detail) |
| `AudioPlayerComponent` | Lecteur audio natif stylisé, contrôles touch-friendly (min 44px) |
| `YoutubeEmbedComponent` | Wrapper embed YouTube (API YouTube iframe) |
| `LikeButtonComponent` | Bouton like avec état + compteur |
| `SearchBarComponent` | Barre de recherche avec autocomplete |
| `InstrumentTuningSelectComponent` | Sélecteurs instrument + accordage couplés |
| `InstrumentSelectModalComponent` | Modale de sélection d'instrument (mobile-friendly) |
| `ReportModalComponent` | Modale de signalement (plein écran sur mobile) |
| `FileUploadComponent` | Zone drag & drop (desktop) / grande zone tapable (mobile) |
| `ToastComponent` | Notifications de feedback (succès, erreur, info) |
| `EmptyStateComponent` | États vides soignés avec message contextuel |
| `CommentListComponent` | Liste des commentaires d'une version |
| `CommentItemComponent` | Un commentaire individuel avec ses actions |
| `CommentFormComponent` | Formulaire pour ajouter ou répondre à un commentaire |
| `KnowTuneButtonComponent` | Bouton toggle "Je connais ce morceau" (Répertoire) |
| `RepertoireListComponent` | Liste du répertoire sur un profil ou page dédiée |
| `CommonTunesComponent` | Morceaux en commun entre deux utilisateurs |
| `VersionActionsComponent` | Menu d'actions pour une version (éditer, supprimer, signaler) |
| `AddVersionBannerComponent` | Bannière d'incitation à ajouter une version |
| `WelcomeModalComponent` | Onboarding multi-étapes pour les nouveaux utilisateurs |
| `JamHomeComponent` | Créer une session / rejoindre via code |
| `JamSessionComponent` | Vue principale de la session de jam |
| `JamParticipantListComponent` | Liste des participants à une jam |
| `JamTuneListComponent` | Liste des morceaux avec indicateur de % de connaissance |
| `JamShareModalComponent` | Partage de session (QR Code + Lien) |
| `JamClosedOptionsModalComponent` | Options pour les sessions de jam fermées |
| `JoinSessionModalComponent` | Formulaire pour rejoindre en tant qu'invité |
| `JamHelpComponent` | Page d'aide détaillée sur le fonctionnement des jams |
| `AdminComponent` | Layout du panel d'administration |
| `AdminReportsComponent` | Gestion des signalements admin |
| `AdminTunesComponent` | Gestion des morceaux et versions admin |
| `TuneWikiComponent` | Wiki communautaire sur les morceaux (lecture/édition/historique) |

---

## 11. Ce qui est hors scope (v1)

- Notifications
- Application mobile native
- Suppression de compte

---

## 12. Bonnes pratiques de développement

- **Vérification systématique** : après chaque modification de code, il est impératif de vérifier les erreurs de build (ex: `npx tsc --noEmit` pour Angular/TypeScript) afin de garantir la stabilité du projet.
- **Internationalisation** : toujours vérifier la cohérence anglais/français lors de la création ou de la modification de composants, de textes ou de fonctionnalités.
- **Cache local** : les résultats des sections "Morceaux populaires" et "Ajouts récents" sont mis en cache localement (localStorage) et rafraîchis toutes les heures pour optimiser les lectures Firestore.
- **Export PDF** : l'export des listes (ex: setlist de jam) doit être réalisé côté client via la bibliothèque `jspdf`.
- **Mise à jour des Guidelines** : il est **obligatoire** de maintenir ce fichier de guidelines à jour après chaque modification importante (nouveaux modèles, nouvelles routes, nouvelles règles de sécurité).

---
## Changelog guidelines
- **[Section 4]** : Mise à jour des modèles `tunes`, `versions`, `users`, `repertoire` et `jamSessions` (ajout des champs `nameLower`, `authors`, `contributionsCount`, `shareToken`, `participantIds`, `suggestions`, etc.).
- **[Section 6]** : Ajout des routes `/how-it-works`, `/edit/:versionId`, `/repertoire/:userId` et `/repertoire/share/:token`.
- **[Section 7]** : Documentation détaillée des fonctionnalités du Répertoire (statuts, partage, suivi de pratique) et de la Jam Collaborative (rôles, suggestions, modes ouvert/fermé). Ajout de la section i18n.
- **[Section 8]** : Mise à jour des providers d'auth (Email/Password activé) et précision sur le `authGuard` et `redirectUrl`.
- **[Section 10]** : Ajout des nouveaux composants (`VersionActions`, `AddVersionBanner`, `JamClosedOptionsModal`, etc.).
- **[Section 11]** : Retrait de l'origine géographique du hors-scope (partiellement implémenté ou considéré).
- **[Section 4, 6, 9, 10]** : Implémentation du panel d'administration (rôle admin, gestion des signalements, fusion/renommage de morceaux, réaffectation de versions).
- **[Section 12]** : Précision sur les conventions de cache local.
- **[Section 7.1, 12]** : Mise à jour de la durée du cache de la page d'accueil (passage de 24h à 1h).
- **[Section 4, 9, 10]** : Implémentation du Wiki communautaire structuré sur les fiches morceaux (modèle `TuneWiki`, sous-collection `wikiHistory`, règles Firestore et composant `TuneWikiComponent`).
- **[Section 7.12]** : Amélioration de l'historique wiki pour sauvegarder la version actuelle lors d'une restauration, permettant un retour en arrière complet.

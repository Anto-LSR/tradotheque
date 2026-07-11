export interface Tune {
  id: string;
  name: string;
  nameLower: string; // Pour les requêtes Firestore
  aliases: string[];
  createdAt: any; // Firebase Timestamp
  createdBy: string;
  versionsCount: number;
  totalLikes: number;
  instruments?: string[];
  tunings?: string[];
  authors?: string[];
  tunearchUrl?: string;
}

export type MediaType = 'audio' | 'youtube';

export interface Version {
  id: string;
  tuneId: string;
  tuneName: string;
  instrument: string;
  key: string;
  tuning: string;
  description?: string;
  mediaType: MediaType;
  audioUrl?: string;
  audioKey?: string; // Clé R2
  youtubeUrl?: string;
  likesCount: number;
  commentsCount?: number;
  createdAt: any; // Firebase Timestamp
  createdBy: string;
  authorDisplayName: string;
  authorName?: string;
}

export interface UserProfile {
  uid: string;
  displayName: string;
  pseudonym?: string;
  photoURL?: string;
  bio?: string;
  createdAt: any;
  shareToken?: string;
  repertoirePublic?: boolean;
  contributionsCount?: number;   // nb total de versions publiées
  totalLikesReceived?: number;   // somme des likes de toutes ses versions
  role?: 'admin' | 'user'; // ← NOUVEAU — absent = user par défaut
}

export interface Like {
  id: string; // userId_versionId
  userId: string;
  versionId: string;
  createdAt: any;
}

export interface Report {
  id: string;
  targetId: string;
  targetType: 'version';
  reportedBy: string;
  reason: string;
  createdAt: any;
  resolved: boolean;
  resolvedAt?: any;
}

export interface Comment {
  id: string;
  versionId: string;
  parentId?: string; // Pour les réponses
  content: string;
  createdAt: any;
  createdBy: string;
  authorDisplayName: string;
  isDeleted?: boolean;
}

export type RepertoireStatus = 'to_learn' | 'learned';

export interface RepertoireInstrumentInfo {
  instrument: string;
  tuning?: string;
  key?: string;
}

export interface RepertoireEntry {
  id: string; // Alias pour tuneId ou identifiant unique
  tuneId: string;
  tuneName: string;
  addedAt: any;
  status: RepertoireStatus;
  instruments?: string[];
  instrumentDetails?: RepertoireInstrumentInfo[];
  lastPracticedAt?: any;
}

export interface RepertoireData {
  entries: RepertoireEntry[];
}

export interface JamParticipant {
  userId: string | null;
  displayName: string;
  joinedAt: any;
  instrument?: string;
}

export interface JamSuggestion {
  tuneId: string;
  tuneName: string;
  suggestedBy: string;        // userId
  suggestedByName: string;    // displayName dénormalisé
  suggestedAt: any;           // Timestamp
  status: 'pending' | 'accepted' | 'rejected';
}

// Infos dénormalisées de la version de référence (évite des requêtes supplémentaires)
export interface JamReferenceVersionInfo {
  id: string;
  instrument: string;
  authorDisplayName: string;
  mediaType: 'audio' | 'youtube';
}

// Morceau fixe dans une jam fermée avec détails optionnels
export interface JamFixedTune {
  id: string;
  name: string;
  key?: string;                         // Tonalité choisie par le modérateur
  note?: string;                        // Note d'information (ex: "commence par partie B")
  referenceVersionId?: string;          // ID de la version de référence
  referenceVersionInfo?: JamReferenceVersionInfo;  // Infos dénormalisées
}

export interface JamSession {
  id?: string;
  createdBy: string;
  createdAt: any;
  expiresAt: any;
  savedByCreator: boolean;
  sessionName?: string;
  participants: JamParticipant[];
  isClosed: boolean;
  fixedTunes?: JamFixedTune[];
  moderators?: string[];
  invitedMembers?: string[]; // userIds explicitement invités par l'admin
  suggestions?: JamSuggestion[];
  bannedUsers?: string[];
  participantIds?: string[];
}

export enum Instrument {
  Fiddle = 'Fiddle',
  Banjo = 'Banjo',
  Guitar = 'Guitare',
  Dobro = 'Dobro / Résonateur',
  Mandolin = 'Mandoline',
  Mountain_Dulcimer = "Dulcimer des montagnes",
  Other = 'Autre'
}

export const TUNINGS: Record<string, string[]> = {
  [Instrument.Fiddle]: [
    'Standard (GDAE)',
    'Cross-G (GDAD)',
    'Open-A (AEAE)',
    'Dead man\'s tuning (DDAD)',
    'Calico (AEAC#)',
    'Sawmill (GDAD)',
    'High Bass (ADAE)',
    'autre',
  ],
  [Instrument.Banjo]: [
    'Open-G (gDGBD)',
    'Double-C (gCGCD)',
    'Double-D (aDADE)',
    'Open-D (f#DF#AD)',
    'Open-A (aEAC#E)',
    'G Modal (gDGCD)',
    'Sawmill/Mountain Minor (gDGCD)',
    'autre',
  ],
  [Instrument.Guitar]: [
    'Standard (EADGBe)',
    'DADGAD',
    'Drop-D (DADGBe)',
    'Open-G (DGDGBd)',
    'Open-D (DADf#ad)',
    'Open-E (EBE G#Be)',
    'Open-A (EAEAc#e)',
    'Double Drop-D (DADGBd)',
    'Half Step Down (Eb Ab Db Gb Bb eb)',
    'autre',
  ],
  [Instrument.Dobro]: [
    'Open-G (GBDGBd)',
    'Open-D (DADf#ad)',
    'Open-A (EAEAc#e)',
    'Open-E (EBE G#Be)',
    'autre',
  ],
  [Instrument.Mandolin]: [
    'Standard (GDAE)',
    'Open-G (GDGBd)',
    'Cross-G (GDGD)',
    'Open-D (DADf#)',
    'autre',
  ],
  [Instrument.Mountain_Dulcimer]: [
    'DAA',
    'DAD',
    'DGD'
  ],
  [Instrument.Other]: []
};

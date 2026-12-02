import type { LocaleCode } from '../i18n/locales';

export type TrustLevel = 'self_declared' | 'evidence_backed' | 'verified';

export type SyncStatus = 'pending' | 'syncing' | 'synced' | 'failed';

export type BatchStatus = 'in_progress' | 'packed';

export type StageName =
  | 'source'
  | 'drying'
  | 'roasting'
  | 'kneading_boiling'
  | 'packing'
  | 'collection'
  | 'cracking'
  | 'grinding'
  | 'kneading';

export type MediaType = 'photo' | 'video' | 'audio';

export type ContainerType = 'bucket' | 'sack' | 'tub';

export type Grade = 'A' | 'B' | 'C' | 'unsure';

export type SkipReason =
  'not_available' | 'not_applicable' | 'unsafe' | 'other';

export type StageData = Record<string, string | number | null>;

export interface CooperativeProfile {
  id: string;
  name: string;
  region: string;
  prefix: string;
  createdAt: string;
  language?: LocaleCode;
}

export interface LanguagePreference {
  id: 'language-preference';
  language: LocaleCode;
}

export interface CodeCounter {
  cooperativeId: string;
  nextNumber: number;
}

export interface Cooperative {
  id: string;
  name: string;
  region: string;
  memberCount: number;
  createdAt: string;
}

export interface Batch {
  id: string;
  code: string;
  cooperativeId: string;
  status: BatchStatus;
  netWeightKg: number;
  containerCount: number;
  containerType?: ContainerType;
  grade: Grade;
  region: string;
  memberCount: number;
  trustLevel: TrustLevel;
  createdAt: string;
  syncStatus: SyncStatus;
  syncStartedAt?: string;
  syncedAt?: string;
}

export interface StageRecord {
  id: string;
  batchId: string;
  stage: StageName;
  mediaType: MediaType | 'none';
  localMediaId: string | null;
  sha256: string | null;
  capturedAt: string;
  lat: number | null;
  lng: number | null;
  note: string;
  data: StageData;
  skipped: boolean;
  skipReason?: SkipReason;
}

export interface Document {
  id: string;
  batchId: string;
  documentType: string;
  issuer: string;
  issuedAt: string | null;
  expiresAt: string | null;
  localMediaId: string | null;
}

export interface Enquiry {
  id: string;
  batchId: string;
  buyerName: string;
  buyerContact: string;
  message: string;
  createdAt: string;
  reply: 'yes' | 'no' | 'call_me' | null;
}

export interface MediaBlob {
  id: string;
  batchId: string;
  stageRecordId: string;
  blob: Blob;
  mediaType: MediaType;
  sha256: string;
  createdAt: string;
}

export interface SyncQueueItem {
  id: string;
  entityType: 'batch' | 'stage_record' | 'document';
  entityId: string;
  createdAt: string;
  status: SyncStatus;
}

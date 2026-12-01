export type TrustLevel = 'self_declared' | 'evidence_backed' | 'verified';

export type SyncStatus = 'pending' | 'syncing' | 'synced' | 'failed';

export type BatchStatus = 'in_progress' | 'packed';

export type StageName =
  'collection' | 'cracking' | 'roasting' | 'grinding' | 'kneading' | 'packing';

export type MediaType = 'photo' | 'audio';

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
  grade: string;
  region: string;
  memberCount: number;
  trustLevel: TrustLevel;
  createdAt: string;
  syncStatus: SyncStatus;
}

export interface StageRecord {
  id: string;
  batchId: string;
  stage: StageName;
  mediaType: MediaType;
  localMediaId: string;
  sha256: string;
  capturedAt: string;
  lat: number | null;
  lng: number | null;
  note: string;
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
  blob: Blob;
  mediaType: MediaType;
  createdAt: string;
}

export interface SyncQueueItem {
  id: string;
  entityType: 'batch' | 'stage_record' | 'document';
  entityId: string;
  createdAt: string;
  status: SyncStatus;
}

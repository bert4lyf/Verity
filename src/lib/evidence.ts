import { db } from './db';
import type { MediaType, StageData, StageName, StageRecord } from '../types';

const MAX_IMAGE_SIDE = 1280;
const JPEG_QUALITY = 0.7;
const MAX_VIDEO_BYTES = 15 * 1024 * 1024;
const MAX_VIDEO_SECONDS = 20;

export interface PreparedEvidence {
  blob: Blob;
  mediaType: MediaType;
  previewUrl: string;
}

export interface SaveEvidenceInput {
  batchId: string;
  stage: StageName;
  evidence: PreparedEvidence[];
  data: StageData;
  note?: string;
  onLocationUnavailable?: () => void;
}

export function normalizeUserText(value: string): string {
  return value.normalize('NFC');
}

function createId(): string {
  return crypto.randomUUID();
}

export async function hashBlob(blob: Blob): Promise<string> {
  const digest = await crypto.subtle.digest(
    'SHA-256',
    await blob.arrayBuffer(),
  );
  return [...new Uint8Array(digest)]
    .map((byte) => byte.toString(16).padStart(2, '0'))
    .join('');
}

function loadImage(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const image = new Image();
    image.onload = () => {
      URL.revokeObjectURL(url);
      resolve(image);
    };
    image.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('image_processing'));
    };
    image.src = url;
  });
}

function canvasToJpeg(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob) {
          resolve(blob);
        } else {
          reject(new Error('image_processing'));
        }
      },
      'image/jpeg',
      JPEG_QUALITY,
    );
  });
}

async function compressImage(file: File): Promise<Blob> {
  const image = await loadImage(file);
  const scale = Math.min(
    1,
    MAX_IMAGE_SIDE / Math.max(image.width, image.height),
  );
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(image.width * scale));
  canvas.height = Math.max(1, Math.round(image.height * scale));
  const context = canvas.getContext('2d');

  if (!context) {
    throw new Error('image_processing');
  }

  context.drawImage(image, 0, 0, canvas.width, canvas.height);
  return canvasToJpeg(canvas);
}

function getVideoDuration(file: File): Promise<number> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const video = document.createElement('video');
    video.preload = 'metadata';
    video.onloadedmetadata = () => {
      URL.revokeObjectURL(url);
      resolve(video.duration);
    };
    video.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('video_processing'));
    };
    video.src = url;
  });
}

export async function prepareEvidence(
  file: File,
  mediaType: 'photo' | 'video',
): Promise<PreparedEvidence> {
  let blob: Blob;

  if (mediaType === 'photo') {
    if (!file.type.startsWith('image/')) {
      throw new Error('invalid_media');
    }
    blob = await compressImage(file);
    mediaType = 'photo';
  } else {
    if (!file.type.startsWith('video/')) {
      throw new Error('invalid_media');
    }
    if (file.size > MAX_VIDEO_BYTES) {
      throw new Error('video_too_large');
    }
    const duration = await getVideoDuration(file);
    if (!Number.isFinite(duration)) {
      throw new Error('video_processing');
    }
    if (duration > MAX_VIDEO_SECONDS) {
      throw new Error('video_too_long');
    }
    blob = file;
  }

  return {
    blob,
    mediaType,
    previewUrl: URL.createObjectURL(blob),
  };
}

async function readLocation(): Promise<{
  lat: number | null;
  lng: number | null;
  unavailable: boolean;
}> {
  if (typeof navigator === 'undefined' || !navigator.geolocation) {
    return { lat: null, lng: null, unavailable: true };
  }

  return new Promise((resolve) => {
    navigator.geolocation.getCurrentPosition(
      ({ coords }) =>
        resolve({
          lat: coords.latitude,
          lng: coords.longitude,
          unavailable: false,
        }),
      () => resolve({ lat: null, lng: null, unavailable: true }),
      { timeout: 10_000, maximumAge: 60_000 },
    );
  });
}

export async function saveStageEvidence({
  batchId,
  stage,
  evidence,
  data,
  note = '',
  onLocationUnavailable,
}: SaveEvidenceInput): Promise<StageRecord[]> {
  const normalizedData = Object.fromEntries(
    Object.entries(data).map(([key, value]) => [
      key,
      typeof value === 'string' ? normalizeUserText(value) : value,
    ]),
  );
  const locationPromise = readLocation();
  const capturedAt = new Date().toISOString();
  const prepared = await Promise.all(
    evidence.map(async (item) => {
      const localMediaId = createId();
      const sha256 = await hashBlob(item.blob);
      const record: StageRecord = {
        id: createId(),
        batchId,
        stage,
        mediaType: item.mediaType,
        localMediaId,
        sha256,
        capturedAt,
        lat: null,
        lng: null,
        note,
        data: normalizedData,
        skipped: false,
      };
      return {
        record,
        media: {
          id: localMediaId,
          batchId,
          stageRecordId: record.id,
          blob: item.blob,
          mediaType: item.mediaType,
          sha256,
          createdAt: capturedAt,
        },
      };
    }),
  );
  const records =
    prepared.length > 0
      ? prepared.map(({ record }) => record)
      : [
          {
            id: createId(),
            batchId,
            stage,
            mediaType: 'none' as const,
            localMediaId: null,
            sha256: null,
            capturedAt,
            lat: null,
            lng: null,
            note,
            data: normalizedData,
            skipped: false,
          },
        ];

  await db.transaction('rw', db.stageRecords, db.mediaBlobs, async () => {
    await db.stageRecords.bulkPut(records);
    if (prepared.length) {
      await db.mediaBlobs.bulkPut(prepared.map(({ media }) => media));
    }
  });

  void locationPromise
    .then(async (location) => {
      if (location.unavailable) {
        onLocationUnavailable?.();
        return;
      }
      await db.transaction('rw', db.stageRecords, async () => {
        const existing = await db.stageRecords.bulkGet(
          records.map((record) => record.id),
        );
        await db.stageRecords.bulkPut(
          existing.flatMap((record) =>
            record ? [{ ...record, lat: location.lat, lng: location.lng }] : [],
          ),
        );
      });
    })
    .catch(() => onLocationUnavailable?.());
  return records;
}

export async function saveSkippedStage(
  batchId: string,
  stage: StageName,
  reason: StageRecord['skipReason'],
): Promise<StageRecord> {
  if (!reason) {
    throw new Error('A reason is required to skip a stage.');
  }

  const record: StageRecord = {
    id: createId(),
    batchId,
    stage,
    mediaType: 'none',
    localMediaId: null,
    sha256: null,
    capturedAt: new Date().toISOString(),
    lat: null,
    lng: null,
    note: '',
    data: {},
    skipped: true,
    skipReason: reason,
  };
  await db.stageRecords.put(record);
  return record;
}

export async function verifyEvidence(localMediaId: string): Promise<boolean> {
  const media = await db.mediaBlobs.get(localMediaId);
  if (!media) {
    return false;
  }

  const record = await db.stageRecords.get(media.stageRecordId);
  if (!record?.sha256 || record.localMediaId !== localMediaId) {
    return false;
  }

  const actualHash = await hashBlob(media.blob);
  return actualHash === record.sha256 && actualHash === media.sha256;
}

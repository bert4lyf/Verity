import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from './Button';
import { prepareEvidence, type PreparedEvidence } from '../lib/evidence';

interface EvidencePickerProps {
  evidence: PreparedEvidence[];
  onEvidenceChange: (evidence: PreparedEvidence[]) => void;
  allowVideo?: boolean;
}

export function EvidencePicker({
  evidence,
  onEvidenceChange,
  allowVideo = false,
}: EvidencePickerProps) {
  const { t } = useTranslation();
  const [pending, setPending] = useState<PreparedEvidence | null>(null);
  const [error, setError] = useState('');
  const [processing, setProcessing] = useState(false);
  const previewUrls = useRef(new Set<string>());
  const photoInput = useRef<HTMLInputElement>(null);
  const videoInput = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const handleCancel = () => setError(t('errors:capture.cancelled'));
    const photo = photoInput.current;
    const video = videoInput.current;
    photo?.addEventListener('cancel', handleCancel);
    video?.addEventListener('cancel', handleCancel);
    return () => {
      photo?.removeEventListener('cancel', handleCancel);
      video?.removeEventListener('cancel', handleCancel);
    };
  }, [allowVideo, t]);

  function clearPending() {
    if (pending) {
      URL.revokeObjectURL(pending.previewUrl);
      previewUrls.current.delete(pending.previewUrl);
      setPending(null);
    }
  }

  useEffect(() => {
    evidence.forEach((item) => previewUrls.current.add(item.previewUrl));
  }, [evidence]);

  useEffect(
    () => () => {
      previewUrls.current.forEach((url) => URL.revokeObjectURL(url));
      previewUrls.current.clear();
    },
    [],
  );

  async function onFile(file: File | undefined, type: 'photo' | 'video') {
    setError('');
    if (!file) {
      setError(t('errors:capture.cancelled'));
      return;
    }

    setProcessing(true);
    try {
      const prepared = await prepareEvidence(file, type);
      clearPending();
      previewUrls.current.add(prepared.previewUrl);
      setPending(prepared);
    } catch (reason) {
      const key =
        reason instanceof Error
          ? `errors:capture.${reason.message}`
          : 'errors:capture.failed';
      setError(t(key, { defaultValue: t('errors:capture.failed') }));
    } finally {
      setProcessing(false);
    }
  }

  function acceptPending() {
    if (pending) {
      onEvidenceChange([...evidence, pending]);
      setPending(null);
    }
  }

  function removeEvidence(index: number) {
    const [removed] = evidence.slice(index, index + 1);
    if (removed) {
      URL.revokeObjectURL(removed.previewUrl);
      previewUrls.current.delete(removed.previewUrl);
    }
    onEvidenceChange(evidence.filter((_, itemIndex) => itemIndex !== index));
  }

  return (
    <div className="space-y-4">
      {evidence.map((item, index) => (
        <div
          className="space-y-3 rounded-xl border border-earth-200 bg-earth-50 p-3"
          key={item.previewUrl}
        >
          {item.mediaType === 'photo' ? (
            <img
              alt={t('errors:capture.photoPreview')}
              className="max-h-64 w-full rounded-lg object-contain"
              src={item.previewUrl}
            />
          ) : (
            <video
              aria-label={t('errors:capture.videoPreview')}
              className="max-h-64 w-full rounded-lg"
              controls
              src={item.previewUrl}
            />
          )}
          <Button
            className="w-full"
            onClick={() => removeEvidence(index)}
            variant="secondary"
          >
            {t('errors:capture.retake')}
          </Button>
        </div>
      ))}

      {pending && (
        <div className="space-y-3 rounded-xl border border-earth-200 bg-earth-50 p-3">
          {pending.mediaType === 'photo' ? (
            <img
              alt={t('errors:capture.photoPreview')}
              className="max-h-64 w-full rounded-lg object-contain"
              src={pending.previewUrl}
            />
          ) : (
            <video
              aria-label={t('errors:capture.videoPreview')}
              className="max-h-64 w-full rounded-lg"
              controls
              src={pending.previewUrl}
            />
          )}
          <div className="grid gap-3 sm:grid-cols-2">
            <Button
              className="w-full"
              onClick={clearPending}
              variant="secondary"
            >
              {t('errors:capture.retake')}
            </Button>
            <Button
              className="w-full"
              onClick={acceptPending}
              variant="secondary"
            >
              {pending.mediaType === 'photo'
                ? t('errors:capture.usePhoto')
                : t('errors:capture.useVideo')}
            </Button>
          </div>
        </div>
      )}

      {!pending && (
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="flex min-h-touch cursor-pointer items-center justify-center rounded-xl border-2 border-earth-700 bg-white px-5 py-3 text-center text-lg font-semibold text-earth-900">
            <span>{t('errors:capture.takePhoto')}</span>
            <input
              accept="image/*"
              capture="environment"
              className="sr-only"
              onChange={(event) => {
                const file = event.currentTarget.files?.[0];
                event.currentTarget.value = '';
                void onFile(file, 'photo');
              }}
              ref={photoInput}
              type="file"
            />
          </label>
          {allowVideo && (
            <label className="flex min-h-touch cursor-pointer items-center justify-center rounded-xl border-2 border-earth-700 bg-white px-5 py-3 text-center text-lg font-semibold text-earth-900">
              <span>{t('errors:capture.addVideo')}</span>
              <input
                accept="video/*"
                capture="environment"
                className="sr-only"
                onChange={(event) => {
                  const file = event.currentTarget.files?.[0];
                  event.currentTarget.value = '';
                  void onFile(file, 'video');
                }}
                ref={videoInput}
                type="file"
              />
            </label>
          )}
        </div>
      )}

      {processing && (
        <p aria-live="polite" className="text-earth-700">
          {t('errors:capture.processing')}
        </p>
      )}
      {error && (
        <p aria-live="polite" className="rounded-lg bg-red-50 p-3 text-red-900">
          {error}
        </p>
      )}
    </div>
  );
}

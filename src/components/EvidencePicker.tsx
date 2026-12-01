import { AlertTriangle } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from './Button';
import { FileCapture, Notice } from './DesignSystem';
import { prepareEvidence, type PreparedEvidence } from '../lib/evidence';

interface EvidencePickerProps {
  evidence: PreparedEvidence[];
  onEvidenceChange: (evidence: PreparedEvidence[]) => void;
  allowVideo?: boolean;
  fieldError?: string | undefined;
}

export function EvidencePicker({
  evidence,
  onEvidenceChange,
  allowVideo = false,
  fieldError,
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
          className="space-y-3 border border-border p-3"
          key={item.previewUrl}
        >
          {item.mediaType === 'photo' ? (
            <img
              alt={t('errors:capture.photoPreview')}
              className="max-h-64 w-full object-contain"
              src={item.previewUrl}
            />
          ) : (
            <video
              aria-label={t('errors:capture.videoPreview')}
              className="max-h-64 w-full"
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
        <div className="space-y-3 border border-border p-3">
          {pending.mediaType === 'photo' ? (
            <img
              alt={t('errors:capture.photoPreview')}
              className="max-h-64 w-full object-contain"
              src={pending.previewUrl}
            />
          ) : (
            <video
              aria-label={t('errors:capture.videoPreview')}
              className="max-h-64 w-full"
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
          <FileCapture
            accept="image/*"
            inputRef={photoInput}
            label={t('errors:capture.takePhoto')}
            onChange={(file) => void onFile(file, 'photo')}
          />
          {allowVideo && (
            <FileCapture
              accept="video/*"
              inputRef={videoInput}
              label={t('errors:capture.addVideo')}
              onChange={(file) => void onFile(file, 'video')}
            />
          )}
        </div>
      )}

      {fieldError && (
        <p className="flex items-start gap-2 font-semibold text-error">
          <AlertTriangle aria-hidden="true" size={24} strokeWidth={1.75} />
          {fieldError}
        </p>
      )}
      {processing && (
        <p aria-live="polite" className="text-muted">
          {t('errors:capture.processing')}
        </p>
      )}
      {error && (
        <Notice kind="error" role="alert">
          {error}
        </Notice>
      )}
    </div>
  );
}

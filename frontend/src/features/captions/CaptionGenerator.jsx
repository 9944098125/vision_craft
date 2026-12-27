import { useEffect, useRef, useState } from 'react';
import { useSelector } from 'react-redux';
import { Sparkles } from 'lucide-react';
import { Button, Modal, Spinner } from '@/components/ui';
import { generateSocialCaptionsRequest } from '@/services/aiService';
import { DEFAULT_CAPTION_OPTIONS, getCaptionPlatformConfig } from './captionConstants';
import { CaptionLengthSelector } from './CaptionLengthSelector';
import { CaptionOptions } from './CaptionOptions';
import { CaptionPlatformSelector } from './CaptionPlatformSelector';
import { CaptionResults } from './CaptionResults';
import { CaptionToneSelector } from './CaptionToneSelector';

export function CaptionGenerator({ open, boardId, boardTitle, onClose, onNotify }) {
  const aiEnabled = useSelector((state) => state.ai?.enabled ?? true);
  const abortRef = useRef(null);

  const [platform, setPlatform] = useState('instagram');
  const [tone, setTone] = useState('Inspirational');
  const [length, setLength] = useState('medium');
  const [context, setContext] = useState('');
  const [options, setOptions] = useState({ ...DEFAULT_CAPTION_OPTIONS });
  const [captions, setCaptions] = useState([]);
  const [loading, setLoading] = useState(false);
  const [regeneratingIndex, setRegeneratingIndex] = useState(null);
  const [error, setError] = useState('');
  const [errorCode, setErrorCode] = useState(null);

  useEffect(() => {
    if (!open) {
      abortRef.current?.abort();
      abortRef.current = null;
    }
    return () => {
      abortRef.current?.abort();
      abortRef.current = null;
    };
  }, [open]);

  const platformConfig = getCaptionPlatformConfig(platform);

  const buildPayload = ({
    count = 3,
    regenerate = false,
    avoidTexts = [],
    overrideLength,
  } = {}) => ({
    boardId,
    platform,
    tone,
    length: overrideLength || length,
    ...(context.trim() ? { context: context.trim() } : {}),
    options: {
      ...options,
      includeHashtags: platformConfig.maxHashtags > 0 ? options.includeHashtags : false,
    },
    count,
    regenerate,
    ...(avoidTexts.length > 0 ? { avoidTexts: avoidTexts.slice(0, 3) } : {}),
  });

  const handleGenerate = async ({ regenerate = false } = {}) => {
    if (!boardId || loading || !aiEnabled) return;
    setLoading(true);
    setError('');
    setErrorCode(null);
    const controller = new AbortController();
    abortRef.current = controller;

    try {
      const avoidTexts = regenerate ? captions.map((c) => c.text.slice(0, 480)) : [];
      const res = await generateSocialCaptionsRequest(
        buildPayload({ count: 3, regenerate, avoidTexts }),
        controller.signal
      );
      setCaptions(res?.data?.result?.captions || []);
    } catch (err) {
      if (err?.name !== 'AbortError' && err?.name !== 'CanceledError') {
        setErrorCode(err?.code || null);
        setError(
          err?.message || 'Could not generate captions right now. Please try again in a moment.'
        );
      }
    } finally {
      setLoading(false);
      abortRef.current = null;
    }
  };

  const handleRegenerateOne = async (targetIndex, { shorter = false } = {}) => {
    if (!boardId || loading || regeneratingIndex !== null || !aiEnabled) return;
    setRegeneratingIndex(targetIndex);
    setError('');
    setErrorCode(null);
    const controller = new AbortController();
    abortRef.current = controller;

    try {
      const avoidTexts = captions.map((c) => c.text.slice(0, 480));
      const res = await generateSocialCaptionsRequest(
        buildPayload({
          count: 1,
          regenerate: true,
          avoidTexts,
          overrideLength: shorter ? 'short' : undefined,
        }),
        controller.signal
      );
      const replacement = res?.data?.result?.captions?.[0];
      if (replacement) {
        setCaptions((prev) => prev.map((item, idx) => (idx === targetIndex ? replacement : item)));
      }
    } catch (err) {
      if (err?.name !== 'AbortError' && err?.name !== 'CanceledError') {
        onNotify?.(err?.message || 'Could not regenerate that caption.', true);
      }
    } finally {
      setRegeneratingIndex(null);
      abortRef.current = null;
    }
  };

  const handleUpdateCaption = (index, nextCaption) => {
    setCaptions((prev) => prev.map((item, idx) => (idx === index ? nextCaption : item)));
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      size="xl"
      title="Generate Caption"
      description={`Create personalized social media captions for "${boardTitle || 'your board'}". Your original board is never modified.`}
    >
      <div className="grid gap-5 lg:grid-cols-12">
        {/* Left: Controls */}
        <div className="space-y-4 lg:col-span-5">
          <CaptionPlatformSelector
            value={platform}
            onChange={(nextPlatform) => {
              setPlatform(nextPlatform);
              setError('');
              setErrorCode(null);
            }}
          />

          <p className="text-[11px] text-[var(--color-subtle)]">{platformConfig.note}</p>

          <CaptionToneSelector value={tone} onChange={setTone} />
          <CaptionLengthSelector value={length} onChange={setLength} />

          <div className="space-y-1">
            <label
              htmlFor="caption-extra-context"
              className="flex items-center justify-between text-xs font-bold tracking-wide text-[var(--color-ink)] uppercase"
            >
              <span>Additional context (optional)</span>
              <span className="font-normal text-[var(--color-subtle)] tabular-nums">
                {context.length}/600
              </span>
            </label>
            <textarea
              id="caption-extra-context"
              rows={2}
              maxLength={600}
              value={context}
              onChange={(e) => setContext(e.target.value)}
              placeholder="e.g., Sharing my Q1 focus without sounding boastful..."
              className="vc-focus-ring w-full resize-none rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] p-2.5 text-xs leading-relaxed text-[var(--color-ink)] placeholder:text-[var(--color-subtle)]"
            />
          </div>

          <CaptionOptions options={options} platformConfig={platformConfig} onChange={setOptions} />

          {loading ? (
            <Button
              type="button"
              variant="danger"
              size="sm"
              className="w-full"
              onClick={() => abortRef.current?.abort()}
            >
              <Spinner size="xs" label="Generating" />
              <span>Cancel generation</span>
            </Button>
          ) : (
            <Button
              type="button"
              variant="primary"
              size="sm"
              className="w-full"
              disabled={!aiEnabled || !boardId}
              leftIcon={<Sparkles className="h-3.5 w-3.5" />}
              onClick={() => handleGenerate({ regenerate: false })}
            >
              Generate 3 captions
            </Button>
          )}
        </div>

        {/* Right: Results */}
        <div className="max-h-[540px] overflow-y-auto pr-1 lg:col-span-7">
          <CaptionResults
            captions={captions}
            platformConfig={platformConfig}
            loading={loading}
            regeneratingIndex={regeneratingIndex}
            error={error}
            errorCode={errorCode}
            aiEnabled={aiEnabled}
            onRetry={() => handleGenerate({ regenerate: false })}
            onRegenerateAll={() => handleGenerate({ regenerate: true })}
            onRegenerateOne={handleRegenerateOne}
            onUpdateCaption={handleUpdateCaption}
            onCopied={(msg, isErr) => onNotify?.(msg, isErr)}
          />
        </div>
      </div>
    </Modal>
  );
}

export default CaptionGenerator;

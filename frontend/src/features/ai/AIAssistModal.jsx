import { useEffect, useRef, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { AlertTriangle, Check, Copy, RefreshCw, Sparkles } from 'lucide-react';
import { Badge, Button, Input, Modal, Select, Textarea } from '@/components/ui';
import { clearAiResult, fetchAiStatus, fetchAiUsage, runAiFeature } from '@/store/slices/aiSlice';
import {
  AI_ASPECT_RATIO_OPTIONS,
  AI_FEATURE_META,
  AI_STYLE_OPTIONS,
  AI_TONE_OPTIONS,
} from './aiConstants';
import { AIGenerationLoader } from './AIGenerationLoader';
import { AISuggestionCard } from './AISuggestionCard';
import { AIUnavailableState } from './AIUnavailableState';
import { AIUsageIndicator } from './AIUsageIndicator';

export function AIAssistModal({ open, feature, context = {}, onClose, onAccept }) {
  const dispatch = useDispatch();
  const activePromiseRef = useRef(null);

  const {
    statusLoaded,
    enabled,
    features,
    limits,
    usage,
    generating,
    activeFeature,
    result,
    lastMeta,
    error,
    errorStatus,
    resetAt,
  } = useSelector((state) => state.ai || {});

  const meta = AI_FEATURE_META[feature] || AI_FEATURE_META.refineGoal;
  const featureAvailable = enabled && Boolean(features?.[meta.flag]);

  const [tone, setTone] = useState(context.tone || 'minimal');
  const [style, setStyle] = useState('editorial');
  const [aspectRatio, setAspectRatio] = useState('16:9');
  const [mood, setMood] = useState('');
  const [lighting, setLighting] = useState('');
  const [aspirations, setAspirations] = useState(context.aspirations || '');
  const [inputText, setInputText] = useState('');
  const [dismissedKeys, setDismissedKeys] = useState([]);
  const [editedGoalFields, setEditedGoalFields] = useState(null);
  const [copiedPrompt, setCopiedPrompt] = useState(false);

  // Sync context & clear stale results when opening modal
  useEffect(() => {
    if (!open) return;
    dispatch(clearAiResult());
    setDismissedKeys([]);
    setEditedGoalFields(null);
    setCopiedPrompt(false);
    setTone(context.tone || (feature === 'generateAffirmations' ? 'calm' : 'minimal'));
    setAspirations(context.aspirations || '');
    setInputText(
      feature === 'generateImagePrompt'
        ? context.sceneDescription || context.goal || ''
        : context.goal || ''
    );
    if (!statusLoaded) dispatch(fetchAiStatus());
    dispatch(fetchAiUsage());

    return () => {
      activePromiseRef.current?.abort?.();
      activePromiseRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, feature]);

  useEffect(() => {
    if (feature === 'refineGoal' && result?.refinedGoal && activeFeature === 'refineGoal') {
      setEditedGoalFields({
        refinedGoal: result.refinedGoal || '',
        suggestedDescription: result.suggestedDescription || '',
        suggestedMeasurableOutcome: result.suggestedMeasurableOutcome || '',
        suggestedTimeframe: result.suggestedTimeframe || '',
        suggestedMotivation: result.suggestedMotivation || '',
      });
    }
  }, [feature, result, activeFeature]);

  const handleGenerate = () => {
    setDismissedKeys([]);
    setCopiedPrompt(false);
    let payload = {};

    if (feature === 'refineGoal') {
      payload = {
        goal: (inputText || context.goal || '').trim(),
        ...(context.category ? { category: context.category } : {}),
        ...(context.description ? { description: context.description } : {}),
        ...(context.motivation ? { motivation: context.motivation } : {}),
        ...(context.targetYear ? { targetYear: context.targetYear } : {}),
        ...(context.boardId ? { boardId: context.boardId } : {}),
      };
    } else if (feature === 'suggestThemes') {
      payload = {
        aspirations: aspirations.trim(),
        ...(Array.isArray(context.goals) && context.goals.length > 0
          ? { goals: context.goals }
          : {}),
        ...(Array.isArray(context.existingCategories) && context.existingCategories.length > 0
          ? { existingCategories: context.existingCategories }
          : {}),
        ...(context.targetYear ? { targetYear: context.targetYear } : {}),
        ...(context.boardId ? { boardId: context.boardId } : {}),
      };
    } else if (feature === 'suggestScenes') {
      payload = {
        goal: (inputText || context.goal || '').trim(),
        ...(context.category ? { category: context.category } : {}),
        ...(context.measurableOutcome ? { measurableOutcome: context.measurableOutcome } : {}),
        ...(context.sceneDescription ? { sceneDescription: context.sceneDescription } : {}),
        ...(context.boardId ? { boardId: context.boardId } : {}),
      };
    } else if (feature === 'generateCaptions') {
      payload = {
        goal: (inputText || context.goal || '').trim(),
        ...(context.category ? { category: context.category } : {}),
        ...(context.sceneDescription ? { sceneDescription: context.sceneDescription } : {}),
        tone,
        ...(context.boardId ? { boardId: context.boardId } : {}),
      };
    } else if (feature === 'generateAffirmations') {
      payload = {
        goal: (inputText || context.goal || '').trim(),
        ...(context.category ? { category: context.category } : {}),
        ...(context.motivation ? { motivation: context.motivation } : {}),
        tone,
        ...(context.boardId ? { boardId: context.boardId } : {}),
      };
    } else if (feature === 'generateImagePrompt') {
      payload = {
        sceneDescription: (inputText || context.sceneDescription || '').trim(),
        style,
        aspectRatio,
        ...(mood.trim() ? { mood: mood.trim() } : {}),
        ...(lighting.trim() ? { lighting: lighting.trim() } : {}),
        ...(context.boardId ? { boardId: context.boardId } : {}),
      };
    }

    activePromiseRef.current?.abort?.();
    activePromiseRef.current = dispatch(runAiFeature({ feature, payload }));
  };

  const handleCancelGeneration = () => {
    activePromiseRef.current?.abort?.();
    activePromiseRef.current = null;
  };

  const canGenerate =
    feature === 'suggestThemes' ? aspirations.trim().length >= 5 : inputText.trim().length >= 3;

  const hasResult = Boolean(result && activeFeature === feature);

  return (
    <Modal
      open={open}
      onClose={() => {
        handleCancelGeneration();
        onClose?.();
      }}
      size="lg"
      title={meta.title}
      description={meta.description}
      footer={
        <div className="flex flex-wrap items-center justify-between gap-2">
          <AIUsageIndicator usage={usage} limits={limits} />
          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => {
                handleCancelGeneration();
                onClose?.();
              }}
            >
              Close
            </Button>
            {featureAvailable && !generating && (
              <Button
                type="button"
                variant="primary"
                size="sm"
                disabled={!canGenerate}
                leftIcon={
                  hasResult ? (
                    <RefreshCw className="h-3.5 w-3.5" />
                  ) : (
                    <Sparkles className="h-3.5 w-3.5" />
                  )
                }
                onClick={handleGenerate}
              >
                {hasResult ? 'Regenerate' : meta.submitLabel}
              </Button>
            )}
          </div>
        </div>
      }
    >
      {!statusLoaded ? (
        <AIGenerationLoader label="Checking AI availability..." />
      ) : !featureAvailable ? (
        <AIUnavailableState onClose={onClose} />
      ) : (
        <div className="space-y-4">
          {/* Controls */}
          {feature === 'suggestThemes' ? (
            <Textarea
              label="What do you want to focus on this year?"
              rows={3}
              maxLength={1500}
              placeholder="e.g., Become financially independent, travel internationally, and build consistent fitness habits..."
              value={aspirations}
              onChange={(e) => setAspirations(e.target.value)}
            />
          ) : feature === 'generateImagePrompt' ? (
            <div className="space-y-3">
              <Textarea
                label="Visual scene description"
                rows={3}
                maxLength={1500}
                placeholder="Describe the concrete moment you want an image prompt for..."
                value={inputText}
                onChange={(e) => setInputText(e.target.value)}
              />
              <div className="grid gap-3 sm:grid-cols-2">
                <Select
                  label="Visual style"
                  value={style}
                  options={AI_STYLE_OPTIONS}
                  onChange={(e) => setStyle(e.target.value)}
                />
                <Select
                  label="Aspect ratio"
                  value={aspectRatio}
                  options={AI_ASPECT_RATIO_OPTIONS}
                  onChange={(e) => setAspectRatio(e.target.value)}
                />
                <Input
                  label="Mood (optional)"
                  placeholder="e.g., Calm, inspiring"
                  maxLength={120}
                  value={mood}
                  onChange={(e) => setMood(e.target.value)}
                />
                <Input
                  label="Lighting (optional)"
                  placeholder="e.g., Warm morning daylight"
                  maxLength={120}
                  value={lighting}
                  onChange={(e) => setLighting(e.target.value)}
                />
              </div>
            </div>
          ) : (
            <div className="space-y-3">
              <Textarea
                label={
                  feature === 'refineGoal' ? 'Your original goal (preserved)' : 'Goal / context'
                }
                rows={2}
                maxLength={1500}
                placeholder="Describe your goal..."
                value={inputText}
                onChange={(e) => setInputText(e.target.value)}
              />
              {(feature === 'generateCaptions' || feature === 'generateAffirmations') && (
                <Select
                  label="Tone"
                  value={tone}
                  options={AI_TONE_OPTIONS}
                  onChange={(e) => setTone(e.target.value)}
                />
              )}
            </div>
          )}

          {/* Error / Daily Limit */}
          {error && (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-[var(--radius-lg)] border border-[var(--color-danger)]/30 bg-[var(--color-danger-soft)] p-3 text-xs text-[var(--color-danger)]"
            >
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <div className="space-y-1">
                <p className="font-semibold">
                  {errorStatus === 429
                    ? 'AI usage limit reached'
                    : 'Could not generate suggestions'}
                </p>
                <p>{error}</p>
                {resetAt && (
                  <p className="opacity-85">Next reset: {new Date(resetAt).toLocaleString()}</p>
                )}
              </div>
            </div>
          )}

          {/* Loading */}
          {generating && (
            <AIGenerationLoader
              label="Crafting thoughtful suggestions..."
              onCancel={handleCancelGeneration}
            />
          )}

          {/* Results */}
          {!generating && hasResult && (
            <div className="space-y-3 border-t border-[var(--color-border)] pt-4">
              <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[var(--color-muted)]">
                <span className="inline-flex items-center gap-1 font-medium text-[var(--color-accent)]">
                  <Sparkles className="h-3 w-3" aria-hidden="true" />
                  AI-generated suggestions — review &amp; edit before accepting
                </span>
                {lastMeta?.cached && (
                  <Badge variant="neutral" size="sm">
                    Cached
                  </Badge>
                )}
              </div>

              {/* Goal Refinement */}
              {feature === 'refineGoal' && editedGoalFields && (
                <div className="space-y-3 rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-canvas)]/70 p-4">
                  <Input
                    label="Refined goal"
                    value={editedGoalFields.refinedGoal}
                    onChange={(e) =>
                      setEditedGoalFields((prev) => ({ ...prev, refinedGoal: e.target.value }))
                    }
                  />
                  <Textarea
                    label="Suggested description"
                    rows={2}
                    value={editedGoalFields.suggestedDescription}
                    onChange={(e) =>
                      setEditedGoalFields((prev) => ({
                        ...prev,
                        suggestedDescription: e.target.value,
                      }))
                    }
                  />
                  <Textarea
                    label="Measurable outcome"
                    rows={2}
                    value={editedGoalFields.suggestedMeasurableOutcome}
                    onChange={(e) =>
                      setEditedGoalFields((prev) => ({
                        ...prev,
                        suggestedMeasurableOutcome: e.target.value,
                      }))
                    }
                  />
                  <Textarea
                    label="Suggested motivation"
                    rows={2}
                    value={editedGoalFields.suggestedMotivation}
                    onChange={(e) =>
                      setEditedGoalFields((prev) => ({
                        ...prev,
                        suggestedMotivation: e.target.value,
                      }))
                    }
                  />
                  {result.suggestedTimeframe && (
                    <p className="text-xs text-[var(--color-muted)]">
                      <strong className="text-[var(--color-ink)]">Suggested timeframe:</strong>{' '}
                      {result.suggestedTimeframe}
                    </p>
                  )}
                  {Array.isArray(result.actionSteps) && result.actionSteps.length > 0 && (
                    <div className="space-y-1 text-xs">
                      <p className="font-semibold text-[var(--color-ink)]">Action steps</p>
                      <ul className="space-y-1 text-[var(--color-muted)]">
                        {result.actionSteps.map((step) => (
                          <li key={step}>&bull; {step}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                  <div className="flex flex-wrap justify-end gap-2 pt-2">
                    <Button
                      type="button"
                      variant="secondary"
                      size="sm"
                      onClick={() => onAccept?.({ name: editedGoalFields.refinedGoal })}
                    >
                      Use goal title only
                    </Button>
                    <Button
                      type="button"
                      variant="primary"
                      size="sm"
                      leftIcon={<Check className="h-3.5 w-3.5" />}
                      onClick={() =>
                        onAccept?.({
                          name: editedGoalFields.refinedGoal,
                          goalDescription: editedGoalFields.suggestedDescription,
                          measurableOutcome: editedGoalFields.suggestedMeasurableOutcome,
                          motivation: editedGoalFields.suggestedMotivation,
                        })
                      }
                    >
                      Apply suggestions
                    </Button>
                  </div>
                </div>
              )}

              {/* Theme Recommendations */}
              {feature === 'suggestThemes' &&
                (result.suggestions || []).map((item, idx) => {
                  const key = `theme-${idx}`;
                  if (dismissedKeys.includes(key)) return null;
                  return (
                    <AISuggestionCard
                      key={key}
                      title={
                        item.category === 'Custom'
                          ? item.customCategoryName || 'Custom'
                          : item.category
                      }
                      badgeLabel={`Priority: ${item.suggestedPriority}`}
                      text={item.suggestedGoal}
                      meta={`${item.explanation}${item.measurableOutcome ? ` Outcome: ${item.measurableOutcome}` : ''}`}
                      editable={false}
                      acceptLabel="Add theme & goal"
                      onDismiss={() => setDismissedKeys((prev) => [...prev, key])}
                      onAccept={() => {
                        onAccept?.(item);
                        setDismissedKeys((prev) => [...prev, key]);
                      }}
                    />
                  );
                })}

              {/* Scene Suggestions */}
              {feature === 'suggestScenes' &&
                (result.scenes || []).map((scene, idx) => {
                  const key = `scene-${idx}`;
                  if (dismissedKeys.includes(key)) return null;
                  return (
                    <AISuggestionCard
                      key={key}
                      title={scene.title}
                      badgeLabel={scene.mood || 'Scene idea'}
                      text={scene.visualDescription}
                      meta={[scene.environment, scene.mainAction, scene.composition]
                        .filter(Boolean)
                        .join(' · ')}
                      acceptLabel="Use scene"
                      showCopy
                      onDismiss={() => setDismissedKeys((prev) => [...prev, key])}
                      onAccept={(editedText) => onAccept?.(editedText)}
                    />
                  );
                })}

              {/* Captions */}
              {feature === 'generateCaptions' &&
                (result.captions || []).map((cap, idx) => {
                  const key = `cap-${idx}`;
                  if (dismissedKeys.includes(key)) return null;
                  return (
                    <AISuggestionCard
                      key={key}
                      badgeLabel={cap.tone || tone}
                      text={cap.text}
                      acceptLabel="Use caption"
                      showCopy
                      onDismiss={() => setDismissedKeys((prev) => [...prev, key])}
                      onAccept={(editedText) => onAccept?.(editedText)}
                    />
                  );
                })}

              {/* Affirmations */}
              {feature === 'generateAffirmations' &&
                (result.affirmations || []).map((aff, idx) => {
                  const key = `aff-${idx}`;
                  if (dismissedKeys.includes(key)) return null;
                  return (
                    <AISuggestionCard
                      key={key}
                      badgeLabel={aff.tone || tone}
                      text={aff.text}
                      acceptLabel="Use affirmation"
                      showCopy
                      onDismiss={() => setDismissedKeys((prev) => [...prev, key])}
                      onAccept={(editedText) => onAccept?.(editedText)}
                    />
                  );
                })}

              {/* Image Prompt */}
              {feature === 'generateImagePrompt' && result.prompt && (
                <div className="space-y-3 rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-canvas)]/70 p-4">
                  <Textarea
                    label={`Image-generation prompt (${result.aspectRatio || aspectRatio})`}
                    rows={4}
                    defaultValue={result.prompt}
                    id="ai-generated-image-prompt"
                  />
                  {result.negativePrompt && (
                    <p className="text-xs text-[var(--color-muted)]">
                      <strong className="text-[var(--color-ink)]">Avoid:</strong>{' '}
                      {result.negativePrompt}
                    </p>
                  )}
                  {result.styleNotes && (
                    <p className="text-xs text-[var(--color-muted)]">
                      <strong className="text-[var(--color-ink)]">Style notes:</strong>{' '}
                      {result.styleNotes}
                    </p>
                  )}
                  <div className="flex justify-end gap-2">
                    <Button
                      type="button"
                      variant="primary"
                      size="sm"
                      leftIcon={
                        copiedPrompt ? (
                          <Check className="h-3.5 w-3.5" />
                        ) : (
                          <Copy className="h-3.5 w-3.5" />
                        )
                      }
                      onClick={async () => {
                        const el = document.getElementById('ai-generated-image-prompt');
                        const text = el?.value || result.prompt;
                        try {
                          await navigator.clipboard.writeText(text);
                          setCopiedPrompt(true);
                          setTimeout(() => setCopiedPrompt(false), 1800);
                        } catch {
                          // Ignore clipboard errors
                        }
                      }}
                    >
                      {copiedPrompt ? 'Copied prompt' : 'Copy prompt'}
                    </Button>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </Modal>
  );
}

export default AIAssistModal;

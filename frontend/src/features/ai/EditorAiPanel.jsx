import { useEffect, useRef, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import {
  AlertTriangle,
  BookmarkCheck,
  Check,
  Copy,
  MessageSquare,
  Plus,
  Send,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { Badge, Button, IconButton, Input, Select, Textarea } from '@/components/ui';
import {
  clearAiError,
  deleteSavedPrompt,
  fetchAiStatus,
  fetchAiUsage,
  fetchSavedPrompts,
  runAiFeature,
  saveAiPrompt,
} from '@/store/slices/aiSlice';
import { COLOR_PALETTES, TYPOGRAPHY_PAIRINGS } from '@/features/templates/designPresets';
import { cn } from '@/utils/cn';
import {
  AI_ASPECT_RATIO_OPTIONS,
  AI_PRIVACY_DISCLOSURE,
  AI_STYLE_OPTIONS,
  AI_TEXT_ACTION_OPTIONS,
  AI_TONE_OPTIONS,
} from './aiConstants';
import { AIGenerationLoader } from './AIGenerationLoader';
import { AIUnavailableState } from './AIUnavailableState';
import { AIUsageIndicator } from './AIUsageIndicator';

const AI_SUB_TABS = [
  { id: 'text', label: 'Text' },
  { id: 'content', label: 'Content' },
  { id: 'design', label: 'Design' },
  { id: 'templates', label: 'Templates' },
  { id: 'review', label: 'Review' },
  { id: 'prompts', label: 'Prompts' },
  { id: 'chat', label: 'Chat' },
];

export function EditorAiPanel({
  boardId,
  boardTitle = '',
  selectedElement = null,
  themes = [],
  onInsertText,
  onReplaceSelectedText,
  onUpdateBoardMeta,
  onApplyPalette,
  onApplyTypography,
  onApplyLayout,
  onApplyTemplateId,
}) {
  const dispatch = useDispatch();
  const activePromiseRef = useRef(null);

  const {
    statusLoaded,
    enabled,
    features,
    limits,
    usage,
    savedPrompts = [],
    generating,
    activeFeature,
    result,
    error,
    errorStatus,
  } = useSelector((state) => state.ai || {});

  const [tab, setTab] = useState('text');
  const [localError, setLocalError] = useState('');

  // Text tab state
  const isTextSelected = selectedElement?.type === 'text';
  const [textAction, setTextAction] = useState(isTextSelected ? 'improve' : 'generate');
  const [textInput, setTextInput] = useState(selectedElement?.content?.text || '');
  const [textTone, setTextTone] = useState('motivational');
  const [textInstructions, setTextInstructions] = useState('');

  // Content tab state
  const [contentFocus, setContentFocus] = useState('');
  const [contentTone, setContentTone] = useState('inspirational');

  // Design tab state
  const [designMood, setDesignMood] = useState('');

  // Templates tab state
  const [templateFocus, setTemplateFocus] = useState('');

  // Review tab mode ('organize' | 'review')
  const [reviewMode, setReviewMode] = useState('review');

  // Prompts tab state
  const [promptScene, setPromptScene] = useState('');
  const [promptStyle, setPromptStyle] = useState('editorial');
  const [promptRatio, setPromptRatio] = useState('16:9');
  const [promptVariations, setPromptVariations] = useState('2');
  const [copiedId, setCopiedId] = useState('');
  const [savedPromptFlag, setSavedPromptFlag] = useState(false);

  // Chat tab state (ephemeral, never silently mutates the board)
  const [chatInput, setChatInput] = useState('');
  const [chatHistory, setChatHistory] = useState([]);

  useEffect(() => {
    if (!statusLoaded) dispatch(fetchAiStatus());
    dispatch(fetchAiUsage());
    dispatch(fetchSavedPrompts());
    return () => {
      activePromiseRef.current?.abort?.();
      activePromiseRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (selectedElement?.type === 'text' && selectedElement.content?.text) {
      setTextInput(selectedElement.content.text);
    }
  }, [selectedElement?.id, selectedElement?.type, selectedElement?.content?.text]);

  const goalTitles = themes
    .map((t) => t.name || t.goal)
    .filter(Boolean)
    .slice(0, 12);

  const runFeature = async (feature, payload) => {
    setLocalError('');
    setSavedPromptFlag(false);
    activePromiseRef.current?.abort?.();
    const promise = dispatch(runAiFeature({ feature, payload }));
    activePromiseRef.current = promise;
    return promise;
  };

  const handleCopy = async (text, id) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      setTimeout(() => setCopiedId(''), 1600);
    } catch {
      // Clipboard may be unavailable
    }
  };

  const handleSendChat = async () => {
    const trimmed = chatInput.trim();
    if (trimmed.length < 2) return;
    const nextUserMsg = { role: 'user', content: trimmed };
    const historyToSend = [...chatHistory, nextUserMsg].slice(-10);
    setChatHistory(historyToSend);
    setChatInput('');
    const action = await runFeature('chat', {
      ...(boardId ? { boardId } : {}),
      message: trimmed,
      history: chatHistory.slice(-8).map(({ role, content }) => ({ role, content })),
    });
    if (action.meta?.requestStatus === 'fulfilled') {
      const replyData = action.payload?.result;
      setChatHistory((prev) => [
        ...prev,
        {
          role: 'assistant',
          content: replyData?.reply || 'Here are a few ideas to explore.',
          suggestions: replyData?.suggestions || [],
          insertableText: replyData?.insertableText || '',
        },
      ]);
    }
  };

  if (!statusLoaded) {
    return <AIGenerationLoader label="Checking AI availability..." />;
  }

  if (!enabled) {
    return (
      <div className="space-y-3">
        <h2 className="text-sm font-bold text-[var(--color-ink)]">AI Studio</h2>
        <AIUnavailableState />
      </div>
    );
  }

  const displayError = localError || error;

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-sm font-bold text-[var(--color-ink)]">AI Studio</h2>
        <AIUsageIndicator usage={usage} limits={limits} />
      </div>

      <p className="rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-canvas)] px-2.5 py-2 text-[10px] leading-relaxed text-[var(--color-muted)]">
        {AI_PRIVACY_DISCLOSURE}
      </p>

      {/* Sub-tabs */}
      <div
        role="tablist"
        aria-label="AI Studio tools"
        className="flex gap-1 overflow-x-auto pb-1"
      >
        {AI_SUB_TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            aria-selected={tab === t.id}
            onClick={() => {
              setLocalError('');
              dispatch(clearAiError());
              setTab(t.id);
            }}
            className={cn(
              'vc-focus-ring shrink-0 cursor-pointer rounded-full px-2.5 py-1 text-[11px] font-semibold transition',
              tab === t.id
                ? 'bg-[var(--color-primary)] text-[var(--color-canvas)]'
                : 'bg-[var(--color-canvas)] text-[var(--color-muted)] hover:text-[var(--color-ink)]'
            )}
          >
            {t.label}
          </button>
        ))}
      </div>

      {displayError && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-[var(--radius-md)] border border-[var(--color-danger)]/30 bg-[var(--color-danger-soft)] p-2.5 text-[11px] text-[var(--color-danger)]"
        >
          <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <div>
            <p className="font-semibold">
              {errorStatus === 429 ? 'Usage limit reached' : 'AI request failed'}
            </p>
            <p>{displayError}</p>
          </div>
        </div>
      )}

      {generating && tab !== 'chat' && (
        <AIGenerationLoader
          label="Generating suggestions..."
          onCancel={() => {
            activePromiseRef.current?.abort?.();
            activePromiseRef.current = null;
          }}
        />
      )}

      {/* TEXT ASSISTANT */}
      {tab === 'text' && (
        <div className="space-y-2.5">
          <Select
            label="Action"
            value={textAction}
            options={AI_TEXT_ACTION_OPTIONS}
            onChange={(e) => setTextAction(e.target.value)}
          />
          <Select
            label="Tone"
            value={textTone}
            options={AI_TONE_OPTIONS}
            onChange={(e) => setTextTone(e.target.value)}
          />
          <Textarea
            label={isTextSelected ? 'Selected text' : 'Text or topic'}
            rows={2}
            maxLength={1500}
            placeholder="Paste text to rewrite, or describe what you want written..."
            value={textInput}
            onChange={(e) => setTextInput(e.target.value)}
          />
          <Input
            label="Custom instructions (optional)"
            placeholder="e.g., Keep under 8 words"
            maxLength={400}
            value={textInstructions}
            onChange={(e) => setTextInstructions(e.target.value)}
          />
          <Button
            type="button"
            variant="primary"
            size="sm"
            className="w-full"
            disabled={generating || !features?.textAssist}
            leftIcon={<Sparkles className="h-3.5 w-3.5" />}
            onClick={() =>
              runFeature('textAssist', {
                action: textAction,
                text: textInput.trim(),
                tone: textTone,
                ...(textInstructions.trim() ? { instructions: textInstructions.trim() } : {}),
                ...(boardId ? { boardId } : {}),
              })
            }
          >
            Generate text options
          </Button>

          {!generating && activeFeature === 'textAssist' && result?.suggestions?.length > 0 && (
            <div className="space-y-2 pt-1">
              {result.suggestions.map((s, idx) => (
                <div
                  key={`${idx}-${s.text.slice(0, 12)}`}
                  className="space-y-2 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-canvas)] p-2.5 text-xs"
                >
                  <div className="flex items-center justify-between gap-1">
                    <Badge variant="accent" size="sm">
                      {s.label || 'AI-original'}
                    </Badge>
                    <IconButton
                      label="Copy suggestion"
                      size="sm"
                      onClick={() => handleCopy(s.text, `txt-${idx}`)}
                    >
                      {copiedId === `txt-${idx}` ? (
                        <Check className="h-3 w-3 text-[var(--color-success)]" />
                      ) : (
                        <Copy className="h-3 w-3" />
                      )}
                    </IconButton>
                  </div>
                  <p className="leading-relaxed text-[var(--color-ink)]">{s.text}</p>
                  <div className="flex flex-wrap gap-1.5">
                    {isTextSelected && (
                      <Button
                        type="button"
                        variant="primary"
                        size="sm"
                        onClick={() => onReplaceSelectedText?.(s.text)}
                      >
                        Replace selected
                      </Button>
                    )}
                    <Button
                      type="button"
                      variant={isTextSelected ? 'secondary' : 'primary'}
                      size="sm"
                      leftIcon={<Plus className="h-3 w-3" />}
                      onClick={() => onInsertText?.(s.text, textAction === 'heading' ? 40 : 22)}
                    >
                      Insert
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* BOARD CONTENT */}
      {tab === 'content' && (
        <div className="space-y-2.5">
          <Textarea
            label="Board focus (optional)"
            rows={2}
            maxLength={1500}
            placeholder={
              boardTitle
                ? `Themes or mood for "${boardTitle}"...`
                : 'Describe the direction of your vision board...'
            }
            value={contentFocus}
            onChange={(e) => setContentFocus(e.target.value)}
          />
          <Select
            label="Tone"
            value={contentTone}
            options={AI_TONE_OPTIONS}
            onChange={(e) => setContentTone(e.target.value)}
          />
          <Button
            type="button"
            variant="primary"
            size="sm"
            className="w-full"
            disabled={generating || !features?.boardContent}
            leftIcon={<Sparkles className="h-3.5 w-3.5" />}
            onClick={() =>
              runFeature('boardContent', {
                ...(contentFocus.trim() ? { focus: contentFocus.trim() } : {}),
                ...(goalTitles.length > 0 ? { goals: goalTitles } : {}),
                tone: contentTone,
                ...(boardId ? { boardId } : {}),
              })
            }
          >
            Generate board content
          </Button>

          {!generating && activeFeature === 'boardContent' && result && (
            <div className="space-y-3 pt-1 text-xs">
              {result.titles?.length > 0 && (
                <div className="space-y-1.5">
                  <p className="font-bold text-[var(--color-ink)]">Title ideas</p>
                  {result.titles.map((t) => (
                    <div
                      key={t}
                      className="flex items-center justify-between gap-2 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-canvas)] px-2.5 py-1.5"
                    >
                      <span className="min-w-0 truncate text-[var(--color-ink)]">{t}</span>
                      <div className="flex shrink-0 gap-1">
                        {onUpdateBoardMeta && (
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            onClick={() => onUpdateBoardMeta({ title: t })}
                          >
                            Use
                          </Button>
                        )}
                        <IconButton
                          label="Insert title"
                          size="sm"
                          onClick={() => onInsertText?.(t, 44)}
                        >
                          <Plus className="h-3 w-3" />
                        </IconButton>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {result.statements?.length > 0 && (
                <div className="space-y-1.5">
                  <div className="flex items-center gap-1.5">
                    <p className="font-bold text-[var(--color-ink)]">Statements</p>
                    <Badge variant="neutral" size="sm">
                      AI-original
                    </Badge>
                  </div>
                  {result.statements.map((st) => (
                    <div
                      key={st}
                      className="flex items-start justify-between gap-2 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-canvas)] px-2.5 py-2"
                    >
                      <span className="text-[var(--color-ink)]">{st}</span>
                      <IconButton
                        label="Insert statement"
                        size="sm"
                        onClick={() => onInsertText?.(st, 20)}
                      >
                        <Plus className="h-3 w-3" />
                      </IconButton>
                    </div>
                  ))}
                </div>
              )}

              {result.affirmations?.length > 0 && (
                <div className="space-y-1.5">
                  <p className="font-bold text-[var(--color-ink)]">Affirmations</p>
                  {result.affirmations.map((af) => (
                    <div
                      key={af}
                      className="flex items-start justify-between gap-2 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-canvas)] px-2.5 py-2"
                    >
                      <span className="text-[var(--color-ink)]">{af}</span>
                      <IconButton
                        label="Insert affirmation"
                        size="sm"
                        onClick={() => onInsertText?.(af, 18)}
                      >
                        <Plus className="h-3 w-3" />
                      </IconButton>
                    </div>
                  ))}
                </div>
              )}

              {result.keywords?.length > 0 && (
                <div className="space-y-1">
                  <p className="font-bold text-[var(--color-ink)]">Visual keywords</p>
                  <div className="flex flex-wrap gap-1">
                    {result.keywords.map((kw) => (
                      <Badge key={kw} variant="neutral" size="sm">
                        {kw}
                      </Badge>
                    ))}
                  </div>
                </div>
              )}

              {result.visualDirection && (
                <div className="rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-canvas)] p-2.5">
                  <p className="mb-1 font-bold text-[var(--color-ink)]">Visual direction</p>
                  <p className="leading-relaxed text-[var(--color-muted)]">
                    {result.visualDirection}
                  </p>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* DESIGN RECOMMENDATIONS */}
      {tab === 'design' && (
        <div className="space-y-2.5">
          <Input
            label="Desired mood (optional)"
            placeholder="e.g., Calm editorial, warm minimalist"
            maxLength={200}
            value={designMood}
            onChange={(e) => setDesignMood(e.target.value)}
          />
          <Button
            type="button"
            variant="primary"
            size="sm"
            className="w-full"
            disabled={generating || !features?.designRecommendations}
            leftIcon={<Sparkles className="h-3.5 w-3.5" />}
            onClick={() =>
              runFeature('recommendDesign', {
                ...(boardId ? { boardId } : {}),
                ...(goalTitles.length > 0 ? { goals: goalTitles } : {}),
                ...(designMood.trim() ? { mood: designMood.trim() } : {}),
              })
            }
          >
            Recommend visual style
          </Button>

          {!generating && activeFeature === 'recommendDesign' && result && (
            <div className="space-y-3 pt-1 text-xs">
              {result.rationale && (
                <p className="leading-relaxed text-[var(--color-muted)]">{result.rationale}</p>
              )}

              {result.palettes?.length > 0 && (
                <div className="space-y-1.5">
                  <p className="font-bold text-[var(--color-ink)]">Color palettes</p>
                  {result.palettes.map((p) => (
                    <div
                      key={p.id}
                      className="flex items-center justify-between gap-2 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-canvas)] p-2"
                    >
                      <div className="flex items-center gap-2">
                        <span
                          className="h-5 w-5 rounded-full border border-[var(--color-border-strong)]"
                          style={{ backgroundColor: p.bg }}
                        />
                        <span
                          className="h-5 w-5 rounded-full border border-[var(--color-border-strong)]"
                          style={{ backgroundColor: p.accent }}
                        />
                        <span className="font-semibold text-[var(--color-ink)]">{p.name}</span>
                      </div>
                      <Button
                        type="button"
                        variant="secondary"
                        size="sm"
                        onClick={() => {
                          const full = COLOR_PALETTES.find((item) => item.id === p.id) || p;
                          onApplyPalette?.(full);
                        }}
                      >
                        Apply
                      </Button>
                    </div>
                  ))}
                </div>
              )}

              {result.typography?.length > 0 && (
                <div className="space-y-1.5">
                  <p className="font-bold text-[var(--color-ink)]">Typography</p>
                  {result.typography.map((t) => (
                    <div
                      key={t.id}
                      className="flex items-center justify-between gap-2 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-canvas)] p-2"
                    >
                      <span className="font-semibold text-[var(--color-ink)]">{t.name}</span>
                      <Button
                        type="button"
                        variant="secondary"
                        size="sm"
                        onClick={() => {
                          const full = TYPOGRAPHY_PAIRINGS.find((item) => item.id === t.id) || t;
                          onApplyTypography?.(full);
                        }}
                      >
                        Apply
                      </Button>
                    </div>
                  ))}
                </div>
              )}

              {result.layouts?.length > 0 && (
                <div className="space-y-1.5">
                  <p className="font-bold text-[var(--color-ink)]">Layouts</p>
                  {result.layouts.map((l) => (
                    <div
                      key={l.id}
                      className="flex items-center justify-between gap-2 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-canvas)] p-2"
                    >
                      <div className="min-w-0">
                        <p className="font-semibold text-[var(--color-ink)]">{l.name}</p>
                        <p className="truncate text-[10px] text-[var(--color-subtle)]">{l.desc}</p>
                      </div>
                      <Button
                        type="button"
                        variant="secondary"
                        size="sm"
                        onClick={() => onApplyLayout?.(l.id)}
                      >
                        Apply
                      </Button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* TEMPLATE RECOMMENDATIONS */}
      {tab === 'templates' && (
        <div className="space-y-2.5">
          <Input
            label="What kind of layout do you want?"
            placeholder="e.g., Career & travel collage for 2027"
            maxLength={500}
            value={templateFocus}
            onChange={(e) => setTemplateFocus(e.target.value)}
          />
          <Button
            type="button"
            variant="primary"
            size="sm"
            className="w-full"
            disabled={generating || !features?.templateRecommendations}
            leftIcon={<Sparkles className="h-3.5 w-3.5" />}
            onClick={() =>
              runFeature('recommendTemplates', {
                ...(boardId ? { boardId } : {}),
                ...(goalTitles.length > 0 ? { goals: goalTitles } : {}),
                ...(templateFocus.trim() ? { focus: templateFocus.trim() } : {}),
              })
            }
          >
            Recommend templates
          </Button>

          {!generating &&
            activeFeature === 'recommendTemplates' &&
            result?.recommendations?.length > 0 && (
              <div className="space-y-2 pt-1 text-xs">
                {result.recommendations.map((rec) => (
                  <div
                    key={rec.templateId}
                    className="space-y-1.5 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-canvas)] p-2.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <p className="font-bold text-[var(--color-ink)]">{rec.name}</p>
                      <Badge variant="neutral" size="sm">
                        {rec.category}
                      </Badge>
                    </div>
                    <p className="text-[11px] leading-relaxed text-[var(--color-muted)]">
                      {rec.reason}
                    </p>
                    {onApplyTemplateId && (
                      <Button
                        type="button"
                        variant="secondary"
                        size="sm"
                        onClick={() => onApplyTemplateId(rec.templateId)}
                      >
                        Preview &amp; apply
                      </Button>
                    )}
                  </div>
                ))}
              </div>
            )}
        </div>
      )}

      {/* ORGANIZE & REVIEW */}
      {tab === 'review' && (
        <div className="space-y-2.5">
          <div className="grid grid-cols-2 gap-1.5">
            <Button
              type="button"
              variant={reviewMode === 'review' ? 'primary' : 'secondary'}
              size="sm"
              disabled={generating || !boardId}
              onClick={() => {
                setReviewMode('review');
                runFeature('reviewBoard', { boardId });
              }}
            >
              Review board
            </Button>
            <Button
              type="button"
              variant={reviewMode === 'organize' ? 'primary' : 'secondary'}
              size="sm"
              disabled={generating || !boardId}
              onClick={() => {
                setReviewMode('organize');
                runFeature('organizeBoard', { boardId });
              }}
            >
              Organize
            </Button>
          </div>

          {!generating && activeFeature === 'reviewBoard' && result?.summary && (
            <div className="space-y-2.5 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-canvas)] p-3 text-xs">
              <p className="font-semibold leading-relaxed text-[var(--color-ink)]">
                {result.summary}
              </p>
              {[
                ['Clarity', result.clarityNotes],
                ['Goal alignment', result.alignmentNotes],
                ['Visual balance', result.visualOrganization],
                ['Missing elements', result.missingElements],
                ['Redundancies', result.redundancies],
                ['Suggested next steps', result.nextSteps],
              ].map(([title, list]) =>
                list?.length > 0 ? (
                  <div key={title}>
                    <p className="font-bold text-[var(--color-ink)]">{title}</p>
                    <ul className="mt-0.5 space-y-0.5 text-[var(--color-muted)]">
                      {list.map((item) => (
                        <li key={item}>&bull; {item}</li>
                      ))}
                    </ul>
                  </div>
                ) : null
              )}
            </div>
          )}

          {!generating && activeFeature === 'organizeBoard' && result && (
            <div className="space-y-2.5 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-canvas)] p-3 text-xs">
              <p className="text-[10px] text-[var(--color-subtle)]">
                Suggestions only — no board items were moved automatically.
              </p>
              {result.sections?.length > 0 && (
                <div className="space-y-1.5">
                  <p className="font-bold text-[var(--color-ink)]">Suggested sections</p>
                  {result.sections.map((sec) => (
                    <div
                      key={sec.name}
                      className="rounded border border-[var(--color-border)] bg-[var(--color-surface)] p-2"
                    >
                      <p className="font-semibold text-[var(--color-ink)]">{sec.name}</p>
                      <p className="text-[11px] text-[var(--color-muted)]">{sec.placementNote}</p>
                    </div>
                  ))}
                </div>
              )}
              {result.missingCategories?.length > 0 && (
                <div>
                  <p className="mb-1 font-bold text-[var(--color-ink)]">Missing categories</p>
                  <div className="flex flex-wrap gap-1">
                    {result.missingCategories.map((c) => (
                      <Badge key={c} variant="neutral" size="sm">
                        {c}
                      </Badge>
                    ))}
                  </div>
                </div>
              )}
              {result.duplicatesOrSimilar?.length > 0 && (
                <div>
                  <p className="font-bold text-[var(--color-ink)]">Similar / repeated</p>
                  <ul className="space-y-0.5 text-[var(--color-muted)]">
                    {result.duplicatesOrSimilar.map((d) => (
                      <li key={d}>&bull; {d}</li>
                    ))}
                  </ul>
                </div>
              )}
              {result.clutterTips?.length > 0 && (
                <div>
                  <p className="font-bold text-[var(--color-ink)]">Clutter reduction</p>
                  <ul className="space-y-0.5 text-[var(--color-muted)]">
                    {result.clutterTips.map((c) => (
                      <li key={c}>&bull; {c}</li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* IMAGE PROMPTS + SAVED LIBRARY */}
      {tab === 'prompts' && (
        <div className="space-y-3">
          <Textarea
            label="Describe the visual you want"
            rows={2}
            maxLength={1500}
            placeholder="e.g., Sunlit minimalist workspace overlooking the ocean..."
            value={promptScene}
            onChange={(e) => setPromptScene(e.target.value)}
          />
          <div className="grid grid-cols-2 gap-2">
            <Select
              label="Style"
              value={promptStyle}
              options={AI_STYLE_OPTIONS}
              onChange={(e) => setPromptStyle(e.target.value)}
            />
            <Select
              label="Aspect"
              value={promptRatio}
              options={AI_ASPECT_RATIO_OPTIONS}
              onChange={(e) => setPromptRatio(e.target.value)}
            />
          </div>
          <Select
            label="Variations"
            value={promptVariations}
            options={[
              { value: '1', label: '1 prompt' },
              { value: '2', label: '2 variations' },
              { value: '3', label: '3 variations' },
            ]}
            onChange={(e) => setPromptVariations(e.target.value)}
          />
          <Button
            type="button"
            variant="primary"
            size="sm"
            className="w-full"
            disabled={generating || promptScene.trim().length < 5}
            leftIcon={<Sparkles className="h-3.5 w-3.5" />}
            onClick={() =>
              runFeature('generateImagePrompt', {
                sceneDescription: promptScene.trim(),
                style: promptStyle,
                aspectRatio: promptRatio,
                variations: Number.parseInt(promptVariations, 10) || 1,
                ...(boardId ? { boardId } : {}),
              })
            }
          >
            Generate image prompt
          </Button>
          <p className="text-[10px] text-[var(--color-subtle)]">
            Generates text prompts only. Actual AI image generation requires a separate image
            provider (`IMAGE_GEN_ENABLED`).
          </p>

          {!generating && activeFeature === 'generateImagePrompt' && result?.prompt && (
            <div className="space-y-2 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-canvas)] p-2.5 text-xs">
              <p className="leading-relaxed text-[var(--color-ink)]">{result.prompt}</p>
              <div className="flex flex-wrap gap-1.5">
                <Button
                  type="button"
                  variant="primary"
                  size="sm"
                  leftIcon={
                    copiedId === 'gen-p' ? (
                      <Check className="h-3 w-3" />
                    ) : (
                      <Copy className="h-3 w-3" />
                    )
                  }
                  onClick={() => handleCopy(result.prompt, 'gen-p')}
                >
                  {copiedId === 'gen-p' ? 'Copied' : 'Copy'}
                </Button>
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  disabled={savedPromptFlag}
                  leftIcon={<BookmarkCheck className="h-3 w-3" />}
                  onClick={async () => {
                    const res = await dispatch(
                      saveAiPrompt({
                        sceneDescription: promptScene.trim(),
                        prompt: result.prompt,
                        negativePrompt: result.negativePrompt || '',
                        styleNotes: result.styleNotes || '',
                        style: promptStyle,
                        aspectRatio: result.aspectRatio || promptRatio,
                        ...(boardId ? { boardId } : {}),
                      })
                    );
                    if (res.meta?.requestStatus === 'fulfilled') setSavedPromptFlag(true);
                  }}
                >
                  {savedPromptFlag ? 'Saved' : 'Save'}
                </Button>
              </div>
            </div>
          )}

          {savedPrompts.length > 0 && (
            <div className="space-y-1.5 border-t border-[var(--color-border)] pt-2">
              <p className="text-[11px] font-bold text-[var(--color-ink)]">
                Saved prompts ({savedPrompts.length})
              </p>
              {savedPrompts.slice(0, 8).map((sp) => (
                <div
                  key={sp._id}
                  className="space-y-1 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-canvas)] p-2 text-[11px]"
                >
                  <p className="line-clamp-3 text-[var(--color-ink)]">{sp.prompt}</p>
                  <div className="flex items-center justify-between gap-1">
                    <span className="text-[10px] capitalize text-[var(--color-subtle)]">
                      {sp.style} &middot; {sp.aspectRatio}
                    </span>
                    <div className="flex items-center gap-0.5">
                      <IconButton
                        label="Copy saved prompt"
                        size="sm"
                        onClick={() => handleCopy(sp.prompt, sp._id)}
                      >
                        {copiedId === sp._id ? (
                          <Check className="h-3 w-3 text-[var(--color-success)]" />
                        ) : (
                          <Copy className="h-3 w-3" />
                        )}
                      </IconButton>
                      <IconButton
                        label="Delete saved prompt"
                        size="sm"
                        onClick={() => dispatch(deleteSavedPrompt(sp._id))}
                      >
                        <Trash2 className="h-3 w-3 text-[var(--color-danger)]" />
                      </IconButton>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* CONTEXTUAL CHAT */}
      {tab === 'chat' && (
        <div className="space-y-2.5">
          <div className="max-h-72 space-y-2 overflow-y-auto rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-canvas)] p-2.5 text-xs">
            {chatHistory.length === 0 ? (
              <div className="flex flex-col items-center gap-1.5 py-6 text-center text-[var(--color-muted)]">
                <MessageSquare className="h-5 w-5 text-[var(--color-subtle)]" aria-hidden="true" />
                <p>Ask for board ideas, wording feedback, or goal suggestions.</p>
                <p className="text-[10px] text-[var(--color-subtle)]">
                  Suggestions never modify your board automatically.
                </p>
              </div>
            ) : (
              chatHistory.map((msg, i) => (
                <div
                  key={`${msg.role}-${i}`}
                  className={cn(
                    'space-y-1.5 rounded-[var(--radius-md)] p-2',
                    msg.role === 'user'
                      ? 'ml-4 bg-[var(--color-primary)] text-[var(--color-canvas)]'
                      : 'mr-2 border border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-ink)]'
                  )}
                >
                  <p className="leading-relaxed">{msg.content}</p>
                  {msg.insertableText && (
                    <Button
                      type="button"
                      variant="secondary"
                      size="sm"
                      leftIcon={<Plus className="h-3 w-3" />}
                      onClick={() => onInsertText?.(msg.insertableText, 22)}
                    >
                      Insert text
                    </Button>
                  )}
                </div>
              ))
            )}
            {generating && activeFeature === 'chat' && (
              <p className="text-[11px] italic text-[var(--color-subtle)]">Thinking...</p>
            )}
          </div>

          <div className="flex gap-1.5">
            <Input
              aria-label="Ask AI assistant"
              placeholder="Ask about your vision board..."
              maxLength={1000}
              value={chatInput}
              onChange={(e) => setChatInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  handleSendChat();
                }
              }}
            />
            <IconButton
              label="Send message"
              variant="primary"
              disabled={generating || chatInput.trim().length < 2}
              onClick={handleSendChat}
            >
              <Send className="h-4 w-4" aria-hidden="true" />
            </IconButton>
          </div>
        </div>
      )}
    </div>
  );
}

export default EditorAiPanel;

import { useEffect, useMemo, useState } from 'react';
import { AlertTriangle, Check, Copy, ExternalLink, EyeOff, Globe, Save } from 'lucide-react';
import { Badge, Button, ConfirmDialog, Input, Modal, Spinner, Textarea } from '@/components/ui';
import { TYPOGRAPHY_PAIRINGS } from '@/features/templates/designPresets';
import {
  createBoardWebsiteRequest,
  getBoardWebsiteRequest,
  publishBoardWebsiteRequest,
  unpublishBoardWebsiteRequest,
  updateBoardWebsiteRequest,
} from '@/services/websiteService';
import { cn } from '@/utils/cn';
import {
  buildPublicWebsiteUrl,
  isSafeExternalUrl,
  WEBSITE_COLOR_SWATCHES,
} from './websiteConstants';
import { WebsiteImageNoteEditor } from './WebsiteImageNoteEditor';
import { WebsiteLayoutSelector } from './WebsiteLayoutSelector';
import { WebsiteLivePreview } from './WebsiteLivePreview';
import { WebsitePublishDialog } from './WebsitePublishDialog';
import { WebsiteSectionEditor } from './WebsiteSectionEditor';

const CONFIG_TABS = [
  { id: 'layout', label: 'Layout' },
  { id: 'content', label: 'Content' },
  { id: 'notes', label: 'Image Notes' },
  { id: 'style', label: 'Style' },
];

function serializeDraft(w) {
  if (!w) return '';
  return JSON.stringify({
    slug: w.slug,
    title: w.title,
    subtitle: w.subtitle,
    layout: w.layout,
    theme: w.theme,
    sections: w.sections,
    imageNotes: w.imageNotes,
  });
}

export function BoardWebsiteBuilder({ open, boardId, boardTitle, onClose, onNotify }) {
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [website, setWebsite] = useState(null);
  const [savedSig, setSavedSig] = useState('');
  const [content, setContent] = useState(null);
  const [activeTab, setActiveTab] = useState('layout');
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState('');
  const [publishDialogOpen, setPublishDialogOpen] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [unpublishing, setUnpublishing] = useState(false);
  const [discardConfirmOpen, setDiscardConfirmOpen] = useState(false);
  const [copiedUrl, setCopiedUrl] = useState(false);

  const isDirty = useMemo(
    () => Boolean(website && savedSig && serializeDraft(website) !== savedSig),
    [website, savedSig]
  );

  const hasInvalidLinks = useMemo(
    () =>
      (website?.imageNotes || []).some((n) => n.externalLink && !isSafeExternalUrl(n.externalLink)),
    [website?.imageNotes]
  );

  useEffect(() => {
    if (!open || !boardId) return undefined;
    const controller = new AbortController();
    let active = true;

    async function loadOrInit() {
      setLoading(true);
      setLoadError('');
      setSaveError('');
      try {
        let res = await getBoardWebsiteRequest(boardId, controller.signal);
        if (!res?.data?.website) {
          res = await createBoardWebsiteRequest(boardId, {});
        }
        if (!active) return;
        const w = res?.data?.website || null;
        setWebsite(w);
        setSavedSig(serializeDraft(w));
        setContent(res?.data?.content || null);
      } catch (err) {
        if (!active || err?.name === 'AbortError' || err?.name === 'CanceledError') return;
        setLoadError(err?.message || 'Could not load website configuration.');
      } finally {
        if (active) setLoading(false);
      }
    }

    loadOrInit();
    return () => {
      active = false;
      controller.abort();
    };
  }, [open, boardId]);

  const publicUrl = website?.slug ? buildPublicWebsiteUrl(website.slug) : '';
  const isPublished = website?.status === 'published';

  const patchWebsite = (patch) => {
    setWebsite((prev) => (prev ? { ...prev, ...patch } : prev));
    setSaveError('');
  };

  const patchTheme = (patch) => {
    setWebsite((prev) => (prev ? { ...prev, theme: { ...(prev.theme || {}), ...patch } } : prev));
    setSaveError('');
  };

  const handleSaveDraft = async () => {
    if (!website || saving || hasInvalidLinks) return false;
    setSaving(true);
    setSaveError('');
    try {
      const payload = {
        slug: website.slug,
        title: website.title,
        subtitle: website.subtitle,
        layout: website.layout,
        theme: {
          mode: website.theme?.mode || 'light',
          primaryColor: website.theme?.primaryColor || '#9A5B32',
          backgroundColor: website.theme?.backgroundColor || '#FAF8F5',
          fontPairing: website.theme?.fontPairing || 'studio-sans',
          heroImageElementId: website.theme?.heroImageElementId || null,
          heroImageAssetId: website.theme?.heroImageAssetId || null,
        },
        sections: (website.sections || []).map((s, idx) => ({
          id: s.id,
          type: s.type,
          enabled: Boolean(s.enabled),
          order: s.order ?? idx,
          title: s.title || '',
          description: s.description || '',
        })),
        imageNotes: (website.imageNotes || []).map((n) => ({
          id: n.id,
          elementId: n.elementId || '',
          assetId: n.assetId || null,
          title: n.title || '',
          description: n.description || '',
          relatedGoal: n.relatedGoal || '',
          externalLink: n.externalLink?.trim() ? n.externalLink.trim() : null,
          visible: n.visible !== false,
        })),
      };
      const res = await updateBoardWebsiteRequest(boardId, payload);
      const nextWebsite = res?.data?.website;
      setWebsite(nextWebsite);
      setSavedSig(serializeDraft(nextWebsite));
      setContent(res?.data?.content || content);
      onNotify?.('Website draft saved.');
      return true;
    } catch (err) {
      setSaveError(err?.message || 'Could not save website draft.');
      return false;
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmPublish = async () => {
    if (publishing) return;
    if (isDirty) {
      const ok = await handleSaveDraft();
      if (!ok) {
        setPublishDialogOpen(false);
        return;
      }
    }
    setPublishing(true);
    try {
      const res = await publishBoardWebsiteRequest(boardId);
      setWebsite(res?.data?.website);
      setSavedSig(serializeDraft(res?.data?.website));
      setContent(res?.data?.content || content);
      setPublishDialogOpen(false);
      onNotify?.('Website published and live!');
    } catch (err) {
      setSaveError(err?.message || 'Could not publish website.');
      setPublishDialogOpen(false);
    } finally {
      setPublishing(false);
    }
  };

  const handleUnpublish = async () => {
    if (unpublishing) return;
    setUnpublishing(true);
    try {
      const res = await unpublishBoardWebsiteRequest(boardId);
      setWebsite(res?.data?.website);
      setSavedSig(serializeDraft(res?.data?.website));
      setContent(res?.data?.content || content);
      onNotify?.('Website unpublished. Public access is now disabled.');
    } catch (err) {
      setSaveError(err?.message || 'Could not unpublish website.');
    } finally {
      setUnpublishing(false);
    }
  };

  const handleCopyUrl = async () => {
    if (!publicUrl) return;
    try {
      await navigator.clipboard.writeText(publicUrl);
      setCopiedUrl(true);
      onNotify?.('Copied public website URL.');
      setTimeout(() => setCopiedUrl(false), 1800);
    } catch {
      onNotify?.('Could not copy URL automatically.', true);
    }
  };

  const requestClose = () => {
    if (isDirty) setDiscardConfirmOpen(true);
    else onClose?.();
  };

  const footer = (
    <div className="flex flex-wrap items-center justify-between gap-2">
      <div className="flex flex-wrap items-center gap-2">
        {website && (
          <Badge variant={isPublished ? 'success' : 'neutral'} size="sm">
            {isPublished ? 'Published' : 'Draft'}
          </Badge>
        )}
        {isPublished && publicUrl && (
          <>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              leftIcon={
                copiedUrl ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />
              }
              onClick={handleCopyUrl}
            >
              {copiedUrl ? 'Copied!' : 'Copy URL'}
            </Button>
            <a
              href={`/site/${encodeURIComponent(website.slug)}`}
              target="_blank"
              rel="noopener noreferrer"
              className="vc-focus-ring inline-flex items-center gap-1 rounded-[var(--radius-sm)] px-2 py-1 text-xs font-semibold text-[var(--color-accent)] hover:underline"
            >
              <span>Open live site</span>
              <ExternalLink className="h-3 w-3" aria-hidden="true" />
            </a>
          </>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <Button type="button" variant="ghost" size="sm" onClick={requestClose}>
          Close
        </Button>
        {website && (
          <>
            <Button
              type="button"
              variant="secondary"
              size="sm"
              loading={saving}
              disabled={hasInvalidLinks || !website.title?.trim()}
              leftIcon={<Save className="h-3.5 w-3.5" />}
              onClick={handleSaveDraft}
            >
              Save draft
            </Button>
            {isPublished ? (
              <Button
                type="button"
                variant="danger"
                size="sm"
                loading={unpublishing}
                leftIcon={<EyeOff className="h-3.5 w-3.5" />}
                onClick={handleUnpublish}
              >
                Unpublish
              </Button>
            ) : (
              <Button
                type="button"
                variant="primary"
                size="sm"
                disabled={hasInvalidLinks || !website.title?.trim()}
                leftIcon={<Globe className="h-3.5 w-3.5" />}
                onClick={() => setPublishDialogOpen(true)}
              >
                Publish
              </Button>
            )}
          </>
        )}
      </div>
    </div>
  );

  return (
    <>
      <Modal
        open={open}
        onClose={requestClose}
        size="xl"
        title="Convert to Website"
        description={`Turn "${boardTitle || 'your board'}" into a standalone, responsive mini-website. Your original board is never modified.`}
        footer={footer}
      >
        {loading ? (
          <div className="flex min-h-[320px] items-center justify-center">
            <Spinner size="lg" tone="accent" label="Loading website builder" />
          </div>
        ) : loadError ? (
          <div
            role="alert"
            className="flex items-start gap-2.5 rounded-[var(--radius-xl)] border border-[var(--color-error-border)] bg-[var(--color-error-bg)] p-5 text-sm text-[var(--color-error)]"
          >
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{loadError}</span>
          </div>
        ) : website ? (
          <div className="grid gap-5 lg:grid-cols-12">
            {/* Left: Configuration */}
            <div className="space-y-4 lg:col-span-5">
              <div
                role="tablist"
                aria-label="Website configuration tabs"
                className="grid grid-cols-4 gap-1 rounded-[var(--radius-lg)] bg-[var(--color-canvas)] p-1"
              >
                {CONFIG_TABS.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    role="tab"
                    aria-selected={activeTab === t.id}
                    onClick={() => setActiveTab(t.id)}
                    className={cn(
                      'vc-focus-ring cursor-pointer rounded-[var(--radius-md)] py-1.5 text-[11px] font-semibold transition',
                      activeTab === t.id
                        ? 'bg-[var(--color-surface)] text-[var(--color-ink)] shadow-2xs'
                        : 'text-[var(--color-muted)] hover:text-[var(--color-ink)]'
                    )}
                  >
                    {t.label}
                  </button>
                ))}
              </div>

              {saveError && (
                <p
                  role="alert"
                  className="rounded-[var(--radius-md)] border border-[var(--color-error-border)] bg-[var(--color-error-bg)] px-3 py-2 text-xs text-[var(--color-error)]"
                >
                  {saveError}
                </p>
              )}

              <div className="max-h-[460px] space-y-4 overflow-y-auto pr-1">
                {activeTab === 'layout' && (
                  <div className="space-y-4">
                    <Input
                      label="Website title"
                      maxLength={120}
                      value={website.title}
                      onChange={(e) => patchWebsite({ title: e.target.value })}
                    />
                    <Textarea
                      label="Subtitle / intro"
                      rows={2}
                      maxLength={300}
                      value={website.subtitle}
                      onChange={(e) => patchWebsite({ subtitle: e.target.value })}
                    />
                    <Input
                      label="Public URL slug"
                      maxLength={64}
                      helperText={`/site/${website.slug || ''}`}
                      value={website.slug}
                      onChange={(e) =>
                        patchWebsite({
                          slug: e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ''),
                        })
                      }
                    />
                    <div className="space-y-1.5">
                      <span className="text-xs font-bold text-[var(--color-ink)] uppercase">
                        Layout structure
                      </span>
                      <WebsiteLayoutSelector
                        value={website.layout}
                        onChange={(layout) => patchWebsite({ layout })}
                      />
                    </div>
                  </div>
                )}

                {activeTab === 'content' && (
                  <WebsiteSectionEditor
                    sections={website.sections}
                    onChange={(sections) => patchWebsite({ sections })}
                  />
                )}

                {activeTab === 'notes' && (
                  <WebsiteImageNoteEditor
                    gallery={content?.gallery || []}
                    imageNotes={website.imageNotes || []}
                    onChange={(imageNotes) => patchWebsite({ imageNotes })}
                  />
                )}

                {activeTab === 'style' && (
                  <div className="space-y-4">
                    <div className="space-y-1.5">
                      <span className="text-xs font-bold text-[var(--color-ink)] uppercase">
                        Appearance mode
                      </span>
                      <div className="grid grid-cols-2 gap-2">
                        {['light', 'dark'].map((mode) => (
                          <button
                            key={mode}
                            type="button"
                            aria-pressed={(website.theme?.mode || 'light') === mode}
                            onClick={() => patchTheme({ mode })}
                            className={cn(
                              'vc-focus-ring cursor-pointer rounded-[var(--radius-md)] border py-2 text-xs font-semibold capitalize transition',
                              (website.theme?.mode || 'light') === mode
                                ? 'border-[var(--color-accent)] bg-[var(--color-accent-soft)] text-[var(--color-accent)]'
                                : 'border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-muted)]'
                            )}
                          >
                            {mode}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <span className="text-xs font-bold text-[var(--color-ink)] uppercase">
                        Accent &amp; surface palette
                      </span>
                      <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3">
                        {WEBSITE_COLOR_SWATCHES.map((sw) => (
                          <button
                            key={sw.name}
                            type="button"
                            onClick={() =>
                              patchTheme({ primaryColor: sw.primary, backgroundColor: sw.bg })
                            }
                            className="vc-focus-ring flex cursor-pointer items-center gap-2 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] p-2 text-left text-[11px] font-semibold text-[var(--color-ink)] hover:border-[var(--color-border-strong)]"
                          >
                            <span
                              className="h-4 w-4 shrink-0 rounded-full"
                              style={{ backgroundColor: sw.primary }}
                              aria-hidden="true"
                            />
                            <span className="truncate">{sw.name}</span>
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <span className="text-xs font-bold text-[var(--color-ink)] uppercase">
                        Typography pairing
                      </span>
                      <div className="grid grid-cols-2 gap-1.5">
                        {TYPOGRAPHY_PAIRINGS.map((pair) => (
                          <button
                            key={pair.id}
                            type="button"
                            aria-pressed={website.theme?.fontPairing === pair.id}
                            onClick={() => patchTheme({ fontPairing: pair.id })}
                            className={cn(
                              'vc-focus-ring cursor-pointer rounded-[var(--radius-md)] border px-2.5 py-2 text-left text-xs font-semibold transition',
                              website.theme?.fontPairing === pair.id
                                ? 'border-[var(--color-accent)] bg-[var(--color-accent-soft)] text-[var(--color-accent)]'
                                : 'border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-ink)]'
                            )}
                          >
                            {pair.name}
                          </button>
                        ))}
                      </div>
                    </div>

                    {content?.gallery?.length > 0 && (
                      <div className="space-y-1.5">
                        <span className="text-xs font-bold text-[var(--color-ink)] uppercase">
                          Hero image
                        </span>
                        <div className="grid grid-cols-4 gap-1.5">
                          {content.gallery.map((img) => {
                            const selected = website.theme?.heroImageElementId === img.elementId;
                            return (
                              <button
                                key={img.elementId}
                                type="button"
                                aria-label={`Select hero image ${img.alt || ''}`}
                                aria-pressed={selected}
                                onClick={() => patchTheme({ heroImageElementId: img.elementId })}
                                className={cn(
                                  'vc-focus-ring aspect-square cursor-pointer overflow-hidden rounded-lg border-2',
                                  selected
                                    ? 'border-[var(--color-accent)]'
                                    : 'border-transparent opacity-80 hover:opacity-100'
                                )}
                              >
                                <img
                                  src={img.url}
                                  alt={img.alt || 'Hero option'}
                                  className="h-full w-full object-cover"
                                />
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>

            {/* Right: Live Preview */}
            <div className="lg:col-span-7">
              <WebsiteLivePreview website={website} content={content} />
            </div>
          </div>
        ) : null}
      </Modal>

      <WebsitePublishDialog
        open={publishDialogOpen}
        publicUrl={publicUrl}
        publishing={publishing}
        onClose={() => setPublishDialogOpen(false)}
        onConfirm={handleConfirmPublish}
      />

      <ConfirmDialog
        open={discardConfirmOpen}
        onClose={() => setDiscardConfirmOpen(false)}
        onConfirm={() => {
          setDiscardConfirmOpen(false);
          onClose?.();
        }}
        title="Discard unsaved website changes?"
        description="You have unsaved edits to this website configuration. Closing now will discard them."
        confirmLabel="Discard & close"
      />
    </>
  );
}

export default BoardWebsiteBuilder;

import { useEffect, useState } from 'react';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import { motion } from 'framer-motion';
import { Eye, LayoutTemplate, Pencil, Plus, Sparkles, Trash2 } from 'lucide-react';
import {
  Badge,
  Button,
  Card,
  ConfirmDialog,
  EmptyState,
  ErrorState,
  IconButton,
  Pagination,
  SearchInput,
  Select,
  Skeleton,
  Tabs,
} from '@/components/ui';
import {
  SaveAsTemplateModal,
  TEMPLATE_CATEGORY_OPTIONS,
} from '@/features/templates/SaveAsTemplateModal';
import { TemplatePreviewCanvas } from '@/features/templates/TemplatePreviewCanvas';
import { TemplatePreviewModal } from '@/features/templates/TemplatePreviewModal';
import { FeatureOnboardingTip } from '@/features/onboarding/FeatureOnboardingTip';
import { UseTemplateModal } from '@/features/templates/UseTemplateModal';
import {
  createBoardFromTemplate,
  deletePersonalTemplate,
  fetchPersonalTemplates,
  fetchSystemTemplates,
  updatePersonalTemplate,
} from '@/store/slices/templatesSlice';
import { useNotification } from '@/hooks/useNotification';
import { PAGE_TRANSITION } from '@/constants/motion';

const SORT_OPTIONS = [
  { value: 'featured', label: 'Featured first' },
  { value: 'newest', label: 'Newest' },
  { value: 'alpha_asc', label: 'Alphabetical (A–Z)' },
  { value: 'alpha_desc', label: 'Alphabetical (Z–A)' },
];

export function TemplatesPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const location = useLocation();
  const navigate = useNavigate();
  const dispatch = useDispatch();
  const notification = useNotification();

  const user = useSelector((state) => state.auth.user);
  const {
    systemItems,
    categories,
    systemPagination,
    mineItems,
    minePagination,
    loadingSystem,
    loadingMine,
    mutating,
    systemError,
    mineError,
  } = useSelector((state) => state.templates);

  const initialTab = location.pathname.endsWith('/mine')
    ? 'mine'
    : searchParams.get('tab') || 'system';
  const [activeTab, setActiveTab] = useState(initialTab);

  const category = searchParams.get('category') || '';
  const urlSearch = searchParams.get('search') || '';
  const sort = searchParams.get('sort') || 'featured';
  const featuredOnly = searchParams.get('featured') === 'true';
  const page = Number.parseInt(searchParams.get('page') || '1', 10) || 1;

  const [searchDraft, setSearchDraft] = useState(urlSearch);
  const [previewTemplate, setPreviewTemplate] = useState(null);
  const [useTarget, setUseTarget] = useState(null);
  const [editTarget, setEditTarget] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const defaultTargetYear = user?.preferences?.defaultTargetYear || 2027;

  useEffect(() => {
    setActiveTab(
      location.pathname.endsWith('/mine') ? 'mine' : searchParams.get('tab') || 'system'
    );
  }, [location.pathname, searchParams]);

  useEffect(() => {
    setSearchDraft(urlSearch);
  }, [urlSearch]);

  useEffect(() => {
    const trimmed = searchDraft.trim();
    if (trimmed === urlSearch) return undefined;
    const timer = setTimeout(() => {
      const next = new URLSearchParams(searchParams);
      if (trimmed) next.set('search', trimmed);
      else next.delete('search');
      next.set('page', '1');
      setSearchParams(next, { replace: true });
    }, 250);
    return () => clearTimeout(timer);
  }, [searchDraft, urlSearch, searchParams, setSearchParams]);

  useEffect(() => {
    if (activeTab === 'system') {
      const promise = dispatch(
        fetchSystemTemplates({
          page,
          limit: 12,
          category: category || undefined,
          search: urlSearch || undefined,
          featured: featuredOnly ? 'true' : undefined,
          sort,
        })
      );
      return () => promise.abort();
    }
    const promise = dispatch(
      fetchPersonalTemplates({
        page,
        limit: 12,
        category: category || undefined,
        search: urlSearch || undefined,
        sort: sort === 'featured' ? 'newest' : sort,
      })
    );
    return () => promise.abort();
  }, [dispatch, activeTab, page, category, urlSearch, featuredOnly, sort]);

  const updateParam = (key, value) => {
    const next = new URLSearchParams(searchParams);
    if (value) next.set(key, String(value));
    else next.delete(key);
    if (key !== 'page') next.set('page', '1');
    setSearchParams(next, { replace: true });
  };

  const handleTabChange = (nextTab) => {
    setActiveTab(nextTab);
    if (nextTab === 'mine') navigate('/templates/mine');
    else navigate('/templates');
  };

  const handleCreateFromTemplate = async (payload) => {
    const result = await dispatch(createBoardFromTemplate(payload));
    if (createBoardFromTemplate.fulfilled.match(result)) {
      setUseTarget(null);
      setPreviewTemplate(null);
      notification.success(`Created "${result.payload.title}".`, 'Board ready');
      navigate(`/boards/${result.payload._id}/editor`);
      return {};
    }
    return { error: result.payload?.message || 'Unable to create board from template.' };
  };

  const handleEditPersonal = async (payload) => {
    if (!editTarget) return {};
    const result = await dispatch(updatePersonalTemplate({ templateId: editTarget.id, payload }));
    if (updatePersonalTemplate.fulfilled.match(result)) {
      setEditTarget(null);
      notification.success('Personal template updated.', 'Saved');
      return {};
    }
    return { error: result.payload?.message || 'Unable to update template.' };
  };

  const handleConfirmDeletePersonal = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    const result = await dispatch(deletePersonalTemplate(deleteTarget.id));
    setDeleting(false);
    const name = deleteTarget.name;
    setDeleteTarget(null);
    if (deletePersonalTemplate.fulfilled.match(result)) {
      notification.info(
        `Deleted "${name}". Previously created boards remain intact.`,
        'Template deleted'
      );
    } else {
      notification.error(result.payload?.message || 'Failed to delete template.');
    }
  };

  const items = activeTab === 'system' ? systemItems : mineItems;
  const pagination = activeTab === 'system' ? systemPagination : minePagination;
  const loading = activeTab === 'system' ? loadingSystem : loadingMine;
  const error = activeTab === 'system' ? systemError : mineError;
  const availableCategories = categories.length > 0 ? categories : TEMPLATE_CATEGORY_OPTIONS;
  const hasFilters = Boolean(category || urlSearch || featuredOnly);

  return (
    <motion.div {...PAGE_TRANSITION} className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="vc-font-display text-4xl leading-tight text-[var(--color-ink)] sm:text-5xl">
            Templates
          </h1>
          <p className="mt-1 text-sm text-[var(--color-muted)]">
            Start from 18 curated layouts across 12 categories or reuse your own saved designs.
          </p>
        </div>

        <div data-onboarding-target="templates-source">
          <Tabs
            ariaLabel="Template source"
            activeTab={activeTab}
            onChange={handleTabChange}
            tabs={[
              { id: 'system', label: 'Starter Gallery' },
              { id: 'mine', label: 'My Templates' },
            ]}
          />
        </div>
      </div>

      <FeatureOnboardingTip
        onboardingKey="templates"
        target="templates-source"
        title="Start faster with templates"
        description="Explore 18 curated layouts across 12 categories or reuse templates you saved yourself."
        icon={Sparkles}
      />

      {/* Filters */}
      <div className="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
        <SearchInput
          value={searchDraft}
          onChange={(e) => setSearchDraft(e.target.value)}
          onClear={() => setSearchDraft('')}
          placeholder="Search templates or tags..."
          className="w-full xl:max-w-xs"
        />

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="w-52">
            <Select
              aria-label="Filter by category"
              value={category}
              onChange={(e) => updateParam('category', e.target.value)}
              options={[
                { value: '', label: 'All categories' },
                ...availableCategories.map((c) => ({ value: c, label: c })),
              ]}
            />
          </div>

          {activeTab === 'system' && (
            <Button
              type="button"
              variant={featuredOnly ? 'accent' : 'secondary'}
              size="sm"
              leftIcon={<Sparkles className="h-3.5 w-3.5" />}
              onClick={() => updateParam('featured', featuredOnly ? '' : 'true')}
            >
              Featured
            </Button>
          )}

          <div className="w-44">
            <Select
              aria-label="Sort templates"
              value={sort}
              onChange={(e) => updateParam('sort', e.target.value)}
              options={SORT_OPTIONS}
            />
          </div>

          {hasFilters && (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                setSearchDraft('');
                setSearchParams({}, { replace: true });
              }}
            >
              Clear
            </Button>
          )}
        </div>
      </div>

      {/* Content */}
      {error ? (
        <ErrorState
          title="Could not load templates"
          message={error}
          onRetry={() =>
            activeTab === 'system'
              ? dispatch(fetchSystemTemplates({ page, limit: 12 }))
              : dispatch(fetchPersonalTemplates({ page, limit: 12 }))
          }
        />
      ) : loading && items.length === 0 ? (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {[0, 1, 2, 3, 4, 5].map((idx) => (
            <Card key={idx} className="overflow-hidden">
              <Skeleton className="aspect-[4/3] w-full rounded-none" />
              <div className="space-y-2 p-4">
                <Skeleton className="h-4 w-1/2" />
                <Skeleton className="h-3 w-full" />
              </div>
            </Card>
          ))}
        </div>
      ) : items.length === 0 ? (
        activeTab === 'mine' && !hasFilters ? (
          <EmptyState
            icon={<LayoutTemplate className="h-6 w-6" />}
            title="No personal templates yet"
            description="Open any board in the editor and choose “Save as template” to build your private reusable collection."
            actionLabel="Browse starter gallery"
            onAction={() => handleTabChange('system')}
          />
        ) : (
          <EmptyState
            icon={<LayoutTemplate className="h-6 w-6" />}
            title="No templates match your filters"
            description="Try clearing your search or selecting another category."
            actionLabel="Clear filters"
            onAction={() => {
              setSearchDraft('');
              setSearchParams({}, { replace: true });
            }}
          />
        )
      ) : (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((tpl) => (
            <Card key={tpl.id} interactive className="flex flex-col overflow-hidden">
              <button
                type="button"
                onClick={() => setPreviewTemplate(tpl)}
                aria-label={`Preview ${tpl.name}`}
                className="vc-focus-ring block w-full cursor-pointer border-b border-[var(--color-border)]"
              >
                <TemplatePreviewCanvas
                  canvasSize={tpl.canvasSize}
                  previewElements={tpl.previewElements}
                />
              </button>

              <div className="flex flex-1 flex-col p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <Badge variant="neutral" size="sm">
                    {tpl.category}
                  </Badge>
                  <div className="flex items-center gap-1.5">
                    {tpl.isFeatured && (
                      <Badge variant="accent" size="sm">
                        Featured
                      </Badge>
                    )}
                    <span className="text-[11px] text-[var(--color-subtle)]">
                      {tpl.elementCount} items
                    </span>
                  </div>
                </div>

                <h2 className="mt-2.5 text-base font-bold text-[var(--color-ink)]">{tpl.name}</h2>
                <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-[var(--color-muted)]">
                  {tpl.description || 'Editable vision board starter layout.'}
                </p>

                <div className="mt-3 flex items-center gap-1.5">
                  {(tpl.colorPalette || []).slice(0, 4).map((hex, i) => (
                    <span
                      key={`${tpl.id}-${hex}-${i}`}
                      className="h-3.5 w-3.5 rounded-full border border-[var(--color-border-strong)]"
                      style={{ backgroundColor: hex }}
                    />
                  ))}
                  <span className="ml-auto text-[10px] font-medium text-[var(--color-subtle)]">
                    {tpl.layoutType}
                  </span>
                </div>

                <div className="mt-auto flex flex-col gap-2 border-t border-[var(--color-border)] pt-3.5">
                  <div className="flex items-center gap-2">
                    <Button
                      type="button"
                      variant="secondary"
                      size="sm"
                      leftIcon={<Eye className="h-3.5 w-3.5" />}
                      onClick={() => setPreviewTemplate(tpl)}
                    >
                      Preview
                    </Button>
                    <Button
                      type="button"
                      variant="primary"
                      size="sm"
                      className="min-w-0 flex-1"
                      leftIcon={<Plus className="h-3.5 w-3.5" />}
                      onClick={() => setUseTarget(tpl)}
                    >
                      <span className="truncate">Use template</span>
                    </Button>
                  </div>
                  {activeTab === 'mine' && (
                    <div className="flex items-center justify-end gap-1 border-t border-[var(--color-border)]/70 pt-2">
                      <IconButton
                        label={`Edit ${tpl.name}`}
                        size="sm"
                        onClick={() => setEditTarget(tpl)}
                      >
                        <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                      </IconButton>
                      <IconButton
                        label={`Delete ${tpl.name}`}
                        size="sm"
                        onClick={() => setDeleteTarget(tpl)}
                      >
                        <Trash2
                          className="h-3.5 w-3.5 text-[var(--color-danger)]"
                          aria-hidden="true"
                        />
                      </IconButton>
                    </div>
                  )}
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}

      {pagination.totalPages > 1 && (
        <div className="flex flex-col items-center justify-between gap-3 pt-2 sm:flex-row">
          <p className="text-xs text-[var(--color-muted)]">
            Page {pagination.page} of {pagination.totalPages} ({pagination.totalItems} templates)
          </p>
          <Pagination
            page={pagination.page}
            totalPages={pagination.totalPages}
            onPageChange={(nextPage) => updateParam('page', nextPage)}
          />
        </div>
      )}

      <TemplatePreviewModal
        open={Boolean(previewTemplate)}
        template={previewTemplate}
        actionLabel="Use template"
        onClose={() => setPreviewTemplate(null)}
        onUseTemplate={(tpl) => {
          setPreviewTemplate(null);
          setUseTarget(tpl);
        }}
      />

      <UseTemplateModal
        open={Boolean(useTarget)}
        template={useTarget}
        defaultTargetYear={defaultTargetYear}
        loading={mutating}
        onClose={() => setUseTarget(null)}
        onSubmit={handleCreateFromTemplate}
      />

      <SaveAsTemplateModal
        open={Boolean(editTarget)}
        mode="edit"
        initialTemplate={editTarget}
        loading={mutating}
        onClose={() => setEditTarget(null)}
        onSubmit={handleEditPersonal}
      />

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDeletePersonal}
        loading={deleting}
        title="Delete personal template?"
        description={`"${deleteTarget?.name}" will be removed from My Templates. Any boards already created from it will remain untouched.`}
        confirmLabel="Delete template"
      />
    </motion.div>
  );
}

export default TemplatesPage;

import { useEffect, useState } from 'react';
import { LayoutTemplate } from 'lucide-react';
import { Badge, Button, Skeleton, Tabs } from '@/components/ui';
import { TemplatePreviewCanvas } from '@/features/templates/TemplatePreviewCanvas';
import {
  getTemplateByIdRequest,
  listPersonalTemplatesRequest,
  listSystemTemplatesRequest,
} from '@/services/templateService';

export function EditorTemplatesPanel({ onSelectTemplate, onOpenSaveAsTemplate }) {
  const [tab, setTab] = useState('system');
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(false);
  const [busyId, setBusyId] = useState(null);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    const req =
      tab === 'system'
        ? listSystemTemplatesRequest({ limit: 18 }, controller.signal)
        : listPersonalTemplatesRequest({ limit: 18 }, controller.signal);

    req
      .then((res) => setItems(res.data?.items || []))
      .catch(() => {})
      .finally(() => setLoading(false));

    return () => controller.abort();
  }, [tab]);

  const handleChoose = async (summary) => {
    setBusyId(summary.id);
    try {
      const res = await getTemplateByIdRequest(summary.id);
      if (res.data?.template) {
        onSelectTemplate?.(res.data.template);
      }
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-4">
      <div className="space-y-1">
        <h2 className="text-sm font-bold text-[var(--color-ink)]">Templates</h2>
        <p className="text-xs text-[var(--color-muted)]">
          Apply a starter or saved layout (replace or append).
        </p>
      </div>

      <Button
        type="button"
        variant="secondary"
        size="sm"
        className="w-full"
        leftIcon={<LayoutTemplate className="h-3.5 w-3.5" />}
        onClick={onOpenSaveAsTemplate}
      >
        Save board as template
      </Button>

      <Tabs
        ariaLabel="Template source"
        activeTab={tab}
        onChange={setTab}
        tabs={[
          { id: 'system', label: 'Starters' },
          { id: 'mine', label: 'Mine' },
        ]}
      />

      {loading ? (
        <div className="space-y-2.5">
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="h-28 w-full rounded-[var(--radius-lg)]" />
          ))}
        </div>
      ) : items.length === 0 ? (
        <p className="rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-canvas)] p-3 text-xs text-[var(--color-muted)]">
          {tab === 'mine'
            ? 'No saved personal templates yet. Use “Save board as template” above.'
            : 'No templates available.'}
        </p>
      ) : (
        <ul className="space-y-2.5">
          {items.map((tpl) => (
            <li
              key={tpl.id}
              className="overflow-hidden rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-canvas)]"
            >
              <button
                type="button"
                disabled={busyId === tpl.id}
                onClick={() => handleChoose(tpl)}
                className="vc-focus-ring block w-full cursor-pointer text-left transition hover:opacity-90 disabled:opacity-60"
              >
                <TemplatePreviewCanvas
                  canvasSize={tpl.canvasSize}
                  previewElements={tpl.previewElements}
                />
                <div className="flex items-center justify-between gap-2 p-2.5">
                  <span className="truncate text-xs font-semibold text-[var(--color-ink)]">
                    {tpl.name}
                  </span>
                  <Badge variant="neutral" size="sm">
                    {tpl.elementCount}
                  </Badge>
                </div>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export default EditorTemplatesPanel;

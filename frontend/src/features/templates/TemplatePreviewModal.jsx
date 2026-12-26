import { Badge, Button, Modal } from '@/components/ui';
import { TemplatePreviewCanvas } from './TemplatePreviewCanvas';

export function TemplatePreviewModal({
  open,
  template,
  actionLabel = 'Use template',
  loading = false,
  onClose,
  onUseTemplate,
}) {
  if (!template) return null;

  const canvasSize = template.canvasSize || {
    width: template.canvasSettings?.width || 1600,
    height: template.canvasSettings?.height || 1200,
    backgroundColor: template.canvasSettings?.backgroundColor || '#F7F5F0',
  };

  const previewElements =
    template.previewElements ||
    (template.elements || []).map((el) => ({
      id: el.id,
      type: el.type,
      x: el.x,
      y: el.y,
      width: el.width,
      height: el.height,
      rotation: el.rotation || 0,
      zIndex: el.zIndex || 0,
      backgroundColor: el.styles?.backgroundColor || 'transparent',
      borderRadius: el.styles?.borderRadius || 0,
      color: el.styles?.color || '#1C1917',
      text: el.type === 'text' ? String(el.content?.text || '').slice(0, 36) : '',
      fontSize: el.styles?.fontSize || 24,
      stickerKey: el.content?.stickerKey || null,
      shapeKind: el.content?.shapeKind || null,
    }));

  return (
    <Modal
      open={open}
      onClose={onClose}
      size="xl"
      title={template.name}
      description={`${template.category} · ${template.layoutType || 'Custom layout'} · ${canvasSize.width}×${canvasSize.height} px`}
      footer={
        <div className="flex items-center justify-end gap-2.5">
          <Button type="button" variant="ghost" onClick={onClose}>
            Close
          </Button>
          <Button
            type="button"
            variant="primary"
            loading={loading}
            onClick={() => onUseTemplate?.(template)}
          >
            {actionLabel}
          </Button>
        </div>
      }
    >
      <div className="grid gap-6 md:grid-cols-12">
        <div className="overflow-hidden rounded-[var(--radius-xl)] border border-[var(--color-border)] shadow-[var(--shadow-sm)] md:col-span-8">
          <TemplatePreviewCanvas canvasSize={canvasSize} previewElements={previewElements} />
        </div>

        <div className="space-y-4 md:col-span-4">
          <div className="flex flex-wrap gap-1.5">
            <Badge variant="accent" size="sm">
              {template.category}
            </Badge>
            {template.isFeatured && (
              <Badge variant="success" size="sm">
                Featured
              </Badge>
            )}
            {!template.isSystem && (
              <Badge variant="info" size="sm">
                Personal
              </Badge>
            )}
          </div>

          <p className="text-sm leading-relaxed text-[var(--color-muted)]">
            {template.description || 'Editable starter layout ready for your own photos and goals.'}
          </p>

          <div className="space-y-1.5">
            <p className="text-xs font-semibold text-[var(--color-ink-secondary)]">Color palette</p>
            <div className="flex gap-2">
              {(template.colorPalette || []).map((hex, i) => (
                <span
                  key={`${hex}-${i}`}
                  title={hex}
                  className="h-7 w-7 rounded-full border border-[var(--color-border-strong)]"
                  style={{ backgroundColor: hex }}
                />
              ))}
            </div>
          </div>

          <div className="space-y-1 text-xs text-[var(--color-muted)]">
            <p className="font-semibold text-[var(--color-ink-secondary)]">Typography</p>
            <p>Heading: {template.typography?.headingFont || 'Poppins'}</p>
            <p>Body: {template.typography?.bodyFont || 'Poppins'}</p>
          </div>

          {template.tags?.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {template.tags.map((tag) => (
                <span
                  key={tag}
                  className="rounded-full bg-[var(--color-canvas)] px-2.5 py-0.5 text-[11px] font-medium text-[var(--color-muted)]"
                >
                  #{tag}
                </span>
              ))}
            </div>
          )}

          <p className="rounded-[var(--radius-md)] bg-[var(--color-canvas)] p-3 text-[11px] leading-relaxed text-[var(--color-muted)]">
            Contains {template.elementCount ?? previewElements.length} editable elements. Photo
            slots are placeholders you can fill straight from your Media Library.
          </p>
        </div>
      </div>
    </Modal>
  );
}

export default TemplatePreviewModal;

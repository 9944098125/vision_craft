import {
  DndContext,
  KeyboardSensor,
  PointerSensor,
  closestCenter,
  useSensor,
  useSensors,
} from '@dnd-kit/core';
import {
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { ArrowDown, ArrowUp, Eye, EyeOff, GripVertical, Lock, Trash2, Unlock } from 'lucide-react';
import { IconButton } from '@/components/ui';
import { cn } from '@/utils/cn';
import { stripHtmlToPlainText } from './richTextUtils';

function SortableLayerItem({
  element,
  selected,
  label,
  onSelectElement,
  onMoveLayer,
  onToggleHidden,
  onToggleLock,
  onDeleteElement,
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: element.id,
  });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    zIndex: isDragging ? 20 : undefined,
  };

  return (
    <li
      ref={setNodeRef}
      style={style}
      className={cn(
        'flex flex-col gap-1.5 rounded-[var(--radius-md)] border px-2 py-2 text-xs transition-colors',
        selected
          ? 'border-[var(--color-accent)] bg-[var(--color-accent-soft)]/60'
          : 'border-[var(--color-border)] bg-[var(--color-canvas)]',
        isDragging && 'opacity-90 shadow-[var(--shadow-md)] ring-2 ring-[var(--color-accent)]/35'
      )}
    >
      <div className="flex items-center gap-1.5">
        <button
          type="button"
          aria-label={`Drag to reorder ${label}`}
          title="Drag to reorder"
          className="vc-focus-ring flex h-6 w-6 shrink-0 cursor-grab touch-none items-center justify-center rounded text-[var(--color-subtle)] hover:bg-[var(--color-primary-soft)] hover:text-[var(--color-ink)] active:cursor-grabbing"
          {...attributes}
          {...listeners}
        >
          <GripVertical className="h-3.5 w-3.5" aria-hidden="true" />
        </button>

        <button
          type="button"
          onClick={() => onSelectElement(element.id)}
          className="min-w-0 flex-1 cursor-pointer truncate text-left font-semibold text-[var(--color-ink)]"
        >
          {label}
        </button>
      </div>

      <div className="flex items-center justify-end gap-0.5">
        <IconButton
          label={`Bring ${label} forward`}
          size="sm"
          onClick={() => onMoveLayer(element.id, 'forward')}
        >
          <ArrowUp className="h-3 w-3" aria-hidden="true" />
        </IconButton>
        <IconButton
          label={`Send ${label} backward`}
          size="sm"
          onClick={() => onMoveLayer(element.id, 'backward')}
        >
          <ArrowDown className="h-3 w-3" aria-hidden="true" />
        </IconButton>
        <IconButton
          label={element.hidden ? `Show ${label}` : `Hide ${label}`}
          size="sm"
          onClick={() => onToggleHidden(element)}
        >
          {element.hidden ? (
            <EyeOff className="h-3 w-3" aria-hidden="true" />
          ) : (
            <Eye className="h-3 w-3" aria-hidden="true" />
          )}
        </IconButton>
        <IconButton
          label={element.locked ? `Unlock ${label}` : `Lock ${label}`}
          size="sm"
          onClick={() => onToggleLock(element)}
        >
          {element.locked ? (
            <Lock className="h-3 w-3" aria-hidden="true" />
          ) : (
            <Unlock className="h-3 w-3" aria-hidden="true" />
          )}
        </IconButton>
        <IconButton label={`Delete ${label}`} size="sm" onClick={() => onDeleteElement(element.id)}>
          <Trash2 className="h-3 w-3 text-[var(--color-danger)]" aria-hidden="true" />
        </IconButton>
      </div>
    </li>
  );
}

export function EditorLayersPanel({
  elements = [],
  selectedIds = [],
  onSelectElement,
  onMoveLayer,
  onReorderLayerIndex,
  onToggleHidden,
  onToggleLock,
  onDeleteElement,
}) {
  const orderedLayers = [...elements].sort((a, b) => (b.zIndex ?? 0) - (a.zIndex ?? 0));

  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: { distance: 4 },
    }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    })
  );

  const handleDragEnd = (event) => {
    const { active, over } = event;
    if (!over || active.id === over.id) return;

    const fromDisplayIdx = orderedLayers.findIndex((el) => el.id === active.id);
    const toDisplayIdx = orderedLayers.findIndex((el) => el.id === over.id);
    if (fromDisplayIdx === -1 || toDisplayIdx === -1) return;

    // Display list is descending (top/front first); store zIndex list is ascending (bottom/back first)
    const maxIdx = orderedLayers.length - 1;
    onReorderLayerIndex?.(maxIdx - fromDisplayIdx, maxIdx - toDisplayIdx);
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-sm font-bold text-[var(--color-ink)]">
          Layers ({orderedLayers.length})
        </h2>
        {orderedLayers.length > 1 && (
          <span className="text-[10px] text-[var(--color-subtle)]">Drag to reorder</span>
        )}
      </div>

      {orderedLayers.length === 0 ? (
        <p className="rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-canvas)] p-3 text-xs text-[var(--color-muted)]">
          Add images, text, shapes, or stickers to manage stacking order here.
        </p>
      ) : (
        <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
          <SortableContext
            items={orderedLayers.map((el) => el.id)}
            strategy={verticalListSortingStrategy}
          >
            <ul className="space-y-1.5">
              {orderedLayers.map((el) => {
                const label =
                  el.metadata?.label ||
                  (el.type === 'text'
                    ? (stripHtmlToPlainText(el.content?.text || '') || 'Text').slice(0, 20)
                    : el.type);
                return (
                  <SortableLayerItem
                    key={el.id}
                    element={el}
                    selected={selectedIds.includes(el.id)}
                    label={label}
                    onSelectElement={onSelectElement}
                    onMoveLayer={onMoveLayer}
                    onToggleHidden={onToggleHidden}
                    onToggleLock={onToggleLock}
                    onDeleteElement={onDeleteElement}
                  />
                );
              })}
            </ul>
          </SortableContext>
        </DndContext>
      )}
    </div>
  );
}

export default EditorLayersPanel;

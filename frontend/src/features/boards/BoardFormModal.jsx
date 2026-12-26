import { useEffect, useState } from 'react';
import { Button, Input, Modal, Select, Textarea } from '@/components/ui';
import { SAMPLE_TEMPLATES } from '@/data/sampleData';

const TEMPLATE_OPTIONS = [
  { value: '', label: 'Blank canvas (no template)' },
  ...SAMPLE_TEMPLATES.map((tpl) => ({
    value: tpl.id,
    label: `${tpl.title} · ${tpl.category}`,
  })),
];

export function BoardFormModal({
  open,
  mode = 'create', // 'create' | 'edit'
  initialBoard = null,
  defaultTargetYear = 2027,
  loading = false,
  onClose,
  onSubmit,
}) {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [targetYear, setTargetYear] = useState(String(defaultTargetYear));
  const [templateId, setTemplateId] = useState('');
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');

  useEffect(() => {
    if (!open) return;
    if (mode === 'edit' && initialBoard) {
      setTitle(initialBoard.title || '');
      setDescription(initialBoard.description || '');
      setTargetYear(String(initialBoard.targetYear || defaultTargetYear));
      setTemplateId(initialBoard.templateId || '');
    } else {
      setTitle('');
      setDescription('');
      setTargetYear(String(defaultTargetYear));
      setTemplateId('');
    }
    setErrors({});
    setFormError('');
  }, [open, mode, initialBoard, defaultTargetYear]);

  const validate = () => {
    const next = {};
    const trimmedTitle = title.trim();
    if (!trimmedTitle) {
      next.title = 'Board title is required.';
    } else if (trimmedTitle.length > 120) {
      next.title = 'Board title must be at most 120 characters.';
    }
    if (description.trim().length > 1000) {
      next.description = 'Description must be at most 1000 characters.';
    }
    const parsedYear = Number.parseInt(targetYear, 10);
    if (Number.isNaN(parsedYear) || parsedYear < 2020 || parsedYear > 2100) {
      next.targetYear = 'Enter a year between 2020 and 2100.';
    }
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setFormError('');
    if (!validate()) return;

    const payload = {
      title: title.trim(),
      description: description.trim(),
      targetYear: Number.parseInt(targetYear, 10),
      ...(mode === 'create' ? { templateId: templateId || null } : {}),
    };

    const result = await onSubmit?.(payload);
    if (result?.error) {
      if (Array.isArray(result.errors)) {
        const mapped = {};
        for (const item of result.errors) {
          if (item.field) mapped[item.field] = item.message;
        }
        setErrors(mapped);
      }
      setFormError(result.error);
    }
  };

  const isEdit = mode === 'edit';

  return (
    <Modal
      open={open}
      onClose={loading ? undefined : onClose}
      title={isEdit ? 'Edit board details' : 'Create a vision board'}
      description={
        isEdit
          ? 'Update your board title, description, or target year.'
          : 'Give your new vision board a clear focus. You can always refine it later.'
      }
      size="md"
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={loading}>
            Cancel
          </Button>
          <Button variant="primary" type="submit" form="board-form-modal" loading={loading}>
            {isEdit ? 'Save changes' : 'Create board'}
          </Button>
        </>
      }
    >
      <form id="board-form-modal" onSubmit={handleSubmit} noValidate className="space-y-4">
        {formError && (
          <div
            role="alert"
            className="rounded-[var(--radius-md)] border border-[var(--color-error-border)] bg-[var(--color-error-bg)] px-3 py-2 text-xs text-[var(--color-error)]"
          >
            {formError}
          </div>
        )}

        <Input
          label="Board title"
          placeholder="e.g., 2027 Year of Clarity"
          value={title}
          maxLength={120}
          onChange={(e) => {
            setTitle(e.target.value);
            if (errors.title) setErrors((prev) => ({ ...prev, title: '' }));
          }}
          error={errors.title}
          required
          autoFocus
        />

        <Textarea
          label="Description"
          placeholder="What themes or intentions anchor this board?"
          value={description}
          maxLength={1000}
          rows={3}
          onChange={(e) => {
            setDescription(e.target.value);
            if (errors.description) setErrors((prev) => ({ ...prev, description: '' }));
          }}
          error={errors.description}
        />

        <div className="grid gap-4 sm:grid-cols-2">
          <Input
            label="Target year"
            type="number"
            min={2020}
            max={2100}
            value={targetYear}
            onChange={(e) => {
              setTargetYear(e.target.value);
              if (errors.targetYear) setErrors((prev) => ({ ...prev, targetYear: '' }));
            }}
            error={errors.targetYear}
            required
          />

          <p className="self-center text-xs leading-relaxed text-[var(--color-muted)]">
            Boards stay private until you publish or create a share link from the board page.
          </p>
        </div>

        {!isEdit && (
          <Select
            label="Starting template (optional)"
            value={templateId}
            onChange={(e) => setTemplateId(e.target.value)}
            options={TEMPLATE_OPTIONS}
            helperText="Full template layouts apply inside the interactive editor phase."
          />
        )}
      </form>
    </Modal>
  );
}

export default BoardFormModal;

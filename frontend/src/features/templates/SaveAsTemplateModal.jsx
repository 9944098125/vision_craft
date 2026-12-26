import { useEffect, useState } from 'react';
import { Button, Input, Modal, Select, Switch, Textarea } from '@/components/ui';

export const TEMPLATE_CATEGORY_OPTIONS = Object.freeze([
  'Minimalist',
  'Career & Success',
  'Health & Wellness',
  'Travel & Adventure',
  'Finance & Abundance',
  'Personal Growth',
  'Relationships & Family',
  'Education & Learning',
  'Lifestyle & Home',
  'Creative & Artistic',
  'Spiritual & Mindfulness',
  'Custom Layouts',
]);

export function SaveAsTemplateModal({
  open,
  mode = 'create',
  initialTemplate = null,
  defaultName = '',
  loading = false,
  onClose,
  onSubmit,
}) {
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState('Custom Layouts');
  const [tagsText, setTagsText] = useState('');
  const [includeOwnedImages, setIncludeOwnedImages] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    if (mode === 'edit' && initialTemplate) {
      setName(initialTemplate.name || '');
      setDescription(initialTemplate.description || '');
      setCategory(initialTemplate.category || 'Custom Layouts');
      setTagsText((initialTemplate.tags || []).join(', '));
      setIncludeOwnedImages(false);
    } else {
      setName(defaultName ? `${defaultName} Template` : '');
      setDescription('');
      setCategory('Custom Layouts');
      setTagsText('');
      setIncludeOwnedImages(false);
    }
    setError('');
  }, [open, mode, initialTemplate, defaultName]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!name.trim()) {
      setError('Template name is required.');
      return;
    }
    const tags = tagsText
      .split(',')
      .map((t) => t.trim().toLowerCase())
      .filter(Boolean)
      .slice(0, 12);
    setError('');
    const result = await onSubmit?.({
      name: name.trim(),
      description: description.trim(),
      category,
      tags,
      ...(mode === 'create' ? { includeOwnedImages } : {}),
    });
    if (result?.error) setError(result.error);
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      size="md"
      title={mode === 'edit' ? 'Edit personal template' : 'Save as personal template'}
      description={
        mode === 'edit'
          ? 'Update metadata for your reusable private template.'
          : 'Save the current layout privately so you can reuse it on future boards.'
      }
      footer={
        <div className="flex items-center justify-end gap-2">
          <Button type="button" variant="ghost" onClick={onClose} disabled={loading}>
            Cancel
          </Button>
          <Button type="submit" form="save-template-form" variant="primary" loading={loading}>
            {mode === 'edit' ? 'Save changes' : 'Save template'}
          </Button>
        </div>
      }
    >
      <form id="save-template-form" noValidate onSubmit={handleSubmit} className="space-y-4">
        {error && (
          <p role="alert" className="text-xs font-medium text-[var(--color-danger)]">
            {error}
          </p>
        )}
        <Input
          label="Template name"
          required
          maxLength={100}
          placeholder="e.g., Calm 2027 Layout"
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
        <Textarea
          label="Description (optional)"
          rows={2}
          maxLength={400}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
        />
        <Select
          label="Category"
          value={category}
          onChange={(e) => setCategory(e.target.value)}
          options={TEMPLATE_CATEGORY_OPTIONS.map((cat) => ({ value: cat, label: cat }))}
        />
        <Input
          label="Tags (comma-separated)"
          placeholder="calm, studio, grid"
          value={tagsText}
          onChange={(e) => setTagsText(e.target.value)}
        />
        {mode === 'create' && (
          <Switch
            label="Include my uploaded images"
            description="When off, image frames become reusable placeholders for future photos."
            checked={includeOwnedImages}
            onChange={setIncludeOwnedImages}
          />
        )}
      </form>
    </Modal>
  );
}

export default SaveAsTemplateModal;

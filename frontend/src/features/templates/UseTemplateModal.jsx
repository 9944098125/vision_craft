import { useEffect, useState } from 'react';
import { Button, Input, Modal, Select, Textarea } from '@/components/ui';

export function UseTemplateModal({
  open,
  template,
  defaultTargetYear = 2027,
  loading = false,
  onClose,
  onSubmit,
}) {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [targetYear, setTargetYear] = useState(String(defaultTargetYear));
  const [visibility, setVisibility] = useState('private');
  const [error, setError] = useState('');

  useEffect(() => {
    if (open && template) {
      setTitle(`${template.name} Board`);
      setDescription(template.description || '');
      setTargetYear(String(defaultTargetYear));
      setVisibility('private');
      setError('');
    }
  }, [open, template, defaultTargetYear]);

  if (!template) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!title.trim()) {
      setError('Board title is required.');
      return;
    }
    const yearNum = Number.parseInt(targetYear, 10);
    if (!Number.isInteger(yearNum) || yearNum < 2020 || yearNum > 2100) {
      setError('Target year must be between 2020 and 2100.');
      return;
    }
    setError('');
    const result = await onSubmit?.({
      templateId: template.id,
      title: title.trim(),
      description: description.trim(),
      targetYear: yearNum,
      visibility,
    });
    if (result?.error) setError(result.error);
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      size="md"
      title="Create board from template"
      description={`Start a new independent board using "${template.name}".`}
      footer={
        <div className="flex items-center justify-end gap-2">
          <Button type="button" variant="ghost" onClick={onClose} disabled={loading}>
            Cancel
          </Button>
          <Button type="submit" form="use-template-form" variant="primary" loading={loading}>
            Create &amp; open editor
          </Button>
        </div>
      }
    >
      <form id="use-template-form" noValidate onSubmit={handleSubmit} className="space-y-4">
        {error && (
          <p role="alert" className="text-xs font-medium text-[var(--color-danger)]">
            {error}
          </p>
        )}
        <Input
          label="Board title"
          required
          maxLength={120}
          value={title}
          onChange={(e) => setTitle(e.target.value)}
        />
        <Textarea
          label="Description (optional)"
          rows={2}
          maxLength={1000}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
        />
        <div className="grid grid-cols-2 gap-3">
          <Input
            label="Target year"
            type="number"
            min={2020}
            max={2100}
            value={targetYear}
            onChange={(e) => setTargetYear(e.target.value)}
          />
          <Select
            label="Visibility"
            value={visibility}
            onChange={(e) => setVisibility(e.target.value)}
            options={[
              { value: 'private', label: 'Private (default)' },
              { value: 'public', label: 'Public' },
            ]}
          />
        </div>
      </form>
    </Modal>
  );
}

export default UseTemplateModal;

import { useEffect, useState } from 'react';
import { Button, Input, Modal, Select, Textarea } from '@/components/ui';
import { AIAssistButton } from '@/features/ai/AIAssistButton';
import { AIAssistModal } from '@/features/ai/AIAssistModal';
import { PRIORITY_OPTIONS, THEME_STATUS_OPTIONS } from './categoryIcons';

function buildInitialValues(initialGoal, defaultTargetYear, defaultCategory, defaultCustomName) {
  return {
    name: initialGoal?.name || '',
    category: initialGoal?.category || defaultCategory || 'Personal Growth',
    customCategoryName: initialGoal?.customCategoryName || defaultCustomName || '',
    goalDescription: initialGoal?.goalDescription || initialGoal?.description || '',
    targetYear: String(initialGoal?.targetYear || defaultTargetYear || 2027),
    targetDate: initialGoal?.targetDate ? String(initialGoal.targetDate).slice(0, 10) : '',
    priority: initialGoal?.priority || 'medium',
    status: initialGoal?.status || 'active',
    motivation: initialGoal?.motivation || '',
    measurableOutcome: initialGoal?.measurableOutcome || '',
    sceneDescription: initialGoal?.sceneDescription || '',
    caption: initialGoal?.caption || '',
    affirmation: initialGoal?.affirmation || '',
  };
}

export function GoalFormModal({
  open,
  mode = 'create',
  initialGoal = null,
  categories = [],
  defaultTargetYear = 2027,
  defaultCategory = 'Career',
  defaultCustomName = '',
  showExtendedFields = true,
  loading = false,
  onClose,
  onSubmit,
}) {
  const [values, setValues] = useState(() =>
    buildInitialValues(initialGoal, defaultTargetYear, defaultCategory, defaultCustomName)
  );
  const [fieldErrors, setFieldErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [aiModalOpen, setAiModalOpen] = useState(false);

  useEffect(() => {
    if (open) {
      setValues(
        buildInitialValues(initialGoal, defaultTargetYear, defaultCategory, defaultCustomName)
      );
      setFieldErrors({});
      setFormError('');
    }
  }, [open, initialGoal, defaultTargetYear, defaultCategory, defaultCustomName]);

  const categoryOptions = categories.map((item) => ({
    value: item.category,
    label: item.category === 'Custom' ? 'Custom category' : item.name,
  }));

  const handleChange = (field) => (e) => {
    const val = e.target.value;
    setValues((prev) => ({
      ...prev,
      [field]: val,
      ...(field === 'category' && val !== 'Custom' ? { customCategoryName: '' } : {}),
    }));
    if (fieldErrors[field]) {
      setFieldErrors((prev) => ({ ...prev, [field]: '' }));
    }
    if (formError) setFormError('');
  };

  const validate = () => {
    const nextErrors = {};
    if (!values.name.trim()) {
      nextErrors.name = 'Goal title is required.';
    } else if (values.name.trim().length > 120) {
      nextErrors.name = 'Goal title must be 120 characters or fewer.';
    }

    if (values.category === 'Custom' && !values.customCategoryName.trim()) {
      nextErrors.customCategoryName = 'Please enter a custom category name.';
    }

    const parsedYear = Number.parseInt(values.targetYear, 10);
    if (!Number.isInteger(parsedYear) || parsedYear < 2020 || parsedYear > 2100) {
      nextErrors.targetYear = 'Target year must be between 2020 and 2100.';
    }

    return nextErrors;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const nextErrors = validate();
    if (Object.keys(nextErrors).length > 0) {
      setFieldErrors(nextErrors);
      return;
    }

    const payload = {
      name: values.name.trim(),
      goal: values.name.trim(),
      category: values.category,
      customCategoryName: values.category === 'Custom' ? values.customCategoryName.trim() : '',
      goalDescription: values.goalDescription.trim(),
      description: values.goalDescription.trim().slice(0, 1000),
      targetYear: Number.parseInt(values.targetYear, 10),
      targetDate: values.targetDate ? values.targetDate : null,
      priority: values.priority,
      status: values.status,
      motivation: values.motivation.trim(),
      measurableOutcome: values.measurableOutcome.trim(),
      sceneDescription: values.sceneDescription.trim(),
      caption: values.caption.trim(),
      affirmation: values.affirmation.trim(),
    };

    const result = await onSubmit(payload);
    if (result?.error) {
      setFormError(result.error);
      if (Array.isArray(result.errors) && result.errors.length > 0) {
        const mapped = {};
        for (const err of result.errors) {
          if (err.field) mapped[err.field] = err.message;
        }
        setFieldErrors(mapped);
      }
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      size="lg"
      title={mode === 'edit' ? 'Edit goal & theme' : 'Add a personal goal'}
      description="Capture a clear goal, why it matters, and optionally how you want it pictured."
      footer={
        <div className="flex items-center justify-end gap-2.5">
          <Button type="button" variant="ghost" onClick={onClose} disabled={loading}>
            Cancel
          </Button>
          <Button type="submit" form="goal-form-modal" variant="primary" loading={loading}>
            {mode === 'edit' ? 'Save changes' : 'Add goal'}
          </Button>
        </div>
      }
    >
      <form id="goal-form-modal" noValidate onSubmit={handleSubmit} className="space-y-4">
        {formError && (
          <p
            role="alert"
            className="rounded-[var(--radius-md)] border border-[var(--color-danger)]/30 bg-[var(--color-danger-soft)] px-3 py-2 text-xs font-medium text-[var(--color-danger)]"
          >
            {formError}
          </p>
        )}

        <div className="space-y-1.5">
          <div className="flex items-end justify-between gap-2">
            <div className="min-w-0 flex-1">
              <Input
                label="Goal title"
                required
                placeholder="e.g., Become a Senior React Developer"
                value={values.name}
                maxLength={120}
                error={fieldErrors.name}
                onChange={handleChange('name')}
              />
            </div>
            <AIAssistButton
              label="Improve"
              ariaLabel="Improve this goal with AI"
              className="mb-0.5 shrink-0"
              onClick={() => setAiModalOpen(true)}
            />
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <Select
            label="Life category"
            value={values.category}
            onChange={handleChange('category')}
            options={
              categoryOptions.length > 0
                ? categoryOptions
                : [{ value: values.category, label: values.category }]
            }
            error={fieldErrors.category}
          />

          {values.category === 'Custom' ? (
            <Input
              label="Custom category name"
              required
              placeholder="e.g., Craftsmanship"
              value={values.customCategoryName}
              maxLength={60}
              error={fieldErrors.customCategoryName}
              onChange={handleChange('customCategoryName')}
            />
          ) : (
            <Input
              label="Target year"
              type="number"
              min={2020}
              max={2100}
              value={values.targetYear}
              error={fieldErrors.targetYear}
              onChange={handleChange('targetYear')}
            />
          )}
        </div>

        {values.category === 'Custom' && (
          <div className="grid gap-4 sm:grid-cols-2">
            <Input
              label="Target year"
              type="number"
              min={2020}
              max={2100}
              value={values.targetYear}
              error={fieldErrors.targetYear}
              onChange={handleChange('targetYear')}
            />
            <Input
              label="Target date (optional)"
              type="date"
              value={values.targetDate}
              onChange={handleChange('targetDate')}
            />
          </div>
        )}

        <div className="grid gap-4 sm:grid-cols-3">
          {values.category !== 'Custom' && (
            <Input
              label="Target date (optional)"
              type="date"
              value={values.targetDate}
              onChange={handleChange('targetDate')}
            />
          )}
          <Select
            label="Priority"
            value={values.priority}
            onChange={handleChange('priority')}
            options={PRIORITY_OPTIONS}
          />
          <Select
            label="Status"
            value={values.status}
            onChange={handleChange('status')}
            options={THEME_STATUS_OPTIONS}
          />
        </div>

        <Textarea
          label="Description (optional)"
          placeholder="What steps or habits will bring this goal to life?"
          value={values.goalDescription}
          maxLength={1200}
          rows={2}
          onChange={handleChange('goalDescription')}
        />

        {showExtendedFields && (
          <div className="space-y-4 border-t border-[var(--color-border)] pt-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <Textarea
                label="Motivation / why (optional)"
                placeholder="Why does this matter to you?"
                value={values.motivation}
                maxLength={800}
                rows={2}
                onChange={handleChange('motivation')}
              />
              <Textarea
                label="Measurable outcome (optional)"
                placeholder="How will you know you achieved it?"
                value={values.measurableOutcome}
                maxLength={600}
                rows={2}
                onChange={handleChange('measurableOutcome')}
              />
            </div>

            <Textarea
              label="Visual scene description (optional)"
              placeholder="Describe the concrete moment you want to visualize on your board..."
              value={values.sceneDescription}
              maxLength={1500}
              rows={2}
              onChange={handleChange('sceneDescription')}
            />

            <div className="grid gap-4 sm:grid-cols-2">
              <Input
                label="Caption (optional)"
                placeholder="I build my future with consistency."
                value={values.caption}
                maxLength={240}
                onChange={handleChange('caption')}
              />
              <Input
                label="Affirmation (optional)"
                placeholder="Strong, focused, and capable."
                value={values.affirmation}
                maxLength={240}
                onChange={handleChange('affirmation')}
              />
            </div>
          </div>
        )}
      </form>

      {aiModalOpen && (
        <AIAssistModal
          open={aiModalOpen}
          feature="refineGoal"
          context={{
            goal: values.name,
            category: values.category,
            description: values.goalDescription,
            motivation: values.motivation,
            targetYear: Number.parseInt(values.targetYear, 10) || defaultTargetYear,
          }}
          onClose={() => setAiModalOpen(false)}
          onAccept={(patch) => {
            setValues((prev) => ({
              ...prev,
              ...(patch.name ? { name: patch.name } : {}),
              ...(patch.goalDescription !== undefined
                ? { goalDescription: patch.goalDescription }
                : {}),
              ...(patch.measurableOutcome !== undefined
                ? { measurableOutcome: patch.measurableOutcome }
                : {}),
              ...(patch.motivation !== undefined ? { motivation: patch.motivation } : {}),
            }));
            setAiModalOpen(false);
          }}
        />
      )}
    </Modal>
  );
}

export default GoalFormModal;

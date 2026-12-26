import {
  Briefcase,
  Compass,
  GraduationCap,
  HeartPulse,
  Home,
  Palette,
  Plane,
  Sparkles,
  Sprout,
  Sun,
  Users,
  Wallet,
} from 'lucide-react';

/**
 * Maps stable string icon identifiers returned by GET /api/v1/vision/categories
 * to Lucide React components so MongoDB and JSON payloads never store UI objects.
 */
export const CATEGORY_ICON_MAP = Object.freeze({
  briefcase: Briefcase,
  'heart-pulse': HeartPulse,
  wallet: Wallet,
  plane: Plane,
  users: Users,
  home: Home,
  sprout: Sprout,
  'graduation-cap': GraduationCap,
  sun: Sun,
  palette: Palette,
  compass: Compass,
  sparkles: Sparkles,
});

export const PRIORITY_OPTIONS = Object.freeze([
  { value: 'low', label: 'Low priority' },
  { value: 'medium', label: 'Medium priority' },
  { value: 'high', label: 'High priority' },
]);

export const THEME_STATUS_OPTIONS = Object.freeze([
  { value: 'draft', label: 'Draft' },
  { value: 'active', label: 'Active' },
  { value: 'completed', label: 'Completed' },
  { value: 'archived', label: 'Archived' },
]);

export const PRIORITY_BADGE_VARIANT = Object.freeze({
  low: 'neutral',
  medium: 'warning',
  high: 'accent',
});

export const STATUS_BADGE_VARIANT = Object.freeze({
  draft: 'neutral',
  active: 'info',
  completed: 'success',
  archived: 'warning',
});

export function getCategoryIcon(iconId) {
  return CATEGORY_ICON_MAP[iconId] || Sparkles;
}

export function getCategoryMeta(categories, categoryValue) {
  return (
    categories.find((item) => item.category === categoryValue) || {
      id: 'custom',
      category: categoryValue || 'Custom',
      name: categoryValue || 'Custom',
      description: '',
      icon: 'sparkles',
      accent: '#67605a',
    }
  );
}

export function getCategoryDisplayLabel(item, categories = []) {
  if (!item) return 'Custom';
  if (item.category === 'Custom') {
    return item.customCategoryName || item.customName || 'Custom';
  }
  const found = categories.find((c) => c.category === item.category);
  return found?.name || item.category;
}

export function buildSelectedCategoryKey(category, customName = '') {
  if (category === 'Custom') {
    const slug = String(customName || '')
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '');
    return `custom-${slug || 'personal'}`;
  }
  return String(category || '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-');
}

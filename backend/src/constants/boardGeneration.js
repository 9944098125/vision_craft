/**
 * Centralized constants and helpers for Prompt 19: AI Theme-Based Vision Board Generator.
 */

export const BOARD_GEN_CATEGORIES = Object.freeze([
  'Career',
  'Business',
  'Finance',
  'Health/Fitness',
  'Education',
  'Personal Growth',
  'Relationships',
  'Travel',
  'Lifestyle',
  'Creativity',
  'Custom',
]);

export const BOARD_GEN_TIMEFRAMES = Object.freeze([
  '30_days',
  '90_days',
  '6_months',
  '1_year',
  'custom',
]);

export const BOARD_GEN_TIMEFRAME_LABELS = Object.freeze({
  '30_days': '30 days',
  '90_days': '90 days',
  '6_months': '6 months',
  '1_year': '1 year',
  custom: 'Custom timeframe',
});

export const BOARD_GEN_VISUAL_STYLES = Object.freeze([
  'Minimalist',
  'Modern',
  'Editorial',
  'Aesthetic',
  'Luxury',
  'Bold and energetic',
  'Calm and natural',
  'Professional',
  'Creative',
]);

const MONTH_NAMES = Object.freeze([
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
]);

/**
 * Resolves the dedicated first-step planning section title without assuming
 * January is the user's current month. Adapts to the explicitly provided
 * targetDate month (or explicit new-year wording in custom timeframe/theme).
 */
export function resolveFirstStepSectionTitle({ targetDate, theme = '', description = '' } = {}) {
  if (targetDate && !Number.isNaN(Date.parse(targetDate))) {
    const parsed = new Date(targetDate);
    const monthName = MONTH_NAMES[parsed.getUTCMonth()];
    if (monthName) {
      return `My First Step in ${monthName}`;
    }
  }

  const combined = `${theme} ${description}`.toLowerCase();
  for (const month of MONTH_NAMES) {
    if (new RegExp(`\\b${month.toLowerCase()}\\b`).test(combined)) {
      return `My First Step in ${month}`;
    }
  }

  return 'My First Step';
}

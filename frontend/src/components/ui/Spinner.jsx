import { cn } from '@/utils/cn';

const SPINNER_SIZES = {
  xs: 'h-3.5 w-3.5 border-[1.75px]',
  sm: 'h-4 w-4 border-2',
  md: 'h-5 w-5 border-2',
  lg: 'h-7 w-7 border-[2.5px]',
};

const SPINNER_TONES = {
  current: 'border-current/25 border-t-current',
  primary: 'border-[var(--color-border-strong)] border-t-[var(--color-ink)]',
  accent: 'border-[var(--color-accent-soft)] border-t-[var(--color-accent)]',
  light: 'border-white/30 border-t-white',
};

export function Spinner({ size = 'md', tone = 'primary', label = 'Loading', className }) {
  return (
    <span role="status" className={cn('inline-flex items-center justify-center', className)}>
      <span
        aria-hidden="true"
        className={cn(
          'animate-spin rounded-full',
          SPINNER_SIZES[size] || SPINNER_SIZES.md,
          SPINNER_TONES[tone] || SPINNER_TONES.primary
        )}
      />
      <span className="sr-only">{label}</span>
    </span>
  );
}

export default Spinner;

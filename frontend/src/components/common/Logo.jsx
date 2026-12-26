import { Link } from 'react-router-dom';
import { cn } from '@/utils/cn';
import { APP_NAME } from '@/constants/app';

export function Logo({ to = '/', size = 'md', showWordmark = true, className }) {
  const markSize = size === 'sm' ? 'h-7 w-7' : size === 'lg' ? 'h-9 w-9' : 'h-8 w-8';
  const textClass = size === 'sm' ? 'text-sm' : size === 'lg' ? 'text-lg' : 'text-[15px]';

  const content = (
    <span className={cn('inline-flex items-center gap-2.5 select-none', className)}>
      <span
        className={cn(
          'flex shrink-0 items-center justify-center rounded-[9px] bg-[var(--color-primary)] text-white shadow-[var(--shadow-xs)]',
          markSize
        )}
      >
        <svg
          viewBox="0 0 24 24"
          className={size === 'sm' ? 'h-4 w-4' : 'h-[18px] w-[18px]'}
          fill="none"
          aria-hidden="true"
        >
          <rect x="3" y="3" width="8" height="10.5" rx="2" fill="#f7f5f0" />
          <rect x="13" y="3" width="8" height="6.5" rx="2" fill="#c99774" />
          <rect x="13" y="11.5" width="8" height="9.5" rx="2" fill="#e6e1d9" />
          <rect x="3" y="15.5" width="8" height="5.5" rx="2" fill="#8c847d" />
        </svg>
      </span>
      {showWordmark && (
        <span className={cn('font-semibold tracking-tight text-[var(--color-ink)]', textClass)}>
          {APP_NAME}
        </span>
      )}
    </span>
  );

  if (!to) return content;

  return (
    <Link to={to} className="vc-focus-ring inline-flex items-center rounded-[var(--radius-sm)]">
      {content}
    </Link>
  );
}

export default Logo;

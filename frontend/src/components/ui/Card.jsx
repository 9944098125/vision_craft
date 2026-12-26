import { cn } from '@/utils/cn';

export function Card({ interactive = false, padded = false, className, children, ...props }) {
  return (
    <div
      className={cn(
        'rounded-[var(--radius-xl)] border border-[var(--color-border)] bg-[var(--color-surface)] shadow-[var(--shadow-xs)]',
        interactive &&
          'transition-all duration-200 hover:-translate-y-0.5 hover:border-[var(--color-border-strong)] hover:shadow-[var(--shadow-md)]',
        padded && 'p-5 sm:p-6',
        className
      )}
      {...props}
    >
      {children}
    </div>
  );
}

export function CardHeader({ className, children, ...props }) {
  return (
    <div
      className={cn(
        'flex items-start justify-between gap-4 border-b border-[var(--color-border)] px-5 py-4 sm:px-6',
        className
      )}
      {...props}
    >
      {children}
    </div>
  );
}

export function CardBody({ className, children, ...props }) {
  return (
    <div className={cn('px-5 py-4 sm:px-6 sm:py-5', className)} {...props}>
      {children}
    </div>
  );
}

export function CardFooter({ className, children, ...props }) {
  return (
    <div
      className={cn(
        'flex items-center justify-between gap-3 border-t border-[var(--color-border)] px-5 py-3.5 sm:px-6',
        className
      )}
      {...props}
    >
      {children}
    </div>
  );
}

export default Card;

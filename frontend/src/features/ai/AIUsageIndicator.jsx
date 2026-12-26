import { Sparkles } from 'lucide-react';

export function AIUsageIndicator({ usage, limits }) {
  const dailyLimit = usage?.dailyLimit ?? limits?.dailyRequestLimit;
  const usedToday = usage?.usedToday;

  if (typeof usedToday !== 'number' || typeof dailyLimit !== 'number') {
    return null;
  }

  const remaining = Math.max(0, dailyLimit - usedToday);

  return (
    <div
      className="inline-flex items-center gap-1.5 rounded-full border border-[var(--color-border)] bg-[var(--color-canvas)] px-2.5 py-1 text-[11px] font-medium text-[var(--color-muted)] tabular-nums"
      title={`Daily AI requests reset at UTC midnight (${remaining} remaining)`}
    >
      <Sparkles className="h-3 w-3 text-[var(--color-accent)]" aria-hidden="true" />
      <span>
        {usedToday} / {dailyLimit} used today
      </span>
    </div>
  );
}

export default AIUsageIndicator;

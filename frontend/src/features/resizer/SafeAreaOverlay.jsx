import { getSafeAreaRect } from './resizeLayoutEngine';

/**
 * Non-exported visual overlay showing approximate platform safe-area bounds.
 * Clearly communicates that safe areas are guides, not strict platform guarantees.
 */
export function SafeAreaOverlay({ width, height, safeArea }) {
  if (!safeArea || !width || !height) return null;

  const rect = getSafeAreaRect(width, height, safeArea);
  const leftPct = (rect.x / width) * 100;
  const topPct = (rect.y / height) * 100;
  const widthPct = (rect.width / width) * 100;
  const heightPct = (rect.height / height) * 100;

  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 z-[9999]">
      {/* Safe area border box */}
      <div
        className="absolute rounded-[2px] border-2 border-dashed border-[var(--color-accent)]/85 shadow-[0_0_0_9999px_rgba(28,25,23,0.18)]"
        style={{
          left: `${leftPct}%`,
          top: `${topPct}%`,
          width: `${widthPct}%`,
          height: `${heightPct}%`,
        }}
      >
        <span className="absolute top-1 left-1 rounded bg-[var(--color-ink)]/85 px-1.5 py-0.5 text-[9px] font-bold tracking-wide text-[var(--color-canvas)] uppercase">
          Approx. safe area
        </span>
      </div>
    </div>
  );
}

export default SafeAreaOverlay;

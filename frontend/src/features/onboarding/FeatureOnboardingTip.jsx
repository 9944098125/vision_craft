import { useCallback, useEffect, useLayoutEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { useDispatch, useSelector } from 'react-redux';
import { AnimatePresence, motion } from 'framer-motion';
import { Sparkles, X } from 'lucide-react';
import { persistOnboardingSeen } from '@/store/slices/authSlice';
import { isFirstTimeLogin } from './onboardingUtils';

function isVisible(el) {
  if (!el) return false;
  const r = el.getBoundingClientRect();
  return r.width > 0 && r.height > 0;
}

function computePosition(rect, preferred = 'auto') {
  const cardW = 296;
  const cardH = 148;
  const gap = 12;
  const vw = window.innerWidth;
  const vh = window.innerHeight;

  if (preferred === 'right' && rect.right + gap + cardW <= vw - 12) {
    return {
      top: Math.max(12, Math.min(vh - cardH - 12, rect.top + rect.height / 2 - 42)),
      left: rect.right + gap,
    };
  }
  if (preferred === 'left' && rect.left - gap - cardW >= 12) {
    return {
      top: Math.max(12, Math.min(vh - cardH - 12, rect.top + rect.height / 2 - 42)),
      left: rect.left - gap - cardW,
    };
  }

  const belowTop = rect.bottom + gap;
  const fitsBelow = preferred !== 'top' && belowTop + cardH <= vh - 12;
  const top = fitsBelow ? belowTop : Math.max(12, rect.top - cardH - gap);
  const left = Math.max(12, Math.min(vw - cardW - 12, rect.left + rect.width / 2 - cardW / 2));

  return { top, left };
}

/**
 * Small anchored onboarding dialog pinned directly next to an important feature.
 * Shows ONLY on first-time login AND ONLY if `onboardingKey` hasn't been seen yet
 * (persisted in MongoDB via `PATCH /api/v1/auth/me/onboarding`).
 */
export function FeatureOnboardingTip({
  onboardingKey,
  target,
  title,
  description,
  icon,
  actionLabel,
  onAction,
  secondaryLabel = 'Got it',
  preferredPlacement = 'auto',
  active = true,
}) {
  const TipIcon = icon || Sparkles;
  const dispatch = useDispatch();
  const user = useSelector((state) => state.auth?.user);
  const [rect, setRect] = useState(null);
  const [dismissedLocal, setDismissedLocal] = useState(false);

  const alreadySeen = Array.isArray(user?.seenOnboarding)
    ? user.seenOnboarding.includes(onboardingKey)
    : false;
  const shouldShow = active && !dismissedLocal && isFirstTimeLogin(user) && !alreadySeen;

  const markSeen = useCallback(() => {
    setDismissedLocal(true);
    dispatch(persistOnboardingSeen([onboardingKey]));
  }, [dispatch, onboardingKey]);

  const measure = useCallback(() => {
    const el = document.querySelector(`[data-onboarding-target="${target}"]`);
    if (el && isVisible(el)) {
      el.scrollIntoView?.({ behavior: 'smooth', block: 'nearest' });
      setRect(el.getBoundingClientRect());
    } else {
      setRect(null);
    }
  }, [target]);

  useLayoutEffect(() => {
    if (!shouldShow) return undefined;
    const raf = requestAnimationFrame(measure);
    window.addEventListener('resize', measure);
    window.addEventListener('scroll', measure, true);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', measure);
      window.removeEventListener('scroll', measure, true);
    };
  }, [shouldShow, measure]);

  useEffect(() => {
    if (!shouldShow) return undefined;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') markSeen();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [shouldShow, markSeen]);

  if (!shouldShow || !rect) return null;

  const pos = computePosition(rect, preferredPlacement);

  return createPortal(
    <div className="pointer-events-none fixed inset-0 z-[120]" aria-live="polite">
      {/* Subtle highlight ring around the real UI element */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed rounded-[var(--radius-lg)] ring-2 ring-[var(--color-accent)] ring-offset-2 ring-offset-[var(--color-canvas)] transition-all duration-200"
        style={{
          top: rect.top - 4,
          left: rect.left - 4,
          width: rect.width + 8,
          height: rect.height + 8,
        }}
      />

      {/* Compact contextual dialog matching VisionCraft Tooltip + surface tokens */}
      <AnimatePresence>
        <motion.div
          role="dialog"
          aria-label={title}
          initial={{ opacity: 0, y: 6, scale: 0.97 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: -4, scale: 0.97 }}
          transition={{ duration: 0.16, ease: 'easeOut' }}
          style={{ top: pos.top, left: pos.left, width: 296 }}
          className="pointer-events-auto fixed z-[121] rounded-[var(--radius-xl)] border border-[var(--color-border-strong)] bg-[var(--color-ink)] p-4 text-white shadow-[var(--shadow-lg)]"
        >
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[var(--color-accent)] text-white">
                <TipIcon className="h-3.5 w-3.5" aria-hidden="true" />
              </span>
              <span className="text-[11px] font-bold tracking-wide text-white/75 uppercase">
                Quick tip
              </span>
            </div>
            <button
              type="button"
              aria-label="Dismiss tip"
              onClick={markSeen}
              className="vc-focus-ring cursor-pointer rounded p-1 text-white/60 hover:bg-white/10 hover:text-white"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>

          <h3 className="mt-2 text-sm font-bold text-white">{title}</h3>
          <p className="mt-1 text-xs leading-relaxed text-white/80">{description}</p>

          <div className="mt-3.5 flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={markSeen}
              className="vc-focus-ring cursor-pointer rounded-[var(--radius-md)] px-2.5 py-1.5 text-[11px] font-semibold text-white/75 hover:bg-white/10 hover:text-white"
            >
              {secondaryLabel}
            </button>
            {actionLabel && (
              <button
                type="button"
                onClick={() => {
                  markSeen();
                  onAction?.();
                }}
                className="vc-focus-ring cursor-pointer rounded-[var(--radius-md)] bg-[var(--color-accent)] px-3 py-1.5 text-[11px] font-semibold text-white hover:brightness-110"
              >
                {actionLabel}
              </button>
            )}
          </div>
        </motion.div>
      </AnimatePresence>
    </div>,
    document.body
  );
}

export default FeatureOnboardingTip;

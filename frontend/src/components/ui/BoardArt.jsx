import { cn } from '@/utils/cn';

/**
 * Art-directed SVG editorial vignettes used exclusively for design previews
 * so sample boards and templates load instantaneously with zero external dependencies.
 */
const SCENES = {
  arch: {
    bg: 'linear-gradient(155deg, #f3e6da 0%, #e4c9b2 100%)',
    svg: (
      <svg viewBox="0 0 240 160" className="h-full w-full" preserveAspectRatio="xMidYMid slice">
        <defs>
          <linearGradient id="vc-arch-sky" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#faf2ea" />
            <stop offset="100%" stopColor="#dfbf9f" />
          </linearGradient>
        </defs>
        <rect width="240" height="160" fill="url(#vc-arch-sky)" />
        <circle cx="168" cy="54" r="24" fill="#fff7ec" opacity="0.88" />
        <path d="M0 112 Q70 98 135 110 T240 104 L240 160 L0 160 Z" fill="#c79e7c" opacity="0.55" />
        <path
          d="M52 160 L52 68 A68 68 0 0 1 188 68 L188 160 L158 160 L158 72 A38 38 0 0 0 82 72 L82 160 Z"
          fill="#f8f2ea"
        />
        <rect x="0" y="138" width="240" height="22" fill="#9a6e4c" opacity="0.28" />
      </svg>
    ),
  },
  coast: {
    bg: 'linear-gradient(160deg, #dde7ee 0%, #b7cad6 100%)',
    svg: (
      <svg viewBox="0 0 240 160" className="h-full w-full" preserveAspectRatio="xMidYMid slice">
        <defs>
          <linearGradient id="vc-coast-sky" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#eff4f7" />
            <stop offset="65%" stopColor="#d9e4ea" />
            <stop offset="100%" stopColor="#f0dcc8" />
          </linearGradient>
        </defs>
        <rect width="240" height="160" fill="url(#vc-coast-sky)" />
        <circle cx="122" cy="78" r="20" fill="#fff6ea" opacity="0.92" />
        <path d="M0 98 Q80 94 160 98 T240 96 L240 160 L0 160 Z" fill="#7c9eb0" />
        <path d="M0 112 Q60 108 130 114 T240 110 L240 160 L0 160 Z" fill="#63879c" opacity="0.85" />
        <path d="M0 132 Q95 124 190 138 T240 132 L240 160 L0 160 Z" fill="#e6d2bc" />
        <ellipse cx="122" cy="108" rx="22" ry="2.5" fill="#fff6ea" opacity="0.45" />
      </svg>
    ),
  },
  botanical: {
    bg: 'linear-gradient(160deg, #e5eee7 0%, #c6d7cb 100%)',
    svg: (
      <svg viewBox="0 0 240 160" className="h-full w-full" preserveAspectRatio="xMidYMid slice">
        <rect width="240" height="160" fill="#e9f0ea" />
        <circle cx="64" cy="48" r="36" fill="#f5efe6" opacity="0.65" />
        <path d="M120 160 C122 112 118 76 130 28" stroke="#4f6d5a" strokeWidth="3" fill="none" />
        <path d="M122 126 C92 120 74 100 68 82 C92 86 112 102 122 126 Z" fill="#688974" />
        <path d="M122 106 C152 100 174 82 182 62 C156 66 136 82 122 106 Z" fill="#4f6d5a" />
        <path d="M126 78 C98 70 84 52 80 34 C104 40 120 56 126 78 Z" fill="#7c9d87" />
        <path d="M128 56 C148 48 164 36 170 20 C150 24 136 38 128 56 Z" fill="#3f5848" />
        <rect x="0" y="142" width="240" height="18" fill="#d5cfc3" opacity="0.6" />
      </svg>
    ),
  },
  studio: {
    bg: 'linear-gradient(155deg, #efeae2 0%, #dcd2c4 100%)',
    svg: (
      <svg viewBox="0 0 240 160" className="h-full w-full" preserveAspectRatio="xMidYMid slice">
        <rect width="240" height="160" fill="#f3eee6" />
        <rect x="30" y="22" width="66" height="84" rx="2" fill="#ffffff" />
        <rect x="38" y="30" width="50" height="46" fill="#e5d5c6" />
        <circle cx="63" cy="53" r="14" fill="#9a5b32" opacity="0.72" />
        <rect x="38" y="84" width="32" height="4" rx="2" fill="#c9c0b5" />
        <rect x="116" y="42" width="94" height="58" rx="4" fill="#e0d8cc" />
        <rect x="128" y="54" width="70" height="34" rx="2" fill="#4f6d5a" opacity="0.3" />
        <rect x="0" y="120" width="240" height="40" fill="#cfc3b2" />
        <rect x="52" y="106" width="22" height="22" rx="4" fill="#fffaf3" />
        <path d="M158 122 L166 98 L184 98 L192 122 Z" fill="#9a5b32" opacity="0.8" />
      </svg>
    ),
  },
  peaks: {
    bg: 'linear-gradient(160deg, #ede9e4 0%, #d4cec6 100%)',
    svg: (
      <svg viewBox="0 0 240 160" className="h-full w-full" preserveAspectRatio="xMidYMid slice">
        <rect width="240" height="160" fill="#efeae2" />
        <circle cx="182" cy="40" r="18" fill="#fdf6ec" />
        <path d="M-10 140 L68 58 L142 140 Z" fill="#b7afa5" />
        <path d="M68 58 L92 86 L74 84 L62 96 L48 80 Z" fill="#f7f4ef" opacity="0.7" />
        <path d="M74 140 L152 46 L250 140 Z" fill="#6f6962" />
        <path d="M152 46 L180 78 L160 76 L146 90 L132 72 Z" fill="#faf7f2" opacity="0.85" />
        <rect x="0" y="128" width="240" height="32" fill="#44403c" />
      </svg>
    ),
  },
  ceramics: {
    bg: 'linear-gradient(160deg, #f4e8e3 0%, #e1c7bd 100%)',
    svg: (
      <svg viewBox="0 0 240 160" className="h-full w-full" preserveAspectRatio="xMidYMid slice">
        <rect width="240" height="160" fill="#f6ebe6" />
        <rect x="0" y="114" width="240" height="46" fill="#e5d0c6" />
        <ellipse cx="96" cy="96" rx="28" ry="30" fill="#c78a6a" />
        <rect x="82" y="54" width="28" height="20" rx="6" fill="#c78a6a" />
        <ellipse cx="96" cy="54" rx="14" ry="4" fill="#9a5b32" opacity="0.55" />
        <path d="M138 118 Q138 78 164 78 Q190 78 190 118 Z" fill="#f7f2ec" />
        <ellipse cx="164" cy="118" rx="26" ry="5" fill="#d9c6bc" opacity="0.6" />
      </svg>
    ),
  },
};

export function BoardArt({ scene = 'arch', className, children }) {
  const art = SCENES[scene] || SCENES.arch;

  return (
    <div
      className={cn('relative overflow-hidden', className)}
      style={{ background: art.bg }}
      aria-hidden={!children}
    >
      <div className="absolute inset-0">{art.svg}</div>
      {children}
    </div>
  );
}

/**
 * Compact 3-tile vision board mosaic preview used on dashboard & template cards.
 */
export function BoardMosaic({
  palette = 'clay',
  scenes = ['arch', 'botanical', 'coast'],
  label,
  className,
}) {
  const bgMap = {
    clay: 'bg-[var(--color-tint-clay)]',
    sage: 'bg-[var(--color-tint-sage)]',
    mist: 'bg-[var(--color-tint-mist)]',
    sand: 'bg-[var(--color-tint-sand)]',
    blush: 'bg-[var(--color-tint-blush)]',
  };

  return (
    <div
      className={cn(
        'relative grid h-full w-full grid-cols-12 grid-rows-6 gap-1.5 p-2.5',
        bgMap[palette] || bgMap.sand,
        className
      )}
    >
      <BoardArt
        scene={scenes[0]}
        className="col-span-7 row-span-6 rounded-[var(--radius-sm)] shadow-[var(--shadow-xs)]"
      />
      <BoardArt
        scene={scenes[1]}
        className="col-span-5 row-span-3 rounded-[var(--radius-sm)] shadow-[var(--shadow-xs)]"
      />
      <BoardArt
        scene={scenes[2]}
        className="col-span-5 row-span-3 rounded-[var(--radius-sm)] shadow-[var(--shadow-xs)]"
      >
        {label && (
          <div className="absolute inset-x-1.5 bottom-1.5 rounded bg-white/90 px-1.5 py-0.5 text-[9px] font-medium tracking-wide text-[var(--color-ink)] backdrop-blur-xs">
            {label}
          </div>
        )}
      </BoardArt>
    </div>
  );
}

export default BoardArt;

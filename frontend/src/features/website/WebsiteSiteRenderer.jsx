import { useState } from 'react';
import { Calendar, Compass, Sparkles } from 'lucide-react';
import { getWebsiteFontPair } from './websiteConstants';
import { WebsiteImageNoteDialog } from './WebsiteImageNoteDialog';

function InteractiveImageTile({ item, className = '', imgClassName = '', onOpen }) {
  const hasNote = Boolean(
    item.note &&
    (item.note.title || item.note.description || item.note.relatedGoal || item.note.externalLink)
  );
  return (
    <button
      type="button"
      onClick={() => onOpen(item)}
      aria-label={`Open note for ${item.note?.title || item.alt || 'vision image'}`}
      className={`vc-focus-ring group relative block w-full cursor-pointer overflow-hidden rounded-xl text-left ${className}`}
    >
      <img
        src={item.url}
        alt={item.alt || item.note?.title || 'Vision board image'}
        loading="lazy"
        className={`h-full w-full object-cover transition duration-300 group-hover:scale-[1.03] ${imgClassName}`}
      />
      {hasNote && (
        <span className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/75 via-black/30 to-transparent p-3 text-white">
          <span className="block truncate text-xs font-bold">{item.note.title || 'Read note'}</span>
          {item.note.relatedGoal && (
            <span className="block truncate text-[10px] opacity-85">{item.note.relatedGoal}</span>
          )}
        </span>
      )}
    </button>
  );
}

/**
 * Shared React renderer for BOTH live builder preview AND published /site/:slug page.
 * Renders 6 genuinely distinct responsive layouts without iframes or dangerouslySetInnerHTML.
 */
export function WebsiteSiteRenderer({ website, content, previewMode = false }) {
  const [activeImage, setActiveImage] = useState(null);

  const layout = website?.layout || 'editorial';
  const theme = website?.theme || {};
  const dark = theme.mode === 'dark';
  const accent = theme.primaryColor || '#9A5B32';
  const bg = dark ? '#141311' : theme.backgroundColor || '#FAF8F5';
  const surface = dark ? '#1f1d1a' : '#FFFFFF';
  const ink = dark ? '#F4F1EB' : '#1C1917';
  const muted = dark ? '#B8B0A6' : '#57534E';
  const border = dark ? '#34302b' : '#E6E1D9';
  const fontPair = getWebsiteFontPair(theme.fontPairing);

  const sections = [...(website?.sections || [])]
    .filter((s) => s.enabled !== false)
    .sort((a, b) => a.order - b.order);

  const gallery = content?.gallery || [];
  const goals = content?.goals || [];
  const milestones = content?.milestones || [];
  const affirmations = content?.affirmations || [];
  const heroImageUrl = content?.heroImageUrl || gallery[0]?.url || null;
  const heroImageAlt = content?.heroImageAlt || website?.title || 'Vision board hero';

  const statusLabel = (s) =>
    s === 'completed' ? 'Completed' : s === 'in_progress' ? 'In progress' : 'Planned';

  const containerClass =
    layout === 'minimal'
      ? 'mx-auto max-w-2xl px-5 sm:px-8'
      : layout === 'editorial'
        ? 'mx-auto max-w-4xl px-5 sm:px-8'
        : 'mx-auto max-w-6xl px-5 sm:px-8';

  const renderHero = (section) => {
    const title = section.title || website?.title || 'My Vision';
    const subtitle = section.description || website?.subtitle || '';

    if (layout === 'portfolio') {
      return (
        <header key={section.id} className="py-12 sm:py-16">
          <div className={`${containerClass} grid items-center gap-8 md:grid-cols-12`}>
            <div className="space-y-4 md:col-span-7">
              <p className="text-xs font-bold tracking-[0.2em] uppercase" style={{ color: accent }}>
                Vision Portfolio
              </p>
              <h1
                className="text-3xl font-extrabold leading-tight sm:text-5xl"
                style={{ fontFamily: fontPair.heading }}
              >
                {title}
              </h1>
              {subtitle && (
                <p
                  className="max-w-xl text-sm leading-relaxed sm:text-base"
                  style={{ color: muted }}
                >
                  {subtitle}
                </p>
              )}
            </div>
            {heroImageUrl && (
              <div className="md:col-span-5">
                <div
                  className="aspect-[4/5] overflow-hidden rounded-2xl border shadow-lg"
                  style={{ borderColor: border }}
                >
                  <img
                    src={heroImageUrl}
                    alt={heroImageAlt}
                    className="h-full w-full object-cover"
                  />
                </div>
              </div>
            )}
          </div>
        </header>
      );
    }

    if (layout === 'magazine') {
      return (
        <header key={section.id} className="relative overflow-hidden py-16 sm:py-24">
          {heroImageUrl && (
            <img
              src={heroImageUrl}
              alt=""
              aria-hidden="true"
              className="absolute inset-0 h-full w-full object-cover opacity-25"
            />
          )}
          <div
            aria-hidden="true"
            className="absolute inset-0"
            style={{
              background: `linear-gradient(120deg, ${accent}dd, ${dark ? '#141311ee' : '#1c1917cc'})`,
            }}
          />
          <div className={`relative ${containerClass} text-white`}>
            <span className="inline-block rounded-full border border-white/30 px-3 py-1 text-[10px] font-bold tracking-[0.22em] uppercase">
              Feature Story
            </span>
            <h1
              className="mt-4 max-w-3xl text-3xl font-extrabold leading-[1.08] sm:text-6xl"
              style={{ fontFamily: fontPair.heading }}
            >
              {title}
            </h1>
            {subtitle && (
              <p className="mt-4 max-w-2xl text-sm leading-relaxed text-white/85 sm:text-lg">
                {subtitle}
              </p>
            )}
          </div>
        </header>
      );
    }

    if (layout === 'minimal') {
      return (
        <header
          key={section.id}
          className="border-b py-14 text-center sm:py-20"
          style={{ borderColor: border }}
        >
          <div className={containerClass}>
            <h1
              className="text-3xl font-extrabold leading-tight sm:text-5xl"
              style={{ fontFamily: fontPair.heading }}
            >
              {title}
            </h1>
            {subtitle && (
              <p
                className="mx-auto mt-4 max-w-lg text-sm leading-relaxed sm:text-base"
                style={{ color: muted }}
              >
                {subtitle}
              </p>
            )}
          </div>
        </header>
      );
    }

    // Editorial, Masonry, Grid hero
    return (
      <header key={section.id} className="py-12 sm:py-16">
        <div className={`${containerClass} space-y-5`}>
          <p className="text-xs font-bold tracking-[0.18em] uppercase" style={{ color: accent }}>
            {layout === 'masonry' ? 'Curated Visual Board' : 'Vision Board Site'}
          </p>
          <h1
            className="text-3xl font-extrabold leading-tight sm:text-5xl"
            style={{ fontFamily: fontPair.heading }}
          >
            {title}
          </h1>
          {subtitle && (
            <p className="max-w-2xl text-sm leading-relaxed sm:text-base" style={{ color: muted }}>
              {subtitle}
            </p>
          )}
          {heroImageUrl && layout === 'editorial' && (
            <div
              className="mt-6 aspect-[16/9] overflow-hidden rounded-2xl border shadow-md"
              style={{ borderColor: border }}
            >
              <img src={heroImageUrl} alt={heroImageAlt} className="h-full w-full object-cover" />
            </div>
          )}
        </div>
      </header>
    );
  };

  const renderSection = (section) => {
    if (section.type === 'hero') return renderHero(section);

    if (section.type === 'about') {
      if (!section.description) return null;
      return (
        <section key={section.id} className="py-8 sm:py-12">
          <div className={containerClass}>
            <div className={layout === 'minimal' ? 'space-y-3 text-center' : 'max-w-3xl space-y-3'}>
              <h2
                className="text-xl font-extrabold sm:text-2xl"
                style={{ fontFamily: fontPair.heading }}
              >
                {section.title || 'About this vision'}
              </h2>
              <p
                className="whitespace-pre-wrap text-sm leading-relaxed sm:text-base"
                style={{ color: muted }}
              >
                {section.description}
              </p>
            </div>
          </div>
        </section>
      );
    }

    if (section.type === 'goals') {
      if (goals.length === 0) return null;
      return (
        <section key={section.id} className="py-8 sm:py-12">
          <div className={`${containerClass} space-y-5`}>
            <div className={layout === 'minimal' ? 'text-center' : ''}>
              <h2
                className="text-xl font-extrabold sm:text-2xl"
                style={{ fontFamily: fontPair.heading }}
              >
                {section.title || 'Goals'}
              </h2>
              {section.description && (
                <p className="mt-1 text-sm" style={{ color: muted }}>
                  {section.description}
                </p>
              )}
            </div>

            <div
              className={
                layout === 'minimal'
                  ? 'divide-y'
                  : layout === 'portfolio'
                    ? 'grid gap-4 md:grid-cols-2'
                    : 'grid gap-4 sm:grid-cols-2 lg:grid-cols-3'
              }
              style={{ borderColor: border }}
            >
              {goals.map((g, i) => (
                <article
                  key={`${g.title}-${i}`}
                  className={
                    layout === 'minimal' ? 'py-4' : 'rounded-2xl border p-5 shadow-xs transition'
                  }
                  style={
                    layout === 'minimal'
                      ? { borderColor: border }
                      : { backgroundColor: surface, borderColor: border }
                  }
                >
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className="text-[11px] font-bold tracking-wider uppercase"
                      style={{ color: accent }}
                    >
                      {layout === 'portfolio' ? `0${i + 1} · ${g.category}` : g.category}
                    </span>
                    <span
                      className="rounded-full px-2 py-0.5 text-[10px] font-semibold"
                      style={{ backgroundColor: `${accent}1a`, color: accent }}
                    >
                      {statusLabel(g.status)}
                    </span>
                  </div>
                  <h3 className="mt-2 text-base font-extrabold">{g.title}</h3>
                  {g.description && (
                    <p
                      className="mt-1.5 text-xs leading-relaxed sm:text-sm"
                      style={{ color: muted }}
                    >
                      {g.description}
                    </p>
                  )}
                </article>
              ))}
            </div>
          </div>
        </section>
      );
    }

    if (section.type === 'gallery') {
      if (gallery.length === 0) return null;
      return (
        <section key={section.id} className="py-8 sm:py-12">
          <div className={`${containerClass} space-y-5`}>
            <div className={layout === 'minimal' ? 'text-center' : ''}>
              <h2
                className="text-xl font-extrabold sm:text-2xl"
                style={{ fontFamily: fontPair.heading }}
              >
                {section.title || 'Visual inspiration'}
              </h2>
              {section.description && (
                <p className="mt-1 text-sm" style={{ color: muted }}>
                  {section.description}
                </p>
              )}
            </div>

            {layout === 'masonry' ? (
              <div className="columns-1 gap-4 space-y-4 sm:columns-2 lg:columns-3">
                {gallery.map((item) => (
                  <div key={item.elementId} className="break-inside-avoid">
                    <InteractiveImageTile item={item} onOpen={setActiveImage} />
                  </div>
                ))}
              </div>
            ) : layout === 'magazine' ? (
              <div className="grid gap-4 md:grid-cols-12">
                {gallery.map((item, idx) => (
                  <div
                    key={item.elementId}
                    className={idx === 0 ? 'md:col-span-8' : 'md:col-span-4'}
                  >
                    <InteractiveImageTile
                      item={item}
                      className={idx === 0 ? 'aspect-[16/10]' : 'aspect-[4/3]'}
                      onOpen={setActiveImage}
                    />
                  </div>
                ))}
              </div>
            ) : (
              <div
                className={
                  layout === 'minimal'
                    ? 'grid gap-4 sm:grid-cols-2'
                    : 'grid gap-4 sm:grid-cols-2 lg:grid-cols-3'
                }
              >
                {gallery.map((item) => (
                  <InteractiveImageTile
                    key={item.elementId}
                    item={item}
                    className={layout === 'portfolio' ? 'aspect-[4/5]' : 'aspect-[4/3]'}
                    onOpen={setActiveImage}
                  />
                ))}
              </div>
            )}
          </div>
        </section>
      );
    }

    if (section.type === 'milestones') {
      if (milestones.length === 0) return null;
      return (
        <section key={section.id} className="py-8 sm:py-12">
          <div className={`${containerClass} space-y-5`}>
            <h2
              className={`text-xl font-extrabold sm:text-2xl ${layout === 'minimal' ? 'text-center' : ''}`}
              style={{ fontFamily: fontPair.heading }}
            >
              {section.title || 'Milestones'}
            </h2>
            <div
              className={
                layout === 'magazine' ? 'grid gap-3 border-l-4 pl-5 sm:grid-cols-2' : 'space-y-3'
              }
              style={{ borderColor: accent }}
            >
              {milestones.map((m, i) => (
                <div
                  key={`${m.title}-${i}`}
                  className="flex items-start justify-between gap-3 rounded-xl border p-4"
                  style={{ backgroundColor: surface, borderColor: border }}
                >
                  <div>
                    <h3 className="text-sm font-bold">{m.title}</h3>
                    {m.description && (
                      <p className="mt-1 text-xs" style={{ color: muted }}>
                        {m.description}
                      </p>
                    )}
                  </div>
                  {m.targetDate && (
                    <span
                      className="inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold tabular-nums"
                      style={{ backgroundColor: `${accent}18`, color: accent }}
                    >
                      <Calendar className="h-3 w-3" aria-hidden="true" />
                      {m.targetDate}
                    </span>
                  )}
                </div>
              ))}
            </div>
          </div>
        </section>
      );
    }

    if (section.type === 'affirmations') {
      if (affirmations.length === 0) return null;
      return (
        <section key={section.id} className="py-8 sm:py-12">
          <div className={`${containerClass} space-y-4`}>
            <h2
              className={`flex items-center gap-2 text-xl font-extrabold sm:text-2xl ${layout === 'minimal' ? 'justify-center' : ''}`}
              style={{ fontFamily: fontPair.heading }}
            >
              <Compass className="h-5 w-5" style={{ color: accent }} aria-hidden="true" />
              <span>{section.title || 'Affirmations'}</span>
            </h2>
            <div className="grid gap-3 sm:grid-cols-2">
              {affirmations.map((text, idx) => (
                <blockquote
                  key={idx}
                  className="rounded-xl border-l-4 p-4 text-sm italic leading-relaxed"
                  style={{
                    backgroundColor: surface,
                    borderLeftColor: accent,
                    color: ink,
                  }}
                >
                  &ldquo;{text}&rdquo;
                </blockquote>
              ))}
            </div>
          </div>
        </section>
      );
    }

    if (section.type === 'closing') {
      return (
        <section key={section.id} className="py-12 sm:py-16">
          <div className={containerClass}>
            <div
              className="rounded-2xl border p-8 text-center"
              style={{ backgroundColor: surface, borderColor: border }}
            >
              <h2
                className="text-xl font-extrabold sm:text-2xl"
                style={{ fontFamily: fontPair.heading }}
              >
                {section.title || 'Looking ahead'}
              </h2>
              {section.description && (
                <p
                  className="mx-auto mt-2 max-w-xl text-sm leading-relaxed"
                  style={{ color: muted }}
                >
                  {section.description}
                </p>
              )}
            </div>
          </div>
        </section>
      );
    }

    return null;
  };

  return (
    <div
      data-website-layout={layout}
      data-website-mode={dark ? 'dark' : 'light'}
      className={previewMode ? 'min-h-[420px] w-full' : 'min-h-screen w-full'}
      style={{
        backgroundColor: bg,
        color: ink,
        fontFamily: fontPair.body,
      }}
    >
      {sections.map(renderSection)}

      <footer
        className="border-t py-6 text-center text-xs"
        style={{ borderColor: border, color: muted }}
      >
        <span className="inline-flex items-center gap-1.5">
          <Sparkles className="h-3.5 w-3.5" style={{ color: accent }} aria-hidden="true" />
          Created with VisionCraft
        </span>
      </footer>

      <WebsiteImageNoteDialog
        item={activeImage}
        dark={dark}
        accentColor={accent}
        onClose={() => setActiveImage(null)}
      />
    </div>
  );
}

export default WebsiteSiteRenderer;

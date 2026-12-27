import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ImageOff, LockKeyhole, Sparkles } from 'lucide-react';
import { Button, Input, Spinner } from '@/components/ui';
import { STICKER_ICON_MAP } from '@/features/editor/editorConstants';
import { isRichTextHtml, sanitizeRichTextHtml } from '@/features/editor/richTextUtils';
import {
  getPublicBoardShareRequest,
  verifyPublicSharePasswordRequest,
} from '@/services/sharingService';

const SHADOWS = {
  none: 'none',
  sm: '0 2px 10px rgba(28, 25, 23, 0.08)',
  md: '0 8px 24px rgba(28, 25, 23, 0.12)',
  lg: '0 16px 40px rgba(28, 25, 23, 0.18)',
};

function SharedCanvas({ board }) {
  const wrapperRef = useRef(null);
  const canvas = board.canvasSettings || {};
  const canvasWidth = Math.max(1, Number(canvas.width) || 1600);
  const canvasHeight = Math.max(1, Number(canvas.height) || 1200);
  const backgroundUrl = canvas.backgroundImageUrl;

  const [renderedWidth, setRenderedWidth] = useState(0);

  useLayoutEffect(() => {
    const node = wrapperRef.current;
    if (!node) return undefined;

    const measure = () => {
      const next = node.getBoundingClientRect().width || node.clientWidth || 0;
      if (next > 0) setRenderedWidth(next);
    };

    measure();
    if (typeof ResizeObserver === 'undefined') {
      window.addEventListener('resize', measure);
      return () => window.removeEventListener('resize', measure);
    }

    const observer = new ResizeObserver(measure);
    observer.observe(node);
    return () => observer.disconnect();
  }, [canvasWidth]);

  // Scale the exact board coordinate plane proportionally so fonts, padding,
  // borders, radii, shadows, images, and stickers match desktop on every screen size.
  const effectiveWidth =
    renderedWidth > 0 ? Math.min(renderedWidth, 1440) : Math.min(canvasWidth, 1440);
  const scale = effectiveWidth / canvasWidth;
  const scaledHeight = Math.round(canvasHeight * scale);

  const visibleElements = useMemo(
    () =>
      [...(board.elements || [])]
        .filter((element) => !element.hidden)
        .sort((a, b) => (a.zIndex ?? 0) - (b.zIndex ?? 0)),
    [board.elements]
  );

  return (
    <div ref={wrapperRef} className="mx-auto w-full max-w-[1440px]">
      <div
        className="relative w-full overflow-hidden rounded-xl border border-[var(--color-border)] shadow-[var(--shadow-lg)] sm:rounded-2xl"
        aria-label={`Read-only vision board: ${board.title}`}
        style={{
          height: renderedWidth > 0 ? `${scaledHeight}px` : undefined,
          aspectRatio: renderedWidth > 0 ? undefined : `${canvasWidth} / ${canvasHeight}`,
          backgroundColor: canvas.backgroundColor || '#f7f5f0',
        }}
      >
        <div
          data-shared-canvas-plane="true"
          style={{
            position: 'absolute',
            top: 0,
            left: 0,
            width: `${canvasWidth}px`,
            height: `${canvasHeight}px`,
            transform: `scale(${scale})`,
            transformOrigin: 'top left',
            visibility: renderedWidth > 0 ? 'visible' : 'hidden',
          }}
        >
          {backgroundUrl && (
            <div
              aria-hidden="true"
              style={{
                position: 'absolute',
                inset: 0,
                backgroundImage: `url("${backgroundUrl.replaceAll('"', '%22')}")`,
                backgroundPosition: 'center',
                backgroundSize: 'cover',
                backgroundRepeat: 'no-repeat',
                opacity: canvas.backgroundOpacity ?? 1,
                pointerEvents: 'none',
              }}
            />
          )}

          {visibleElements.map((element) => {
            const style = element.styles || {};
            const content = element.content || {};
            const Sticker = content.stickerKey
              ? STICKER_ICON_MAP[content.stickerKey] || STICKER_ICON_MAP.sparkles
              : null;
            const circle = element.type === 'shape' && content.shapeKind === 'circle';
            const borderWidth = style.borderWidth || 0;
            const placement = {
              position: 'absolute',
              left: 0,
              top: 0,
              width: `${element.width}px`,
              height: `${element.height}px`,
              zIndex: element.zIndex ?? 0,
              opacity: element.opacity ?? 1,
              transform: `translate3d(${element.x}px, ${element.y}px, 0) rotate(${element.rotation || 0}deg)`,
              transformOrigin: 'center center',
            };
            const innerStyle = {
              borderRadius: circle ? '9999px' : `${style.borderRadius || 0}px`,
              border:
                borderWidth > 0
                  ? `${borderWidth}px solid ${style.borderColor || '#9A5B32'}`
                  : 'none',
              boxShadow: SHADOWS[style.shadow] || 'none',
              backgroundColor:
                element.type === 'image' ? 'transparent' : style.backgroundColor || 'transparent',
            };

            return (
              <div key={element.id} data-element-type={element.type} style={placement}>
                <div
                  className="flex h-full w-full items-center justify-center overflow-hidden"
                  style={innerStyle}
                >
                  {element.type === 'image' &&
                    (content.url ? (
                      <img
                        src={content.url}
                        alt={content.alt || 'Vision board image'}
                        draggable="false"
                        className="h-full w-full"
                        style={{ objectFit: content.fit || 'cover' }}
                      />
                    ) : (
                      <div className="flex h-full w-full flex-col items-center justify-center gap-1 bg-[#EFEAE2] text-xs text-[#78716C]">
                        <ImageOff className="h-5 w-5" aria-hidden="true" />
                        Image unavailable
                      </div>
                    ))}
                  {element.type === 'text' &&
                    (isRichTextHtml(content.text || '') ? (
                      <div
                        className="vc-rich-text h-full w-full break-words"
                        style={{
                          fontFamily: style.fontFamily || 'Poppins, sans-serif',
                          fontSize: `${style.fontSize || 24}px`,
                          fontWeight: style.fontWeight || 600,
                          color: style.color || '#1C1917',
                          textAlign: style.textAlign || 'left',
                          lineHeight: style.lineHeight || 1.35,
                          letterSpacing: `${style.letterSpacing || 0}px`,
                          padding: `${style.padding ?? 8}px`,
                        }}
                        dangerouslySetInnerHTML={{
                          __html: sanitizeRichTextHtml(content.text || ''),
                        }}
                      />
                    ) : (
                      <div
                        className="h-full w-full whitespace-pre-wrap break-words"
                        style={{
                          fontFamily: style.fontFamily || 'Poppins, sans-serif',
                          fontSize: `${style.fontSize || 24}px`,
                          fontWeight: style.fontWeight || 600,
                          color: style.color || '#1C1917',
                          textAlign: style.textAlign || 'left',
                          lineHeight: style.lineHeight || 1.35,
                          letterSpacing: `${style.letterSpacing || 0}px`,
                          padding: `${style.padding ?? 8}px`,
                        }}
                      >
                        {content.text}
                      </div>
                    ))}
                  {element.type === 'shape' && <div className="h-full w-full" />}
                  {element.type === 'sticker' && Sticker && (
                    <Sticker
                      className="h-[88%] w-[88%]"
                      strokeWidth={1.75}
                      style={{ color: style.color || '#9A5B32' }}
                      aria-hidden="true"
                    />
                  )}
                </div>
              </div>
            );
          })}
        </div>
        <span className="sr-only">Read only. Editing is unavailable.</span>
      </div>
    </div>
  );
}

export function PublicSharePage() {
  const { token = '' } = useParams();
  const [board, setBoard] = useState(null);
  const [passwordRequired, setPasswordRequired] = useState(false);
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [verifying, setVerifying] = useState(false);

  const load = useCallback(
    async (shareAccessToken = '') => {
      setLoading(true);
      setError('');
      try {
        const result = await getPublicBoardShareRequest(token, shareAccessToken);
        setPasswordRequired(result.passwordRequired);
        setBoard(result.board);
        if (result.board?.title) document.title = `${result.board.title} · VisionCraft`;
        else document.title = 'Shared vision board · VisionCraft';
      } catch (requestError) {
        setBoard(null);
        setPasswordRequired(false);
        setError(requestError.message || 'This share link is unavailable, expired, or revoked.');
      } finally {
        setLoading(false);
      }
    },
    [token]
  );

  useEffect(() => {
    const meta = document.createElement('meta');
    meta.name = 'robots';
    meta.content = 'noindex, nofollow, noarchive';
    document.head.append(meta);
    load();
    return () => {
      meta.remove();
      document.title = 'VisionCraft — Creative Vision Board Platform';
    };
  }, [load]);

  const handlePasswordSubmit = useCallback(
    async (event) => {
      event.preventDefault();
      setVerifying(true);
      setError('');
      try {
        const result = await verifyPublicSharePasswordRequest(token, password);
        setPassword('');
        await load(result.accessToken);
      } catch (requestError) {
        setError(requestError.message || 'Incorrect password.');
      } finally {
        setVerifying(false);
      }
    },
    [load, password, token]
  );

  const content = useMemo(() => {
    if (loading)
      return (
        <div className="flex min-h-[60vh] items-center justify-center">
          <Spinner size="lg" tone="accent" label="Loading shared board" />
        </div>
      );
    if (passwordRequired) {
      return (
        <div className="mx-auto flex min-h-[60vh] max-w-md items-center px-4 py-12">
          <form
            onSubmit={handlePasswordSubmit}
            className="w-full space-y-5 rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-6 shadow-[var(--shadow-md)]"
          >
            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-[var(--color-accent-soft)] text-[var(--color-accent)]">
              <LockKeyhole className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <h1 className="text-xl font-semibold">This board is password protected</h1>
              <p className="mt-1 text-sm text-[var(--color-muted)]">
                Enter the password shared with you to view this board.
              </p>
            </div>
            <Input
              label="Share password"
              type="password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              autoComplete="off"
              required
              error={error}
            />
            <Button type="submit" fullWidth loading={verifying} disabled={!password}>
              View board
            </Button>
          </form>
        </div>
      );
    }
    if (!board) {
      return (
        <div className="mx-auto flex min-h-[60vh] max-w-lg flex-col items-center justify-center px-4 text-center">
          <LockKeyhole className="h-10 w-10 text-[var(--color-subtle)]" aria-hidden="true" />
          <h1 className="mt-4 text-xl font-semibold">Shared board unavailable</h1>
          <p role="alert" className="mt-2 text-sm text-[var(--color-muted)]">
            {error || 'This link may have expired or been revoked.'}
          </p>
          <Link className="mt-5 text-sm font-medium text-[var(--color-accent)] underline" to="/">
            Go to VisionCraft
          </Link>
        </div>
      );
    }
    return (
      <main className="mx-auto w-full max-w-[1600px] space-y-5 overflow-x-hidden px-3 py-6 sm:px-6 sm:py-8 lg:px-10">
        <div className="mx-auto max-w-[1440px]">
          <p className="text-xs font-medium uppercase tracking-[0.18em] text-[var(--color-accent)]">
            Shared vision board
          </p>
          <h1 className="vc-font-display mt-1 text-2xl font-semibold sm:text-4xl">{board.title}</h1>
          {board.description && (
            <p className="mt-2 max-w-3xl text-sm leading-relaxed text-[var(--color-muted)]">
              {board.description}
            </p>
          )}
        </div>
        <SharedCanvas board={board} />
        <p className="mx-auto flex max-w-[1440px] items-center justify-end gap-1.5 text-xs text-[var(--color-subtle)]">
          <Sparkles className="h-3.5 w-3.5" aria-hidden="true" /> Shared with VisionCraft
        </p>
      </main>
    );
  }, [board, error, handlePasswordSubmit, loading, password, passwordRequired, verifying]);

  return (
    <div className="min-h-screen bg-[var(--color-canvas)] text-[var(--color-ink)]">{content}</div>
  );
}

export default PublicSharePage;

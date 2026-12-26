import { afterEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import {
  EXPORT_PRESETS,
  computeFitFillRect,
  formatAspectRatio,
  resolvePresetDimensions,
  sanitizeExportFilename,
  validateExportDimensions,
} from '@/features/export/exportPresets';
import {
  isSafeExportImageUrl,
  loadCorsImage,
  resolveExportImages,
} from '@/features/export/exportAssetResolver';
import { escapeHtml, generateStandaloneHtml } from '@/features/export/exportHtmlGenerator';
import {
  encodeCanvasToBlob,
  renderBoardToCanvas,
  validateDocumentForExport,
} from '@/features/export/exportRenderer';
import { ExportModal } from '@/features/export/ExportModal';
import { triggerBlobDownload } from '@/features/export/exportService';
import { runBoardExport } from '@/features/export/exportService';

const CANVAS = {
  width: 1600,
  height: 1200,
  backgroundColor: '#F7F5F0',
  backgroundType: 'color',
  backgroundImageUrl: null,
  backgroundOpacity: 1,
};

const ELEMENTS = [
  {
    id: 'txt-1',
    type: 'text',
    x: 100,
    y: 120,
    width: 600,
    height: 140,
    rotation: 0,
    zIndex: 2,
    opacity: 1,
    hidden: false,
    content: { text: '2027 Studio Vision <script>alert(1)</script>' },
    styles: { fontFamily: 'Poppins', fontSize: 56, fontWeight: 800, color: '#1C1917' },
  },
  {
    id: 'shp-1',
    type: 'shape',
    x: 80,
    y: 80,
    width: 400,
    height: 300,
    rotation: 12,
    zIndex: 1,
    opacity: 0.9,
    hidden: false,
    content: { shapeKind: 'rounded-rectangle' },
    styles: {
      backgroundColor: '#EFE6DC',
      borderRadius: 24,
      borderWidth: 2,
      borderColor: '#9A5B32',
    },
  },
  {
    id: 'stk-1',
    type: 'sticker',
    x: 900,
    y: 200,
    width: 120,
    height: 120,
    rotation: -8,
    zIndex: 3,
    opacity: 1,
    hidden: false,
    content: { stickerKey: 'star' },
    styles: { color: '#9A5B32' },
  },
  {
    id: 'img-1',
    type: 'image',
    x: 200,
    y: 400,
    width: 500,
    height: 360,
    rotation: 0,
    zIndex: 1,
    opacity: 1,
    hidden: false,
    content: {
      url: 'https://res.cloudinary.com/demo/image/upload/sample.jpg',
      alt: 'Dream "Studio"',
      fit: 'cover',
    },
    styles: { borderRadius: 16 },
  },
  {
    id: 'hid-1',
    type: 'text',
    x: 0,
    y: 0,
    width: 200,
    height: 80,
    zIndex: 5,
    hidden: true,
    content: { text: 'SECRET_HIDDEN_TEXT' },
    styles: {},
  },
];

describe('exportPresets & URL/dimension validation', () => {
  it('defines exact preset dimensions and formats aspect ratios cleanly', () => {
    const byId = Object.fromEntries(EXPORT_PRESETS.map((p) => [p.id, p]));
    expect(byId['square-post']).toMatchObject({ width: 1080, height: 1080 });
    expect(byId['portrait-post']).toMatchObject({ width: 1080, height: 1350 });
    expect(byId['landscape-post']).toMatchObject({ width: 1200, height: 675 });
    expect(byId.story).toMatchObject({ width: 1080, height: 1920 });
    expect(byId['wallpaper-iphone']).toMatchObject({
      width: 1170,
      height: 2532,
      isWallpaper: true,
    });
    expect(byId['wallpaper-android']).toMatchObject({
      width: 1080,
      height: 2400,
      isWallpaper: true,
    });
    expect(byId['wallpaper-promax']).toMatchObject({
      width: 1290,
      height: 2796,
      isWallpaper: true,
    });
    expect(byId['hd-landscape']).toMatchObject({ width: 1920, height: 1080 });

    expect(resolvePresetDimensions('original', CANVAS)).toEqual({
      width: 1600,
      height: 1200,
      isWallpaper: false,
    });
    expect(formatAspectRatio(1080, 1350)).toBe('4:5');
    expect(formatAspectRatio(1920, 1080)).toBe('16:9');
  });

  it('validates custom dimensions, rejects unsafe values and >12 MP', () => {
    expect(validateExportDimensions(1080, 1350)).toBeNull();
    expect(validateExportDimensions(50, 50)).toMatch(/at least/i);
    expect(validateExportDimensions(5000, 1000)).toMatch(/4096/);
    expect(validateExportDimensions(4000, 4000)).toMatch(/12 MP/i);
    expect(validateExportDimensions(1080.5, 1350)).toMatch(/whole numbers/i);
  });

  it('computes non-distorting fit and fill rects with clamped offsets', () => {
    const fit = computeFitFillRect({
      srcWidth: 1600,
      srcHeight: 1200,
      destWidth: 1080,
      destHeight: 1920,
      fitMode: 'fit',
    });
    expect(fit.width).toBeCloseTo(1080, 1);
    expect(fit.height).toBeCloseTo(810, 1);
    expect(fit.x).toBeCloseTo(0, 1);
    expect(fit.y).toBeCloseTo((1920 - 810) / 2, 1);

    const fill = computeFitFillRect({
      srcWidth: 1600,
      srcHeight: 1200,
      destWidth: 1080,
      destHeight: 1920,
      fitMode: 'fill',
      offsetX: 5, // clamped to 1
    });
    expect(fill.height).toBeCloseTo(1920, 1);
    expect(fill.width).toBeCloseTo(2560, 1);
    expect(fill.x).toBeCloseTo(0, 1);
  });

  it('sanitizes filenames without internal IDs and enforces safe image URL schemes', () => {
    expect(
      sanitizeExportFilename({
        title: 'My 2027 Vision Board!!',
        format: 'png',
        width: 1080,
        height: 1350,
      })
    ).toBe('visioncraft-my-2027-vision-board-1080x1350.png');
    expect(
      sanitizeExportFilename({ title: '../../bad/path', format: 'html', width: 1600, height: 1200 })
    ).toBe('visioncraft-bad-path.html');

    expect(isSafeExportImageUrl('https://res.cloudinary.com/demo/image/upload/a.png')).toBe(true);
    expect(isSafeExportImageUrl('http://assets.example.test/a.png')).toBe(false);
    expect(isSafeExportImageUrl('data:image/png;base64,iVBOR')).toBe(true);
    expect(isSafeExportImageUrl('javascript:alert(1)')).toBe(false);
    expect(isSafeExportImageUrl('data:text/html;base64,PHNjcmlwdD4=')).toBe(false);
    expect(isSafeExportImageUrl('data:image/svg+xml;base64,PHN2Zz4=')).toBe(false);
  });

  it('rejects unsupported element types during document validation', () => {
    const res = validateDocumentForExport({
      canvasSettings: CANVAS,
      elements: [{ id: 'bad', type: 'iframe', hidden: false }],
      width: 1080,
      height: 1080,
    });
    expect(res.valid).toBe(false);
    expect(res.error).toMatch(/iframe/i);
  });
});

describe('export asset and failure recovery', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it('reports missing and inaccessible assets without allowing an unapproved download', async () => {
    const result = await resolveExportImages({
      canvasSettings: { ...CANVAS, backgroundType: 'image', backgroundImageUrl: '' },
      elements: [
        { type: 'image', content: { url: '' }, metadata: { label: 'Missing photo' } },
        {
          type: 'image',
          content: { url: 'javascript:alert(1)' },
          metadata: { label: 'Unsafe photo' },
        },
      ],
    });
    expect(result.blocked).toBe(true);
    expect(result.issues).toHaveLength(2);
    expect(result.issues.map((issue) => issue.reason)).toEqual([
      'Missing image asset URL',
      'Unsupported image URL scheme',
    ]);
    expect(result.loadedImages.size).toBe(0);
  });

  it('rejects image request failures and times out instead of waiting indefinitely', async () => {
    let image;
    class ControlledImage {
      constructor() {
        image = this;
      }
      onload = null;
      onerror = null;
      crossOrigin = null;
      decoding = null;
      src = '';
    }
    vi.stubGlobal('Image', ControlledImage);

    const failed = loadCorsImage('https://assets.example.test/fail.jpg', 50);
    expect(image.crossOrigin).toBe('anonymous');
    image.onerror();
    await expect(failed).rejects.toThrow(/could not be loaded/i);

    const timed = loadCorsImage('https://assets.example.test/timeout.jpg', 5);
    await expect(timed).rejects.toThrow(/timed out/i);
    expect(image.src).toBe('');
  });

  it('cancels pending image requests and releases the image source', async () => {
    let image;
    class ControlledImage {
      constructor() {
        image = this;
      }
      onload = null;
      onerror = null;
      crossOrigin = null;
      decoding = null;
      src = '';
    }
    vi.stubGlobal('Image', ControlledImage);
    const controller = new AbortController();
    const pending = loadCorsImage('https://assets.example.test/slow.jpg', 1000, controller.signal);
    controller.abort();
    await expect(pending).rejects.toMatchObject({ name: 'AbortError' });
    expect(image.src).toBe('');
    expect(image.onload).toBeNull();
    expect(image.onerror).toBeNull();
  });

  it('keeps failed and cancelled image exports from reaching download generation', async () => {
    const createdImages = [];
    class FailingImage {
      constructor() {
        createdImages.push(this);
        this.onload = null;
        this.onerror = null;
        this.crossOrigin = null;
        this.decoding = null;
        this._src = '';
      }
      get src() {
        return this._src;
      }
      set src(value) {
        this._src = value;
        if (value) queueMicrotask(() => this.onerror?.());
      }
    }
    vi.stubGlobal('Image', FailingImage);
    const imageElement = {
      id: 'failed-image',
      type: 'image',
      x: 0,
      y: 0,
      width: 100,
      height: 100,
      content: { url: 'https://assets.example.test/missing.png' },
      styles: {},
      zIndex: 0,
      hidden: false,
    };
    const options = {
      boardTitle: 'Failure test',
      canvasSettings: CANVAS,
      elements: [imageElement],
      format: 'png',
      width: 1080,
      height: 1080,
    };

    await expect(runBoardExport(options)).rejects.toMatchObject({
      assetIssues: [
        expect.objectContaining({ reason: expect.stringMatching(/could not be loaded/i) }),
      ],
    });
    expect(createdImages).toHaveLength(1);

    const controller = new AbortController();
    class PendingImage extends FailingImage {
      set src(value) {
        this._src = value;
      }
      get src() {
        return this._src;
      }
    }
    vi.stubGlobal('Image', PendingImage);
    const cancelled = runBoardExport({ ...options, signal: controller.signal });
    controller.abort();
    await expect(cancelled).rejects.toMatchObject({ name: 'AbortError' });
  });

  it('keeps the export modal recoverable after an image-load failure', async () => {
    class FailingImage {
      constructor() {
        this.onload = null;
        this.onerror = null;
        this.crossOrigin = null;
        this.decoding = null;
        this._src = '';
      }
      get src() {
        return this._src;
      }
      set src(value) {
        this._src = value;
        if (value) queueMicrotask(() => this.onerror?.());
      }
    }
    vi.stubGlobal('Image', FailingImage);
    render(
      <ExportModal
        open
        boardTitle="Image recovery"
        canvasSettings={CANVAS}
        elements={[
          {
            id: 'missing-image',
            type: 'image',
            x: 10,
            y: 10,
            width: 100,
            height: 100,
            content: { url: 'https://assets.example.test/missing.png' },
            metadata: { label: 'Missing QA image' },
          },
        ]}
      />
    );
    fireEvent.click(screen.getByRole('button', { name: 'Export PNG' }));
    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent(/image asset.*could not be loaded/i);
    expect(alert).toHaveTextContent(/Missing QA image/);
    expect(screen.getByRole('button', { name: /continue without missing images/i })).toBeEnabled();
    expect(screen.getByRole('button', { name: 'Export PNG' })).toBeEnabled();
  });

  it('uses a corrected asset on retry after a failed image request', async () => {
    let image;
    class RetryImage {
      constructor() {
        image = this;
        this.onload = null;
        this.onerror = null;
        this.crossOrigin = null;
        this.decoding = null;
        this._src = '';
      }
      get src() {
        return this._src;
      }
      set src(value) {
        this._src = value;
        if (value) queueMicrotask(() => this.onload?.());
      }
    }
    vi.stubGlobal('Image', RetryImage);
    const result = await resolveExportImages({
      canvasSettings: CANVAS,
      elements: [
        {
          type: 'image',
          content: { url: 'data:image/png;base64,iVBORw0KGgo=' },
          metadata: { label: 'Corrected photo' },
        },
      ],
    });
    expect(image.crossOrigin).toBe('anonymous');
    expect(result.blocked).toBe(false);
    expect(result.issues).toEqual([]);
    expect(result.loadedImages.size).toBe(1);
  });

  it('releases canvas backing memory when context creation fails', async () => {
    const originalCreateElement = document.createElement.bind(document);
    let canvas;
    vi.spyOn(document, 'createElement').mockImplementation((tag) => {
      const element = originalCreateElement(tag);
      if (tag === 'canvas') {
        canvas = element;
        element.getContext = vi.fn(() => null);
      }
      return element;
    });

    await expect(
      renderBoardToCanvas({
        canvasSettings: CANVAS,
        elements: [],
        outputWidth: 1080,
        outputHeight: 1080,
      })
    ).rejects.toThrow(/initialize canvas/i);
    expect(canvas.width).toBe(0);
    expect(canvas.height).toBe(0);
  });

  it('releases canvas backing memory when Blob encoding fails', async () => {
    const canvas = {
      width: 1080,
      height: 1080,
      toBlob: (callback) => callback(null),
    };
    await expect(encodeCanvasToBlob(canvas, 'png')).rejects.toThrow(/encode/i);
    expect(canvas.width).toBe(0);
    expect(canvas.height).toBe(0);
  });

  it('cleans the temporary link and object URL when the browser rejects a download', () => {
    const originalCreateElement = document.createElement.bind(document);
    let link;
    vi.stubGlobal('URL', {
      createObjectURL: vi.fn(() => 'blob:export-test'),
      revokeObjectURL: vi.fn(),
    });
    vi.spyOn(document, 'createElement').mockImplementation((tag) => {
      const element = originalCreateElement(tag);
      if (tag === 'a') {
        link = element;
        vi.spyOn(element, 'click').mockImplementation(() => {
          throw new Error('Download was blocked.');
        });
      }
      return element;
    });

    expect(() => triggerBlobDownload(new Blob(['export']), 'board.png')).toThrow(/blocked/i);
    expect(document.body.contains(link)).toBe(false);
    expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:export-test');
  });
});

describe('Standalone HTML export security & fidelity', () => {
  it('escapes untrusted text, omits hidden elements, includes restrictive CSP & zero scripts', () => {
    expect(escapeHtml('<script>"test"&\'x\'</script>')).toBe(
      '&lt;script&gt;&quot;test&quot;&amp;&#39;x&#39;&lt;/script&gt;'
    );

    const out = generateStandaloneHtml({
      boardTitle: 'My <Board> "2027"',
      canvasSettings: CANVAS,
      elements: ELEMENTS,
      assetMode: 'remote',
    });

    expect(out.html).toContain('<!doctype html>');
    expect(out.html).toContain('Content-Security-Policy');
    expect(out.html).toContain("default-src 'none'");
    expect(out.html).toContain('&lt;script&gt;alert(1)&lt;/script&gt;');
    expect(out.html).not.toContain('<script>alert(1)</script>');
    expect(out.html).not.toContain('<script');
    expect(out.html).not.toContain('SECRET_HIDDEN_TEXT');
    expect(out.html).toContain('<svg');
    expect(out.usesRemoteAssets).toBe(true);
    expect(out.html).toContain('https://res.cloudinary.com/demo/image/upload/sample.jpg');
  });

  it('uses strict img-src data: CSP when all images are safely embedded', () => {
    const embeddedOnly = ELEMENTS.map((el) =>
      el.type === 'image'
        ? { ...el, content: { ...el.content, url: 'data:image/png;base64,iVBORw0KGgo=' } }
        : el
    );
    const out = generateStandaloneHtml({
      boardTitle: 'Offline Board',
      canvasSettings: CANVAS,
      elements: embeddedOnly,
      assetMode: 'embedded',
    });
    expect(out.usesRemoteAssets).toBe(false);
    expect(out.html).toContain('img-src data:;');
    expect(out.byteSize).toBeGreaterThan(0);
  });

  it('keeps remote background URLs inside a quoted CSS string and restricts CSP to HTTPS', () => {
    const out = generateStandaloneHtml({
      boardTitle: 'CSS safety',
      canvasSettings: {
        ...CANVAS,
        backgroundType: 'image',
        backgroundImageUrl: "https://assets.example.test/bg.png');background-color:red;/*",
      },
      elements: [],
      assetMode: 'remote',
    });
    const doc = new DOMParser().parseFromString(out.html, 'text/html');
    const background = doc.querySelector('.vc-bg-img');
    expect(background.style.backgroundColor).toBe('');
    expect(background.style.backgroundImage).toContain('background-color:red');
    const policy = doc.querySelector('meta[http-equiv="Content-Security-Policy"]').content;
    expect(policy).toContain('img-src data: https:');
    expect(policy).not.toContain('http:;');
  });

  it('enforces the offline embedding budget for pre-embedded data URLs', async () => {
    const { MAX_EMBEDDED_HTML_BYTES } = await import('@/features/export/exportConstants');
    const oversized = `data:image/png;base64,${'a'.repeat(MAX_EMBEDDED_HTML_BYTES)}`;
    const out = generateStandaloneHtml({
      boardTitle: 'Large Offline Board',
      canvasSettings: CANVAS,
      elements: [
        {
          ...ELEMENTS.find((element) => element.type === 'image'),
          content: { url: oversized, alt: 'large image' },
        },
      ],
      assetMode: 'embedded',
    });
    expect(out.exceededSizeLimit).toBe(true);
    expect(out.omittedAssetsCount).toBe(1);
    expect(out.sizeOmittedAssetsCount).toBe(1);
    expect(out.html).not.toContain(oversized);
  });

  it('distinguishes unavailable assets from assets omitted by the size limit', () => {
    const image = ELEMENTS.find((element) => element.type === 'image');
    const out = generateStandaloneHtml({
      boardTitle: 'Unavailable image',
      canvasSettings: CANVAS,
      elements: [{ ...image, content: { ...image.content, url: '' } }],
      assetMode: 'embedded',
    });
    expect(out.omittedAssetsCount).toBe(1);
    expect(out.sizeOmittedAssetsCount).toBe(0);
    expect(out.exceededSizeLimit).toBe(false);
  });
});

describe('Raster Canvas rendering & encoding (mocked Canvas 2D)', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('renders elements, encodes PNG/JPG with quality, and releases canvas memory', async () => {
    const mockCtx = {
      fillStyle: '',
      strokeStyle: '',
      lineWidth: 1,
      globalAlpha: 1,
      font: '',
      textBaseline: '',
      textAlign: '',
      shadowColor: '',
      shadowBlur: 0,
      shadowOffsetY: 0,
      fillRect: vi.fn(),
      beginPath: vi.fn(),
      moveTo: vi.fn(),
      lineTo: vi.fn(),
      quadraticCurveTo: vi.fn(),
      closePath: vi.fn(),
      rect: vi.fn(),
      clip: vi.fn(),
      save: vi.fn(),
      restore: vi.fn(),
      translate: vi.fn(),
      scale: vi.fn(),
      rotate: vi.fn(),
      stroke: vi.fn(),
      fill: vi.fn(),
      drawImage: vi.fn(),
      measureText: vi.fn(() => ({ width: 50 })),
      fillText: vi.fn(),
    };

    const origCreate = document.createElement.bind(document);
    let lastCanvas;
    let toBlobArgs;
    vi.spyOn(document, 'createElement').mockImplementation((tag) => {
      const el = origCreate(tag);
      if (tag === 'canvas') {
        lastCanvas = el;
        el.getContext = vi.fn(() => mockCtx);
        el.toBlob = vi.fn((cb, mime, quality) => {
          toBlobArgs = { mime, quality };
          cb(new Blob(['img-bytes'], { type: mime }));
        });
      }
      return el;
    });

    const originalSnapshot = JSON.stringify(ELEMENTS);

    const canvas = await renderBoardToCanvas({
      canvasSettings: CANVAS,
      elements: ELEMENTS.filter((e) => e.type !== 'sticker' && e.type !== 'image').map((element) =>
        element.type === 'text'
          ? { ...element, styles: { ...element.styles, letterSpacing: 2 } }
          : element
      ),
      outputWidth: 1080,
      outputHeight: 1350,
      fitMode: 'fit',
      format: 'jpg',
    });

    expect(canvas.width).toBe(1080);
    expect(canvas.height).toBe(1350);
    expect(mockCtx.fillText.mock.calls.length).toBeGreaterThan(20);

    const blob = await encodeCanvasToBlob(canvas, 'jpg', 0.85);
    expect(blob.type).toBe('image/jpeg');
    expect(toBlobArgs).toEqual({ mime: 'image/jpeg', quality: 0.85 });
    expect(lastCanvas.width).toBe(0);
    expect(lastCanvas.height).toBe(0);

    // Original document never mutated
    expect(JSON.stringify(ELEMENTS)).toBe(originalSnapshot);
  });
});

describe('ExportModal UI controls & states', () => {
  it('switches formats, presets, wallpaper safe-areas, invalid custom dims, HTML warning & conflict notice', async () => {
    render(
      <ExportModal
        open
        boardTitle="2027 Studio"
        canvasSettings={CANVAS}
        elements={ELEMENTS.filter((e) => e.type !== 'image')}
        hasUnsavedConflict
        onClose={vi.fn()}
      />
    );

    expect(screen.getByText(/export your vision board/i)).toBeInTheDocument();
    expect(screen.getByText(/version conflict/i)).toBeInTheDocument();

    // Select 4:5 Portrait Post
    fireEvent.click(screen.getByRole('button', { name: /portrait post/i }));
    expect(screen.getByText(/1080 × 1350 px/i)).toBeInTheDocument();

    // Select Phone Wallpaper -> safe area toggle appears (preview-only)
    fireEvent.click(screen.getByRole('button', { name: /^phone wallpaper/i }));
    expect(screen.getByText(/show phone safe-area guides/i)).toBeInTheDocument();
    expect(screen.getByText(/clock area \(preview only\)/i)).toBeInTheDocument();

    // Select Custom Size -> enter invalid width -> Export disabled
    fireEvent.click(screen.getByRole('button', { name: /custom size/i }));
    const widthInput = screen.getByLabelText(/width \(px\)/i);
    fireEvent.change(widthInput, { target: { value: '50' } });
    await waitFor(() => {
      expect(screen.getByText(/at least 100×100/i)).toBeInTheDocument();
    });
    expect(screen.getByRole('button', { name: /export png/i })).toBeDisabled();

    // Switch to HTML -> remote mode warning
    fireEvent.click(screen.getByRole('button', { name: /^html/i }));
    fireEvent.click(screen.getByRole('button', { name: /remote urls/i }));
    expect(screen.getByText(/requires? an internet connection/i)).toBeInTheDocument();
  });
});

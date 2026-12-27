import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { configureStore } from '@reduxjs/toolkit';
import { Provider } from 'react-redux';
import { SOCIAL_RESIZE_PRESETS, resolveSocialPreset } from '@/features/resizer/socialPresets';
import {
  cloneDerivedElementsForNewBoard,
  computeResizedBoardDocument,
  detectSafeAreaWarnings,
  getSafeAreaRect,
} from '@/features/resizer/resizeLayoutEngine';
import { SocialMediaResizer } from '@/features/resizer/SocialMediaResizer';

const mockRunBoardExport = vi.fn();
const mockRecommendResizeLayout = vi.fn();
const mockCreateBoardRequest = vi.fn();

vi.mock('@/features/export/exportService', () => ({
  runBoardExport: (...args) => mockRunBoardExport(...args),
}));

vi.mock('@/services/aiService', () => ({
  recommendResizeLayoutRequest: (...args) => mockRecommendResizeLayout(...args),
}));

vi.mock('@/services/boardService', () => ({
  createBoardRequest: (...args) => mockCreateBoardRequest(...args),
}));

const BASE_CANVAS = {
  width: 1600,
  height: 1200,
  backgroundColor: '#F7F5F0',
  backgroundType: 'color',
  showGrid: false,
  snapToGrid: true,
  gridSize: 20,
};

const BASE_ELEMENTS = [
  {
    id: 'el-img-1',
    type: 'image',
    x: 60,
    y: 80,
    width: 600,
    height: 450,
    rotation: 5,
    zIndex: 0,
    opacity: 1,
    locked: false,
    hidden: false,
    assetId: 'asset-1',
    themeId: 'theme-1',
    content: {
      url: 'https://res.cloudinary.com/demo/image/upload/sample.jpg',
      fit: 'cover',
      alt: 'Photo',
    },
    styles: { borderRadius: 16, borderWidth: 2, shadow: 'sm' },
    metadata: { label: 'Hero Photo' },
  },
  {
    id: 'el-text-1',
    type: 'text',
    x: 720,
    y: 100,
    width: 500,
    height: 140,
    rotation: -2,
    zIndex: 2,
    opacity: 0.95,
    locked: false,
    hidden: false,
    themeId: 'theme-2',
    content: { text: 'Dream Boldly 2027' },
    styles: { fontFamily: 'Poppins', fontSize: 48, fontWeight: 800, color: '#1C1917', padding: 12 },
    metadata: { label: 'Main Headline' },
  },
  {
    id: 'el-sticker-1',
    type: 'sticker',
    x: 1450,
    y: 1050,
    width: 100,
    height: 100,
    rotation: 12,
    zIndex: 1,
    opacity: 1,
    locked: false,
    hidden: false,
    content: { stickerKey: 'sparkles' },
    styles: { color: '#9A5B32' },
    metadata: { label: 'Corner Sparkle' },
  },
];

function renderResizer({ aiEnabled = true, props = {} } = {}) {
  const store = configureStore({
    reducer: {
      ai: () => ({ enabled: aiEnabled }),
    },
  });
  return render(
    <Provider store={store}>
      <SocialMediaResizer
        open
        boardId="64b123456789abcdef012345"
        boardTitle="My 2027 Vision"
        targetYear={2027}
        canvasSettings={BASE_CANVAS}
        elements={BASE_ELEMENTS}
        onClose={vi.fn()}
        onExportSuccess={vi.fn()}
        onSavedAsNewBoard={vi.fn()}
        {...props}
      />
    </Provider>
  );
}

describe('Prompt 17 — Social Media Resizer presets & layout engine', () => {
  it('defines all 10 required platform formats with exact dimensions', () => {
    const byId = Object.fromEntries(SOCIAL_RESIZE_PRESETS.map((p) => [p.id, p]));
    expect(SOCIAL_RESIZE_PRESETS).toHaveLength(10);
    expect([byId['linkedin-profile-banner'].width, byId['linkedin-profile-banner'].height]).toEqual(
      [1584, 396]
    );
    expect([byId['linkedin-company-banner'].width, byId['linkedin-company-banner'].height]).toEqual(
      [1128, 191]
    );
    expect([byId['instagram-square-post'].width, byId['instagram-square-post'].height]).toEqual([
      1080, 1080,
    ]);
    expect([byId['instagram-portrait-post'].width, byId['instagram-portrait-post'].height]).toEqual(
      [1080, 1350]
    );
    expect([byId['instagram-story'].width, byId['instagram-story'].height]).toEqual([1080, 1920]);
    expect([byId['facebook-cover'].width, byId['facebook-cover'].height]).toEqual([851, 315]);
    expect([byId['youtube-channel-banner'].width, byId['youtube-channel-banner'].height]).toEqual([
      2560, 1440,
    ]);
    expect([byId['pinterest-standard-pin'].width, byId['pinterest-standard-pin'].height]).toEqual([
      1000, 1500,
    ]);
    expect([byId['x-header'].width, byId['x-header'].height]).toEqual([1500, 500]);
    expect(byId.custom.width).toBeNull();
    expect(resolveSocialPreset('custom', '1280', '720')).toMatchObject({
      width: 1280,
      height: 720,
    });
  });

  it('transforms fit/fill, preserves aspect ratio/rotation/z-index, clamps text, and never mutates original board', () => {
    const canvasSnapshot = structuredClone(BASE_CANVAS);
    const elementsSnapshot = structuredClone(BASE_ELEMENTS);

    // Fit into ultra-wide LinkedIn Profile Banner (1584x396)
    const fitDoc = computeResizedBoardDocument({
      canvasSettings: BASE_CANVAS,
      elements: BASE_ELEMENTS,
      targetWidth: 1584,
      targetHeight: 396,
      fitMode: 'fit',
      alignment: 'center',
    });

    expect(fitDoc.canvasSettings.width).toBe(1584);
    expect(fitDoc.canvasSettings.height).toBe(396);
    // Uniform scale: 396 / 1200 = 0.33 (never stretches images)
    expect(fitDoc.scale).toBeCloseTo(0.33, 2);

    // Sorted by zIndex: el-img-1 (0), el-sticker-1 (1), el-text-1 (2)
    expect(fitDoc.elements.map((e) => e.id)).toEqual(['el-img-1', 'el-sticker-1', 'el-text-1']);
    expect(fitDoc.elements[0].rotation).toBe(5);
    expect(fitDoc.elements[2].rotation).toBe(-2);
    expect(fitDoc.elements[0].width / fitDoc.elements[0].height).toBeCloseTo(600 / 450, 1);

    // Fill into Instagram Story (1080x1920)
    const fillDoc = computeResizedBoardDocument({
      canvasSettings: BASE_CANVAS,
      elements: BASE_ELEMENTS,
      targetWidth: 1080,
      targetHeight: 1920,
      fitMode: 'fill',
      alignment: 'top',
    });
    expect(fillDoc.scale).toBeCloseTo(1920 / 1200, 2);
    expect(fillDoc.frameRect.y).toBe(0);

    // Text readability clamping [10, 240]
    const tinyText = computeResizedBoardDocument({
      canvasSettings: BASE_CANVAS,
      elements: [{ ...BASE_ELEMENTS[1], styles: { fontSize: 12 } }],
      targetWidth: 320,
      targetHeight: 320,
      fitMode: 'fit',
      textScale: 0.7,
    });
    expect(tinyText.elements[0].styles.fontSize).toBe(10);

    const hugeText = computeResizedBoardDocument({
      canvasSettings: BASE_CANVAS,
      elements: [{ ...BASE_ELEMENTS[1], styles: { fontSize: 180 } }],
      targetWidth: 3200,
      targetHeight: 2400,
      fitMode: 'fit',
      textScale: 1.5,
    });
    expect(hugeText.elements[0].styles.fontSize).toBe(240);

    // Custom vertical offset and AI overrides
    const customPos = computeResizedBoardDocument({
      canvasSettings: BASE_CANVAS,
      elements: BASE_ELEMENTS,
      targetWidth: 1080,
      targetHeight: 1080,
      fitMode: 'fit',
      alignment: 'bottom',
      aiOverrides: {
        hiddenIds: ['el-sticker-1'],
        textScaleById: { 'el-text-1': 1.25 },
        repositionById: { 'el-text-1': { xPct: 0.5, yPct: 0.5 } },
      },
    });
    expect(customPos.elements.find((e) => e.id === 'el-sticker-1').hidden).toBe(true);
    expect(customPos.elements.find((e) => e.id === 'el-text-1').styles.fontSize).toBeGreaterThan(
      fitDoc.elements.find((e) => e.id === 'el-text-1').styles.fontSize
    );

    // Original board MUST be untouched
    expect(BASE_CANVAS).toEqual(canvasSnapshot);
    expect(BASE_ELEMENTS).toEqual(elementsSnapshot);
  });

  it('calculates safe-area rects, detects overflows, and clones fresh IDs for new boards', () => {
    const safe = getSafeAreaRect(1080, 1920, { top: 0.14, bottom: 0.18, left: 0.06, right: 0.06 });
    expect(safe.y).toBe(Math.round(1920 * 0.14));
    expect(safe.height).toBe(1920 - Math.round(1920 * 0.14) - Math.round(1920 * 0.18));

    const warnings = detectSafeAreaWarnings(
      [{ id: 'edge-el', type: 'text', x: 5, y: 10, width: 200, height: 100, hidden: false }],
      1080,
      1920,
      { top: 0.14, bottom: 0.18, left: 0.06, right: 0.06 }
    );
    expect(warnings).toHaveLength(1);
    expect(warnings[0].id).toBe('edge-el');

    const cloned = cloneDerivedElementsForNewBoard(BASE_ELEMENTS);
    expect(cloned).toHaveLength(3);
    expect(cloned[0].id).not.toBe(BASE_ELEMENTS[0].id);
    expect(cloned[0].themeId).toBeNull();
    expect(cloned[0].assetId).toBe('asset-1');
    expect(cloned[1].assetId).toBeNull();
  });
});

describe('Prompt 17 — SocialMediaResizer UI, AI panel & export reuse', () => {
  beforeEach(() => {
    mockRunBoardExport.mockReset();
    mockRecommendResizeLayout.mockReset();
    mockCreateBoardRequest.mockReset();
  });

  it('switches presets, validates custom dimensions, and triggers existing runBoardExport', async () => {
    const onExportSuccess = vi.fn();
    mockRunBoardExport.mockResolvedValue({ filename: 'my-2027-vision-linkedin-1584x396.png' });

    renderResizer({ props: { onExportSuccess } });

    expect(screen.getByText('Resize for Social Media')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Profile banner/i }));
    expect(
      screen.getByRole('img', { name: 'Resized preview at 1584 by 396 pixels' })
    ).toBeInTheDocument();

    // Custom validation error disables Export
    fireEvent.click(screen.getByRole('button', { name: /Custom dimensions/i }));
    const wInput = screen.getByLabelText(/Width \(px\)/i);
    fireEvent.change(wInput, { target: { value: '40' } });
    expect(screen.getByRole('button', { name: /Export PNG/i })).toBeDisabled();

    // Switch back to YouTube banner and export
    fireEvent.click(screen.getByRole('button', { name: /Channel banner/i }));
    fireEvent.click(screen.getByRole('button', { name: /Export PNG/i }));

    await waitFor(() => {
      expect(mockRunBoardExport).toHaveBeenCalledTimes(1);
    });
    expect(mockRunBoardExport.mock.calls[0][0]).toMatchObject({
      format: 'png',
      width: 2560,
      height: 1440,
      fitMode: 'fit',
    });
    expect(onExportSuccess).toHaveBeenCalledTimes(1);
  });

  it('cancels an in-flight export cleanly', async () => {
    mockRunBoardExport.mockImplementation(
      ({ signal }) =>
        new Promise((_, reject) => {
          signal.addEventListener('abort', () => {
            const err = new Error('Export cancelled');
            err.name = 'AbortError';
            reject(err);
          });
        })
    );

    renderResizer();
    fireEvent.click(screen.getByRole('button', { name: /Export PNG/i }));
    const cancelBtn = await screen.findByRole('button', { name: /Cancel/i });
    fireEvent.click(cancelBtn);

    expect(await screen.findByText('Export cancelled.')).toBeInTheDocument();
  });

  it('shows honest disabled state when AI is off and allows accept/revert when AI is on', async () => {
    const { unmount } = renderResizer({ aiEnabled: false });

    fireEvent.click(screen.getByRole('tab', { name: 'AI Tips' }));
    expect(screen.getByText(/AI assistance is disabled on this server/i)).toBeInTheDocument();
    unmount();

    mockRecommendResizeLayout.mockResolvedValue({
      data: {
        result: {
          summary: 'Hide corner sparkle and enlarge headline.',
          compositionAdvice: 'Keep focus on the center.',
          recommendedFitMode: 'fill',
          prominentElementIds: ['el-text-1'],
          hideDecorativeIds: ['el-sticker-1'],
          textResizeSuggestions: [
            {
              elementId: 'el-text-1',
              label: 'Main Headline',
              scaleMultiplier: 1.2,
              reason: 'Sharper mobile view',
            },
          ],
          repositionSuggestions: [],
          safeAreaNotes: ['Keep away from top bar.'],
        },
      },
    });

    renderResizer({ aiEnabled: true });
    fireEvent.click(screen.getByRole('tab', { name: 'AI Tips' }));
    fireEvent.click(screen.getByRole('button', { name: /Get AI layout tips/i }));

    expect(
      await screen.findByText(/Hide corner sparkle and enlarge headline/i)
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Apply accepted/i }));
    expect(await screen.findByRole('button', { name: /Revert AI/i })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Revert AI/i }));
    await waitFor(() => {
      expect(screen.queryByRole('button', { name: /Revert AI/i })).not.toBeInTheDocument();
    });
  });

  it('saves resized copy as a NEW board via createBoardRequest without mutating original', async () => {
    const onSavedAsNewBoard = vi.fn();
    mockCreateBoardRequest.mockResolvedValue({
      data: { board: { _id: 'new-board-99', title: 'My 2027 Vision (Instagram Square post)' } },
    });

    renderResizer({ props: { onSavedAsNewBoard } });
    fireEvent.click(screen.getByRole('button', { name: /Save as new board/i }));

    await waitFor(() => {
      expect(mockCreateBoardRequest).toHaveBeenCalledTimes(1);
    });
    const payload = mockCreateBoardRequest.mock.calls[0][0];
    expect(payload.canvasSettings.width).toBe(1080);
    expect(payload.canvasSettings.height).toBe(1080);
    expect(payload.elements).toHaveLength(3);
    expect(payload.elements[0].id).not.toBe(BASE_ELEMENTS[0].id);
    expect(payload.elements.every((el) => el.themeId === null)).toBe(true);
    expect(onSavedAsNewBoard).toHaveBeenCalledTimes(1);
  });
});

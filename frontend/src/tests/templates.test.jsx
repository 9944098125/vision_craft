import { describe, expect, it, vi } from 'vitest';
import { configureStore } from '@reduxjs/toolkit';
import { Provider } from 'react-redux';
import { MemoryRouter } from 'react-router-dom';
import { fireEvent, render, screen } from '@testing-library/react';
import appReducer from '@/store/slices/appSlice';
import authReducer, { clearSession } from '@/store/slices/authSlice';
import boardsReducer from '@/store/slices/boardsSlice';
import editorReducer, {
  applyLayoutPreset,
  applyPalette,
  applyTemplateDocument,
  applyTypography,
  fetchEditorDocument,
  redo,
  selectElements,
  undo,
} from '@/store/slices/editorSlice';
import mediaReducer from '@/store/slices/mediaSlice';
import notificationReducer from '@/store/slices/notificationSlice';
import templatesReducer, {
  createPersonalTemplate,
  deletePersonalTemplate,
  fetchPersonalTemplates,
  fetchSystemTemplates,
  updatePersonalTemplate,
} from '@/store/slices/templatesSlice';
import themesReducer from '@/store/slices/themesSlice';
import {
  COLOR_PALETTES,
  LAYOUT_PRESETS,
  TYPOGRAPHY_PAIRINGS,
  computeLayoutTransformation,
} from '@/features/templates/designPresets';
import { TemplatePreviewModal } from '@/features/templates/TemplatePreviewModal';
import { SaveAsTemplateModal } from '@/features/templates/SaveAsTemplateModal';
import { TemplatesPage } from '@/pages/TemplatesPage';
import apiClient from '@/services/apiClient';

const SAMPLE_TPL = {
  id: 'sys-minimalist-vision',
  name: 'Minimalist Vision',
  description: 'Calm minimalist board',
  category: 'Minimalist',
  tags: ['clean'],
  layoutType: 'Clean Minimal',
  colorPalette: ['#FAF8F5', '#EDE8E0', '#9A5B32', '#1C1917'],
  typography: { headingFont: 'Poppins', bodyFont: 'Poppins' },
  canvasSize: { width: 1600, height: 1200, backgroundColor: '#FAF8F5' },
  canvasSettings: { width: 1600, height: 1200, backgroundColor: '#FAF8F5' },
  elementCount: 2,
  isFeatured: true,
  isSystem: true,
  previewElements: [
    {
      id: 'p1',
      type: 'text',
      x: 80,
      y: 80,
      width: 500,
      height: 90,
      text: '2027 Vision',
      fontSize: 54,
    },
    { id: 'p2', type: 'shape', x: 80, y: 220, width: 300, height: 220, backgroundColor: '#EDE8E0' },
  ],
  elements: [
    {
      id: 'orig-1',
      type: 'text',
      x: 80,
      y: 80,
      width: 500,
      height: 90,
      zIndex: 0,
      content: { text: '2027 Vision' },
      styles: { fontSize: 54, fontWeight: 800, color: '#1C1917' },
    },
    {
      id: 'orig-2',
      type: 'shape',
      x: 80,
      y: 220,
      width: 300,
      height: 220,
      zIndex: 1,
      content: { shapeKind: 'rounded-rectangle' },
      styles: { backgroundColor: '#EDE8E0' },
    },
  ],
};

function makeStore() {
  return configureStore({
    reducer: {
      app: appReducer,
      auth: authReducer,
      boards: boardsReducer,
      editor: editorReducer,
      media: mediaReducer,
      notifications: notificationReducer,
      templates: templatesReducer,
      themes: themesReducer,
    },
    preloadedState: {
      auth: {
        user: { _id: 'u1', name: 'Alice', email: 'alice@yopmail.com', role: 'user' },
        accessToken: 'tok',
        isAuthenticated: true,
        initialized: true,
        loading: false,
        error: null,
        devVerificationToken: null,
      },
    },
  });
}

describe('Design Customization presets & transformations', () => {
  it('provides 12 palettes, 6 typography pairings, and 8 layout presets that transform coordinates', () => {
    expect(COLOR_PALETTES).toHaveLength(12);
    expect(TYPOGRAPHY_PAIRINGS).toHaveLength(6);
    expect(LAYOUT_PRESETS).toHaveLength(8);

    const els = [
      { id: 'h1', type: 'text', x: 0, y: 0, width: 300, height: 90, styles: { fontSize: 50 } },
      { id: 's1', type: 'shape', x: 0, y: 0, width: 200, height: 200 },
      { id: 's2', type: 'shape', x: 0, y: 0, width: 200, height: 200 },
      { id: 's3', type: 'shape', x: 0, y: 0, width: 200, height: 200 },
    ];
    const canvas = { width: 1600, height: 1200 };

    const vertical = computeLayoutTransformation(els, canvas, 'vertical-story');
    expect(vertical[1].y).toBeLessThan(vertical[2].y);
    expect(vertical[2].y).toBeLessThan(vertical[3].y);

    const collage = computeLayoutTransformation(els, canvas, 'editorial-collage');
    expect(collage.some((el) => el.rotation !== 0)).toBe(true);
  });
});

describe('templatesSlice & editor template/design actions', () => {
  it('manages personal template CRUD and clears on logout', () => {
    const store = makeStore();
    store.dispatch({
      type: fetchSystemTemplates.fulfilled.type,
      payload: {
        items: [SAMPLE_TPL],
        categories: ['Minimalist'],
        meta: { page: 1, totalPages: 1, totalItems: 1 },
      },
    });
    expect(store.getState().templates.systemItems).toHaveLength(1);

    const mine = { ...SAMPLE_TPL, id: 'p1', isSystem: false, name: 'My Personal' };
    store.dispatch({ type: createPersonalTemplate.fulfilled.type, payload: mine });
    expect(store.getState().templates.mineItems).toHaveLength(1);

    store.dispatch({
      type: updatePersonalTemplate.fulfilled.type,
      payload: { ...mine, name: 'Renamed Personal' },
    });
    expect(store.getState().templates.mineItems[0].name).toBe('Renamed Personal');

    store.dispatch({
      type: fetchPersonalTemplates.fulfilled.type,
      payload: { items: [mine], meta: { page: 1, totalPages: 1, totalItems: 1 } },
    });
    store.dispatch({
      type: deletePersonalTemplate.fulfilled.type,
      payload: { templateId: 'p1' },
    });
    expect(store.getState().templates.mineItems).toHaveLength(0);

    store.dispatch(clearSession());
    expect(store.getState().templates.systemItems).toHaveLength(0);
  });

  it('applies templates (replace & append with regenerated IDs), palettes, typography, layouts with full undo/redo', () => {
    const store = makeStore();
    store.dispatch({
      type: fetchEditorDocument.fulfilled.type,
      payload: {
        board: { _id: 'b1', title: 'Test Board' },
        canvasSettings: { width: 1600, height: 1200, backgroundColor: '#FFFFFF' },
        elements: [
          {
            id: 'existing-1',
            type: 'text',
            x: 20,
            y: 20,
            width: 300,
            height: 80,
            zIndex: 0,
            content: { text: 'Original' },
            styles: { fontSize: 40, color: '#000000' },
          },
        ],
        themes: [],
      },
    });

    // Append mode preserves existing element and regenerates IDs
    store.dispatch(applyTemplateDocument({ template: SAMPLE_TPL, mode: 'append' }));
    const afterAppend = store.getState().editor.elements;
    expect(afterAppend).toHaveLength(3);
    expect(afterAppend.some((el) => el.id === 'existing-1')).toBe(true);
    expect(afterAppend.some((el) => el.id === 'orig-1')).toBe(false);

    // Replace mode replaces cleanly and undo restores previous state
    store.dispatch(applyTemplateDocument({ template: SAMPLE_TPL, mode: 'replace' }));
    expect(store.getState().editor.elements).toHaveLength(2);
    store.dispatch(undo());
    expect(store.getState().editor.elements).toHaveLength(3);
    store.dispatch(redo());
    expect(store.getState().editor.elements).toHaveLength(2);

    // Global vs Selected palette styling
    const sage = COLOR_PALETTES.find((p) => p.id === 'sage-earth');
    store.dispatch(applyPalette({ palette: sage, scope: 'global' }));
    expect(store.getState().editor.canvasSettings.backgroundColor).toBe(sage.bg);

    const targetId = store.getState().editor.elements[0].id;
    store.dispatch(selectElements([targetId]));
    const midnight = COLOR_PALETTES.find((p) => p.id === 'midnight-contrast');
    store.dispatch(applyPalette({ palette: midnight, scope: 'selected' }));
    // Board background unchanged when scope === 'selected'
    expect(store.getState().editor.canvasSettings.backgroundColor).toBe(sage.bg);

    // Typography pairing & layout preset are undoable
    store.dispatch(applyTypography({ pairing: TYPOGRAPHY_PAIRINGS[1], scope: 'global' }));
    expect(store.getState().editor.elements[0].styles.fontFamily).toBe('Georgia, serif');

    store.dispatch(applyLayoutPreset({ presetId: 'vertical-story' }));
    store.dispatch(undo());
    expect(store.getState().editor.elements[0].styles.fontFamily).toBe('Georgia, serif');
  });
});

describe('Templates Gallery, Preview & Save Modal UI', () => {
  it('renders TemplatesPage gallery, opens preview modal, and validates SaveAsTemplateModal', async () => {
    vi.spyOn(apiClient, 'get').mockResolvedValue({
      data: {
        success: true,
        data: { items: [SAMPLE_TPL], categories: ['Minimalist', 'Career & Success'] },
        meta: { page: 1, totalPages: 1, totalItems: 1 },
      },
    });

    render(
      <Provider store={makeStore()}>
        <MemoryRouter initialEntries={['/templates']}>
          <TemplatesPage />
        </MemoryRouter>
      </Provider>
    );

    expect(await screen.findByText('Minimalist Vision')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /^preview$/i }));
    expect(await screen.findByText(/photo slots are placeholders/i)).toBeInTheDocument();

    const onSave = vi.fn().mockResolvedValue({});
    render(
      <SaveAsTemplateModal open mode="create" defaultName="" onClose={vi.fn()} onSubmit={onSave} />
    );
    fireEvent.click(screen.getByRole('button', { name: /save template/i }));
    expect(await screen.findByText(/template name is required/i)).toBeInTheDocument();
    expect(onSave).not.toHaveBeenCalled();

    render(
      <TemplatePreviewModal open template={SAMPLE_TPL} onClose={vi.fn()} onUseTemplate={vi.fn()} />
    );
    vi.restoreAllMocks();
  });
});

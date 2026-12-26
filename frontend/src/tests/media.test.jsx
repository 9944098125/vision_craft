import { describe, expect, it, vi } from 'vitest';
import { configureStore } from '@reduxjs/toolkit';
import { Provider } from 'react-redux';
import { MemoryRouter } from 'react-router-dom';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import appReducer from '@/store/slices/appSlice';
import authReducer, { clearSession } from '@/store/slices/authSlice';
import boardsReducer from '@/store/slices/boardsSlice';
import mediaReducer, {
  bulkDeleteMediaAssets,
  clearMediaSelection,
  deleteMediaAsset,
  fetchMediaAssets,
  fetchMediaStats,
  toggleMediaSelection,
  updateMediaAsset,
} from '@/store/slices/mediaSlice';
import notificationReducer from '@/store/slices/notificationSlice';
import themesReducer from '@/store/slices/themesSlice';
import { MediaLibraryPage } from '@/pages/MediaLibraryPage';
import { MediaPickerModal } from '@/features/media/MediaPickerModal';
import { MediaUploadModal } from '@/features/media/MediaUploadModal';
import { formatBytes, validateUploadFile } from '@/features/media/mediaUtils';
import apiClient from '@/services/apiClient';

const ASSET_1 = {
  _id: '607f1f77bcf86cd799439011',
  originalName: 'studio.png',
  displayName: 'Sunlit Studio',
  secureUrl: 'https://res.cloudinary.com/demo/image/upload/studio.png',
  thumbnailUrl: 'https://res.cloudinary.com/demo/image/upload/w_480,h_360,c_fill/studio.png',
  previewUrl: 'https://res.cloudinary.com/demo/image/upload/w_1400,c_limit/studio.png',
  format: 'png',
  mimeType: 'image/png',
  size: 204800,
  dimensions: { width: 1200, height: 800 },
  source: 'upload',
  tags: ['workspace', 'calm'],
  altText: 'Sunlit workspace',
  isFavorite: false,
  createdAt: new Date().toISOString(),
};

const ASSET_2 = {
  ...ASSET_1,
  _id: '607f1f77bcf86cd799439012',
  originalName: 'kyoto.jpg',
  displayName: 'Kyoto Temple',
  format: 'jpg',
  mimeType: 'image/jpeg',
  isFavorite: true,
};

function makeStore(overrides = {}) {
  return configureStore({
    reducer: {
      app: appReducer,
      auth: authReducer,
      boards: boardsReducer,
      media: mediaReducer,
      notifications: notificationReducer,
      themes: themesReducer,
    },
    preloadedState: {
      auth: {
        user: { _id: 'u1', name: 'Alice Media', email: 'alice@yopmail.com', role: 'user' },
        accessToken: 'tok',
        isAuthenticated: true,
        initialized: true,
        loading: false,
        error: null,
        devVerificationToken: null,
        ...overrides.auth,
      },
      media: {
        items: [],
        stats: null,
        pagination: { page: 1, limit: 12, totalItems: 0, totalPages: 0 },
        selectedIds: [],
        loadingList: false,
        loadingStats: false,
        mutating: false,
        activeListRequestId: null,
        error: null,
        statsError: null,
        ...overrides.media,
      },
    },
  });
}

describe('mediaUtils validation & formatting', () => {
  it('formats bytes cleanly and rejects unsupported or oversized files', () => {
    expect(formatBytes(500)).toBe('500 B');
    expect(formatBytes(2048)).toBe('2.0 KB');
    expect(formatBytes(1024 * 1024 * 2)).toBe('2.00 MB');

    expect(validateUploadFile({ type: 'image/svg+xml', size: 100 })).toMatch(/unsupported/i);
    expect(validateUploadFile({ type: 'image/png', size: 0 })).toMatch(/empty/i);
    expect(validateUploadFile({ type: 'image/png', size: 11 * 1024 * 1024 })).toMatch(/10 MB/i);
    expect(validateUploadFile({ type: 'image/webp', size: 1000 })).toBeNull();
  });
});

describe('mediaSlice Redux integration', () => {
  it('handles stats, list, selection, metadata update, delete, bulk delete, and logout reset', () => {
    const store = makeStore();

    store.dispatch({
      type: fetchMediaStats.fulfilled.type,
      payload: { totalImages: 2, totalStorageBytes: 409600, favoriteCount: 1, uploadedCount: 2 },
    });
    expect(store.getState().media.stats.totalImages).toBe(2);

    store.dispatch({
      type: fetchMediaAssets.pending.type,
      meta: { requestId: 'req-1' },
    });
    store.dispatch({
      type: fetchMediaAssets.fulfilled.type,
      payload: { items: [ASSET_1, ASSET_2], meta: { page: 1, totalPages: 1, totalItems: 2 } },
      meta: { requestId: 'req-1' },
    });

    store.dispatch(toggleMediaSelection(ASSET_1._id));
    expect(store.getState().media.selectedIds).toEqual([ASSET_1._id]);

    store.dispatch({
      type: updateMediaAsset.fulfilled.type,
      payload: { ...ASSET_1, isFavorite: true },
    });
    expect(store.getState().media.items[0].isFavorite).toBe(true);

    store.dispatch({
      type: deleteMediaAsset.fulfilled.type,
      payload: { assetId: ASSET_1._id },
    });
    expect(store.getState().media.items).toHaveLength(1);
    expect(store.getState().media.selectedIds).toEqual([]);

    store.dispatch(toggleMediaSelection(ASSET_2._id));
    store.dispatch({
      type: bulkDeleteMediaAssets.fulfilled.type,
      payload: { deleted: [ASSET_2._id] },
    });
    expect(store.getState().media.items).toHaveLength(0);

    store.dispatch(clearMediaSelection());
    store.dispatch(clearSession());
    expect(store.getState().media.stats).toBeNull();
  });
});

describe('Media Library UI & Picker', () => {
  it('renders empty state when user has no images and opens upload modal', async () => {
    vi.spyOn(apiClient, 'get').mockImplementation((url) => {
      if (url.endsWith('/stats')) {
        return Promise.resolve({
          data: {
            success: true,
            data: {
              stats: { totalImages: 0, totalStorageBytes: 0, favoriteCount: 0, uploadedCount: 0 },
            },
          },
        });
      }
      return Promise.resolve({
        data: {
          success: true,
          data: { items: [] },
          meta: { page: 1, totalPages: 0, totalItems: 0 },
        },
      });
    });

    render(
      <Provider store={makeStore()}>
        <MemoryRouter>
          <MediaLibraryPage />
        </MemoryRouter>
      </Provider>
    );

    expect(await screen.findByText(/your media library is empty/i)).toBeInTheDocument();
    fireEvent.click(screen.getAllByRole('button', { name: /upload images/i })[0]);
    expect(await screen.findByText(/drop images here/i)).toBeInTheDocument();
    vi.restoreAllMocks();
  });

  it('validates unsupported files inside MediaUploadModal before uploading', () => {
    render(<MediaUploadModal open onClose={vi.fn()} onUploaded={vi.fn()} />);

    const input = screen.getByLabelText(/choose images to upload/i);
    const badFile = new File(['<svg></svg>'], 'bad.svg', { type: 'image/svg+xml' });
    fireEvent.change(input, { target: { files: [badFile] } });

    expect(screen.getByText('bad.svg')).toBeInTheDocument();
    expect(screen.getByText(/unsupported format/i)).toBeInTheDocument();
  });

  it('renders MediaPickerModal and confirms selected reusable assets', async () => {
    vi.spyOn(apiClient, 'get').mockResolvedValue({
      data: {
        success: true,
        data: { items: [ASSET_1, ASSET_2] },
        meta: { page: 1, totalPages: 1, totalItems: 2 },
      },
    });
    const onConfirm = vi.fn();

    render(
      <MediaPickerModal
        open
        multiple
        existingIds={[ASSET_2._id]}
        onClose={vi.fn()}
        onConfirm={onConfirm}
      />
    );

    const tile = await screen.findByRole('button', { name: /sunlit studio/i });
    fireEvent.click(tile);
    fireEvent.click(screen.getByRole('button', { name: /attach selected \(1\)/i }));

    await waitFor(() => {
      expect(onConfirm).toHaveBeenCalledWith([ASSET_1]);
    });
    vi.restoreAllMocks();
  });
});

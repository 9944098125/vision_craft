import { createAsyncThunk, createSlice } from '@reduxjs/toolkit';
import {
  attachThemeAssetsRequest,
  bulkDeleteMediaRequest,
  deleteMediaRequest,
  detachThemeAssetRequest,
  fetchMediaStatsRequest,
  getMediaByIdRequest,
  listMediaRequest,
  updateMediaRequest,
} from '@/services/mediaService';
import { clearSession, logoutAllDevices, logoutUser } from './authSlice';

function serializeMediaError(error, fallbackMessage) {
  return {
    status: error?.status ?? null,
    code: error?.code || null,
    message: error?.message || fallbackMessage,
    errors: Array.isArray(error?.errors) ? error.errors : [],
  };
}

export const fetchMediaStats = createAsyncThunk(
  'media/fetchStats',
  async (_, { rejectWithValue, signal }) => {
    try {
      const response = await fetchMediaStatsRequest(signal);
      return response.data.stats;
    } catch (error) {
      return rejectWithValue(serializeMediaError(error, 'Failed to load media statistics.'));
    }
  }
);

export const fetchMediaAssets = createAsyncThunk(
  'media/fetchList',
  async (params = {}, { rejectWithValue, signal }) => {
    try {
      const response = await listMediaRequest(params, signal);
      return {
        items: response.data.items,
        meta: response.meta,
      };
    } catch (error) {
      return rejectWithValue(serializeMediaError(error, 'Failed to load media library.'));
    }
  }
);

export const fetchMediaById = createAsyncThunk(
  'media/fetchById',
  async (assetId, { rejectWithValue, signal }) => {
    try {
      const response = await getMediaByIdRequest(assetId, signal);
      return response.data;
    } catch (error) {
      return rejectWithValue(serializeMediaError(error, 'Failed to load asset details.'));
    }
  }
);

export const updateMediaAsset = createAsyncThunk(
  'media/update',
  async ({ assetId, payload }, { rejectWithValue }) => {
    try {
      const response = await updateMediaRequest(assetId, payload);
      return response.data.asset;
    } catch (error) {
      return rejectWithValue(serializeMediaError(error, 'Failed to update image metadata.'));
    }
  }
);

export const deleteMediaAsset = createAsyncThunk(
  'media/delete',
  async ({ assetId, force = false }, { rejectWithValue }) => {
    try {
      const response = await deleteMediaRequest(assetId, { force });
      return response.data;
    } catch (error) {
      return rejectWithValue(serializeMediaError(error, 'Failed to delete image.'));
    }
  }
);

export const bulkDeleteMediaAssets = createAsyncThunk(
  'media/bulkDelete',
  async ({ assetIds, force = false }, { rejectWithValue }) => {
    try {
      const response = await bulkDeleteMediaRequest(assetIds, { force });
      return response.data;
    } catch (error) {
      return rejectWithValue(serializeMediaError(error, 'Failed to delete selected images.'));
    }
  }
);

export const attachThemeAssets = createAsyncThunk(
  'media/attachToTheme',
  async ({ boardId, themeId, assetIds }, { rejectWithValue }) => {
    try {
      const response = await attachThemeAssetsRequest(boardId, themeId, assetIds);
      return response.data.theme;
    } catch (error) {
      return rejectWithValue(serializeMediaError(error, 'Failed to attach image to goal.'));
    }
  }
);

export const detachThemeAsset = createAsyncThunk(
  'media/detachFromTheme',
  async ({ boardId, themeId, assetId }, { rejectWithValue }) => {
    try {
      const response = await detachThemeAssetRequest(boardId, themeId, assetId);
      return response.data.theme;
    } catch (error) {
      return rejectWithValue(serializeMediaError(error, 'Failed to remove image from goal.'));
    }
  }
);

const initialState = {
  items: [],
  stats: null,
  pagination: {
    page: 1,
    limit: 18,
    totalItems: 0,
    totalPages: 0,
    hasNextPage: false,
    hasPreviousPage: false,
  },
  selectedIds: [],
  loadingList: false,
  loadingStats: false,
  mutating: false,
  activeListRequestId: null,
  error: null,
  statsError: null,
};

const mediaSlice = createSlice({
  name: 'media',
  initialState,
  reducers: {
    toggleMediaSelection(state, action) {
      const id = action.payload;
      if (state.selectedIds.includes(id)) {
        state.selectedIds = state.selectedIds.filter((item) => item !== id);
      } else {
        state.selectedIds.push(id);
      }
    },
    clearMediaSelection(state) {
      state.selectedIds = [];
    },
    prependUploadedAssets(state, action) {
      const incoming = action.payload || [];
      const existingIds = new Set(state.items.map((item) => item._id));
      const fresh = incoming.filter((item) => !existingIds.has(item._id));
      state.items = [...fresh, ...state.items];
    },
    resetMediaState: () => initialState,
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchMediaStats.pending, (state) => {
        state.loadingStats = true;
        state.statsError = null;
      })
      .addCase(fetchMediaStats.fulfilled, (state, action) => {
        state.loadingStats = false;
        state.stats = action.payload;
      })
      .addCase(fetchMediaStats.rejected, (state, action) => {
        if (action.meta?.aborted) return;
        state.loadingStats = false;
        state.statsError = action.payload?.message || 'Unable to load media stats.';
      })
      .addCase(fetchMediaAssets.pending, (state, action) => {
        state.loadingList = true;
        state.error = null;
        state.activeListRequestId = action.meta.requestId;
      })
      .addCase(fetchMediaAssets.fulfilled, (state, action) => {
        if (state.activeListRequestId !== action.meta.requestId) return;
        state.loadingList = false;
        state.items = action.payload.items;
        if (action.payload.meta) {
          state.pagination = action.payload.meta;
        }
      })
      .addCase(fetchMediaAssets.rejected, (state, action) => {
        if (state.activeListRequestId !== action.meta.requestId || action.meta?.aborted) return;
        state.loadingList = false;
        state.error = action.payload?.message || 'Unable to load media library.';
      })
      .addCase(updateMediaAsset.pending, (state) => {
        state.mutating = true;
      })
      .addCase(updateMediaAsset.fulfilled, (state, action) => {
        state.mutating = false;
        const idx = state.items.findIndex((item) => item._id === action.payload._id);
        if (idx !== -1) {
          state.items[idx] = action.payload;
        }
      })
      .addCase(updateMediaAsset.rejected, (state) => {
        state.mutating = false;
      })
      .addCase(deleteMediaAsset.pending, (state) => {
        state.mutating = true;
      })
      .addCase(deleteMediaAsset.fulfilled, (state, action) => {
        state.mutating = false;
        const id = action.payload.assetId;
        state.items = state.items.filter((item) => item._id !== id);
        state.selectedIds = state.selectedIds.filter((item) => item !== id);
      })
      .addCase(deleteMediaAsset.rejected, (state) => {
        state.mutating = false;
      })
      .addCase(bulkDeleteMediaAssets.pending, (state) => {
        state.mutating = true;
      })
      .addCase(bulkDeleteMediaAssets.fulfilled, (state, action) => {
        state.mutating = false;
        const deletedSet = new Set(action.payload.deleted || []);
        state.items = state.items.filter((item) => !deletedSet.has(item._id));
        state.selectedIds = state.selectedIds.filter((item) => !deletedSet.has(item));
      })
      .addCase(bulkDeleteMediaAssets.rejected, (state) => {
        state.mutating = false;
      })
      .addCase(logoutUser.fulfilled, () => initialState)
      .addCase(logoutAllDevices.fulfilled, () => initialState)
      .addCase(clearSession, () => initialState);
  },
});

export const { toggleMediaSelection, clearMediaSelection, prependUploadedAssets, resetMediaState } =
  mediaSlice.actions;

export default mediaSlice.reducer;

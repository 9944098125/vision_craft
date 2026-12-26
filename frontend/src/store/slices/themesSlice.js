import { createAsyncThunk, createSlice } from '@reduxjs/toolkit';
import {
  bulkCreateThemesRequest,
  createThemeRequest,
  deleteThemeRequest,
  fetchVisionCategoriesRequest,
  listBoardThemesRequest,
  reorderThemesRequest,
  saveDiscoveryProgressRequest,
  updateThemeRequest,
} from '@/services/themeService';
import { clearSession, logoutAllDevices, logoutUser } from './authSlice';
import { attachThemeAssets, detachThemeAsset } from './mediaSlice';

function serializeThemeError(error, fallbackMessage) {
  return {
    status: error?.status ?? null,
    code: error?.code || null,
    message: error?.message || fallbackMessage,
    errors: Array.isArray(error?.errors) ? error.errors : [],
  };
}

export const fetchVisionCategories = createAsyncThunk(
  'themes/fetchCategories',
  async (_, { rejectWithValue, signal }) => {
    try {
      const response = await fetchVisionCategoriesRequest(signal);
      return response.data.categories;
    } catch (error) {
      return rejectWithValue(serializeThemeError(error, 'Failed to load life categories.'));
    }
  }
);

export const fetchBoardThemes = createAsyncThunk(
  'themes/fetchByBoard',
  async (boardId, { rejectWithValue, signal }) => {
    try {
      const response = await listBoardThemesRequest(boardId, signal);
      return {
        boardId,
        items: response.data.items,
      };
    } catch (error) {
      return rejectWithValue(serializeThemeError(error, 'Failed to load board themes.'));
    }
  }
);

export const createTheme = createAsyncThunk(
  'themes/create',
  async ({ boardId, payload }, { rejectWithValue }) => {
    try {
      const response = await createThemeRequest(boardId, payload);
      return response.data.theme;
    } catch (error) {
      return rejectWithValue(serializeThemeError(error, 'Failed to create goal.'));
    }
  }
);

export const updateTheme = createAsyncThunk(
  'themes/update',
  async ({ boardId, themeId, payload }, { rejectWithValue }) => {
    try {
      const response = await updateThemeRequest(boardId, themeId, payload);
      return response.data.theme;
    } catch (error) {
      return rejectWithValue(serializeThemeError(error, 'Failed to update goal.'));
    }
  }
);

export const deleteTheme = createAsyncThunk(
  'themes/delete',
  async ({ boardId, themeId }, { rejectWithValue }) => {
    try {
      const response = await deleteThemeRequest(boardId, themeId);
      return response.data;
    } catch (error) {
      return rejectWithValue(serializeThemeError(error, 'Failed to delete goal.'));
    }
  }
);

export const bulkCreateThemes = createAsyncThunk(
  'themes/bulkCreate',
  async ({ boardId, themes }, { rejectWithValue }) => {
    try {
      const response = await bulkCreateThemesRequest(boardId, themes);
      return {
        boardId,
        items: response.data.items,
      };
    } catch (error) {
      return rejectWithValue(serializeThemeError(error, 'Failed to save goals.'));
    }
  }
);

export const reorderThemes = createAsyncThunk(
  'themes/reorder',
  async ({ boardId, orderedThemeIds }, { rejectWithValue }) => {
    try {
      const response = await reorderThemesRequest(boardId, orderedThemeIds);
      return {
        boardId,
        items: response.data.items,
      };
    } catch (error) {
      return rejectWithValue(serializeThemeError(error, 'Failed to reorder goals.'));
    }
  }
);

export const saveDiscoveryProgress = createAsyncThunk(
  'themes/saveDiscovery',
  async ({ boardId, payload }, { rejectWithValue }) => {
    try {
      const response = await saveDiscoveryProgressRequest(boardId, payload);
      return {
        boardId,
        discovery: response.data.discovery,
      };
    } catch (error) {
      return rejectWithValue(serializeThemeError(error, 'Failed to save discovery progress.'));
    }
  }
);

const initialState = {
  categories: [],
  categoriesLoaded: false,
  loadingCategories: false,
  categoriesError: null,
  activeBoardId: null,
  items: [],
  loadingThemes: false,
  themesError: null,
  activeThemesRequestId: null,
  mutating: false,
  savingDiscovery: false,
  discoveryError: null,
};

const themesSlice = createSlice({
  name: 'themes',
  initialState,
  reducers: {
    clearBoardThemes(state) {
      state.activeBoardId = null;
      state.items = [];
      state.themesError = null;
      state.discoveryError = null;
    },
    resetThemesState: () => initialState,
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchVisionCategories.pending, (state) => {
        state.loadingCategories = true;
        state.categoriesError = null;
      })
      .addCase(fetchVisionCategories.fulfilled, (state, action) => {
        state.loadingCategories = false;
        state.categoriesLoaded = true;
        state.categories = action.payload;
      })
      .addCase(fetchVisionCategories.rejected, (state, action) => {
        if (action.meta?.aborted) return;
        state.loadingCategories = false;
        state.categoriesError = action.payload?.message || 'Unable to load life categories.';
      })
      .addCase(fetchBoardThemes.pending, (state, action) => {
        state.loadingThemes = true;
        state.themesError = null;
        state.activeThemesRequestId = action.meta.requestId;
        if (state.activeBoardId !== action.meta.arg) {
          state.activeBoardId = action.meta.arg;
          state.items = [];
        }
      })
      .addCase(fetchBoardThemes.fulfilled, (state, action) => {
        if (state.activeThemesRequestId !== action.meta.requestId) return;
        state.loadingThemes = false;
        state.activeBoardId = action.payload.boardId;
        state.items = action.payload.items;
      })
      .addCase(fetchBoardThemes.rejected, (state, action) => {
        if (state.activeThemesRequestId !== action.meta.requestId || action.meta?.aborted) return;
        state.loadingThemes = false;
        state.themesError = action.payload?.message || 'Unable to load goals.';
      })
      .addCase(createTheme.pending, (state) => {
        state.mutating = true;
      })
      .addCase(createTheme.fulfilled, (state, action) => {
        state.mutating = false;
        if (state.activeBoardId === action.payload.board) {
          state.items = [...state.items, action.payload];
        }
      })
      .addCase(createTheme.rejected, (state) => {
        state.mutating = false;
      })
      .addCase(updateTheme.pending, (state) => {
        state.mutating = true;
      })
      .addCase(updateTheme.fulfilled, (state, action) => {
        state.mutating = false;
        const idx = state.items.findIndex((item) => item._id === action.payload._id);
        if (idx !== -1) {
          state.items[idx] = action.payload;
        }
      })
      .addCase(updateTheme.rejected, (state) => {
        state.mutating = false;
      })
      .addCase(deleteTheme.pending, (state) => {
        state.mutating = true;
      })
      .addCase(deleteTheme.fulfilled, (state, action) => {
        state.mutating = false;
        state.items = state.items.filter((item) => item._id !== action.payload.themeId);
      })
      .addCase(deleteTheme.rejected, (state) => {
        state.mutating = false;
      })
      .addCase(bulkCreateThemes.pending, (state) => {
        state.mutating = true;
      })
      .addCase(bulkCreateThemes.fulfilled, (state, action) => {
        state.mutating = false;
        if (state.activeBoardId === action.payload.boardId) {
          const existingIds = new Set(state.items.map((i) => i._id));
          const added = action.payload.items.filter((i) => !existingIds.has(i._id));
          state.items = [...state.items, ...added];
        }
      })
      .addCase(bulkCreateThemes.rejected, (state) => {
        state.mutating = false;
      })
      .addCase(reorderThemes.pending, (state) => {
        state.mutating = true;
      })
      .addCase(reorderThemes.fulfilled, (state, action) => {
        state.mutating = false;
        if (state.activeBoardId === action.payload.boardId) {
          state.items = action.payload.items;
        }
      })
      .addCase(reorderThemes.rejected, (state) => {
        state.mutating = false;
      })
      .addCase(saveDiscoveryProgress.pending, (state) => {
        state.savingDiscovery = true;
        state.discoveryError = null;
      })
      .addCase(saveDiscoveryProgress.fulfilled, (state) => {
        state.savingDiscovery = false;
      })
      .addCase(saveDiscoveryProgress.rejected, (state, action) => {
        state.savingDiscovery = false;
        state.discoveryError = action.payload?.message || 'Unable to save progress.';
      })
      .addCase(attachThemeAssets.fulfilled, (state, action) => {
        const idx = state.items.findIndex((item) => item._id === action.payload._id);
        if (idx !== -1) state.items[idx] = action.payload;
      })
      .addCase(detachThemeAsset.fulfilled, (state, action) => {
        const idx = state.items.findIndex((item) => item._id === action.payload._id);
        if (idx !== -1) state.items[idx] = action.payload;
      })
      .addCase(logoutUser.fulfilled, () => initialState)
      .addCase(logoutAllDevices.fulfilled, () => initialState)
      .addCase(clearSession, () => initialState);
  },
});

export const { clearBoardThemes, resetThemesState } = themesSlice.actions;

export default themesSlice.reducer;

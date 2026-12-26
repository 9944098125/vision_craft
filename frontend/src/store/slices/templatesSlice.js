import { createAsyncThunk, createSlice } from '@reduxjs/toolkit';
import {
  createBoardFromTemplateRequest,
  createPersonalTemplateRequest,
  deletePersonalTemplateRequest,
  listPersonalTemplatesRequest,
  listSystemTemplatesRequest,
  updatePersonalTemplateRequest,
} from '@/services/templateService';
import { clearSession, logoutAllDevices, logoutUser } from './authSlice';

function serializeTemplateError(error, fallback) {
  return {
    status: error?.status ?? null,
    code: error?.code || null,
    message: error?.message || fallback,
    errors: Array.isArray(error?.errors) ? error.errors : [],
  };
}

export const fetchSystemTemplates = createAsyncThunk(
  'templates/fetchSystem',
  async (params = {}, { rejectWithValue, signal }) => {
    try {
      const response = await listSystemTemplatesRequest(params, signal);
      return {
        items: response.data.items,
        categories: response.data.categories || [],
        meta: response.meta,
      };
    } catch (error) {
      return rejectWithValue(serializeTemplateError(error, 'Failed to load templates.'));
    }
  }
);

export const fetchPersonalTemplates = createAsyncThunk(
  'templates/fetchMine',
  async (params = {}, { rejectWithValue, signal }) => {
    try {
      const response = await listPersonalTemplatesRequest(params, signal);
      return {
        items: response.data.items,
        meta: response.meta,
      };
    } catch (error) {
      return rejectWithValue(serializeTemplateError(error, 'Failed to load your templates.'));
    }
  }
);

export const createPersonalTemplate = createAsyncThunk(
  'templates/createMine',
  async (payload, { rejectWithValue }) => {
    try {
      const response = await createPersonalTemplateRequest(payload);
      return response.data.template;
    } catch (error) {
      return rejectWithValue(serializeTemplateError(error, 'Failed to save personal template.'));
    }
  }
);

export const updatePersonalTemplate = createAsyncThunk(
  'templates/updateMine',
  async ({ templateId, payload }, { rejectWithValue }) => {
    try {
      const response = await updatePersonalTemplateRequest(templateId, payload);
      return response.data.template;
    } catch (error) {
      return rejectWithValue(serializeTemplateError(error, 'Failed to update template.'));
    }
  }
);

export const deletePersonalTemplate = createAsyncThunk(
  'templates/deleteMine',
  async (templateId, { rejectWithValue }) => {
    try {
      const response = await deletePersonalTemplateRequest(templateId);
      return response.data;
    } catch (error) {
      return rejectWithValue(serializeTemplateError(error, 'Failed to delete template.'));
    }
  }
);

export const createBoardFromTemplate = createAsyncThunk(
  'templates/createBoard',
  async (payload, { rejectWithValue }) => {
    try {
      const response = await createBoardFromTemplateRequest(payload);
      return response.data.board;
    } catch (error) {
      return rejectWithValue(
        serializeTemplateError(error, 'Failed to create board from template.')
      );
    }
  }
);

const initialState = {
  systemItems: [],
  categories: [],
  systemPagination: { page: 1, limit: 18, totalItems: 0, totalPages: 1 },
  mineItems: [],
  minePagination: { page: 1, limit: 18, totalItems: 0, totalPages: 1 },
  loadingSystem: false,
  loadingMine: false,
  mutating: false,
  systemError: null,
  mineError: null,
};

const templatesSlice = createSlice({
  name: 'templates',
  initialState,
  reducers: {
    resetTemplatesState: () => initialState,
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchSystemTemplates.pending, (state) => {
        state.loadingSystem = true;
        state.systemError = null;
      })
      .addCase(fetchSystemTemplates.fulfilled, (state, action) => {
        state.loadingSystem = false;
        state.systemItems = action.payload.items;
        if (action.payload.categories.length > 0) {
          state.categories = action.payload.categories;
        }
        if (action.payload.meta) state.systemPagination = action.payload.meta;
      })
      .addCase(fetchSystemTemplates.rejected, (state, action) => {
        if (action.meta?.aborted) return;
        state.loadingSystem = false;
        state.systemError = action.payload?.message || 'Unable to load templates.';
      })
      .addCase(fetchPersonalTemplates.pending, (state) => {
        state.loadingMine = true;
        state.mineError = null;
      })
      .addCase(fetchPersonalTemplates.fulfilled, (state, action) => {
        state.loadingMine = false;
        state.mineItems = action.payload.items;
        if (action.payload.meta) state.minePagination = action.payload.meta;
      })
      .addCase(fetchPersonalTemplates.rejected, (state, action) => {
        if (action.meta?.aborted) return;
        state.loadingMine = false;
        state.mineError = action.payload?.message || 'Unable to load your templates.';
      })
      .addCase(createPersonalTemplate.pending, (state) => {
        state.mutating = true;
      })
      .addCase(createPersonalTemplate.fulfilled, (state, action) => {
        state.mutating = false;
        state.mineItems = [action.payload, ...state.mineItems];
      })
      .addCase(createPersonalTemplate.rejected, (state) => {
        state.mutating = false;
      })
      .addCase(updatePersonalTemplate.pending, (state) => {
        state.mutating = true;
      })
      .addCase(updatePersonalTemplate.fulfilled, (state, action) => {
        state.mutating = false;
        const idx = state.mineItems.findIndex((i) => i.id === action.payload.id);
        if (idx !== -1) state.mineItems[idx] = action.payload;
      })
      .addCase(updatePersonalTemplate.rejected, (state) => {
        state.mutating = false;
      })
      .addCase(deletePersonalTemplate.pending, (state) => {
        state.mutating = true;
      })
      .addCase(deletePersonalTemplate.fulfilled, (state, action) => {
        state.mutating = false;
        state.mineItems = state.mineItems.filter((i) => i.id !== action.payload.templateId);
      })
      .addCase(deletePersonalTemplate.rejected, (state) => {
        state.mutating = false;
      })
      .addCase(createBoardFromTemplate.pending, (state) => {
        state.mutating = true;
      })
      .addCase(createBoardFromTemplate.fulfilled, (state) => {
        state.mutating = false;
      })
      .addCase(createBoardFromTemplate.rejected, (state) => {
        state.mutating = false;
      })
      .addCase(logoutUser.fulfilled, () => initialState)
      .addCase(logoutAllDevices.fulfilled, () => initialState)
      .addCase(clearSession, () => initialState);
  },
});

export const { resetTemplatesState } = templatesSlice.actions;
export default templatesSlice.reducer;

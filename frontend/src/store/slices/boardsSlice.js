import { createAsyncThunk, createSlice } from '@reduxjs/toolkit';
import {
  archiveBoardRequest,
  createBoardRequest,
  deleteBoardRequest,
  duplicateBoardRequest,
  fetchBoardStatsRequest,
  getBoardByIdRequest,
  listBoardsRequest,
  restoreBoardRequest,
  updateBoardRequest,
} from '@/services/boardService';
import { clearSession, logoutAllDevices, logoutUser } from './authSlice';
import { saveDiscoveryProgress } from './themesSlice';

function serializeBoardError(error, fallbackMessage) {
  return {
    status: error?.status ?? null,
    code: error?.code || null,
    message: error?.message || fallbackMessage,
    errors: Array.isArray(error?.errors) ? error.errors : [],
  };
}

export const fetchBoardStats = createAsyncThunk(
  'boards/fetchStats',
  async (_, { rejectWithValue, signal }) => {
    try {
      const response = await fetchBoardStatsRequest(signal);
      return response.data.stats;
    } catch (error) {
      return rejectWithValue(serializeBoardError(error, 'Failed to load dashboard statistics.'));
    }
  }
);

export const fetchRecentBoards = createAsyncThunk(
  'boards/fetchRecent',
  async (limit = 6, { rejectWithValue, signal }) => {
    try {
      const response = await listBoardsRequest(
        { status: 'active', sort: 'updated_desc', limit },
        signal
      );
      return response.data.items;
    } catch (error) {
      return rejectWithValue(serializeBoardError(error, 'Failed to load recent boards.'));
    }
  }
);

export const fetchBoards = createAsyncThunk(
  'boards/fetchList',
  async (params = {}, { rejectWithValue, signal }) => {
    try {
      const response = await listBoardsRequest(params, signal);
      return {
        items: response.data.items,
        meta: response.meta,
      };
    } catch (error) {
      return rejectWithValue(serializeBoardError(error, 'Failed to load vision boards.'));
    }
  }
);

export const fetchBoardById = createAsyncThunk(
  'boards/fetchById',
  async (boardId, { rejectWithValue, signal }) => {
    try {
      const response = await getBoardByIdRequest(boardId, signal);
      return response.data.board;
    } catch (error) {
      return rejectWithValue(serializeBoardError(error, 'Failed to load vision board.'));
    }
  }
);

export const createBoard = createAsyncThunk(
  'boards/create',
  async (payload, { rejectWithValue }) => {
    try {
      const response = await createBoardRequest(payload);
      return response.data.board;
    } catch (error) {
      return rejectWithValue(serializeBoardError(error, 'Failed to create vision board.'));
    }
  }
);

export const updateBoard = createAsyncThunk(
  'boards/update',
  async ({ boardId, payload }, { rejectWithValue }) => {
    try {
      const response = await updateBoardRequest(boardId, payload);
      return response.data.board;
    } catch (error) {
      return rejectWithValue(serializeBoardError(error, 'Failed to update vision board.'));
    }
  }
);

export const duplicateBoard = createAsyncThunk(
  'boards/duplicate',
  async (boardId, { rejectWithValue }) => {
    try {
      const response = await duplicateBoardRequest(boardId);
      return response.data.board;
    } catch (error) {
      return rejectWithValue(serializeBoardError(error, 'Failed to duplicate vision board.'));
    }
  }
);

export const archiveBoard = createAsyncThunk(
  'boards/archive',
  async (boardId, { rejectWithValue }) => {
    try {
      const response = await archiveBoardRequest(boardId);
      return response.data.board;
    } catch (error) {
      return rejectWithValue(serializeBoardError(error, 'Failed to archive vision board.'));
    }
  }
);

export const restoreBoard = createAsyncThunk(
  'boards/restore',
  async (boardId, { rejectWithValue }) => {
    try {
      const response = await restoreBoardRequest(boardId);
      return response.data.board;
    } catch (error) {
      return rejectWithValue(serializeBoardError(error, 'Failed to restore vision board.'));
    }
  }
);

export const deleteBoard = createAsyncThunk(
  'boards/delete',
  async (boardId, { rejectWithValue }) => {
    try {
      const response = await deleteBoardRequest(boardId);
      return response.data;
    } catch (error) {
      return rejectWithValue(serializeBoardError(error, 'Failed to delete vision board.'));
    }
  }
);

const initialState = {
  items: [],
  recent: [],
  currentBoard: null,
  stats: null,
  pagination: {
    page: 1,
    limit: 12,
    totalItems: 0,
    totalPages: 0,
    hasNextPage: false,
    hasPreviousPage: false,
  },
  loadingList: false,
  loadingRecent: false,
  loadingStats: false,
  loadingCurrent: false,
  mutating: false,
  activeListRequestId: null,
  error: null,
  statsError: null,
  currentError: null,
};

function upsertBoard(list, updated) {
  const index = list.findIndex((item) => item._id === updated._id);
  if (index === -1) return list;
  const copy = [...list];
  copy[index] = updated;
  return copy;
}

const boardsSlice = createSlice({
  name: 'boards',
  initialState,
  reducers: {
    resetBoardsState: () => initialState,
    clearCurrentBoard(state) {
      state.currentBoard = null;
      state.currentError = null;
    },
    clearBoardsError(state) {
      state.error = null;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchBoardStats.pending, (state) => {
        state.loadingStats = true;
        state.statsError = null;
      })
      .addCase(fetchBoardStats.fulfilled, (state, action) => {
        state.loadingStats = false;
        state.stats = action.payload;
      })
      .addCase(fetchBoardStats.rejected, (state, action) => {
        if (action.meta?.aborted) return;
        state.loadingStats = false;
        state.statsError = action.payload?.message || 'Unable to load statistics.';
      })
      .addCase(fetchRecentBoards.pending, (state) => {
        state.loadingRecent = true;
      })
      .addCase(fetchRecentBoards.fulfilled, (state, action) => {
        state.loadingRecent = false;
        state.recent = action.payload;
      })
      .addCase(fetchRecentBoards.rejected, (state, action) => {
        if (action.meta?.aborted) return;
        state.loadingRecent = false;
      })
      .addCase(fetchBoards.pending, (state, action) => {
        state.loadingList = true;
        state.error = null;
        state.activeListRequestId = action.meta.requestId;
      })
      .addCase(fetchBoards.fulfilled, (state, action) => {
        if (state.activeListRequestId !== action.meta.requestId) return;
        state.loadingList = false;
        state.items = action.payload.items;
        if (action.payload.meta) {
          state.pagination = action.payload.meta;
        }
      })
      .addCase(fetchBoards.rejected, (state, action) => {
        if (state.activeListRequestId !== action.meta.requestId || action.meta?.aborted) return;
        state.loadingList = false;
        state.error = action.payload?.message || 'Unable to load vision boards.';
      })
      .addCase(fetchBoardById.pending, (state) => {
        state.loadingCurrent = true;
        state.currentError = null;
      })
      .addCase(fetchBoardById.fulfilled, (state, action) => {
        state.loadingCurrent = false;
        state.currentBoard = action.payload;
      })
      .addCase(fetchBoardById.rejected, (state, action) => {
        if (action.meta?.aborted) return;
        state.loadingCurrent = false;
        state.currentBoard = null;
        state.currentError = action.payload?.message || 'Vision board not found.';
      })
      .addCase(createBoard.pending, (state) => {
        state.mutating = true;
      })
      .addCase(createBoard.fulfilled, (state, action) => {
        state.mutating = false;
        state.items = [action.payload, ...state.items];
        state.recent = [action.payload, ...state.recent].slice(0, 6);
        state.currentBoard = action.payload;
      })
      .addCase(createBoard.rejected, (state) => {
        state.mutating = false;
      })
      .addCase(updateBoard.pending, (state) => {
        state.mutating = true;
      })
      .addCase(updateBoard.fulfilled, (state, action) => {
        state.mutating = false;
        state.items = upsertBoard(state.items, action.payload);
        state.recent = upsertBoard(state.recent, action.payload);
        if (state.currentBoard?._id === action.payload._id) {
          state.currentBoard = action.payload;
        }
      })
      .addCase(updateBoard.rejected, (state) => {
        state.mutating = false;
      })
      .addCase(duplicateBoard.fulfilled, (state, action) => {
        state.items = [action.payload, ...state.items];
        state.recent = [action.payload, ...state.recent].slice(0, 6);
      })
      .addCase(archiveBoard.fulfilled, (state, action) => {
        state.items = upsertBoard(state.items, action.payload);
        state.recent = state.recent.filter((item) => item._id !== action.payload._id);
        if (state.currentBoard?._id === action.payload._id) {
          state.currentBoard = action.payload;
        }
      })
      .addCase(restoreBoard.fulfilled, (state, action) => {
        state.items = upsertBoard(state.items, action.payload);
        state.recent = [
          action.payload,
          ...state.recent.filter((i) => i._id !== action.payload._id),
        ].slice(0, 6);
        if (state.currentBoard?._id === action.payload._id) {
          state.currentBoard = action.payload;
        }
      })
      .addCase(deleteBoard.fulfilled, (state, action) => {
        const removedId = action.payload.boardId;
        state.items = state.items.filter((item) => item._id !== removedId);
        state.recent = state.recent.filter((item) => item._id !== removedId);
        if (state.currentBoard?._id === removedId) {
          state.currentBoard = null;
        }
      })
      .addCase(saveDiscoveryProgress.fulfilled, (state, action) => {
        const { boardId, discovery } = action.payload;
        if (state.currentBoard?._id === boardId) {
          state.currentBoard = { ...state.currentBoard, discovery };
        }
        state.items = state.items.map((item) =>
          item._id === boardId ? { ...item, discovery } : item
        );
      })
      // Clear user-specific board state immediately whenever auth session ends
      .addCase(logoutUser.fulfilled, () => initialState)
      .addCase(logoutAllDevices.fulfilled, () => initialState)
      .addCase(clearSession, () => initialState);
  },
});

export const { resetBoardsState, clearCurrentBoard, clearBoardsError } = boardsSlice.actions;

export default boardsSlice.reducer;

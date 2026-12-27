import { createAsyncThunk, createSlice } from '@reduxjs/toolkit';
import {
  analyzeImageRequest,
  boardContentRequest,
  breakdownGoalRequest,
  chatAssistantRequest,
  deleteSavedPromptRequest,
  generateAffirmationsRequest,
  generateBoardDraftRequest,
  generateCaptionsRequest,
  generateGoalsRequest,
  generateImagePromptRequest,
  generateSocialCaptionsRequest,
  getAiStatusRequest,
  getAiUsageRequest,
  listSavedPromptsRequest,
  organizeBoardRequest,
  recommendDesignRequest,
  recommendResizeLayoutRequest,
  recommendTemplatesRequest,
  refineGoalRequest,
  reviewBoardRequest,
  savePromptRequest,
  suggestScenesRequest,
  suggestThemesRequest,
  textAssistRequest,
} from '@/services/aiService';
import { clearSession, logoutAllDevices, logoutUser } from './authSlice';

const FEATURE_REQUESTERS = Object.freeze({
  refineGoal: refineGoalRequest,
  generateGoals: generateGoalsRequest,
  breakdownGoal: breakdownGoalRequest,
  suggestThemes: suggestThemesRequest,
  suggestScenes: suggestScenesRequest,
  boardContent: boardContentRequest,
  textAssist: textAssistRequest,
  generateCaptions: generateCaptionsRequest,
  generateAffirmations: generateAffirmationsRequest,
  generateImagePrompt: generateImagePromptRequest,
  analyzeImage: analyzeImageRequest,
  recommendDesign: recommendDesignRequest,
  recommendResizeLayout: recommendResizeLayoutRequest,
  generateSocialCaptions: generateSocialCaptionsRequest,
  generateBoardDraft: generateBoardDraftRequest,
  recommendTemplates: recommendTemplatesRequest,
  organizeBoard: organizeBoardRequest,
  reviewBoard: reviewBoardRequest,
  chat: chatAssistantRequest,
});

function serializeAiError(error, fallback) {
  return {
    status: error?.status ?? null,
    code: error?.code || null,
    message: error?.message || fallback,
    errors: Array.isArray(error?.errors) ? error.errors : [],
  };
}

export const fetchAiStatus = createAsyncThunk(
  'ai/fetchStatus',
  async (_, { rejectWithValue, signal }) => {
    try {
      const response = await getAiStatusRequest(signal);
      return response.data;
    } catch (error) {
      return rejectWithValue(serializeAiError(error, 'Could not check AI availability.'));
    }
  }
);

export const fetchAiUsage = createAsyncThunk(
  'ai/fetchUsage',
  async (_, { rejectWithValue, signal }) => {
    try {
      const response = await getAiUsageRequest(signal);
      return response.data;
    } catch (error) {
      return rejectWithValue(serializeAiError(error, 'Could not load AI usage.'));
    }
  }
);

export const fetchSavedPrompts = createAsyncThunk(
  'ai/fetchSavedPrompts',
  async (_, { rejectWithValue, signal }) => {
    try {
      const response = await listSavedPromptsRequest(signal);
      return response.data?.prompts || [];
    } catch (error) {
      return rejectWithValue(serializeAiError(error, 'Could not load saved prompts.'));
    }
  }
);

export const saveAiPrompt = createAsyncThunk(
  'ai/savePrompt',
  async (payload, { rejectWithValue }) => {
    try {
      const response = await savePromptRequest(payload);
      return response.data?.prompt;
    } catch (error) {
      return rejectWithValue(serializeAiError(error, 'Could not save prompt.'));
    }
  }
);

export const deleteSavedPrompt = createAsyncThunk(
  'ai/deleteSavedPrompt',
  async (promptId, { rejectWithValue }) => {
    try {
      const response = await deleteSavedPromptRequest(promptId);
      return response.data?.deletedId || promptId;
    } catch (error) {
      return rejectWithValue(serializeAiError(error, 'Could not delete prompt.'));
    }
  }
);

export const runAiFeature = createAsyncThunk(
  'ai/runFeature',
  async ({ feature, payload }, { rejectWithValue, signal }) => {
    const requestFn = FEATURE_REQUESTERS[feature];
    if (!requestFn) {
      return rejectWithValue({ message: 'Unsupported AI feature.' });
    }
    try {
      const response = await requestFn(payload, signal);
      return { feature, ...response.data };
    } catch (error) {
      return rejectWithValue(serializeAiError(error, 'AI assistance failed. Please try again.'));
    }
  }
);

const DEFAULT_FEATURES = {
  goalRefinement: false,
  goalGeneration: false,
  goalBreakdown: false,
  themeSuggestions: false,
  sceneSuggestions: false,
  boardContent: false,
  textAssist: false,
  captionGeneration: false,
  affirmationGeneration: false,
  imagePromptGeneration: false,
  imageAnalysis: false,
  designRecommendations: false,
  resizeRecommendations: false,
  socialCaptions: false,
  boardGeneration: false,
  templateRecommendations: false,
  boardOrganization: false,
  boardReview: false,
  chatAssistant: false,
  imageGeneration: false,
};

const initialState = {
  statusLoaded: false,
  loadingStatus: false,
  enabled: false,
  features: { ...DEFAULT_FEATURES },
  limits: { dailyRequestLimit: 30, maxOutputTokens: 1200 },
  usage: null,
  savedPrompts: [],
  generating: false,
  activeFeature: null,
  activeRequestId: null,
  result: null,
  lastMeta: null,
  error: null,
  errorCode: null,
  errorStatus: null,
  resetAt: null,
};

const aiSlice = createSlice({
  name: 'ai',
  initialState,
  reducers: {
    clearAiResult(state) {
      state.result = null;
      state.lastMeta = null;
      state.error = null;
      state.errorCode = null;
      state.errorStatus = null;
      state.resetAt = null;
      state.activeFeature = null;
      state.activeRequestId = null;
      state.generating = false;
    },
    clearAiError(state) {
      state.error = null;
      state.errorCode = null;
      state.errorStatus = null;
      state.resetAt = null;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchAiStatus.pending, (state) => {
        state.loadingStatus = true;
      })
      .addCase(fetchAiStatus.fulfilled, (state, action) => {
        state.loadingStatus = false;
        state.statusLoaded = true;
        state.enabled = Boolean(action.payload?.enabled);
        state.features = { ...DEFAULT_FEATURES, ...(action.payload?.features || {}) };
        if (action.payload?.limits) state.limits = action.payload.limits;
      })
      .addCase(fetchAiStatus.rejected, (state, action) => {
        if (action.meta?.aborted) return;
        state.loadingStatus = false;
        state.statusLoaded = true;
        state.enabled = false;
        state.features = { ...DEFAULT_FEATURES };
      })
      .addCase(fetchAiUsage.fulfilled, (state, action) => {
        state.usage = action.payload;
      })
      .addCase(fetchSavedPrompts.fulfilled, (state, action) => {
        state.savedPrompts = action.payload;
      })
      .addCase(saveAiPrompt.fulfilled, (state, action) => {
        if (action.payload) {
          state.savedPrompts = [action.payload, ...state.savedPrompts];
        }
      })
      .addCase(deleteSavedPrompt.fulfilled, (state, action) => {
        state.savedPrompts = state.savedPrompts.filter((p) => p._id !== action.payload);
      })
      .addCase(runAiFeature.pending, (state, action) => {
        state.generating = true;
        state.activeFeature = action.meta.arg.feature;
        state.activeRequestId = action.meta.requestId;
        state.error = null;
        state.errorCode = null;
        state.errorStatus = null;
        state.resetAt = null;
      })
      .addCase(runAiFeature.fulfilled, (state, action) => {
        if (state.activeRequestId !== action.meta.requestId) return;
        state.generating = false;
        state.activeRequestId = null;
        state.result = action.payload.result;
        state.lastMeta = {
          model: action.payload.model || null,
          tokensUsed: action.payload.tokensUsed || 0,
          cached: Boolean(action.payload.cached),
        };
        if (action.payload.usageSummary) {
          state.usage = {
            ...(state.usage || {}),
            ...action.payload.usageSummary,
          };
        }
      })
      .addCase(runAiFeature.rejected, (state, action) => {
        if (state.activeRequestId !== action.meta.requestId) return;
        state.generating = false;
        state.activeRequestId = null;
        if (action.meta?.aborted) {
          state.error = null;
          return;
        }
        state.errorStatus = action.payload?.status ?? null;
        state.errorCode = action.payload?.code || null;
        state.error = action.payload?.message || 'AI request failed.';
        state.resetAt = action.payload?.errors?.[0]?.resetAt || null;
      })
      .addCase(logoutUser.fulfilled, (state) => ({
        ...initialState,
        statusLoaded: state.statusLoaded,
        enabled: state.enabled,
        features: state.features,
        limits: state.limits,
      }))
      .addCase(logoutAllDevices.fulfilled, (state) => ({
        ...initialState,
        statusLoaded: state.statusLoaded,
        enabled: state.enabled,
        features: state.features,
        limits: state.limits,
      }))
      .addCase(clearSession, (state) => ({
        ...initialState,
        statusLoaded: state.statusLoaded,
        enabled: state.enabled,
        features: state.features,
        limits: state.limits,
      }));
  },
});

export const { clearAiResult, clearAiError } = aiSlice.actions;

export default aiSlice.reducer;

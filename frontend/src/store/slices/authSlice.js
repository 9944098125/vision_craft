import { createAsyncThunk, createSlice } from '@reduxjs/toolkit';
import {
  fetchMeRequest,
  loginRequest,
  logoutAllRequest,
  logoutRequest,
  markOnboardingSeenRequest,
  refreshRequest,
  registerRequest,
} from '@/services/authService';
import { setApiAccessToken } from '@/services/apiClient';
import { clearUserRecoveryDrafts } from '@/features/editor/draftStorage';

let initializationStarted = false;

function serializeAuthError(error, fallbackMessage) {
  return {
    status: error?.status ?? null,
    code: error?.code || null,
    message: error?.message || fallbackMessage,
    errors: Array.isArray(error?.errors) ? error.errors : [],
  };
}

export const initializeAuth = createAsyncThunk(
  'auth/initialize',
  async (_, { rejectWithValue }) => {
    try {
      const refreshPayload = await refreshRequest();
      const accessToken = refreshPayload?.data?.accessToken;
      if (!accessToken) {
        setApiAccessToken(null);
        return rejectWithValue('No active session');
      }

      setApiAccessToken(accessToken);
      const mePayload = await fetchMeRequest();
      return {
        user: mePayload?.data?.user || refreshPayload?.data?.user,
        accessToken,
      };
    } catch (error) {
      setApiAccessToken(null);
      return rejectWithValue(error?.message || 'No active session');
    }
  },
  {
    condition: (_, { getState }) => {
      const { initialized, loading } = getState().auth;
      if (initialized || loading || initializationStarted) {
        return false;
      }
      initializationStarted = true;
      return true;
    },
  }
);

export const loginUser = createAsyncThunk(
  'auth/login',
  async (credentials, { rejectWithValue }) => {
    try {
      const payload = await loginRequest(credentials);
      setApiAccessToken(payload.data.accessToken);
      return payload.data;
    } catch (error) {
      return rejectWithValue(serializeAuthError(error, 'Unable to sign in.'));
    }
  }
);

export const registerUser = createAsyncThunk(
  'auth/register',
  async (formData, { rejectWithValue }) => {
    try {
      const payload = await registerRequest(formData);
      setApiAccessToken(payload.data.accessToken);
      return payload.data;
    } catch (error) {
      const serialized = serializeAuthError(error, 'Unable to create account.');
      if (error?.raw?.code === 'ECONNABORTED' || /timeout/i.test(error?.message || '')) {
        serialized.message =
          'Registration took too long to respond. Your account may already exist; try signing in before registering again.';
      }
      return rejectWithValue(serialized);
    }
  }
);

export const refreshSession = createAsyncThunk('auth/refresh', async (_, { rejectWithValue }) => {
  try {
    const payload = await refreshRequest();
    setApiAccessToken(payload.data.accessToken);
    return payload.data;
  } catch (error) {
    setApiAccessToken(null);
    return rejectWithValue(serializeAuthError(error, 'Session expired.'));
  }
});

export const fetchCurrentUser = createAsyncThunk('auth/fetchMe', async (_, { rejectWithValue }) => {
  try {
    const payload = await fetchMeRequest();
    return payload.data.user;
  } catch (error) {
    return rejectWithValue(serializeAuthError(error, 'Unable to load user profile.'));
  }
});

export const persistOnboardingSeen = createAsyncThunk(
  'auth/markOnboardingSeen',
  async (keys, { rejectWithValue }) => {
    try {
      const payload = await markOnboardingSeenRequest(keys);
      return payload.data.user;
    } catch (error) {
      return rejectWithValue(serializeAuthError(error, 'Unable to update onboarding state.'));
    }
  }
);

export const logoutUser = createAsyncThunk('auth/logout', async (_, { getState }) => {
  const userId = getState().auth?.user?._id;
  try {
    await logoutRequest();
  } finally {
    setApiAccessToken(null);
    clearUserRecoveryDrafts(userId);
  }
});

export const logoutAllDevices = createAsyncThunk('auth/logoutAll', async (_, { getState }) => {
  const userId = getState().auth?.user?._id;
  try {
    await logoutAllRequest();
  } finally {
    setApiAccessToken(null);
    clearUserRecoveryDrafts(userId);
  }
});

const initialState = {
  user: null,
  accessToken: null,
  isAuthenticated: false,
  initialized: false,
  loading: false,
  error: null,
  devVerificationToken: null,
  needsOnboarding: false,
};

const authSlice = createSlice({
  name: 'auth',
  initialState,
  reducers: {
    setSession(state, action) {
      state.user = action.payload.user || state.user;
      state.accessToken = action.payload.accessToken || null;
      state.isAuthenticated = Boolean(
        action.payload.accessToken && (action.payload.user || state.user)
      );
      state.error = null;
    },
    clearSession(state) {
      const userId = state.user?._id;
      state.user = null;
      state.accessToken = null;
      state.isAuthenticated = false;
      state.error = null;
      state.devVerificationToken = null;
      state.needsOnboarding = false;
      setApiAccessToken(null);
      clearUserRecoveryDrafts(userId);
    },
    clearAuthError(state) {
      state.error = null;
    },
    setCurrentUser(state, action) {
      state.user = action.payload;
    },
    dismissOnboarding(state) {
      state.needsOnboarding = false;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(initializeAuth.pending, (state) => {
        state.loading = true;
      })
      .addCase(initializeAuth.fulfilled, (state, action) => {
        state.loading = false;
        state.initialized = true;
        state.user = action.payload.user;
        state.accessToken = action.payload.accessToken;
        state.isAuthenticated = true;
        state.needsOnboarding = false;
        state.error = null;
      })
      .addCase(initializeAuth.rejected, (state) => {
        state.loading = false;
        state.initialized = true;
        state.user = null;
        state.accessToken = null;
        state.isAuthenticated = false;
      })
      .addCase(loginUser.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(loginUser.fulfilled, (state, action) => {
        state.loading = false;
        state.initialized = true;
        state.user = action.payload.user;
        state.accessToken = action.payload.accessToken;
        state.isAuthenticated = true;
        state.needsOnboarding = false;
        state.error = null;
      })
      .addCase(loginUser.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload?.message || 'Unable to sign in.';
      })
      .addCase(registerUser.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(registerUser.fulfilled, (state, action) => {
        state.loading = false;
        state.initialized = true;
        state.user = action.payload.user;
        state.accessToken = action.payload.accessToken;
        state.isAuthenticated = true;
        state.devVerificationToken = action.payload.devVerificationToken || null;
        state.needsOnboarding = true;
        state.error = null;
      })
      .addCase(registerUser.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload?.message || 'Unable to create account.';
      })
      .addCase(refreshSession.fulfilled, (state, action) => {
        state.user = action.payload.user;
        state.accessToken = action.payload.accessToken;
        state.isAuthenticated = true;
      })
      .addCase(refreshSession.rejected, (state) => {
        state.user = null;
        state.accessToken = null;
        state.isAuthenticated = false;
      })
      .addCase(fetchCurrentUser.fulfilled, (state, action) => {
        state.user = action.payload;
        state.isAuthenticated = true;
      })
      .addCase(persistOnboardingSeen.pending, (state, action) => {
        // Optimistically record seen keys immediately so refresh/navigation never flashes repeat tips
        if (!state.user) return;
        const incoming = Array.isArray(action.meta.arg) ? action.meta.arg : [];
        const existing = Array.isArray(state.user.seenOnboarding) ? state.user.seenOnboarding : [];
        state.user.seenOnboarding = [...new Set([...existing, ...incoming])];
      })
      .addCase(persistOnboardingSeen.fulfilled, (state, action) => {
        if (action.payload) {
          state.user = action.payload;
        }
      })
      .addCase(logoutUser.fulfilled, (state) => {
        state.user = null;
        state.accessToken = null;
        state.isAuthenticated = false;
        state.devVerificationToken = null;
        state.needsOnboarding = false;
        state.error = null;
      })
      .addCase(logoutAllDevices.fulfilled, (state) => {
        state.user = null;
        state.accessToken = null;
        state.isAuthenticated = false;
        state.devVerificationToken = null;
        state.needsOnboarding = false;
        state.error = null;
      });
  },
});

export const { setSession, clearSession, clearAuthError, setCurrentUser, dismissOnboarding } =
  authSlice.actions;

export function resetAuthInitGuardForTests() {
  initializationStarted = false;
}

export default authSlice.reducer;

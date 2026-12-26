import { createSlice } from '@reduxjs/toolkit';

const initialState = {
  apiStatus: 'idle', // 'idle' | 'loading' | 'connected' | 'error'
  apiHealth: null,
  apiError: null,
};

const appSlice = createSlice({
  name: 'app',
  initialState,
  reducers: {
    setApiLoading(state) {
      state.apiStatus = 'loading';
      state.apiError = null;
    },
    setApiConnected(state, action) {
      state.apiStatus = 'connected';
      state.apiHealth = action.payload;
      state.apiError = null;
    },
    setApiError(state, action) {
      state.apiStatus = 'error';
      state.apiHealth = null;
      state.apiError = action.payload;
    },
  },
});

export const { setApiLoading, setApiConnected, setApiError } = appSlice.actions;

export default appSlice.reducer;

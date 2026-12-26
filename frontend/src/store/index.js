import { configureStore } from '@reduxjs/toolkit';
import appReducer from './slices/appSlice';
import aiReducer from './slices/aiSlice';
import authReducer, { clearSession, setSession } from './slices/authSlice';
import boardsReducer from './slices/boardsSlice';
import editorReducer from './slices/editorSlice';
import mediaReducer from './slices/mediaSlice';
import notificationReducer from './slices/notificationSlice';
import templatesReducer from './slices/templatesSlice';
import themesReducer from './slices/themesSlice';
import { configureApiAuthHandlers } from '@/services/apiClient';

export const store = configureStore({
  reducer: {
    app: appReducer,
    ai: aiReducer,
    auth: authReducer,
    boards: boardsReducer,
    editor: editorReducer,
    media: mediaReducer,
    notifications: notificationReducer,
    templates: templatesReducer,
    themes: themesReducer,
  },
});

configureApiAuthHandlers({
  onRefreshSuccess: (payload) => {
    store.dispatch(setSession(payload));
  },
  onRefreshFailure: () => {
    store.dispatch(clearSession());
  },
});

export default store;

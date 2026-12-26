import { createSlice } from '@reduxjs/toolkit';
import { DEFAULT_NOTIFICATION_DURATION, NOTIFICATION_TYPES } from '@/constants/app';

let nextId = 1;

const initialState = {
  items: [],
};

const notificationSlice = createSlice({
  name: 'notifications',
  initialState,
  reducers: {
    addNotification: {
      reducer(state, action) {
        state.items.push(action.payload);
      },
      prepare({
        id,
        type = NOTIFICATION_TYPES.INFO,
        title = '',
        message,
        duration = DEFAULT_NOTIFICATION_DURATION,
        actionLabel = '',
      }) {
        return {
          payload: {
            id: id ?? `toast-${nextId++}`,
            type,
            title,
            message,
            duration,
            actionLabel,
          },
        };
      },
    },
    removeNotification(state, action) {
      state.items = state.items.filter((item) => item.id !== action.payload);
    },
    clearNotifications(state) {
      state.items = [];
    },
  },
});

export const { addNotification, removeNotification, clearNotifications } =
  notificationSlice.actions;

export default notificationSlice.reducer;

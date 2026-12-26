import { beforeEach, describe, expect, it, vi } from 'vitest';
import { configureStore } from '@reduxjs/toolkit';
import { Provider } from 'react-redux';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import authReducer from '@/store/slices/authSlice';
import notificationsReducer from '@/store/slices/notificationSlice';
import appReducer from '@/store/slices/appSlice';
import { SettingsPreferencesPanel } from '@/features/settings/SettingsPreferencesPanel';
import { SettingsPage } from '@/pages/SettingsPage';

const settingsApi = vi.hoisted(() => ({
  fetchPreferencesRequest: vi.fn(),
  fetchSessionsRequest: vi.fn(),
  revokeOtherSessionsRequest: vi.fn(),
  revokeSessionRequest: vi.fn(),
  updatePreferencesRequest: vi.fn(),
  updateProfileRequest: vi.fn(),
  changePasswordRequest: vi.fn(),
  resendVerificationRequest: vi.fn(),
  logoutRequest: vi.fn(),
  logoutAllRequest: vi.fn(),
}));
const healthApi = vi.hoisted(() => ({ fetchApiHealth: vi.fn() }));
const toastApi = vi.hoisted(() => ({
  success: vi.fn(),
  error: vi.fn(),
  info: vi.fn(),
  warning: vi.fn(),
}));

vi.mock('@/services/authService', () => settingsApi);
vi.mock('@/services/healthService', () => healthApi);
vi.mock('@/hooks/useNotification', () => ({
  useNotification: () => toastApi,
}));

const USER = {
  _id: 'user-1',
  name: 'Avery Boardmaker',
  email: 'avery@example.com',
  avatar: null,
  preferences: {
    theme: 'light',
    timezone: 'UTC',
    dateFormat: 'locale',
    notifications: { productUpdatesEmail: false, sharingActivityEmail: false },
  },
};

function renderPanel(user = USER) {
  const store = configureStore({
    reducer: { auth: authReducer, notifications: notificationsReducer, app: appReducer },
    preloadedState: {
      auth: {
        user,
        accessToken: 'memory-only-access',
        isAuthenticated: true,
        initialized: true,
        loading: false,
        error: null,
        devVerificationToken: null,
      },
    },
  });
  render(
    <Provider store={store}>
      <SettingsPreferencesPanel />
    </Provider>
  );
  return store;
}

beforeEach(() => {
  vi.clearAllMocks();
  settingsApi.fetchPreferencesRequest.mockResolvedValue({
    data: { preferences: USER.preferences, emailDeliveryConfigured: false },
  });
  settingsApi.fetchSessionsRequest.mockResolvedValue({ data: { sessions: [] } });
  settingsApi.updatePreferencesRequest.mockImplementation(async (patch) => ({
    data: {
      user: { ...USER, preferences: { ...USER.preferences, ...patch } },
      emailDeliveryConfigured: false,
    },
  }));
  settingsApi.updateProfileRequest.mockImplementation(async ({ name }) => ({
    data: { user: { ...USER, name } },
  }));
  settingsApi.changePasswordRequest.mockResolvedValue({ data: {} });
  settingsApi.logoutRequest.mockResolvedValue({ data: {} });
  settingsApi.logoutAllRequest.mockResolvedValue({ data: {} });
  healthApi.fetchApiHealth.mockResolvedValue({
    data: { version: 'test', environment: 'test', uptimeSeconds: 1, integrations: {} },
  });
});

describe('SettingsPreferencesPanel', () => {
  it('shows profile and regional settings and saves profile updates', async () => {
    const store = renderPanel();
    const nameInput = screen.getByLabelText('Display name', { exact: false });
    fireEvent.change(nameInput, { target: { value: 'Avery Studio' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save profile' }));

    await waitFor(() =>
      expect(settingsApi.updateProfileRequest).toHaveBeenCalledWith({ name: 'Avery Studio' })
    );
    await waitFor(() => expect(store.getState().auth.user.name).toBe('Avery Studio'));
    expect(screen.getByLabelText('Email address', { exact: false })).toHaveValue(
      'avery@example.com'
    );
    expect(screen.getByLabelText('Timezone')).toHaveValue('UTC');
  });

  it('persists appearance, timezone, date format, and notification preferences', async () => {
    renderPanel();
    fireEvent.change(screen.getByLabelText('Theme'), { target: { value: 'dark' } });
    await waitFor(() =>
      expect(settingsApi.updatePreferencesRequest).toHaveBeenCalledWith({ theme: 'dark' })
    );
    fireEvent.change(screen.getByLabelText('Timezone'), {
      target: { value: 'America/Los_Angeles' },
    });
    await waitFor(() =>
      expect(settingsApi.updatePreferencesRequest).toHaveBeenCalledWith({
        timezone: 'America/Los_Angeles',
      })
    );
    fireEvent.click(screen.getByLabelText('Product updates by email', { exact: false }));
    await waitFor(() =>
      expect(settingsApi.updatePreferencesRequest).toHaveBeenCalledWith({
        notifications: { productUpdatesEmail: true },
      })
    );
    expect(screen.getAllByText(/email delivery is not configured/i)).toHaveLength(2);
  });

  it('renders active sessions and revokes only the selected session', async () => {
    settingsApi.fetchSessionsRequest.mockResolvedValue({
      data: {
        sessions: [
          {
            id: 'session-current',
            current: true,
            userAgent: 'Chrome',
            lastActiveAt: '2026-12-26T12:00:00Z',
            expiresAt: '2027-01-01T12:00:00Z',
          },
          {
            id: 'session-other',
            current: false,
            userAgent: 'Firefox/120',
            lastActiveAt: '2026-12-25T12:00:00Z',
            expiresAt: '2027-01-01T12:00:00Z',
          },
        ],
      },
    });
    settingsApi.revokeSessionRequest.mockResolvedValue({ data: { revoked: true } });
    renderPanel();
    expect(await screen.findByText('Firefox')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Revoke session' }));
    await waitFor(() =>
      expect(settingsApi.revokeSessionRequest).toHaveBeenCalledWith('session-other')
    );
    expect(screen.getByText('Current session')).toBeInTheDocument();
  });

  it('shows a clear empty state when no active sessions exist', async () => {
    renderPanel();
    expect(await screen.findByText('No active sessions were found.')).toBeInTheDocument();
  });

  it('renders the settings page and rejects weak passwords before sending a request', async () => {
    const store = configureStore({
      reducer: { auth: authReducer, notifications: notificationsReducer, app: appReducer },
      preloadedState: {
        auth: {
          user: USER,
          accessToken: 'memory-only-access',
          isAuthenticated: true,
          initialized: true,
          loading: false,
          error: null,
          devVerificationToken: null,
        },
      },
    });
    render(
      <Provider store={store}>
        <MemoryRouter initialEntries={['/settings']}>
          <Routes>
            <Route path="/settings" element={<SettingsPage />} />
          </Routes>
        </MemoryRouter>
      </Provider>
    );

    expect(screen.getByRole('heading', { name: 'Settings & Security' })).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('Current password', { exact: false }), {
      target: { value: 'current' },
    });
    fireEvent.change(screen.getAllByLabelText('New password', { exact: false })[0], {
      target: { value: 'weak' },
    });
    fireEvent.change(screen.getAllByLabelText('New password', { exact: false })[1], {
      target: { value: 'weak' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Update password' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(/at least 8 characters/i);
    expect(settingsApi.changePasswordRequest).not.toHaveBeenCalled();
  });
});

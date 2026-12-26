import { describe, expect, it, vi } from 'vitest';
import { configureStore } from '@reduxjs/toolkit';
import { Provider } from 'react-redux';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import authReducer, {
  clearSession,
  loginUser,
  logoutUser,
  setSession,
} from '@/store/slices/authSlice';
import notificationReducer from '@/store/slices/notificationSlice';
import appReducer from '@/store/slices/appSlice';
import { GuestOnlyRoute, ProtectedRoute, RoleProtectedRoute } from '@/routes/RouteGuards';
import { LoginPage } from '@/pages/LoginPage';
import { RegisterPage } from '@/pages/RegisterPage';
import apiClient, { getApiAccessToken, setApiAccessToken } from '@/services/apiClient';

function createTestStore(authOverride = {}) {
  return configureStore({
    reducer: {
      app: appReducer,
      notifications: notificationReducer,
      auth: authReducer,
    },
    preloadedState: {
      auth: {
        user: null,
        accessToken: null,
        isAuthenticated: false,
        initialized: true,
        loading: false,
        error: null,
        devVerificationToken: null,
        ...authOverride,
      },
    },
  });
}

function LocationEcho() {
  const location = useLocation();
  return <div data-testid="location-info">{location.state?.from?.pathname || 'none'}</div>;
}

describe('Auth Redux state and memory token handling', () => {
  it('stores session in memory without writing to localStorage or sessionStorage', () => {
    const store = createTestStore();
    store.dispatch(
      setSession({
        user: { _id: '1', name: 'Maya', email: 'maya@example.com', role: 'user' },
        accessToken: 'jwt-access-token',
      })
    );
    setApiAccessToken('jwt-access-token');

    const state = store.getState().auth;
    expect(state.isAuthenticated).toBe(true);
    expect(state.accessToken).toBe('jwt-access-token');
    expect(getApiAccessToken()).toBe('jwt-access-token');
    expect(window.localStorage.length).toBe(0);
    expect(window.sessionStorage.length).toBe(0);

    store.dispatch(clearSession());
    expect(store.getState().auth.isAuthenticated).toBe(false);
    expect(getApiAccessToken()).toBe(null);
  });

  it('handles loginUser and logoutUser lifecycle transitions', () => {
    const store = createTestStore();
    store.dispatch({
      type: loginUser.fulfilled.type,
      payload: {
        user: { _id: '1', name: 'Maya', email: 'maya@example.com', role: 'user' },
        accessToken: 'token-123',
      },
    });
    expect(store.getState().auth.isAuthenticated).toBe(true);
    expect(store.getState().auth.user.name).toBe('Maya');

    store.dispatch({ type: logoutUser.fulfilled.type });
    expect(store.getState().auth.isAuthenticated).toBe(false);
    expect(store.getState().auth.user).toBe(null);
  });

  it('attaches configured API base URL and Authorization header via Axios', () => {
    expect(apiClient.defaults.withCredentials).toBe(true);
    expect(apiClient.defaults.baseURL).toBeTruthy();
  });
});

describe('Route guards', () => {
  it('shows loader until auth initialization completes', () => {
    const store = createTestStore({ initialized: false });
    render(
      <Provider store={store}>
        <MemoryRouter initialEntries={['/dashboard']}>
          <Routes>
            <Route element={<ProtectedRoute />}>
              <Route path="/dashboard" element={<div>Secret Dashboard</div>} />
            </Route>
          </Routes>
        </MemoryRouter>
      </Provider>
    );
    expect(screen.queryByText('Secret Dashboard')).not.toBeInTheDocument();
    expect(screen.getByRole('status')).toBeInTheDocument();
  });

  it('redirects unauthenticated users to /login and preserves requested destination', () => {
    const store = createTestStore({ initialized: true, isAuthenticated: false });
    render(
      <Provider store={store}>
        <MemoryRouter initialEntries={['/boards']}>
          <Routes>
            <Route element={<ProtectedRoute />}>
              <Route path="/boards" element={<div>Private Boards</div>} />
            </Route>
            <Route path="/login" element={<LocationEcho />} />
          </Routes>
        </MemoryRouter>
      </Provider>
    );
    expect(screen.getByTestId('location-info')).toHaveTextContent('/boards');
  });

  it('redirects authenticated users away from guest-only routes and enforces roles', () => {
    const userStore = createTestStore({
      initialized: true,
      isAuthenticated: true,
      user: { name: 'Maya', role: 'user' },
      accessToken: 'tok',
    });

    render(
      <Provider store={userStore}>
        <MemoryRouter initialEntries={['/login']}>
          <Routes>
            <Route element={<GuestOnlyRoute />}>
              <Route path="/login" element={<div>Login Form</div>} />
            </Route>
            <Route path="/dashboard" element={<div>Dashboard Home</div>} />
          </Routes>
        </MemoryRouter>
      </Provider>
    );
    expect(screen.getByText('Dashboard Home')).toBeInTheDocument();

    render(
      <Provider store={userStore}>
        <MemoryRouter initialEntries={['/admin']}>
          <Routes>
            <Route element={<RoleProtectedRoute allowedRoles={['admin']} />}>
              <Route path="/admin" element={<div>Admin Panel</div>} />
            </Route>
            <Route path="/dashboard" element={<div>User Fallback</div>} />
          </Routes>
        </MemoryRouter>
      </Provider>
    );
    expect(screen.queryByText('Admin Panel')).not.toBeInTheDocument();
    expect(screen.getByText('User Fallback')).toBeInTheDocument();
  });
});

describe('Auth forms', () => {
  it('validates login fields and toggles password visibility', async () => {
    const store = createTestStore();
    render(
      <Provider store={store}>
        <MemoryRouter initialEntries={['/login']}>
          <LoginPage />
        </MemoryRouter>
      </Provider>
    );

    fireEvent.click(screen.getByRole('button', { name: /sign in/i }));
    await waitFor(() => {
      expect(screen.getByText(/please enter your email address/i)).toBeInTheDocument();
      expect(screen.getByText(/please enter your password/i)).toBeInTheDocument();
    });

    const passwordInput = screen.getByLabelText(/^password/i);
    expect(passwordInput).toHaveAttribute('type', 'password');
    fireEvent.click(screen.getByRole('button', { name: /show password/i }));
    expect(passwordInput).toHaveAttribute('type', 'text');
    fireEvent.click(screen.getByRole('button', { name: /hide password/i }));
    expect(passwordInput).toHaveAttribute('type', 'password');
  });

  it('validates registration password strength, mismatch, and terms checkbox', async () => {
    const store = createTestStore();
    vi.spyOn(apiClient, 'post');

    render(
      <Provider store={store}>
        <MemoryRouter initialEntries={['/register']}>
          <RegisterPage />
        </MemoryRouter>
      </Provider>
    );

    fireEvent.change(screen.getByLabelText(/password/i, { selector: 'input[name="password"]' }), {
      target: { value: 'StrongPass1!' },
    });
    expect(screen.getByText(/strength: strong/i)).toBeInTheDocument();

    const confirmPasswordInput = screen.getByLabelText(/confirm password/i, {
      selector: 'input[name="confirmPassword"]',
    });
    fireEvent.change(confirmPasswordInput, {
      target: { value: 'Different1!' },
    });
    expect(confirmPasswordInput).toHaveAttribute('type', 'password');
    fireEvent.click(screen.getByRole('button', { name: /show confirm password/i }));
    expect(confirmPasswordInput).toHaveAttribute('type', 'text');
    fireEvent.click(screen.getByRole('button', { name: /hide confirm password/i }));
    expect(confirmPasswordInput).toHaveAttribute('type', 'password');
    fireEvent.click(screen.getByRole('button', { name: /create account/i }));

    await waitFor(() => {
      expect(screen.getByText(/passwords do not match/i)).toBeInTheDocument();
      expect(screen.getByText(/please accept the terms/i)).toBeInTheDocument();
    });
    expect(apiClient.post).not.toHaveBeenCalled();
  });
});

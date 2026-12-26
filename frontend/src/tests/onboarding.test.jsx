import { describe, expect, it, vi } from 'vitest';
import { configureStore } from '@reduxjs/toolkit';
import { Provider } from 'react-redux';
import { fireEvent, render, screen } from '@testing-library/react';
import authReducer, {
  initializeAuth,
  loginUser,
  logoutUser,
  registerUser,
} from '@/store/slices/authSlice';
import { FeatureOnboardingTip } from '@/features/onboarding/FeatureOnboardingTip';
import { isFirstTimeLogin } from '@/features/onboarding/onboardingUtils';
import apiClient from '@/services/apiClient';

function makeAuthStore(user) {
  return configureStore({
    reducer: { auth: authReducer },
    preloadedState: {
      auth: {
        user,
        accessToken: user ? 'tok' : null,
        isAuthenticated: Boolean(user),
        initialized: true,
        loading: false,
        error: null,
        devVerificationToken: null,
        needsOnboarding: false,
      },
    },
  });
}

describe('First-time login detection (timestamps only)', () => {
  it('returns true only when lastLoginAt is null or previousLoginAt is null', () => {
    expect(isFirstTimeLogin(null)).toBe(false);
    expect(
      isFirstTimeLogin({ _id: '1', lastLoginAt: null, previousLoginAt: null })
    ).toBe(true);
    expect(
      isFirstTimeLogin({
        _id: '1',
        lastLoginAt: '2026-12-26T12:00:00Z',
        previousLoginAt: null,
      })
    ).toBe(true);
    expect(
      isFirstTimeLogin({
        _id: '1',
        lastLoginAt: '2026-12-27T12:00:00Z',
        previousLoginAt: '2026-12-26T12:00:00Z',
      })
    ).toBe(false);
  });

  it('tracks needsOnboarding cleanly across auth transitions', () => {
    const base = authReducer(undefined, { type: '@@INIT' });
    const reg = authReducer(base, {
      type: registerUser.fulfilled.type,
      payload: {
        user: { _id: '1', name: 'Asha', lastLoginAt: null, previousLoginAt: null },
        accessToken: 't1',
      },
    });
    expect(reg.needsOnboarding).toBe(true);

    const login2 = authReducer(reg, {
      type: loginUser.fulfilled.type,
      payload: {
        user: {
          _id: '1',
          name: 'Asha',
          lastLoginAt: '2026-12-27T00:00:00Z',
          previousLoginAt: '2026-12-26T00:00:00Z',
        },
        accessToken: 't2',
      },
    });
    expect(login2.needsOnboarding).toBe(false);

    const init = authReducer(reg, {
      type: initializeAuth.fulfilled.type,
      payload: { user: { _id: '1', name: 'Asha' }, accessToken: 't3' },
    });
    expect(init.needsOnboarding).toBe(false);

    const out = authReducer(reg, { type: logoutUser.fulfilled.type });
    expect(out.needsOnboarding).toBe(false);
  });
});

describe('FeatureOnboardingTip contextual dialog', () => {
  it('shows once on first login, persists seen key on action, and never shows on 2nd login', async () => {
    const patchSpy = vi.spyOn(apiClient, 'patch').mockResolvedValue({
      data: {
        success: true,
        data: {
          user: {
            _id: '1',
            name: 'Asha',
            lastLoginAt: '2026-12-26T12:00:00Z',
            previousLoginAt: null,
            seenOnboarding: ['dashboard-create'],
          },
        },
      },
    });

    const anchor = document.createElement('button');
    anchor.setAttribute('data-onboarding-target', 'create-board');
    anchor.getBoundingClientRect = () => ({
      top: 120,
      bottom: 164,
      left: 500,
      right: 680,
      width: 180,
      height: 44,
      x: 500,
      y: 120,
      toJSON: () => {},
    });
    document.body.appendChild(anchor);

    try {
      const firstStore = makeAuthStore({
        _id: '1',
        name: 'Asha',
        lastLoginAt: '2026-12-26T12:00:00Z',
        previousLoginAt: null,
        seenOnboarding: [],
      });
      const onAction = vi.fn();

      const { unmount } = render(
        <Provider store={firstStore}>
          <FeatureOnboardingTip
            onboardingKey="dashboard-create"
            target="create-board"
            title="Create your first board"
            description="Start a board here."
            actionLabel="Create board"
            onAction={onAction}
          />
        </Provider>
      );

      expect(await screen.findByText('Create your first board')).toBeInTheDocument();
      fireEvent.click(screen.getByRole('button', { name: /create board/i }));
      expect(onAction).toHaveBeenCalledTimes(1);
      expect(patchSpy).toHaveBeenCalledWith('/auth/me/onboarding', { keys: ['dashboard-create'] });
      expect(screen.queryByText('Create your first board')).not.toBeInTheDocument();
      unmount();

      // Returning on a 2nd login (previousLoginAt populated) never shows tip even if unseen
      const secondStore = makeAuthStore({
        _id: '1',
        name: 'Asha',
        lastLoginAt: '2026-12-27T12:00:00Z',
        previousLoginAt: '2026-12-26T12:00:00Z',
        seenOnboarding: [],
      });
      render(
        <Provider store={secondStore}>
          <FeatureOnboardingTip
            onboardingKey="dashboard-create"
            target="create-board"
            title="Create your first board"
            description="Start a board here."
          />
        </Provider>
      );
      expect(screen.queryByText('Create your first board')).not.toBeInTheDocument();
    } finally {
      anchor.remove();
      patchSpy.mockRestore();
    }
  });
});

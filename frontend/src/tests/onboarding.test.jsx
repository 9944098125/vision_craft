import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import authReducer, {
  dismissOnboarding,
  initializeAuth,
  loginUser,
  logoutUser,
  registerUser,
} from '@/store/slices/authSlice';
import { OnboardingSession } from '@/features/onboarding/OnboardingSession';

const SAMPLE_USER = { _id: 'u1', name: 'Asha Rao', email: 'asha@yopmail.com' };

describe('Post-registration onboarding state', () => {
  it('enables needsOnboarding only after registerUser.fulfilled, never login or initializeAuth', () => {
    const base = authReducer(undefined, { type: '@@INIT' });
    expect(base.needsOnboarding).toBe(false);

    const afterRegister = authReducer(base, {
      type: registerUser.fulfilled.type,
      payload: { user: SAMPLE_USER, accessToken: 'tok-r' },
    });
    expect(afterRegister.needsOnboarding).toBe(true);

    const afterDismiss = authReducer(afterRegister, dismissOnboarding());
    expect(afterDismiss.needsOnboarding).toBe(false);

    const afterLogin = authReducer(afterRegister, {
      type: loginUser.fulfilled.type,
      payload: { user: SAMPLE_USER, accessToken: 'tok-l' },
    });
    expect(afterLogin.needsOnboarding).toBe(false);

    const afterInit = authReducer(afterRegister, {
      type: initializeAuth.fulfilled.type,
      payload: { user: SAMPLE_USER, accessToken: 'tok-i' },
    });
    expect(afterInit.needsOnboarding).toBe(false);

    const afterLogout = authReducer(afterRegister, { type: logoutUser.fulfilled.type });
    expect(afterLogout.needsOnboarding).toBe(false);
  });
});

describe('OnboardingSession dialog & tooltip tour UI', () => {
  it('walks through all 4 welcome steps and opens board creation on final CTA', async () => {
    const onComplete = vi.fn();
    const onCreateBoard = vi.fn();

    render(
      <OnboardingSession
        open
        firstName="Asha"
        targetYear={2027}
        onComplete={onComplete}
        onCreateBoard={onCreateBoard}
      />
    );

    expect(screen.getByText(/Welcome to VisionCraft, Asha!/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /^next$/i }));
    expect(await screen.findByText(/Shape your goals with clarity/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /^next$/i }));
    expect(await screen.findByText(/A calm, tactile board editor/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /^next$/i }));
    expect(await screen.findByText(/How would you like to start\?/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /create my first board/i }));
    expect(onCreateBoard).toHaveBeenCalledTimes(1);
  });

  it('launches the guided tooltip tour and advances to completion', async () => {
    const onComplete = vi.fn();

    const anchor = document.createElement('button');
    anchor.setAttribute('data-onboarding-target', 'create-board');
    anchor.getBoundingClientRect = () => ({
      top: 120,
      bottom: 164,
      left: 600,
      right: 780,
      width: 180,
      height: 44,
      x: 600,
      y: 120,
      toJSON: () => {},
    });
    document.body.appendChild(anchor);

    try {
      render(
        <OnboardingSession
          open
          firstName="Asha"
          targetYear={2027}
          onComplete={onComplete}
          onCreateBoard={vi.fn()}
        />
      );

      fireEvent.click(screen.getByRole('button', { name: /^next$/i }));
      fireEvent.click(screen.getByRole('button', { name: /^next$/i }));
      fireEvent.click(screen.getByRole('button', { name: /^next$/i }));
      fireEvent.click(await screen.findByRole('button', { name: /take a quick tour/i }));

      expect(await screen.findByRole('tooltip')).toBeInTheDocument();
      expect(screen.getByText(/Create your first board/i)).toBeInTheDocument();

      fireEvent.click(screen.getByRole('button', { name: /^done$/i }));
      expect(onComplete).toHaveBeenCalledTimes(1);
    } finally {
      anchor.remove();
    }
  });
});

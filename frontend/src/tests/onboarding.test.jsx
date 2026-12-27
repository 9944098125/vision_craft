import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import authReducer, {
  initializeAuth,
  loginUser,
  logoutUser,
  persistOnboardingSeen,
  registerUser,
} from '@/store/slices/authSlice';
import { OnboardingModal } from '@/features/onboarding/OnboardingModal';
import { isFirstTimeLogin } from '@/features/onboarding/onboardingUtils';

describe('First-time login onboarding detection', () => {
  it('returns true only when lastLoginAt is null or previousLoginAt is null', () => {
    expect(isFirstTimeLogin(null)).toBe(false);
    expect(isFirstTimeLogin({ _id: '1', lastLoginAt: null, previousLoginAt: null })).toBe(true);
    expect(
      isFirstTimeLogin({ _id: '1', lastLoginAt: '2026-12-26T12:00:00Z', previousLoginAt: null })
    ).toBe(true);
    expect(
      isFirstTimeLogin({
        _id: '1',
        lastLoginAt: '2026-12-27T12:00:00Z',
        previousLoginAt: '2026-12-26T12:00:00Z',
      })
    ).toBe(false);
  });

  it('optimistically records welcome in seenOnboarding so page refreshes never repeat it', () => {
    const start = authReducer(undefined, {
      type: registerUser.fulfilled.type,
      payload: {
        user: {
          _id: '1',
          name: 'Asha',
          lastLoginAt: null,
          previousLoginAt: null,
          seenOnboarding: [],
        },
        accessToken: 't1',
      },
    });
    expect(start.needsOnboarding).toBe(true);

    const marked = authReducer(start, {
      type: persistOnboardingSeen.pending.type,
      meta: { arg: ['welcome'] },
    });
    expect(marked.user.seenOnboarding).toContain('welcome');

    const secondLogin = authReducer(marked, {
      type: loginUser.fulfilled.type,
      payload: {
        user: {
          _id: '1',
          name: 'Asha',
          lastLoginAt: '2026-12-27T12:00:00Z',
          previousLoginAt: '2026-12-26T12:00:00Z',
          seenOnboarding: ['welcome'],
        },
        accessToken: 't2',
      },
    });
    expect(secondLogin.needsOnboarding).toBe(false);

    const reInit = authReducer(secondLogin, {
      type: initializeAuth.fulfilled.type,
      payload: { user: secondLogin.user, accessToken: 't3' },
    });
    expect(reInit.needsOnboarding).toBe(false);

    const loggedOut = authReducer(reInit, { type: logoutUser.fulfilled.type });
    expect(loggedOut.needsOnboarding).toBe(false);
  });
});

describe('OnboardingModal single multi-step dialog', () => {
  it('uses 70vh height with 70vw large / 90vw small width and walks through all workflows', async () => {
    const onClose = vi.fn();
    const onCreateBoard = vi.fn();
    const onOpenDiscovery = vi.fn();

    render(
      <OnboardingModal
        open
        firstName="Asha"
        targetYear={2027}
        onClose={onClose}
        onCreateBoard={onCreateBoard}
        onOpenDiscovery={onOpenDiscovery}
      />
    );

    const dialog = screen.getByRole('dialog');
    expect(dialog.className).toContain('h-[70vh]');
    expect(dialog.className).toContain('w-[90vw]');
    expect(dialog.className).toContain('lg:w-[70vw]');

    expect(screen.getByText(/Welcome to VisionCraft, Asha!/i)).toBeInTheDocument();

    const expectedHeadings = [
      /Organize all your vision boards/i,
      /Guided Vision Discovery/i,
      /Media Library & Starter Templates/i,
      /Interactive drag-and-drop canvas/i,
      /User-controlled AI assistance/i,
      /Export anywhere & share safely/i,
      /You’re all set to begin/i,
    ];

    for (const heading of expectedHeadings) {
      fireEvent.click(screen.getByRole('button', { name: /^next$/i }));
      expect(await screen.findByText(heading)).toBeInTheDocument();
    }

    fireEvent.click(screen.getByRole('button', { name: /create my first board/i }));
    expect(onCreateBoard).toHaveBeenCalledTimes(1);
  });

  it('closes cleanly via Skip tour and Escape', () => {
    const onClose = vi.fn();
    render(<OnboardingModal open firstName="Asha" onClose={onClose} />);

    fireEvent.click(screen.getByRole('button', { name: /skip tour/i }));
    expect(onClose).toHaveBeenCalledTimes(1);

    fireEvent.keyDown(window, { key: 'Escape' });
    expect(onClose).toHaveBeenCalledTimes(2);
  });
});

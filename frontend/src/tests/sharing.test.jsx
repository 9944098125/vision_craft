import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { ShareBoardModal } from '@/features/sharing/ShareBoardModal';
import { PublicSharePage } from '@/pages/PublicSharePage';

const sharingApi = vi.hoisted(() => ({
  listBoardSharesRequest: vi.fn(),
  createBoardShareRequest: vi.fn(),
  updateBoardPrivacyRequest: vi.fn(),
  revokeBoardShareRequest: vi.fn(),
  regenerateBoardShareRequest: vi.fn(),
  getPublicBoardShareRequest: vi.fn(),
  verifyPublicSharePasswordRequest: vi.fn(),
}));

vi.mock('@/services/sharingService', () => sharingApi);
vi.mock('@/hooks/useNotification', () => ({
  useNotification: () => ({
    success: vi.fn(),
    error: vi.fn(),
    info: vi.fn(),
    warning: vi.fn(),
  }),
}));

const BOARD = { _id: '507f1f77bcf86cd799439011', title: 'Quiet Morning' };
const SHARE = {
  id: '507f1f77bcf86cd799439012',
  accessMode: 'unlisted',
  label: 'Family',
  status: 'active',
  expiresAt: null,
  passwordProtected: false,
};

beforeEach(() => {
  vi.clearAllMocks();
  sharingApi.listBoardSharesRequest.mockResolvedValue({ privacy: 'private', shares: [] });
  Object.defineProperty(navigator, 'clipboard', {
    configurable: true,
    value: { writeText: vi.fn().mockResolvedValue(undefined) },
  });
});

describe('ShareBoardModal', () => {
  it('shows private defaults and requires confirmation before creating a public link', async () => {
    sharingApi.createBoardShareRequest.mockResolvedValue({ share: SHARE, token: 'A'.repeat(43) });
    render(<ShareBoardModal open board={BOARD} onClose={vi.fn()} />);
    expect(await screen.findByText('Current access')).toBeInTheDocument();
    expect(screen.getByText('private')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /PublicAnyone with a link/ }));
    expect(
      await screen.findByRole('dialog', { name: 'Publish this board publicly?' })
    ).toBeInTheDocument();
    expect(sharingApi.createBoardShareRequest).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Publish board' }));

    await waitFor(() =>
      expect(sharingApi.createBoardShareRequest).toHaveBeenCalledWith(
        BOARD._id,
        expect.objectContaining({ accessMode: 'public', confirmPublic: true, expiration: '7d' })
      )
    );
    expect(await screen.findByLabelText('New share link')).toHaveValue(
      `${window.location.origin}/share/${'A'.repeat(43)}`
    );
    expect(navigator.clipboard.writeText).toHaveBeenCalled();
  });

  it('requires a future custom expiration and confirms revocation', async () => {
    sharingApi.listBoardSharesRequest.mockResolvedValue({ privacy: 'unlisted', shares: [SHARE] });
    sharingApi.revokeBoardShareRequest.mockResolvedValue({
      ...SHARE,
      status: 'revoked',
      revokedAt: new Date().toISOString(),
    });
    render(<ShareBoardModal open board={BOARD} onClose={vi.fn()} />);
    await screen.findByText('Family');
    fireEvent.click(screen.getByRole('button', { name: 'Revoke' }));
    expect(
      await screen.findByRole('dialog', { name: 'Revoke this share link?' })
    ).toBeInTheDocument();
    expect(sharingApi.revokeBoardShareRequest).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Revoke link' }));
    await waitFor(() =>
      expect(sharingApi.revokeBoardShareRequest).toHaveBeenCalledWith(BOARD._id, SHARE.id)
    );
  });
});

describe('PublicSharePage', () => {
  it('renders a shared board with no editor actions', async () => {
    sharingApi.getPublicBoardShareRequest.mockResolvedValue({
      passwordRequired: false,
      accessMode: 'unlisted',
      board: {
        title: 'Calm and Craft',
        description: 'A year of making',
        canvasSettings: { width: 1280, height: 800, backgroundColor: '#F7F5F0' },
        elements: [
          {
            id: 'headline',
            type: 'text',
            x: 10,
            y: 20,
            width: 400,
            height: 70,
            rotation: 0,
            zIndex: 1,
            opacity: 1,
            content: { text: 'Build with care' },
            styles: { fontSize: 32 },
          },
        ],
      },
    });
    render(
      <MemoryRouter initialEntries={['/share/aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa']}>
        <Routes>
          <Route path="/share/:token" element={<PublicSharePage />} />
        </Routes>
      </MemoryRouter>
    );
    expect(await screen.findByRole('heading', { name: 'Calm and Craft' })).toBeInTheDocument();
    expect(screen.getByText('Build with care')).toBeInTheDocument();
    expect(screen.getByLabelText('Read-only vision board: Calm and Craft')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /save|edit|delete/i })).not.toBeInTheDocument();

    const plane = document.querySelector('[data-shared-canvas-plane="true"]');
    expect(plane).toBeInTheDocument();
    expect(plane.style.width).toBe('1280px');
    expect(plane.style.height).toBe('800px');
    expect(plane.style.transformOrigin).toBe('left top');
    expect(plane.style.transform).toContain('scale(');
  });

  it('scales font size and layout proportionally inside the coordinate plane on narrow screens', async () => {
    const origGetRect = HTMLElement.prototype.getBoundingClientRect;
    HTMLElement.prototype.getBoundingClientRect = function mockRect() {
      return {
        width: 360,
        height: 270,
        top: 0,
        left: 0,
        right: 360,
        bottom: 270,
        x: 0,
        y: 0,
        toJSON: () => {},
      };
    };
    try {
      sharingApi.getPublicBoardShareRequest.mockResolvedValue({
        passwordRequired: false,
        accessMode: 'public',
        board: {
          title: 'New Year',
          description: 'Resolutions',
          canvasSettings: {
            width: 1600,
            height: 1200,
            backgroundColor: '#F7F5F0',
            backgroundImageUrl: 'https://res.cloudinary.com/demo/image/upload/sample.jpg',
            backgroundOpacity: 0.45,
          },
          elements: [
            {
              id: 'goal-text',
              type: 'text',
              x: 400,
              y: 200,
              width: 500,
              height: 120,
              rotation: 0,
              zIndex: 1,
              opacity: 1,
              content: { text: 'Long term goal: Become fit' },
              styles: { fontSize: 32, padding: 12, color: '#1C1917' },
            },
          ],
        },
      });
      render(
        <MemoryRouter initialEntries={['/share/ccccccccccccccccccccccccccccccccccccccccccc']}>
          <Routes>
            <Route path="/share/:token" element={<PublicSharePage />} />
          </Routes>
        </MemoryRouter>
      );

      expect(await screen.findByText('Long term goal: Become fit')).toBeInTheDocument();
      const plane = document.querySelector('[data-shared-canvas-plane="true"]');
      expect(plane.style.width).toBe('1600px');
      expect(plane.style.height).toBe('1200px');
      expect(plane.style.transform).toBe('scale(0.225)');
      expect(plane.style.visibility).toBe('visible');

      const textEl = screen.getByText('Long term goal: Become fit');
      expect(textEl.style.fontSize).toBe('32px');
      expect(textEl.style.padding).toBe('12px');

      const bgLayer = plane.querySelector('[aria-hidden="true"]');
      expect(bgLayer.style.opacity).toBe('0.45');
    } finally {
      HTMLElement.prototype.getBoundingClientRect = origGetRect;
    }
  });

  it('shows the password screen and passes the password only to the verify request', async () => {
    sharingApi.getPublicBoardShareRequest.mockResolvedValue({
      passwordRequired: true,
      board: null,
      accessMode: 'unlisted',
    });
    sharingApi.verifyPublicSharePasswordRequest.mockResolvedValue({
      accessToken: 'short-lived-session',
    });
    render(
      <MemoryRouter initialEntries={['/share/bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb']}>
        <Routes>
          <Route path="/share/:token" element={<PublicSharePage />} />
        </Routes>
      </MemoryRouter>
    );
    const input = await screen.findByLabelText(/Share password/);
    fireEvent.change(input, { target: { value: 'OnlyInMemory!9' } });
    fireEvent.click(screen.getByRole('button', { name: 'View board' }));
    await waitFor(() =>
      expect(sharingApi.verifyPublicSharePasswordRequest).toHaveBeenCalledWith(
        'b'.repeat(43),
        'OnlyInMemory!9'
      )
    );
    expect(window.localStorage.length).toBe(0);
    expect(window.sessionStorage.length).toBe(0);
  });
});

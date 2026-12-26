import { describe, expect, it, vi } from 'vitest';
import { configureStore } from '@reduxjs/toolkit';
import { Provider } from 'react-redux';
import { MemoryRouter } from 'react-router-dom';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import appReducer from '@/store/slices/appSlice';
import authReducer, { clearSession } from '@/store/slices/authSlice';
import boardsReducer, {
  archiveBoard,
  createBoard,
  deleteBoard,
  duplicateBoard,
  fetchBoardStats,
  fetchBoards,
  restoreBoard,
  updateBoard,
} from '@/store/slices/boardsSlice';
import notificationReducer from '@/store/slices/notificationSlice';
import { DashboardStats } from '@/features/boards/DashboardStats';
import { BoardCard } from '@/features/boards/BoardCard';
import { BoardFormModal } from '@/features/boards/BoardFormModal';
import { ConfirmDialog } from '@/components/ui';
import { DashboardPage } from '@/pages/DashboardPage';
import apiClient from '@/services/apiClient';

function makeStore(overrides = {}) {
  return configureStore({
    reducer: {
      app: appReducer,
      auth: authReducer,
      boards: boardsReducer,
      notifications: notificationReducer,
    },
    preloadedState: {
      auth: {
        user: {
          _id: 'u1',
          name: 'Alice Creator',
          email: 'alice@yopmail.com',
          role: 'user',
          preferences: { defaultTargetYear: 2027 },
        },
        accessToken: 'tok',
        isAuthenticated: true,
        initialized: true,
        loading: false,
        error: null,
        devVerificationToken: null,
        ...overrides.auth,
      },
      boards: {
        items: [],
        recent: [],
        currentBoard: null,
        stats: null,
        pagination: {
          page: 1,
          limit: 12,
          totalItems: 0,
          totalPages: 0,
          hasNextPage: false,
          hasPreviousPage: false,
        },
        loadingList: false,
        loadingRecent: false,
        loadingStats: false,
        loadingCurrent: false,
        mutating: false,
        activeListRequestId: null,
        error: null,
        statsError: null,
        currentError: null,
        ...overrides.boards,
      },
    },
  });
}

const sampleBoard = {
  _id: '507f1f77bcf86cd799439011',
  title: '2027 Studio Vision',
  description: 'Calm creative focus',
  targetYear: 2027,
  visibility: 'private',
  status: 'active',
  themeCount: 3,
  updatedAt: new Date().toISOString(),
  lastEditedAt: new Date().toISOString(),
};

describe('boardsSlice Redux integration', () => {
  it('updates state across create, update, duplicate, archive, restore, delete, and clears on logout', () => {
    const store = makeStore();

    store.dispatch({
      type: fetchBoardStats.fulfilled.type,
      payload: { totalBoards: 1, activeBoards: 1 },
    });
    expect(store.getState().boards.stats.totalBoards).toBe(1);

    store.dispatch({ type: createBoard.fulfilled.type, payload: sampleBoard });
    expect(store.getState().boards.items).toHaveLength(1);

    const renamed = { ...sampleBoard, title: 'Renamed Board' };
    store.dispatch({ type: updateBoard.fulfilled.type, payload: renamed });
    expect(store.getState().boards.items[0].title).toBe('Renamed Board');

    const copy = {
      ...sampleBoard,
      _id: '507f1f77bcf86cd799439012',
      title: 'Copy of Renamed Board',
    };
    store.dispatch({ type: duplicateBoard.fulfilled.type, payload: copy });
    expect(store.getState().boards.items).toHaveLength(2);

    store.dispatch({
      type: archiveBoard.fulfilled.type,
      payload: { ...renamed, status: 'archived' },
    });
    expect(store.getState().boards.items.find((b) => b._id === sampleBoard._id).status).toBe(
      'archived'
    );

    store.dispatch({
      type: restoreBoard.fulfilled.type,
      payload: { ...renamed, status: 'active' },
    });
    expect(store.getState().boards.items.find((b) => b._id === sampleBoard._id).status).toBe(
      'active'
    );

    store.dispatch({ type: deleteBoard.fulfilled.type, payload: { boardId: sampleBoard._id } });
    expect(store.getState().boards.items).toHaveLength(1);

    // Clearing auth session wipes user-specific boards state
    store.dispatch(clearSession());
    expect(store.getState().boards.items).toHaveLength(0);
    expect(store.getState().boards.stats).toBe(null);
  });

  it('ignores stale fetchBoards responses from older requestIds', () => {
    const store = makeStore();
    store.dispatch({ type: fetchBoards.pending.type, meta: { requestId: 'req-1' } });
    store.dispatch({ type: fetchBoards.pending.type, meta: { requestId: 'req-2' } });

    store.dispatch({
      type: fetchBoards.fulfilled.type,
      meta: { requestId: 'req-1' },
      payload: { items: [{ ...sampleBoard, title: 'Stale' }], meta: { page: 1 } },
    });
    expect(store.getState().boards.items).toHaveLength(0);

    store.dispatch({
      type: fetchBoards.fulfilled.type,
      meta: { requestId: 'req-2' },
      payload: { items: [{ ...sampleBoard, title: 'Fresh' }], meta: { page: 1 } },
    });
    expect(store.getState().boards.items[0].title).toBe('Fresh');
  });
});

describe('Dashboard & Board UI components', () => {
  it('renders greeting, real statistics, and empty state on DashboardPage', async () => {
    vi.spyOn(apiClient, 'get').mockImplementation((url) => {
      if (url.includes('/boards/stats')) {
        return Promise.resolve({
          data: {
            data: {
              stats: {
                totalBoards: 0,
                activeBoards: 0,
                archivedBoards: 0,
                targetYearBoards: 0,
                targetYear: 2027,
                totalThemes: 0,
              },
            },
          },
        });
      }
      return Promise.resolve({ data: { data: { items: [] }, meta: { page: 1, totalPages: 0 } } });
    });

    const store = makeStore();
    render(
      <Provider store={store}>
        <MemoryRouter>
          <DashboardPage />
        </MemoryRouter>
      </Provider>
    );

    expect(screen.getByText(/welcome back, alice/i)).toBeInTheDocument();
    await waitFor(() => {
      expect(
        screen.getByRole('heading', { name: /create your first vision board/i })
      ).toBeInTheDocument();
      expect(
        screen.getByRole('button', { name: /create your first vision board/i })
      ).toBeInTheDocument();
    });
  });

  it('renders DashboardStats values and BoardCard metadata', () => {
    render(
      <MemoryRouter>
        <DashboardStats
          stats={{
            totalBoards: 5,
            activeBoards: 4,
            archivedBoards: 1,
            targetYearBoards: 3,
            targetYear: 2027,
            totalThemes: 9,
          }}
        />
        <BoardCard board={sampleBoard} />
      </MemoryRouter>
    );

    expect(screen.getByText('5')).toBeInTheDocument();
    expect(screen.getByText('9')).toBeInTheDocument();
    expect(screen.getByText('2027 Studio Vision')).toBeInTheDocument();
    expect(screen.getByText('3 themes')).toBeInTheDocument();
  });

  it('validates BoardFormModal required title and submits valid payload', async () => {
    const onSubmit = vi.fn().mockResolvedValue({});
    render(<BoardFormModal open mode="create" onClose={() => {}} onSubmit={onSubmit} />);

    fireEvent.click(screen.getByRole('button', { name: /create board/i }));
    await waitFor(() => {
      expect(screen.getByText(/board title is required/i)).toBeInTheDocument();
    });
    expect(onSubmit).not.toHaveBeenCalled();

    fireEvent.change(screen.getByLabelText(/board title/i), {
      target: { value: 'My 2027 Focus' },
    });
    fireEvent.click(screen.getByRole('button', { name: /create board/i }));
    await waitFor(() => {
      expect(onSubmit).toHaveBeenCalledWith(
        expect.objectContaining({
          title: 'My 2027 Focus',
          targetYear: 2027,
        })
      );
    });
  });

  it('triggers ConfirmDialog callback on confirm', () => {
    const onConfirm = vi.fn();
    render(
      <ConfirmDialog
        open
        title="Delete board?"
        description="Confirm deletion."
        confirmLabel="Delete board"
        onClose={() => {}}
        onConfirm={onConfirm}
      />
    );
    fireEvent.click(screen.getByRole('button', { name: /delete board/i }));
    expect(onConfirm).toHaveBeenCalledTimes(1);
  });
});

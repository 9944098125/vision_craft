import { describe, expect, it, vi } from 'vitest';
import { configureStore } from '@reduxjs/toolkit';
import { Provider } from 'react-redux';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import appReducer from '@/store/slices/appSlice';
import authReducer, { clearSession } from '@/store/slices/authSlice';
import boardsReducer from '@/store/slices/boardsSlice';
import notificationReducer from '@/store/slices/notificationSlice';
import themesReducer, {
  bulkCreateThemes,
  createTheme,
  deleteTheme,
  fetchBoardThemes,
  fetchVisionCategories,
  reorderThemes,
  saveDiscoveryProgress,
  updateTheme,
} from '@/store/slices/themesSlice';
import { CategorySelector } from '@/features/discovery/CategorySelector';
import { GoalFormModal } from '@/features/discovery/GoalFormModal';
import { SceneEditor } from '@/features/discovery/SceneEditor';
import { CaptionEditor } from '@/features/discovery/CaptionEditor';
import { DiscoveryReview } from '@/features/discovery/DiscoveryReview';
import { DiscoveryProgress } from '@/features/discovery/DiscoveryProgress';
import { VisionDiscoveryPage } from '@/pages/VisionDiscoveryPage';
import apiClient from '@/services/apiClient';

const SAMPLE_CATEGORIES = [
  {
    id: 'career',
    category: 'Career',
    name: 'Career',
    description: 'Professional growth',
    icon: 'briefcase',
    accent: '#9a5b32',
  },
  {
    id: 'health-fitness',
    category: 'Health/Fitness',
    name: 'Health & Fitness',
    description: 'Fitness and wellness',
    icon: 'heart-pulse',
    accent: '#4f6d5a',
  },
  {
    id: 'finance',
    category: 'Finance',
    name: 'Finance',
    description: 'Savings and investments',
    icon: 'wallet',
    accent: '#3e6259',
  },
  {
    id: 'custom',
    category: 'Custom',
    name: 'Custom',
    description: 'Define your own category',
    icon: 'sparkles',
    accent: '#67605a',
  },
];

const BOARD_ID = '507f1f77bcf86cd799439011';

const SAMPLE_BOARD = {
  _id: BOARD_ID,
  title: '2027 Vision Board',
  targetYear: 2027,
  visibility: 'private',
  status: 'active',
  discovery: {
    currentStep: 0,
    selectedCategories: [],
    completionStatus: 'not_started',
    lastCompletedStep: -1,
  },
};

function makeStore(overrides = {}) {
  return configureStore({
    reducer: {
      app: appReducer,
      auth: authReducer,
      boards: boardsReducer,
      notifications: notificationReducer,
      themes: themesReducer,
    },
    preloadedState: {
      auth: {
        user: { _id: 'u1', name: 'Maya Chen', email: 'maya@yopmail.com', role: 'user' },
        accessToken: 'tok',
        isAuthenticated: true,
        initialized: true,
        loading: false,
        error: null,
        devVerificationToken: null,
        ...overrides.auth,
      },
      boards: {
        items: [SAMPLE_BOARD],
        recent: [SAMPLE_BOARD],
        currentBoard: SAMPLE_BOARD,
        stats: null,
        pagination: { page: 1, limit: 12, totalItems: 1, totalPages: 1 },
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
      themes: {
        categories: SAMPLE_CATEGORIES,
        categoriesLoaded: true,
        loadingCategories: false,
        categoriesError: null,
        activeBoardId: BOARD_ID,
        items: [],
        loadingThemes: false,
        themesError: null,
        activeThemesRequestId: null,
        mutating: false,
        savingDiscovery: false,
        discoveryError: null,
        ...overrides.themes,
      },
    },
  });
}

describe('themesSlice Redux integration', () => {
  it('handles categories, CRUD, bulk create, reorder, discovery sync, and clears on logout', () => {
    const store = makeStore({ themes: { categories: [], categoriesLoaded: false } });

    store.dispatch({
      type: fetchVisionCategories.fulfilled.type,
      payload: SAMPLE_CATEGORIES,
    });
    expect(store.getState().themes.categories).toHaveLength(4);

    const t1 = { _id: 't1', board: BOARD_ID, name: 'Goal 1', category: 'Career', position: 0 };
    const t2 = { _id: 't2', board: BOARD_ID, name: 'Goal 2', category: 'Finance', position: 1 };

    store.dispatch({
      type: fetchBoardThemes.fulfilled.type,
      payload: { boardId: BOARD_ID, items: [] },
      meta: { requestId: 'r1' },
    });

    store.dispatch({ type: createTheme.fulfilled.type, payload: t1 });
    expect(store.getState().themes.items).toHaveLength(1);

    store.dispatch({
      type: bulkCreateThemes.fulfilled.type,
      payload: { boardId: BOARD_ID, items: [t1, t2] },
    });
    expect(store.getState().themes.items).toHaveLength(2);

    store.dispatch({
      type: updateTheme.fulfilled.type,
      payload: { ...t1, name: 'Updated Goal 1' },
    });
    expect(store.getState().themes.items[0].name).toBe('Updated Goal 1');

    store.dispatch({
      type: reorderThemes.fulfilled.type,
      payload: { boardId: BOARD_ID, items: [t2, { ...t1, name: 'Updated Goal 1' }] },
    });
    expect(store.getState().themes.items[0]._id).toBe('t2');

    store.dispatch({
      type: saveDiscoveryProgress.fulfilled.type,
      payload: {
        boardId: BOARD_ID,
        discovery: { currentStep: 3, completionStatus: 'in_progress', selectedCategories: [] },
      },
    });
    expect(store.getState().boards.currentBoard.discovery.currentStep).toBe(3);

    store.dispatch({
      type: deleteTheme.fulfilled.type,
      payload: { themeId: 't2' },
    });
    expect(store.getState().themes.items).toHaveLength(1);

    store.dispatch(clearSession());
    expect(store.getState().themes.items).toHaveLength(0);
    expect(store.getState().themes.categoriesLoaded).toBe(false);
  });
});

describe('Discovery components', () => {
  it('supports multi-select categories, custom category add/remove, and duplicate prevention', () => {
    const onChange = vi.fn();
    const { rerender } = render(
      <CategorySelector
        categories={SAMPLE_CATEGORIES}
        selectedCategories={[]}
        onChange={onChange}
      />
    );

    fireEvent.click(screen.getByRole('button', { name: /career/i }));
    expect(onChange).toHaveBeenCalledWith([{ key: 'career', category: 'Career', customName: '' }]);

    const withCareer = [{ key: 'career', category: 'Career', customName: '' }];
    rerender(
      <CategorySelector
        categories={SAMPLE_CATEGORIES}
        selectedCategories={withCareer}
        onChange={onChange}
      />
    );

    fireEvent.change(screen.getByLabelText(/custom category name/i), {
      target: { value: 'Music' },
    });
    fireEvent.click(screen.getByRole('button', { name: /add custom/i }));
    expect(onChange).toHaveBeenLastCalledWith([
      ...withCareer,
      { key: 'custom-music', category: 'Custom', customName: 'Music' },
    ]);

    const withCustom = [
      ...withCareer,
      { key: 'custom-music', category: 'Custom', customName: 'Music' },
    ];
    rerender(
      <CategorySelector
        categories={SAMPLE_CATEGORIES}
        selectedCategories={withCustom}
        onChange={onChange}
      />
    );

    fireEvent.change(screen.getByLabelText(/custom category name/i), {
      target: { value: 'Music' },
    });
    fireEvent.click(screen.getByRole('button', { name: /add custom/i }));
    expect(screen.getByRole('alert')).toHaveTextContent(/already selected/i);

    fireEvent.click(screen.getByRole('button', { name: /remove custom category music/i }));
    expect(onChange).toHaveBeenLastCalledWith(withCareer);
  });

  it('validates GoalFormModal required title and custom category name', async () => {
    const onSubmit = vi.fn().mockResolvedValue({});
    render(
      <GoalFormModal
        open
        mode="create"
        categories={SAMPLE_CATEGORIES}
        defaultCategory="Custom"
        onClose={vi.fn()}
        onSubmit={onSubmit}
      />
    );

    fireEvent.click(screen.getByRole('button', { name: /add goal/i }));
    expect(await screen.findByText(/goal title is required/i)).toBeInTheDocument();
    expect(screen.getByText(/custom category name/i, { selector: 'p' })).toBeInTheDocument();
    expect(onSubmit).not.toHaveBeenCalled();

    fireEvent.change(screen.getByLabelText(/goal title/i), {
      target: { value: 'Record an EP' },
    });
    fireEvent.change(screen.getByLabelText(/custom category name/i), {
      target: { value: 'Music' },
    });
    fireEvent.click(screen.getByRole('button', { name: /add goal/i }));

    await waitFor(() => {
      expect(onSubmit).toHaveBeenCalledWith(
        expect.objectContaining({
          name: 'Record an EP',
          category: 'Custom',
          customCategoryName: 'Music',
        })
      );
    });
  });

  it('preserves exact wording in SceneEditor and CaptionEditor and renders DiscoveryReview', () => {
    const drafts = [
      {
        clientId: 'd1',
        name: 'Run a 10K',
        category: 'Health/Fitness',
        priority: 'high',
        status: 'active',
        targetYear: 2027,
        goalDescription: 'Build endurance',
        motivation: 'Feel strong',
        measurableOutcome: 'Cross finish line',
        sceneDescription: 'Crossing a sunlit finish banner',
        caption: 'Strong and steady.',
        affirmation: 'I keep going.',
      },
    ];
    const onUpdate = vi.fn();

    render(
      <>
        <DiscoveryProgress currentStep={4} maxReachedStep={4} onStepClick={vi.fn()} />
        <SceneEditor drafts={drafts} categories={SAMPLE_CATEGORIES} onUpdateDraft={onUpdate} />
        <CaptionEditor drafts={drafts} categories={SAMPLE_CATEGORIES} onUpdateDraft={onUpdate} />
        <DiscoveryReview
          selectedCategories={[
            { key: 'health-fitness', category: 'Health/Fitness', customName: '' },
          ]}
          drafts={drafts}
          categories={SAMPLE_CATEGORIES}
          onEditGoal={vi.fn()}
          onRemoveGoal={vi.fn()}
          onJumpToStep={vi.fn()}
        />
      </>
    );

    expect(screen.getByText(/step 5 of 8/i)).toBeInTheDocument();
    expect(screen.getByDisplayValue('Crossing a sunlit finish banner')).toBeInTheDocument();
    expect(screen.getByText('18/240')).toBeInTheDocument();
    expect(screen.getByText(/selected chapters \(1\)/i)).toBeInTheDocument();
  });

  it('navigates steps and enforces category selection on VisionDiscoveryPage', async () => {
    vi.spyOn(apiClient, 'get').mockImplementation((url) => {
      if (url.endsWith('/themes')) {
        return Promise.resolve({ data: { success: true, data: { items: [] } } });
      }
      return Promise.resolve({ data: { success: true, data: { board: SAMPLE_BOARD } } });
    });
    vi.spyOn(apiClient, 'patch').mockResolvedValue({
      data: {
        success: true,
        data: {
          discovery: {
            currentStep: 1,
            lastCompletedStep: 0,
            selectedCategories: [],
            completionStatus: 'in_progress',
          },
        },
      },
    });

    const store = makeStore();
    render(
      <Provider store={store}>
        <MemoryRouter initialEntries={[`/boards/${BOARD_ID}/discover`]}>
          <Routes>
            <Route path="/boards/:boardId/discover" element={<VisionDiscoveryPage />} />
          </Routes>
        </MemoryRouter>
      </Provider>
    );

    expect(await screen.findByText(/shape your vision for 2027 vision board/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /start discovery/i }));
    expect(await screen.findByText(/choose the chapters you want to shape/i)).toBeInTheDocument();

    // Advancing without selecting a category shows inline error
    fireEvent.click(screen.getByRole('button', { name: /continue/i }));
    expect(await screen.findByRole('alert')).toHaveTextContent(
      /select at least one life category/i
    );

    fireEvent.click(screen.getByRole('button', { name: /career/i }));
    fireEvent.click(screen.getByRole('button', { name: /continue/i }));

    expect(await screen.findByText(/define your personal goals/i)).toBeInTheDocument();
    vi.restoreAllMocks();
  });
});

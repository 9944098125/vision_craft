import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { configureStore } from '@reduxjs/toolkit';
import { Provider } from 'react-redux';
import { buildBoardPayloadFromDraft } from '@/features/aiBoard/aiBoardConstants';
import { AIBoardGeneratorModal } from '@/features/aiBoard/AIBoardGeneratorModal';

const mockGenerateBoardDraft = vi.fn();
const mockCreateBoardRequest = vi.fn();
const mockBulkCreateThemesRequest = vi.fn();

vi.mock('@/services/aiService', () => ({
  generateBoardDraftRequest: (...args) => mockGenerateBoardDraft(...args),
}));

vi.mock('@/services/boardService', () => ({
  createBoardRequest: (...args) => mockCreateBoardRequest(...args),
}));

vi.mock('@/services/themeService', () => ({
  bulkCreateThemesRequest: (...args) => mockBulkCreateThemesRequest(...args),
}));

const MOCK_DRAFT = {
  title: 'Career Growth 2027',
  description: 'A focused plan for engineering growth.',
  category: 'Business',
  customCategoryName: 'Business',
  theme: 'Career Growth',
  visualStyle: 'Modern',
  colorPalette: {
    id: 'sage-earth',
    name: 'Sage & Earth',
    bg: '#EBF1EC',
    accent: '#4F6D5A',
    colors: ['#EBF1EC', '#4F6D5A'],
  },
  goals: [
    {
      title: 'Build portfolio project',
      description: 'Ship a full-stack app.',
      priority: 'high',
      timeframe: '90 days',
      measurableOutcome: 'Live deployment',
    },
  ],
  milestones: [
    { title: 'Complete API spec', description: 'Document endpoints.', targetDate: null },
  ],
  firstStepSection: {
    title: 'My First Step in January',
    primaryAction: 'Choose the project scope',
    supportingActions: ['List core features', 'Create repo'],
    timeframe: 'First week',
    completionCriteria: 'Scope doc committed',
  },
  affirmations: ['I make consistent progress every week.'],
  visualSuggestions: [
    {
      description: 'Calm modern workspace',
      searchTerms: ['minimal desk', 'laptop morning'],
      purpose: 'focus',
    },
  ],
  layoutSuggestion: {
    type: 'balanced-grid',
    description: 'Even grid of goals and milestones.',
  },
};

function renderModal({ aiEnabled = true, props = {} } = {}) {
  const store = configureStore({
    reducer: {
      ai: () => ({ enabled: aiEnabled }),
    },
  });
  return render(
    <Provider store={store}>
      <AIBoardGeneratorModal
        open
        defaultTargetYear={2027}
        onClose={vi.fn()}
        onBoardCreated={vi.fn()}
        {...props}
      />
    </Provider>
  );
}

describe('Prompt 19 — AI Board Generator payload builder', () => {
  it('converts draft to valid board elements with fresh IDs, zero fabricated URLs, and maps Business category cleanly', () => {
    const { boardPayload, themePayloads } = buildBoardPayloadFromDraft(MOCK_DRAFT, 2027);
    expect(boardPayload.title).toBe('Career Growth 2027');
    expect(boardPayload.canvasSettings.width).toBe(1280);
    expect(boardPayload.canvasSettings.height).toBe(800);
    expect(boardPayload.canvasSettings.backgroundColor).toBe('#EBF1EC');
    expect(boardPayload.elements.every((el) => el.type === 'text' || el.type === 'shape')).toBe(
      true
    );
    expect(boardPayload.elements.some((el) => el.content?.url)).toBe(false);
    const ids = new Set(boardPayload.elements.map((el) => el.id));
    expect(ids.size).toBe(boardPayload.elements.length);

    expect(themePayloads[0]).toMatchObject({
      name: 'Build portfolio project',
      category: 'Custom',
      customCategoryName: 'Business',
      priority: 'high',
    });
  });
});

describe('Prompt 19 — AIBoardGeneratorModal workflow', () => {
  beforeEach(() => {
    mockGenerateBoardDraft.mockReset();
    mockCreateBoardRequest.mockReset();
    mockBulkCreateThemesRequest.mockReset();
  });

  it('validates required fields, navigates steps, handles AI disabled, and cancels cleanly', async () => {
    const { unmount } = renderModal({ aiEnabled: false });
    expect(screen.getByText(/AI board generation is currently disabled/i)).toBeInTheDocument();
    unmount();

    renderModal({ aiEnabled: true });
    // Validation blocks empty Next
    fireEvent.click(screen.getByRole('button', { name: /^Next$/i }));
    expect(await screen.findByText(/Enter a board theme or title/i)).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText(/Board theme or title/i), {
      target: { value: 'Career Growth 2027' },
    });
    fireEvent.change(screen.getByLabelText(/What do you want to achieve/i), {
      target: { value: 'Build production engineering depth.' },
    });
    fireEvent.click(screen.getByRole('button', { name: /^Next$/i }));
    expect(await screen.findByText(/Target timeframe/i)).toBeInTheDocument();

    // Advance to style step
    fireEvent.click(screen.getByRole('button', { name: /^Next$/i }));
    expect(await screen.findByText(/Visual style/i)).toBeInTheDocument();

    // Start generation and cancel before completion
    mockGenerateBoardDraft.mockImplementation(
      (_payload, signal) =>
        new Promise((_, reject) => {
          signal.addEventListener('abort', () => {
            const err = new Error('Cancelled');
            err.name = 'AbortError';
            reject(err);
          });
        })
    );
    fireEvent.click(screen.getByRole('button', { name: /Generate board/i }));
    const cancelBtn = await screen.findByRole('button', { name: /Cancel generation/i });
    fireEvent.click(cancelBtn);

    expect(await screen.findByText(/Visual style/i)).toBeInTheDocument();
    expect(mockCreateBoardRequest).not.toHaveBeenCalled();
  });

  it('generates, handles error/retry, edits preview items, and creates board only after explicit confirmation', async () => {
    const onBoardCreated = vi.fn();
    mockGenerateBoardDraft
      .mockRejectedValueOnce(new Error('Temporary provider hiccup'))
      .mockResolvedValueOnce({ data: { result: MOCK_DRAFT } });
    mockCreateBoardRequest.mockResolvedValue({
      data: { board: { _id: 'new-ai-board-1', title: 'Edited Career Plan' } },
    });
    mockBulkCreateThemesRequest.mockResolvedValue({ data: { items: [] } });

    renderModal({ props: { onBoardCreated } });

    fireEvent.change(screen.getByLabelText(/Board theme or title/i), {
      target: { value: 'Career Growth 2027' },
    });
    fireEvent.change(screen.getByLabelText(/What do you want to achieve/i), {
      target: { value: 'Build production engineering depth.' },
    });
    fireEvent.click(screen.getByRole('button', { name: /^Next$/i }));
    fireEvent.click(await screen.findByRole('button', { name: /^Next$/i }));
    fireEvent.click(await screen.findByRole('button', { name: /Generate board/i }));

    // Error + retry
    expect(await screen.findByText(/Temporary provider hiccup/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /^Retry$/i }));

    // Preview step rendered with "My First Step in January"
    expect(await screen.findByText('My First Step in January')).toBeInTheDocument();
    expect(screen.getByText(/Calm modern workspace/i)).toBeInTheDocument();
    expect(mockCreateBoardRequest).not.toHaveBeenCalled();

    // Edit title, add goal, remove affirmation
    fireEvent.change(screen.getByLabelText('Board title'), {
      target: { value: 'Edited Career Plan' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Add goal/i }));
    fireEvent.click(screen.getByRole('button', { name: /Remove affirmation 1/i }));

    // Confirm creation
    fireEvent.click(screen.getByRole('button', { name: /Create Vision Board/i }));
    await waitFor(() => {
      expect(mockCreateBoardRequest).toHaveBeenCalledTimes(1);
    });
    expect(mockCreateBoardRequest.mock.calls[0][0].title).toBe('Edited Career Plan');
    expect(mockBulkCreateThemesRequest).toHaveBeenCalledTimes(1);
    expect(onBoardCreated).toHaveBeenCalledTimes(1);
  });

  it('surfaces a non-destructive warning when board creation succeeds but linked theme creation fails', async () => {
    const onBoardCreated = vi.fn();
    mockGenerateBoardDraft.mockResolvedValueOnce({ data: { result: MOCK_DRAFT } });
    mockCreateBoardRequest.mockResolvedValueOnce({
      data: { board: { _id: 'new-ai-board-2', title: 'Career Growth 2027' } },
    });
    mockBulkCreateThemesRequest.mockRejectedValueOnce(new Error('Theme save failed'));

    renderModal({ props: { onBoardCreated } });

    fireEvent.change(screen.getByLabelText(/Board theme or title/i), {
      target: { value: 'Career Growth 2027' },
    });
    fireEvent.change(screen.getByLabelText(/What do you want to achieve/i), {
      target: { value: 'Build production engineering depth.' },
    });
    fireEvent.click(screen.getByRole('button', { name: /^Next$/i }));
    fireEvent.click(await screen.findByRole('button', { name: /^Next$/i }));
    fireEvent.click(await screen.findByRole('button', { name: /Generate board/i }));
    await screen.findByText('My First Step in January');
    fireEvent.click(screen.getByRole('button', { name: /Create Vision Board/i }));

    await waitFor(() => expect(onBoardCreated).toHaveBeenCalledTimes(1));
    expect(onBoardCreated.mock.calls[0][1]?.themesWarning).toMatch(/linked goal cards/i);
  });
});

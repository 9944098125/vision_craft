import { afterEach, describe, expect, it, vi } from 'vitest';
import { configureStore } from '@reduxjs/toolkit';
import { Provider } from 'react-redux';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import appReducer from '@/store/slices/appSlice';
import aiReducer, { clearAiResult, fetchAiStatus, runAiFeature } from '@/store/slices/aiSlice';
import authReducer, { clearSession } from '@/store/slices/authSlice';
import boardsReducer from '@/store/slices/boardsSlice';
import editorReducer, {
  addElement,
  fetchEditorDocument,
  redo,
  undo,
  updateElement,
} from '@/store/slices/editorSlice';
import mediaReducer from '@/store/slices/mediaSlice';
import notificationReducer from '@/store/slices/notificationSlice';
import themesReducer from '@/store/slices/themesSlice';
import { AIAssistModal } from '@/features/ai/AIAssistModal';
import { EditorAiPanel } from '@/features/ai/EditorAiPanel';
import { AIUnavailableState } from '@/features/ai/AIUnavailableState';
import { AIUsageIndicator } from '@/features/ai/AIUsageIndicator';
import { TEXT_PRESETS } from '@/features/editor/editorConstants';
import { createTextElementFromPreset } from '@/features/editor/editorUtils';
import apiClient from '@/services/apiClient';

const ENABLED_STATUS = {
  enabled: true,
  features: {
    goalRefinement: true,
    themeSuggestions: true,
    sceneSuggestions: true,
    captionGeneration: true,
    affirmationGeneration: true,
    imagePromptGeneration: true,
    textAssist: true,
    imageGeneration: false,
  },
  limits: { dailyRequestLimit: 30, maxOutputTokens: 1200 },
};

const DISABLED_STATUS = {
  enabled: false,
  features: {
    goalRefinement: false,
    themeSuggestions: false,
    sceneSuggestions: false,
    captionGeneration: false,
    affirmationGeneration: false,
    imagePromptGeneration: false,
    imageGeneration: false,
  },
  limits: { dailyRequestLimit: 30, maxOutputTokens: 1200 },
};

function makeStore(aiOverrides = {}) {
  return configureStore({
    reducer: {
      app: appReducer,
      ai: aiReducer,
      auth: authReducer,
      boards: boardsReducer,
      editor: editorReducer,
      media: mediaReducer,
      notifications: notificationReducer,
      themes: themesReducer,
    },
    preloadedState: {
      auth: {
        user: { _id: 'u1', name: 'QA', email: 'qa@yopmail.com', role: 'user' },
        accessToken: 'tok',
        isAuthenticated: true,
        initialized: true,
        loading: false,
        error: null,
        devVerificationToken: null,
      },
      ai: {
        statusLoaded: true,
        loadingStatus: false,
        enabled: true,
        features: ENABLED_STATUS.features,
        limits: ENABLED_STATUS.limits,
        usage: { usedToday: 2, dailyLimit: 30, remainingToday: 28 },
        generating: false,
        activeFeature: null,
        activeRequestId: null,
        result: null,
        lastMeta: null,
        error: null,
        errorCode: null,
        errorStatus: null,
        resetAt: null,
        ...aiOverrides,
      },
    },
  });
}

describe('aiSlice & logout cleanup', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('loads status, tracks results, handles clearAiResult, and clears user AI state on logout', async () => {
    const store = makeStore({ statusLoaded: false, enabled: false });
    store.dispatch({ type: fetchAiStatus.fulfilled.type, payload: ENABLED_STATUS });
    expect(store.getState().ai.enabled).toBe(true);
    expect(store.getState().ai.features.imageGeneration).toBe(false);

    store.dispatch({
      type: runAiFeature.pending.type,
      meta: { arg: { feature: 'generateCaptions' }, requestId: 'req-1' },
    });
    expect(store.getState().ai.generating).toBe(true);

    // Stale response with wrong requestId is ignored
    store.dispatch({
      type: runAiFeature.fulfilled.type,
      meta: { requestId: 'req-stale' },
      payload: { result: { captions: [{ text: 'Stale' }] } },
    });
    expect(store.getState().ai.generating).toBe(true);
    expect(store.getState().ai.result).toBeNull();

    // Matching requestId resolves cleanly
    store.dispatch({
      type: runAiFeature.fulfilled.type,
      meta: { requestId: 'req-1' },
      payload: {
        result: { captions: [{ text: 'Fresh caption' }] },
        usageSummary: { usedToday: 3, dailyLimit: 30, remainingToday: 27 },
      },
    });
    expect(store.getState().ai.generating).toBe(false);
    expect(store.getState().ai.result.captions[0].text).toBe('Fresh caption');
    expect(store.getState().ai.usage.usedToday).toBe(3);

    // Logout clears user-specific AI state while keeping public status
    store.dispatch(clearSession());
    expect(store.getState().ai.result).toBeNull();
    expect(store.getState().ai.usage).toBeNull();
    expect(store.getState().ai.enabled).toBe(true);

    store.dispatch(clearAiResult());
    expect(store.getState().ai.error).toBeNull();
  });

  it('integrates accepted AI updates with editor undo/redo and dirty state', () => {
    const store = makeStore();
    store.dispatch({
      type: fetchEditorDocument.fulfilled.type,
      payload: {
        board: { _id: 'b1', title: 'Test', version: 1, revision: 1 },
        canvasSettings: { width: 1600, height: 1200, backgroundColor: '#F7F5F0' },
        designSettings: {},
        elements: [],
        themes: [],
      },
    });

    const textEl = createTextElementFromPreset(TEXT_PRESETS[0], { width: 1600, height: 1200 }, 0);
    store.dispatch(addElement(textEl));
    const originalText = textEl.content.text;

    store.dispatch(
      updateElement({
        id: textEl.id,
        patch: { content: { text: 'Consistent craft builds lasting confidence.' } },
      })
    );
    expect(store.getState().editor.elements[0].content.text).toBe(
      'Consistent craft builds lasting confidence.'
    );
    expect(store.getState().editor.isDirty).toBe(true);

    store.dispatch(undo());
    expect(store.getState().editor.elements[0].content.text).toBe(originalText);

    store.dispatch(redo());
    expect(store.getState().editor.elements[0].content.text).toBe(
      'Consistent craft builds lasting confidence.'
    );
  });
});

describe('AI UI components & AIAssistModal flows', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('renders honest disabled state when AI is unavailable', async () => {
    const store = makeStore({
      statusLoaded: true,
      enabled: false,
      features: DISABLED_STATUS.features,
    });
    vi.spyOn(apiClient, 'get').mockResolvedValue({ data: { success: true, data: {} } });

    render(
      <Provider store={store}>
        <AIAssistModal
          open
          feature="refineGoal"
          context={{ goal: 'Grow career' }}
          onClose={vi.fn()}
        />
      </Provider>
    );

    expect(await screen.findByText(/ai assistance is currently unavailable/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /continue manually/i })).toBeInTheDocument();

    render(<AIUnavailableState title="Disabled" message="Manual mode active" />);
    expect(screen.getByText('Manual mode active')).toBeInTheDocument();
  });

  it('supports goal refinement edit-before-accept and usage indicator', async () => {
    const onAccept = vi.fn();
    const store = makeStore();
    vi.spyOn(apiClient, 'get').mockResolvedValue({
      data: { success: true, data: { usedToday: 2, dailyLimit: 30, remainingToday: 28 } },
    });
    vi.spyOn(apiClient, 'post').mockResolvedValue({
      data: {
        success: true,
        data: {
          result: {
            refinedGoal: 'Senior Full-Stack Engineer',
            suggestedDescription: 'Build two major apps.',
            suggestedMeasurableOutcome: 'Secure a senior role by Dec 2027.',
            suggestedTimeframe: 'By Dec 2027',
            suggestedMotivation: 'Career growth and autonomy.',
            actionSteps: ['Study system design', 'Launch portfolio'],
          },
          usageSummary: { usedToday: 3, dailyLimit: 30, remainingToday: 27 },
        },
      },
    });

    render(
      <Provider store={store}>
        <AIAssistModal
          open
          feature="refineGoal"
          context={{ goal: 'Become successful in my career', category: 'Career' }}
          onClose={vi.fn()}
          onAccept={onAccept}
        />
      </Provider>
    );

    fireEvent.click(screen.getByRole('button', { name: /^refine goal$/i }));
    const refinedInput = await screen.findByDisplayValue('Senior Full-Stack Engineer');
    fireEvent.change(refinedInput, { target: { value: 'Principal React Engineer' } });
    fireEvent.click(screen.getByRole('button', { name: /apply suggestions/i }));

    expect(onAccept).toHaveBeenCalledWith(
      expect.objectContaining({
        name: 'Principal React Engineer',
        goalDescription: 'Build two major apps.',
      })
    );

    render(<AIUsageIndicator usage={{ usedToday: 3, dailyLimit: 30 }} />);
    expect(screen.getAllByText(/3 \/ 30 used today/i).length).toBeGreaterThanOrEqual(1);
  });

  it('supports captions edit/dismiss/accept and displays 429 daily limit feedback', async () => {
    const onAccept = vi.fn();
    const store = makeStore();
    vi.spyOn(apiClient, 'get').mockResolvedValue({
      data: { success: true, data: { usedToday: 30, dailyLimit: 30, remainingToday: 0 } },
    });
    vi.spyOn(apiClient, 'post')
      .mockResolvedValueOnce({
        data: {
          success: true,
          data: {
            result: {
              captions: [
                { text: 'First AI caption', tone: 'minimal' },
                { text: 'Second AI caption', tone: 'minimal' },
              ],
            },
          },
        },
      })
      .mockRejectedValueOnce({
        status: 429,
        code: 'AI_DAILY_LIMIT',
        message: 'Daily AI usage limit reached (30 requests).',
        errors: [{ resetAt: '2026-12-27T00:00:00.000Z' }],
      });

    render(
      <Provider store={store}>
        <AIAssistModal
          open
          feature="generateCaptions"
          context={{ goal: 'Public speaking', category: 'Career' }}
          onClose={vi.fn()}
          onAccept={onAccept}
        />
      </Provider>
    );

    fireEvent.click(screen.getByRole('button', { name: /generate captions/i }));
    expect(await screen.findByText('First AI caption')).toBeInTheDocument();

    // Dismiss first, edit and accept second
    const dismissButtons = screen.getAllByRole('button', { name: /dismiss suggestion/i });
    fireEvent.click(dismissButtons[0]);
    expect(screen.queryByText('First AI caption')).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /^edit$/i }));
    const textarea = screen.getByDisplayValue('Second AI caption');
    fireEvent.change(textarea, { target: { value: 'Edited caption text' } });
    fireEvent.click(screen.getByRole('button', { name: /use caption/i }));
    expect(onAccept).toHaveBeenCalledWith('Edited caption text');

    // Trigger 429 limit state via Regenerate
    fireEvent.click(screen.getByRole('button', { name: /regenerate/i }));
    await waitFor(() => {
      expect(screen.getByText(/^ai usage limit reached$/i)).toBeInTheDocument();
    });
  });

  it('supports image prompt generation feature', async () => {
    const store = makeStore();
    vi.spyOn(apiClient, 'get').mockResolvedValue({
      data: { success: true, data: { usedToday: 1, dailyLimit: 30, remainingToday: 29 } },
    });
    vi.spyOn(apiClient, 'post').mockResolvedValue({
      data: {
        success: true,
        data: {
          result: {
            prompt: 'A warm editorial photograph of a speaker on a sunlit stage.',
            negativePrompt: 'blurry, text watermark',
            styleNotes: 'Natural daylight',
            aspectRatio: '16:9',
          },
        },
      },
    });

    render(
      <Provider store={store}>
        <AIAssistModal
          open
          feature="generateImagePrompt"
          context={{ sceneDescription: 'Standing on a sunlit conference stage' }}
          onClose={vi.fn()}
        />
      </Provider>
    );

    fireEvent.click(screen.getByRole('button', { name: /create prompt/i }));
    expect(
      await screen.findByDisplayValue(/warm editorial photograph of a speaker/i)
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /copy prompt/i })).toBeInTheDocument();
  });

  it('renders EditorAiPanel text assist, applies suggestions via callback, and shows privacy disclosure', async () => {
    const store = makeStore(ENABLED_STATUS);
    const onReplaceSelectedText = vi.fn();
    const onInsertText = vi.fn();

    vi.spyOn(apiClient, 'get').mockImplementation((url) => {
      if (url.includes('/saved-prompts')) {
        return Promise.resolve({ data: { success: true, data: { prompts: [] } } });
      }
      return Promise.resolve({
        data: { success: true, data: { usedToday: 2, dailyLimit: 30, remainingToday: 28 } },
      });
    });
    vi.spyOn(apiClient, 'post').mockResolvedValue({
      data: {
        success: true,
        data: {
          result: {
            suggestions: [{ text: 'Move boldly toward clarity.', label: 'Concise' }],
          },
        },
      },
    });

    render(
      <Provider store={store}>
        <EditorAiPanel
          boardId="60d5ec49f1b2c8b1f8e4e1a1"
          boardTitle="2027 Vision"
          selectedElement={{
            id: 't1',
            type: 'text',
            content: { text: 'Be clear and bold' },
          }}
          themes={[{ name: 'Career' }]}
          onReplaceSelectedText={onReplaceSelectedText}
          onInsertText={onInsertText}
        />
      </Provider>
    );

    expect(screen.getByText(/nothing changes until you accept/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /generate text options/i }));
    expect(await screen.findByText('Move boldly toward clarity.')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /replace selected/i }));
    expect(onReplaceSelectedText).toHaveBeenCalledWith('Move boldly toward clarity.');

    fireEvent.click(screen.getByRole('button', { name: /^insert$/i }));
    expect(onInsertText).toHaveBeenCalledWith('Move boldly toward clarity.', 22);
  });
});

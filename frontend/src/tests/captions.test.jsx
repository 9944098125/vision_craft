import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { configureStore } from '@reduxjs/toolkit';
import { Provider } from 'react-redux';
import {
  CAPTION_LENGTHS,
  CAPTION_PLATFORMS,
  CAPTION_TONES,
  countCaptionCharacters,
  formatCaptionWithHashtags,
} from '@/features/captions/captionConstants';
import { CaptionGenerator } from '@/features/captions/CaptionGenerator';

const mockGenerateSocialCaptions = vi.fn();

vi.mock('@/services/aiService', () => ({
  generateSocialCaptionsRequest: (...args) => mockGenerateSocialCaptions(...args),
}));

const THREE_CAPTIONS = [
  {
    text: 'Working steadily toward my first half marathon this year.',
    hashtags: ['#Running2027', '#Consistency'],
    callToAction: 'What goal keeps you grounded right now?',
    tone: 'Inspirational',
    characterCount: 57,
    suitabilityNote: 'Strong opening hook for Instagram.',
  },
  {
    text: 'Quiet daily habits over loud bursts of motivation.',
    hashtags: ['#Habits'],
    callToAction: '',
    tone: 'Inspirational',
    characterCount: 50,
    suitabilityNote: 'Crisp minimalist phrasing.',
  },
  {
    text: 'Every item on this board is a direction, not a deadline.',
    hashtags: ['#VisionBoard', '#Progress'],
    callToAction: '',
    tone: 'Inspirational',
    characterCount: 56,
    suitabilityNote: 'Warm reflective tone.',
  },
];

function renderGenerator({ aiEnabled = true, props = {} } = {}) {
  const store = configureStore({
    reducer: {
      ai: () => ({ enabled: aiEnabled }),
    },
  });
  return render(
    <Provider store={store}>
      <CaptionGenerator
        open
        boardId="64b123456789abcdef012345"
        boardTitle="2027 Focus Board"
        onClose={vi.fn()}
        onNotify={vi.fn()}
        {...props}
      />
    </Provider>
  );
}

describe('Prompt 18 — Social Caption constants & counting', () => {
  it('defines all 6 platforms, 10 tones, and 3 lengths with accurate X weighted char counting', () => {
    expect(CAPTION_PLATFORMS.map((p) => p.id)).toEqual([
      'instagram',
      'linkedin',
      'facebook',
      'x',
      'pinterest',
      'general',
    ]);
    expect(CAPTION_TONES).toHaveLength(10);
    expect(CAPTION_LENGTHS.map((l) => l.id)).toEqual(['short', 'medium', 'long']);

    expect(countCaptionCharacters('Hello world', 'instagram')).toBe(11);
    // URL counts as 23 on X
    expect(countCaptionCharacters('Check https://example.com/very/long/path/here', 'x')).toBe(
      6 + 23
    );
    // Emoji counts as 2 on X
    expect(countCaptionCharacters('Hi ✨', 'x')).toBe(3 + 2);
    expect(formatCaptionWithHashtags('Steady progress.', ['#Focus'], 'Share yours.')).toBe(
      'Steady progress.\n\nShare yours.\n\n#Focus'
    );
  });
});

describe('Prompt 18 — CaptionGenerator UI, editing, copying & limits', () => {
  beforeEach(() => {
    mockGenerateSocialCaptions.mockReset();
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: { writeText: vi.fn().mockResolvedValue(undefined) },
    });
  });

  it('shows honest disabled state when AI is off without fabricating captions', () => {
    renderGenerator({ aiEnabled: false });
    expect(screen.getByText(/AI Caption Generator is unavailable/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Generate 3 captions/i })).toBeDisabled();
    expect(mockGenerateSocialCaptions).not.toHaveBeenCalled();
  });

  it('generates 3 captions, copies plain and with hashtags, edits inline, and regenerates one caption', async () => {
    const onNotify = vi.fn();
    mockGenerateSocialCaptions
      .mockResolvedValueOnce({
        data: { result: { platform: 'instagram', captions: THREE_CAPTIONS } },
      })
      .mockResolvedValueOnce({
        data: {
          result: {
            platform: 'instagram',
            captions: [
              {
                text: 'Fresh regenerated caption grounded in daily effort.',
                hashtags: ['#DailyPractice'],
                callToAction: '',
                tone: 'Personal',
                characterCount: 51,
                suitabilityNote: 'Updated variation.',
              },
            ],
          },
        },
      });

    renderGenerator({ props: { onNotify } });

    // Switch tone & toggle emojis
    fireEvent.click(screen.getByRole('button', { name: 'Personal' }));
    fireEvent.click(screen.getByLabelText(/Include emojis/i));
    fireEvent.click(screen.getByRole('button', { name: /Generate 3 captions/i }));

    expect(
      await screen.findByText(/Working steadily toward my first half marathon/i)
    ).toBeInTheDocument();
    expect(screen.getByText(/Quiet daily habits/i)).toBeInTheDocument();
    expect(screen.getByText(/Every item on this board/i)).toBeInTheDocument();

    // Copy plain caption
    const copyBtns = screen.getAllByRole('button', { name: /^Copy$/i });
    fireEvent.click(copyBtns[0]);
    await waitFor(() =>
      expect(navigator.clipboard.writeText).toHaveBeenCalledWith(THREE_CAPTIONS[0].text)
    );

    // Copy with hashtags + CTA
    const copyTagsBtns = screen.getAllByRole('button', { name: /Copy \+ tags/i });
    fireEvent.click(copyTagsBtns[0]);
    await waitFor(() =>
      expect(navigator.clipboard.writeText).toHaveBeenCalledWith(
        formatCaptionWithHashtags(
          THREE_CAPTIONS[0].text,
          THREE_CAPTIONS[0].hashtags,
          THREE_CAPTIONS[0].callToAction
        )
      )
    );

    // Inline edit caption 1
    const editBtns = screen.getAllByRole('button', { name: /^Edit$/i });
    fireEvent.click(editBtns[0]);
    const textarea = screen.getByLabelText('Edit caption text');
    fireEvent.change(textarea, { target: { value: 'Edited caption for my 2027 goals.' } });
    fireEvent.click(screen.getByRole('button', { name: /Save edit/i }));
    expect(screen.getByText('Edited caption for my 2027 goals.')).toBeInTheDocument();

    // Regenerate individual caption 2
    const regenBtns = screen.getAllByRole('button', { name: /^Regenerate$/i });
    fireEvent.click(regenBtns[1]);
    expect(
      await screen.findByText('Fresh regenerated caption grounded in daily effort.')
    ).toBeInTheDocument();
    expect(mockGenerateSocialCaptions).toHaveBeenCalledTimes(2);
    expect(mockGenerateSocialCaptions.mock.calls[1][0]).toMatchObject({
      count: 1,
      regenerate: true,
    });
  });

  it('warns without truncating when X exceeds 280 chars and offers Regenerate shorter', async () => {
    const overLimit = 'Steady steps toward every milestone on my board. '.repeat(7).trim();
    mockGenerateSocialCaptions
      .mockResolvedValueOnce({
        data: {
          result: {
            platform: 'x',
            captions: [
              {
                text: overLimit,
                hashtags: [],
                callToAction: '',
                tone: 'Minimalist',
                characterCount: overLimit.length,
                suitabilityNote: 'Over standard limit.',
              },
            ],
          },
        },
      })
      .mockResolvedValueOnce({
        data: {
          result: {
            platform: 'x',
            captions: [
              {
                text: 'Steady steps every day.',
                hashtags: [],
                callToAction: '',
                tone: 'Minimalist',
                characterCount: 23,
                suitabilityNote: 'Fits cleanly on X.',
              },
            ],
          },
        },
      });

    renderGenerator();
    fireEvent.click(screen.getByRole('button', { name: /^X\s*280 max/i }));
    fireEvent.click(screen.getByRole('button', { name: /Generate 3 captions/i }));

    expect(await screen.findByText(/Not truncated/i)).toBeInTheDocument();
    expect(screen.getByText(overLimit)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Regenerate shorter/i }));
    expect(await screen.findByText('Steady steps every day.')).toBeInTheDocument();
    expect(mockGenerateSocialCaptions.mock.calls[1][0]).toMatchObject({
      platform: 'x',
      length: 'short',
      count: 1,
      regenerate: true,
    });
  });

  it('shows clear prompt when board has insufficient content', async () => {
    mockGenerateSocialCaptions.mockRejectedValueOnce({
      code: 'INSUFFICIENT_BOARD_CONTENT',
      message: 'Add a goal, text element, description, or extra context.',
    });

    renderGenerator();
    fireEvent.click(screen.getByRole('button', { name: /Generate 3 captions/i }));

    expect(await screen.findByText(/More board context needed/i)).toBeInTheDocument();
    expect(
      screen.getByText(/Add a goal, text element, description, or extra context/i)
    ).toBeInTheDocument();
  });
});

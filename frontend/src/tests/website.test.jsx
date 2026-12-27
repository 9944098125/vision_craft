import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { BoardWebsiteBuilder } from '@/features/website/BoardWebsiteBuilder';
import { WebsitePublicPage } from '@/pages/WebsitePublicPage';

const api = vi.hoisted(() => ({
  getBoardWebsiteRequest: vi.fn(),
  createBoardWebsiteRequest: vi.fn(),
  updateBoardWebsiteRequest: vi.fn(),
  publishBoardWebsiteRequest: vi.fn(),
  unpublishBoardWebsiteRequest: vi.fn(),
  getPublicWebsiteRequest: vi.fn(),
}));

vi.mock('@/services/websiteService', () => api);

const BASE_WEBSITE = {
  id: 'site-1',
  slug: 'career-growth',
  title: 'Career Growth 2027',
  subtitle: 'Building a purposeful career.',
  layout: 'editorial',
  theme: {
    mode: 'light',
    primaryColor: '#9A5B32',
    backgroundColor: '#FAF8F5',
    fontPairing: 'studio-sans',
    heroImageElementId: 'img-1',
    heroImageAssetId: null,
  },
  sections: [
    {
      id: 's-hero',
      type: 'hero',
      enabled: true,
      order: 0,
      title: 'Career Growth 2027',
      description: 'Intro.',
    },
    { id: 's-goals', type: 'goals', enabled: true, order: 1, title: 'Goals', description: '' },
    {
      id: 's-gallery',
      type: 'gallery',
      enabled: true,
      order: 2,
      title: 'Gallery',
      description: '',
    },
  ],
  imageNotes: [
    {
      id: 'n-1',
      elementId: 'img-1',
      assetId: null,
      title: 'Morning Desk',
      description: 'Focused space for deep work.',
      relatedGoal: 'Ship 2 Apps',
      externalLink: 'https://example.com/resource',
      visible: true,
    },
  ],
  status: 'draft',
  publishedAt: null,
};

const BASE_CONTENT = {
  gallery: [
    {
      elementId: 'img-1',
      url: 'https://res.cloudinary.com/demo/image/upload/sample.jpg',
      alt: 'Morning desk photo',
      note: BASE_WEBSITE.imageNotes[0],
    },
  ],
  goals: [
    {
      title: 'Ship 2 Apps',
      description: 'Deploy production MERN projects.',
      category: 'Career',
      priority: 'high',
      status: 'in_progress',
    },
  ],
  milestones: [],
  affirmations: ['I build steadily every week.'],
  heroImageUrl: 'https://res.cloudinary.com/demo/image/upload/sample.jpg',
  heroImageAlt: 'Morning desk photo',
};

describe('Prompt 20 — BoardWebsiteBuilder', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: { writeText: vi.fn().mockResolvedValue(undefined) },
    });
  });

  it('loads draft, switches layout & preview viewport, edits image notes, saves, publishes with confirmation, copies URL, and unpublishes', async () => {
    api.getBoardWebsiteRequest.mockResolvedValue({
      data: { website: BASE_WEBSITE, content: BASE_CONTENT },
    });
    api.updateBoardWebsiteRequest.mockResolvedValue({
      data: { website: { ...BASE_WEBSITE, layout: 'masonry' }, content: BASE_CONTENT },
    });
    api.publishBoardWebsiteRequest.mockResolvedValue({
      data: {
        website: {
          ...BASE_WEBSITE,
          layout: 'masonry',
          status: 'published',
          publishedAt: new Date().toISOString(),
        },
        content: BASE_CONTENT,
      },
    });
    api.unpublishBoardWebsiteRequest.mockResolvedValue({
      data: {
        website: { ...BASE_WEBSITE, layout: 'masonry', status: 'draft', publishedAt: null },
        content: BASE_CONTENT,
      },
    });

    const onNotify = vi.fn();
    render(
      <BoardWebsiteBuilder
        open
        boardId="64b123456789abcdef012345"
        boardTitle="Career Growth 2027"
        onClose={vi.fn()}
        onNotify={onNotify}
      />
    );

    expect(await screen.findByText('Convert to Website')).toBeInTheDocument();

    // Switch layout to Masonry gallery -> preview updates live
    fireEvent.click(screen.getByRole('button', { name: /Masonry gallery/i }));
    expect(document.querySelector('[data-website-layout="masonry"]')).toBeInTheDocument();

    // Switch Desktop -> Mobile preview
    fireEvent.click(screen.getByRole('button', { name: /^Mobile$/i }));
    expect(document.querySelector('[data-preview-viewport="mobile"]')).toBeInTheDocument();

    // Unsaved-change guard on close
    fireEvent.click(screen.getByRole('button', { name: /^Close$/i }));
    expect(await screen.findByText(/Discard unsaved website changes/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /^Cancel$/i }));

    // Edit image notes & check unsafe URL validation
    fireEvent.click(screen.getByRole('tab', { name: 'Image Notes' }));
    const linkInput = screen.getByLabelText(/External link/i);
    fireEvent.change(linkInput, { target: { value: 'javascript:alert(1)' } });
    expect(await screen.findByText(/must start with https:\/\//i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Save draft/i })).toBeDisabled();

    // Restore valid URL and save draft
    fireEvent.change(linkInput, { target: { value: 'https://example.com/resource' } });
    fireEvent.click(screen.getByRole('button', { name: /Save draft/i }));
    await waitFor(() => expect(api.updateBoardWebsiteRequest).toHaveBeenCalledTimes(1));

    // Publish with confirmation dialog
    fireEvent.click(screen.getByRole('button', { name: /^Publish$/i }));
    expect(await screen.findByText(/Publish this mini-website/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Publish website/i }));
    await waitFor(() => expect(api.publishBoardWebsiteRequest).toHaveBeenCalledTimes(1));

    // Copy URL & Unpublish
    const copyBtn = await screen.findByRole('button', { name: /Copy URL/i });
    fireEvent.click(copyBtn);
    await waitFor(() =>
      expect(navigator.clipboard.writeText).toHaveBeenCalledWith(
        `${window.location.origin}/site/career-growth`
      )
    );

    fireEvent.click(screen.getByRole('button', { name: /^Unpublish$/i }));
    await waitFor(() => expect(api.unpublishBoardWebsiteRequest).toHaveBeenCalledTimes(1));
  });
});

describe('Prompt 20 — WebsitePublicPage (/site/:slug)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders published site, opens accessible image-note dialog with Escape close and safe link rel', async () => {
    api.getPublicWebsiteRequest.mockResolvedValue({
      data: {
        ...BASE_WEBSITE,
        status: 'published',
        content: BASE_CONTENT,
      },
    });

    render(
      <MemoryRouter initialEntries={['/site/career-growth']}>
        <Routes>
          <Route path="/site/:slug" element={<WebsitePublicPage />} />
        </Routes>
      </MemoryRouter>
    );

    expect(await screen.findByRole('heading', { name: 'Career Growth 2027' })).toBeInTheDocument();
    expect(screen.getByText('In progress')).toBeInTheDocument();

    // Open image-note dialog
    fireEvent.click(screen.getByRole('button', { name: /Open note for Morning Desk/i }));
    expect(await screen.findByRole('dialog')).toBeInTheDocument();
    expect(screen.getByText('Focused space for deep work.')).toBeInTheDocument();

    const extLink = screen.getByRole('link', { name: /Visit linked page/i });
    expect(extLink).toHaveAttribute('rel', 'noopener noreferrer');
    expect(extLink).toHaveAttribute('target', '_blank');

    // Escape closes dialog
    fireEvent.keyDown(window, { key: 'Escape' });
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  });

  it('renders clean not-found view for unpublished or unknown slugs', async () => {
    api.getPublicWebsiteRequest.mockRejectedValue(new Error('Website not found'));

    render(
      <MemoryRouter initialEntries={['/site/missing-site']}>
        <Routes>
          <Route path="/site/:slug" element={<WebsitePublicPage />} />
        </Routes>
      </MemoryRouter>
    );

    expect(await screen.findByRole('heading', { name: /Website not found/i })).toBeInTheDocument();
  });
});

import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Globe } from 'lucide-react';
import { Spinner } from '@/components/ui';
import { WebsiteSiteRenderer } from '@/features/website/WebsiteSiteRenderer';
import { getPublicWebsiteRequest } from '@/services/websiteService';

export function WebsitePublicPage() {
  const { slug = '' } = useParams();
  const [siteData, setSiteData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    let active = true;
    let descMeta = null;
    let createdMeta = false;
    let prevDesc = null;

    async function loadSite() {
      setLoading(true);
      setNotFound(false);
      try {
        const res = await getPublicWebsiteRequest(slug, controller.signal);
        if (!active) return;
        const data = res?.data;
        setSiteData(data);
        if (data?.title) {
          document.title = `${data.title} · VisionCraft`;
        }
        if (data?.subtitle) {
          descMeta = document.querySelector('meta[name="description"]');
          if (!descMeta) {
            descMeta = document.createElement('meta');
            descMeta.name = 'description';
            document.head.appendChild(descMeta);
            createdMeta = true;
          } else {
            prevDesc = descMeta.getAttribute('content');
          }
          descMeta.setAttribute('content', data.subtitle.slice(0, 160));
        }
      } catch (err) {
        if (!active || err?.name === 'AbortError' || err?.name === 'CanceledError') return;
        setNotFound(true);
        document.title = 'Website unavailable · VisionCraft';
      } finally {
        if (active) setLoading(false);
      }
    }

    loadSite();
    return () => {
      active = false;
      controller.abort();
      if (descMeta) {
        if (createdMeta) descMeta.remove();
        else if (prevDesc !== null) descMeta.setAttribute('content', prevDesc);
      }
      document.title = 'VisionCraft — Creative Vision Board Platform';
    };
  }, [slug]);

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[var(--color-canvas)]">
        <Spinner size="lg" tone="accent" label="Loading website" />
      </div>
    );
  }

  if (notFound || !siteData) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-[var(--color-canvas)] px-4 text-center text-[var(--color-ink)]">
        <Globe className="h-10 w-10 text-[var(--color-subtle)]" aria-hidden="true" />
        <h1 className="mt-4 text-2xl font-extrabold">Website not found</h1>
        <p role="alert" className="mt-2 max-w-md text-sm text-[var(--color-muted)]">
          This mini-website may have been unpublished, renamed, or does not exist.
        </p>
        <Link className="mt-5 text-sm font-semibold text-[var(--color-accent)] underline" to="/">
          Go to VisionCraft
        </Link>
      </div>
    );
  }

  return <WebsiteSiteRenderer website={siteData} content={siteData.content} />;
}

export default WebsitePublicPage;

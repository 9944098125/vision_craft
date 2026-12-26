import { Link } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { Button } from '@/components/ui';

export function NotFoundPage() {
  return (
    <section className="mx-auto flex max-w-xl flex-col items-center px-6 py-24 text-center">
      <p className="text-xs font-semibold tracking-[0.16em] text-[var(--color-accent)] uppercase">
        404
      </p>
      <h1 className="vc-font-display mt-3 text-5xl text-[var(--color-ink)]">Page not found</h1>
      <p className="mt-3 text-sm leading-relaxed text-[var(--color-muted)]">
        The page you requested does not exist yet in this VisionCraft preview.
      </p>
      <div className="mt-6 flex flex-wrap items-center justify-center gap-2.5">
        <Link to="/">
          <Button variant="primary" leftIcon={<ArrowLeft className="h-4 w-4" />}>
            Back to home
          </Button>
        </Link>
        <Link to="/dashboard">
          <Button variant="secondary">Preview dashboard</Button>
        </Link>
      </div>
    </section>
  );
}

export default NotFoundPage;

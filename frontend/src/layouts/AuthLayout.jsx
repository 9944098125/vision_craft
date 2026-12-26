import { Link, Outlet } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ArrowLeft } from 'lucide-react';
import { Logo } from '@/components/common/Logo';
import { BoardArt } from '@/components/ui/BoardArt';
import { PAGE_TRANSITION } from '@/constants/motion';

export function AuthLayout() {
  return (
    <div className="grid min-h-screen bg-[var(--color-canvas)] lg:grid-cols-12">
      {/* Left editorial inspiration panel */}
      <aside className="relative hidden flex-col justify-between overflow-hidden border-r border-[var(--color-border)] bg-[var(--color-canvas-subtle)] p-10 lg:col-span-6 lg:flex xl:p-14">
        <div className="flex items-center justify-between">
          <Logo to="/" />
          <Link
            to="/"
            className="vc-focus-ring inline-flex items-center gap-1.5 rounded-[var(--radius-md)] px-2.5 py-1.5 text-xs font-medium text-[var(--color-muted)] transition hover:bg-[var(--color-primary-soft)] hover:text-[var(--color-ink)]"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            Back to home
          </Link>
        </div>

        {/* Sample board collage */}
        <div className="relative my-10 mx-auto w-full max-w-md">
          <div className="grid grid-cols-12 gap-3 rounded-[var(--radius-2xl)] border border-[var(--color-border)] bg-[var(--color-surface)] p-4 shadow-[var(--shadow-lg)]">
            <BoardArt
              scene="studio"
              className="col-span-7 aspect-[4/5] rounded-[var(--radius-lg)]"
            />
            <div className="col-span-5 flex flex-col gap-3">
              <BoardArt scene="arch" className="flex-1 rounded-[var(--radius-lg)]" />
              <div className="rounded-[var(--radius-lg)] bg-[var(--color-tint-clay)] p-3.5">
                <p className="vc-font-display text-lg leading-snug text-[var(--color-ink)]">
                  “Make space for what matters most.”
                </p>
              </div>
            </div>
            <BoardArt
              scene="coast"
              className="col-span-5 aspect-[4/3] rounded-[var(--radius-lg)]"
            />
            <BoardArt
              scene="botanical"
              className="col-span-7 aspect-[16/10] rounded-[var(--radius-lg)]"
            />
          </div>
          <p className="mt-3 text-center text-[11px] text-[var(--color-subtle)]">
            Sample editorial board composition
          </p>
        </div>

        <div>
          <p className="vc-font-display text-3xl leading-tight text-[var(--color-ink)]">
            A quiet studio for visualizing the year ahead.
          </p>
          <p className="mt-2 max-w-sm text-sm text-[var(--color-muted)]">
            Collect inspiring moments, shape goals into scenes, and refine every board at your own
            pace.
          </p>
        </div>
      </aside>

      {/* Right form area */}
      <main className="flex flex-col px-5 py-8 sm:px-8 lg:col-span-6 lg:justify-center lg:px-14 xl:px-20">
        <div className="mb-8 flex items-center justify-between lg:hidden">
          <Logo to="/" />
          <Link
            to="/"
            className="vc-focus-ring inline-flex items-center gap-1.5 rounded-[var(--radius-md)] px-2.5 py-1.5 text-xs font-medium text-[var(--color-muted)] transition hover:bg-[var(--color-primary-soft)]"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            Home
          </Link>
        </div>

        <motion.div {...PAGE_TRANSITION} className="mx-auto w-full max-w-md lg:my-auto">
          <Outlet />
        </motion.div>
      </main>
    </div>
  );
}

export default AuthLayout;

import { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Menu } from 'lucide-react';
import { Logo } from '@/components/common/Logo';
import { Button, Drawer, IconButton } from '@/components/ui';

const NAV_LINKS = [
  { label: 'Features', href: '/#features' },
  { label: 'How it works', href: '/#how-it-works' },
  { label: 'Templates', href: '/#templates' },
];

export function Header() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const location = useLocation();
  const isHome = location.pathname === '/';

  const handleAnchorClick = (event, href) => {
    const hash = href.split('#')[1];
    if (isHome && hash) {
      const target = document.getElementById(hash);
      if (target) {
        event.preventDefault();
        target.scrollIntoView({ behavior: 'smooth', block: 'start' });
        setMobileOpen(false);
      }
    } else {
      setMobileOpen(false);
    }
  };

  return (
    <header className="sticky top-0 z-30 border-b border-[var(--color-border)]/80 bg-[var(--color-canvas)]/88 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-5 sm:px-6 lg:px-8">
        <Logo to="/" />

        <nav aria-label="Primary" className="hidden items-center gap-1 md:flex">
          {NAV_LINKS.map((link) => (
            <a
              key={link.href}
              href={link.href}
              onClick={(event) => handleAnchorClick(event, link.href)}
              className="vc-focus-ring rounded-[var(--radius-md)] px-3.5 py-2 text-sm font-medium text-[var(--color-muted)] transition hover:bg-[var(--color-primary-soft)] hover:text-[var(--color-ink)]"
            >
              {link.label}
            </a>
          ))}
        </nav>

        <div className="hidden items-center gap-2.5 md:flex">
          <Link to="/login">
            <Button variant="ghost" size="sm">
              Sign in
            </Button>
          </Link>
          <Link to="/register">
            <Button variant="primary" size="sm">
              Get started
            </Button>
          </Link>
        </div>

        <IconButton
          label="Open navigation menu"
          variant="secondary"
          className="h-10 w-10 md:hidden"
          onClick={() => setMobileOpen(true)}
        >
          <Menu className="h-5 w-5" aria-hidden="true" />
        </IconButton>
      </div>

      <Drawer open={mobileOpen} onClose={() => setMobileOpen(false)} side="right" title="Menu">
        <div className="flex flex-col gap-6 p-5">
          <nav aria-label="Mobile" className="flex flex-col gap-1">
            {NAV_LINKS.map((link) => (
              <a
                key={link.href}
                href={link.href}
                onClick={(event) => handleAnchorClick(event, link.href)}
                className="vc-focus-ring rounded-[var(--radius-md)] px-3.5 py-3 text-base font-medium text-[var(--color-ink-secondary)] transition hover:bg-[var(--color-canvas-subtle)] hover:text-[var(--color-ink)]"
              >
                {link.label}
              </a>
            ))}
            <Link
              to="/dashboard"
              onClick={() => setMobileOpen(false)}
              className="vc-focus-ring rounded-[var(--radius-md)] px-3.5 py-3 text-base font-medium text-[var(--color-ink-secondary)] transition hover:bg-[var(--color-canvas-subtle)] hover:text-[var(--color-ink)]"
            >
              Preview workspace
            </Link>
          </nav>

          <div className="flex flex-col gap-2.5 border-t border-[var(--color-border)] pt-5">
            <Link to="/register" onClick={() => setMobileOpen(false)}>
              <Button variant="primary" size="lg" fullWidth>
                Get started
              </Button>
            </Link>
            <Link to="/login" onClick={() => setMobileOpen(false)}>
              <Button variant="secondary" size="lg" fullWidth>
                Sign in
              </Button>
            </Link>
          </div>
        </div>
      </Drawer>
    </header>
  );
}

export default Header;

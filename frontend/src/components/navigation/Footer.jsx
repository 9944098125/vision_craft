import { Link } from 'react-router-dom';
import { Logo } from '@/components/common/Logo';
import { APP_NAME, APP_TAGLINE } from '@/constants/app';

const FOOTER_GROUPS = [
  {
    heading: 'Product',
    links: [
      { label: 'Features', href: '/#features' },
      { label: 'How it works', href: '/#how-it-works' },
      { label: 'Templates', href: '/#templates' },
      { label: 'Editor preview', to: '/editor/year-of-clarity' },
    ],
  },
  {
    heading: 'Workspace',
    links: [
      { label: 'Dashboard preview', to: '/dashboard' },
      { label: 'My Boards', to: '/boards' },
      { label: 'Discover', to: '/discover' },
      { label: 'Media Library', to: '/media' },
    ],
  },
  {
    heading: 'Account',
    links: [
      { label: 'Sign in', to: '/login' },
      { label: 'Create account', to: '/register' },
      { label: 'System status', to: '/settings' },
    ],
  },
];

export function Footer() {
  return (
    <footer className="border-t border-[var(--color-border)] bg-[var(--color-surface)]">
      <div className="mx-auto max-w-6xl px-5 py-12 sm:px-6 sm:py-16 lg:px-8">
        <div className="grid gap-10 md:grid-cols-12">
          <div className="md:col-span-5">
            <Logo to="/" />
            <p className="mt-3 max-w-xs text-sm leading-relaxed text-[var(--color-muted)]">
              {APP_TAGLINE} A calm creative studio for shaping goals into visual clarity.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-8 sm:grid-cols-3 md:col-span-7">
            {FOOTER_GROUPS.map((group) => (
              <div key={group.heading}>
                <h3 className="text-xs font-semibold tracking-wider text-[var(--color-ink)] uppercase">
                  {group.heading}
                </h3>
                <ul className="mt-3.5 space-y-2.5">
                  {group.links.map((item) => (
                    <li key={item.label}>
                      {item.to ? (
                        <Link
                          to={item.to}
                          className="vc-focus-ring rounded text-sm text-[var(--color-muted)] transition hover:text-[var(--color-ink)]"
                        >
                          {item.label}
                        </Link>
                      ) : (
                        <a
                          href={item.href}
                          className="vc-focus-ring rounded text-sm text-[var(--color-muted)] transition hover:text-[var(--color-ink)]"
                        >
                          {item.label}
                        </a>
                      )}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>

        <div className="mt-12 flex flex-col items-start justify-between gap-3 border-t border-[var(--color-border)] pt-6 text-xs text-[var(--color-subtle)] sm:flex-row sm:items-center">
          <p>
            &copy; {new Date().getFullYear()} {APP_NAME}. Creative Vision Board Platform.
          </p>
          <p>Design System &amp; UI Preview &middot; Prompt 02</p>
        </div>
      </div>
    </footer>
  );
}

export default Footer;

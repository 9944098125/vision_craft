import { useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import {
  Bell,
  Compass,
  FolderKanban,
  Home,
  Image,
  LayoutTemplate,
  LogOut,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  Search,
  Settings,
  ShieldCheck,
  User,
} from 'lucide-react';
import { Logo } from '@/components/common/Logo';
import { Avatar, Badge, Breadcrumb, Button, Drawer, Dropdown, IconButton } from '@/components/ui';
import { useNotification } from '@/hooks/useNotification';
import { logoutAllDevices, logoutUser } from '@/store/slices/authSlice';
import { cn } from '@/utils/cn';

const SIDEBAR_ITEMS = [
  { label: 'Overview', to: '/dashboard', icon: Home, tourId: 'sidebar-overview' },
  { label: 'My Vision Boards', to: '/boards', icon: FolderKanban, tourId: 'sidebar-boards' },
  { label: 'Discover', to: '/discover', icon: Compass, tourId: 'sidebar-discover' },
  { label: 'Templates', to: '/templates', icon: LayoutTemplate, tourId: 'sidebar-templates' },
  { label: 'Media Library', to: '/media', icon: Image, tourId: 'sidebar-media' },
  { label: 'Settings', to: '/settings', icon: Settings, tourId: 'sidebar-settings' },
];

const ROUTE_TITLES = {
  '/dashboard': 'Overview',
  '/boards': 'My Vision Boards',
  '/discover': 'Discover',
  '/templates': 'Templates',
  '/media': 'Media Library',
  '/settings': 'Settings',
};

function SidebarNav({ collapsed = false, onNavigate }) {
  return (
    <nav aria-label="Workspace" className="flex flex-1 flex-col gap-1 px-3 py-4">
      {SIDEBAR_ITEMS.map((item) => {
        const Icon = item.icon;
        return (
          <NavLink
            key={item.to}
            to={item.to}
            onClick={onNavigate}
            title={collapsed ? item.label : undefined}
            data-onboarding-target={item.tourId}
            className={({ isActive }) =>
              cn(
                'vc-focus-ring flex min-h-[42px] items-center gap-3 rounded-[var(--radius-md)] px-3 text-sm font-medium transition-colors duration-150',
                collapsed && 'justify-center px-0',
                isActive
                  ? 'bg-[var(--color-primary-soft)] text-[var(--color-ink)]'
                  : 'text-[var(--color-muted)] hover:bg-[var(--color-canvas-subtle)] hover:text-[var(--color-ink)]'
              )
            }
          >
            <Icon className="h-[18px] w-[18px] shrink-0" aria-hidden="true" />
            {!collapsed && <span className="truncate">{item.label}</span>}
          </NavLink>
        );
      })}
    </nav>
  );
}

export function AppLayout() {
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();
  const dispatch = useDispatch();
  const notification = useNotification();
  const user = useSelector((state) => state.auth.user);
  const displayName = user?.name || 'VisionCraft Member';
  const displayEmail = user?.email || '';

  const resolveRouteLabel = (pathname) => {
    if (ROUTE_TITLES[pathname]) return ROUTE_TITLES[pathname];
    if (/^\/boards\/[^/]+\/discover$/.test(pathname)) return 'Vision Discovery';
    if (/^\/boards\/[^/]+$/.test(pathname)) return 'Board Goals';
    return 'Workspace';
  };
  const currentLabel = resolveRouteLabel(location.pathname);
  const breadcrumbs =
    location.pathname === '/dashboard'
      ? [{ label: 'Workspace' }, { label: 'Overview' }]
      : [{ label: 'Workspace', to: '/dashboard' }, { label: currentLabel }];

  const handleSignOut = async () => {
    await dispatch(logoutUser());
    notification.info('You have been signed out.', 'Signed out');
    navigate('/login', { replace: true });
  };

  const handleSignOutAll = async () => {
    await dispatch(logoutAllDevices());
    notification.info('All active sessions have been revoked.', 'Signed out everywhere');
    navigate('/login', { replace: true });
  };

  const profileMenuItems = [
    {
      id: 'settings',
      label: 'Account & settings',
      icon: <User className="h-4 w-4" />,
      onClick: () => navigate('/settings'),
    },
    {
      id: 'landing',
      label: 'View public site',
      icon: <Home className="h-4 w-4" />,
      onClick: () => navigate('/'),
    },
    { divider: true },
    {
      id: 'logout-all',
      label: 'Sign out all devices',
      icon: <ShieldCheck className="h-4 w-4" />,
      onClick: handleSignOutAll,
    },
    {
      id: 'sign-out',
      label: 'Sign out',
      danger: true,
      icon: <LogOut className="h-4 w-4" />,
      onClick: handleSignOut,
    },
  ];

  return (
    <div className="flex min-h-screen bg-[var(--color-canvas)] text-[var(--color-ink)]">
      {/* Desktop Sidebar */}
      <aside
        className={cn(
          'sticky top-0 hidden h-screen shrink-0 flex-col border-r border-[var(--color-border)] bg-[var(--color-surface)] transition-[width] duration-200 lg:flex',
          sidebarCollapsed ? 'w-[72px]' : 'w-[var(--vc-sidebar-width)]'
        )}
      >
        <div
          className={cn(
            'flex h-16 items-center border-b border-[var(--color-border)] px-4',
            sidebarCollapsed ? 'justify-center px-2' : 'justify-between'
          )}
        >
          <Logo to="/dashboard" size="sm" showWordmark={!sidebarCollapsed} />
          {!sidebarCollapsed && (
            <IconButton
              label="Collapse sidebar"
              size="sm"
              onClick={() => setSidebarCollapsed(true)}
            >
              <PanelLeftClose className="h-4 w-4" aria-hidden="true" />
            </IconButton>
          )}
        </div>

        {sidebarCollapsed && (
          <div className="flex justify-center pt-3">
            <IconButton label="Expand sidebar" size="sm" onClick={() => setSidebarCollapsed(false)}>
              <PanelLeftOpen className="h-4 w-4" aria-hidden="true" />
            </IconButton>
          </div>
        )}

        <div className={cn('px-3 pt-4', sidebarCollapsed && 'flex justify-center px-2')}>
          {sidebarCollapsed ? (
            <IconButton
              label="Create new board"
              variant="primary"
              onClick={() => navigate('/boards?create=1')}
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
            </IconButton>
          ) : (
            <Link to="/boards?create=1" className="block">
              <Button variant="primary" size="md" fullWidth leftIcon={<Plus className="h-4 w-4" />}>
                New board
              </Button>
            </Link>
          )}
        </div>

        <SidebarNav collapsed={sidebarCollapsed} />

        <div className="border-t border-[var(--color-border)] p-3">
          {!sidebarCollapsed ? (
            <div className="rounded-[var(--radius-lg)] bg-[var(--color-canvas)] p-3">
              <Badge variant={user?.emailVerified ? 'success' : 'accent'} size="sm">
                {user?.emailVerified ? 'Verified account' : 'Signed in'}
              </Badge>
              <p className="mt-2 truncate text-xs font-semibold text-[var(--color-ink)]">
                {displayName}
              </p>
              <p className="truncate text-[11px] text-[var(--color-muted)]">{displayEmail}</p>
            </div>
          ) : (
            <div className="flex justify-center">
              <Avatar name={displayName} size="sm" />
            </div>
          )}
        </div>
      </aside>

      {/* Mobile Drawer Sidebar */}
      <Drawer
        open={mobileMenuOpen}
        onClose={() => setMobileMenuOpen(false)}
        side="left"
        title="VisionCraft"
      >
        <div className="flex h-full flex-col">
          <div className="px-4 pt-4">
            <Link to="/boards?create=1" onClick={() => setMobileMenuOpen(false)}>
              <Button variant="primary" size="lg" fullWidth leftIcon={<Plus className="h-4 w-4" />}>
                New board
              </Button>
            </Link>
          </div>
          <SidebarNav onNavigate={() => setMobileMenuOpen(false)} />
          <div className="border-t border-[var(--color-border)] p-4">
            <div className="flex items-center gap-3">
              <Avatar name={displayName} size="md" />
              <div className="min-w-0">
                <p className="truncate text-sm font-medium text-[var(--color-ink)]">
                  {displayName}
                </p>
                <p className="truncate text-xs text-[var(--color-muted)]">{displayEmail}</p>
              </div>
            </div>
          </div>
        </div>
      </Drawer>

      {/* Main Column */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between gap-4 border-b border-[var(--color-border)] bg-[var(--color-surface)]/90 px-4 backdrop-blur-md sm:px-6 lg:px-8">
          <div className="flex min-w-0 items-center gap-3">
            <IconButton
              label="Open workspace menu"
              variant="secondary"
              className="h-10 w-10 lg:hidden"
              onClick={() => setMobileMenuOpen(true)}
            >
              <Menu className="h-5 w-5" aria-hidden="true" />
            </IconButton>
            <Breadcrumb items={breadcrumbs} className="truncate" />
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <Link to="/boards" className="hidden sm:inline-flex">
              <Button variant="ghost" size="sm" leftIcon={<Search className="h-4 w-4" />}>
                Search
              </Button>
            </Link>

            <Dropdown
              widthClass="w-72"
              trigger={
                <IconButton label="Notifications">
                  <span className="relative inline-flex">
                    <Bell className="h-[18px] w-[18px]" aria-hidden="true" />
                    <span className="absolute -top-0.5 -right-0.5 h-2 w-2 rounded-full bg-[var(--color-accent)] ring-2 ring-[var(--color-surface)]" />
                  </span>
                </IconButton>
              }
            >
              <div className="p-2.5">
                <p className="text-xs font-semibold text-[var(--color-ink)]">Notifications</p>
                <div className="mt-2.5 rounded-[var(--radius-md)] bg-[var(--color-canvas)] p-3">
                  <p className="text-xs font-medium text-[var(--color-ink)]">
                    Design system preview ready
                  </p>
                  <p className="mt-1 text-xs leading-relaxed text-[var(--color-muted)]">
                    Explore the sample boards, templates, and editor layout shell.
                  </p>
                </div>
                <Button
                  variant="ghost"
                  size="sm"
                  fullWidth
                  className="mt-2"
                  onClick={() =>
                    notification.info(
                      'Real-time notifications will connect when backend features ship.',
                      'Preview Notice'
                    )
                  }
                >
                  Test toast notification
                </Button>
              </div>
            </Dropdown>

            <Dropdown
              items={profileMenuItems}
              trigger={
                <button
                  type="button"
                  aria-label="Open profile menu"
                  className="vc-focus-ring flex cursor-pointer items-center gap-2.5 rounded-full border border-[var(--color-border)] bg-[var(--color-surface)] p-1 transition hover:border-[var(--color-border-strong)] hover:bg-[var(--color-canvas-subtle)] sm:pr-3"
                >
                  <Avatar name={displayName} size="sm" />
                  <span className="hidden text-xs font-medium text-[var(--color-ink)] sm:inline">
                    {displayName}
                  </span>
                </button>
              }
            />
          </div>
        </header>

        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
          <Outlet />
        </main>
      </div>
    </div>
  );
}

export default AppLayout;

import { Suspense, lazy } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { MainLayout } from '@/layouts/MainLayout';
import { AuthLayout } from '@/layouts/AuthLayout';
import { AppLayout } from '@/layouts/AppLayout';
import { HomePage } from '@/pages/HomePage';
import { NotFoundPage } from '@/pages/NotFoundPage';
import { GuestOnlyRoute, ProtectedRoute } from '@/routes/RouteGuards';
import { Spinner } from '@/components/ui';

// Route-level code splitting for heavier workspace and studio routes
const LoginPage = lazy(() => import('@/pages/LoginPage'));
const RegisterPage = lazy(() => import('@/pages/RegisterPage'));
const ForgotPasswordPage = lazy(() => import('@/pages/ForgotPasswordPage'));
const ResetPasswordPage = lazy(() => import('@/pages/ResetPasswordPage'));
const VerifyEmailPage = lazy(() => import('@/pages/VerifyEmailPage'));
const DashboardPage = lazy(() => import('@/pages/DashboardPage'));
const BoardsPage = lazy(() => import('@/pages/BoardsPage'));
const BoardDetailPage = lazy(() => import('@/pages/BoardDetailPage'));
const VisionDiscoveryPage = lazy(() => import('@/pages/VisionDiscoveryPage'));
const VisionEditorPage = lazy(() => import('@/pages/VisionEditorPage'));
const TemplatesPage = lazy(() => import('@/pages/TemplatesPage'));
const DiscoverPage = lazy(() => import('@/pages/DiscoverPage'));
const MediaLibraryPage = lazy(() => import('@/pages/MediaLibraryPage'));
const SettingsPage = lazy(() => import('@/pages/SettingsPage'));
const EditorShellPage = lazy(() => import('@/pages/EditorShellPage'));
const PublicSharePage = lazy(() => import('@/pages/PublicSharePage'));
const WebsitePublicPage = lazy(() => import('@/pages/WebsitePublicPage'));

function RouteLoader() {
  return (
    <div className="flex min-h-[50vh] items-center justify-center p-8">
      <Spinner size="lg" tone="accent" label="Loading page" />
    </div>
  );
}

/**
 * Centralized application route table separating public, guest-only, protected workspace,
 * and studio editor views.
 */
export function AppRoutes() {
  return (
    <BrowserRouter>
      <Suspense fallback={<RouteLoader />}>
        <Routes>
          <Route path="/share/:token" element={<PublicSharePage />} />
          <Route path="/site/:slug" element={<WebsitePublicPage />} />
          {/* Public marketing layout */}
          <Route element={<MainLayout />}>
            <Route index element={<HomePage />} />
            <Route path="*" element={<NotFoundPage />} />
          </Route>

          {/* Guest-only auth pages */}
          <Route element={<GuestOnlyRoute />}>
            <Route element={<AuthLayout />}>
              <Route path="/login" element={<LoginPage />} />
              <Route path="/register" element={<RegisterPage />} />
              <Route path="/forgot-password" element={<ForgotPasswordPage />} />
              <Route path="/reset-password" element={<ResetPasswordPage />} />
            </Route>
          </Route>

          {/* Accessible whether logged in or out */}
          <Route element={<AuthLayout />}>
            <Route path="/verify-email" element={<VerifyEmailPage />} />
          </Route>

          {/* Protected workspace routes */}
          <Route element={<ProtectedRoute />}>
            <Route element={<AppLayout />}>
              <Route path="/dashboard" element={<DashboardPage />} />
              <Route path="/board" element={<Navigate to="/boards" replace />} />
              <Route path="/boards" element={<BoardsPage />} />
              <Route path="/boards/:boardId" element={<BoardDetailPage />} />
              <Route path="/boards/:boardId/discover" element={<VisionDiscoveryPage />} />
              <Route path="/discover" element={<DiscoverPage />} />
              <Route path="/templates" element={<TemplatesPage />} />
              <Route path="/templates/mine" element={<TemplatesPage />} />
              <Route path="/media" element={<MediaLibraryPage />} />
              <Route path="/settings" element={<SettingsPage />} />
            </Route>

            {/* Full-viewport Interactive Vision Board Editor (Prompt 08) */}
            <Route path="/boards/:boardId/editor" element={<VisionEditorPage />} />

            {/* Redirect legacy /editor/new to real board creation modal */}
            <Route path="/editor/new" element={<Navigate to="/boards?create=1" replace />} />

            {/* Dedicated full-viewport editor layout shell (sample previews + legacy links) */}
            <Route path="/editor/:boardId" element={<EditorShellPage />} />
          </Route>
        </Routes>
      </Suspense>
    </BrowserRouter>
  );
}

export default AppRoutes;

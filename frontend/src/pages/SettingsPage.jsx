import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import { motion } from 'framer-motion';
import {
  Cloud,
  Database,
  Eye,
  EyeOff,
  Lock,
  RefreshCw,
  Server,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import {
  Badge,
  Button,
  Card,
  CardBody,
  CardHeader,
  ErrorState,
  IconButton,
  Input,
  Skeleton,
  StatusBadge,
} from '@/components/ui';
import { API_BASE_URL } from '@/constants/api';
import { PAGE_TRANSITION } from '@/constants/motion';
import { changePasswordRequest, resendVerificationRequest } from '@/services/authService';
import { fetchApiHealth } from '@/services/healthService';
import { setApiConnected, setApiError, setApiLoading } from '@/store/slices/appSlice';
import { clearSession, logoutAllDevices } from '@/store/slices/authSlice';
import { useNotification } from '@/hooks/useNotification';
import { formatUptime } from '@/utils/formatters';
import { SettingsPreferencesPanel } from '@/features/settings/SettingsPreferencesPanel';

function getDatabaseBadge(database) {
  if (!database) return { variant: 'neutral', label: 'Unknown' };
  if (!database.configured) return { variant: 'warning', label: 'Not configured' };
  if (database.status === 'connected') return { variant: 'success', label: 'Connected' };
  return { variant: 'error', label: database.status };
}

export function SettingsPage() {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const { apiStatus, apiHealth, apiError } = useSelector((state) => state.app);
  const { user, devVerificationToken } = useSelector((state) => state.auth);
  const notification = useNotification();

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showCurrentPassword, setShowCurrentPassword] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [pwError, setPwError] = useState('');
  const [pwFieldErrors, setPwFieldErrors] = useState({});
  const [pwSaving, setPwSaving] = useState(false);
  const [resending, setResending] = useState(false);
  const [latestDevToken, setLatestDevToken] = useState(devVerificationToken || '');

  const checkBackend = useCallback(
    async ({ signal, showToast = false } = {}) => {
      dispatch(setApiLoading());
      try {
        const payload = await fetchApiHealth(signal);
        dispatch(setApiConnected(payload.data));
        if (showToast) {
          notification.success('Connected to the VisionCraft API health endpoint.', 'API Online');
        }
      } catch (err) {
        if (err?.raw?.code === 'ERR_CANCELED') return;
        const message = err?.message || 'Unable to reach backend API.';
        dispatch(setApiError(message));
        if (showToast) {
          notification.error(message, 'Connection Failed');
        }
      }
    },
    [dispatch, notification]
  );

  useEffect(() => {
    const controller = new AbortController();
    checkBackend({ signal: controller.signal });
    return () => controller.abort();
  }, [checkBackend]);

  const handleChangePassword = async (event) => {
    event.preventDefault();
    setPwError('');
    setPwFieldErrors({});
    if (!currentPassword || !newPassword || !confirmPassword) {
      setPwError('All password fields are required.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setPwFieldErrors({ confirmPassword: 'New passwords do not match.' });
      setPwError('New passwords do not match.');
      return;
    }
    if (currentPassword === newPassword) {
      setPwFieldErrors({
        newPassword: 'New password must be different from your current password.',
      });
      setPwError('New password must be different from your current password.');
      return;
    }
    if (newPassword.length < 8 || !/[A-Za-z]/.test(newPassword) || !/\d/.test(newPassword)) {
      setPwFieldErrors({ newPassword: 'Use at least 8 characters with a letter and a number.' });
      setPwError('Use at least 8 characters with a letter and a number.');
      return;
    }

    setPwSaving(true);
    try {
      await changePasswordRequest({ currentPassword, newPassword, confirmPassword });
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      notification.success(
        'Password changed. Please sign in again with your new password.',
        'Security updated'
      );
      dispatch(clearSession());
      navigate('/login', { replace: true });
    } catch (err) {
      const serverErrors = Array.isArray(err?.errors) ? err.errors : [];
      if (serverErrors.length > 0) {
        const mapped = {};
        for (const item of serverErrors) {
          if (item.field && item.message) mapped[item.field] = item.message;
        }
        setPwFieldErrors(mapped);
        setPwError(serverErrors[0]?.message || err?.message || 'Could not update password.');
      } else {
        setPwError(err?.message || 'Could not update password.');
      }
    } finally {
      setPwSaving(false);
    }
  };

  const handleResendVerification = async () => {
    setResending(true);
    try {
      const res = await resendVerificationRequest();
      if (res?.data?.devVerificationToken) {
        setLatestDevToken(res.data.devVerificationToken);
      }
      if (res?.data?.alreadyVerified) {
        notification.info(res?.message || 'Email is already verified.', 'Email verification');
      } else if (res?.data?.delivered) {
        notification.success(
          res?.message || 'Verification email sent. Please check your inbox.',
          'Verification email sent'
        );
      } else {
        notification.warning(
          res?.message || 'Could not deliver verification email right now.',
          'Email delivery unavailable'
        );
      }
    } catch (err) {
      notification.error(err?.message || 'Unable to resend verification.', 'Error');
    } finally {
      setResending(false);
    }
  };

  const handleLogoutAll = async () => {
    await dispatch(logoutAllDevices());
    notification.info('Signed out of all devices.', 'Sessions revoked');
    navigate('/login', { replace: true });
  };

  const dbBadge = getDatabaseBadge(apiHealth?.integrations?.database);
  const cloudinaryConfigured = Boolean(apiHealth?.integrations?.cloudinary?.configured);
  const aiStatus = apiHealth?.integrations?.ai;
  const aiConfigured = Boolean(aiStatus?.configured);
  const aiKeyPresent = Boolean(aiStatus?.keyPresent);

  return (
    <motion.div {...PAGE_TRANSITION} className="space-y-6">
      <div>
        <Badge variant="neutral" size="sm">
          Account &amp; Diagnostics
        </Badge>
        <h1 className="vc-font-display mt-2 text-4xl text-[var(--color-ink)] sm:text-5xl">
          Settings &amp; Security
        </h1>
        <p className="mt-1 text-sm text-[var(--color-muted)]">
          Manage your account security, active sessions, and live API connectivity.
        </p>
      </div>

      <SettingsPreferencesPanel />

      {/* Account & Security */}
      <div className="grid gap-6 lg:grid-cols-12">
        <Card className="lg:col-span-5">
          <CardHeader>
            <div>
              <h2 className="text-base font-semibold text-[var(--color-ink)]">Account</h2>
              <p className="mt-0.5 text-xs text-[var(--color-muted)]">
                Authenticated profile loaded from MongoDB
              </p>
            </div>
            <Badge variant={user?.emailVerified ? 'success' : 'warning'} size="sm">
              {user?.emailVerified ? 'Verified' : 'Unverified'}
            </Badge>
          </CardHeader>
          <CardBody className="space-y-4">
            <div className="space-y-1 text-sm">
              <p className="font-bold text-[var(--color-ink)]">{user?.name || '—'}</p>
              <p className="text-xs text-[var(--color-muted)]">{user?.email || '—'}</p>
              <p className="text-[11px] text-[var(--color-subtle)] capitalize">
                Role: {user?.role || 'user'} &middot; Status: {user?.status || 'active'}
              </p>
            </div>

            {!user?.emailVerified && (
              <div className="space-y-2 rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-canvas)] p-3">
                <p className="text-xs text-[var(--color-muted)]">
                  Verify your email when email delivery is configured.
                </p>
                <Button
                  variant="secondary"
                  size="sm"
                  loading={resending}
                  onClick={handleResendVerification}
                >
                  Resend verification
                </Button>
                {latestDevToken && (
                  <button
                    type="button"
                    onClick={() =>
                      navigate(`/verify-email?token=${encodeURIComponent(latestDevToken)}`)
                    }
                    className="block cursor-pointer text-xs font-bold text-[var(--color-accent)] underline"
                  >
                    Open dev verification link &rarr;
                  </button>
                )}
              </div>
            )}

            <div className="border-t border-[var(--color-border)] pt-4">
              <Button
                variant="dangerOutline"
                size="sm"
                fullWidth
                leftIcon={<ShieldCheck className="h-4 w-4" />}
                onClick={handleLogoutAll}
              >
                Sign out of all devices
              </Button>
            </div>
          </CardBody>
        </Card>

        <Card className="lg:col-span-7">
          <CardHeader>
            <div>
              <h2 className="text-base font-semibold text-[var(--color-ink)]">Change password</h2>
              <p className="mt-0.5 text-xs text-[var(--color-muted)]">
                Changing your password revokes all active refresh sessions.
              </p>
            </div>
          </CardHeader>
          <CardBody>
            <form onSubmit={handleChangePassword} noValidate className="space-y-4">
              {pwError && (
                <div
                  role="alert"
                  className="rounded-[var(--radius-md)] border border-[var(--color-error-border)] bg-[var(--color-error-bg)] px-3 py-2 text-xs text-[var(--color-error)]"
                >
                  {pwError}
                </div>
              )}

              <Input
                label="Current password"
                type={showCurrentPassword ? 'text' : 'password'}
                name="currentPassword"
                autoComplete="current-password"
                value={currentPassword}
                onChange={(e) => {
                  setCurrentPassword(e.target.value);
                  if (pwFieldErrors.currentPassword) {
                    setPwFieldErrors((prev) => ({ ...prev, currentPassword: '' }));
                  }
                  if (pwError) setPwError('');
                }}
                error={pwFieldErrors.currentPassword}
                leftIcon={<Lock className="h-4 w-4" />}
                rightElement={
                  <IconButton
                    label={showCurrentPassword ? 'Hide current password' : 'Show current password'}
                    size="sm"
                    onClick={() => setShowCurrentPassword((prev) => !prev)}
                  >
                    {showCurrentPassword ? (
                      <EyeOff className="h-4 w-4" />
                    ) : (
                      <Eye className="h-4 w-4" />
                    )}
                  </IconButton>
                }
                required
              />

              <div className="grid gap-4 sm:grid-cols-2">
                <Input
                  label="New password"
                  type={showNewPassword ? 'text' : 'password'}
                  name="newPassword"
                  autoComplete="new-password"
                  placeholder="8+ chars, letter & number"
                  value={newPassword}
                  onChange={(e) => {
                    setNewPassword(e.target.value);
                    if (pwFieldErrors.newPassword) {
                      setPwFieldErrors((prev) => ({ ...prev, newPassword: '' }));
                    }
                    if (pwError) setPwError('');
                  }}
                  error={pwFieldErrors.newPassword}
                  leftIcon={<Lock className="h-4 w-4" />}
                  rightElement={
                    <IconButton
                      label={showNewPassword ? 'Hide new password' : 'Show new password'}
                      size="sm"
                      onClick={() => setShowNewPassword((prev) => !prev)}
                    >
                      {showNewPassword ? (
                        <EyeOff className="h-4 w-4" />
                      ) : (
                        <Eye className="h-4 w-4" />
                      )}
                    </IconButton>
                  }
                  required
                />
                <Input
                  label="Confirm new password"
                  type={showConfirmPassword ? 'text' : 'password'}
                  name="confirmPassword"
                  autoComplete="new-password"
                  value={confirmPassword}
                  onChange={(e) => {
                    setConfirmPassword(e.target.value);
                    if (pwFieldErrors.confirmPassword) {
                      setPwFieldErrors((prev) => ({ ...prev, confirmPassword: '' }));
                    }
                    if (pwError) setPwError('');
                  }}
                  error={pwFieldErrors.confirmPassword}
                  leftIcon={<Lock className="h-4 w-4" />}
                  rightElement={
                    <IconButton
                      label={
                        showConfirmPassword
                          ? 'Hide confirm new password'
                          : 'Show confirm new password'
                      }
                      size="sm"
                      onClick={() => setShowConfirmPassword((prev) => !prev)}
                    >
                      {showConfirmPassword ? (
                        <EyeOff className="h-4 w-4" />
                      ) : (
                        <Eye className="h-4 w-4" />
                      )}
                    </IconButton>
                  }
                  required
                />
              </div>

              <Button type="submit" variant="primary" size="md" loading={pwSaving}>
                Update password
              </Button>
            </form>
          </CardBody>
        </Card>
      </div>

      {/* Live API Connectivity */}
      <Card>
        <CardHeader className="flex-col sm:flex-row sm:items-center">
          <div>
            <h2 className="text-base font-semibold text-[var(--color-ink)]">API Connectivity</h2>
            <p className="mt-1 text-xs text-[var(--color-muted)]">
              Endpoint base:{' '}
              <code className="rounded bg-[var(--color-canvas-subtle)] px-1.5 py-0.5 text-[11px] text-[var(--color-ink-secondary)]">
                {API_BASE_URL || 'VITE_API_BASE_URL not set'}
              </code>
            </p>
          </div>

          <div className="flex items-center gap-3">
            {apiStatus === 'loading' && (
              <StatusBadge variant="info" pulse>
                Checking API…
              </StatusBadge>
            )}
            {apiStatus === 'connected' && (
              <StatusBadge variant="success">API connected</StatusBadge>
            )}
            {apiStatus === 'error' && <StatusBadge variant="error">API unreachable</StatusBadge>}
            <Button
              variant="secondary"
              size="sm"
              loading={apiStatus === 'loading'}
              leftIcon={<RefreshCw className="h-3.5 w-3.5" />}
              onClick={() => checkBackend({ showToast: true })}
            >
              Recheck
            </Button>
          </div>
        </CardHeader>

        <CardBody className="space-y-5">
          {apiStatus === 'error' && (
            <ErrorState
              title="Backend API not reachable"
              message={
                apiError || 'Ensure the backend server is running and CORS allows this origin.'
              }
              onRetry={() => checkBackend({ showToast: true })}
            />
          )}

          {apiStatus === 'loading' && !apiHealth ? (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {[0, 1, 2, 3].map((idx) => (
                <div
                  key={idx}
                  className="space-y-3 rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-canvas)] p-4"
                >
                  <Skeleton className="h-3.5 w-24" />
                  <Skeleton className="h-6 w-28" rounded="full" />
                </div>
              ))}
            </div>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <div className="rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-canvas)] p-4">
                <div className="flex items-center gap-2 text-xs font-medium text-[var(--color-muted)]">
                  <Server className="h-4 w-4" aria-hidden="true" />
                  Backend API
                </div>
                <p className="mt-2.5 text-sm font-semibold text-[var(--color-ink)]">
                  {apiHealth ? `${apiHealth.version} · ${apiHealth.environment}` : '—'}
                </p>
                <p className="mt-1 text-xs text-[var(--color-muted)]">
                  Uptime: {formatUptime(apiHealth?.uptimeSeconds)}
                </p>
              </div>

              <div className="rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-canvas)] p-4">
                <div className="flex items-center gap-2 text-xs font-medium text-[var(--color-muted)]">
                  <Database className="h-4 w-4" aria-hidden="true" />
                  MongoDB
                </div>
                <div className="mt-2.5">
                  <StatusBadge variant={dbBadge.variant}>{dbBadge.label}</StatusBadge>
                </div>
              </div>

              <div className="rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-canvas)] p-4">
                <div className="flex items-center gap-2 text-xs font-medium text-[var(--color-muted)]">
                  <Cloud className="h-4 w-4" aria-hidden="true" />
                  Cloudinary
                </div>
                <div className="mt-2.5">
                  <StatusBadge variant={cloudinaryConfigured ? 'success' : 'neutral'}>
                    {cloudinaryConfigured ? 'Configured' : 'Optional · Unset'}
                  </StatusBadge>
                </div>
              </div>

              <div className="rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-canvas)] p-4">
                <div className="flex items-center gap-2 text-xs font-medium text-[var(--color-muted)]">
                  <Sparkles className="h-4 w-4" aria-hidden="true" />
                  AI Provider
                </div>
                <div className="mt-2.5">
                  <StatusBadge
                    variant={aiConfigured ? 'success' : aiKeyPresent ? 'warning' : 'neutral'}
                  >
                    {aiConfigured
                      ? aiStatus?.provider || 'Enabled'
                      : aiKeyPresent
                        ? 'Key saved · Disabled'
                        : 'Disabled · Optional'}
                  </StatusBadge>
                </div>
              </div>
            </div>
          )}
        </CardBody>
      </Card>
    </motion.div>
  );
}

export default SettingsPage;

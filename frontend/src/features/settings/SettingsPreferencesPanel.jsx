import { createElement, useEffect, useMemo, useState } from 'react';
import { Bell, Globe2, MonitorCog, Palette, Shield, UserRound } from 'lucide-react';
import { useDispatch, useSelector } from 'react-redux';
import { Avatar, Button, Card, CardBody, CardHeader, Input, Select } from '@/components/ui';
import { useNotification } from '@/hooks/useNotification';
import {
  fetchPreferencesRequest,
  fetchSessionsRequest,
  revokeOtherSessionsRequest,
  revokeSessionRequest,
  updatePreferencesRequest,
  updateProfileRequest,
} from '@/services/authService';
import { setCurrentUser } from '@/store/slices/authSlice';
import { formatTimestamp } from '@/utils/formatters';

const TIMEZONES = [
  'UTC',
  ...(typeof Intl.supportedValuesOf === 'function' ? Intl.supportedValuesOf('timeZone') : []),
];
const THEME_OPTIONS = [
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
  { value: 'system', label: 'Use device setting' },
];
const DATE_FORMAT_OPTIONS = [
  { value: 'locale', label: 'Device locale' },
  { value: 'mdy', label: 'Month / day / year' },
  { value: 'dmy', label: 'Day / month / year' },
  { value: 'ymd', label: 'Year / month / day' },
];

function getBrowserLabel(userAgent) {
  if (!userAgent || userAgent === 'Unknown device') return userAgent || 'Unknown device';
  if (/edg\//i.test(userAgent)) return 'Microsoft Edge';
  if (/firefox\//i.test(userAgent)) return 'Firefox';
  if (/chrome\//i.test(userAgent)) return 'Chrome';
  if (/safari\//i.test(userAgent)) return 'Safari';
  return 'Browser session';
}

function SettingsSection({ icon: Icon, title, description, children }) {
  return (
    <Card>
      <CardHeader className="items-start">
        <div className="flex min-w-0 items-start gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--color-accent-soft)] text-[var(--color-accent)]">
            {createElement(Icon, { className: 'h-5 w-5', 'aria-hidden': true })}
          </span>
          <div>
            <h2 className="text-base font-semibold text-[var(--color-ink)]">{title}</h2>
            {description && (
              <p className="mt-1 max-w-2xl text-xs leading-relaxed text-[var(--color-muted)]">
                {description}
              </p>
            )}
          </div>
        </div>
      </CardHeader>
      <CardBody>{children}</CardBody>
    </Card>
  );
}

export function SettingsPreferencesPanel() {
  const dispatch = useDispatch();
  const user = useSelector((state) => state.auth.user);
  const notification = useNotification();
  const [name, setName] = useState(user?.name || '');
  const [savingProfile, setSavingProfile] = useState(false);
  const [savingPreference, setSavingPreference] = useState(false);
  const [emailDeliveryConfigured, setEmailDeliveryConfigured] = useState(false);
  const [sessions, setSessions] = useState([]);
  const [sessionsLoading, setSessionsLoading] = useState(true);
  const [sessionsError, setSessionsError] = useState('');
  const [revoking, setRevoking] = useState('');
  const preferences = user?.preferences || {};
  const notifications = preferences.notifications || {};

  const timezoneOptions = useMemo(
    () =>
      [...new Set([preferences.timezone || 'UTC', ...TIMEZONES])].map((timezone) => ({
        value: timezone,
        label: timezone.replaceAll('_', ' '),
      })),
    [preferences.timezone]
  );

  useEffect(() => {
    setName(user?.name || '');
  }, [user?.name]);

  useEffect(() => {
    let active = true;
    Promise.allSettled([fetchPreferencesRequest(), fetchSessionsRequest()])
      .then((results) => {
        if (!active) return;
        const [preferenceResult, sessionResult] = results;
        if (preferenceResult.status === 'fulfilled') {
          setEmailDeliveryConfigured(Boolean(preferenceResult.value.data.emailDeliveryConfigured));
        }
        if (sessionResult.status === 'fulfilled') {
          setSessions(sessionResult.value.data.sessions || []);
        } else {
          setSessionsError(sessionResult.reason?.message || 'Could not load account sessions.');
        }
      })
      .catch((error) => {
        if (!active) return;
        setSessionsError(error?.message || 'Could not load account settings.');
      })
      .finally(() => {
        if (active) setSessionsLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const savePreference = async (patch) => {
    if (savingPreference) return;
    setSavingPreference(true);
    try {
      const result = await updatePreferencesRequest(patch);
      dispatch(setCurrentUser(result.data.user));
      setEmailDeliveryConfigured(Boolean(result.data.emailDeliveryConfigured));
      notification.success('Your preference was saved.', 'Settings updated');
    } catch (error) {
      notification.error(error?.message || 'Unable to save this preference.');
    } finally {
      setSavingPreference(false);
    }
  };

  const saveProfile = async (event) => {
    event.preventDefault();
    if (savingProfile || name.trim().length < 2 || name.trim().length > 80) return;
    setSavingProfile(true);
    try {
      const result = await updateProfileRequest({ name: name.trim() });
      dispatch(setCurrentUser({ ...user, ...result.data.user }));
      notification.success('Your display name was updated.', 'Profile saved');
    } catch (error) {
      notification.error(error?.message || 'Unable to update your profile.');
    } finally {
      setSavingProfile(false);
    }
  };

  const refreshSessions = async () => {
    setSessionsError('');
    try {
      const result = await fetchSessionsRequest();
      setSessions(result.data.sessions || []);
    } catch (error) {
      setSessionsError(error?.message || 'Could not refresh sessions.');
    }
  };

  const revokeSession = async (session) => {
    setRevoking(session.id);
    try {
      await revokeSessionRequest(session.id);
      setSessions((current) => current.filter((item) => item.id !== session.id));
      notification.success(
        'That session can no longer refresh or access protected APIs.',
        'Session revoked'
      );
    } catch (error) {
      notification.error(error?.message || 'Unable to revoke this session.');
    } finally {
      setRevoking('');
    }
  };

  const revokeOthers = async () => {
    setRevoking('others');
    try {
      await revokeOtherSessionsRequest();
      await refreshSessions();
      notification.success('All other sessions were revoked.', 'Sessions updated');
    } catch (error) {
      notification.error(error?.message || 'Unable to revoke other sessions.');
    } finally {
      setRevoking('');
    }
  };

  return (
    <div className="space-y-5">
      <SettingsSection
        icon={UserRound}
        title="Profile"
        description="Manage the name shown in your workspace. Email changes require a separate verified-email flow and are not available here."
      >
        <form
          onSubmit={saveProfile}
          className="grid gap-4 sm:grid-cols-[auto_1fr_auto] sm:items-end"
        >
          <Avatar src={user?.avatar} name={user?.name} size="xl" />
          <div className="grid min-w-0 gap-4 sm:grid-cols-2">
            <Input
              label="Display name"
              value={name}
              onChange={(event) => setName(event.target.value)}
              minLength={2}
              maxLength={80}
              required
            />
            <Input
              label="Email address"
              value={user?.email || ''}
              readOnly
              helperText="Email is managed through account verification."
            />
          </div>
          <Button type="submit" loading={savingProfile} disabled={name.trim() === user?.name}>
            Save profile
          </Button>
        </form>
      </SettingsSection>

      <SettingsSection
        icon={Palette}
        title="Appearance"
        description="The selected theme applies across the workspace and is restored when you return. Board canvas colors and exports stay as authored."
      >
        <div className="max-w-sm">
          <Select
            label="Theme"
            value={preferences.theme || 'light'}
            disabled={savingPreference}
            onChange={(event) => savePreference({ theme: event.target.value })}
            options={THEME_OPTIONS}
          />
        </div>
      </SettingsSection>

      <SettingsSection
        icon={Globe2}
        title="Regional preferences"
        description="Timestamps are stored in UTC and displayed in your selected timezone."
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <Select
            label="Timezone"
            value={preferences.timezone || 'UTC'}
            disabled={savingPreference}
            onChange={(event) => savePreference({ timezone: event.target.value })}
            options={timezoneOptions}
          />
          <Select
            label="Date format"
            value={preferences.dateFormat || 'locale'}
            disabled={savingPreference}
            onChange={(event) => savePreference({ dateFormat: event.target.value })}
            options={DATE_FORMAT_OPTIONS}
          />
        </div>
      </SettingsSection>

      <SettingsSection
        icon={Bell}
        title="Notification preferences"
        description="Security and account notices remain enabled. Optional email preferences are saved, but no email is sent unless a delivery provider and matching notification event are configured."
      >
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--color-border)] p-4">
            <div>
              <p className="text-sm font-semibold">Security and account notices</p>
              <p className="mt-1 text-xs text-[var(--color-muted)]">
                Always on for essential account safety.
              </p>
            </div>
            <span className="rounded-full bg-[var(--color-success-bg)] px-3 py-1 text-xs font-semibold text-[var(--color-success)]">
              Always on
            </span>
          </div>
          <PreferenceToggle
            label="Product updates by email"
            description={
              emailDeliveryConfigured
                ? 'Optional product news.'
                : 'Saved as a preference; email delivery is not configured.'
            }
            checked={Boolean(notifications.productUpdatesEmail)}
            disabled={savingPreference}
            onChange={(checked) =>
              savePreference({ notifications: { productUpdatesEmail: checked } })
            }
          />
          <PreferenceToggle
            label="Board-sharing activity by email"
            description={
              emailDeliveryConfigured
                ? 'Optional notices for sharing activity when supported.'
                : 'Saved as a preference; email delivery is not configured.'
            }
            checked={Boolean(notifications.sharingActivityEmail)}
            disabled={savingPreference}
            onChange={(checked) =>
              savePreference({ notifications: { sharingActivityEmail: checked } })
            }
          />
        </div>
      </SettingsSection>

      <SettingsSection
        icon={Shield}
        title="Active sessions"
        description="Sessions are tracked by device family. Revoking a session invalidates its refresh tokens and blocks its access tokens on the next protected request."
      >
        <div className="space-y-3">
          {sessionsError && (
            <p role="alert" className="text-sm text-[var(--color-error)]">
              {sessionsError}
            </p>
          )}
          {sessionsLoading ? (
            <p role="status" className="text-sm text-[var(--color-muted)]">
              Loading active sessions…
            </p>
          ) : sessions.length === 0 ? (
            <p className="rounded-xl bg-[var(--color-canvas-subtle)] p-4 text-sm text-[var(--color-muted)]">
              No active sessions were found.
            </p>
          ) : (
            sessions.map((session) => (
              <div
                key={session.id}
                className="flex flex-col gap-3 rounded-xl border border-[var(--color-border)] p-4 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="min-w-0">
                  <p className="text-sm font-semibold">
                    {getBrowserLabel(session.userAgent)}
                    {session.current ? ' · This device' : ''}
                  </p>
                  <p className="mt-1 text-xs text-[var(--color-muted)]">
                    Last active{' '}
                    {formatTimestamp(
                      session.lastActiveAt,
                      preferences.timezone,
                      preferences.dateFormat
                    )}
                  </p>
                  <p className="mt-1 text-xs text-[var(--color-subtle)]">
                    Expires{' '}
                    {formatTimestamp(
                      session.expiresAt,
                      preferences.timezone,
                      preferences.dateFormat
                    )}
                  </p>
                </div>
                {session.current ? (
                  <span className="shrink-0 text-xs font-semibold text-[var(--color-success)]">
                    Current session
                  </span>
                ) : (
                  <Button
                    variant="dangerOutline"
                    size="sm"
                    loading={revoking === session.id}
                    disabled={Boolean(revoking)}
                    onClick={() => revokeSession(session)}
                  >
                    Revoke session
                  </Button>
                )}
              </div>
            ))
          )}
          {sessions.some((session) => !session.current) && (
            <Button
              variant="secondary"
              size="sm"
              loading={revoking === 'others'}
              disabled={Boolean(revoking)}
              onClick={revokeOthers}
            >
              Revoke all other sessions
            </Button>
          )}
        </div>
      </SettingsSection>
    </div>
  );
}

function PreferenceToggle({ label, description, checked, disabled, onChange }) {
  return (
    <label className="flex cursor-pointer items-start justify-between gap-4 rounded-xl border border-[var(--color-border)] p-4">
      <span>
        <span className="block text-sm font-semibold">{label}</span>
        <span className="mt-1 block text-xs text-[var(--color-muted)]">{description}</span>
      </span>
      <input
        type="checkbox"
        className="mt-0.5 h-5 w-5 shrink-0 accent-[var(--color-accent)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-accent)]"
        checked={checked}
        disabled={disabled}
        onChange={(event) => onChange(event.target.checked)}
      />
    </label>
  );
}

export default SettingsPreferencesPanel;

import { useCallback, useEffect, useState } from 'react';
import { Copy, Link2, LockKeyhole, RefreshCw, Shield, ShieldCheck, XCircle } from 'lucide-react';
import { Badge, Button, ConfirmDialog, Input, Modal, Select } from '@/components/ui';
import {
  createBoardShareRequest,
  listBoardSharesRequest,
  regenerateBoardShareRequest,
  revokeBoardShareRequest,
  updateBoardPrivacyRequest,
} from '@/services/sharingService';
import { useNotification } from '@/hooks/useNotification';

const EXPIRATION_OPTIONS = [
  { value: 'none', label: 'Never expires' },
  { value: '24h', label: '24 hours' },
  { value: '7d', label: '7 days' },
  { value: '30d', label: '30 days' },
  { value: 'custom', label: 'Choose date and time' },
];

const statusVariant = { active: 'success', expired: 'warning', revoked: 'neutral' };

export function ShareBoardModal({ open, onClose, board, onBoardChanged }) {
  const notification = useNotification();
  const [privacy, setPrivacy] = useState('private');
  const [shares, setShares] = useState([]);
  const [expiration, setExpiration] = useState('7d');
  const [expiresAt, setExpiresAt] = useState('');
  const [accessMode, setAccessMode] = useState('unlisted');
  const [label, setLabel] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [confirmAction, setConfirmAction] = useState(null);
  const [createdUrl, setCreatedUrl] = useState('');

  const load = useCallback(async () => {
    if (!board?._id) return;
    setLoading(true);
    try {
      const data = await listBoardSharesRequest(board._id);
      setPrivacy(data.privacy);
      setShares(data.shares);
    } catch (error) {
      notification.error(error.message || 'Unable to load sharing settings.');
    } finally {
      setLoading(false);
    }
  }, [board?._id, notification]);

  useEffect(() => {
    if (open) load();
  }, [open, load]);

  useEffect(() => {
    if (!open) {
      setPassword('');
      setCreatedUrl('');
    }
  }, [open]);

  const buildExpiration = () => {
    if (expiration === 'custom') {
      const parsed = new Date(expiresAt);
      if (!expiresAt || Number.isNaN(parsed.getTime()) || parsed <= new Date()) {
        throw new Error('Choose a future expiration date and time.');
      }
      return { expiration, expiresAt: parsed.toISOString() };
    }
    return { expiration };
  };

  const createLink = async (mode = accessMode, confirmed = false) => {
    setLoading(true);
    try {
      const result = await createBoardShareRequest(board._id, {
        accessMode: mode,
        label,
        ...(password ? { password } : {}),
        ...buildExpiration(),
        ...(mode === 'public' ? { confirmPublic: confirmed } : {}),
      });
      setPassword('');
      setLabel('');
      setShares((current) => [result.share, ...current]);
      setPrivacy(mode);
      if (mode === 'public') onBoardChanged?.();
      notification.success('Your share link is ready to copy.', 'Link created');
      const url = `${window.location.origin}/share/${result.token}`;
      setCreatedUrl(url);
      return url;
    } catch (error) {
      notification.error(error.message || 'Unable to create a share link.');
      return null;
    } finally {
      setLoading(false);
    }
  };

  const handleCreate = async () => {
    if (accessMode === 'public') {
      setConfirmAction({ kind: 'publish' });
      return;
    }
    const url = await createLink('unlisted');
    if (url) await copyLink(url);
  };

  const copyLink = async (url) => {
    try {
      await navigator.clipboard.writeText(url);
      notification.success('Share link copied to clipboard.', 'Copied');
    } catch {
      notification.info(url, 'Copy this link');
    }
  };

  const revoke = async (share) => {
    setLoading(true);
    try {
      const updated = await revokeBoardShareRequest(board._id, share.id);
      setShares((current) => current.map((item) => (item.id === updated.id ? updated : item)));
      notification.success('The share link can no longer be used.', 'Access revoked');
      await load();
    } catch (error) {
      notification.error(error.message || 'Unable to revoke this link.');
    } finally {
      setLoading(false);
    }
  };

  const regenerate = async (share) => {
    setLoading(true);
    try {
      const result = await regenerateBoardShareRequest(board._id, share.id);
      setShares((current) => [
        result.share,
        ...current.map((item) => (item.id === share.id ? { ...item, status: 'revoked' } : item)),
      ]);
      const url = `${window.location.origin}/share/${result.token}`;
      setCreatedUrl(url);
      await copyLink(url);
      notification.success(
        'The old link was invalidated and a new one copied.',
        'Link regenerated'
      );
    } catch (error) {
      notification.error(error.message || 'Unable to regenerate this link.');
    } finally {
      setLoading(false);
    }
  };

  const applyPrivacy = async (mode) => {
    setLoading(true);
    try {
      const result = await updateBoardPrivacyRequest(board._id, mode, mode === 'public');
      setPrivacy(result.privacy);
      if (result.share && result.token) {
        setShares((current) => [
          result.share,
          ...current.map((item) =>
            item.status === 'active' ? { ...item, status: 'revoked' } : item
          ),
        ]);
        const url = `${window.location.origin}/share/${result.token}`;
        setCreatedUrl(url);
        await copyLink(url);
      } else {
        await load();
      }
      notification.success(`Board privacy is now ${mode}.`, 'Privacy updated');
      onBoardChanged?.();
    } catch (error) {
      notification.error(error.message || 'Unable to update board privacy.');
    } finally {
      setLoading(false);
      setConfirmAction(null);
    }
  };

  const handleConfirm = async () => {
    const action = confirmAction;
    setConfirmAction(null);
    if (action?.kind === 'publish') {
      const url = await createLink('public', true);
      if (url) await copyLink(url);
    } else if (action?.kind === 'private') {
      await applyPrivacy('private');
    } else if (action?.kind === 'revoke') {
      await revoke(action.share);
    }
  };

  const activeShares = shares.filter((share) => share.status === 'active');

  return (
    <>
      <Modal
        open={open}
        onClose={onClose}
        title="Share vision board"
        description="Links are read-only. Your board stays private until you choose otherwise."
        size="lg"
      >
        <div className="space-y-6">
          <section aria-labelledby="privacy-heading" className="space-y-3">
            <div className="flex items-center gap-2">
              <Shield className="h-4 w-4 text-[var(--color-accent)]" aria-hidden="true" />
              <h3 id="privacy-heading" className="text-sm font-semibold">
                Current access
              </h3>
              <Badge
                variant={
                  privacy === 'public' ? 'warning' : privacy === 'unlisted' ? 'accent' : 'neutral'
                }
              >
                {privacy}
              </Badge>
            </div>
            <div className="grid gap-2 sm:grid-cols-3">
              {[
                ['private', 'Private', 'Only you can open the board.'],
                ['unlisted', 'Unlisted link', 'Only people with a share link can view.'],
                ['public', 'Public', 'Anyone with a link can view this board.'],
              ].map(([value, title, detail]) => (
                <button
                  key={value}
                  type="button"
                  aria-pressed={privacy === value}
                  onClick={() =>
                    value === 'public'
                      ? setConfirmAction({ kind: 'publish' })
                      : value === 'private'
                        ? setConfirmAction({ kind: 'private' })
                        : applyPrivacy('unlisted')
                  }
                  disabled={loading}
                  className={`vc-focus-ring rounded-xl border p-3 text-left transition-colors ${privacy === value ? 'border-[var(--color-accent)] bg-[var(--color-accent-soft)]' : 'border-[var(--color-border)] hover:border-[var(--color-border-strong)]'}`}
                >
                  <span className="block text-sm font-semibold">{title}</span>
                  <span className="mt-1 block text-xs leading-relaxed text-[var(--color-muted)]">
                    {detail}
                  </span>
                </button>
              ))}
            </div>
          </section>

          <section className="space-y-3 border-t border-[var(--color-border)] pt-5">
            <div className="flex items-center gap-2">
              <Link2 className="h-4 w-4 text-[var(--color-accent)]" aria-hidden="true" />
              <h3 className="text-sm font-semibold">Create a read-only link</h3>
            </div>
            <p className="text-xs leading-relaxed text-[var(--color-muted)]">
              Unlisted links do not appear in search or discovery. Public links require your
              confirmation.
            </p>
            <div className="grid gap-3 sm:grid-cols-2">
              <Select
                label="Link access"
                value={accessMode}
                onChange={(event) => setAccessMode(event.target.value)}
                options={[
                  { value: 'unlisted', label: 'Unlisted link' },
                  { value: 'public', label: 'Public link' },
                ]}
              />
              <Select
                label="Expires"
                value={expiration}
                onChange={(event) => setExpiration(event.target.value)}
                options={EXPIRATION_OPTIONS}
              />
            </div>
            {expiration === 'custom' && (
              <Input
                label="Expiration date and time"
                type="datetime-local"
                value={expiresAt}
                onChange={(event) => setExpiresAt(event.target.value)}
                min={new Date(Date.now() + 60000).toISOString().slice(0, 16)}
                required
              />
            )}
            <Input
              label="Link label (optional)"
              value={label}
              onChange={(event) => setLabel(event.target.value)}
              placeholder="e.g. Family"
              maxLength={120}
            />
            <Input
              label="Password (optional)"
              type="password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              autoComplete="new-password"
              helperText="Use 12+ characters with upper and lowercase letters, a number, and a symbol."
            />
            <Button
              leftIcon={<Link2 className="h-4 w-4" />}
              onClick={handleCreate}
              loading={loading}
            >
              Create link
            </Button>
            {createdUrl && (
              <div
                role="status"
                className="flex flex-col gap-2 rounded-xl border border-[var(--color-border)] bg-[var(--color-canvas-subtle)] p-3 sm:flex-row sm:items-center"
              >
                <Input
                  label="New share link"
                  value={createdUrl}
                  readOnly
                  inputClassName="text-xs"
                />
                <Button
                  variant="secondary"
                  leftIcon={<Copy className="h-4 w-4" />}
                  onClick={() => copyLink(createdUrl)}
                >
                  Copy link
                </Button>
              </div>
            )}
          </section>

          <section className="space-y-3 border-t border-[var(--color-border)] pt-5">
            <div className="flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-[var(--color-accent)]" aria-hidden="true" />
              <h3 className="text-sm font-semibold">Share links</h3>
            </div>
            {loading && !shares.length ? (
              <p className="text-sm text-[var(--color-muted)]">Loading links…</p>
            ) : shares.length ? (
              <ul className="space-y-2">
                {shares.map((share) => (
                  <li
                    key={share.id}
                    className="flex flex-col gap-3 rounded-xl border border-[var(--color-border)] p-3 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-medium">
                          {share.label || `${share.accessMode} link`}
                        </span>
                        <Badge variant={statusVariant[share.status]}>{share.status}</Badge>
                        {share.passwordProtected && (
                          <Badge variant="neutral">
                            <LockKeyhole className="mr-1 h-3 w-3" aria-hidden="true" />
                            password
                          </Badge>
                        )}
                      </div>
                      <p className="mt-1 text-xs text-[var(--color-muted)]">
                        {share.expiresAt
                          ? `Expires ${new Date(share.expiresAt).toLocaleString()}`
                          : 'No expiration'}{' '}
                        · {share.accessMode}
                      </p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {share.status !== 'revoked' && (
                        <>
                          <Button
                            variant="secondary"
                            size="sm"
                            leftIcon={<RefreshCw className="h-3.5 w-3.5" />}
                            onClick={() => regenerate(share)}
                            disabled={loading}
                          >
                            Regenerate
                          </Button>
                          <Button
                            variant="dangerOutline"
                            size="sm"
                            leftIcon={<XCircle className="h-3.5 w-3.5" />}
                            onClick={() => setConfirmAction({ kind: 'revoke', share })}
                            disabled={loading}
                          >
                            Revoke
                          </Button>
                        </>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="rounded-xl bg-[var(--color-canvas-subtle)] p-4 text-sm text-[var(--color-muted)]">
                No share links yet. Creating a link will not expose your board until the server
                confirms it.
              </p>
            )}
            {activeShares.length > 0 && (
              <p className="text-xs text-[var(--color-muted)]">
                Raw URLs are returned only at creation or regeneration for security. Copy the link
                when it appears.
              </p>
            )}
          </section>
        </div>
      </Modal>
      <ConfirmDialog
        open={Boolean(confirmAction)}
        onClose={() => setConfirmAction(null)}
        onConfirm={handleConfirm}
        title={
          confirmAction?.kind === 'publish'
            ? 'Publish this board publicly?'
            : confirmAction?.kind === 'revoke'
              ? 'Revoke this share link?'
              : 'Make this board private?'
        }
        description={
          confirmAction?.kind === 'publish'
            ? 'Anyone with the public link can view this board. It will remain read-only and will not be added to discovery.'
            : confirmAction?.kind === 'revoke'
              ? 'People using this link will immediately lose access.'
              : 'All current public and unlisted links will stop working.'
        }
        confirmLabel={
          confirmAction?.kind === 'publish'
            ? 'Publish board'
            : confirmAction?.kind === 'revoke'
              ? 'Revoke link'
              : 'Make private'
        }
        variant={
          confirmAction?.kind === 'revoke' || confirmAction?.kind === 'private'
            ? 'danger'
            : 'primary'
        }
        loading={loading}
      />
    </>
  );
}

import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { CheckCircle2, Eye, EyeOff, Lock } from 'lucide-react';
import { Button, Card, IconButton, Input } from '@/components/ui';
import { resetPasswordRequest } from '@/services/authService';

export function ResetPasswordPage() {
  const [searchParams] = useSearchParams();
  const token = searchParams.get('token') || '';

  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);

  const handleSubmit = async (event) => {
    event.preventDefault();
    setFormError('');
    const nextErrors = {};

    if (!token) {
      setFormError('Reset token is missing from the URL. Please request a new reset link.');
      return;
    }
    if (newPassword.length < 8 || !/[A-Za-z]/.test(newPassword) || !/\d/.test(newPassword)) {
      nextErrors.newPassword = 'Use at least 8 characters with a letter and a number.';
    }
    if (confirmPassword !== newPassword) {
      nextErrors.confirmPassword = 'Passwords do not match.';
    }

    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    setLoading(true);
    try {
      await resetPasswordRequest({ token, newPassword, confirmPassword });
      setSuccess(true);
    } catch (err) {
      setFormError(err?.message || 'Unable to reset password. The link may have expired.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Card className="p-6 shadow-[var(--shadow-md)] sm:p-8">
      <div className="mb-6">
        <h1 className="vc-font-display text-4xl leading-tight text-[var(--color-ink)]">
          Choose new password
        </h1>
        <p className="mt-1.5 text-sm text-[var(--color-muted)]">
          Set a strong password for your VisionCraft account.
        </p>
      </div>

      {success ? (
        <div className="space-y-4">
          <div
            role="status"
            className="flex items-start gap-3 rounded-[var(--radius-lg)] border border-[var(--color-success-border)] bg-[var(--color-success-bg)] p-4 text-xs text-[var(--color-success)]"
          >
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <div>
              <p className="font-bold">Password updated</p>
              <p className="mt-1">
                All previous sessions were revoked. Sign in with your new password.
              </p>
            </div>
          </div>
          <Link to="/login" className="block">
            <Button variant="primary" size="lg" fullWidth>
              Sign in
            </Button>
          </Link>
        </div>
      ) : (
        <form onSubmit={handleSubmit} noValidate className="space-y-4">
          {!token && (
            <div
              role="alert"
              className="rounded-[var(--radius-lg)] border border-[var(--color-error-border)] bg-[var(--color-error-bg)] px-3.5 py-2.5 text-xs text-[var(--color-error)]"
            >
              No reset token found. Request a fresh link from the forgot password page.
            </div>
          )}
          {formError && (
            <div
              role="alert"
              className="rounded-[var(--radius-lg)] border border-[var(--color-error-border)] bg-[var(--color-error-bg)] px-3.5 py-2.5 text-xs text-[var(--color-error)]"
            >
              {formError}
            </div>
          )}

          <Input
            label="New password"
            type={showPassword ? 'text' : 'password'}
            autoComplete="new-password"
            placeholder="At least 8 chars, letter & number"
            value={newPassword}
            onChange={(e) => {
              setNewPassword(e.target.value);
              if (errors.newPassword) setErrors((prev) => ({ ...prev, newPassword: '' }));
            }}
            error={errors.newPassword}
            leftIcon={<Lock className="h-4 w-4" />}
            rightElement={
              <IconButton
                label={showPassword ? 'Hide password' : 'Show password'}
                size="sm"
                onClick={() => setShowPassword((prev) => !prev)}
              >
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </IconButton>
            }
            required
          />

          <Input
            label="Confirm new password"
            type={showPassword ? 'text' : 'password'}
            autoComplete="new-password"
            placeholder="Re-enter your new password"
            value={confirmPassword}
            onChange={(e) => {
              setConfirmPassword(e.target.value);
              if (errors.confirmPassword) setErrors((prev) => ({ ...prev, confirmPassword: '' }));
            }}
            error={errors.confirmPassword}
            leftIcon={<Lock className="h-4 w-4" />}
            required
          />

          <Button
            type="submit"
            variant="primary"
            size="lg"
            fullWidth
            loading={loading}
            disabled={!token}
          >
            Reset password
          </Button>

          <Link
            to="/login"
            className="block text-center text-xs text-[var(--color-muted)] hover:underline"
          >
            Back to sign in
          </Link>
        </form>
      )}
    </Card>
  );
}

export default ResetPasswordPage;

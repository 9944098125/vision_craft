import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, CheckCircle2, Mail } from 'lucide-react';
import { Button, Card, Input } from '@/components/ui';
import { forgotPasswordRequest } from '@/services/authService';

export function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [devResetToken, setDevResetToken] = useState('');

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError('');
    if (!email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setError('Please enter a valid email address.');
      return;
    }

    setLoading(true);
    try {
      const response = await forgotPasswordRequest({ email: email.trim().toLowerCase() });
      setSubmitted(true);
      if (response?.data?.devResetToken) {
        setDevResetToken(response.data.devResetToken);
      }
    } catch (err) {
      setError(err?.message || 'Unable to process your request. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Card className="p-6 shadow-[var(--shadow-md)] sm:p-8">
      <div className="mb-6">
        <h1 className="vc-font-display text-4xl leading-tight text-[var(--color-ink)]">
          Reset password
        </h1>
        <p className="mt-1.5 text-sm text-[var(--color-muted)]">
          Enter your email and we will prepare a secure password reset link.
        </p>
      </div>

      {submitted ? (
        <div className="space-y-4">
          <div
            role="status"
            className="flex items-start gap-3 rounded-[var(--radius-lg)] border border-[var(--color-success-border)] bg-[var(--color-success-bg)] p-4 text-xs leading-relaxed text-[var(--color-success)]"
          >
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <div>
              <p className="font-bold">Request received</p>
              <p className="mt-1">
                If an account matches <strong>{email}</strong>, password reset instructions have
                been prepared.
              </p>
            </div>
          </div>

          {devResetToken && (
            <div className="rounded-[var(--radius-lg)] border border-[var(--color-warning-border)] bg-[var(--color-warning-bg)] p-3.5 text-xs text-[var(--color-warning)]">
              <p className="font-bold">Development mode (email delivery not configured)</p>
              <Link
                to={`/reset-password?token=${encodeURIComponent(devResetToken)}`}
                className="mt-1.5 inline-block font-bold underline"
              >
                Continue to reset password page &rarr;
              </Link>
            </div>
          )}

          <Link to="/login" className="block">
            <Button variant="secondary" fullWidth leftIcon={<ArrowLeft className="h-4 w-4" />}>
              Back to sign in
            </Button>
          </Link>
        </div>
      ) : (
        <form onSubmit={handleSubmit} noValidate className="space-y-4">
          <Input
            label="Email address"
            type="email"
            autoComplete="email"
            placeholder="you@example.com"
            value={email}
            onChange={(e) => {
              setEmail(e.target.value);
              if (error) setError('');
            }}
            error={error}
            leftIcon={<Mail className="h-4 w-4" />}
            required
          />

          <Button type="submit" variant="primary" size="lg" fullWidth loading={loading}>
            Send reset link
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

export default ForgotPasswordPage;

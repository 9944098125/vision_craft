import { useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import { AlertCircle, CheckCircle2 } from 'lucide-react';
import { Button, Card, Spinner } from '@/components/ui';
import { resendVerificationRequest, verifyEmailRequest } from '@/services/authService';
import { setCurrentUser } from '@/store/slices/authSlice';

export function VerifyEmailPage() {
  const [searchParams] = useSearchParams();
  const token = searchParams.get('token') || '';
  const dispatch = useDispatch();
  const { isAuthenticated } = useSelector((state) => state.auth);
  const lastAttemptedTokenRef = useRef('');

  const [status, setStatus] = useState(token ? 'verifying' : 'missing');
  const [message, setMessage] = useState('');
  const [resending, setResending] = useState(false);
  const [devToken, setDevToken] = useState('');

  useEffect(() => {
    if (!token || lastAttemptedTokenRef.current === token) return undefined;
    lastAttemptedTokenRef.current = token;
    let active = true;

    verifyEmailRequest({ token })
      .then((res) => {
        if (!active) return;
        setStatus('success');
        setMessage(res?.message || 'Your email has been verified.');
        if (res?.data?.user) {
          dispatch(setCurrentUser(res.data.user));
        }
      })
      .catch((err) => {
        if (!active) return;
        setStatus('error');
        setMessage(err?.message || 'Verification token is invalid or has expired.');
      });

    return () => {
      active = false;
    };
  }, [token, dispatch]);

  const handleResend = async () => {
    setResending(true);
    try {
      const res = await resendVerificationRequest();
      setMessage(res?.message || 'Verification request sent.');
      if (res?.data?.devVerificationToken) {
        setDevToken(res.data.devVerificationToken);
      }
    } catch (err) {
      setMessage(err?.message || 'Unable to resend verification email.');
    } finally {
      setResending(false);
    }
  };

  return (
    <Card className="p-6 text-center shadow-[var(--shadow-md)] sm:p-8">
      {status === 'verifying' && (
        <div className="space-y-4 py-6">
          <Spinner size="lg" tone="accent" label="Verifying email" />
          <h1 className="vc-font-display text-3xl text-[var(--color-ink)]">Verifying email…</h1>
        </div>
      )}

      {status === 'success' && (
        <div className="space-y-4">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[var(--color-success-bg)] text-[var(--color-success)]">
            <CheckCircle2 className="h-6 w-6" aria-hidden="true" />
          </div>
          <h1 className="vc-font-display text-4xl text-[var(--color-ink)]">Email verified</h1>
          <p className="text-sm text-[var(--color-muted)]">{message}</p>
          <Link to={isAuthenticated ? '/dashboard' : '/login'} className="block pt-2">
            <Button variant="primary" size="lg" fullWidth>
              {isAuthenticated ? 'Go to dashboard' : 'Sign in'}
            </Button>
          </Link>
        </div>
      )}

      {(status === 'error' || status === 'missing') && (
        <div className="space-y-4">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[var(--color-error-bg)] text-[var(--color-error)]">
            <AlertCircle className="h-6 w-6" aria-hidden="true" />
          </div>
          <h1 className="vc-font-display text-4xl text-[var(--color-ink)]">
            {status === 'missing' ? 'Missing token' : 'Verification failed'}
          </h1>
          <p className="text-sm text-[var(--color-muted)]">
            {message || 'No verification token was provided in the link.'}
          </p>

          {devToken && (
            <Link
              to={`/verify-email?token=${encodeURIComponent(devToken)}`}
              className="block text-xs font-bold text-[var(--color-accent)] underline"
            >
              Verify with new dev token &rarr;
            </Link>
          )}

          {isAuthenticated ? (
            <Button variant="primary" fullWidth loading={resending} onClick={handleResend}>
              Resend verification email
            </Button>
          ) : (
            <Link to="/login" className="block">
              <Button variant="primary" fullWidth>
                Back to sign in
              </Button>
            </Link>
          )}
        </div>
      )}
    </Card>
  );
}

export default VerifyEmailPage;

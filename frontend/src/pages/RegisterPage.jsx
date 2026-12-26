import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import { Eye, EyeOff, Lock, Mail, User } from 'lucide-react';
import { Button, Card, Checkbox, IconButton, Input, Progress } from '@/components/ui';
import { useNotification } from '@/hooks/useNotification';
import { registerUser } from '@/store/slices/authSlice';

function evaluatePasswordStrength(password) {
  let score = 0;
  if (password.length >= 8) score += 25;
  if (/[A-Za-z]/.test(password)) score += 25;
  if (/\d/.test(password)) score += 25;
  if (/[^A-Za-z0-9]/.test(password)) score += 25;
  if (score === 0) return { score: 0, label: 'Enter a password', tone: 'warning' };
  if (score <= 25) return { score, label: 'Weak', tone: 'warning' };
  if (score <= 50) return { score, label: 'Fair', tone: 'warning' };
  if (score <= 75) return { score, label: 'Good', tone: 'accent' };
  return { score, label: 'Strong', tone: 'success' };
}

export function RegisterPage() {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');

  const dispatch = useDispatch();
  const navigate = useNavigate();
  const notification = useNotification();
  const { loading } = useSelector((state) => state.auth);

  const strength = useMemo(() => evaluatePasswordStrength(password), [password]);

  const validate = () => {
    const nextErrors = {};
    if (!name.trim() || name.trim().length < 2) {
      nextErrors.name = 'Please enter your name (at least 2 characters).';
    }
    if (!email.trim()) {
      nextErrors.email = 'Please enter your email address.';
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      nextErrors.email = 'Please enter a valid email address.';
    }
    if (password.length < 8) {
      nextErrors.password = 'Use at least 8 characters for your password.';
    } else if (!/[A-Za-z]/.test(password) || !/\d/.test(password)) {
      nextErrors.password = 'Include at least one letter and one number.';
    }
    if (confirmPassword !== password) {
      nextErrors.confirmPassword = 'Passwords do not match.';
    }
    if (!acceptedTerms) {
      nextErrors.terms = 'Please accept the terms to continue.';
    }
    setErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setFormError('');
    if (!validate()) return;

    const result = await dispatch(
      registerUser({
        name: name.trim(),
        email: email.trim().toLowerCase(),
        password,
        confirmPassword,
      })
    );

    if (registerUser.fulfilled.match(result)) {
      notification.success('Your VisionCraft studio is ready.', 'Account created');
      navigate('/dashboard', { replace: true });
      return;
    }

    const errPayload = result.payload;
    if (Array.isArray(errPayload?.errors) && errPayload.errors.length > 0) {
      const mapped = {};
      for (const item of errPayload.errors) {
        if (item.field) mapped[item.field] = item.message;
      }
      setErrors(mapped);
    }
    setFormError(errPayload?.message || 'Unable to create your account.');
  };

  return (
    <Card className="p-6 shadow-[var(--shadow-md)] sm:p-8">
      <div className="mb-6">
        <h1 className="vc-font-display text-4xl leading-tight text-[var(--color-ink)]">
          Start your studio
        </h1>
        <p className="mt-1.5 text-sm text-[var(--color-muted)]">
          Create your VisionCraft account and shape your first vision board.
        </p>
      </div>

      {formError && (
        <div
          role="alert"
          className="mb-5 rounded-[var(--radius-lg)] border border-[var(--color-error-border)] bg-[var(--color-error-bg)] px-3.5 py-2.5 text-xs leading-relaxed text-[var(--color-error)]"
        >
          {formError}
        </div>
      )}

      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        <Input
          label="Full name"
          type="text"
          name="name"
          autoComplete="name"
          placeholder="Maya Patel"
          value={name}
          onChange={(e) => {
            setName(e.target.value);
            if (errors.name) setErrors((prev) => ({ ...prev, name: '' }));
          }}
          error={errors.name}
          leftIcon={<User className="h-4 w-4" />}
          required
        />

        <Input
          label="Email address"
          type="email"
          name="email"
          autoComplete="email"
          placeholder="you@example.com"
          value={email}
          onChange={(e) => {
            setEmail(e.target.value);
            if (errors.email) setErrors((prev) => ({ ...prev, email: '' }));
          }}
          error={errors.email}
          leftIcon={<Mail className="h-4 w-4" />}
          required
        />

        <div className="space-y-2">
          <Input
            label="Password"
            type={showPassword ? 'text' : 'password'}
            name="password"
            autoComplete="new-password"
            placeholder="At least 8 chars, letter & number"
            value={password}
            onChange={(e) => {
              setPassword(e.target.value);
              if (errors.password) setErrors((prev) => ({ ...prev, password: '' }));
            }}
            error={errors.password}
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
          {password && (
            <Progress
              value={strength.score}
              tone={strength.tone}
              size="sm"
              label={`Strength: ${strength.label}`}
            />
          )}
        </div>

        <Input
          label="Confirm password"
          type={showConfirmPassword ? 'text' : 'password'}
          name="confirmPassword"
          autoComplete="new-password"
          placeholder="Re-enter your password"
          value={confirmPassword}
          onChange={(e) => {
            setConfirmPassword(e.target.value);
            if (errors.confirmPassword) setErrors((prev) => ({ ...prev, confirmPassword: '' }));
          }}
          error={errors.confirmPassword}
          leftIcon={<Lock className="h-4 w-4" />}
          rightElement={
            <IconButton
              label={showConfirmPassword ? 'Hide confirm password' : 'Show confirm password'}
              size="sm"
              onClick={() => setShowConfirmPassword((prev) => !prev)}
            >
              {showConfirmPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </IconButton>
          }
          required
        />

        <Checkbox
          label="I agree to keep my boards thoughtful and respect community guidelines."
          checked={acceptedTerms}
          onChange={(e) => {
            setAcceptedTerms(e.target.checked);
            if (errors.terms) setErrors((prev) => ({ ...prev, terms: '' }));
          }}
          error={errors.terms}
        />

        <Button type="submit" variant="primary" size="lg" fullWidth loading={loading}>
          Create account
        </Button>
      </form>

      <div className="mt-5 border-t border-[var(--color-border)] pt-5">
        <p className="text-center text-xs text-[var(--color-muted)]">
          Already have an account?{' '}
          <Link to="/login" className="font-bold text-[var(--color-ink)] hover:underline">
            Sign in
          </Link>
        </p>
      </div>
    </Card>
  );
}

export default RegisterPage;

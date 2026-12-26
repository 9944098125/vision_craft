import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import { Eye, EyeOff, Lock, Mail } from 'lucide-react';
import { Button, Card, Checkbox, IconButton, Input } from '@/components/ui';
import { useNotification } from '@/hooks/useNotification';
import { loginUser } from '@/store/slices/authSlice';

export function LoginPage() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [rememberMe, setRememberMe] = useState(true);
  const [showPassword, setShowPassword] = useState(false);
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');

  const dispatch = useDispatch();
  const navigate = useNavigate();
  const location = useLocation();
  const notification = useNotification();
  const { loading } = useSelector((state) => state.auth);

  const destination = location.state?.from?.pathname || '/dashboard';

  const validate = () => {
    const nextErrors = {};
    if (!email.trim()) {
      nextErrors.email = 'Please enter your email address.';
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      nextErrors.email = 'Please enter a valid email address.';
    }
    if (!password) {
      nextErrors.password = 'Please enter your password.';
    }
    setErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setFormError('');
    if (!validate()) return;

    const result = await dispatch(
      loginUser({
        email: email.trim().toLowerCase(),
        password,
        rememberMe,
      })
    );

    if (loginUser.fulfilled.match(result)) {
      notification.success(`Welcome back, ${result.payload.user.name}.`, 'Signed in');
      navigate(destination, { replace: true });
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
    setFormError(errPayload?.message || 'Invalid email or password.');
  };

  return (
    <Card className="p-6 shadow-[var(--shadow-md)] sm:p-8">
      <div className="mb-6">
        <h1 className="vc-font-display text-4xl leading-tight text-[var(--color-ink)]">
          Welcome back
        </h1>
        <p className="mt-1.5 text-sm text-[var(--color-muted)]">
          Sign in to return to your vision boards and saved inspirations.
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

        <Input
          label="Password"
          type={showPassword ? 'text' : 'password'}
          name="password"
          autoComplete="current-password"
          placeholder="Enter your password"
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

        <div className="flex items-center justify-between gap-2 pt-1">
          <Checkbox
            label="Remember me"
            checked={rememberMe}
            onChange={(e) => setRememberMe(e.target.checked)}
          />
          <Link
            to="/forgot-password"
            className="vc-focus-ring rounded text-xs font-medium text-[var(--color-accent)] hover:underline"
          >
            Forgot password?
          </Link>
        </div>

        <Button type="submit" variant="primary" size="lg" fullWidth loading={loading}>
          Sign in
        </Button>
      </form>

      <div className="mt-5 border-t border-[var(--color-border)] pt-5">
        <p className="text-center text-xs text-[var(--color-muted)]">
          New to VisionCraft?{' '}
          <Link to="/register" className="font-bold text-[var(--color-ink)] hover:underline">
            Create an account
          </Link>
        </p>
      </div>
    </Card>
  );
}

export default LoginPage;

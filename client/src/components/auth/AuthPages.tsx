import { useState, type FormEvent } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { ContactXLogo } from '@/components/layout/Sidebar';
import { Button } from '@/components/ui/Button';
import { useAuth } from '@/context/AuthContext';
import { getApiErrorMessage, getApiFieldErrors, requestPasswordReset, resetPassword } from '@/lib/api';

const INPUT_CLASS =
  'h-9 w-full rounded-[6px] border border-[#E4E4E7] bg-white px-3 text-[13.5px] text-[#18181B] placeholder:text-[#A1A1AA] transition-colors duration-150 hover:border-[#D4D4D8] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB]/30 focus-visible:border-[#2563EB]';

function AuthShell({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-[#F9FAFB] px-4 py-10">
      <div className="w-full max-w-[400px]">
        <div className="mb-6 flex justify-center">
          <ContactXLogo />
        </div>
        <div className="rounded-[8px] border border-[#E4E4E7] bg-white p-6 sm:p-7">
          <h1 className="text-[20px] font-semibold tracking-[-0.015em] text-[#18181B]">
            {title}
          </h1>
          <p className="mt-1 text-[13.5px] text-[#71717A]">{subtitle}</p>
          <div className="mt-5">{children}</div>
        </div>
      </div>
    </div>
  );
}

export function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await login(email, password);
      navigate('/contacts', { replace: true });
    } catch (err) {
      setError(getApiErrorMessage(err, 'Invalid email or password.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthShell
      title="Sign in to ContactX"
      subtitle="Access your private contact directory and reminders."
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {error && (
          <div
            role="alert"
            className="rounded-[6px] border border-[#FECACA] bg-[#FEF2F2] px-3 py-2 text-[13px] text-[#DC2626]"
          >
            {error}
          </div>
        )}

        <div>
          <label
            htmlFor="login-email"
            className="mb-1.5 block text-[12px] font-medium text-[#3F3F46]"
          >
            Email address
          </label>
          <input
            id="login-email"
            type="email"
            required
            autoComplete="email"
            placeholder="you@company.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className={INPUT_CLASS}
          />
        </div>

        <div>
          <div className="mb-1.5 flex items-center justify-between">
            <label
              htmlFor="login-password"
              className="block text-[12px] font-medium text-[#3F3F46]"
            >
              Password
            </label>
            <Link
              to="/forgot-password"
              className="text-[12px] font-medium text-[#2563EB] hover:underline"
            >
              Forgot password?
            </Link>
          </div>
          <input
            id="login-password"
            type="password"
            required
            autoComplete="current-password"
            placeholder="••••••••"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className={INPUT_CLASS}
          />
        </div>

        <Button
          type="submit"
          variant="primary"
          className="w-full"
          disabled={submitting}
        >
          {submitting ? 'Signing in...' : 'Sign in'}
        </Button>
      </form>

      <p className="mt-5 border-t border-[#E4E4E7] pt-4 text-center text-[13px] text-[#71717A]">
        New to ContactX?{' '}
        <Link
          to="/register"
          className="font-medium text-[#2563EB] hover:underline"
        >
          Create an account
        </Link>
      </p>
    </AuthShell>
  );
}

export function RegisterPage() {
  const { register } = useAuth();
  const navigate = useNavigate();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setFieldErrors({});
    setSubmitting(true);
    try {
      await register(name, email, password);
      navigate('/contacts', { replace: true });
    } catch (err) {
      setFieldErrors(getApiFieldErrors(err));
      setError(getApiErrorMessage(err, 'Unable to create account.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthShell
      title="Create your ContactX account"
      subtitle="Your contacts, groups, and reminders stay isolated to your workspace."
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {error && (
          <div
            role="alert"
            className="rounded-[6px] border border-[#FECACA] bg-[#FEF2F2] px-3 py-2 text-[13px] text-[#DC2626]"
          >
            {error}
          </div>
        )}

        <div>
          <label
            htmlFor="reg-name"
            className="mb-1.5 block text-[12px] font-medium text-[#3F3F46]"
          >
            Full name
          </label>
          <input
            id="reg-name"
            type="text"
            required
            autoComplete="name"
            placeholder="Alex Morgan"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className={INPUT_CLASS}
          />
          {fieldErrors.name && (
            <p className="mt-1 text-[12px] text-[#DC2626]">{fieldErrors.name}</p>
          )}
        </div>

        <div>
          <label
            htmlFor="reg-email"
            className="mb-1.5 block text-[12px] font-medium text-[#3F3F46]"
          >
            Work email
          </label>
          <input
            id="reg-email"
            type="email"
            required
            autoComplete="email"
            placeholder="alex@company.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className={INPUT_CLASS}
          />
          {fieldErrors.email && (
            <p className="mt-1 text-[12px] text-[#DC2626]">{fieldErrors.email}</p>
          )}
        </div>

        <div>
          <label
            htmlFor="reg-password"
            className="mb-1.5 block text-[12px] font-medium text-[#3F3F46]"
          >
            Password
          </label>
          <input
            id="reg-password"
            type="password"
            required
            minLength={8}
            autoComplete="new-password"
            placeholder="Minimum 8 characters"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className={INPUT_CLASS}
          />
          {fieldErrors.password && (
            <p className="mt-1 text-[12px] text-[#DC2626]">
              {fieldErrors.password}
            </p>
          )}
        </div>

        <Button
          type="submit"
          variant="primary"
          className="w-full"
          disabled={submitting}
        >
          {submitting ? 'Creating account...' : 'Create account'}
        </Button>
      </form>

      <p className="mt-5 border-t border-[#E4E4E7] pt-4 text-center text-[13px] text-[#71717A]">
        Already have an account?{' '}
        <Link to="/login" className="font-medium text-[#2563EB] hover:underline">
          Sign in
        </Link>
      </p>
    </AuthShell>
  );
}

export function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [resetToken, setResetToken] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setStatusMessage(null);
    setSubmitting(true);
    try {
      const res = await requestPasswordReset(email);
      setStatusMessage(res.message);
      setResetToken(res.resetToken ?? null);
    } catch (err) {
      setError(getApiErrorMessage(err, 'Unable to process request.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthShell
      title="Reset your password"
      subtitle="Enter your account email to generate a password reset link."
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {error && (
          <div
            role="alert"
            className="rounded-[6px] border border-[#FECACA] bg-[#FEF2F2] px-3 py-2 text-[13px] text-[#DC2626]"
          >
            {error}
          </div>
        )}
        {statusMessage && (
          <div className="rounded-[6px] border border-[#E4E4E7] bg-[#F9FAFB] px-3 py-2.5 text-[13px] text-[#18181B]">
            <p>{statusMessage}</p>
            {resetToken && (
              <Link
                to={`/reset-password?token=${encodeURIComponent(resetToken)}`}
                className="mt-2 inline-block font-medium text-[#2563EB] hover:underline"
              >
                Continue to reset password →
              </Link>
            )}
          </div>
        )}

        <div>
          <label
            htmlFor="forgot-email"
            className="mb-1.5 block text-[12px] font-medium text-[#3F3F46]"
          >
            Email address
          </label>
          <input
            id="forgot-email"
            type="email"
            required
            placeholder="you@company.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className={INPUT_CLASS}
          />
        </div>

        <Button
          type="submit"
          variant="primary"
          className="w-full"
          disabled={submitting}
        >
          {submitting ? 'Generating reset link...' : 'Send reset link'}
        </Button>
      </form>

      <p className="mt-5 border-t border-[#E4E4E7] pt-4 text-center text-[13px] text-[#71717A]">
        <Link to="/login" className="font-medium text-[#2563EB] hover:underline">
          Back to sign in
        </Link>
      </p>
    </AuthShell>
  );
}

export function ResetPasswordPage() {
  const [searchParams] = useSearchParams();
  const { setUser } = useAuth();
  const navigate = useNavigate();
  const [token, setToken] = useState(searchParams.get('token') ?? '');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const user = await resetPassword({ token, password });
      setUser(user);
      navigate('/contacts', { replace: true });
    } catch (err) {
      setError(getApiErrorMessage(err, 'Unable to reset password.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthShell
      title="Choose a new password"
      subtitle="Enter your reset token and a new password."
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {error && (
          <div
            role="alert"
            className="rounded-[6px] border border-[#FECACA] bg-[#FEF2F2] px-3 py-2 text-[13px] text-[#DC2626]"
          >
            {error}
          </div>
        )}

        <div>
          <label
            htmlFor="reset-token"
            className="mb-1.5 block text-[12px] font-medium text-[#3F3F46]"
          >
            Reset token
          </label>
          <input
            id="reset-token"
            type="text"
            required
            value={token}
            onChange={(e) => setToken(e.target.value)}
            className={INPUT_CLASS}
          />
        </div>

        <div>
          <label
            htmlFor="reset-password"
            className="mb-1.5 block text-[12px] font-medium text-[#3F3F46]"
          >
            New password
          </label>
          <input
            id="reset-password"
            type="password"
            required
            minLength={8}
            placeholder="Minimum 8 characters"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className={INPUT_CLASS}
          />
        </div>

        <Button
          type="submit"
          variant="primary"
          className="w-full"
          disabled={submitting}
        >
          {submitting ? 'Updating password...' : 'Update password'}
        </Button>
      </form>
    </AuthShell>
  );
}

// Added by AI: Email OTP verification page wired to /api/auth/verify-email and resend
import { useState, type FormEvent } from 'react';
import { createFileRoute, Link, useNavigate } from '@tanstack/react-router';
import { AuthLayout } from '@/features/auth/AuthLayout';
import { useAuth } from '@/features/auth/AuthContext';
import { ApiError } from '@/services/api';

export const Route = createFileRoute('/verify-email')({
  validateSearch: (search: Record<string, unknown>) => ({
    email: typeof search.email === 'string' ? search.email : '',
  }),
  component: VerifyEmailPage,
});

function VerifyEmailPage() {
  const { email: initialEmail } = Route.useSearch();
  const { verifyEmail, resendOtp } = useAuth();
  const navigate = useNavigate();

  const [email, setEmail] = useState(initialEmail);
  const [otp, setOtp] = useState('');
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setMessage(null);
    setSubmitting(true);
    try {
      const res = await verifyEmail(email, otp.trim());
      setMessage(res.message);
      setTimeout(() => navigate({ to: '/login' }), 1000);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Verification failed.');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleResend() {
    setError(null);
    setMessage(null);
    try {
      const res = await resendOtp(email);
      setMessage(res.message);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not resend OTP.');
    }
  }

  return (
    <AuthLayout title="Verify your email" subtitle="Enter the 6-digit OTP we sent to your inbox.">
      <form onSubmit={handleSubmit} className="space-y-5">
        {error && (
          <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
            {error}
          </div>
        )}
        {message && (
          <div className="rounded-lg border border-teal/30 bg-teal-soft px-4 py-3 text-sm text-teal-dark">
            {message}
          </div>
        )}

        <div>
          <label htmlFor="email" className="block text-sm font-medium text-ink">
            Email address
          </label>
          <input
            id="email"
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="mt-1.5 w-full rounded-lg border border-line bg-paper px-3.5 py-2.5 text-sm text-ink focus:border-teal focus:bg-white focus:outline-none"
          />
        </div>

        <div>
          <label htmlFor="otp" className="block text-sm font-medium text-ink">
            6-digit OTP
          </label>
          <input
            id="otp"
            type="text"
            inputMode="numeric"
            required
            maxLength={6}
            value={otp}
            onChange={(e) => setOtp(e.target.value)}
            placeholder="123456"
            className="mt-1.5 w-full rounded-lg border border-line bg-paper px-3.5 py-2.5 text-center font-mono text-lg tracking-[0.4em] text-ink focus:border-teal focus:bg-white focus:outline-none"
          />
        </div>

        <button
          type="submit"
          disabled={submitting}
          className="w-full rounded-lg bg-teal px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-teal-dark disabled:opacity-60 transition-colors cursor-pointer"
        >
          {submitting ? 'Verifying...' : 'Verify email'}
        </button>

        <div className="flex items-center justify-between text-sm text-slate">
          <button
            type="button"
            onClick={handleResend}
            className="font-medium text-indigo hover:underline cursor-pointer"
          >
            Resend OTP
          </button>
          <Link to="/login" className="font-medium text-teal hover:underline">
            Back to sign in
          </Link>
        </div>
      </form>
    </AuthLayout>
  );
}

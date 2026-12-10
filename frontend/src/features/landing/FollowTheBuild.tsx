// Revamped dark obsidian CTA banner wired to /register, /login, and /dashboard
import { Link } from '@tanstack/react-router';
import { useAuth } from '@/features/auth/AuthContext';

export function FollowTheBuild() {
  const { user } = useAuth();

  return (
    <section className="dark-surface relative overflow-hidden bg-editor text-white">
      <div
        className="pointer-events-none absolute -top-24 right-0 h-80 w-80 rounded-full opacity-25 blur-3xl"
        style={{ background: 'radial-gradient(circle, #4B0082 0%, transparent 70%)' }}
      />
      <div
        className="pointer-events-none absolute -bottom-24 left-0 h-80 w-80 rounded-full opacity-25 blur-3xl"
        style={{ background: 'radial-gradient(circle, #008080 0%, transparent 70%)' }}
      />

      <div className="relative z-10 mx-auto max-w-6xl px-4 py-20 sm:px-5 sm:py-24">
        <h2 className="max-w-xl text-balance text-3xl font-bold tracking-tight sm:text-5xl">
          Start coding in seconds.
        </h2>
        <p className="mt-4 max-w-xl text-base sm:text-lg leading-relaxed text-slate-300">
          Create a free account to launch your first React, Angular, Express, or Next.js workspace
          with live previews and 1-click GitHub sync.
        </p>
        <div className="mt-8 flex flex-wrap gap-3">
          {user ? (
            <Link
              to="/dashboard"
              className="inline-flex items-center justify-center rounded-lg bg-teal px-6 py-3 text-sm font-semibold text-white hover:bg-teal-dark transition-colors"
            >
              Open Your Workspaces →
            </Link>
          ) : (
            <>
              <Link
                to="/register"
                className="inline-flex items-center justify-center rounded-lg bg-teal px-6 py-3 text-sm font-semibold text-white hover:bg-teal-dark transition-colors"
              >
                Create Free Account →
              </Link>
              <Link
                to="/login"
                className="inline-flex items-center justify-center rounded-lg border border-white/20 px-6 py-3 text-sm font-semibold text-white hover:border-teal-soft hover:text-teal-soft transition-colors"
              >
                Sign in
              </Link>
            </>
          )}
        </div>
      </div>
    </section>
  );
}

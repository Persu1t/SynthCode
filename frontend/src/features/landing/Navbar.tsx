// Wired landing Navbar with Auth state and shadcn Button links to /login, /register, and /dashboard
import { Link } from '@tanstack/react-router';
import { Logo } from '@/components/Logo';
import { StatusPill } from '@/components/StatusPill';
import { buttonVariants } from '@/components/ui/button';
import { useAuth } from '@/features/auth/AuthContext';

export function Navbar() {
  const { user } = useAuth();

  return (
    <header className="sticky top-0 z-30 border-b border-line/70 bg-white/90 backdrop-blur">
      <div className="mx-auto flex max-w-6xl items-center justify-between px-5 py-4">
        <Link to="/" aria-label="SynthCode home">
          <Logo />
        </Link>
        <nav aria-label="Primary" className="flex items-center gap-3 sm:gap-5 text-sm">
          <a href="#features" className="hidden text-slate hover:text-ink transition-colors md:inline">
            Features
          </a>
          <a href="#how-it-works" className="hidden text-slate hover:text-ink transition-colors md:inline">
            How it works
          </a>
          <div className="hidden sm:block">
            <StatusPill />
          </div>
          {user ? (
            <Link to="/dashboard" className={buttonVariants({ size: 'sm' })}>
              Open Dashboard
            </Link>
          ) : (
            <div className="flex items-center gap-2">
              <Link to="/login" className={buttonVariants({ variant: 'ghost', size: 'sm' })}>
                Sign in
              </Link>
              <Link to="/register" className={buttonVariants({ size: 'sm' })}>
                Get Started
              </Link>
            </div>
          )}
        </nav>
      </div>
    </header>
  );
}

// Clean responsive footer for SynthCode Cloud IDE
import { Link } from '@tanstack/react-router';
import { Logo } from '@/components/Logo';

export function Footer() {
  return (
    <footer className="border-t border-line bg-white">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-4 py-8 text-sm text-slate sm:px-5">
        <div className="flex items-center gap-3">
          <Logo className="text-ink" />
          <span className="hidden sm:inline">· Browser-based Cloud IDE</span>
        </div>
        <div className="flex items-center gap-5">
          <Link to="/login" className="hover:text-teal transition-colors">
            Sign in
          </Link>
          <Link to="/register" className="hover:text-teal transition-colors">
            Register
          </Link>
          <Link to="/dashboard" className="hover:text-teal transition-colors">
            Dashboard
          </Link>
        </div>
      </div>
    </footer>
  );
}

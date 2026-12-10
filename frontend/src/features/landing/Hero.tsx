// Wired Hero CTAs to /register, /login, and /dashboard with Muse/Kiro-inspired styling
import { Link } from '@tanstack/react-router';
import { Terminal } from 'lucide-react';
import { buttonVariants } from '@/components/ui/button';
import { Badge } from '@/components/ui/card';
import { useAuth } from '@/features/auth/AuthContext';
import { EditorDemo } from './EditorDemo';

export function Hero() {
  const { user } = useAuth();

  return (
    <section className="mx-auto max-w-6xl px-4 pb-20 pt-8 sm:px-5 sm:pb-24 sm:pt-14">
      {/* Updated Hero badge & copy for Cloud IDE v1 (without AI placeholder) */}
      <Badge variant="indigo" className="mb-5">
        <Terminal className="h-3.5 w-3.5" />
        Browser-Based Cloud IDE · WebContainers &amp; GitHub
      </Badge>

      <h1 className="text-[clamp(2.1rem,6.2vw,4.75rem)] font-bold leading-[1.04] tracking-tight text-ink">
        <span className="block text-balance">Spin up. Code live.</span>
        <span className="block text-balance text-brand-gradient">Push straight to GitHub.</span>
      </h1>
      <p className="mt-5 max-w-xl text-base sm:text-lg leading-relaxed text-slate">
        A fast in-browser code editor powered by Monaco and WebContainers — launch React, Angular,
        Node/Express, or Next.js templates, upload local `.zip` projects, run live dev servers, and
        push commits directly to GitHub.
      </p>
      <div className="mt-8 flex flex-wrap gap-3">
        {user ? (
          <Link to="/dashboard" className={buttonVariants({ size: 'lg' })}>
            Open Your Workspaces →
          </Link>
        ) : (
          <>
            <Link to="/register" className={buttonVariants({ size: 'lg' })}>
              Start Coding Free →
            </Link>
            <Link to="/login" className={buttonVariants({ variant: 'outline', size: 'lg' })}>
              Sign in
            </Link>
          </>
        )}
      </div>

      <div className="mt-12">
        <EditorDemo />
        <p className="mt-3 text-sm text-slate">
          Interactive preview — sign in to launch the full Dark Obsidian Monaco IDE with Fira Code.
        </p>
      </div>
    </section>
  );
}

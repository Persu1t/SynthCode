// Added by AI: Wired Hero CTAs to /register, /login, and /dashboard with Muse/Kiro-inspired styling
import { Link } from '@tanstack/react-router';
import { Sparkles } from 'lucide-react';
import { buttonVariants } from '@/components/ui/button';
import { Badge } from '@/components/ui/card';
import { useAuth } from '@/features/auth/AuthContext';
import { EditorDemo } from './EditorDemo';

export function Hero() {
  const { user } = useAuth();

  return (
    <section className="mx-auto max-w-6xl px-5 pb-24 pt-10 sm:pt-14">
      <Badge variant="indigo" className="mb-5">
        <Sparkles className="h-3.5 w-3.5" />
        AI-Native Code Editor · Powered by Gemini
      </Badge>

      <h1 className="text-[clamp(2.4rem,6.2vw,4.75rem)] font-bold leading-[1.02] tracking-tight text-ink">
        <span className="block text-balance">Write the first half.</span>
        <span className="block text-balance text-brand-gradient">SynthCode writes the rest.</span>
      </h1>
      <p className="mt-5 max-w-xl text-lg leading-relaxed text-slate">
        An AI-native code editor that completes, explains and refactors code using the context of
        your whole project — from React &amp; MERN templates to local `.zip` uploads.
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

// Muse Code / Kiro-inspired split-pane Auth layout (Crisp White + Deep Teal/Electric Indigo showcase)
import type { ReactNode } from 'react';
import { Link } from '@tanstack/react-router';
import { GitBranch, Terminal, Layers } from 'lucide-react';
import { Logo } from '@/components/Logo';

interface AuthLayoutProps {
  title: string;
  subtitle: string;
  children: ReactNode;
}

export function AuthLayout({ title, subtitle, children }: AuthLayoutProps) {
  return (
    <div className="min-h-screen grid lg:grid-cols-2 bg-panel text-ink">
      {/* Left: Crisp White form panel */}
      <div className="flex flex-col justify-between px-6 py-8 sm:px-12 lg:px-16">
        <div className="flex items-center justify-between">
          <Link to="/" className="inline-flex items-center gap-2.5 font-semibold text-ink">
            <Logo />
          </Link>
          <Link to="/" className="text-sm font-medium text-slate hover:text-teal transition-colors">
            ← Back home
          </Link>
        </div>

        <div className="mx-auto w-full max-w-md py-12">
          <h1 className="text-3xl font-bold tracking-tight text-ink">{title}</h1>
          <p className="mt-2 text-sm text-slate">{subtitle}</p>
          <div className="mt-8">{children}</div>
        </div>

        <p className="text-xs text-slate">© {new Date().getFullYear()} SynthCode · Cloud IDE workspace</p>
      </div>

      {/* Right: Dark Obsidian + Deep Teal / Electric Indigo showcase panel */}
      <div className="hidden lg:flex flex-col justify-between bg-editor text-white p-12 relative overflow-hidden dark-surface">
        <div
          className="pointer-events-none absolute -top-24 -right-24 h-96 w-96 rounded-full opacity-25 blur-3xl"
          style={{ background: 'radial-gradient(circle, #4B0082 0%, transparent 70%)' }}
        />
        <div
          className="pointer-events-none absolute -bottom-24 -left-24 h-96 w-96 rounded-full opacity-25 blur-3xl"
          style={{ background: 'radial-gradient(circle, #008080 0%, transparent 70%)' }}
        />

        <div className="relative z-10 inline-flex w-fit items-center gap-2 rounded-full border border-white/10 bg-white/5 px-3.5 py-1.5 text-xs font-medium text-indigo-bright">
          <GitBranch className="h-3.5 w-3.5" />
          WebContainers + 1-Click GitHub Sync
        </div>

        <div className="relative z-10 space-y-6 max-w-lg">
          <h2 className="text-4xl font-bold leading-tight">
            Ship faster in a cloud editor built for{' '}
            <span className="text-teal-soft">instant dev workflows</span>.
          </h2>
          <p className="text-sm leading-relaxed text-slate-300">
            Spin up React, Angular, Node/Express, or Next.js templates in one click — or upload any
            local project `.zip`, run live previews, and push directly to GitHub.
          </p>

          <div className="grid gap-3 pt-2">
            <div className="flex items-start gap-3 rounded-xl border border-white/10 bg-editor-raised/80 p-4">
              <Layers className="mt-0.5 h-5 w-5 text-teal shrink-0" />
              <div>
                <p className="text-sm font-semibold">Instant Starter Templates</p>
                <p className="text-xs text-slate-400">Frontend, Backend, and Fullstack scaffolds ready in seconds.</p>
              </div>
            </div>
            <div className="flex items-start gap-3 rounded-xl border border-white/10 bg-editor-raised/80 p-4">
              <Terminal className="mt-0.5 h-5 w-5 text-indigo-bright shrink-0" />
              <div>
                <p className="text-sm font-semibold">Fira Code + Monaco + xterm.js</p>
                <p className="text-xs text-slate-400">Dark obsidian IDE with real in-browser Node.js &amp; live preview.</p>
              </div>
            </div>
          </div>
        </div>

        <div className="relative z-10 font-mono text-xs text-slate-400">
          synthcode://workspace · Ctrl+S to save · Ctrl+` Terminal
        </div>
      </div>
    </div>
  );
}

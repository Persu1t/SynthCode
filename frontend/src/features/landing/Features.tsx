// Revamped Features section showcasing real SynthCode v1 capabilities (no AI placeholders)
import { FolderGit2, Layers, Terminal, Code2 } from 'lucide-react';

const features = [
  {
    icon: Layers,
    title: 'Instant starter templates & ZIP upload',
    body: 'Launch React, Angular, Node.js + Express + MongoDB, or Next.js workspaces in one click — or upload any local project .zip archive.',
  },
  {
    icon: Terminal,
    title: 'Real in-browser Node.js & Live Preview',
    body: 'Powered by WebContainers and xterm.js. Run npm install, start dev servers, and preview your app live without leaving the browser.',
  },
  {
    icon: Code2,
    title: 'VS Code-grade editing with Fira Code',
    body: 'Multi-tab Monaco Editor with full nested file & folder CRUD, cross-file IntelliSense, import path autocomplete, and local .env support.',
  },
  {
    icon: FolderGit2,
    title: '1-click GitHub OAuth, Push, Pull & Diffs',
    body: 'Push any template or uploaded project to a new GitHub repo, create branches, pull latest changes, and inspect side-by-side diffs.',
  },
];

export function Features() {
  return (
    <section id="features" className="border-t border-line bg-white">
      <div className="mx-auto grid max-w-6xl gap-12 px-4 py-20 sm:px-5 sm:py-24 lg:grid-cols-[5fr_7fr]">
        <div>
          <p className="font-mono text-xs font-semibold uppercase tracking-wider text-teal">
            Built for real development
          </p>
          <h2 className="mt-3 max-w-md text-balance text-3xl font-bold tracking-tight text-ink sm:text-4xl">
            Everything you need to code, run, and ship in the browser
          </h2>
          <p className="mt-4 max-w-md leading-relaxed text-slate">
            No local setup, no heavy installs. Open a workspace on desktop and go from starter
            template to a live GitHub repository in minutes.
          </p>
        </div>

        <dl className="divide-y divide-line">
          {features.map((feature) => {
            const Icon = feature.icon;
            return (
              <div
                key={feature.title}
                className="grid gap-3 py-7 first:pt-0 sm:grid-cols-[2.5rem_1fr] sm:gap-5"
              >
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-teal-soft text-teal">
                  <Icon className="h-5 w-5" />
                </div>
                <div>
                  <dt className="text-lg font-bold leading-snug text-ink">{feature.title}</dt>
                  <dd className="mt-1.5 leading-relaxed text-slate">{feature.body}</dd>
                </div>
              </div>
            );
          })}
        </dl>
      </div>
    </section>
  );
}

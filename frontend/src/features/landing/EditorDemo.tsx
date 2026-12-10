import { useState } from 'react';
import { FileCode2, GitBranch, Play, Terminal as TerminalIcon } from 'lucide-react';
import { highlight, type TokenType } from './highlight';

const TOKEN_CLASS: Record<TokenType, string> = {
  comment: 'text-code-comment',
  string: 'text-code-string',
  number: 'text-code-number',
  keyword: 'text-code-keyword',
  type: 'text-code-type',
  fn: 'text-code-fn',
  plain: '',
};

const WORKSPACE_TABS = [
  {
    id: 'react',
    project: 'react-vite-ts',
    branch: 'main',
    file: 'src/App.tsx',
    terminalCmd: 'npm run dev',
    terminalOut: 'VITE v6.4.6  ready in 312 ms  →  Live Preview active',
    code: [
      "import { useState } from 'react';",
      '',
      'export default function App() {',
      '  const [count, setCount] = useState(0);',
      '',
      '  return (',
      '    <main className="p-8">',
      '      <h1>Hello from SynthCode</h1>',
      '      <button onClick={() => setCount(c => c + 1)}>',
      '        Clicked {count} times',
      '      </button>',
      '    </main>',
      '  );',
      '}',
    ],
  },
  {
    id: 'express',
    project: 'express-mongo-api',
    branch: 'feat/health-api',
    file: 'src/index.ts',
    terminalCmd: 'npm run dev',
    terminalOut: 'MongoDB connected  →  Server running on http://localhost:5000',
    code: [
      "import express from 'express';",
      "import { connectDB } from './db.js';",
      '',
      'const app = express();',
      'app.use(express.json());',
      '',
      "app.get('/api/health', (_req, res) => {",
      "  res.json({ status: 'ok', service: 'express-api' });",
      '});',
      '',
      'connectDB().then(() => {',
      '  app.listen(5000, () => console.log("API ready on :5000"));',
      '});',
    ],
  },
  {
    id: 'nextjs',
    project: 'nextjs-fullstack',
    branch: 'main',
    file: 'app/api/hello/route.ts',
    terminalCmd: 'npm run dev',
    terminalOut: 'Next.js 14.2  ready in 640 ms  →  http://localhost:3000',
    code: [
      "import { NextResponse } from 'next/server';",
      '',
      'export async function GET() {',
      '  return NextResponse.json({',
      "    message: 'Hello from Next.js API route!',",
      '    timestamp: new Date().toISOString(),',
      '  });',
      '}',
    ],
  },
];

export function EditorDemo() {
  const [activeIndex, setActiveIndex] = useState(0);
  const current = WORKSPACE_TABS[activeIndex];

  return (
    <section
      aria-label="SynthCode Cloud IDE preview"
      className="dark-surface overflow-hidden rounded-xl border border-ink/25 bg-editor shadow-[0_30px_60px_-30px_rgba(22,34,45,0.55)]"
    >
      {/* Top IDE Chrome */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 bg-editor-raised px-4 py-2.5 text-xs">
        <div className="flex items-center gap-2 font-mono text-slate-300">
          <span className="font-semibold text-white">{current.project}</span>
          <span className="inline-flex items-center gap-1 rounded bg-white/5 px-2 py-0.5 text-[11px] text-teal-soft">
            <GitBranch className="h-3 w-3" />
            {current.branch}
          </span>
        </div>
        <div className="flex items-center gap-2">
          <span className="inline-flex items-center gap-1 rounded-md bg-emerald-600/20 px-2.5 py-1 text-[11px] font-semibold text-emerald-300">
            <Play className="h-3 w-3" />
            Running
          </span>
        </div>
      </div>

      {/* File Tabs */}
      <div
        role="group"
        aria-label="Template preview tabs"
        className="flex gap-1 overflow-x-auto border-b border-white/10 bg-editor-raised px-2 pt-2"
      >
        {WORKSPACE_TABS.map((item, i) => (
          <button
            key={item.id}
            type="button"
            aria-pressed={i === activeIndex}
            onClick={() => setActiveIndex(i)}
            className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-t-md border-t-2 px-3.5 py-2 font-mono text-xs transition-colors cursor-pointer ${
              i === activeIndex
                ? 'border-teal bg-editor text-white'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            <FileCode2 className="h-3.5 w-3.5 text-teal" />
            {item.file}
          </button>
        ))}
      </div>

      {/* Syntax-Highlighted Code View */}
      <div className="overflow-x-auto py-5 font-mono text-[13px] leading-[22px] text-editor-ink min-h-[320px]">
        {current.code.map((line, i) => (
          <div key={i} className="flex">
            <span className="w-12 shrink-0 select-none pr-4 text-right text-gutter">{i + 1}</span>
            <span className="whitespace-pre pr-6">
              {highlight(line).map((token, t) => (
                <span key={t} className={TOKEN_CLASS[token.type]}>
                  {token.text}
                </span>
              ))}
            </span>
          </div>
        ))}
      </div>

      {/* Bottom WebContainer Terminal Strip */}
      <div className="border-t border-white/10 bg-editor-raised px-4 py-3 font-mono text-xs">
        <div className="flex items-center gap-2 text-slate-400">
          <TerminalIcon className="h-3.5 w-3.5 text-teal" />
          <span className="text-teal-soft">~/{current.project}</span>
          <span className="text-slate-300">$ {current.terminalCmd}</span>
        </div>
        <p className="mt-1 text-emerald-300/90">{current.terminalOut}</p>
      </div>
    </section>
  );
}

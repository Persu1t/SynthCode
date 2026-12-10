// Revamped HowItWorks section reflecting the actual SynthCode workflow
const steps = [
  {
    title: 'Pick a template or upload a .zip',
    body: 'Choose a Frontend, Backend, or Fullstack starter scaffold — or upload an existing local project archive straight into your workspace.',
  },
  {
    title: 'Edit & run live in the browser',
    body: 'Write code in Monaco with Fira Code, add .env config safely, and click Run to install dependencies and launch your live preview.',
  },
  {
    title: 'Branch, diff & push to GitHub',
    body: 'Connect GitHub with 1-click OAuth, track modified files with side-by-side diffs, and push commits to a new repo or feature branch.',
  },
];

export function HowItWorks() {
  return (
    <section id="how-it-works" className="border-t border-line bg-paper">
      <div className="mx-auto max-w-6xl px-4 py-20 sm:px-5 sm:py-24">
        <p className="font-mono text-xs font-semibold uppercase tracking-wider text-indigo">
          Workflow
        </p>
        <h2 className="mt-2 text-3xl font-bold tracking-tight text-ink sm:text-4xl">How it works</h2>

        <ol className="mt-12 grid gap-10 md:grid-cols-3 md:gap-8">
          {steps.map((step, i) => (
            <li key={step.title} className="relative border-t-2 border-teal pt-6">
              <span
                aria-hidden="true"
                className="absolute -top-[7px] left-0 size-3 rounded-full bg-indigo"
              />
              <p className="font-mono text-xs font-semibold text-teal">STEP 0{i + 1}</p>
              <h3 className="mt-2 text-xl font-bold text-ink">{step.title}</h3>
              <p className="mt-3 max-w-xs text-sm leading-relaxed text-slate">{step.body}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

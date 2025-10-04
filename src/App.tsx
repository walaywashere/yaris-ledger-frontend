import { useMemo } from 'react';

const App = () => {
  const today = useMemo(() => new Date().toLocaleDateString('en-PH', { timeZone: 'Asia/Manila' }), []);

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      <header className="border-b border-slate-800 bg-slate-900/70">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-6">
          <div>
            <h1 className="text-2xl font-bold">Yaris Sales Ledger</h1>
            <p className="text-sm text-slate-400">Rewrite foundation — {today}</p>
          </div>
          <span className="rounded-lg border border-slate-700 px-3 py-1 text-xs text-slate-300">
            Phase 1 • Project Foundation
          </span>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-10">
        <section className="space-y-6">
          <article className="rounded-xl border border-slate-800 bg-slate-900/60 p-6 shadow-lg shadow-slate-950/50">
            <h2 className="text-lg font-semibold text-slate-100">Welcome</h2>
            <p className="mt-3 text-sm text-slate-400">
              The Phase 1 scaffold is ready. Tailwind, shadcn/ui, ESLint, Prettier, and semantic versioning
              are configured so later phases can focus on business logic, offline workflows, and Manila-aware
              data integrity.
            </p>
          </article>
        </section>
      </main>
    </div>
  );
};

export default App;
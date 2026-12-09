import { ChevronDown, ChevronUp, Code2 } from 'lucide-react';
import { useState } from 'react';

const PYTHON_EQUIVALENTS = [
  {
    step: '01. Load & Clean Schema',
    webSummary:
      'Strips whitespace, parses day-first dates, sorts chronologically, derives Pre-Covid / Covid-hit / Recovery flags.',
    pythonCode: `df.columns = df.columns.str.strip()
df = df.rename(columns={
    'Region': 'state', 'Date': 'date', 'Frequency': 'freq',
    'Estimated Unemployment Rate (%)': 'unemp_rate',
    'Estimated Employed': 'employed',
    'Estimated Labour Participation Rate (%)': 'lfpr', 'Area': 'area'
})
df['date'] = pd.to_datetime(df['date'].str.strip(), dayfirst=True)
df = df.sort_values(['state', 'area', 'date']).reset_index(drop=True)
df['period'] = np.where(df['date'] < '2020-04-01', 'Pre-Covid',
                 np.where(df['date'] < '2020-06-01', 'Covid-hit', 'Recovery'))`,
  },
  {
    step: '02. Data Quality & Coverage Guardrails',
    webSummary:
      'Checks nulls, duplicate state-area-date keys, missing months per region, 0.0% artifacts, and enforces >=500k base + balanced Pre/Covid coverage.',
    pythonCode: `coverage = df.groupby(['state', 'area']).size().unstack(fill_value=0)
missing = coverage[(coverage < 14).any(axis=1)]
zero_rows = df[df['unemp_rate'] == 0]
outliers = df[df['unemp_rate'] >= 50][['state', 'area', 'date', 'unemp_rate', 'employed']]`,
  },
  {
    step: '03. Employment-Weighted National Aggregation',
    webSummary:
      'Weights each state-area unemployment rate by its estimated employed workforce, with a toggle to compare against simple mean.',
    pythonCode: `def weighted_rate(g):
    return np.average(g['unemp_rate'], weights=g['employed'])

national = df.groupby('date').apply(weighted_rate).rename('weighted_rate').to_frame()
national['simple_rate'] = df.groupby('date')['unemp_rate'].mean()`,
  },
  {
    step: '04. Balanced-Panel Covid Impact & Heatmap',
    webSummary:
      'Computes employment change on balanced state-area pairs and ranks only eligible states for Pre vs Lockdown deltas.',
    pythonCode: `pre = df[df['period'] == 'Pre-Covid'].groupby('state')['unemp_rate'].mean()
lock = df[df['period'] == 'Covid-hit'].groupby('state')['unemp_rate'].mean()
change_pp = (lock - pre).dropna().sort_values(ascending=False)
pivot = df.pivot_table(index='state', columns='year_month', values='unemp_rate')`,
  },
];

export function HowBuiltSection() {
  const [open, setOpen] = useState(false);

  return (
    <section
      id="methodology"
      aria-label="How this project was built and Python equivalent"
      className="rounded-2xl border border-slate-200/90 bg-white shadow-sm dark:border-slate-800 dark:bg-[#111827]"
    >
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left transition-colors hover:bg-[#F7F8FC] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#5B5BF0] dark:hover:bg-slate-800/40"
      >
        <div className="flex items-center gap-3">
          <Code2 className="h-4 w-4 shrink-0 text-[#5B5BF0] dark:text-[#818CF8]" aria-hidden="true" />
          <div>
            <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
              How I Built This · Python &amp; pandas Equivalent
            </h2>
            <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-300">
              Maps this client-side TypeScript analytics engine directly to the CodeAlpha Task 2 Python notebook.
            </p>
          </div>
        </div>
        <span className="inline-flex items-center gap-1 text-xs font-medium text-[#5B5BF0] whitespace-nowrap shrink-0 dark:text-[#818CF8]">
          <span>{open ? 'Collapse' : 'View Python steps'}</span>
          {open ? (
            <ChevronUp className="h-4 w-4" aria-hidden="true" />
          ) : (
            <ChevronDown className="h-4 w-4" aria-hidden="true" />
          )}
        </span>
      </button>

      {open && (
        <div className="space-y-5 border-t border-slate-200 p-5 sm:p-6 dark:border-slate-800">
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
            {PYTHON_EQUIVALENTS.map((item) => (
              <div
                key={item.step}
                className="rounded-xl border border-slate-200 p-4 dark:border-slate-800"
              >
                <h3 className="text-xs font-semibold text-slate-900 dark:text-white">
                  {item.step}
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                  {item.webSummary}
                </p>
                <pre className="mt-3 overflow-x-auto rounded-lg bg-[#0B1020] p-3 font-mono-num text-[11px] leading-relaxed text-slate-100">
                  <code>{item.pythonCode}</code>
                </pre>
              </div>
            ))}
          </div>

          <div className="rounded-xl bg-[#F7F8FC] p-4 text-xs leading-relaxed text-slate-700 dark:bg-slate-800/50 dark:text-slate-300">
            <strong className="text-slate-900 dark:text-white">Local Setup (README): </strong>
            Clone the repository, install packages with{' '}
            <code className="font-mono-num text-[#5B5BF0] dark:text-[#818CF8]">npm install</code>,
            start the dev server with{' '}
            <code className="font-mono-num text-[#5B5BF0] dark:text-[#818CF8]">npm run dev</code>,
            or build for production via{' '}
            <code className="font-mono-num text-[#5B5BF0] dark:text-[#818CF8]">npm run build</code>.
            All computations execute locally in the browser with zero backend dependencies.
          </div>
        </div>
      )}
    </section>
  );
}

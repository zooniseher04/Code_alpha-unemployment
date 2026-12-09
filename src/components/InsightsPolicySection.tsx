import { PolicyInsight } from '../types/unemployment';

interface InsightsPolicySectionProps {
  insights: PolicyInsight[];
}

function getStatColorClass(id: string): string {
  if (id === 'shock-magnitude' || id === 'regional-shock-concentration') {
    return 'text-[#D9382E] dark:text-[#FF7A70]';
  }
  if (id === 'urban-vulnerability') {
    return 'text-[#6D28D9] dark:text-[#A78BFA]';
  }
  if (id === 'rural-rebound') {
    return 'text-[#0F766E] dark:text-[#2DD4BF]';
  }
  return 'text-[#5B5BF0] dark:text-[#818CF8]';
}

export function InsightsPolicySection({ insights }: InsightsPolicySectionProps) {
  return (
    <section
      id="insights"
      aria-label="Data-driven insights and policy suggestions"
      className="space-y-6"
    >
      <div className="max-w-2xl">
        <p className="text-xs font-semibold tracking-wide text-[#5B5BF0] dark:text-[#818CF8]">
          Evidence-Backed Synthesis
        </p>
        <h2 className="mt-1 text-2xl font-semibold tracking-tight text-slate-900 [text-wrap:balance] dark:text-white">
          Key Findings &amp; Policy Recommendations
        </h2>
        <p className="mt-1.5 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
          Every figure below is computed directly from the active dataset and
          weighting method. Causal explanations beyond the observed columns are
          explicitly tagged as hypotheses.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
        {insights.map((item, idx) => (
          <article
            key={item.id}
            className="flex flex-col justify-between rounded-2xl border border-slate-200/90 bg-white p-5 shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md dark:border-slate-800 dark:bg-[#111827]"
          >
            <div>
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="font-mono-num font-semibold text-slate-600 dark:text-slate-300">
                  0{idx + 1}. {item.category}
                </span>
                <span
                  className={`rounded-md px-2 py-0.5 text-[11px] font-semibold whitespace-nowrap ${
                    item.claimTag === 'Evidence from data'
                      ? 'bg-[#22D3A5]/15 text-[#047857] dark:bg-[#22D3A5]/20 dark:text-[#4AE3BA]'
                      : 'bg-[#FFB020]/18 text-[#92400E] dark:bg-[#FFB020]/20 dark:text-[#FCD34D]'
                  }`}
                >
                  {item.claimTag}
                </span>
              </div>

              <h3 className="mt-3 text-base font-semibold leading-snug text-slate-900 dark:text-white">
                {item.title}
              </h3>

              <div className="mt-3 border-y border-slate-100 py-2.5 dark:border-slate-800/80">
                <p
                  className={`font-mono-num text-2xl font-bold ${getStatColorClass(item.id)}`}
                >
                  {item.evidenceNumber}
                </p>
                <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-300">
                  {item.evidenceLabel}
                </p>
              </div>

              <p className="mt-3 text-xs leading-relaxed text-slate-700 dark:text-slate-300">
                {item.finding}
              </p>

              {item.hypothesisNote && (
                <div className="mt-2.5 rounded-lg border border-amber-200/80 bg-amber-50/80 px-2.5 py-2 text-[11px] leading-relaxed text-amber-950 dark:border-amber-800/60 dark:bg-amber-950/35 dark:text-amber-200">
                  <span className="mr-1.5 inline-block rounded bg-[#FFB020]/25 px-1.5 py-0.5 text-[10px] font-semibold text-[#92400E] dark:text-[#FCD34D]">
                    Hypothesis
                  </span>
                  <span>
                    {item.hypothesisNote.replace(/^Hypothesis\s*(\(not tested in this data\))?:\s*/i, '')}
                  </span>
                </div>
              )}
            </div>

            <div className="mt-4 rounded-xl border border-[#5B5BF0]/15 bg-[#5B5BF0]/[0.06] p-3.5 text-xs leading-relaxed text-slate-800 dark:border-[#5B5BF0]/25 dark:bg-[#5B5BF0]/12 dark:text-slate-200">
              <span className="font-semibold text-[#4343C9] dark:text-[#A5B4FC]">
                Policy action:{' '}
              </span>
              {item.policySuggestion}
            </div>
          </article>
        ))}
      </div>

      {/* Limitations & Next Steps */}
      <div className="grid grid-cols-1 gap-6 rounded-2xl border border-slate-200/90 bg-white p-5 shadow-sm sm:p-6 md:grid-cols-2 dark:border-slate-800 dark:bg-[#111827]">
        <div>
          <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
            Methodological Limitations
          </h3>
          <ul className="mt-2.5 space-y-2 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
            <li>
              1. <strong>Short 14-month window:</strong> May 2019 to June 2020 covers
              just over one annual cycle, so seasonal patterns cannot be separated
              from pandemic shock noise.
            </li>
            <li>
              2. <strong>Uneven UT &amp; state coverage:</strong> Chandigarh is urban-only (12
              months), while Assam, Sikkim, Jammu &amp; Kashmir, Puducherry, and Goa have
              missing survey months or small workforces (&lt;500k).
            </li>
            <li>
              3. <strong>Small-denominator spikes:</strong> Extreme readings (such as
              Puducherry at ~75% in Apr 2020) occur on tiny workforces (&lt;70k
              employed), making employment-weighting and ranking guardrails essential.
            </li>
          </ul>
        </div>
        <div>
          <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
            Recommended Next Steps
          </h3>
          <ul className="mt-2.5 space-y-2 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
            <li>
              1. <strong>Extend post-June 2020 series:</strong> Append multi-year
              monthly rounds via the CSV uploader to separate pandemic shocks from
              recurring seasonal cycles.
            </li>
            <li>
              2. <strong>Disaggregate by industry &amp; gender:</strong> Pair headline
              unemployment with sector-level and female LFPR series to test causal
              hypotheses about urban services vs agriculture.
            </li>
            <li>
              3. <strong>Balanced-panel tracking:</strong> Standardize monthly sampling
              across smaller UTs before publishing unadjusted league tables.
            </li>
          </ul>
        </div>
      </div>
    </section>
  );
}

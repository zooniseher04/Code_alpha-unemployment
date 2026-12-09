import { AlertTriangle, CheckCircle2, ChevronDown, ChevronUp } from 'lucide-react';
import { useState } from 'react';
import { DataQualityReport } from '../types/unemployment';

interface DataQualityPanelProps {
  quality: DataQualityReport;
  isCustomDataset: boolean;
}

export function DataQualityPanel({ quality, isCustomDataset }: DataQualityPanelProps) {
  const [expanded, setExpanded] = useState(false);

  return (
    <section
      aria-label="Data quality and cleaning audit"
      className="rounded-2xl border border-slate-200/90 bg-white shadow-sm dark:border-slate-800 dark:bg-[#111827]"
    >
      <button
        type="button"
        onClick={() => setExpanded((v) => !v)}
        aria-expanded={expanded}
        className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left transition-colors hover:bg-slate-50/70 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#5B5BF0] dark:hover:bg-slate-800/40"
      >
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <CheckCircle2
              className="h-4 w-4 shrink-0 text-[#14B8A6]"
              aria-hidden="true"
            />
            <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
              Data Quality & Cleaning Audit
            </h2>
            <span className="text-xs text-slate-600 dark:text-slate-400">
              {isCustomDataset ? 'Uploaded CSV' : 'Embedded Dataset'}
            </span>
          </div>
          <p className="mt-1 font-mono-num text-xs text-slate-700 dark:text-slate-300">
            {quality.rowCount} rows · {quality.regionCount} states/UTs ·{' '}
            {quality.dateRangeLabel} · {quality.nullCount} nulls ·{' '}
            {quality.duplicateCount} duplicates · {quality.zeroRateRows.length}{' '}
            zero-rate rows · {quality.outlierRows.length} spikes &ge;50%
          </p>
        </div>

        <span className="inline-flex items-center gap-1 text-xs font-medium text-[#5B5BF0] whitespace-nowrap shrink-0 dark:text-[#818CF8]">
          <span>{expanded ? 'Hide audit' : 'Inspect audit'}</span>
          {expanded ? (
            <ChevronUp className="h-4 w-4" aria-hidden="true" />
          ) : (
            <ChevronDown className="h-4 w-4" aria-hidden="true" />
          )}
        </span>
      </button>

      {expanded && (
        <div className="border-t border-slate-200 px-5 py-5 dark:border-slate-800">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            <div className="rounded-xl border border-slate-200 p-4 dark:border-slate-800">
              <h3 className="text-xs font-semibold text-slate-900 dark:text-white">
                Schema Normalization
              </h3>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                Stripped header and region whitespace, parsed day-first dates
                (<span className="font-mono-num">dd-mm-yyyy</span>), sorted
                chronologically, and renamed columns to{' '}
                <span className="font-mono-num text-slate-900 dark:text-slate-100">
                  state, date, freq, unemp_rate, employed, lfpr, area
                </span>
                .
              </p>
            </div>

            <div className="rounded-xl border border-slate-200 p-4 dark:border-slate-800">
              <h3 className="text-xs font-semibold text-slate-900 dark:text-white">
                Derived Period Flags
              </h3>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                Added <span className="font-mono-num">month</span>,{' '}
                <span className="font-mono-num">year</span>, and{' '}
                <span className="font-mono-num">period</span>: Pre-Covid (before
                Apr 2020), Covid-hit (Apr–May 2020), and Recovery (Jun 2020
                onward).
              </p>
            </div>

            <div className="rounded-xl border border-slate-200 p-4 dark:border-slate-800">
              <h3 className="text-xs font-semibold text-slate-900 dark:text-white">
                Ranking Guardrails
              </h3>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                Covid state comparisons require both Pre-Covid and Apr–May 2020
                coverage plus &ge;500,000 average employed so tiny workforces do
                not skew rankings.
              </p>
            </div>
          </div>

          <div className="mt-5 grid grid-cols-1 gap-6 lg:grid-cols-3">
            <div>
              <h3 className="text-xs font-semibold text-slate-900 dark:text-white">
                Incomplete Monthly Coverage ({quality.incompleteCoverage.length} regions)
              </h3>
              <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
                Expected {quality.expectedMonthsPerSeries} months per Rural/Urban series.
              </p>
              <div className="mt-3 max-h-56 overflow-y-auto rounded-xl border border-slate-200 dark:border-slate-800">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[#F7F8FC] text-slate-700 dark:bg-slate-800/70 dark:text-slate-200">
                    <tr>
                      <th className="px-3 py-2 font-medium">Region</th>
                      <th className="px-3 py-2 text-right font-medium">Rural</th>
                      <th className="px-3 py-2 text-right font-medium">Urban</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {quality.incompleteCoverage.map((item) => (
                      <tr key={item.state}>
                        <td className="px-3 py-2 font-medium text-slate-800 dark:text-slate-200">
                          {item.state}
                        </td>
                        <td className="px-3 py-2 text-right font-mono-num text-slate-600 dark:text-slate-300">
                          {item.ruralCount}/{item.expectedMonths}
                        </td>
                        <td className="px-3 py-2 text-right font-mono-num text-slate-600 dark:text-slate-300">
                          {item.urbanCount}/{item.expectedMonths}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div>
              <h3 className="flex items-center gap-1.5 text-xs font-semibold text-slate-900 dark:text-white">
                <AlertTriangle className="h-3.5 w-3.5 text-[#FFB020]" aria-hidden="true" />
                <span>0.0% Rate Artifacts ({quality.zeroRateRows.length} rows)</span>
              </h3>
              <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
                Zero unemployment is statistically rare and likely reflects small sample rounding.
              </p>
              <div className="mt-3 max-h-56 overflow-y-auto rounded-xl border border-slate-200 dark:border-slate-800">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[#F7F8FC] text-slate-700 dark:bg-slate-800/70 dark:text-slate-200">
                    <tr>
                      <th className="px-3 py-2 font-medium">State · Area</th>
                      <th className="px-3 py-2 text-right font-medium">Month</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {quality.zeroRateRows.map((row) => (
                      <tr key={row.id}>
                        <td className="px-3 py-2 text-slate-800 dark:text-slate-200">
                          {row.state} · {row.area}
                        </td>
                        <td className="px-3 py-2 text-right font-mono-num text-slate-600 dark:text-slate-300">
                          {row.monthLabel}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div>
              <h3 className="flex items-center gap-1.5 text-xs font-semibold text-slate-900 dark:text-white">
                <AlertTriangle className="h-3.5 w-3.5 text-[#FF5A4E]" aria-hidden="true" />
                <span>Extreme Spikes &ge;50% ({quality.outlierRows.length} rows)</span>
              </h3>
              <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
                Retained in records; small workforces (e.g. Puducherry) are excluded from rankings.
              </p>
              <div className="mt-3 max-h-56 overflow-y-auto rounded-xl border border-slate-200 dark:border-slate-800">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[#F7F8FC] text-slate-700 dark:bg-slate-800/70 dark:text-slate-200">
                    <tr>
                      <th className="px-3 py-2 font-medium">State · Area</th>
                      <th className="px-3 py-2 text-right font-medium">Month</th>
                      <th className="px-3 py-2 text-right font-medium">Rate</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {quality.outlierRows.map((row) => (
                      <tr key={row.id}>
                        <td className="px-3 py-2 text-slate-800 dark:text-slate-200">
                          {row.state} · {row.area}
                        </td>
                        <td className="px-3 py-2 text-right font-mono-num text-slate-600 dark:text-slate-300">
                          {row.monthLabel}
                        </td>
                        <td className="px-3 py-2 text-right font-mono-num font-semibold text-[#B42318] dark:text-[#FF8A80]">
                          {row.unemp_rate.toFixed(1)}%
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}

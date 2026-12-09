import { Download } from 'lucide-react';
import { ReactNode, useRef, useState } from 'react';
import { DATASET_SOURCE_NOTE } from '../utils/dataEngine';
import { exportChartContainerToPng } from '../utils/exportUtils';

interface ChartCardProps {
  id?: string;
  eyebrow?: string;
  eyebrowTone?: 'indigo' | 'coral' | 'teal' | 'violet';
  title: string;
  subtitle: string;
  units: string;
  sourceNote?: string;
  exportFilename: string;
  isDark: boolean;
  controls?: ReactNode;
  footerNote?: ReactNode;
  children: ReactNode;
  isEmpty?: boolean;
  emptyMessage?: string;
  onResetFilters?: () => void;
  ariaLabel: string;
}

const EYEBROW_COLORS = {
  indigo: 'text-[#5B5BF0] dark:text-[#818CF8]',
  coral: 'text-[#D9382E] dark:text-[#FF7A70]',
  teal: 'text-[#0F766E] dark:text-[#2DD4BF]',
  violet: 'text-[#6D28D9] dark:text-[#A78BFA]',
};

export function ChartCard({
  id,
  eyebrow,
  eyebrowTone = 'indigo',
  title,
  subtitle,
  units,
  sourceNote = DATASET_SOURCE_NOTE,
  exportFilename,
  isDark,
  controls,
  footerNote,
  children,
  isEmpty = false,
  emptyMessage = 'No observations match your current filters.',
  onResetFilters,
  ariaLabel,
}: ChartCardProps) {
  const chartAreaRef = useRef<HTMLDivElement>(null);
  const [exporting, setExporting] = useState(false);

  const handleDownloadPng = async () => {
    setExporting(true);
    try {
      await exportChartContainerToPng(chartAreaRef.current, {
        filename: exportFilename,
        title,
        subtitle,
        sourceNote: `${units} · ${sourceNote}`,
        isDark,
      });
    } finally {
      setExporting(false);
    }
  };

  return (
    <section
      id={id}
      aria-label={ariaLabel}
      data-chart-export="true"
      data-export-filename={exportFilename}
      data-export-title={title}
      data-export-subtitle={subtitle}
      data-export-source={`${units} · ${sourceNote}`}
      className="flex h-full flex-col justify-between rounded-2xl border border-slate-200/90 bg-white p-4 shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md sm:p-6 dark:border-slate-800 dark:bg-[#111827]"
    >
      <div>
        <div className="border-b border-slate-100 pb-4 dark:border-slate-800/80">
          <div className="flex items-center justify-between gap-2">
            {eyebrow ? (
              <p className={`text-xs font-semibold tracking-wide ${EYEBROW_COLORS[eyebrowTone]}`}>
                {eyebrow}
              </p>
            ) : (
              <span />
            )}

            <button
              type="button"
              onClick={handleDownloadPng}
              disabled={exporting || isEmpty}
              title="Download this chart as a PNG image"
              className="inline-flex min-h-8 items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-700 transition-colors duration-200 hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#5B5BF0] disabled:cursor-not-allowed disabled:opacity-50 whitespace-nowrap shrink-0 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{exporting ? 'Saving...' : 'Download PNG'}</span>
            </button>
          </div>

          <h3 className="mt-1.5 w-full text-lg font-semibold leading-snug tracking-tight text-slate-900 [text-wrap:balance] sm:text-xl dark:text-white">
            {title}
          </h3>
          <p className="mt-1 w-full text-sm leading-relaxed text-slate-600 dark:text-slate-300">
            {subtitle}
          </p>

          {controls && (
            <div className="mt-3 flex flex-wrap items-center gap-2">
              {controls}
            </div>
          )}
        </div>

        <div ref={chartAreaRef} className="mt-5 w-full" data-chart-body="true">
          {isEmpty ? (
            <div className="flex min-h-64 flex-col items-center justify-center rounded-xl border border-dashed border-slate-200 bg-[#F7F8FC] p-6 text-center dark:border-slate-800 dark:bg-slate-950/50">
              <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
                {emptyMessage}
              </p>
              <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
                Try broadening the selected area, period, or state filters.
              </p>
              {onResetFilters && (
                <button
                  type="button"
                  onClick={onResetFilters}
                  className="mt-4 rounded-lg bg-[#5B5BF0] px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-[#4949D8] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#5B5BF0]"
                >
                  Reset all filters
                </button>
              )}
            </div>
          ) : (
            children
          )}
        </div>
      </div>

      <div>
        {footerNote && (
          <div className="mt-4 rounded-xl bg-[#F7F8FC] px-3.5 py-3 text-xs leading-relaxed text-slate-700 dark:bg-slate-800/60 dark:text-slate-300">
            {footerNote}
          </div>
        )}

        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3 text-xs text-slate-600 dark:border-slate-800/80 dark:text-slate-400">
          <span>Units: {units}</span>
          <span>{sourceNote}</span>
        </div>
      </div>
    </section>
  );
}

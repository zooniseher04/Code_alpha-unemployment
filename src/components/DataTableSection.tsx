import { ArrowDown, ArrowUp, Download, ImageDown, Search } from 'lucide-react';
import { useMemo, useState } from 'react';
import { CleanedRow } from '../types/unemployment';
import { DATASET_SOURCE_NOTE } from '../utils/dataEngine';
import { exportChartContainerToPng, exportRowsToCsv } from '../utils/exportUtils';

interface DataTableSectionProps {
  rows: CleanedRow[];
  isDark: boolean;
  onSelectState: (state: string) => void;
}

type SortKey = 'state' | 'date' | 'area' | 'period' | 'unemp_rate' | 'employed' | 'lfpr';
type SortDir = 'asc' | 'desc';

export function DataTableSection({
  rows,
  isDark,
  onSelectState,
}: DataTableSectionProps) {
  const [query, setQuery] = useState('');
  const [sortKey, setSortKey] = useState<SortKey>('date');
  const [sortDir, setSortDir] = useState<SortDir>('desc');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(15);
  const [downloadingAll, setDownloadingAll] = useState(false);

  const searchedRows = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return rows;
    return rows.filter(
      (r) =>
        r.state.toLowerCase().includes(q) ||
        r.monthLabel.toLowerCase().includes(q) ||
        r.area.toLowerCase().includes(q) ||
        r.period.toLowerCase().includes(q)
    );
  }, [rows, query]);

  const sortedRows = useMemo(() => {
    const copy = [...searchedRows];
    copy.sort((a, b) => {
      let cmp = 0;
      if (sortKey === 'unemp_rate' || sortKey === 'employed' || sortKey === 'lfpr') {
        cmp = a[sortKey] - b[sortKey];
      } else {
        cmp = String(a[sortKey]).localeCompare(String(b[sortKey]));
      }
      return sortDir === 'asc' ? cmp : -cmp;
    });
    return copy;
  }, [searchedRows, sortKey, sortDir]);

  const totalPages = Math.max(1, Math.ceil(sortedRows.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const pageRows = useMemo(() => {
    const start = (safePage - 1) * pageSize;
    return sortedRows.slice(start, start + pageSize);
  }, [sortedRows, safePage, pageSize]);

  const handleSort = (key: SortKey) => {
    if (sortKey === key) {
      setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortKey(key);
      setSortDir(key === 'state' || key === 'area' ? 'asc' : 'desc');
    }
    setPage(1);
  };

  const handleDownloadAllCharts = async () => {
    setDownloadingAll(true);
    try {
      const cards = Array.from(
        document.querySelectorAll<HTMLElement>('[data-chart-export="true"]')
      );
      for (const card of cards) {
        const body = card.querySelector<HTMLElement>('[data-chart-body="true"]');
        const filename = card.dataset.exportFilename || 'chart';
        const title = card.dataset.exportTitle || 'India Unemployment Insights';
        const subtitle = card.dataset.exportSubtitle || '';
        const sourceNote = card.dataset.exportSource || DATASET_SOURCE_NOTE;
        await exportChartContainerToPng(body, {
          filename,
          title,
          subtitle,
          sourceNote,
          isDark,
        });
        await new Promise((r) => setTimeout(r, 150));
      }
    } finally {
      setDownloadingAll(false);
    }
  };

  const renderSortIcon = (key: SortKey) => {
    if (sortKey !== key) return null;
    return sortDir === 'asc' ? (
      <ArrowUp className="inline h-3 w-3 shrink-0" aria-hidden="true" />
    ) : (
      <ArrowDown className="inline h-3 w-3 shrink-0" aria-hidden="true" />
    );
  };

  return (
    <section
      id="data-table"
      aria-label="Cleaned data explorer and exports"
      className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-sm sm:p-6 dark:border-slate-800 dark:bg-[#111827]"
    >
      <div className="flex flex-col gap-4 border-b border-slate-100 pb-4 lg:flex-row lg:items-center lg:justify-between dark:border-slate-800">
        <div>
          <p className="text-xs font-semibold tracking-wide text-[#5B5BF0] dark:text-[#818CF8]">
            Record-Level Audit &amp; Exports
          </p>
          <h2 className="mt-0.5 text-xl font-semibold tracking-tight text-slate-900 dark:text-white">
            Cleaned Dataset Explorer
          </h2>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
            Search, sort, and export the active filtered records or save all charts as PNGs.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative">
            <Search
              className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-500 dark:text-slate-400"
              aria-hidden="true"
            />
            <input
              type="text"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setPage(1);
              }}
              placeholder="Search state, month, area..."
              aria-label="Search table records"
              className="min-h-9 w-56 rounded-lg border border-slate-200 bg-[#F7F8FC] py-1.5 pl-9 pr-3 text-xs text-slate-900 placeholder:text-slate-500 focus:border-[#5B5BF0] focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white dark:placeholder:text-slate-400"
            />
          </div>

          <button
            type="button"
            onClick={() => exportRowsToCsv(sortedRows)}
            disabled={sortedRows.length === 0}
            className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-50 whitespace-nowrap shrink-0 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Export CSV ({sortedRows.length})</span>
          </button>

          <button
            type="button"
            onClick={handleDownloadAllCharts}
            disabled={downloadingAll}
            className="inline-flex min-h-9 items-center gap-1.5 rounded-lg bg-[#5B5BF0] px-3.5 py-1.5 text-xs font-medium text-white transition-colors hover:bg-[#4949D8] disabled:opacity-60 whitespace-nowrap shrink-0"
          >
            <ImageDown className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{downloadingAll ? 'Exporting PNGs...' : 'Download charts as PNG'}</span>
          </button>
        </div>
      </div>

      <div className="mt-4 overflow-x-auto">
        <table className="w-full border-collapse text-left text-xs">
          <thead>
            <tr className="border-b border-slate-200 bg-[#F7F8FC] text-slate-700 dark:border-slate-800 dark:bg-slate-800/70 dark:text-slate-200">
              <th className="px-3 py-2.5 text-left font-semibold">
                <button
                  type="button"
                  onClick={() => handleSort('state')}
                  className="inline-flex items-center gap-1 hover:text-slate-950 dark:hover:text-white"
                >
                  <span>State / UT</span>
                  {renderSortIcon('state')}
                </button>
              </th>
              <th className="px-3 py-2.5 text-left font-semibold">
                <button
                  type="button"
                  onClick={() => handleSort('date')}
                  className="inline-flex items-center gap-1 hover:text-slate-950 dark:hover:text-white"
                >
                  <span>Date</span>
                  {renderSortIcon('date')}
                </button>
              </th>
              <th className="px-3 py-2.5 text-left font-semibold">
                <button
                  type="button"
                  onClick={() => handleSort('area')}
                  className="inline-flex items-center gap-1 hover:text-slate-950 dark:hover:text-white"
                >
                  <span>Area</span>
                  {renderSortIcon('area')}
                </button>
              </th>
              <th className="px-3 py-2.5 text-left font-semibold">
                <button
                  type="button"
                  onClick={() => handleSort('period')}
                  className="inline-flex items-center gap-1 hover:text-slate-950 dark:hover:text-white"
                >
                  <span>Period</span>
                  {renderSortIcon('period')}
                </button>
              </th>
              <th className="px-3 py-2.5 text-right font-semibold">
                <button
                  type="button"
                  onClick={() => handleSort('unemp_rate')}
                  className="inline-flex w-full items-center justify-end gap-1 hover:text-slate-950 dark:hover:text-white"
                >
                  {renderSortIcon('unemp_rate')}
                  <span>Unemployment (%)</span>
                </button>
              </th>
              <th className="px-3 py-2.5 text-right font-semibold">
                <button
                  type="button"
                  onClick={() => handleSort('employed')}
                  className="inline-flex w-full items-center justify-end gap-1 hover:text-slate-950 dark:hover:text-white"
                >
                  {renderSortIcon('employed')}
                  <span>Employed</span>
                </button>
              </th>
              <th className="px-3 py-2.5 text-right font-semibold">
                <button
                  type="button"
                  onClick={() => handleSort('lfpr')}
                  className="inline-flex w-full items-center justify-end gap-1 hover:text-slate-950 dark:hover:text-white"
                >
                  {renderSortIcon('lfpr')}
                  <span>LFPR (%)</span>
                </button>
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {pageRows.length === 0 ? (
              <tr>
                <td colSpan={7} className="px-3 py-8 text-center text-slate-600 dark:text-slate-400">
                  No matching rows found. Clear the search query or adjust global filters.
                </td>
              </tr>
            ) : (
              pageRows.map((row) => (
                <tr
                  key={row.id}
                  className="h-10 transition-colors hover:bg-[#F7F8FC] dark:hover:bg-slate-800/40"
                >
                  <td className="px-3 py-2 font-medium text-slate-900 dark:text-slate-100">
                    <button
                      type="button"
                      onClick={() => onSelectState(row.state)}
                      className="text-left hover:text-[#5B5BF0] hover:underline dark:hover:text-[#818CF8]"
                    >
                      {row.state}
                    </button>
                  </td>
                  <td className="px-3 py-2 font-mono-num text-slate-700 dark:text-slate-300">
                    {row.displayDate}
                  </td>
                  <td className="px-3 py-2 text-slate-700 dark:text-slate-300">{row.area}</td>
                  <td className="px-3 py-2 text-slate-700 dark:text-slate-300">{row.period}</td>
                  <td
                    className={`px-3 py-2 text-right font-mono-num font-medium ${
                      row.unemp_rate >= 35
                        ? 'text-[#B42318] dark:text-[#FF8A80]'
                        : 'text-slate-900 dark:text-slate-100'
                    }`}
                  >
                    {row.unemp_rate.toFixed(2)}%
                  </td>
                  <td className="px-3 py-2 text-right font-mono-num text-slate-700 dark:text-slate-300">
                    {Math.round(row.employed).toLocaleString('en-IN')}
                  </td>
                  <td className="px-3 py-2 text-right font-mono-num text-slate-700 dark:text-slate-300">
                    {row.lfpr.toFixed(2)}%
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Pagination */}
      <div className="mt-4 flex flex-col gap-3 border-t border-slate-100 pt-3 text-xs text-slate-600 sm:flex-row sm:items-center sm:justify-between dark:border-slate-800 dark:text-slate-300">
        <div className="flex items-center gap-2">
          <span>Rows per page:</span>
          <select
            aria-label="Rows per page"
            value={pageSize}
            onChange={(e) => {
              setPageSize(Number(e.target.value));
              setPage(1);
            }}
            className="rounded-md border border-slate-200 bg-white px-2 py-1 text-xs text-slate-800 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
          >
            <option value={15}>15</option>
            <option value={25}>25</option>
            <option value={50}>50</option>
          </select>
          <span className="font-mono-num">
            Page {safePage} of {totalPages}
          </span>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={safePage <= 1}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            className="min-h-8 rounded-lg border border-slate-200 px-3 py-1 font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
          >
            Previous
          </button>
          <button
            type="button"
            disabled={safePage >= totalPages}
            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            className="min-h-8 rounded-lg border border-slate-200 px-3 py-1 font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
          >
            Next
          </button>
        </div>
      </div>
    </section>
  );
}

import { X } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  ReferenceArea,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { CleanedRow, WeightMode } from '../types/unemployment';
import { computeRate, computeStateImpacts } from '../utils/dataEngine';
import { ChartCard } from './ChartCard';

interface RegionalViewSectionProps {
  allRows: CleanedRow[];
  filteredRows: CleanedRow[];
  weightMode: WeightMode;
  isDark: boolean;
  selectedState: string | null;
  onSelectState: (state: string | null) => void;
  onResetFilters: () => void;
}

// Colour-blind-safe sequential scale: Pale Yellow -> Orange -> Crimson -> Deep Purple
function getSequentialCellStyle(rate: number | null, isDark: boolean): string {
  if (rate === null) {
    return isDark
      ? 'bg-slate-700/70 text-slate-300 border border-slate-600/70'
      : 'bg-slate-200 text-slate-700 border border-slate-300';
  }
  if (rate < 5) {
    return isDark
      ? 'bg-[#422006] text-[#FEF08A]'
      : 'bg-[#FEF9C3] text-[#713F12]';
  }
  if (rate < 12) {
    return isDark
      ? 'bg-[#7C2D12] text-[#FED7AA]'
      : 'bg-[#FED7AA] text-[#7C2D12]';
  }
  if (rate < 22) {
    return isDark
      ? 'bg-[#C2410C] text-[#FFF7ED]'
      : 'bg-[#FB923C] text-[#431407]';
  }
  if (rate < 35) {
    return isDark
      ? 'bg-[#B91C1C] text-white'
      : 'bg-[#DC2626] text-white';
  }
  return isDark
    ? 'bg-[#6B21A8] text-[#FAF5FF]'
    : 'bg-[#581C87] text-white';
}

function SequentialScaleLegend({
  isDark,
  missingLabel,
}: {
  isDark: boolean;
  missingLabel: string;
}) {
  return (
    <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
      <span className="mr-1 font-medium text-slate-800 dark:text-slate-200">
        Scale:
      </span>
      <span className={`rounded px-1.5 py-0.5 font-mono-num ${getSequentialCellStyle(2, isDark)}`}>
        &lt;5%
      </span>
      <span className={`rounded px-1.5 py-0.5 font-mono-num ${getSequentialCellStyle(8, isDark)}`}>
        5–12%
      </span>
      <span className={`rounded px-1.5 py-0.5 font-mono-num ${getSequentialCellStyle(16, isDark)}`}>
        12–22%
      </span>
      <span className={`rounded px-1.5 py-0.5 font-mono-num ${getSequentialCellStyle(28, isDark)}`}>
        22–35%
      </span>
      <span className={`rounded px-1.5 py-0.5 font-mono-num ${getSequentialCellStyle(45, isDark)}`}>
        35%+
      </span>
      <span className={`rounded px-1.5 py-0.5 font-mono-num ${getSequentialCellStyle(null, isDark)}`}>
        {missingLabel}
      </span>
    </div>
  );
}

// Approximate geographic tile coordinates (col 0..6, row 0..7) for Indian states/UTs
const INDIA_TILE_GRID: { state: string; code: string; col: number; row: number }[] = [
  { state: 'Jammu & Kashmir', code: 'JK', col: 1, row: 0 },
  { state: 'Himachal Pradesh', code: 'HP', col: 2, row: 0 },
  { state: 'Punjab', code: 'PB', col: 1, row: 1 },
  { state: 'Chandigarh', code: 'CH', col: 2, row: 1 },
  { state: 'Uttarakhand', code: 'UK', col: 3, row: 1 },
  { state: 'Sikkim', code: 'SK', col: 5, row: 1 },
  { state: 'Haryana', code: 'HR', col: 1, row: 2 },
  { state: 'Delhi', code: 'DL', col: 2, row: 2 },
  { state: 'Uttar Pradesh', code: 'UP', col: 3, row: 2 },
  { state: 'Bihar', code: 'BR', col: 4, row: 2 },
  { state: 'Assam', code: 'AS', col: 6, row: 2 },
  { state: 'Rajasthan', code: 'RJ', col: 0, row: 3 },
  { state: 'Madhya Pradesh', code: 'MP', col: 2, row: 3 },
  { state: 'Jharkhand', code: 'JH', col: 4, row: 3 },
  { state: 'West Bengal', code: 'WB', col: 5, row: 3 },
  { state: 'Meghalaya', code: 'ML', col: 6, row: 3 },
  { state: 'Gujarat', code: 'GJ', col: 0, row: 4 },
  { state: 'Chhattisgarh', code: 'CG', col: 3, row: 4 },
  { state: 'Odisha', code: 'OD', col: 4, row: 4 },
  { state: 'Tripura', code: 'TR', col: 6, row: 4 },
  { state: 'Maharashtra', code: 'MH', col: 1, row: 5 },
  { state: 'Telangana', code: 'TS', col: 2, row: 5 },
  { state: 'Goa', code: 'GA', col: 0, row: 6 },
  { state: 'Karnataka', code: 'KA', col: 1, row: 6 },
  { state: 'Andhra Pradesh', code: 'AP', col: 2, row: 6 },
  { state: 'Kerala', code: 'KL', col: 1, row: 7 },
  { state: 'Tamil Nadu', code: 'TN', col: 2, row: 7 },
  { state: 'Puducherry', code: 'PY', col: 3, row: 7 },
];

export function RegionalViewSection({
  allRows,
  filteredRows,
  weightMode,
  isDark,
  selectedState,
  onSelectState,
  onResetFilters,
}: RegionalViewSectionProps) {
  const [heatmapHover, setHeatmapHover] = useState<{
    state: string;
    monthLabel: string;
    rate: number | null;
    rowIndex: number;
    colIndex: number;
  } | null>(null);

  const rankedStates = useMemo(() => {
    return computeStateImpacts(filteredRows, weightMode)
      .sort((a, b) => b.overallRate - a.overallRate)
      .map((s) => ({
        state: s.state,
        overallRate: Number(s.overallRate.toFixed(2)),
        lfpr: Number(s.avgLfpr.toFixed(1)),
      }));
  }, [filteredRows, weightMode]);

  const apr2020ByState = useMemo(() => {
    const map = new Map<string, number | null>();
    const impacts = computeStateImpacts(allRows, weightMode);
    impacts.forEach((s) => map.set(s.state, s.apr2020Rate));
    return map;
  }, [allRows, weightMode]);

  const heatmapData = useMemo(() => {
    const months = Array.from(new Set(filteredRows.map((r) => r.yearMonth))).sort();
    const monthLabels = new Map<string, string>();
    const states = Array.from(new Set(filteredRows.map((r) => r.state)));

    const cellBuckets = new Map<string, CleanedRow[]>();
    filteredRows.forEach((r) => {
      monthLabels.set(r.yearMonth, r.monthLabel);
      const key = `${r.state}__${r.yearMonth}`;
      const arr = cellBuckets.get(key);
      if (arr) arr.push(r);
      else cellBuckets.set(key, [r]);
    });

    const stateOverall = new Map<string, number>();
    rankedStates.forEach((s) => stateOverall.set(s.state, s.overallRate));
    states.sort((a, b) => (stateOverall.get(b) ?? 0) - (stateOverall.get(a) ?? 0));

    return {
      months: months.map((ym) => {
        const label = monthLabels.get(ym) ?? ym;
        const [mon = label, yr = ''] = label.split(' ');
        return { yearMonth: ym, label, mon, yr: yr ? `'${yr}` : '' };
      }),
      rows: states.map((state) => ({
        state,
        cells: months.map((ym) => {
          const group = cellBuckets.get(`${state}__${ym}`);
          return {
            yearMonth: ym,
            monthLabel: monthLabels.get(ym) ?? ym,
            rate: group ? computeRate(group, weightMode) : null,
          };
        }),
      })),
    };
  }, [filteredRows, rankedStates, weightMode]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && selectedState) onSelectState(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [selectedState, onSelectState]);

  const drawerStats = useMemo(() => {
    if (!selectedState) return null;
    const rows = allRows.filter((r) => r.state === selectedState);
    if (rows.length === 0) return null;

    const ruralRows = rows.filter((r) => r.area === 'Rural');
    const urbanRows = rows.filter((r) => r.area === 'Urban');
    const preRows = rows.filter((r) => r.period === 'Pre-Covid');
    const covidRows = rows.filter((r) => r.period === 'Covid-hit');
    const recRows = rows.filter((r) => r.period === 'Recovery');

    const months = Array.from(new Set(rows.map((r) => r.yearMonth))).sort();
    const trend = months.map((ym) => {
      const mRows = rows.filter((r) => r.yearMonth === ym);
      const rRows = mRows.filter((r) => r.area === 'Rural');
      const uRows = mRows.filter((r) => r.area === 'Urban');
      return {
        monthLabel: mRows[0].monthLabel,
        yearMonth: ym,
        overall: Number(computeRate(mRows, weightMode).toFixed(2)),
        rural: rRows.length > 0 ? Number(computeRate(rRows, weightMode).toFixed(2)) : null,
        urban: uRows.length > 0 ? Number(computeRate(uRows, weightMode).toFixed(2)) : null,
      };
    });

    const totalMonths = Array.from(new Set(allRows.map((r) => r.yearMonth))).length;
    const lockdownStart = trend.find((t) => t.yearMonth === '2020-04')?.monthLabel;
    const lockdownEnd =
      trend.find((t) => t.yearMonth === '2020-06')?.monthLabel ??
      trend.find((t) => t.yearMonth === '2020-05')?.monthLabel;

    return {
      state: selectedState,
      overallRate: computeRate(rows, weightMode),
      ruralRate: ruralRows.length > 0 ? computeRate(ruralRows, weightMode) : null,
      urbanRate: urbanRows.length > 0 ? computeRate(urbanRows, weightMode) : null,
      preRate: preRows.length > 0 ? computeRate(preRows, weightMode) : null,
      covidRate: covidRows.length > 0 ? computeRate(covidRows, weightMode) : null,
      recRate: recRows.length > 0 ? computeRate(recRows, weightMode) : null,
      avgLfpr: rows.reduce((a, r) => a + r.lfpr, 0) / rows.length,
      avgEmployedMillions:
        rows.reduce((a, r) => a + r.employed, 0) / rows.length / 1_000_000,
      ruralMonths: ruralRows.length,
      urbanMonths: urbanRows.length,
      totalMonths,
      trend,
      lockdownStart,
      lockdownEnd,
    };
  }, [selectedState, allRows, weightMode]);

  const topState = rankedStates[0];
  const gridStroke = isDark ? '#1e293b' : '#e2e8f0';
  const axisTick = isDark ? '#cbd5e1' : '#334155';
  const rankedChartHeight = Math.max(580, rankedStates.length * 25);
  const monthCols = Math.max(1, heatmapData.months.length);

  return (
    <section className="space-y-6" aria-label="Regional state-by-state view">
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        {/* Ranked Horizontal Bar (Every bar labelled) */}
        <div className="min-w-0 xl:col-span-5">
          <ChartCard
            eyebrow="Regional Averages"
            eyebrowTone="indigo"
            ariaLabel="States ranked by average unemployment rate"
            title={
              topState
                ? `${topState.state} averaged the highest rate at ${topState.overallRate.toFixed(1)}%`
                : 'Average unemployment rate by state/UT'
            }
            subtitle="All active regions ranked across selected filters. Click any bar to inspect the state profile."
            units="Unemployment Rate (%)"
            exportFilename="regional_ranked_states"
            isDark={isDark}
            isEmpty={rankedStates.length === 0}
            onResetFilters={onResetFilters}
          >
            <div style={{ height: `${rankedChartHeight}px` }} className="w-full min-w-0">
              <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                <BarChart
                  data={rankedStates}
                  layout="vertical"
                  margin={{ top: 4, right: 16, left: 0, bottom: 4 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} horizontal={false} />
                  <XAxis
                    type="number"
                    tick={{ fill: axisTick, fontSize: 10.5 }}
                    tickFormatter={(v) => `${v}%`}
                    axisLine={{ stroke: gridStroke }}
                  />
                  <YAxis
                    type="category"
                    dataKey="state"
                    width={112}
                    interval={0}
                    tick={{ fill: axisTick, fontSize: 10.5 }}
                    tickLine={false}
                    axisLine={false}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: isDark ? '#111827' : '#ffffff',
                      borderColor: isDark ? '#334155' : '#e2e8f0',
                      borderRadius: '0.75rem',
                      fontSize: '12px',
                    }}
                    formatter={(value: unknown) => [`${Number(value).toFixed(1)}%`, 'Avg Rate']}
                  />
                  <Bar
                    dataKey="overallRate"
                    radius={[0, 4, 4, 0]}
                    isAnimationActive={false}
                    onClick={(entry) => {
                      const st = (entry as unknown as { payload?: { state?: string } })?.payload?.state;
                      if (st) onSelectState(st);
                    }}
                    className="cursor-pointer"
                  >
                    {rankedStates.map((entry, idx) => (
                      <Cell
                        key={entry.state}
                        fill={
                          selectedState === entry.state
                            ? '#14B8A6'
                            : idx < 3
                              ? '#FF5A4E'
                              : '#5B5BF0'
                        }
                      />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </ChartCard>
        </div>

        {/* Heatmap + India Tile Map */}
        <div className="min-w-0 space-y-6 xl:col-span-7">
          <ChartCard
            eyebrow="State × Month Matrix"
            eyebrowTone="coral"
            ariaLabel="State by month unemployment heatmap"
            title="April–May 2020 lit up nearly every region simultaneously"
            subtitle="All 14 months fit inside the matrix with no horizontal scroll. Hover any cell for exact percentages or click a row to open its drawer."
            units="Monthly Unemployment Rate (%)"
            exportFilename="regional_monthly_heatmap"
            isDark={isDark}
            isEmpty={heatmapData.rows.length === 0}
            onResetFilters={onResetFilters}
            footerNote={
              <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                <SequentialScaleLegend isDark={isDark} missingLabel="— Missing" />
                {heatmapHover ? (
                  <span className="font-mono-num text-xs font-semibold text-slate-900 dark:text-white">
                    {heatmapHover.state} · {heatmapHover.monthLabel}:{' '}
                    {heatmapHover.rate !== null ? `${heatmapHover.rate.toFixed(1)}%` : 'Missing'}
                  </span>
                ) : (
                  <span className="text-[11px] text-slate-500 dark:text-slate-400">
                    Hover or tap a cell for exact value
                  </span>
                )}
              </div>
            }
          >
            {/* Zero-horizontal-scroll responsive grid matrix */}
            <div
              className="relative w-full select-none"
              onMouseLeave={() => setHeatmapHover(null)}
            >
              {/* Header row */}
              <div
                className="grid items-end gap-[2px] border-b border-slate-200 pb-1.5 dark:border-slate-800"
                style={{
                  gridTemplateColumns: `minmax(76px, 24%) repeat(${monthCols}, minmax(0, 1fr))`,
                }}
              >
                <div className="pr-1 text-left text-[10px] font-semibold text-slate-700 sm:text-[11px] dark:text-slate-300">
                  State / UT
                </div>
                {heatmapData.months.map((m) => (
                  <div
                    key={m.yearMonth}
                    className="flex flex-col items-center justify-end font-mono-num leading-none text-slate-700 dark:text-slate-300"
                  >
                    <span className="text-[8px] font-semibold sm:text-[9.5px]">{m.mon}</span>
                    <span className="mt-0.5 text-[7px] text-slate-500 sm:text-[8.5px] dark:text-slate-400">
                      {m.yr}
                    </span>
                  </div>
                ))}
              </div>

              {/* Matrix rows */}
              <div className="mt-1 space-y-[2px]">
                {heatmapData.rows.map((row, rowIdx) => (
                  <div
                    key={row.state}
                    className="grid items-center gap-[2px]"
                    style={{
                      gridTemplateColumns: `minmax(76px, 24%) repeat(${monthCols}, minmax(0, 1fr))`,
                    }}
                  >
                    <button
                      type="button"
                      onClick={() => onSelectState(row.state)}
                      title={row.state}
                      className="truncate pr-1 text-left text-[10px] font-medium text-slate-800 hover:text-[#5B5BF0] hover:underline focus-visible:outline-2 focus-visible:outline-[#5B5BF0] sm:text-[11px] dark:text-slate-200 dark:hover:text-[#818CF8]"
                    >
                      {row.state}
                    </button>

                    {row.cells.map((cell, colIdx) => {
                      const isHovered =
                        heatmapHover?.rowIndex === rowIdx &&
                        heatmapHover?.colIndex === colIdx;
                      return (
                        <button
                          key={cell.yearMonth}
                          type="button"
                          onMouseEnter={() =>
                            setHeatmapHover({
                              state: row.state,
                              monthLabel: cell.monthLabel,
                              rate: cell.rate,
                              rowIndex: rowIdx,
                              colIndex: colIdx,
                            })
                          }
                          onFocus={() =>
                            setHeatmapHover({
                              state: row.state,
                              monthLabel: cell.monthLabel,
                              rate: cell.rate,
                              rowIndex: rowIdx,
                              colIndex: colIdx,
                            })
                          }
                          onClick={() => onSelectState(row.state)}
                          aria-label={`${row.state}, ${cell.monthLabel}: ${
                            cell.rate !== null ? `${cell.rate.toFixed(1)} percent` : 'Missing'
                          }`}
                          title={`${row.state} (${cell.monthLabel}): ${
                            cell.rate !== null ? `${cell.rate.toFixed(1)}%` : 'Missing'
                          }`}
                          className={`relative flex h-4 w-full items-center justify-center rounded-[3px] font-mono-num text-[8.5px] transition-transform duration-100 sm:h-5 sm:text-[9.5px] ${
                            isHovered ? 'z-20 ring-2 ring-[#5B5BF0] scale-110' : ''
                          } ${getSequentialCellStyle(cell.rate, isDark)}`}
                        >
                          <span className="hidden sm:inline">
                            {cell.rate !== null ? Math.round(cell.rate) : '—'}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                ))}
              </div>
            </div>
          </ChartCard>

          {/* Geographic Tile-Grid Map of India (Apr 2020 peak shock) */}
          <ChartCard
            eyebrow="Geographic Footprint"
            eyebrowTone="violet"
            ariaLabel="Tile grid map of India states coloured by April 2020 unemployment rate"
            title="April 2020 lockdown shock across India's regions"
            subtitle="Geographic tile grid coloured by April 2020 unemployment rate. Click any state tile to inspect its profile."
            units="April 2020 Unemployment Rate (%)"
            exportFilename="india_apr2020_tilemap"
            isDark={isDark}
            footerNote={
              <SequentialScaleLegend isDark={isDark} missingLabel="No data" />
            }
          >
            <div className="mx-auto max-w-md">
              <div className="grid grid-cols-7 gap-1 sm:gap-1.5">
                {Array.from({ length: 8 * 7 }).map((_, idx) => {
                  const row = Math.floor(idx / 7);
                  const col = idx % 7;
                  const tile = INDIA_TILE_GRID.find((t) => t.col === col && t.row === row);
                  if (!tile) {
                    return <div key={`empty-${row}-${col}`} className="h-10 sm:h-12" />;
                  }
                  const rate = apr2020ByState.get(tile.state) ?? null;
                  return (
                    <button
                      key={tile.state}
                      type="button"
                      onClick={() => onSelectState(tile.state)}
                      title={`${tile.state}: ${
                        rate !== null ? `${rate.toFixed(1)}% in Apr 2020` : 'No data in Apr 2020'
                      }`}
                      className={`flex h-10 flex-col items-center justify-center rounded-lg px-0.5 transition-transform duration-150 hover:scale-105 focus-visible:outline-2 focus-visible:outline-[#5B5BF0] sm:h-12 sm:px-1 ${getSequentialCellStyle(
                        rate,
                        isDark
                      )}`}
                    >
                      <span className="text-[10px] font-bold leading-none sm:text-[11px]">
                        {tile.code}
                      </span>
                      <span className="mt-0.5 font-mono-num text-[9px] leading-none sm:text-[10px]">
                        {rate !== null ? `${Math.round(rate)}%` : '—'}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </ChartCard>
        </div>
      </div>

      {/* State Detail Side Drawer */}
      {drawerStats && (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-slate-950/50 backdrop-blur-[1px]"
          role="dialog"
          aria-modal="true"
          aria-label={`${drawerStats.state} detailed profile`}
          onClick={() => onSelectState(null)}
        >
          <div
            className="flex h-full w-full max-w-lg flex-col overflow-y-auto border-l border-slate-200 bg-white p-6 shadow-2xl dark:border-slate-800 dark:bg-[#111827]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4 border-b border-slate-200 pb-4 dark:border-slate-800">
              <div>
                <p className="text-xs font-semibold text-[#5B5BF0] dark:text-[#818CF8]">
                  State / UT Profile
                </p>
                <h3 className="mt-0.5 text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
                  {drawerStats.state}
                </h3>
                <p className="mt-1 font-mono-num text-xs text-slate-600 dark:text-slate-400">
                  Coverage: {drawerStats.ruralMonths}/{drawerStats.totalMonths} rural ·{' '}
                  {drawerStats.urbanMonths}/{drawerStats.totalMonths} urban months
                </p>
              </div>
              <button
                type="button"
                onClick={() => onSelectState(null)}
                aria-label="Close state details"
                className="rounded-lg border border-slate-200 p-2 text-slate-700 hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-[#5B5BF0] dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <div className="mt-5 grid grid-cols-2 gap-3">
              <div className="rounded-xl border border-slate-200 p-3.5 dark:border-slate-800">
                <span className="text-xs text-slate-600 dark:text-slate-400">Overall Avg</span>
                <p className="mt-1 font-mono-num text-xl font-bold text-slate-900 dark:text-white">
                  {drawerStats.overallRate.toFixed(1)}%
                </p>
              </div>
              <div className="rounded-xl border border-slate-200 p-3.5 dark:border-slate-800">
                <span className="text-xs text-slate-600 dark:text-slate-400">Avg LFPR</span>
                <p className="mt-1 font-mono-num text-xl font-bold text-slate-900 dark:text-white">
                  {drawerStats.avgLfpr.toFixed(1)}%
                </p>
              </div>
              <div className="rounded-xl border border-slate-200 p-3.5 dark:border-slate-800">
                <span className="text-xs text-slate-600 dark:text-slate-400">Rural Split</span>
                <p className="mt-1 font-mono-num text-xl font-bold text-[#0F766E] dark:text-[#14B8A6]">
                  {drawerStats.ruralRate !== null ? `${drawerStats.ruralRate.toFixed(1)}%` : 'No data'}
                </p>
              </div>
              <div className="rounded-xl border border-slate-200 p-3.5 dark:border-slate-800">
                <span className="text-xs text-slate-600 dark:text-slate-400">Urban Split</span>
                <p className="mt-1 font-mono-num text-xl font-bold text-[#6D28D9] dark:text-[#8B5CF6]">
                  {drawerStats.urbanRate !== null ? `${drawerStats.urbanRate.toFixed(1)}%` : 'No data'}
                </p>
              </div>
            </div>

            <div className="mt-5 rounded-xl border border-slate-200 p-4 dark:border-slate-800">
              <h4 className="text-xs font-semibold text-slate-900 dark:text-white">
                Pandemic Timeline Breakdown
              </h4>
              <div className="mt-3 grid grid-cols-3 gap-2 text-center">
                <div>
                  <span className="block text-[11px] text-slate-600 dark:text-slate-400">
                    Pre-Covid
                  </span>
                  <span className="font-mono-num text-base font-bold text-slate-900 dark:text-white">
                    {drawerStats.preRate !== null ? `${drawerStats.preRate.toFixed(1)}%` : '—'}
                  </span>
                </div>
                <div>
                  <span className="block text-[11px] text-slate-600 dark:text-slate-400">
                    Covid-hit
                  </span>
                  <span className="font-mono-num text-base font-bold text-[#D9382E] dark:text-[#FF7A70]">
                    {drawerStats.covidRate !== null ? `${drawerStats.covidRate.toFixed(1)}%` : '—'}
                  </span>
                </div>
                <div>
                  <span className="block text-[11px] text-slate-600 dark:text-slate-400">
                    Recovery
                  </span>
                  <span className="font-mono-num text-base font-bold text-[#047857] dark:text-[#22D3A5]">
                    {drawerStats.recRate !== null ? `${drawerStats.recRate.toFixed(1)}%` : '—'}
                  </span>
                </div>
              </div>
            </div>

            <div className="mt-5">
              <h4 className="text-xs font-semibold text-slate-900 dark:text-white">
                Monthly Trajectory: Rural vs Urban (%)
              </h4>
              <div className="mt-3 h-56 w-full min-w-0">
                <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                  <LineChart data={drawerStats.trend} margin={{ top: 8, right: 8, left: -8, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} vertical={false} />
                    <XAxis
                      dataKey="monthLabel"
                      tick={{ fill: axisTick, fontSize: 10 }}
                      interval="preserveStartEnd"
                    />
                    <YAxis
                      tick={{ fill: axisTick, fontSize: 10 }}
                      width={38}
                      tickFormatter={(v) => `${v}%`}
                    />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: isDark ? '#111827' : '#ffffff',
                        borderColor: isDark ? '#334155' : '#e2e8f0',
                        borderRadius: '0.75rem',
                        fontSize: '12px',
                      }}
                    />
                    <Legend wrapperStyle={{ fontSize: '11px' }} />
                    {drawerStats.lockdownStart && drawerStats.lockdownEnd && (
                      <ReferenceArea
                        x1={drawerStats.lockdownStart}
                        x2={drawerStats.lockdownEnd}
                        fill="#FF5A4E"
                        fillOpacity={0.1}
                      />
                    )}
                    <Line
                      type="linear"
                      dataKey="rural"
                      name="Rural"
                      stroke="#14B8A6"
                      strokeWidth={2.2}
                      dot={{ r: 2.5 }}
                      isAnimationActive={false}
                      connectNulls
                    />
                    <Line
                      type="linear"
                      dataKey="urban"
                      name="Urban"
                      stroke="#8B5CF6"
                      strokeWidth={2.2}
                      strokeDasharray="4 2"
                      dot={{ r: 2.5 }}
                      isAnimationActive={false}
                      connectNulls
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </div>

            <p className="mt-4 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
              Average observed employed workforce across available rows:{' '}
              <span className="font-mono-num font-semibold text-slate-900 dark:text-white">
                {drawerStats.avgEmployedMillions.toFixed(2)}M
              </span>
              .
            </p>
          </div>
        </div>
      )}
    </section>
  );
}

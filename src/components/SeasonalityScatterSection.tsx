import { AlertCircle } from 'lucide-react';
import { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ReferenceLine,
  ResponsiveContainer,
  Scatter,
  ScatterChart,
  Tooltip,
  XAxis,
  YAxis,
  ZAxis,
} from 'recharts';
import { CleanedRow, PeriodFilter, PeriodFlag, WeightMode } from '../types/unemployment';
import { computeSeasonalityStats } from '../utils/dataEngine';
import { ChartCard } from './ChartCard';
import { InfoTooltip } from './InfoTooltip';

interface SeasonalityScatterSectionProps {
  filteredRows: CleanedRow[];
  weightMode: WeightMode;
  isDark: boolean;
  onResetFilters: () => void;
}

interface ScatterDatum {
  state: string;
  monthLabel: string;
  area: 'Rural' | 'Urban';
  period: PeriodFlag;
  lfpr: number;
  unemp_rate: number;
  employedM: number;
}

const PERIOD_COLORS: Record<PeriodFlag, string> = {
  'Pre-Covid': '#5B5BF0',
  'Covid-hit': '#FF5A4E',
  Recovery: '#22D3A5',
};

function computeLinearTrend(points: ScatterDatum[]): {
  segment: [{ x: number; y: number }, { x: number; y: number }];
  correlation: number;
} | null {
  if (points.length < 3) return null;
  const n = points.length;
  let sumX = 0;
  let sumY = 0;
  let sumXY = 0;
  let sumXX = 0;
  let sumYY = 0;
  let minX = Infinity;
  let maxX = -Infinity;

  for (const p of points) {
    const x = p.lfpr;
    const y = p.unemp_rate;
    sumX += x;
    sumY += y;
    sumXY += x * y;
    sumXX += x * x;
    sumYY += y * y;
    if (x < minX) minX = x;
    if (x > maxX) maxX = x;
  }

  const denomX = n * sumXX - sumX * sumX;
  const denomY = n * sumYY - sumY * sumY;
  if (Math.abs(denomX) < 1e-6 || maxX <= minX) return null;

  const slope = (n * sumXY - sumX * sumY) / denomX;
  const intercept = (sumY - slope * sumX) / n;
  const r =
    denomY > 0 ? (n * sumXY - sumX * sumY) / Math.sqrt(denomX * denomY) : 0;

  let x1 = minX;
  let y1 = slope * x1 + intercept;
  let x2 = maxX;
  let y2 = slope * x2 + intercept;

  if (y1 < 0 && Math.abs(slope) > 1e-6) {
    x1 = -intercept / slope;
    y1 = 0;
  }
  if (y2 < 0 && Math.abs(slope) > 1e-6) {
    x2 = -intercept / slope;
    y2 = 0;
  }

  return {
    segment: [
      { x: Number(x1.toFixed(2)), y: Number(Math.max(0, y1).toFixed(2)) },
      { x: Number(x2.toFixed(2)), y: Number(Math.max(0, y2).toFixed(2)) },
    ],
    correlation: r,
  };
}

export function SeasonalityScatterSection({
  filteredRows,
  weightMode,
  isDark,
  onResetFilters,
}: SeasonalityScatterSectionProps) {
  const [excludeLockdown, setExcludeLockdown] = useState(true);
  const [scatterPeriod, setScatterPeriod] = useState<PeriodFilter>('All');

  const seasonalityStats = useMemo(
    () => computeSeasonalityStats(filteredRows, weightMode, excludeLockdown),
    [filteredRows, weightMode, excludeLockdown]
  );

  const scatterGrouped = useMemo(() => {
    const base =
      scatterPeriod === 'All'
        ? filteredRows
        : filteredRows.filter((r) => r.period === scatterPeriod);

    const mapped: ScatterDatum[] = base.map((r) => ({
      state: r.state,
      monthLabel: r.monthLabel,
      area: r.area,
      period: r.period,
      lfpr: Number(r.lfpr.toFixed(2)),
      unemp_rate: Number(r.unemp_rate.toFixed(2)),
      employedM: Number((r.employed / 1_000_000).toFixed(2)),
    }));

    return {
      all: mapped,
      preRural: mapped.filter((d) => d.period === 'Pre-Covid' && d.area === 'Rural'),
      preUrban: mapped.filter((d) => d.period === 'Pre-Covid' && d.area === 'Urban'),
      covidRural: mapped.filter((d) => d.period === 'Covid-hit' && d.area === 'Rural'),
      covidUrban: mapped.filter((d) => d.period === 'Covid-hit' && d.area === 'Urban'),
      recRural: mapped.filter((d) => d.period === 'Recovery' && d.area === 'Rural'),
      recUrban: mapped.filter((d) => d.period === 'Recovery' && d.area === 'Urban'),
      trend: computeLinearTrend(mapped),
    };
  }, [filteredRows, scatterPeriod]);

  const maxBoxVal = useMemo(() => {
    if (seasonalityStats.length === 0) return 50;
    const peak = Math.max(...seasonalityStats.map((s) => s.max));
    return Math.max(20, Math.ceil(peak / 10) * 10);
  }, [seasonalityStats]);

  const gridStroke = isDark ? '#1E293B' : '#E2E8F0';
  const axisTick = isDark ? '#CBD5E1' : '#334155';

  const shockToggleControl = (
    <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200">
      <input
        type="checkbox"
        checked={excludeLockdown}
        onChange={(e) => setExcludeLockdown(e.target.checked)}
        className="h-3.5 w-3.5 rounded border-slate-300 text-[#5B5BF0] focus:ring-[#5B5BF0]"
      />
      <span>Exclude Apr–May 2020 shock</span>
    </label>
  );

  return (
    <div className="space-y-6">
      {/* Section 6: Seasonality & Patterns (strictly equal width 2-column grid) */}
      <section id="seasonality" aria-label="Seasonality and monthly dispersion">
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <div className="min-w-0">
            <ChartCard
              eyebrow="Seasonality · Monthly Means"
              eyebrowTone={excludeLockdown ? 'indigo' : 'coral'}
              ariaLabel="Month of year average unemployment"
              title={
                excludeLockdown
                  ? 'Pre-Covid monthly averages stay stable'
                  : 'April and May drive monthly averages'
              }
              subtitle="Calendar-month average unemployment rate across available observations."
              units="Unemployment Rate (%)"
              exportFilename="seasonality_month_averages"
              isDark={isDark}
              isEmpty={seasonalityStats.length === 0}
              onResetFilters={onResetFilters}
              controls={shockToggleControl}
              footerNote={
                <div className="flex items-start gap-2">
                  <AlertCircle
                    className="mt-0.5 h-4 w-4 shrink-0 text-[#D97706] dark:text-[#FFB020]"
                    aria-hidden="true"
                  />
                  <span>
                    <strong>Caveat:</strong> Only 14 months of data exist (May 2019 – Jun 2020),
                    so seasonal patterns are indicative, not conclusive. Only May and June
                    appear twice.
                  </span>
                </div>
              }
            >
              <div className="h-72 w-full min-w-0">
                <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                  <BarChart
                    data={seasonalityStats.map((s) => ({
                      monthName: s.monthName,
                      mean: Number(s.mean.toFixed(2)),
                    }))}
                    margin={{ top: 10, right: 8, left: 0, bottom: 4 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} vertical={false} />
                    <XAxis
                      dataKey="monthName"
                      interval={0}
                      tick={{ fill: axisTick, fontSize: 10 }}
                      tickLine={false}
                      axisLine={{ stroke: gridStroke }}
                    />
                    <YAxis
                      width={36}
                      tick={{ fill: axisTick, fontSize: 10.5 }}
                      tickLine={false}
                      axisLine={false}
                      tickFormatter={(v) => `${v}%`}
                    />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: isDark ? '#111827' : '#FFFFFF',
                        borderColor: isDark ? '#334155' : '#E2E8F0',
                        borderRadius: '0.75rem',
                        fontSize: '12px',
                      }}
                      formatter={(v: unknown) => [`${Number(v).toFixed(1)}%`, 'Month Avg']}
                    />
                    <Bar dataKey="mean" radius={[4, 4, 0, 0]} isAnimationActive={false}>
                      {seasonalityStats.map((entry) => {
                        const isShockMonth =
                          !excludeLockdown &&
                          (entry.monthName === 'Apr' || entry.monthName === 'May');
                        return (
                          <Cell
                            key={entry.monthName}
                            fill={
                              isShockMonth
                                ? '#FF5A4E'
                                : isDark
                                  ? '#7C7CF8'
                                  : '#5B5BF0'
                            }
                          />
                        );
                      })}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </ChartCard>
          </div>

          {/* Custom Box Plot by Month */}
          <div className="min-w-0">
            <ChartCard
              eyebrow="Seasonality · Dispersion"
              eyebrowTone={excludeLockdown ? 'indigo' : 'coral'}
              ariaLabel="Box plot of unemployment dispersion by month"
              title={
                excludeLockdown
                  ? 'Pre-Covid spread across states stays stable'
                  : 'Regional spread widens sharply in Apr-May 2020'
              }
              subtitle="Box-and-whisker distribution per month (min, 25th percentile, median, 75th percentile, and max)."
              units="Unemployment Rate (%)"
              exportFilename="seasonality_boxplot"
              isDark={isDark}
              isEmpty={seasonalityStats.length === 0}
              onResetFilters={onResetFilters}
              controls={shockToggleControl}
            >
              <div className="w-full">
                <svg
                  viewBox="0 0 540 278"
                  className="h-72 w-full overflow-visible"
                  role="img"
                  aria-label="Box plot showing minimum, quartiles, median, and maximum unemployment rate per calendar month"
                >
                  {[0, 0.25, 0.5, 0.75, 1].map((frac) => {
                    const val = Math.round(maxBoxVal * frac);
                    const y = 234 - frac * 198;
                    return (
                      <g key={frac}>
                        <line
                          x1="46"
                          y1={y}
                          x2="526"
                          y2={y}
                          stroke={isDark ? '#1E293B' : '#E2E8F0'}
                          strokeDasharray="3 3"
                        />
                        <text
                          x="40"
                          y={y + 4}
                          textAnchor="end"
                          fill={axisTick}
                          fontSize="11"
                        >
                          {val}%
                        </text>
                      </g>
                    );
                  })}

                  {seasonalityStats.map((stat, idx) => {
                    const plotWidth = 480;
                    const slotW = plotWidth / Math.max(seasonalityStats.length, 1);
                    const cx = 46 + idx * slotW + slotW / 2;
                    const yOf = (v: number) => 234 - (v / maxBoxVal) * 198;
                    const yMin = yOf(stat.min);
                    const yQ1 = yOf(stat.q1);
                    const yMed = yOf(stat.median);
                    const yQ3 = yOf(stat.q3);
                    const yMax = yOf(stat.max);
                    const boxW = Math.min(22, slotW * 0.52);
                    const isShockMonth =
                      !excludeLockdown &&
                      (stat.monthName === 'Apr' || stat.monthName === 'May');

                    return (
                      <g key={stat.monthName}>
                        <title>
                          {`${stat.monthName}: Min ${stat.min.toFixed(1)}%, Q1 ${stat.q1.toFixed(
                            1
                          )}%, Median ${stat.median.toFixed(1)}%, Q3 ${stat.q3.toFixed(
                            1
                          )}%, Max ${stat.max.toFixed(1)}%`}
                        </title>
                        <line
                          x1={cx}
                          y1={yMax}
                          x2={cx}
                          y2={yMin}
                          stroke={isDark ? '#64748B' : '#94A3B8'}
                          strokeWidth="1.5"
                        />
                        <line
                          x1={cx - 5}
                          y1={yMax}
                          x2={cx + 5}
                          y2={yMax}
                          stroke={isDark ? '#64748B' : '#94A3B8'}
                          strokeWidth="1.5"
                        />
                        <line
                          x1={cx - 5}
                          y1={yMin}
                          x2={cx + 5}
                          y2={yMin}
                          stroke={isDark ? '#64748B' : '#94A3B8'}
                          strokeWidth="1.5"
                        />
                        <rect
                          x={cx - boxW / 2}
                          y={yQ3}
                          width={boxW}
                          height={Math.max(3, yQ1 - yQ3)}
                          rx="3"
                          fill={isShockMonth ? '#FF5A4E' : '#5B5BF0'}
                          fillOpacity={isDark ? 0.55 : 0.35}
                          stroke={isShockMonth ? '#FF5A4E' : isDark ? '#818CF8' : '#5B5BF0'}
                          strokeWidth="1.5"
                        />
                        <line
                          x1={cx - boxW / 2}
                          y1={yMed}
                          x2={cx + boxW / 2}
                          y2={yMed}
                          stroke={isDark ? '#F8FAFC' : '#0F172A'}
                          strokeWidth="2.2"
                        />
                        <text
                          x={cx}
                          y="258"
                          textAnchor="middle"
                          fill={axisTick}
                          fontSize="11.5"
                          fontWeight="500"
                        >
                          {stat.monthName}
                        </text>
                      </g>
                    );
                  })}
                </svg>
              </div>
            </ChartCard>
          </div>
        </div>
      </section>

      {/* Section 7: Unemployment vs Labour Participation */}
      <section id="lfpr" aria-label="Unemployment versus labour participation">
        <ChartCard
          eyebrow="Labour participation vs unemployment"
          eyebrowTone="indigo"
          ariaLabel="Scatter plot of LFPR versus unemployment rate"
          title="Covid months sit higher, but unemployment and labour participation are not linearly related (r about 0)"
          subtitle="Each point is one state-area-month observation. Colour shows period, shape shows area, and bubble size reflects employed headcount."
          units="LFPR (%) vs Unemployment Rate (%)"
          exportFilename="lfpr_vs_unemployment_scatter"
          isDark={isDark}
          isEmpty={scatterGrouped.all.length === 0}
          onResetFilters={onResetFilters}
          controls={
            <div className="flex flex-wrap items-center gap-2">
              <div className="flex flex-wrap items-center gap-1 rounded-lg bg-slate-100 p-1 dark:bg-slate-800">
                {(['All', 'Pre-Covid', 'Covid-hit', 'Recovery'] as PeriodFilter[]).map((p) => (
                  <button
                    key={p}
                    type="button"
                    onClick={() => setScatterPeriod(p)}
                    aria-pressed={scatterPeriod === p}
                    className={`min-h-8 rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                      scatterPeriod === p
                        ? 'bg-[#5B5BF0] text-white shadow-xs'
                        : 'text-slate-700 hover:text-slate-950 dark:text-slate-300 dark:hover:text-white'
                    }`}
                  >
                    {p === 'All' ? 'All Periods' : p}
                  </button>
                ))}
              </div>
              <InfoTooltip
                label="How to read LFPR vs Unemployment"
                explanation="LFPR (x-axis) measures working-age labour force participation. Colour encodes the period (Pre-Covid, Covid-hit, Recovery) and shape encodes Rural (circle) vs Urban (triangle)."
              />
            </div>
          }
        >
          <div className="h-80 w-full min-w-0 sm:h-96">
            <ResponsiveContainer width="100%" height="100%" minWidth={0}>
              <ScatterChart margin={{ top: 12, right: 12, left: 0, bottom: 20 }}>
                <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} />
                <XAxis
                  type="number"
                  dataKey="lfpr"
                  name="LFPR"
                  domain={['auto', 'auto']}
                  tick={{ fill: axisTick, fontSize: 10.5 }}
                  tickFormatter={(v) => `${v}%`}
                  label={{
                    value: 'Labour Participation Rate (LFPR %)',
                    position: 'insideBottom',
                    offset: -12,
                    fill: axisTick,
                    fontSize: 11,
                  }}
                />
                <YAxis
                  type="number"
                  dataKey="unemp_rate"
                  name="Unemployment"
                  domain={[0, 'auto']}
                  tick={{ fill: axisTick, fontSize: 10.5 }}
                  tickFormatter={(v) => `${v}%`}
                  width={40}
                />
                <ZAxis type="number" dataKey="employedM" range={[24, 320]} name="Employed (M)" />

                {scatterGrouped.trend && (
                  <ReferenceLine
                    segment={scatterGrouped.trend.segment}
                    stroke={isDark ? '#94A3B8' : '#475569'}
                    strokeOpacity={0.45}
                    strokeDasharray="5 4"
                    strokeWidth={1.5}
                    ifOverflow="extendDomain"
                  />
                )}

                <Tooltip
                  cursor={{ strokeDasharray: '3 3' }}
                  content={({ active, payload }) => {
                    if (!active || !payload || payload.length === 0) return null;
                    const d = payload[0].payload as ScatterDatum;
                    return (
                      <div className="rounded-xl border border-slate-200 bg-white p-3 text-xs shadow-lg dark:border-slate-700 dark:bg-[#111827]">
                        <p className="font-semibold text-slate-900 dark:text-white">
                          {d.state} · {d.area} ({d.monthLabel})
                        </p>
                        <p className="mt-1 font-mono-num text-slate-700 dark:text-slate-300">
                          Unemployment: <strong>{d.unemp_rate.toFixed(1)}%</strong>
                        </p>
                        <p className="font-mono-num text-slate-700 dark:text-slate-300">
                          LFPR: <strong>{d.lfpr.toFixed(1)}%</strong>
                        </p>
                        <p className="font-mono-num text-slate-600 dark:text-slate-400">
                          Employed: {d.employedM.toFixed(2)}M · {d.period}
                        </p>
                      </div>
                    );
                  }}
                />

                {scatterGrouped.preRural.length > 0 && (
                  <Scatter
                    name="Pre-Covid · Rural"
                    data={scatterGrouped.preRural}
                    fill={PERIOD_COLORS['Pre-Covid']}
                    fillOpacity={0.6}
                    shape="circle"
                    isAnimationActive={false}
                  />
                )}
                {scatterGrouped.preUrban.length > 0 && (
                  <Scatter
                    name="Pre-Covid · Urban"
                    data={scatterGrouped.preUrban}
                    fill={PERIOD_COLORS['Pre-Covid']}
                    fillOpacity={0.6}
                    shape="triangle"
                    isAnimationActive={false}
                  />
                )}
                {scatterGrouped.covidRural.length > 0 && (
                  <Scatter
                    name="Covid-hit · Rural"
                    data={scatterGrouped.covidRural}
                    fill={PERIOD_COLORS['Covid-hit']}
                    fillOpacity={0.6}
                    shape="circle"
                    isAnimationActive={false}
                  />
                )}
                {scatterGrouped.covidUrban.length > 0 && (
                  <Scatter
                    name="Covid-hit · Urban"
                    data={scatterGrouped.covidUrban}
                    fill={PERIOD_COLORS['Covid-hit']}
                    fillOpacity={0.6}
                    shape="triangle"
                    isAnimationActive={false}
                  />
                )}
                {scatterGrouped.recRural.length > 0 && (
                  <Scatter
                    name="Recovery · Rural"
                    data={scatterGrouped.recRural}
                    fill={PERIOD_COLORS['Recovery']}
                    fillOpacity={0.6}
                    shape="circle"
                    isAnimationActive={false}
                  />
                )}
                {scatterGrouped.recUrban.length > 0 && (
                  <Scatter
                    name="Recovery · Urban"
                    data={scatterGrouped.recUrban}
                    fill={PERIOD_COLORS['Recovery']}
                    fillOpacity={0.6}
                    shape="triangle"
                    isAnimationActive={false}
                  />
                )}
              </ScatterChart>
            </ResponsiveContainer>
          </div>

          {/* Chart Legend including r value */}
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3 text-xs text-slate-700 dark:border-slate-800/80 dark:text-slate-300">
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-sm bg-[#5B5BF0]" aria-hidden="true" />
                <span>Pre-Covid</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-sm bg-[#FF5A4E]" aria-hidden="true" />
                <span>Covid-hit</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-sm bg-[#22D3A5]" aria-hidden="true" />
                <span>Recovery</span>
              </span>
              <span className="inline-flex items-center gap-1">
                <svg width="10" height="10" viewBox="0 0 10 10" aria-hidden="true">
                  <circle cx="5" cy="5" r="4" fill="currentColor" opacity="0.6" />
                </svg>
                <span>Rural</span>
              </span>
              <span className="inline-flex items-center gap-1">
                <svg width="10" height="10" viewBox="0 0 10 10" aria-hidden="true">
                  <polygon points="5,1 9,9 1,9" fill="currentColor" opacity="0.6" />
                </svg>
                <span>Urban</span>
              </span>
            </div>

            {scatterGrouped.trend && (
              <span className="inline-flex items-center gap-1.5 font-mono-num text-xs font-medium text-slate-700 dark:text-slate-300">
                <span
                  className="inline-block w-4 border-t-2 border-dashed border-slate-500 dark:border-slate-400"
                  aria-hidden="true"
                />
                <span>
                  Linear fit (r = {scatterGrouped.trend.correlation.toFixed(2)})
                </span>
              </span>
            )}
          </div>
        </ChartCard>
      </section>
    </div>
  );
}

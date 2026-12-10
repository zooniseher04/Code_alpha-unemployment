import { ArrowDownRight, ArrowUpRight, Info } from 'lucide-react';
import { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { CleanedRow, WeightMode } from '../types/unemployment';
import {
  computeBalancedEmploymentChange,
  computeRate,
  computeStateImpacts,
} from '../utils/dataEngine';
import { ChartCard } from './ChartCard';

interface CovidImpactSectionProps {
  allRows: CleanedRow[];
  areaLabel: string;
  weightMode: WeightMode;
  isDark: boolean;
  onSelectState: (state: string) => void;
  onResetFilters: () => void;
}

export function CovidImpactSection({
  allRows,
  areaLabel,
  weightMode,
  isDark,
  onSelectState,
  onResetFilters,
}: CovidImpactSectionProps) {
  const [hoveredState, setHoveredState] = useState<string | null>(null);

  const summary = useMemo(() => {
    const preRows = allRows.filter((r) => r.period === 'Pre-Covid');
    const covidRows = allRows.filter((r) => r.period === 'Covid-hit');
    const preAvg = computeRate(preRows, weightMode);
    const covidAvg = computeRate(covidRows, weightMode);
    const diffPp = covidAvg - preAvg;
    const multiplier = preAvg > 0 ? covidAvg / preAvg : 0;
    const balancedEmp = computeBalancedEmploymentChange(allRows);

    return { preAvg, covidAvg, diffPp, multiplier, balancedEmp };
  }, [allRows, weightMode]);

  const { rankedStates, excludedStates } = useMemo(() => {
    const allImpacts = computeStateImpacts(allRows, weightMode);
    const ranked = allImpacts
      .filter(
        (s) =>
          s.eligibleForRanking &&
          s.changePp !== null &&
          s.preCovidRate !== null &&
          s.covidHitRate !== null
      )
      .sort((a, b) => (b.changePp ?? 0) - (a.changePp ?? 0));

    const excluded = allImpacts
      .filter((s) => !s.eligibleForRanking)
      .sort((a, b) => a.state.localeCompare(b.state));

    return { rankedStates: ranked, excludedStates: excluded };
  }, [allRows, weightMode]);

  const divergingData = useMemo(() => {
    return rankedStates.map((s) => ({
      state: s.state,
      changePp: Number((s.changePp ?? 0).toFixed(2)),
      pre: Number((s.preCovidRate ?? 0).toFixed(1)),
      lockdown: Number((s.covidHitRate ?? 0).toFixed(1)),
    }));
  }, [rankedStates]);

  const topSurge = rankedStates[0];
  const gridStroke = isDark ? '#1e293b' : '#e2e8f0';
  const axisTick = isDark ? '#cbd5e1' : '#334155';

  const maxSlopeVal = useMemo(() => {
    const vals = rankedStates.flatMap((s) => [s.preCovidRate ?? 0, s.covidHitRate ?? 0]);
    return Math.max(40, Math.ceil(Math.max(...vals, 10) / 10) * 10);
  }, [rankedStates]);

  const topFiveStates = useMemo(
    () => new Set(rankedStates.slice(0, 5).map((s) => s.state)),
    [rankedStates]
  );

  const divergingChartHeight = Math.max(520, divergingData.length * 26);

  return (
    <section className="space-y-6" aria-label="Covid-19 Lockdown Impact">
      {/* Headline Callout Card */}
      <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-sm sm:p-6 dark:border-slate-800 dark:bg-[#111827]">
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div className="max-w-2xl">
            <p className="text-xs font-semibold tracking-wide text-[#D9382E] dark:text-[#FF7A70]">
              Lockdown Shock Comparison · {areaLabel}
            </p>
            <h2 className="mt-1 text-xl font-semibold tracking-tight text-slate-900 [text-wrap:balance] sm:text-2xl dark:text-white">
              Lockdown pushed unemployment up{' '}
              <span className="font-mono-num text-[#D9382E] dark:text-[#FF7A70]">
                +{summary.diffPp.toFixed(1)} pp
              </span>{' '}
              ({summary.multiplier.toFixed(1)}x Pre-Covid baseline)
            </h2>
            <p className="mt-1.5 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
              Comparing Pre-Covid (May 2019 – Mar 2020) against the Apr–May 2020
              nationwide lockdown months.
              {summary.balancedEmp.computable && (
                <>
                  {' '}
                  Across a{' '}
                  <strong className="font-medium text-slate-900 dark:text-white">
                    balanced panel
                  </strong>{' '}
                  of {summary.balancedEmp.pairCount} consistent state-area series, average monthly
                  employment changed by{' '}
                  <span className="font-mono-num font-semibold text-slate-900 dark:text-white">
                    {summary.balancedEmp.changePct.toFixed(1)}%
                  </span>{' '}
                  ({summary.balancedEmp.preAvgMillions.toFixed(1)}M →{' '}
                  {summary.balancedEmp.covidAvgMillions.toFixed(1)}M).
                </>
              )}
            </p>
          </div>

          <div className="grid grid-cols-2 gap-4 border-t border-slate-100 pt-4 md:border-t-0 md:border-l md:pl-6 md:pt-0 dark:border-slate-800">
            <div>
              <span className="text-xs text-slate-600 dark:text-slate-400">
                Pre-Covid Avg
              </span>
              <p className="mt-0.5 font-mono-num text-2xl font-bold text-slate-900 dark:text-white">
                {summary.preAvg.toFixed(1)}%
              </p>
            </div>
            <div>
              <span className="text-xs text-slate-600 dark:text-slate-400">
                Apr–May 2020
              </span>
              <p className="mt-0.5 font-mono-num text-2xl font-bold text-[#D9382E] dark:text-[#FF7A70]">
                {summary.covidAvg.toFixed(1)}%
              </p>
            </div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        {/* Diverging Bar Chart (Every state labelled, eligible states only) */}
        <div className="min-w-0 xl:col-span-7">
          <ChartCard
            eyebrow="Verified State Rankings"
            eyebrowTone="coral"
            ariaLabel="State unemployment change in percentage points"
            title={
              topSurge
                ? `${topSurge.state} jumped +${(topSurge.changePp ?? 0).toFixed(1)} pp during lockdown`
                : 'Change in unemployment rate by state'
            }
            subtitle={`Ranked across ${divergingData.length} states with >=500k avg employed and complete Pre-Covid & Apr–May coverage.`}
            units="Percentage points (pp)"
            exportFilename="covid_diverging_impact"
            isDark={isDark}
            isEmpty={divergingData.length === 0}
            onResetFilters={onResetFilters}
          >
            <div style={{ height: `${divergingChartHeight}px` }} className="w-full min-w-0">
              <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                <BarChart
                  data={divergingData}
                  layout="vertical"
                  margin={{ top: 4, right: 16, left: 0, bottom: 4 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} horizontal={false} />
                  <XAxis
                    type="number"
                    tick={{ fill: axisTick, fontSize: 10.5 }}
                    tickFormatter={(v) => `${v > 0 ? '+' : ''}${v}`}
                    axisLine={{ stroke: gridStroke }}
                  />
                  <YAxis
                    type="category"
                    dataKey="state"
                    width={110}
                    interval={0}
                    tick={{ fill: axisTick, fontSize: 10.5 }}
                    tickLine={false}
                    axisLine={false}
                  />
                  <ReferenceLine x={0} stroke={isDark ? '#475569' : '#94a3b8'} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: isDark ? '#111827' : '#ffffff',
                      borderColor: isDark ? '#334155' : '#e2e8f0',
                      borderRadius: '0.75rem',
                      fontSize: '12px',
                    }}
                    formatter={(value: unknown, _name, item) => {
                      const val = Number(value);
                      const payload = item?.payload as { pre?: number; lockdown?: number } | undefined;
                      return [
                        `${val > 0 ? '+' : ''}${val.toFixed(1)} pp (Pre: ${payload?.pre}% → Lockdown: ${payload?.lockdown}%)`,
                        'Change',
                      ];
                    }}
                  />
                  <Bar
                    dataKey="changePp"
                    radius={[4, 4, 4, 4]}
                    isAnimationActive={false}
                    onClick={(entry) => {
                      const st = (entry as unknown as { payload?: { state?: string } })?.payload?.state;
                      if (st) onSelectState(st);
                    }}
                    className="cursor-pointer"
                  >
                    {divergingData.map((entry) => (
                      <Cell
                        key={entry.state}
                        fill={
                          entry.changePp >= 0
                            ? '#FF5A4E'
                            : '#22D3A5'
                        }
                      />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
            <div className="mt-3 flex flex-wrap items-center gap-4 text-xs text-slate-700 dark:text-slate-300">
              <span className="inline-flex items-center gap-1 text-[#B42318] dark:text-[#FF8A80]">
                <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Higher unemployment (+pp)</span>
              </span>
              <span className="inline-flex items-center gap-1 text-[#047857] dark:text-[#4AE3BA]">
                <ArrowDownRight className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Lower unemployment (-pp)</span>
              </span>
            </div>
          </ChartCard>
        </div>

        {/* Before / After Slope Chart */}
        <div className="min-w-0 xl:col-span-5">
          <ChartCard
            eyebrow="Before & After Comparison"
            eyebrowTone="indigo"
            ariaLabel="Pre-Covid to lockdown slope comparison"
            title="Before & after slope across eligible states"
            subtitle="Top 5 steepest surges are highlighted in coral. Hover or click any line to inspect exact values."
            units="Unemployment Rate (%)"
            exportFilename="covid_slope_comparison"
            isDark={isDark}
            isEmpty={rankedStates.length === 0}
            onResetFilters={onResetFilters}
          >
            <div className="w-full">
              <svg
                viewBox="0 0 445 560"
                className="h-[440px] w-full select-none sm:h-[560px]"
                role="img"
                aria-label="Slope chart comparing Pre-Covid and Apr-May 2020 state unemployment rates"
              >
                <line
                  x1="96"
                  y1="36"
                  x2="96"
                  y2="520"
                  stroke={isDark ? '#334155' : '#cbd5e1'}
                  strokeWidth="1.5"
                />
                <line
                  x1="306"
                  y1="36"
                  x2="306"
                  y2="520"
                  stroke={isDark ? '#334155' : '#cbd5e1'}
                  strokeWidth="1.5"
                />
                <text
                  x="96"
                  y="20"
                  textAnchor="middle"
                  fill={isDark ? '#e2e8f0' : '#1e293b'}
                  fontSize="12"
                  fontWeight="600"
                >
                  Pre-Covid
                </text>
                <text
                  x="306"
                  y="20"
                  textAnchor="middle"
                  fill={isDark ? '#e2e8f0' : '#1e293b'}
                  fontSize="12"
                  fontWeight="600"
                >
                  Apr–May 2020
                </text>

                {[0, 15, 30, 45, 60].map((tick) => {
                  if (tick > maxSlopeVal) return null;
                  const y = 520 - (tick / maxSlopeVal) * 472;
                  return (
                    <g key={tick}>
                      <line
                        x1="90"
                        y1={y}
                        x2="312"
                        y2={y}
                        stroke={isDark ? '#1e293b' : '#f1f5f9'}
                        strokeDasharray="3 3"
                      />
                      <text
                        x="82"
                        y={y + 4}
                        textAnchor="end"
                        fill={isDark ? '#94a3b8' : '#64748b'}
                        fontSize="10.5"
                      >
                        {tick}%
                      </text>
                    </g>
                  );
                })}

                {rankedStates.map((st) => {
                  const pre = st.preCovidRate ?? 0;
                  const post = st.covidHitRate ?? 0;
                  const y1 = 520 - (pre / maxSlopeVal) * 472;
                  const y2 = 520 - (post / maxSlopeVal) * 472;
                  const isTop = topFiveStates.has(st.state);
                  const isHovered = hoveredState === st.state;
                  const isDown = (st.changePp ?? 0) < 0;

                  const strokeColor = isHovered
                    ? '#5B5BF0'
                    : isTop
                      ? '#FF5A4E'
                      : isDown
                        ? '#22D3A5'
                        : isDark
                          ? '#475569'
                          : '#cbd5e1';

                  return (
                    <g
                      key={st.state}
                      onMouseEnter={() => setHoveredState(st.state)}
                      onMouseLeave={() => setHoveredState(null)}
                      onClick={() => onSelectState(st.state)}
                      className="cursor-pointer"
                    >
                      <line
                        x1="96"
                        y1={y1}
                        x2="306"
                        y2={y2}
                        stroke={strokeColor}
                        strokeWidth={isHovered ? 3 : isTop ? 2.2 : 1.2}
                        strokeOpacity={
                          hoveredState ? (isHovered ? 1 : 0.22) : isTop ? 0.95 : 0.65
                        }
                      />
                      <circle cx="96" cy={y1} r={isHovered || isTop ? 3.5 : 2} fill={strokeColor} />
                      <circle cx="306" cy={y2} r={isHovered || isTop ? 3.5 : 2} fill={strokeColor} />
                      {(isHovered || isTop) && (
                        <text
                          x="314"
                          y={y2 + 4}
                          fill={
                            isHovered
                              ? isDark
                                ? '#a5b4fc'
                                : '#4338ca'
                              : isDark
                                ? '#f1f5f9'
                                : '#0f172a'
                          }
                          fontSize="10.5"
                          fontWeight="600"
                        >
                          {st.state} ({post.toFixed(1)}%)
                        </text>
                      )}
                    </g>
                  );
                })}
              </svg>

              {hoveredState && (
                <div className="mt-2 rounded-lg bg-[#F7F8FC] px-3 py-2 text-xs text-slate-800 dark:bg-slate-800 dark:text-slate-200">
                  {(() => {
                    const s = rankedStates.find((x) => x.state === hoveredState);
                    if (!s) return null;
                    return (
                      <span className="font-mono-num">
                        <strong>{s.state}</strong>: {s.preCovidRate?.toFixed(1)}% →{' '}
                        {s.covidHitRate?.toFixed(1)}% ({(s.changePp ?? 0) > 0 ? '+' : ''}
                        {s.changePp?.toFixed(1)} pp)
                      </span>
                    );
                  })()}
                </div>
              )}
            </div>
          </ChartCard>
        </div>
      </div>

      {/* Excluded States Muted Guardrail List */}
      {excludedStates.length > 0 && (
        <div className="rounded-2xl border border-slate-200/80 bg-white/80 p-4 shadow-xs dark:border-slate-800 dark:bg-[#111827]/80">
          <div className="flex items-start gap-2.5">
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-slate-500 dark:text-slate-400" aria-hidden="true" />
            <div className="min-w-0 flex-1">
              <h3 className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                Not ranked: small base or missing months ({excludedStates.length})
              </h3>
              <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">
                Excluded from ranking KPIs, diverging bars, and slope comparisons to prevent tiny workforces or inconsistent months from distorting results. Click any name to inspect its raw profile.
              </p>
              <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
                {excludedStates.map((item) => (
                  <button
                    key={item.state}
                    type="button"
                    onClick={() => onSelectState(item.state)}
                    className="flex flex-col rounded-xl border border-slate-200/80 bg-[#F7F8FC] px-3 py-2 text-left transition-colors hover:border-[#5B5BF0]/50 dark:border-slate-800 dark:bg-slate-900/70"
                  >
                    <span className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                      {item.state}
                    </span>
                    <span className="mt-0.5 text-[11px] text-slate-600 dark:text-slate-400">
                      {item.exclusionReason}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}

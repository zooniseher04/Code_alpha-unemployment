import { useMemo, useState } from 'react';
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ReferenceArea,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { CleanedRow, TrendMetric, WeightMode } from '../types/unemployment';
import { computeMonthlySeries, computeRate } from '../utils/dataEngine';
import { ChartCard } from './ChartCard';
import { InfoTooltip } from './InfoTooltip';

interface TrendExplorerSectionProps {
  filteredRows: CleanedRow[];
  allStates: string[];
  weightMode: WeightMode;
  isDark: boolean;
  onResetFilters: () => void;
}

const COMPARE_COLORS = ['#14B8A6', '#FFB020', '#FF5A4E', '#8B5CF6'];
const COMPARE_DASHES = ['0', '5 3', '2 2', '8 4'];

export function TrendExplorerSection({
  filteredRows,
  allStates,
  weightMode,
  isDark,
  onResetFilters,
}: TrendExplorerSectionProps) {
  const [metric, setMetric] = useState<TrendMetric>('unemp_rate');
  const [compareStates, setCompareStates] = useState<string[]>([]);

  const monthlySeries = useMemo(
    () => computeMonthlySeries(filteredRows, weightMode),
    [filteredRows, weightMode]
  );

  const chartData = useMemo(() => {
    const stateMonthMap = new Map<string, Map<string, number>>();
    if (compareStates.length > 0) {
      compareStates.forEach((st) => stateMonthMap.set(st, new Map()));
      const byStateMonth = new Map<string, CleanedRow[]>();
      for (const r of filteredRows) {
        if (!stateMonthMap.has(r.state)) continue;
        const key = `${r.state}__${r.yearMonth}`;
        const arr = byStateMonth.get(key);
        if (arr) arr.push(r);
        else byStateMonth.set(key, [r]);
      }
      byStateMonth.forEach((group, key) => {
        const [st, ym] = key.split('__');
        let val = 0;
        if (metric === 'unemp_rate') {
          val = computeRate(group, weightMode);
        } else if (metric === 'employed') {
          val = group.reduce((a, r) => a + r.employed, 0) / 1_000_000;
        } else {
          val = group.reduce((a, r) => a + r.lfpr, 0) / group.length;
        }
        stateMonthMap.get(st)!.set(ym, val);
      });
    }

    return monthlySeries.map((pt) => {
      const row: Record<string, string | number | null> = {
        monthLabel: pt.monthLabel,
        yearMonth: pt.yearMonth,
        primaryValue:
          metric === 'unemp_rate'
            ? Number(pt.activeRate.toFixed(2))
            : metric === 'employed'
              ? Number(pt.totalEmployedMillions.toFixed(2))
              : Number(pt.activeLfpr.toFixed(2)),
        secondaryValue:
          metric === 'unemp_rate'
            ? Number(
                (weightMode === 'weighted' ? pt.simpleRate : pt.weightedRate).toFixed(2)
              )
            : null,
      };
      compareStates.forEach((st) => {
        const v = stateMonthMap.get(st)?.get(pt.yearMonth);
        row[`state_${st}`] = v !== undefined ? Number(v.toFixed(2)) : null;
      });
      return row;
    });
  }, [monthlySeries, compareStates, filteredRows, metric, weightMode]);

  const lockdownStartLabel = useMemo(() => {
    const apr = monthlySeries.find((m) => m.yearMonth === '2020-04');
    if (apr) return apr.monthLabel;
    const mar = monthlySeries.find((m) => m.yearMonth === '2020-03');
    return mar?.monthLabel ?? null;
  }, [monthlySeries]);

  const lockdownEndLabel = useMemo(() => {
    const jun = monthlySeries.find((m) => m.yearMonth === '2020-06');
    if (jun) return jun.monthLabel;
    const may = monthlySeries.find((m) => m.yearMonth === '2020-05');
    return may?.monthLabel ?? null;
  }, [monthlySeries]);

  const dynamicHeadline = useMemo(() => {
    if (monthlySeries.length === 0) return 'Monthly labour trend across India';
    if (metric === 'unemp_rate') {
      const peak = monthlySeries.reduce(
        (b, c) => (c.activeRate > b.activeRate ? c : b),
        monthlySeries[0]
      );
      const pre = monthlySeries.filter((m) => m.period === 'Pre-Covid');
      const preMean =
        pre.length > 0
          ? pre.reduce((a, m) => a + m.activeRate, 0) / pre.length
          : monthlySeries[0].activeRate;
      const ratio = preMean > 0 ? peak.activeRate / preMean : 1;
      return ratio >= 1.8
        ? `Unemployment surged ${ratio.toFixed(1)}x to ${peak.activeRate.toFixed(1)}% in ${peak.monthLabel}`
        : `Unemployment peaked at ${peak.activeRate.toFixed(1)}% in ${peak.monthLabel}`;
    }
    if (metric === 'employed') {
      const trough = monthlySeries.reduce(
        (b, c) => (c.totalEmployedMillions < b.totalEmployedMillions ? c : b),
        monthlySeries[0]
      );
      return `Observed employment dipped to ${trough.totalEmployedMillions.toFixed(1)}M in ${trough.monthLabel}`;
    }
    const trough = monthlySeries.reduce(
      (b, c) => (c.activeLfpr < b.activeLfpr ? c : b),
      monthlySeries[0]
    );
    return `Labour participation fell to ${trough.activeLfpr.toFixed(1)}% in ${trough.monthLabel}`;
  }, [monthlySeries, metric]);

  const toggleCompareState = (st: string) => {
    if (compareStates.includes(st)) {
      setCompareStates((prev) => prev.filter((s) => s !== st));
    } else if (compareStates.length < 4) {
      setCompareStates((prev) => [...prev, st]);
    }
  };

  const gridStroke = isDark ? '#1e293b' : '#e2e8f0';
  const axisTick = isDark ? '#cbd5e1' : '#334155';
  const primaryColor = '#5B5BF0';
  const secondaryColor = isDark ? '#94a3b8' : '#64748b';

  const unitsLabel =
    metric === 'unemp_rate'
      ? 'Unemployment Rate (%)'
      : metric === 'employed'
        ? 'Estimated Employed (Millions)'
        : 'Labour Force Participation Rate (%)';

  return (
    <ChartCard
      eyebrow="Time-Series Explorer"
      eyebrowTone="indigo"
      ariaLabel="Monthly trend explorer"
      title={dynamicHeadline}
      subtitle="Straight-segment monthly series from May 2019 to June 2020, highlighting the nationwide lockdown starting 25 March 2020."
      units={unitsLabel}
      exportFilename={`india_trend_${metric}`}
      isDark={isDark}
      isEmpty={monthlySeries.length === 0}
      onResetFilters={onResetFilters}
      controls={
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1 rounded-xl bg-[#F7F8FC] p-1 dark:bg-slate-900">
            {(
              [
                { key: 'unemp_rate', label: 'Unemployment %' },
                { key: 'employed', label: 'Employed (M)' },
                { key: 'lfpr', label: 'LFPR %' },
              ] as { key: TrendMetric; label: string }[]
            ).map((opt) => (
              <button
                key={opt.key}
                type="button"
                onClick={() => setMetric(opt.key)}
                aria-pressed={metric === opt.key}
                className={`min-h-8 rounded-lg px-2.5 py-1 text-xs font-medium transition-all duration-200 whitespace-nowrap shrink-0 ${
                  metric === opt.key
                    ? 'bg-[#5B5BF0] text-white shadow-xs'
                    : 'text-slate-700 hover:text-slate-950 dark:text-slate-300 dark:hover:text-white'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
          {metric === 'lfpr' && (
            <InfoTooltip
              label="Labour Force Participation Rate (LFPR)"
              explanation="The share of the working-age population (15+ years) that is either employed or actively looking for work. A drop in LFPR during lockdown shows workers temporarily stopped seeking jobs altogether."
            />
          )}
        </div>
      }
      footerNote={
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-medium text-slate-800 dark:text-slate-200">
              Compare states (up to 4):
            </span>
            <select
              aria-label="Add state to trend comparison"
              value=""
              onChange={(e) => {
                if (e.target.value) toggleCompareState(e.target.value);
              }}
              className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs text-slate-800 focus:border-[#5B5BF0] focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
            >
              <option value="">+ Add state overlay</option>
              {allStates
                .filter((s) => !compareStates.includes(s))
                .map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
            </select>
            {compareStates.map((st, idx) => (
              <button
                key={st}
                type="button"
                onClick={() => toggleCompareState(st)}
                className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-2 py-0.5 text-xs font-medium text-slate-800 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
              >
                <span
                  className="inline-block h-2 w-2 rounded-xs"
                  style={{ backgroundColor: COMPARE_COLORS[idx % COMPARE_COLORS.length] }}
                  aria-hidden="true"
                />
                <span>{st}</span>
                <span aria-hidden="true">×</span>
              </button>
            ))}
          </div>
          {metric === 'employed' && (
            <span className="text-slate-600 dark:text-slate-400">
              Note: Raw monthly sums vary slightly where smaller UTs have missing months.
            </span>
          )}
        </div>
      }
    >
      <div className="h-80 w-full min-w-0 sm:h-96">
        <ResponsiveContainer width="100%" height="100%" minWidth={0}>
          <LineChart data={chartData} margin={{ top: 22, right: 14, left: 4, bottom: 8 }}>
            <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} vertical={false} />
            <XAxis
              dataKey="monthLabel"
              tick={{ fill: axisTick, fontSize: 10.5 }}
              tickLine={false}
              axisLine={{ stroke: gridStroke }}
              padding={{ left: 10, right: 10 }}
              interval="preserveStartEnd"
              minTickGap={26}
            />
            <YAxis
              tick={{ fill: axisTick, fontSize: 10.5 }}
              tickLine={false}
              axisLine={false}
              width={42}
              tickFormatter={(v) => (metric === 'employed' ? `${v}M` : `${v}%`)}
            />
            <Tooltip
              contentStyle={{
                backgroundColor: isDark ? '#111827' : '#ffffff',
                borderColor: isDark ? '#334155' : '#e2e8f0',
                borderRadius: '0.75rem',
                fontSize: '12px',
              }}
              formatter={(value: unknown, name: unknown) => {
                const num = Number(value);
                if (Number.isNaN(num)) return ['—', String(name)];
                return [
                  metric === 'employed' ? `${num.toFixed(2)}M` : `${num.toFixed(2)}%`,
                  String(name),
                ];
              }}
            />
            <Legend wrapperStyle={{ fontSize: '12px', paddingTop: '8px' }} />

            {lockdownStartLabel && lockdownEndLabel && (
              <ReferenceArea
                x1={lockdownStartLabel}
                x2={lockdownEndLabel}
                fill="#FF5A4E"
                fillOpacity={0.1}
              />
            )}

            {lockdownStartLabel && (
              <ReferenceLine
                x={lockdownStartLabel}
                stroke="#FF5A4E"
                strokeDasharray="4 4"
                label={({ viewBox }) => {
                  const vb = viewBox as { x?: number; y?: number };
                  if (typeof vb?.x !== 'number' || typeof vb?.y !== 'number') return null;
                  return (
                    <text
                      x={vb.x - 6}
                      y={vb.y + 14}
                      textAnchor="end"
                      fill={isDark ? '#FF8A80' : '#B42318'}
                      fontSize={10.5}
                      fontWeight={600}
                    >
                      Lockdown from 25 Mar 2020
                    </text>
                  );
                }}
              />
            )}

            <Line
              type="linear"
              dataKey="primaryValue"
              name={
                metric === 'unemp_rate'
                  ? weightMode === 'weighted'
                    ? 'National (Weighted)'
                    : 'National (Simple)'
                  : metric === 'employed'
                    ? 'Employed (Millions)'
                    : 'National LFPR'
              }
              stroke={primaryColor}
              strokeWidth={2.75}
              dot={{ r: 3.5, fill: primaryColor }}
              activeDot={{ r: 5 }}
              isAnimationActive={false}
            />

            {metric === 'unemp_rate' && compareStates.length === 0 && (
              <Line
                type="linear"
                dataKey="secondaryValue"
                name={
                  weightMode === 'weighted'
                    ? 'Simple Avg (Reference)'
                    : 'Weighted Avg (Reference)'
                }
                stroke={secondaryColor}
                strokeWidth={1.75}
                strokeDasharray="5 4"
                dot={false}
                isAnimationActive={false}
              />
            )}

            {compareStates.map((st, idx) => (
              <Line
                key={st}
                type="linear"
                dataKey={`state_${st}`}
                name={st}
                stroke={COMPARE_COLORS[idx % COMPARE_COLORS.length]}
                strokeWidth={2}
                strokeDasharray={COMPARE_DASHES[idx % COMPARE_DASHES.length]}
                dot={{ r: 2.5 }}
                isAnimationActive={false}
                connectNulls
              />
            ))}
          </LineChart>
        </ResponsiveContainer>
      </div>
    </ChartCard>
  );
}

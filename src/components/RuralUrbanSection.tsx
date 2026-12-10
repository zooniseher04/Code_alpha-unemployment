import { useMemo } from 'react';
import {
  Bar,
  BarChart,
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
import { CleanedRow, PeriodFlag, WeightMode } from '../types/unemployment';
import { computeMonthlySeries, computeRate } from '../utils/dataEngine';
import { ChartCard } from './ChartCard';

interface RuralUrbanSectionProps {
  filteredRows: CleanedRow[];
  weightMode: WeightMode;
  isDark: boolean;
  onResetFilters: () => void;
}

const PERIODS: PeriodFlag[] = ['Pre-Covid', 'Covid-hit', 'Recovery'];

export function RuralUrbanSection({
  filteredRows,
  weightMode,
  isDark,
  onResetFilters,
}: RuralUrbanSectionProps) {
  const periodComparison = useMemo(() => {
    return PERIODS.map((period) => {
      const subset = filteredRows.filter((r) => r.period === period);
      const rural = subset.filter((r) => r.area === 'Rural');
      const urban = subset.filter((r) => r.area === 'Urban');
      return {
        period,
        Rural: rural.length > 0 ? Number(computeRate(rural, weightMode).toFixed(2)) : null,
        Urban: urban.length > 0 ? Number(computeRate(urban, weightMode).toFixed(2)) : null,
      };
    }).filter((d) => d.Rural !== null || d.Urban !== null);
  }, [filteredRows, weightMode]);

  const monthlyComparison = useMemo(() => {
    return computeMonthlySeries(filteredRows, weightMode).map((m) => ({
      monthLabel: m.monthLabel,
      yearMonth: m.yearMonth,
      Rural: m.ruralRate !== null ? Number(m.ruralRate.toFixed(2)) : null,
      Urban: m.urbanRate !== null ? Number(m.urbanRate.toFixed(2)) : null,
    }));
  }, [filteredRows, weightMode]);

  const insightSummary = useMemo(() => {
    const ruralAll = filteredRows.filter((r) => r.area === 'Rural');
    const urbanAll = filteredRows.filter((r) => r.area === 'Urban');
    const ruralAvg = computeRate(ruralAll, weightMode);
    const urbanAvg = computeRate(urbanAll, weightMode);
    const gap = urbanAvg - ruralAvg;

    const covidRural = filteredRows.filter((r) => r.area === 'Rural' && r.period === 'Covid-hit');
    const covidUrban = filteredRows.filter((r) => r.area === 'Urban' && r.period === 'Covid-hit');
    const cRuralRate = covidRural.length > 0 ? computeRate(covidRural, weightMode) : null;
    const cUrbanRate = covidUrban.length > 0 ? computeRate(covidUrban, weightMode) : null;

    return { ruralAvg, urbanAvg, gap, cRuralRate, cUrbanRate };
  }, [filteredRows, weightMode]);

  const lockdownStart = monthlyComparison.find((m) => m.yearMonth === '2020-04')?.monthLabel;
  const lockdownEnd =
    monthlyComparison.find((m) => m.yearMonth === '2020-06')?.monthLabel ??
    monthlyComparison.find((m) => m.yearMonth === '2020-05')?.monthLabel;

  const gridStroke = isDark ? '#1e293b' : '#e2e8f0';
  const axisTick = isDark ? '#cbd5e1' : '#334155';

  return (
    <section id="rural-urban" className="grid grid-cols-1 gap-6 lg:grid-cols-12" aria-label="Rural vs Urban comparison">
      <div className="min-w-0 lg:col-span-5">
        <ChartCard
          eyebrow="Rural vs Urban Split"
          eyebrowTone="teal"
          ariaLabel="Rural versus urban unemployment by pandemic period"
          title={
            insightSummary.gap >= 0
              ? `Urban areas carried a +${insightSummary.gap.toFixed(1)} pp higher average rate`
              : `Rural areas averaged ${Math.abs(insightSummary.gap).toFixed(1)} pp higher`
          }
          subtitle="Grouped comparison across Pre-Covid, Covid-hit lockdown, and June 2020 recovery."
          units="Unemployment Rate (%)"
          exportFilename="rural_vs_urban_periods"
          isDark={isDark}
          isEmpty={periodComparison.length === 0}
          onResetFilters={onResetFilters}
          footerNote={
            <span>
              Across selected observations, Urban areas averaged{' '}
              <strong className="font-mono-num">{insightSummary.urbanAvg.toFixed(1)}%</strong>{' '}
              versus{' '}
              <strong className="font-mono-num">{insightSummary.ruralAvg.toFixed(1)}%</strong>{' '}
              in Rural areas
              {insightSummary.cUrbanRate !== null && insightSummary.cRuralRate !== null
                ? `, peaking at ${insightSummary.cUrbanRate.toFixed(1)}% vs ${insightSummary.cRuralRate.toFixed(1)}% during Apr–May 2020.`
                : '.'}
            </span>
          }
        >
          <div className="h-72 w-full min-w-0">
            <ResponsiveContainer width="100%" height="100%" minWidth={0}>
              <BarChart data={periodComparison} margin={{ top: 10, right: 12, left: 0, bottom: 4 }}>
                <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} vertical={false} />
                <XAxis
                  dataKey="period"
                  tick={{ fill: axisTick, fontSize: 11 }}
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
                    backgroundColor: isDark ? '#111827' : '#ffffff',
                    borderColor: isDark ? '#334155' : '#e2e8f0',
                    borderRadius: '0.75rem',
                    fontSize: '12px',
                  }}
                  formatter={(v: unknown, name: unknown) => [`${Number(v).toFixed(1)}%`, String(name)]}
                />
                <Legend wrapperStyle={{ fontSize: '12px' }} />
                <Bar dataKey="Rural" fill="#14B8A6" radius={[4, 4, 0, 0]} isAnimationActive={false} />
                <Bar dataKey="Urban" fill="#8B5CF6" radius={[4, 4, 0, 0]} isAnimationActive={false} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </ChartCard>
      </div>

      <div className="min-w-0 lg:col-span-7">
        <ChartCard
          eyebrow="Urban–Rural Trajectory"
          eyebrowTone="violet"
          ariaLabel="Rural versus urban monthly trajectory"
          title="Urban centres spiked higher; rural rate eased faster in June 2020"
          subtitle="Straight-segment monthly trajectory showing the lockdown band and June 2020 divergence."
          units="Unemployment Rate (%)"
          exportFilename="rural_vs_urban_trend"
          isDark={isDark}
          isEmpty={monthlyComparison.length === 0}
          onResetFilters={onResetFilters}
        >
          <div className="h-72 w-full min-w-0">
            <ResponsiveContainer width="100%" height="100%" minWidth={0}>
              <LineChart data={monthlyComparison} margin={{ top: 20, right: 12, left: 4, bottom: 4 }}>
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
                  width={36}
                  tick={{ fill: axisTick, fontSize: 10.5 }}
                  tickLine={false}
                  axisLine={false}
                  tickFormatter={(v) => `${v}%`}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: isDark ? '#111827' : '#ffffff',
                    borderColor: isDark ? '#334155' : '#e2e8f0',
                    borderRadius: '0.75rem',
                    fontSize: '12px',
                  }}
                  formatter={(v: unknown, name: unknown) => [`${Number(v).toFixed(1)}%`, String(name)]}
                />
                <Legend wrapperStyle={{ fontSize: '12px' }} />
                {lockdownStart && lockdownEnd && (
                  <ReferenceArea
                    x1={lockdownStart}
                    x2={lockdownEnd}
                    fill="#FF5A4E"
                    fillOpacity={0.1}
                  />
                )}
                {lockdownStart && (
                  <ReferenceLine
                    x={lockdownStart}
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
                  dataKey="Rural"
                  stroke="#14B8A6"
                  strokeWidth={2.5}
                  dot={{ r: 3 }}
                  isAnimationActive={false}
                  connectNulls
                />
                <Line
                  type="linear"
                  dataKey="Urban"
                  stroke="#8B5CF6"
                  strokeWidth={2.5}
                  strokeDasharray="6 3"
                  dot={{ r: 3 }}
                  isAnimationActive={false}
                  connectNulls
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </ChartCard>
      </div>
    </section>
  );
}

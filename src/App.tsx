import {
  Activity,
  Calendar,
  Flame,
  GitCompareArrows,
  RotateCcw,
  ShieldCheck,
  TrendingUp,
  Upload,
} from 'lucide-react';
import { DragEvent, Suspense, lazy, useEffect, useMemo, useRef, useState } from 'react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ReferenceArea,
  ReferenceDot,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { DataQualityPanel } from './components/DataQualityPanel';
import { FilterBar } from './components/FilterBar';
import { KpiCard } from './components/KpiCard';
import { EMBEDDED_UNEMPLOYMENT_CSV } from './data/embeddedCsv';
import { GlobalFilters } from './types/unemployment';
import {
  DATASET_SOURCE_NOTE,
  computeMonthlySeries,
  computeRate,
  computeStateImpacts,
  filterRows,
  generateDynamicInsights,
  parseAndCleanCsv,
} from './utils/dataEngine';

const TrendExplorerSection = lazy(() =>
  import('./components/TrendExplorerSection').then((m) => ({
    default: m.TrendExplorerSection,
  }))
);
const CovidImpactSection = lazy(() =>
  import('./components/CovidImpactSection').then((m) => ({
    default: m.CovidImpactSection,
  }))
);
const RegionalViewSection = lazy(() =>
  import('./components/RegionalViewSection').then((m) => ({
    default: m.RegionalViewSection,
  }))
);
const RuralUrbanSection = lazy(() =>
  import('./components/RuralUrbanSection').then((m) => ({
    default: m.RuralUrbanSection,
  }))
);
const SeasonalityScatterSection = lazy(() =>
  import('./components/SeasonalityScatterSection').then((m) => ({
    default: m.SeasonalityScatterSection,
  }))
);
const InsightsPolicySection = lazy(() =>
  import('./components/InsightsPolicySection').then((m) => ({
    default: m.InsightsPolicySection,
  }))
);
const DataTableSection = lazy(() =>
  import('./components/DataTableSection').then((m) => ({
    default: m.DataTableSection,
  }))
);
const HowBuiltSection = lazy(() =>
  import('./components/HowBuiltSection').then((m) => ({
    default: m.HowBuiltSection,
  }))
);

function SectionSkeleton({ heightClass = 'h-80' }: { heightClass?: string }) {
  return (
    <div
      aria-hidden="true"
      className={`${heightClass} w-full animate-pulse rounded-2xl border border-slate-200/80 bg-white/80 dark:border-slate-800 dark:bg-[#111827]/80`}
    />
  );
}

const DEFAULT_FILTERS: GlobalFilters = {
  area: 'All',
  period: 'All',
  states: [],
  weightMode: 'weighted',
};

const NAV_SECTIONS = [
  { id: 'trends', label: 'Trends' },
  { id: 'covid-impact', label: 'Covid Impact' },
  { id: 'regions', label: 'Regions' },
  { id: 'insights', label: 'Insights' },
  { id: 'data-table', label: 'Data Table' },
];

export default function App() {
  const [csvText, setCsvText] = useState<string>(EMBEDDED_UNEMPLOYMENT_CSV);
  const [customFilename, setCustomFilename] = useState<string | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [showUploadDropzone, setShowUploadDropzone] = useState(false);
  const [isDraggingFile, setIsDraggingFile] = useState(false);
  const [isRecalculating, setIsRecalculating] = useState(false);
  const [filters, setFilters] = useState<GlobalFilters>(DEFAULT_FILTERS);
  const [selectedDrawerState, setSelectedDrawerState] = useState<string | null>(null);
  const [activeNavSection, setActiveNavSection] = useState<string>('trends');

  const [isDark, setIsDark] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return window.matchMedia('(prefers-color-scheme: dark)').matches;
  });

  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const root = document.documentElement;
    if (isDark) root.classList.add('dark');
    else root.classList.remove('dark');
  }, [isDark]);

  useEffect(() => {
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const handler = (e: MediaQueryListEvent) => setIsDark(e.matches);
    mq.addEventListener('change', handler);
    return () => mq.removeEventListener('change', handler);
  }, []);

  // Track active section in sticky navigation
  useEffect(() => {
    if (typeof IntersectionObserver === 'undefined') return;
    const elements = NAV_SECTIONS.map((s) => document.getElementById(s.id)).filter(
      (el): el is HTMLElement => el !== null
    );
    if (elements.length === 0) return;

    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => b.intersectionRatio - a.intersectionRatio);
        if (visible[0]?.target?.id) {
          setActiveNavSection(visible[0].target.id);
        }
      },
      { rootMargin: '-22% 0px -60% 0px', threshold: [0.1, 0.35] }
    );

    elements.forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, []);

  const parsed = useMemo(() => parseAndCleanCsv(csvText), [csvText]);

  const allStates = useMemo(
    () => Array.from(new Set(parsed.rows.map((r) => r.state))).sort(),
    [parsed.rows]
  );

  const filteredRows = useMemo(
    () => filterRows(parsed.rows, filters),
    [parsed.rows, filters]
  );

  // Rows filtered only by area & state (ignoring period) for Pre vs Covid comparisons
  const areaStateFilteredRows = useMemo(
    () => filterRows(parsed.rows, { ...filters, period: 'All' }),
    [parsed.rows, filters]
  );

  // Hero national weighted series (always shows full 14-month arc for active weight mode)
  const heroSeries = useMemo(
    () => computeMonthlySeries(parsed.rows, filters.weightMode),
    [parsed.rows, filters.weightMode]
  );

  const heroPeakPoint = useMemo(() => {
    if (heroSeries.length === 0) return null;
    return heroSeries.reduce(
      (best, cur) => (cur.activeRate > best.activeRate ? cur : best),
      heroSeries[0]
    );
  }, [heroSeries]);

  const [animatedHeroPeak, setAnimatedHeroPeak] = useState<number>(
    heroPeakPoint?.activeRate ?? 21.6
  );

  useEffect(() => {
    const target = heroPeakPoint?.activeRate ?? 0;
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) {
      setAnimatedHeroPeak(target);
      return;
    }
    const start = 0;
    const duration = 550;
    const startTime = performance.now();
    let rafId = 0;
    const tick = (now: number) => {
      const progress = Math.min((now - startTime) / duration, 1);
      const eased = 1 - Math.pow(1 - progress, 3);
      setAnimatedHeroPeak(start + (target - start) * eased);
      if (progress < 1) rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [heroPeakPoint?.activeRate]);

  // KPI calculations (all dynamic + ranking guardrails applied)
  const kpis = useMemo(() => {
    const { weightMode } = filters;
    const activeSeries = computeMonthlySeries(filteredRows, weightMode);
    const baselineSeries = computeMonthlySeries(areaStateFilteredRows, weightMode);

    const latestPoint =
      activeSeries.length > 0 ? activeSeries[activeSeries.length - 1] : null;

    const preRows = areaStateFilteredRows.filter((r) => r.period === 'Pre-Covid');
    const preCovidAvg = preRows.length > 0 ? computeRate(preRows, weightMode) : null;

    const peakSource = activeSeries.length > 0 ? activeSeries : baselineSeries;
    const peakPoint =
      peakSource.length > 0
        ? peakSource.reduce(
            (best, cur) => (cur.activeRate > best.activeRate ? cur : best),
            peakSource[0]
          )
        : null;

    const ruralRows = filteredRows.filter((r) => r.area === 'Rural');
    const urbanRows = filteredRows.filter((r) => r.area === 'Urban');
    const ruralAvg = ruralRows.length > 0 ? computeRate(ruralRows, weightMode) : null;
    const urbanAvg = urbanRows.length > 0 ? computeRate(urbanRows, weightMode) : null;
    const ruralUrbanGap =
      ruralAvg !== null && urbanAvg !== null ? urbanAvg - ruralAvg : null;

    // Guardrail: ONLY rank states that have >=500k avg monthly employed & balanced Pre/Covid coverage
    const eligibleImpacts = computeStateImpacts(areaStateFilteredRows, weightMode).filter(
      (s) => s.eligibleForRanking && s.changePp !== null
    );
    const sortedByJump = [...eligibleImpacts].sort(
      (a, b) => (b.changePp ?? 0) - (a.changePp ?? 0)
    );
    const mostAffected = sortedByJump[0] ?? null;
    const leastAffected =
      sortedByJump.length > 0 ? sortedByJump[sortedByJump.length - 1] : null;

    const latestDeltaVsPre =
      latestPoint !== null && preCovidAvg !== null
        ? latestPoint.activeRate - preCovidAvg
        : null;
    const peakDeltaVsPre =
      peakPoint !== null && preCovidAvg !== null
        ? peakPoint.activeRate - preCovidAvg
        : null;

    return {
      latestPoint,
      latestDeltaVsPre,
      preCovidAvg,
      peakPoint,
      peakDeltaVsPre,
      ruralAvg,
      urbanAvg,
      ruralUrbanGap,
      mostAffected,
      leastAffected,
    };
  }, [filteredRows, areaStateFilteredRows, filters]);

  const dynamicInsights = useMemo(
    () => generateDynamicInsights(areaStateFilteredRows, filters.weightMode, parsed.quality),
    [areaStateFilteredRows, filters.weightMode, parsed.quality]
  );

  const handleFileProcess = async (file: File) => {
    setUploadError(null);
    if (!file.name.toLowerCase().endsWith('.csv') && file.type !== 'text/csv') {
      setUploadError('Please upload a valid .csv file with the required columns.');
      return;
    }

    setIsRecalculating(true);
    try {
      const content = await file.text();
      const check = parseAndCleanCsv(content);
      if (check.error) {
        setUploadError(check.error);
        return;
      }
      setCsvText(content);
      setCustomFilename(file.name);
      setFilters(DEFAULT_FILTERS);
      setSelectedDrawerState(null);
      setShowUploadDropzone(false);
    } finally {
      setTimeout(() => setIsRecalculating(false), 180);
    }
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDraggingFile(false);
    const file = e.dataTransfer.files?.[0];
    if (file) void handleFileProcess(file);
  };

  const handleResetDataset = () => {
    setCsvText(EMBEDDED_UNEMPLOYMENT_CSV);
    setCustomFilename(null);
    setUploadError(null);
    setFilters(DEFAULT_FILTERS);
    setSelectedDrawerState(null);
  };

  const areaContextLabel =
    filters.area === 'All' ? 'All Areas (Rural + Urban)' : `${filters.area} Only`;

  const hasAprLockdown = heroSeries.some((d) => d.monthLabel === 'Apr 20');
  const hasMayLockdown = heroSeries.some((d) => d.monthLabel === 'May 20');

  return (
    <div className="min-h-screen bg-[#F7F8FC] text-slate-900 transition-colors duration-200 dark:bg-[#090D16] dark:text-slate-100">
      {/* Sticky Top Bar with backdrop blur and active-section indicator */}
      <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/85 backdrop-blur-md dark:border-slate-800/80 dark:bg-[#0B1020]/90">
        <div className="mx-auto flex h-14 max-w-[1200px] items-center justify-between gap-6 px-4 sm:px-6 lg:px-8">
          <a
            href="#top"
            className="text-base font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0 sm:text-lg dark:text-white"
          >
            India Unemployment Insights
          </a>

          <nav
            aria-label="Primary sections"
            className="hidden h-full items-center gap-6 text-sm font-medium md:flex"
          >
            {NAV_SECTIONS.map((sec) => {
              const isActive = activeNavSection === sec.id;
              return (
                <a
                  key={sec.id}
                  href={`#${sec.id}`}
                  onClick={() => setActiveNavSection(sec.id)}
                  className={`relative flex h-full items-center whitespace-nowrap shrink-0 transition-colors duration-200 ${
                    isActive
                      ? 'font-semibold text-[#5B5BF0] dark:text-[#818CF8]'
                      : 'text-slate-600 hover:text-slate-950 dark:text-slate-300 dark:hover:text-white'
                  }`}
                >
                  <span>{sec.label}</span>
                  {isActive && (
                    <span
                      aria-hidden="true"
                      className="absolute right-0 bottom-0 left-0 h-[2.5px] rounded-t-sm bg-[#5B5BF0] dark:bg-[#818CF8]"
                    />
                  )}
                </a>
              );
            })}
          </nav>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => setShowUploadDropzone((v) => !v)}
              className="inline-flex min-h-9 items-center gap-1.5 rounded-lg bg-[#5B5BF0] px-3.5 py-1.5 text-xs font-medium text-white transition-colors duration-200 hover:bg-[#4949D8] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#5B5BF0] whitespace-nowrap shrink-0"
            >
              <Upload className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Upload CSV</span>
            </button>
          </div>
        </div>
      </header>

      {/* Dark Navy Hero (#0B1020) with Indigo-to-Violet Glow */}
      <section
        id="top"
        aria-label="Introduction and national peak headline"
        className="relative overflow-hidden bg-[#0B1020] text-white"
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              'radial-gradient(circle at 20% 20%, rgba(91, 91, 240, 0.28), transparent 48%), radial-gradient(circle at 82% 28%, rgba(139, 92, 246, 0.24), transparent 52%)',
          }}
        />

        <div className="relative mx-auto max-w-[1200px] px-4 pt-8 pb-16 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 items-center gap-8 lg:grid-cols-12">
            {/* Left: Headline & Subtitle */}
            <div className="space-y-4 lg:col-span-6">
              <div className="flex flex-wrap items-center gap-2 text-xs text-slate-300">
                <span className="font-medium text-[#A5B4FC]">
                  CodeAlpha Data Science Internship
                </span>
                <span aria-hidden="true" className="text-slate-500">
                  ·
                </span>
                <span>Task 2: Unemployment Analysis</span>
                <span aria-hidden="true" className="text-slate-500">
                  ·
                </span>
                <span className="font-mono-num text-slate-200">
                  {parsed.quality.rowCount} rows · {parsed.quality.regionCount} states/UTs ·{' '}
                  {parsed.quality.dateRangeLabel}
                </span>
              </div>

              <h1 className="text-3xl font-bold tracking-tight text-white [text-wrap:balance] sm:text-4xl">
                How India&rsquo;s Labour Market Absorbed the 2020 Lockdown Shock
              </h1>

              <p className="text-sm leading-relaxed text-slate-300 sm:text-base">
                An interactive state-by-state investigation of unemployment, labour force
                participation, and the rural–urban divide using employment-weighted national
                estimates and balanced-panel guardrails.
              </p>

              <p className="text-xs text-slate-400">{DATASET_SOURCE_NOTE}</p>

              {customFilename && (
                <div className="flex flex-wrap items-center gap-3 pt-1 text-xs">
                  <span className="text-slate-200">
                    Active file: <strong>{customFilename}</strong>
                  </span>
                  <button
                    type="button"
                    onClick={handleResetDataset}
                    className="inline-flex items-center gap-1 rounded-lg border border-white/20 bg-white/10 px-3 py-1.5 font-medium text-white hover:bg-white/15"
                  >
                    <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Restore default data</span>
                  </button>
                </div>
              )}
            </div>

            {/* Right: National Weighted Rate AreaChart + Animated Peak Readout */}
            <div className="lg:col-span-6">
              <div className="rounded-2xl border border-white/12 bg-white/[0.04] p-4 shadow-lg backdrop-blur-md sm:p-5">
                <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-white/10 pb-3">
                  <div>
                    <p className="text-xs font-semibold text-[#A5B4FC]">
                      National {filters.weightMode === 'weighted' ? 'Weighted' : 'Simple'} Rate
                    </p>
                    <p className="text-xs text-slate-300">May 2019 – Jun 2020 monthly trajectory</p>
                  </div>
                  {heroPeakPoint && (
                    <div className="text-right">
                      <span className="inline-flex items-baseline gap-1.5 rounded-lg bg-[#FF5A4E]/15 px-2.5 py-1 font-mono-num text-sm font-bold text-[#FF8A80]">
                        <span className="text-lg sm:text-xl">
                          {animatedHeroPeak.toFixed(1)}%
                        </span>
                        <span className="font-sans text-xs font-semibold text-[#FFB020]">
                          peak, {heroPeakPoint.monthLabel === 'Apr 20' ? 'Apr 2020' : heroPeakPoint.monthLabel}
                        </span>
                      </span>
                    </div>
                  )}
                </div>

                <div className="mt-3 h-52 w-full min-w-0 sm:h-56">
                  <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                    <AreaChart
                      data={heroSeries}
                      margin={{ top: 20, right: 14, left: 4, bottom: 6 }}
                    >
                      <defs>
                        <linearGradient id="heroIndigoGrad" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="0%" stopColor="#5B5BF0" stopOpacity={0.55} />
                          <stop offset="100%" stopColor="#5B5BF0" stopOpacity={0.02} />
                        </linearGradient>
                      </defs>
                      <CartesianGrid
                        strokeDasharray="3 3"
                        stroke="rgba(148, 163, 184, 0.16)"
                        vertical={false}
                      />
                      <XAxis
                        dataKey="monthLabel"
                        tick={{ fill: '#CBD5E1', fontSize: 10.5 }}
                        tickLine={false}
                        axisLine={{ stroke: 'rgba(148, 163, 184, 0.25)' }}
                        padding={{ left: 14, right: 10 }}
                        interval="preserveStartEnd"
                        minTickGap={26}
                      />
                      <YAxis
                        width={38}
                        tick={{ fill: '#CBD5E1', fontSize: 10.5 }}
                        tickLine={false}
                        axisLine={false}
                        domain={[0, 26]}
                        tickFormatter={(v) => `${v}%`}
                      />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: '#0B1020',
                          borderColor: 'rgba(255,255,255,0.18)',
                          borderRadius: '0.75rem',
                          fontSize: '12px',
                          color: '#F8FAFC',
                        }}
                        formatter={(v: unknown) => [`${Number(v).toFixed(1)}%`, 'National Rate']}
                      />
                      {hasAprLockdown && hasMayLockdown && (
                        <ReferenceArea
                          x1="Apr 20"
                          x2="May 20"
                          fill="#FF5A4E"
                          fillOpacity={0.14}
                        />
                      )}
                      {hasAprLockdown && (
                        <ReferenceLine
                          x="Apr 20"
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
                                fill="#FF8A80"
                                fontSize={10.5}
                                fontWeight={600}
                              >
                                Lockdown from 25 Mar 2020
                              </text>
                            );
                          }}
                        />
                      )}
                      <Area
                        type="linear"
                        dataKey="activeRate"
                        stroke="#818CF8"
                        strokeWidth={2.5}
                        fill="url(#heroIndigoGrad)"
                        dot={{ r: 2.5, fill: '#818CF8', strokeWidth: 0 }}
                        activeDot={{ r: 5, fill: '#FF5A4E' }}
                        isAnimationActive={false}
                      />
                      {heroPeakPoint && (
                        <ReferenceDot
                          x={heroPeakPoint.monthLabel}
                          y={heroPeakPoint.activeRate}
                          r={6}
                          fill="#FF5A4E"
                          stroke="#FFFFFF"
                          strokeWidth={2}
                        />
                      )}
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </div>
          </div>

          {/* Drag-and-drop CSV Upload Drawer inside hero when active */}
          {(showUploadDropzone || uploadError) && (
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setIsDraggingFile(true);
              }}
              onDragLeave={() => setIsDraggingFile(false)}
              onDrop={handleDrop}
              className={`mt-6 rounded-2xl border-2 border-dashed p-6 text-center transition-colors ${
                isDraggingFile
                  ? 'border-[#818CF8] bg-[#5B5BF0]/20'
                  : 'border-white/25 bg-white/[0.06]'
              }`}
            >
              <input
                ref={fileInputRef}
                type="file"
                accept=".csv,text/csv"
                className="sr-only"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) void handleFileProcess(file);
                }}
              />
              <p className="text-sm font-semibold text-white">
                Drop a CSV file here to re-compute the entire dashboard
              </p>
              <p className="mt-1 text-xs text-slate-300">
                Required columns: Region, Date (dd-mm-yyyy), Frequency, Estimated Unemployment Rate (%), Estimated Employed, Estimated Labour Participation Rate (%), Area.
              </p>
              {uploadError && (
                <p role="alert" className="mt-2 text-xs font-medium text-[#FF8A80]">
                  {uploadError}
                </p>
              )}
              <div className="mt-4 flex flex-wrap items-center justify-center gap-3">
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="rounded-lg bg-[#5B5BF0] px-4 py-2 text-xs font-medium text-white hover:bg-[#4949D8]"
                >
                  Choose CSV file
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShowUploadDropzone(false);
                    setUploadError(null);
                  }}
                  className="rounded-lg border border-white/25 px-4 py-2 text-xs font-medium text-slate-200 hover:bg-white/10"
                >
                  Cancel
                </button>
              </div>
            </div>
          )}
        </div>
      </section>

      {/* Glass-style KPI Row anchored above the fold */}
      <section
        aria-label="Headline labour market indicators"
        className="relative z-10 mx-auto -mt-10 max-w-[1200px] px-4 sm:px-6 lg:px-8"
      >
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
          <KpiCard
            label="Latest rate"
            topAccent="indigo"
            icon={<Activity className="h-3.5 w-3.5 text-[#5B5BF0] dark:text-[#818CF8]" />}
            value={kpis.latestPoint ? kpis.latestPoint.activeRate : null}
            contextLine={
              kpis.latestPoint ? `Month: ${kpis.latestPoint.monthLabel}` : 'No data'
            }
            delta={kpis.latestDeltaVsPre}
            deltaLabel="vs pre"
            deltaDirection="higher-worse"
            loading={isRecalculating}
            tooltip={{
              label: 'Latest National Rate',
              explanation:
                'Employment-weighted (or simple, if toggled) unemployment rate in the most recent month matching your active filters.',
            }}
          />

          <KpiCard
            label="Pre-Covid"
            topAccent="slate"
            icon={<Calendar className="h-3.5 w-3.5" />}
            value={kpis.preCovidAvg}
            contextLine="May 2019 – Mar 2020"
            loading={isRecalculating}
            tooltip={{
              label: 'Pre-Covid Average',
              explanation:
                'Average unemployment rate across all survey months prior to April 2020 for the selected area and states.',
            }}
          />

          <KpiCard
            label="Peak"
            topAccent="coral"
            icon={<Flame className="h-3.5 w-3.5 text-[#FF5A4E]" />}
            value={kpis.peakPoint ? kpis.peakPoint.activeRate : null}
            contextLine={
              kpis.peakPoint ? `Peaked in ${kpis.peakPoint.monthLabel}` : 'No data'
            }
            delta={kpis.peakDeltaVsPre}
            deltaLabel="vs base"
            deltaDirection="higher-worse"
            loading={isRecalculating}
          />

          <KpiCard
            label="Urban-rural gap"
            topAccent="violet"
            icon={<GitCompareArrows className="h-3.5 w-3.5 text-[#8B5CF6]" />}
            value={kpis.ruralUrbanGap}
            suffix=" pp"
            contextLine={
              kpis.urbanAvg !== null && kpis.ruralAvg !== null
                ? `Urban ${kpis.urbanAvg.toFixed(1)}% · Rural ${kpis.ruralAvg.toFixed(1)}%`
                : 'Select All Areas to compare'
            }
            loading={isRecalculating}
            tooltip={{
              label: 'Urban minus Rural Gap',
              explanation:
                'Difference in percentage points (pp) between Urban and Rural average unemployment rates. Positive means Urban unemployment was higher.',
            }}
          />

          <KpiCard
            label="Most affected"
            topAccent="coral"
            icon={<TrendingUp className="h-3.5 w-3.5 text-[#FF5A4E]" />}
            value={kpis.mostAffected?.covidHitRate ?? null}
            displayText={kpis.mostAffected ? kpis.mostAffected.state : '—'}
            contextLine={
              kpis.mostAffected
                ? `${(kpis.mostAffected.preCovidRate ?? 0).toFixed(1)}% to ${(kpis.mostAffected.covidHitRate ?? 0).toFixed(1)}%`
                : 'Needs >=500k + Pre/Covid'
            }
            delta={kpis.mostAffected?.changePp ?? null}
            deltaDirection="higher-worse"
            loading={isRecalculating}
            tooltip={{
              label: 'Ranked State Guardrail',
              explanation:
                'Only ranks states with >=500,000 avg employed and complete Pre-Covid + Apr–May 2020 coverage.',
            }}
          />

          <KpiCard
            label="Smallest change"
            topAccent="mint"
            icon={<ShieldCheck className="h-3.5 w-3.5 text-[#047857] dark:text-[#22D3A5]" />}
            value={kpis.leastAffected?.covidHitRate ?? null}
            displayText={kpis.leastAffected ? kpis.leastAffected.state : '—'}
            contextLine={
              kpis.leastAffected
                ? `${kpis.leastAffected.state}: ${(kpis.leastAffected.preCovidRate ?? 0).toFixed(1)}% to ${(kpis.leastAffected.covidHitRate ?? 0).toFixed(1)}%${(kpis.leastAffected.preCovidRate ?? 0) >= 15 ? ', high baseline' : ''}`
                : 'Needs >=500k + Pre/Covid'
            }
            delta={kpis.leastAffected?.changePp ?? null}
            deltaDirection="higher-worse"
            loading={isRecalculating}
            tooltip={{
              label: 'Ranked State Guardrail',
              explanation:
                'Smallest lockdown delta among states meeting the >=500,000 workforce and balanced Pre/Covid coverage rule.',
            }}
          />
        </div>
      </section>

      <main className="mx-auto max-w-[1200px] space-y-8 px-4 pt-6 pb-10 sm:px-6 lg:px-8">
        {/* Global Filter Bar */}
        <FilterBar
          filters={filters}
          allStates={allStates}
          filteredCount={filteredRows.length}
          totalCount={parsed.rows.length}
          isDark={isDark}
          onToggleTheme={() => setIsDark((d) => !d)}
          onChange={setFilters}
          onReset={() => setFilters(DEFAULT_FILTERS)}
        />

        {/* Data Quality Panel */}
        <DataQualityPanel
          quality={parsed.quality}
          isCustomDataset={customFilename !== null}
        />

        {/* Section 2: Trend Explorer */}
        <div id="trends" className="scroll-mt-18">
          <Suspense fallback={<SectionSkeleton heightClass="h-96" />}>
            <TrendExplorerSection
              filteredRows={filteredRows}
              allStates={allStates}
              weightMode={filters.weightMode}
              isDark={isDark}
              onResetFilters={() => setFilters(DEFAULT_FILTERS)}
            />
          </Suspense>
        </div>

        {/* Section 3: Covid-19 Impact */}
        <div id="covid-impact" className="scroll-mt-18">
          <Suspense fallback={<SectionSkeleton heightClass="h-[520px]" />}>
            <CovidImpactSection
              allRows={areaStateFilteredRows}
              areaLabel={areaContextLabel}
              weightMode={filters.weightMode}
              isDark={isDark}
              onSelectState={(st) => setSelectedDrawerState(st)}
              onResetFilters={() => setFilters(DEFAULT_FILTERS)}
            />
          </Suspense>
        </div>

        {/* Section 4: Regional View + State Drawer */}
        <div id="regions" className="scroll-mt-18">
          <Suspense fallback={<SectionSkeleton heightClass="h-[580px]" />}>
            <RegionalViewSection
              allRows={parsed.rows}
              filteredRows={filteredRows}
              weightMode={filters.weightMode}
              isDark={isDark}
              selectedState={selectedDrawerState}
              onSelectState={setSelectedDrawerState}
              onResetFilters={() => setFilters(DEFAULT_FILTERS)}
            />
          </Suspense>
        </div>

        {/* Section 5: Rural vs Urban */}
        <Suspense fallback={<SectionSkeleton heightClass="h-80" />}>
          <RuralUrbanSection
            filteredRows={filteredRows}
            weightMode={filters.weightMode}
            isDark={isDark}
            onResetFilters={() => setFilters(DEFAULT_FILTERS)}
          />
        </Suspense>

        {/* Section 6 & 7: Seasonality & LFPR Scatter */}
        <Suspense fallback={<SectionSkeleton heightClass="h-96" />}>
          <SeasonalityScatterSection
            filteredRows={filteredRows}
            weightMode={filters.weightMode}
            isDark={isDark}
            onResetFilters={() => setFilters(DEFAULT_FILTERS)}
          />
        </Suspense>

        {/* Section 8: Insights & Policy */}
        <div id="insights" className="scroll-mt-18">
          <Suspense fallback={<SectionSkeleton heightClass="h-72" />}>
            <InsightsPolicySection insights={dynamicInsights} />
          </Suspense>
        </div>

        {/* Section 9: Data Table & Export */}
        <div id="data-table" className="scroll-mt-18">
          <Suspense fallback={<SectionSkeleton heightClass="h-96" />}>
            <DataTableSection
              rows={filteredRows}
              isDark={isDark}
              onSelectState={(st) => setSelectedDrawerState(st)}
            />
          </Suspense>
        </div>

        {/* Section 10: How I Built This (Python equivalent) */}
        <Suspense fallback={<SectionSkeleton heightClass="h-20" />}>
          <HowBuiltSection />
        </Suspense>

        <footer className="border-t border-slate-200 pt-6 pb-8 text-xs text-slate-600 dark:border-slate-800 dark:text-slate-400">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <span>
              India Unemployment Insights · CodeAlpha Data Science Internship (Task 2) ·{' '}
              {DATASET_SOURCE_NOTE}
            </span>
            <span>
              All calculations run client-side · Click any state bar, tile, or heatmap row for details.
            </span>
          </div>
        </footer>
      </main>
    </div>
  );
}

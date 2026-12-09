export type PeriodFlag = 'Pre-Covid' | 'Covid-hit' | 'Recovery';
export type AreaType = 'Rural' | 'Urban';
export type AreaFilter = 'All' | AreaType;
export type PeriodFilter = 'All' | PeriodFlag;
export type WeightMode = 'weighted' | 'simple';
export type TrendMetric = 'unemp_rate' | 'employed' | 'lfpr';

export interface CleanedRow {
  id: string;
  state: string;
  date: string; // ISO YYYY-MM-DD
  displayDate: string; // dd MMM yyyy
  freq: string;
  unemp_rate: number;
  employed: number;
  lfpr: number;
  area: AreaType;
  month: number; // 1-12
  year: number;
  monthName: string; // May, Jun, ...
  yearMonth: string; // YYYY-MM
  monthLabel: string; // May 19
  period: PeriodFlag;
}

export interface MissingCoverageItem {
  state: string;
  ruralCount: number;
  urbanCount: number;
  expectedMonths: number;
  missingRural: number;
  missingUrban: number;
}

export interface DataQualityReport {
  rowCount: number;
  regionCount: number;
  monthCount: number;
  dateRangeLabel: string;
  nullCount: number;
  duplicateCount: number;
  zeroRateRows: CleanedRow[];
  outlierRows: CleanedRow[];
  incompleteCoverage: MissingCoverageItem[];
  expectedMonthsPerSeries: number;
}

export interface GlobalFilters {
  area: AreaFilter;
  period: PeriodFilter;
  states: string[]; // empty = all states
  weightMode: WeightMode;
}

export interface MonthlyPoint {
  yearMonth: string;
  monthLabel: string;
  date: string;
  weightedRate: number;
  simpleRate: number;
  activeRate: number;
  weightedLfpr: number;
  simpleLfpr: number;
  activeLfpr: number;
  totalEmployedMillions: number;
  rowCount: number;
  ruralRate: number | null;
  urbanRate: number | null;
  period: PeriodFlag;
}

export interface StateImpact {
  state: string;
  preCovidRate: number | null;
  covidHitRate: number | null;
  recoveryRate: number | null;
  overallRate: number;
  changePp: number | null;
  avgMonthlyEmployed: number;
  avgLfpr: number;
  ruralAvg: number | null;
  urbanAvg: number | null;
  apr2020Rate: number | null;
  eligibleForRanking: boolean;
  exclusionReason: string | null;
}

export interface BalancedEmploymentChange {
  preAvgMillions: number;
  covidAvgMillions: number;
  changePct: number;
  pairCount: number;
  computable: boolean;
}

export interface SeasonalityBoxStat {
  month: number;
  monthName: string;
  mean: number;
  min: number;
  q1: number;
  median: number;
  q3: number;
  max: number;
  count: number;
}

export interface PolicyInsight {
  id: string;
  title: string;
  category: string;
  claimTag: 'Evidence from data' | 'Hypothesis';
  finding: string;
  hypothesisNote?: string;
  evidenceNumber: string;
  evidenceLabel: string;
  policySuggestion: string;
}

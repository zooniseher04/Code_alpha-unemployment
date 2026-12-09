import {
  AreaType,
  BalancedEmploymentChange,
  CleanedRow,
  DataQualityReport,
  GlobalFilters,
  MissingCoverageItem,
  MonthlyPoint,
  PeriodFlag,
  PolicyInsight,
  SeasonalityBoxStat,
  StateImpact,
  WeightMode,
} from '../types/unemployment';

const MONTH_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export const DATASET_SOURCE_NOTE =
  'Source: Unemployment in India dataset (provided for CodeAlpha Task 2)';

const REQUIRED_COLUMNS = [
  'Region',
  'Date',
  'Frequency',
  'Estimated Unemployment Rate (%)',
  'Estimated Employed',
  'Estimated Labour Participation Rate (%)',
  'Area',
];

function parseCsvLine(line: string): string[] {
  const result: string[] = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i += 1;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === ',' && !inQuotes) {
      result.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  result.push(current.trim());
  return result;
}

function parseDayFirstDate(raw: string): {
  iso: string;
  display: string;
  year: number;
  month: number;
  monthName: string;
  yearMonth: string;
  monthLabel: string;
} | null {
  const cleaned = raw.trim();
  const match = /^(\d{1,2})[-/](\d{1,2})[-/](\d{4})$/.exec(cleaned);
  if (!match) {
    return null;
  }
  const day = Number(match[1]);
  const month = Number(match[2]);
  const year = Number(match[3]);
  if (month < 1 || month > 12 || day < 1 || day > 31) {
    return null;
  }
  const mm = String(month).padStart(2, '0');
  const dd = String(day).padStart(2, '0');
  const monthName = MONTH_SHORT[month - 1];
  const shortYear = String(year).slice(-2);

  return {
    iso: `${year}-${mm}-${dd}`,
    display: `${dd} ${monthName} ${year}`,
    year,
    month,
    monthName,
    yearMonth: `${year}-${mm}`,
    monthLabel: `${monthName} ${shortYear}`,
  };
}

function derivePeriodFlag(isoDate: string): PeriodFlag {
  if (isoDate < '2020-04-01') return 'Pre-Covid';
  if (isoDate < '2020-06-01') return 'Covid-hit';
  return 'Recovery';
}

export function parseAndCleanCsv(csvText: string): {
  rows: CleanedRow[];
  quality: DataQualityReport;
  error?: string;
} {
  const lines = csvText
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .split('\n')
    .map((l) => l.trim())
    .filter((l) => l.length > 0);

  if (lines.length < 2) {
    return {
      rows: [],
      quality: emptyQualityReport(),
      error: 'The CSV file appears empty or missing data rows.',
    };
  }

  const headers = parseCsvLine(lines[0]).map((h) => h.trim());
  const colIndex: Record<string, number> = {};
  headers.forEach((h, idx) => {
    colIndex[h] = idx;
  });

  const missingCols = REQUIRED_COLUMNS.filter((col) => !(col in colIndex));
  if (missingCols.length > 0) {
    return {
      rows: [],
      quality: emptyQualityReport(),
      error: `Missing required column(s): ${missingCols.join(', ')}`,
    };
  }

  let nullCount = 0;
  const seenKeys = new Set<string>();
  let duplicateCount = 0;
  const cleaned: CleanedRow[] = [];

  for (let i = 1; i < lines.length; i += 1) {
    const cells = parseCsvLine(lines[i]);
    if (cells.length < headers.length) {
      nullCount += 1;
      continue;
    }

    const state = (cells[colIndex['Region']] ?? '').trim();
    const dateStr = (cells[colIndex['Date']] ?? '').trim();
    const freq = (cells[colIndex['Frequency']] ?? '').trim() || 'Monthly';
    const unempRaw = cells[colIndex['Estimated Unemployment Rate (%)']] ?? '';
    const empRaw = cells[colIndex['Estimated Employed']] ?? '';
    const lfprRaw = cells[colIndex['Estimated Labour Participation Rate (%)']] ?? '';
    const areaRaw = (cells[colIndex['Area']] ?? '').trim();

    if (!state || !dateStr || !unempRaw || !empRaw || !lfprRaw || !areaRaw) {
      nullCount += 1;
      continue;
    }

    const parsedDate = parseDayFirstDate(dateStr);
    const unemp_rate = Number(unempRaw);
    const employed = Number(empRaw);
    const lfpr = Number(lfprRaw);
    const area: AreaType = areaRaw.toLowerCase() === 'urban' ? 'Urban' : 'Rural';

    if (
      !parsedDate ||
      Number.isNaN(unemp_rate) ||
      Number.isNaN(employed) ||
      Number.isNaN(lfpr) ||
      (areaRaw.toLowerCase() !== 'rural' && areaRaw.toLowerCase() !== 'urban')
    ) {
      nullCount += 1;
      continue;
    }

    const dedupKey = `${state}__${area}__${parsedDate.iso}`;
    if (seenKeys.has(dedupKey)) {
      duplicateCount += 1;
      continue;
    }
    seenKeys.add(dedupKey);

    cleaned.push({
      id: `${dedupKey}__${i}`,
      state,
      date: parsedDate.iso,
      displayDate: parsedDate.display,
      freq,
      unemp_rate,
      employed,
      lfpr,
      area,
      month: parsedDate.month,
      year: parsedDate.year,
      monthName: parsedDate.monthName,
      yearMonth: parsedDate.yearMonth,
      monthLabel: parsedDate.monthLabel,
      period: derivePeriodFlag(parsedDate.iso),
    });
  }

  if (cleaned.length === 0) {
    return {
      rows: [],
      quality: emptyQualityReport(),
      error: 'No valid rows could be parsed from the uploaded CSV.',
    };
  }

  cleaned.sort((a, b) => {
    if (a.date !== b.date) return a.date.localeCompare(b.date);
    if (a.state !== b.state) return a.state.localeCompare(b.state);
    return a.area.localeCompare(b.area);
  });

  const uniqueMonths = Array.from(new Set(cleaned.map((r) => r.yearMonth))).sort();
  const uniqueStates = Array.from(new Set(cleaned.map((r) => r.state))).sort();
  const expectedMonths = uniqueMonths.length;

  const coverageMap = new Map<string, { rural: number; urban: number }>();
  uniqueStates.forEach((s) => coverageMap.set(s, { rural: 0, urban: 0 }));
  cleaned.forEach((r) => {
    const entry = coverageMap.get(r.state)!;
    if (r.area === 'Rural') entry.rural += 1;
    else entry.urban += 1;
  });

  const incompleteCoverage: MissingCoverageItem[] = [];
  coverageMap.forEach((counts, state) => {
    if (counts.rural < expectedMonths || counts.urban < expectedMonths) {
      incompleteCoverage.push({
        state,
        ruralCount: counts.rural,
        urbanCount: counts.urban,
        expectedMonths,
        missingRural: expectedMonths - counts.rural,
        missingUrban: expectedMonths - counts.urban,
      });
    }
  });
  incompleteCoverage.sort(
    (a, b) => b.missingRural + b.missingUrban - (a.missingRural + a.missingUrban)
  );

  const zeroRateRows = cleaned.filter((r) => r.unemp_rate === 0);
  const outlierRows = cleaned
    .filter((r) => r.unemp_rate >= 50)
    .sort((a, b) => b.unemp_rate - a.unemp_rate);

  const firstDisplay = cleaned[0].displayDate;
  const lastDisplay = cleaned[cleaned.length - 1].displayDate;

  return {
    rows: cleaned,
    quality: {
      rowCount: cleaned.length,
      regionCount: uniqueStates.length,
      monthCount: uniqueMonths.length,
      dateRangeLabel: `${firstDisplay} – ${lastDisplay}`,
      nullCount,
      duplicateCount,
      zeroRateRows,
      outlierRows,
      incompleteCoverage,
      expectedMonthsPerSeries: expectedMonths,
    },
  };
}

function emptyQualityReport(): DataQualityReport {
  return {
    rowCount: 0,
    regionCount: 0,
    monthCount: 0,
    dateRangeLabel: '—',
    nullCount: 0,
    duplicateCount: 0,
    zeroRateRows: [],
    outlierRows: [],
    incompleteCoverage: [],
    expectedMonthsPerSeries: 0,
  };
}

export function filterRows(rows: CleanedRow[], filters: GlobalFilters): CleanedRow[] {
  const stateSet = filters.states.length > 0 ? new Set(filters.states) : null;
  return rows.filter((r) => {
    if (filters.area !== 'All' && r.area !== filters.area) return false;
    if (filters.period !== 'All' && r.period !== filters.period) return false;
    if (stateSet && !stateSet.has(r.state)) return false;
    return true;
  });
}

export function computeWeightedRate(rows: CleanedRow[]): number {
  if (rows.length === 0) return 0;
  let weightedSum = 0;
  let totalEmployed = 0;
  for (const r of rows) {
    weightedSum += r.unemp_rate * r.employed;
    totalEmployed += r.employed;
  }
  if (totalEmployed <= 0) return computeSimpleRate(rows);
  return weightedSum / totalEmployed;
}

export function computeSimpleRate(rows: CleanedRow[]): number {
  if (rows.length === 0) return 0;
  return rows.reduce((acc, r) => acc + r.unemp_rate, 0) / rows.length;
}

export function computeRate(rows: CleanedRow[], mode: WeightMode): number {
  return mode === 'weighted' ? computeWeightedRate(rows) : computeSimpleRate(rows);
}

export function computeWeightedLfpr(rows: CleanedRow[]): number {
  if (rows.length === 0) return 0;
  let weightedSum = 0;
  let totalEmployed = 0;
  for (const r of rows) {
    weightedSum += r.lfpr * r.employed;
    totalEmployed += r.employed;
  }
  if (totalEmployed <= 0) return computeSimpleLfpr(rows);
  return weightedSum / totalEmployed;
}

export function computeSimpleLfpr(rows: CleanedRow[]): number {
  if (rows.length === 0) return 0;
  return rows.reduce((acc, r) => acc + r.lfpr, 0) / rows.length;
}

export function computeMonthlySeries(rows: CleanedRow[], mode: WeightMode): MonthlyPoint[] {
  const byMonth = new Map<string, CleanedRow[]>();
  for (const r of rows) {
    const arr = byMonth.get(r.yearMonth);
    if (arr) arr.push(r);
    else byMonth.set(r.yearMonth, [r]);
  }

  const keys = Array.from(byMonth.keys()).sort();
  return keys.map((ym) => {
    const group = byMonth.get(ym)!;
    const weightedRate = computeWeightedRate(group);
    const simpleRate = computeSimpleRate(group);
    const weightedLfpr = computeWeightedLfpr(group);
    const simpleLfpr = computeSimpleLfpr(group);
    const ruralRows = group.filter((r) => r.area === 'Rural');
    const urbanRows = group.filter((r) => r.area === 'Urban');
    const totalEmployed = group.reduce((acc, r) => acc + r.employed, 0);

    return {
      yearMonth: ym,
      monthLabel: group[0].monthLabel,
      date: group[0].date,
      weightedRate,
      simpleRate,
      activeRate: mode === 'weighted' ? weightedRate : simpleRate,
      weightedLfpr,
      simpleLfpr,
      activeLfpr: mode === 'weighted' ? weightedLfpr : simpleLfpr,
      totalEmployedMillions: totalEmployed / 1_000_000,
      rowCount: group.length,
      ruralRate: ruralRows.length > 0 ? computeRate(ruralRows, mode) : null,
      urbanRate: urbanRows.length > 0 ? computeRate(urbanRows, mode) : null,
      period: group[0].period,
    };
  });
}

export function computeBalancedEmploymentChange(rows: CleanedRow[]): BalancedEmploymentChange {
  const preMonths = Array.from(
    new Set(rows.filter((r) => r.period === 'Pre-Covid').map((r) => r.yearMonth))
  ).sort();
  const covidMonths = Array.from(
    new Set(rows.filter((r) => r.period === 'Covid-hit').map((r) => r.yearMonth))
  ).sort();

  if (preMonths.length === 0 || covidMonths.length < 2) {
    return {
      preAvgMillions: 0,
      covidAvgMillions: 0,
      changePct: 0,
      pairCount: 0,
      computable: false,
    };
  }

  const requiredMonths = [...preMonths, ...covidMonths];
  const pairMonths = new Map<string, Set<string>>();
  for (const r of rows) {
    const key = `${r.state}__${r.area}`;
    let set = pairMonths.get(key);
    if (!set) {
      set = new Set<string>();
      pairMonths.set(key, set);
    }
    set.add(r.yearMonth);
  }

  const balancedPairs = new Set<string>();
  pairMonths.forEach((monthsSet, key) => {
    if (requiredMonths.every((m) => monthsSet.has(m))) {
      balancedPairs.add(key);
    }
  });

  if (balancedPairs.size === 0) {
    return {
      preAvgMillions: 0,
      covidAvgMillions: 0,
      changePct: 0,
      pairCount: 0,
      computable: false,
    };
  }

  const balancedRows = rows.filter((r) => balancedPairs.has(`${r.state}__${r.area}`));

  const avgMonthlySum = (months: string[]) => {
    const total = months.reduce((acc, ym) => {
      const mSum = balancedRows
        .filter((r) => r.yearMonth === ym)
        .reduce((s, r) => s + r.employed, 0);
      return acc + mSum;
    }, 0);
    return total / months.length / 1_000_000;
  };

  const preAvgMillions = avgMonthlySum(preMonths);
  const covidAvgMillions = avgMonthlySum(covidMonths);
  const changePct =
    preAvgMillions > 0 ? ((covidAvgMillions - preAvgMillions) / preAvgMillions) * 100 : 0;

  return {
    preAvgMillions,
    covidAvgMillions,
    changePct,
    pairCount: balancedPairs.size,
    computable: true,
  };
}

export function computeStateImpacts(rows: CleanedRow[], mode: WeightMode): StateImpact[] {
  const byState = new Map<string, CleanedRow[]>();
  for (const r of rows) {
    const arr = byState.get(r.state);
    if (arr) arr.push(r);
    else byState.set(r.state, [r]);
  }

  const results: StateImpact[] = [];
  byState.forEach((group, state) => {
    const uniqueMonths = Array.from(new Set(group.map((r) => r.yearMonth)));
    const monthlyEmployedTotals = uniqueMonths.map((ym) =>
      group.filter((r) => r.yearMonth === ym).reduce((a, r) => a + r.employed, 0)
    );
    const avgMonthlyEmployed =
      monthlyEmployedTotals.length > 0
        ? monthlyEmployedTotals.reduce((a, b) => a + b, 0) / monthlyEmployedTotals.length
        : 0;

    const areasPresent = Array.from(new Set(group.map((r) => r.area)));
    const hasPre = group.some((r) => r.period === 'Pre-Covid');
    const hasAprAll = areasPresent.every((ar) =>
      group.some((r) => r.yearMonth === '2020-04' && r.area === ar)
    );
    const hasMayAll = areasPresent.every((ar) =>
      group.some((r) => r.yearMonth === '2020-05' && r.area === ar)
    );

    const reasons: string[] = [];
    if (avgMonthlyEmployed < 500_000) {
      reasons.push(`small workforce (${Math.round(avgMonthlyEmployed / 1000)}k avg employed)`);
    }
    if (!hasPre) {
      reasons.push('no Pre-Covid data');
    }
    if (!hasAprAll && !hasMayAll) {
      reasons.push('no Apr–May 2020 data');
    } else if (!hasAprAll) {
      reasons.push('no Apr 2020 data');
    } else if (!hasMayAll) {
      reasons.push('missing May 2020 data');
    }

    const eligibleForRanking = reasons.length === 0;
    const exclusionReason = eligibleForRanking ? null : reasons.join('; ');

    // Only compute Pre vs Covid change on balanced area months so we never compare mismatched months/areas across periods
    const balancedMonthSet = new Set<string>();
    uniqueMonths.forEach((ym) => {
      if (areasPresent.every((ar) => group.some((r) => r.yearMonth === ym && r.area === ar))) {
        balancedMonthSet.add(ym);
      }
    });

    const balancedRows = group.filter((r) => balancedMonthSet.has(r.yearMonth));
    const preRows = balancedRows.filter((r) => r.period === 'Pre-Covid');
    const covidRows = balancedRows.filter((r) => r.period === 'Covid-hit');
    const recRows = group.filter((r) => r.period === 'Recovery');
    const aprRows = group.filter((r) => r.yearMonth === '2020-04');
    const ruralRows = group.filter((r) => r.area === 'Rural');
    const urbanRows = group.filter((r) => r.area === 'Urban');

    const preCovidRate =
      eligibleForRanking && preRows.length > 0 ? computeRate(preRows, mode) : null;
    const covidHitRate =
      eligibleForRanking && covidRows.length > 0 ? computeRate(covidRows, mode) : null;
    const recoveryRate = recRows.length > 0 ? computeRate(recRows, mode) : null;
    const apr2020Rate = aprRows.length > 0 ? computeRate(aprRows, mode) : null;

    const changePp =
      eligibleForRanking && preCovidRate !== null && covidHitRate !== null
        ? covidHitRate - preCovidRate
        : null;

    const avgLfpr =
      mode === 'weighted' ? computeWeightedLfpr(group) : computeSimpleLfpr(group);

    results.push({
      state,
      preCovidRate,
      covidHitRate,
      recoveryRate,
      overallRate: computeRate(group, mode),
      changePp,
      avgMonthlyEmployed,
      avgLfpr,
      ruralAvg: ruralRows.length > 0 ? computeRate(ruralRows, mode) : null,
      urbanAvg: urbanRows.length > 0 ? computeRate(urbanRows, mode) : null,
      apr2020Rate,
      eligibleForRanking,
      exclusionReason,
    });
  });

  return results;
}

function quantile(sorted: number[], q: number): number {
  if (sorted.length === 0) return 0;
  const pos = (sorted.length - 1) * q;
  const base = Math.floor(pos);
  const rest = pos - base;
  if (sorted[base + 1] !== undefined) {
    return sorted[base] + rest * (sorted[base + 1] - sorted[base]);
  }
  return sorted[base];
}

export function computeSeasonalityStats(
  rows: CleanedRow[],
  mode: WeightMode,
  excludeLockdown: boolean
): SeasonalityBoxStat[] {
  const source = excludeLockdown ? rows.filter((r) => r.period !== 'Covid-hit') : rows;
  const byMonth = new Map<number, CleanedRow[]>();
  for (const r of source) {
    const arr = byMonth.get(r.month);
    if (arr) arr.push(r);
    else byMonth.set(r.month, [r]);
  }

  const monthOrder = [5, 6, 7, 8, 9, 10, 11, 12, 1, 2, 3, 4];
  const stats: SeasonalityBoxStat[] = [];

  for (const m of monthOrder) {
    const group = byMonth.get(m);
    if (!group || group.length === 0) continue;
    const vals = group.map((r) => r.unemp_rate).sort((a, b) => a - b);
    stats.push({
      month: m,
      monthName: MONTH_SHORT[m - 1],
      mean: computeRate(group, mode),
      min: vals[0],
      q1: quantile(vals, 0.25),
      median: quantile(vals, 0.5),
      q3: quantile(vals, 0.75),
      max: vals[vals.length - 1],
      count: vals.length,
    });
  }
  return stats;
}

export function generateDynamicInsights(
  allRows: CleanedRow[],
  mode: WeightMode,
  quality: DataQualityReport
): PolicyInsight[] {
  if (allRows.length === 0) return [];

  const monthly = computeMonthlySeries(allRows, mode);
  const preRows = allRows.filter((r) => r.period === 'Pre-Covid');
  const covidRows = allRows.filter((r) => r.period === 'Covid-hit');
  const recRows = allRows.filter((r) => r.period === 'Recovery');

  const preAvg = computeRate(preRows, mode);
  const covidAvg = computeRate(covidRows, mode);
  const recAvg = computeRate(recRows, mode);

  const peakMonth = monthly.reduce(
    (best, cur) => (cur.activeRate > best.activeRate ? cur : best),
    monthly[0]
  );

  const ruralAll = allRows.filter((r) => r.area === 'Rural');
  const urbanAll = allRows.filter((r) => r.area === 'Urban');
  const ruralAvg = computeRate(ruralAll, mode);
  const urbanAvg = computeRate(urbanAll, mode);
  const ruralCovid = computeRate(
    covidRows.filter((r) => r.area === 'Rural'),
    mode
  );
  const urbanCovid = computeRate(
    covidRows.filter((r) => r.area === 'Urban'),
    mode
  );

  const stateImpacts = computeStateImpacts(allRows, mode);
  const rankedStates = stateImpacts
    .filter((s) => s.eligibleForRanking && s.changePp !== null)
    .sort((a, b) => (b.changePp ?? 0) - (a.changePp ?? 0));

  const excludedStates = stateImpacts.filter((s) => !s.eligibleForRanking);

  const topSurgeStates = rankedStates.slice(0, 3).map((s) => s.state);
  const topSurgeDelta = rankedStates[0]?.changePp ?? 0;

  const highBaseline = [...stateImpacts]
    .filter((s) => s.eligibleForRanking && (s.preCovidRate ?? 0) > 0)
    .sort((a, b) => (b.preCovidRate ?? 0) - (a.preCovidRate ?? 0))
    .slice(0, 3);

  const ruralRec = computeRate(
    recRows.filter((r) => r.area === 'Rural'),
    mode
  );
  const urbanRec = computeRate(
    recRows.filter((r) => r.area === 'Urban'),
    mode
  );

  const balancedEmp = computeBalancedEmploymentChange(allRows);
  const empSentence = balancedEmp.computable
    ? ` Across the balanced panel (${balancedEmp.pairCount} consistent state-area pairs), average monthly employment fell ${Math.abs(balancedEmp.changePct).toFixed(1)}% (${balancedEmp.preAvgMillions.toFixed(1)}M to ${balancedEmp.covidAvgMillions.toFixed(1)}M).`
    : '';

  return [
    {
      id: 'shock-magnitude',
      category: 'Lockdown Shock',
      claimTag: 'Evidence from data',
      title: `National rate peaked at ${peakMonth.activeRate.toFixed(1)}% in ${peakMonth.monthLabel}`,
      finding: `From a ${preAvg.toFixed(1)}% Pre-Covid baseline, the ${mode === 'weighted' ? 'employment-weighted' : 'simple'} rate rose to ${covidAvg.toFixed(1)}% during Apr–May 2020.${empSentence}`,
      evidenceNumber: `+${(covidAvg - preAvg).toFixed(1)} pp`,
      evidenceLabel: `Apr–May 2020 vs Pre-Covid (${preAvg.toFixed(1)}% → ${covidAvg.toFixed(1)}%)`,
      policySuggestion:
        'Deploy rapid-disbursement emergency income support and temporary wage subsidies during forced economic closures.',
    },
    {
      id: 'urban-vulnerability',
      category: 'Urban Labour Markets',
      claimTag: 'Evidence from data',
      title: `Urban unemployment averaged ${(urbanAvg - ruralAvg).toFixed(1)} pp higher than rural`,
      finding: `Across all 14 months, urban observations averaged ${urbanAvg.toFixed(1)}% versus ${ruralAvg.toFixed(1)}% in rural areas, reaching ${urbanCovid.toFixed(1)}% vs ${ruralCovid.toFixed(1)}% during Apr–May 2020.`,
      evidenceNumber: `${urbanCovid.toFixed(1)}% vs ${ruralCovid.toFixed(1)}%`,
      evidenceLabel: 'Apr–May 2020 average (Urban vs Rural)',
      policySuggestion:
        'Evaluate urban employment guarantee pilots and portable social security coverage for informal urban workers.',
    },
    {
      id: 'regional-shock-concentration',
      category: 'Hardest-Hit States',
      claimTag: 'Evidence from data',
      title: `${topSurgeStates.join(', ')} saw the largest verified lockdown jumps`,
      finding: `Among states meeting the >=500k workforce and balanced Apr–May coverage rule, ${rankedStates[0]?.state ?? '—'} recorded a +${topSurgeDelta.toFixed(1)} pp jump.`,
      hypothesisNote:
        'Higher concentration of non-agricultural wage and MSME work may explain steeper urban-industrial spikes (not tested in this data).',
      evidenceNumber: `+${topSurgeDelta.toFixed(1)} pp`,
      evidenceLabel: `Largest ranked jump (${rankedStates[0]?.state ?? '—'})`,
      policySuggestion:
        'Target MSME liquidity relief and short-term worker reskilling grants toward states with the sharpest verified lockdown spikes.',
    },
    {
      id: 'structural-baseline',
      category: 'Structural Baselines',
      claimTag: 'Evidence from data',
      title: `${highBaseline.map((s) => s.state).join(', ')} had elevated pre-Covid baselines`,
      finding: `Even prior to March 2020, ${highBaseline[0]?.state ?? '—'} averaged ${(highBaseline[0]?.preCovidRate ?? 0).toFixed(1)}% unemployment—above the ${preAvg.toFixed(1)}% Pre-Covid national rate.`,
      evidenceNumber: `${(highBaseline[0]?.preCovidRate ?? 0).toFixed(1)}%`,
      evidenceLabel: `Pre-Covid baseline in ${highBaseline[0]?.state ?? '—'}`,
      policySuggestion:
        'Pair crisis relief with sustained vocational training and local enterprise job creation in chronically high-unemployment states.',
    },
    {
      id: 'rural-rebound',
      category: 'Recovery Trajectory',
      claimTag: 'Hypothesis',
      title: `Rural rate dropped to ${ruralRec.toFixed(1)}% in June 2020 vs ${urbanRec.toFixed(1)}% urban`,
      finding: `In June 2020, overall unemployment eased to ${recAvg.toFixed(1)}%, with rural areas returning closer to pre-shock levels (${ruralRec.toFixed(1)}%) than urban centres (${urbanRec.toFixed(1)}%).`,
      hypothesisNote:
        'Hypothesis (not tested in this data): Kharif agricultural sowing and reverse migration may have absorbed rural labour faster than urban services reopened.',
      evidenceNumber: `${ruralRec.toFixed(1)}% vs ${urbanRec.toFixed(1)}%`,
      evidenceLabel: 'June 2020 rate (Rural vs Urban)',
      policySuggestion:
        'Scale rural employment guarantee allocations during shock months and monitor reverse-migration demand.',
    },
    {
      id: 'data-coverage',
      category: 'Survey & Data Quality',
      claimTag: 'Evidence from data',
      title: `${excludedStates.length} regions excluded from rankings due to coverage or base size`,
      finding: `${quality.incompleteCoverage.length} states/UTs have incomplete monthly series, ${quality.outlierRows.length} rows exceed 50% (e.g. Puducherry on <70k employed), and ${quality.zeroRateRows.length} rows report 0.0%.`,
      evidenceNumber: `${excludedStates.length} unranked`,
      evidenceLabel: `${quality.outlierRows.length} spikes >=50% · ${quality.zeroRateRows.length} zero-rate rows`,
      policySuggestion:
        'Expand sample sizes and survey continuity in smaller UTs and Himalayan states, and keep employment-weighted metrics as the headline standard.',
    },
  ];
}

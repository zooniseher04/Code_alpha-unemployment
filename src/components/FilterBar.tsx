import { ChevronDown, Moon, RotateCcw, Search, Sun, X } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AreaFilter,
  GlobalFilters,
  PeriodFilter,
  WeightMode,
} from '../types/unemployment';
import { InfoTooltip } from './InfoTooltip';

interface FilterBarProps {
  filters: GlobalFilters;
  allStates: string[];
  filteredCount: number;
  totalCount: number;
  isDark: boolean;
  onToggleTheme: () => void;
  onChange: (next: GlobalFilters) => void;
  onReset: () => void;
}

const AREA_OPTIONS: AreaFilter[] = ['All', 'Rural', 'Urban'];
const PERIOD_OPTIONS: { value: PeriodFilter; label: string }[] = [
  { value: 'All', label: 'All months' },
  { value: 'Pre-Covid', label: 'Pre-Covid' },
  { value: 'Covid-hit', label: 'Covid-hit' },
  { value: 'Recovery', label: 'Recovery' },
];

export function FilterBar({
  filters,
  allStates,
  filteredCount,
  totalCount,
  isDark,
  onToggleTheme,
  onChange,
  onReset,
}: FilterBarProps) {
  const [stateMenuOpen, setStateMenuOpen] = useState(false);
  const [stateQuery, setStateQuery] = useState('');
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setStateMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const matchingStates = useMemo(() => {
    const q = stateQuery.trim().toLowerCase();
    return q ? allStates.filter((s) => s.toLowerCase().includes(q)) : allStates;
  }, [allStates, stateQuery]);

  const toggleState = (state: string) => {
    const exists = filters.states.includes(state);
    const nextStates = exists
      ? filters.states.filter((s) => s !== state)
      : [...filters.states, state];
    onChange({ ...filters, states: nextStates });
  };

  const hasActiveFilters =
    filters.area !== 'All' ||
    filters.period !== 'All' ||
    filters.states.length > 0;

  return (
    <div
      aria-label="Global dashboard filters"
      className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-[#111827]"
    >
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap items-center gap-3">
          {/* Area filter chips with filled electric indigo active state */}
          <div className="flex items-center gap-1 rounded-xl bg-[#F7F8FC] p-1 dark:bg-slate-900">
            <span className="sr-only">Filter by area</span>
            {AREA_OPTIONS.map((area) => {
              const active = filters.area === area;
              return (
                <button
                  key={area}
                  type="button"
                  onClick={() => onChange({ ...filters, area })}
                  aria-pressed={active}
                  className={`min-h-8 rounded-lg px-3 py-1 text-xs font-medium transition-all duration-200 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#5B5BF0] ${
                    active
                      ? 'bg-[#5B5BF0] text-white shadow-xs'
                      : 'text-slate-700 hover:text-slate-950 dark:text-slate-300 dark:hover:text-white'
                  }`}
                >
                  {area === 'All' ? 'All Areas' : area}
                </button>
              );
            })}
          </div>

          {/* Period filter chips with filled electric indigo active state */}
          <div className="flex flex-wrap items-center gap-1 rounded-xl bg-[#F7F8FC] p-1 dark:bg-slate-900">
            <span className="sr-only">Filter by pandemic period</span>
            {PERIOD_OPTIONS.map((opt) => {
              const active = filters.period === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => onChange({ ...filters, period: opt.value })}
                  aria-pressed={active}
                  className={`min-h-8 rounded-lg px-2.5 py-1 text-xs font-medium transition-all duration-200 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#5B5BF0] ${
                    active
                      ? 'bg-[#5B5BF0] text-white shadow-xs'
                      : 'text-slate-700 hover:text-slate-950 dark:text-slate-300 dark:hover:text-white'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>

          {/* Multi-select state dropdown */}
          <div ref={menuRef} className="relative">
            <button
              type="button"
              onClick={() => setStateMenuOpen((v) => !v)}
              aria-expanded={stateMenuOpen}
              className={`inline-flex min-h-10 items-center gap-2 rounded-xl border px-3 py-1.5 text-xs font-medium transition-colors duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#5B5BF0] whitespace-nowrap shrink-0 ${
                filters.states.length > 0
                  ? 'border-[#5B5BF0] bg-[#5B5BF0] text-white'
                  : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800'
              }`}
            >
              <span>
                {filters.states.length === 0
                  ? `All States (${allStates.length})`
                  : filters.states.length === 1
                    ? filters.states[0]
                    : `${filters.states.length} States Selected`}
              </span>
              <ChevronDown className="h-3.5 w-3.5 opacity-80" aria-hidden="true" />
            </button>

            {stateMenuOpen && (
              <div className="absolute left-0 top-full z-40 mt-2 w-72 rounded-2xl border border-slate-200 bg-white p-2.5 shadow-xl dark:border-slate-700 dark:bg-[#111827]">
                <div className="relative mb-2">
                  <Search
                    className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-slate-500"
                    aria-hidden="true"
                  />
                  <input
                    type="text"
                    value={stateQuery}
                    onChange={(e) => setStateQuery(e.target.value)}
                    placeholder="Search state or UT..."
                    aria-label="Search states or union territories"
                    className="w-full rounded-lg border border-slate-200 bg-[#F7F8FC] py-1.5 pl-8 pr-3 text-xs text-slate-900 placeholder:text-slate-500 focus:border-[#5B5BF0] focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                  />
                </div>
                <div className="mb-1.5 flex items-center justify-between px-1 text-xs">
                  <button
                    type="button"
                    onClick={() => onChange({ ...filters, states: [] })}
                    className="font-medium text-[#5B5BF0] hover:underline dark:text-[#818CF8]"
                  >
                    Select all
                  </button>
                  <span className="font-mono-num text-slate-600 dark:text-slate-400">
                    {filters.states.length} active
                  </span>
                </div>
                <div className="max-h-56 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
                  {matchingStates.map((st) => {
                    const checked = filters.states.includes(st);
                    return (
                      <label
                        key={st}
                        className="flex cursor-pointer items-center gap-2.5 px-2 py-2 text-xs text-slate-800 hover:bg-slate-50 dark:text-slate-200 dark:hover:bg-slate-800"
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleState(st)}
                          className="h-3.5 w-3.5 rounded border-slate-300 text-[#5B5BF0] focus:ring-[#5B5BF0]"
                        />
                        <span className="truncate">{st}</span>
                      </label>
                    );
                  })}
                  {matchingStates.length === 0 && (
                    <p className="px-2 py-3 text-center text-xs text-slate-600 dark:text-slate-400">
                      No matching region found.
                    </p>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Right controls: Weighting toggle + Reset + Theme */}
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-1.5">
            <div className="flex items-center gap-1 rounded-xl bg-[#F7F8FC] p-1 dark:bg-slate-900">
              {(['weighted', 'simple'] as WeightMode[]).map((mode) => {
                const active = filters.weightMode === mode;
                return (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => onChange({ ...filters, weightMode: mode })}
                    aria-pressed={active}
                    className={`min-h-8 rounded-lg px-2.5 py-1 text-xs font-medium transition-all duration-200 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#5B5BF0] ${
                      active
                        ? 'bg-[#5B5BF0] text-white shadow-xs'
                        : 'text-slate-700 hover:text-slate-950 dark:text-slate-300 dark:hover:text-white'
                    }`}
                  >
                    {mode === 'weighted' ? 'Weighted Avg' : 'Simple Avg'}
                  </button>
                );
              })}
            </div>
            <InfoTooltip
              label="Employment-Weighted vs Simple Average"
              explanation="Weighted average multiplies each row's unemployment rate by its estimated employed workforce before dividing by total employed. Simple average gives every state/UT equal weight, which lets tiny territories like Puducherry skew national figures."
            />
          </div>

          {hasActiveFilters && (
            <button
              type="button"
              onClick={onReset}
              className="inline-flex min-h-9 items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Reset</span>
            </button>
          )}

          <button
            type="button"
            onClick={onToggleTheme}
            aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
            className="inline-flex min-h-9 items-center gap-1.5 rounded-xl border border-slate-200 bg-[#F7F8FC] px-3 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-100 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#5B5BF0] dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            {isDark ? (
              <>
                <Sun className="h-3.5 w-3.5 text-[#FFB020]" aria-hidden="true" />
                <span>Light</span>
              </>
            ) : (
              <>
                <Moon className="h-3.5 w-3.5 text-[#5B5BF0]" aria-hidden="true" />
                <span>Dark</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Selected state clear list + active count metadata */}
      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-2.5 text-xs text-slate-600 dark:border-slate-800/80 dark:text-slate-400">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-mono-num">
            Showing {filteredCount} of {totalCount} monthly records
          </span>
          {filters.states.length > 0 && (
            <>
              <span aria-hidden="true">·</span>
              <span className="flex flex-wrap items-center gap-2">
                {filters.states.map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => toggleState(st)}
                    className="inline-flex items-center gap-1 font-medium text-[#5B5BF0] hover:underline dark:text-[#818CF8]"
                  >
                    <span>{st}</span>
                    <X className="h-3 w-3" aria-hidden="true" />
                  </button>
                ))}
              </span>
            </>
          )}
        </div>
        <span>
          Method: {filters.weightMode === 'weighted' ? 'Employment-weighted mean' : 'Unweighted row mean'}
        </span>
      </div>
    </div>
  );
}

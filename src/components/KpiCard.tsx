import { ArrowDownRight, ArrowUpRight, Minus } from 'lucide-react';
import { ReactNode, useEffect, useState } from 'react';
import { InfoTooltip } from './InfoTooltip';

interface KpiCardProps {
  label: string;
  value: number | null;
  displayText?: string;
  suffix?: string;
  decimals?: number;
  contextLine: string;
  delta?: number | null;
  deltaLabel?: string;
  deltaDirection?: 'higher-worse' | 'higher-better' | 'neutral';
  topAccent?: 'indigo' | 'coral' | 'mint' | 'teal' | 'violet' | 'slate';
  icon?: ReactNode;
  tooltip?: { label: string; explanation: string };
  loading?: boolean;
}

const TOP_BORDERS = {
  indigo: 'border-t-[#5B5BF0]',
  coral: 'border-t-[#FF5A4E]',
  mint: 'border-t-[#22D3A5]',
  teal: 'border-t-[#14B8A6]',
  violet: 'border-t-[#8B5CF6]',
  slate: 'border-t-slate-400 dark:border-t-slate-500',
};

export function KpiCard({
  label,
  value,
  displayText,
  suffix = '%',
  decimals = 1,
  contextLine,
  delta,
  deltaLabel,
  deltaDirection = 'higher-worse',
  topAccent = 'indigo',
  icon,
  tooltip,
  loading = false,
}: KpiCardProps) {
  const [animatedValue, setAnimatedValue] = useState<number>(value ?? 0);

  useEffect(() => {
    if (value === null || Number.isNaN(value)) {
      return;
    }
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) {
      setAnimatedValue(value);
      return;
    }

    const start = animatedValue;
    const end = value;
    if (Math.abs(start - end) < 0.01) {
      setAnimatedValue(end);
      return;
    }

    const duration = 420;
    const startTime = performance.now();
    let rafId = 0;

    const tick = (now: number) => {
      const progress = Math.min((now - startTime) / duration, 1);
      const eased = 1 - Math.pow(1 - progress, 3);
      setAnimatedValue(start + (end - start) * eased);
      if (progress < 1) {
        rafId = requestAnimationFrame(tick);
      }
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);

  if (loading) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white/95 p-4 shadow-sm backdrop-blur-md dark:border-slate-800 dark:bg-[#111827]/95">
        <div className="h-3.5 w-24 animate-pulse rounded bg-slate-200 dark:bg-slate-800" />
        <div className="mt-3 h-8 w-24 animate-pulse rounded bg-slate-200 dark:bg-slate-800" />
        <div className="mt-3 h-3.5 w-32 animate-pulse rounded bg-slate-100 dark:bg-slate-800/70" />
      </div>
    );
  }

  const formattedNumber =
    value === null ? '—' : `${animatedValue.toFixed(decimals)}${suffix}`;

  const renderDelta = () => {
    if (delta === undefined || delta === null || Number.isNaN(delta)) {
      return null;
    }
    const isUp = delta > 0.05;
    const isDown = delta < -0.05;

    let badgeClass =
      'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300';
    if (deltaDirection === 'higher-worse') {
      if (isUp) {
        badgeClass =
          'bg-[#FF5A4E]/12 text-[#B42318] dark:bg-[#FF5A4E]/20 dark:text-[#FF8A80]';
      } else if (isDown) {
        badgeClass =
          'bg-[#22D3A5]/15 text-[#047857] dark:bg-[#22D3A5]/20 dark:text-[#4AE3BA]';
      }
    } else if (deltaDirection === 'higher-better') {
      if (isUp) {
        badgeClass =
          'bg-[#22D3A5]/15 text-[#047857] dark:bg-[#22D3A5]/20 dark:text-[#4AE3BA]';
      } else if (isDown) {
        badgeClass =
          'bg-[#FF5A4E]/12 text-[#B42318] dark:bg-[#FF5A4E]/20 dark:text-[#FF8A80]';
      }
    }

    const sign = delta > 0 ? '+' : '';
    return (
      <span
        className={`inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 font-mono-num text-[11px] font-semibold whitespace-nowrap shrink-0 ${badgeClass}`}
      >
        {isUp ? (
          <ArrowUpRight className="h-3 w-3 shrink-0" aria-hidden="true" />
        ) : isDown ? (
          <ArrowDownRight className="h-3 w-3 shrink-0" aria-hidden="true" />
        ) : (
          <Minus className="h-3 w-3 shrink-0" aria-hidden="true" />
        )}
        <span>
          {sign}
          {delta.toFixed(1)} pp
        </span>
        {deltaLabel && (
          <span className="font-sans font-normal opacity-85">{deltaLabel}</span>
        )}
      </span>
    );
  };

  return (
    <article
      className={`flex flex-col justify-between rounded-2xl border border-slate-200/90 border-t-[3px] ${TOP_BORDERS[topAccent]} bg-white/95 p-4 shadow-sm backdrop-blur-md transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md dark:border-slate-800 dark:bg-[#111827]/95`}
    >
      <div className="flex items-start justify-between gap-1.5">
        <div className="flex items-center gap-1.5">
          {icon && (
            <span className="text-slate-500 dark:text-slate-400 shrink-0" aria-hidden="true">
              {icon}
            </span>
          )}
          <h3 className="text-xs font-semibold leading-tight text-slate-700 whitespace-nowrap dark:text-slate-300">
            {label}
          </h3>
        </div>
        {tooltip && (
          <InfoTooltip label={tooltip.label} explanation={tooltip.explanation} />
        )}
      </div>

      <div className="mt-2">
        {displayText ? (
          <p className="text-lg font-bold tracking-tight text-slate-900 dark:text-white">
            {displayText}
          </p>
        ) : (
          <p className="font-mono-num text-2xl font-bold tracking-tight text-slate-900 sm:text-[26px] dark:text-white">
            {formattedNumber}
          </p>
        )}
      </div>

      <div className="mt-2.5 flex flex-col items-start gap-1.5 border-t border-slate-100 pt-2 text-[11px] text-slate-600 dark:border-slate-800/80 dark:text-slate-300">
        <span className="leading-snug">{contextLine}</span>
        {renderDelta()}
      </div>
    </article>
  );
}

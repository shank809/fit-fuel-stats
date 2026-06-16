import { cn } from '@/lib/utils';
import { MUSCLE_LABEL } from '@/lib/macros';
import type { MuscleLoad } from '@/lib/trainingLoad';

interface TrainingLoadMapProps {
  loads: MuscleLoad[];
  showDetails?: boolean;
}

type DisplayStatus = 'rest' | 'light' | 'ready' | 'due' | 'baseline';

function getDisplayStatus(load: MuscleLoad): DisplayStatus {
  if (load.insufficientData) return 'baseline';
  const days = load.daysSinceLastTrained;
  if (load.ratio > 1.5) return 'rest';
  if (load.ratio > 1.3) return 'light';
  if (load.ratio < 0.8 || (days !== null && days !== undefined && days >= 5)) return 'due';
  return 'ready';
}

const STATUS_META: Record<DisplayStatus, { dot: string; headline: string }> = {
  rest: { dot: '🔴', headline: 'Rest today' },
  light: { dot: '🟡', headline: 'Train light today' },
  ready: { dot: '🟢', headline: 'Ready to train' },
  due: { dot: '🔵', headline: 'Due a session' },
  baseline: { dot: '⚪', headline: 'Still building your baseline' },
};

function getDetail(status: DisplayStatus, load: MuscleLoad): string | null {
  const days = load.daysSinceLastTrained;
  const daysLabel =
    days === null || days === undefined
      ? null
      : days === 0
        ? 'trained today'
        : days === 1
          ? 'Last trained yesterday'
          : `Last trained ${days} days ago`;

  switch (status) {
    case 'rest':
      return daysLabel ? `${daysLabel}, still recovering.` : 'Still recovering.';
    case 'light':
      return 'Load is higher than usual this week.';
    case 'ready':
      return daysLabel ? `${daysLabel}.` : null;
    case 'due':
      if (days !== null && days !== undefined && days >= 5) {
        return `Hasn't been trained in ${days} days.`;
      }
      return 'Undertrained this week.';
    case 'baseline':
      return null;
  }
}

export function TrainingLoadMap({ loads, showDetails = true }: TrainingLoadMapProps) {
  const displayLoads = loads
    .filter(l => l.muscle !== 'general' && l.muscle !== 'full_body')
    .sort((a, b) => b.ratio - a.ratio);

  return (
    <div className="space-y-3">
      <div className="bg-card border border-border rounded-2xl p-4 shadow-card">
        <h3 className="text-xs font-bold uppercase tracking-wider text-muted-foreground mb-3">
          Muscle Groups
        </h3>
        {displayLoads.length === 0 ? (
          <p className="text-sm text-muted-foreground">Still building your baseline.</p>
        ) : (
          <ul className="divide-y divide-border">
            {displayLoads.map(load => {
              const status = getDisplayStatus(load);
              const meta = STATUS_META[status];
              const detail = getDetail(status, load);
              const name = MUSCLE_LABEL[load.muscle as any] || load.muscle;
              return (
                <li key={load.muscle} className="py-2.5 first:pt-0 last:pb-0">
                  <div className="flex items-baseline gap-2 flex-wrap">
                    <span className="text-base leading-none">{meta.dot}</span>
                    <span className="text-sm font-semibold">{name}</span>
                    <span className="text-sm text-muted-foreground">— {meta.headline}.</span>
                  </div>
                  {detail && (
                    <p className={cn('text-xs text-muted-foreground mt-1 pl-6')}>{detail}</p>
                  )}
                </li>
              );
            })}
          </ul>
        )}
        {showDetails && displayLoads.length > 0 && (
          <p className="text-[11px] text-muted-foreground mt-3 pt-3 border-t border-border">
            Based on your training history
          </p>
        )}
      </div>
    </div>
  );
}

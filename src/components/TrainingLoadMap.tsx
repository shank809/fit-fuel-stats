import { TriangleAlert as AlertTriangle, CircleCheck as CheckCircle, CircleAlert as AlertCircle, TrendingUp, TriangleAlert as WarningIcon } from 'lucide-react';
import { cn } from '@/lib/utils';
import { MUSCLE_LABEL, type MuscleGroup } from '@/lib/macros';
import type { MuscleLoad } from '@/lib/trainingLoad';
import { LOAD_COLORS, getOverallLoadStatus } from '@/lib/trainingLoad';

interface TrainingLoadMapProps {
  loads: MuscleLoad[];
  showDetails?: boolean;
}

export function TrainingLoadMap({ loads, showDetails = true }: TrainingLoadMapProps) {
  const overall = getOverallLoadStatus(loads);
  const overallIcon = overall.status === 'recovered' ? CheckCircle : overall.status === 'moderate' ? AlertTriangle : AlertCircle;
  const overallColorClass = LOAD_COLORS[overall.status];

  // Filter and sort loads by ratio descending
  const displayLoads = loads.filter(l => l.muscle !== 'general' && l.muscle !== 'full_body').sort((a, b) => b.ratio - a.ratio);

  const getInsight = (load: MuscleLoad) => {
    const muscle = MUSCLE_LABEL[load.muscle as any] || load.muscle;
    if (load.status === 'undertrained') {
      return `${muscle} undertrained. Add one session this week if not intentional deload.`;
    } else if (load.status === 'high') {
      return `${muscle} overreach risk. Rest 5-7 days before training this group again.`;
    } else if (load.status === 'moderate') {
      // Calculate percentage increase from baseline (1.0 = baseline)
      const percentIncrease = Math.round((load.ratio - 1.0) * 100);
      return `${muscle} load increased ${percentIncrease}% this week vs 4-week baseline. Reduce volume 20-30% or substitute lighter accessory work.`;
    }
    return null;
  };

  const insightLoads = displayLoads.filter(l => l.status !== 'recovered');

  return (
    <div className="space-y-4">
      {/* Overall status */}
      <div className="bg-card border border-border rounded-2xl p-4 shadow-card">
        <div className="flex items-center gap-2 mb-2">
          <overallIcon className={cn('h-4 w-4', overallColorClass.text)} />
          <span className="text-sm font-semibold">Training Load Status</span>
        </div>
        <p className="text-xs text-muted-foreground">{overall.message}</p>
      </div>

      {/* All muscle groups grid */}
      <div className="bg-card border border-border rounded-2xl p-4 shadow-card">
        <h3 className="text-xs font-bold uppercase tracking-wider text-muted-foreground mb-3">Muscle Groups</h3>
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
          {displayLoads.map(load => {
            const statusIcon = load.status === 'recovered' ? '✓' :
                              load.status === 'moderate' ? '⚠' :
                              load.status === 'high' ? '!' : '↑';
            const statusColor = load.status === 'recovered' ? 'text-green-500' :
                               load.status === 'moderate' ? 'text-amber-500' :
                               load.status === 'high' ? 'text-red-500' :
                               'text-blue-500';

            return (
              <div
                key={load.muscle}
                className={cn(
                  'rounded-xl border-2 p-3',
                  load.status === 'recovered' && 'border-green-500/40 bg-green-50/50 dark:bg-green-950/20',
                  load.status === 'moderate' && 'border-amber-500/40 bg-amber-50/50 dark:bg-amber-950/20',
                  load.status === 'high' && 'border-red-500/40 bg-red-50/50 dark:bg-red-950/20',
                  load.status === 'undertrained' && 'border-blue-500/40 bg-blue-50/50 dark:bg-blue-950/20',
                )}
              >
                <div className="flex items-start justify-between gap-2 mb-2">
                  <div>
                    <div className="text-xs font-bold uppercase tracking-wider">{MUSCLE_LABEL[load.muscle as any] || load.muscle}</div>
                  </div>
                  <span className={cn('text-lg font-bold', statusColor)}>{statusIcon}</span>
                </div>
                <div className="space-y-1">
                  <div className="flex justify-between items-baseline">
                    <span className="text-[10px] text-muted-foreground">Ratio</span>
                    <span className="text-lg font-bold tabular-nums">{load.ratio.toFixed(2)}</span>
                  </div>
                  <div className="text-[10px] text-muted-foreground">
                    7d: {(load.acuteLoad / 1000).toFixed(1)}k · avg: {(load.chronicLoad / 1000).toFixed(1)}k
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Insights for amber/red cards */}
      {insightLoads.length > 0 && (
        <div className="space-y-3">
          {insightLoads.map(load => {
            const insight = getInsight(load);
            if (!insight) return null;

            const bgColor = load.status === 'high' ? 'bg-red-50 dark:bg-red-950/30 border-red-200 dark:border-red-800' :
                           load.status === 'moderate' ? 'bg-amber-50 dark:bg-amber-950/30 border-amber-200 dark:border-amber-800' :
                           'bg-blue-50 dark:bg-blue-950/30 border-blue-200 dark:border-blue-800';

            const icon = load.status === 'high' ? '!' : load.status === 'moderate' ? '⚠' : '↑';
            const textColor = load.status === 'high' ? 'text-red-700 dark:text-red-400' :
                             load.status === 'moderate' ? 'text-amber-700 dark:text-amber-400' :
                             'text-blue-700 dark:text-blue-400';

            return (
              <div key={load.muscle} className={cn('border-2 rounded-xl p-3 flex gap-2', bgColor)}>
                <div className={cn('text-lg font-bold flex-shrink-0 w-6 h-6 flex items-center justify-center rounded-full bg-white/80', textColor)}>
                  {icon}
                </div>
                <p className={cn('text-sm leading-snug', textColor)}>
                  {insight}
                </p>
              </div>
            );
          })}
        </div>
      )}

      {/* Legend */}
      {showDetails && (
        <div className="bg-secondary/50 rounded-xl p-3 text-xs text-muted-foreground space-y-1">
          <p><span className="font-semibold">Ratio</span> = 7-day volume ÷ 28-day weekly average</p>
          <p><span className="text-blue-600 dark:text-blue-400 font-semibold">0.0-0.8</span> Undertrained · <span className="text-green-600 dark:text-green-400 font-semibold">0.8-1.3</span> Recovered · <span className="text-amber-600 dark:text-amber-400 font-semibold">1.3-1.5</span> Moderate · <span className="text-red-600 dark:text-red-400 font-semibold">1.5+</span> High risk</p>
        </div>
      )}
    </div>
  );
}

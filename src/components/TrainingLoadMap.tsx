import { TriangleAlert as AlertTriangle, CircleCheck as CheckCircle, CircleAlert as AlertCircle } from 'lucide-react';
import { cn } from '@/lib/utils';
import { MUSCLE_LABEL, type MuscleGroup } from '@/lib/macros';
import type { MuscleLoad } from '@/lib/trainingLoad';
import { LOAD_COLORS, getOverallLoadStatus } from '@/lib/trainingLoad';

interface TrainingLoadMapProps {
  loads: MuscleLoad[];
  showDetails?: boolean;
}

const MUSCLE_ORDER: MuscleGroup[] = ['chest', 'back', 'legs', 'shoulders', 'biceps', 'triceps', 'core'];

export function TrainingLoadMap({ loads, showDetails = true }: TrainingLoadMapProps) {
  const overall = getOverallLoadStatus(loads);
  const overallIcon = overall.status === 'recovered' ? CheckCircle : overall.status === 'moderate' ? AlertTriangle : AlertCircle;
  const overallColorClass = LOAD_COLORS[overall.status];

  // Filter out general and full_body for display
  const displayLoads = loads.filter(l => l.muscle !== 'general' && l.muscle !== 'full_body');

  return (
    <div className="bg-card border border-border rounded-2xl p-4 shadow-card">
      <div className="flex items-center gap-2 mb-3">
        <overallIcon className={cn('h-4 w-4', overallColorClass.text)} />
        <span className="text-sm font-semibold">Training Load</span>
      </div>

      <p className="text-xs text-muted-foreground mb-4">{overall.message}</p>

      <div className="grid grid-cols-2 gap-2">
        {MUSCLE_ORDER.map(muscle => {
          const load = displayLoads.find(l => l.muscle === muscle);
          if (!load) {
            return (
              <div key={muscle} className="rounded-xl border border-border/50 p-2.5 bg-secondary/30">
                <div className="text-[10px] uppercase tracking-wider text-muted-foreground font-semibold">{MUSCLE_LABEL[muscle]}</div>
                <div className="text-xs text-muted-foreground mt-0.5">No data</div>
              </div>
            );
          }

          const colorClass = LOAD_COLORS[load.status];
          return (
            <div key={muscle} className={cn(
              'rounded-xl border p-2.5',
              load.status === 'recovered' && 'border-green-500/30 bg-green-500/5',
              load.status === 'moderate' && 'border-amber-500/30 bg-amber-500/5',
              load.status === 'high' && 'border-red-500/30 bg-red-500/5',
            )}>
              <div className="flex items-center justify-between">
                <div className="text-[10px] uppercase tracking-wider text-muted-foreground font-semibold">{MUSCLE_LABEL[muscle]}</div>
                {load.status === 'high' && <AlertCircle className="h-3 w-3 text-red-500" />}
              </div>
              <div className="flex items-baseline gap-1 mt-0.5">
                <span className={cn('text-sm font-semibold', colorClass.text)}>{load.ratio.toFixed(2)}</span>
                <span className="text-[10px] text-muted-foreground">ratio</span>
              </div>
              {showDetails && (
                <div className="text-[10px] text-muted-foreground mt-1">
                  7d: {load.acuteLoad.toLocaleString()} kg · 28d avg: {load.chronicLoad.toLocaleString()} kg/wk
                </div>
              )}
            </div>
          );
        })}
      </div>

      {showDetails && displayLoads.length > 0 && (
        <div className="mt-3 pt-3 border-t border-border text-[10px] text-muted-foreground">
          <p><b>Ratio</b> = Acute (7-day) / Chronic (28-day avg per week)</p>
          <p className="mt-1"><span className="text-green-500">{'|| 1.0-1.3)'}</span> Recovered · <span className="text-amber-500">{'> 1.3'}</span> Moderate · <span className="text-red-500">{'> 1.5'}</span> High injury risk</p>
        </div>
      )}
    </div>
  );
}

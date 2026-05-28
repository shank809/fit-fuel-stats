import { Activity, CircleAlert as AlertCircle, CircleCheck as CheckCircle } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { RecoveryResult } from '@/lib/recovery';
import { RECOVERY_COLORS } from '@/lib/recovery';

interface RecoveryIndicatorProps {
  result: RecoveryResult;
  showDetails?: boolean;
}

export function RecoveryIndicator({ result, showDetails = true }: RecoveryIndicatorProps) {
  const colorClass = RECOVERY_COLORS[result.color];
  const Icon = result.color === 'green' ? CheckCircle : result.color === 'amber' ? Activity : AlertCircle;

  return (
    <div className="bg-card border border-border rounded-2xl p-4 shadow-card">
      <div className="flex items-center gap-3 mb-2">
        <div className={cn(
          'h-12 w-12 rounded-xl flex items-center justify-center',
          result.color === 'green' && 'bg-green-500/20',
          result.color === 'amber' && 'bg-amber-500/20',
          result.color === 'red' && 'bg-red-500/20',
        )}>
          <Icon className={cn('h-6 w-6', colorClass.text)} />
        </div>
        <div className="flex-1">
          <div className="flex items-baseline gap-2">
            <span className="text-3xl font-bold tabular-nums">{result.score}</span>
            <span className={cn('text-sm font-semibold', colorClass.text)}>/ 10</span>
          </div>
          <div className="text-xs text-muted-foreground">{result.label}</div>
        </div>
      </div>

      {showDetails && (
        <>
          <p className="text-xs text-muted-foreground leading-relaxed mt-2">
            {result.message}
          </p>
          {result.factors.length > 0 && (
            <div className="mt-3 pt-3 border-t border-border">
              <div className="text-[10px] uppercase tracking-wider text-muted-foreground font-semibold mb-1.5">
                Factors
              </div>
              <ul className="space-y-1">
                {result.factors.map((factor, i) => (
                  <li key={i} className="text-xs text-muted-foreground flex items-start gap-1.5">
                    <span className={cn('shrink-0 mt-0.5', result.color === 'green' && 'text-green-500', result.color === 'amber' && 'text-amber-500', result.color === 'red' && 'text-red-500')}>
                      {result.color === 'green' ? '+' : '-'}
                    </span>
                    {factor}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </>
      )}
    </div>
  );
}

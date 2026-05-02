import { cn } from '@/lib/utils';

interface Props {
  label: string;
  consumed: number;
  target: number;
  unit?: string;
  color?: 'protein' | 'carbs' | 'fat' | 'cals';
}

export default function MacroBar({ label, consumed, target, unit = 'g', color = 'cals' }: Props) {
  const pct = target ? Math.min(100, (consumed / target) * 100) : 0;
  const remaining = Math.max(0, target - consumed);
  const over = consumed > target;
  const colorClass = {
    protein: 'bg-macro-protein',
    carbs: 'bg-macro-carbs',
    fat: 'bg-macro-fat',
    cals: 'bg-macro-cals',
  }[color];

  return (
    <div className="space-y-1.5">
      <div className="flex items-baseline justify-between text-sm">
        <span className="font-medium">{label}</span>
        <span className={cn('tabular-nums', over ? 'text-danger font-semibold' : 'text-muted-foreground')}>
          <span className="text-foreground font-semibold">{Math.round(consumed)}</span> / {Math.round(target)}{unit}
        </span>
      </div>
      <div className="h-2 rounded-full bg-secondary overflow-hidden">
        <div className={cn('h-full rounded-full transition-all', colorClass, over && 'bg-danger')} style={{ width: `${pct}%` }} />
      </div>
      <div className="text-xs text-muted-foreground tabular-nums">
        {over ? `${Math.round(consumed - target)}${unit} over` : `${Math.round(remaining)}${unit} left`}
      </div>
    </div>
  );
}

import { cn } from '@/lib/utils';

interface Props {
  consumed: number;
  target: number;
  size?: number;
  stroke?: number;
}

export default function CalorieRing({ consumed, target, size = 180, stroke = 14 }: Props) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const pct = target ? Math.min(1, consumed / target) : 0;
  const remaining = Math.round(target - consumed);
  const over = consumed > target;
  const dash = c * pct;

  return (
    <div className="relative grid place-items-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size/2} cy={size/2} r={r} fill="none" stroke="hsl(var(--secondary))" strokeWidth={stroke} />
        <circle
          cx={size/2} cy={size/2} r={r} fill="none"
          stroke={over ? 'hsl(var(--danger))' : 'hsl(var(--macro-cals))'}
          strokeWidth={stroke}
          strokeDasharray={`${dash} ${c}`}
          strokeLinecap="round"
          className="transition-all duration-500"
        />
      </svg>
      <div className="absolute inset-0 grid place-items-center text-center">
        <div>
          <div className={cn('text-4xl font-bold tabular-nums', over && 'text-danger')}>
            {Math.abs(remaining)}
          </div>
          <div className="text-xs text-muted-foreground font-medium uppercase tracking-wider mt-1">
            {over ? 'over' : 'kcal left'}
          </div>
          <div className="text-xs text-muted-foreground tabular-nums mt-0.5">
            {Math.round(consumed)} / {target}
          </div>
        </div>
      </div>
    </div>
  );
}

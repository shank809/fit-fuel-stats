import { cn } from '@/lib/utils';
import { todayISO } from '@/lib/macros';

export function last7Days(): string[] {
  const out: string[] = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    out.push(d.toISOString().slice(0, 10));
  }
  return out;
}

export function dayLabel(iso: string) {
  const today = todayISO();
  const yest = new Date(); yest.setDate(yest.getDate() - 1);
  if (iso === today) return 'Today';
  if (iso === yest.toISOString().slice(0, 10)) return 'Yest';
  return new Date(iso + 'T00:00:00').toLocaleDateString(undefined, { weekday: 'short' });
}

export default function DayStrip({ date, onChange }: { date: string; onChange: (d: string) => void }) {
  const days = last7Days();
  return (
    <div className="grid grid-cols-7 gap-1.5 mb-4">
      {days.map(d => {
        const active = d === date;
        const dayNum = new Date(d + 'T00:00:00').getDate();
        return (
          <button
            key={d}
            onClick={() => onChange(d)}
            className={cn(
              'flex flex-col items-center justify-center py-2 rounded-xl border text-xs transition',
              active
                ? 'bg-foreground text-background border-foreground font-semibold'
                : 'bg-card border-border text-muted-foreground hover:text-foreground'
            )}
          >
            <span className="text-[10px] uppercase tracking-wider">{dayLabel(d)}</span>
            <span className="text-base tabular-nums mt-0.5">{dayNum}</span>
          </button>
        );
      })}
    </div>
  );
}

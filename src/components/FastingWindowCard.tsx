import { useEffect, useState } from 'react';
import { Moon } from 'lucide-react';

interface FoodEntry {
  logged_at?: string | null;
}

function fmtTime(d: Date) {
  return d.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
}

function fmtDuration(ms: number) {
  const totalMin = Math.max(0, Math.floor(ms / 60000));
  const h = Math.floor(totalMin / 60);
  const m = totalMin % 60;
  return `${h}h ${String(m).padStart(2, '0')}m`;
}

function lastTime(entries: FoodEntry[]): Date | null {
  let max: number | null = null;
  for (const e of entries) {
    if (!e.logged_at) continue;
    const t = new Date(e.logged_at).getTime();
    if (Number.isNaN(t)) continue;
    if (max == null || t > max) max = t;
  }
  return max == null ? null : new Date(max);
}

function firstTime(entries: FoodEntry[]): Date | null {
  let min: number | null = null;
  for (const e of entries) {
    if (!e.logged_at) continue;
    const t = new Date(e.logged_at).getTime();
    if (Number.isNaN(t)) continue;
    if (min == null || t < min) min = t;
  }
  return min == null ? null : new Date(min);
}

export default function FastingWindowCard({
  prevDayFoods,
  todayFoods,
}: {
  prevDayFoods: FoodEntry[];
  todayFoods: FoodEntry[];
}) {
  // Tick every minute when ongoing so duration updates
  const [, setTick] = useState(0);
  useEffect(() => {
    const id = setInterval(() => setTick(t => t + 1), 60_000);
    return () => clearInterval(id);
  }, []);

  const lastYesterday = lastTime(prevDayFoods);
  const firstToday = firstTime(todayFoods);

  let body: React.ReactNode;
  let headline = 'Fasting window';

  if (!lastYesterday) {
    body = (
      <div className="text-sm text-muted-foreground">
        Not enough data — log meals to see your fasting window.
      </div>
    );
  } else if (!firstToday) {
    const ms = Date.now() - lastYesterday.getTime();
    headline = 'Currently fasting';
    body = (
      <>
        <div className="text-2xl font-bold tabular-nums">{fmtDuration(ms)}</div>
        <div className="text-xs text-muted-foreground mt-0.5">
          since {fmtTime(lastYesterday)} yesterday
        </div>
      </>
    );
  } else {
    const ms = firstToday.getTime() - lastYesterday.getTime();
    body = (
      <>
        <div className="text-2xl font-bold tabular-nums">{fmtDuration(ms)}</div>
        <div className="text-xs text-muted-foreground mt-0.5">
          last ate {fmtTime(lastYesterday)} yesterday · broke fast {fmtTime(firstToday)} today
        </div>
      </>
    );
  }

  return (
    <section className="bg-card border border-border rounded-2xl p-4 shadow-card flex items-center gap-3">
      <div className="h-10 w-10 rounded-xl bg-secondary grid place-items-center shrink-0">
        <Moon className="h-4 w-4 text-muted-foreground" />
      </div>
      <div className="min-w-0 flex-1">
        <div className="text-[10px] uppercase tracking-wider text-muted-foreground font-semibold">
          {headline}
        </div>
        {body}
      </div>
    </section>
  );
}

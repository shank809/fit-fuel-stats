import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import PageHeader from '@/components/PageHeader';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useAuth } from '@/hooks/useAuth';
import { supabase } from '@/integrations/supabase/client';
import { sumMacros } from '@/hooks/useDailyData';
import {
  getHistoryRangeBounds,
  enumerateDaysDescending,
  type HistoryRangePreset,
} from '@/lib/dateRange';
import { todayISO } from '@/lib/macros';
import { cn } from '@/lib/utils';

const PRESETS: { value: HistoryRangePreset; label: string }[] = [
  { value: '7d', label: '7 days' },
  { value: '30d', label: '30 days' },
  { value: '3m', label: '3 months' },
  { value: '6m', label: '6 months' },
  { value: 'all', label: 'All time' },
];

function volumeByLogDate(sets: any[]): Map<string, number> {
  const m = new Map<string, number>();
  for (const s of sets) {
    const d = s.workouts?.log_date as string | undefined;
    if (!d) continue;
    const v = (Number(s.weight_kg) || 0) * (Number(s.reps) || 0);
    m.set(d, (m.get(d) || 0) + v);
  }
  return m;
}

function useHistoryData(from: string, to: string) {
  const { user } = useAuth();
  return useQuery({
    queryKey: ['history_range', user?.id, from, to],
    enabled: !!user && !!from && !!to,
    queryFn: async () => {
      const [foods, steps, sets] = await Promise.all([
        supabase.from('food_log').select('*').eq('user_id', user!.id).gte('log_date', from).lte('log_date', to),
        supabase.from('steps_log').select('*').eq('user_id', user!.id).gte('log_date', from).lte('log_date', to),
        supabase
          .from('workout_sets')
          .select('*, workouts!inner(log_date,user_id)')
          .eq('user_id', user!.id)
          .gte('workouts.log_date', from)
          .lte('workouts.log_date', to),
      ]);
      if (foods.error) throw foods.error;
      if (steps.error) throw steps.error;
      if (sets.error) throw sets.error;
      return {
        foods: foods.data ?? [],
        steps: steps.data ?? [],
        sets: sets.data ?? [],
      };
    },
  });
}

export default function History() {
  const [preset, setPreset] = useState<HistoryRangePreset>('30d');
  const bounds = useMemo(() => getHistoryRangeBounds(preset), [preset]);
  const { from, to } = bounds;
  const { data, isLoading } = useHistoryData(from, to);
  const days = useMemo(() => enumerateDaysDescending(from, to), [from, to]);

  const rows = useMemo(() => {
    if (!data) return [];
    const volMap = volumeByLogDate(data.sets as any[]);
    const stepMap = new Map<string, number>();
    for (const r of data.steps as any[]) {
      stepMap.set(r.log_date, Number(r.steps) || 0);
    }
    const foodsByDate = new Map<string, any[]>();
    for (const f of data.foods as any[]) {
      const d = f.log_date;
      if (!foodsByDate.has(d)) foodsByDate.set(d, []);
      foodsByDate.get(d)!.push(f);
    }
    return days.map(date => {
      const macros = sumMacros(foodsByDate.get(date) ?? []);
      const hasWorkout = volMap.has(date);
      return {
        date,
        ...macros,
        steps: stepMap.get(date) ?? 0,
        volume: volMap.get(date) ?? 0,
        hasWorkout,
      };
    });
  }, [data, days]);

  const personalBests = useMemo(() => {
    if (!data || rows.length === 0) return null;

    const bestProteinDay = rows.reduce((best, r) =>
      r.protein > (best?.protein || 0) ? r : best, null as { date: string; protein: number } | null);

    const bestVolumeDay = rows.reduce((best, r) =>
      r.volume > (best?.volume || 0) ? r : best, null as { date: string; volume: number } | null);

    const bestStepsDay = rows.reduce((best, r) =>
      r.steps > (best?.steps || 0) ? r : best, null as { date: string; steps: number } | null);

    let longestStreak = 0;
    let currentStreak = 0;
    let streakEnd: string | null = null;
    const sortedAsc = [...rows].sort((a, b) => a.date.localeCompare(b.date));
    for (const r of sortedAsc) {
      if (r.hasWorkout) {
        currentStreak += 1;
        if (currentStreak > longestStreak) {
          longestStreak = currentStreak;
          streakEnd = r.date;
        }
      } else {
        currentStreak = 0;
      }
    }

    return {
      bestProteinDay,
      bestVolumeDay,
      bestStepsDay,
      longestStreak,
      streakEnd,
    };
  }, [data, rows]);

  return (
    <div className="px-5 pb-8">
      <PageHeader title="History" subtitle="Daily totals across your log" />

      <div className="mb-4 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Range</label>
        <Select value={preset} onValueChange={v => setPreset(v as HistoryRangePreset)}>
          <SelectTrigger className="w-full sm:w-56 h-11 rounded-xl">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {PRESETS.map(p => (
              <SelectItem key={p.value} value={p.value}>
                {p.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <p className="text-xs text-muted-foreground mb-3">
        {from === '2000-01-01' ? 'All logged days' : `${from} → ${to}`} · {rows.length} day{rows.length === 1 ? '' : 's'}
      </p>

      {personalBests && (
        <section className="bg-card border border-border rounded-2xl p-4 shadow-card mb-4">
          <h2 className="text-xs font-bold uppercase tracking-wider text-muted-foreground mb-3">Personal Bests</h2>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {personalBests.bestProteinDay && personalBests.bestProteinDay.protein > 0 && (
              <div className="rounded-xl border border-border/80 p-3 bg-secondary/30">
                <div className="text-[10px] uppercase tracking-wider text-muted-foreground font-semibold mb-1">Highest Protein</div>
                <div className="text-xl font-bold tabular-nums">{Math.round(personalBests.bestProteinDay.protein)}g</div>
                <div className="text-[11px] text-muted-foreground mt-0.5">
                  {new Date(personalBests.bestProteinDay.date + 'T12:00:00').toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}
                </div>
              </div>
            )}
            {personalBests.bestVolumeDay && personalBests.bestVolumeDay.volume > 0 && (
              <div className="rounded-xl border border-border/80 p-3 bg-secondary/30">
                <div className="text-[10px] uppercase tracking-wider text-muted-foreground font-semibold mb-1">Highest Volume</div>
                <div className="text-xl font-bold tabular-nums">{Math.round(personalBests.bestVolumeDay.volume).toLocaleString()}</div>
                <div className="text-[11px] text-muted-foreground mt-0.5">
                  {new Date(personalBests.bestVolumeDay.date + 'T12:00:00').toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}
                </div>
              </div>
            )}
            {personalBests.bestStepsDay && personalBests.bestStepsDay.steps > 0 && (
              <div className="rounded-xl border border-border/80 p-3 bg-secondary/30">
                <div className="text-[10px] uppercase tracking-wider text-muted-foreground font-semibold mb-1">Highest Steps</div>
                <div className="text-xl font-bold tabular-nums">{personalBests.bestStepsDay.steps.toLocaleString()}</div>
                <div className="text-[11px] text-muted-foreground mt-0.5">
                  {new Date(personalBests.bestStepsDay.date + 'T12:00:00').toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}
                </div>
              </div>
            )}
            {personalBests.longestStreak > 0 && (
              <div className="rounded-xl border border-border/80 p-3 bg-secondary/30">
                <div className="text-[10px] uppercase tracking-wider text-muted-foreground font-semibold mb-1">Longest Streak</div>
                <div className="text-xl font-bold tabular-nums">{personalBests.longestStreak} day{personalBests.longestStreak === 1 ? '' : 's'}</div>
                <div className="text-[11px] text-muted-foreground mt-0.5">
                  {personalBests.streakEnd
                    ? `Ended ${new Date(personalBests.streakEnd + 'T12:00:00').toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}`
                    : 'Active'}
                </div>
              </div>
            )}
          </div>
        </section>
      )}

      {isLoading ? (
        <div className="text-muted-foreground text-sm py-12">Loading…</div>
      ) : (
        <div className="rounded-2xl border border-border bg-card shadow-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm min-w-[720px]">
              <thead>
                <tr className="border-b border-border bg-secondary/50 text-left text-[10px] uppercase tracking-wider text-muted-foreground">
                  <th className="px-3 py-2.5 font-semibold whitespace-nowrap">Date</th>
                  <th className="px-3 py-2.5 font-semibold text-right tabular-nums">Cal</th>
                  <th className="px-3 py-2.5 font-semibold text-right tabular-nums">P</th>
                  <th className="px-3 py-2.5 font-semibold text-right tabular-nums">C</th>
                  <th className="px-3 py-2.5 font-semibold text-right tabular-nums">F</th>
                  <th className="px-3 py-2.5 font-semibold text-right tabular-nums">Steps</th>
                  <th className="px-3 py-2.5 font-semibold text-right tabular-nums">Vol (kg)</th>
                </tr>
              </thead>
              <tbody>
                {rows.map(r => {
                  const d = new Date(r.date + 'T12:00:00');
                  const isToday = r.date === todayISO();
                  return (
                    <tr
                      key={r.date}
                      className={cn('border-b border-border/80 last:border-0', isToday && 'bg-accent/10')}
                    >
                      <td className="px-3 py-2.5 whitespace-nowrap">
                        <span className="font-medium">{d.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' })}</span>
                        {isToday && <span className="ml-1.5 text-[10px] text-accent-foreground font-semibold">Today</span>}
                      </td>
                      <td className="px-3 py-2.5 text-right tabular-nums">{Math.round(r.calories) || '—'}</td>
                      <td className="px-3 py-2.5 text-right tabular-nums text-muted-foreground">{Math.round(r.protein) || '—'}</td>
                      <td className="px-3 py-2.5 text-right tabular-nums text-muted-foreground">{Math.round(r.carbs) || '—'}</td>
                      <td className="px-3 py-2.5 text-right tabular-nums text-muted-foreground">{Math.round(r.fat) || '—'}</td>
                      <td className="px-3 py-2.5 text-right tabular-nums">{r.steps ? r.steps.toLocaleString() : '—'}</td>
                      <td className="px-3 py-2.5 text-right tabular-nums">{r.volume ? Math.round(r.volume).toLocaleString() : '—'}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}

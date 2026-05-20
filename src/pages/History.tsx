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
      return {
        date,
        ...macros,
        steps: stepMap.get(date) ?? 0,
        volume: volMap.get(date) ?? 0,
      };
    });
  }, [data, days]);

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

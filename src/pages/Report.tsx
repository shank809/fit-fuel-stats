import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import { useProfile, getEffectiveTargets } from '@/hooks/useProfile';
import PageHeader from '@/components/PageHeader';
import MacroBar from '@/components/MacroBar';
import { todayISO } from '@/lib/macros';
import { Dumbbell, Footprints, Flame, TrendingUp, TrendingDown, Minus, Utensils } from 'lucide-react';
import { cn } from '@/lib/utils';

function daysBack(n: number): string[] {
  const out: string[] = [];
  const today = new Date(todayISO());
  for (let i = n - 1; i >= 0; i--) {
    const d = new Date(today);
    d.setDate(d.getDate() - i);
    out.push(d.toISOString().slice(0, 10));
  }
  return out;
}

function useWeekData() {
  const { user } = useAuth();
  const dates = daysBack(7);
  const prevDates = (() => {
    const out: string[] = [];
    const start = new Date(dates[0]);
    for (let i = 7; i > 0; i--) {
      const d = new Date(start); d.setDate(d.getDate() - i);
      out.push(d.toISOString().slice(0, 10));
    }
    return out;
  })();
  const from = prevDates[0];
  const to = dates[dates.length - 1];

  return useQuery({
    queryKey: ['weekly_report', user?.id, from, to],
    enabled: !!user,
    queryFn: async () => {
      const [foods, steps, workouts, sets] = await Promise.all([
        supabase.from('food_log').select('*').eq('user_id', user!.id).gte('log_date', from).lte('log_date', to),
        supabase.from('steps_log').select('*').eq('user_id', user!.id).gte('log_date', from).lte('log_date', to),
        supabase.from('workouts').select('*').eq('user_id', user!.id).gte('log_date', from).lte('log_date', to),
        supabase.from('workout_sets').select('*, workouts!inner(log_date,user_id)').eq('user_id', user!.id).gte('workouts.log_date', from).lte('workouts.log_date', to),
      ]);
      return {
        foods: foods.data ?? [],
        steps: steps.data ?? [],
        workouts: workouts.data ?? [],
        sets: sets.data ?? [],
        dates,
        prevDates,
      };
    },
  });
}

function sumByDate<T extends { log_date: string }>(rows: T[], dates: string[], pick: (r: T) => number) {
  const m = new Map<string, number>();
  dates.forEach(d => m.set(d, 0));
  rows.forEach(r => { if (m.has(r.log_date)) m.set(r.log_date, (m.get(r.log_date) || 0) + pick(r)); });
  return dates.map(d => ({ date: d, value: m.get(d) || 0 }));
}

function Delta({ curr, prev, suffix = '', invert = false }: { curr: number; prev: number; suffix?: string; invert?: boolean }) {
  if (!prev && !curr) return <span className="text-muted-foreground text-xs">—</span>;
  const diff = curr - prev;
  const pct = prev ? Math.round((diff / prev) * 100) : (curr ? 100 : 0);
  const up = diff > 0;
  const good = invert ? !up : up;
  const Icon = diff === 0 ? Minus : up ? TrendingUp : TrendingDown;
  return (
    <span className={cn('text-xs inline-flex items-center gap-1 font-medium', diff === 0 ? 'text-muted-foreground' : good ? 'text-emerald-500' : 'text-rose-500')}>
      <Icon className="h-3 w-3" /> {diff > 0 ? '+' : ''}{pct}%{suffix}
    </span>
  );
}

export default function Report() {
  const { data: profile } = useProfile();
  const { data, isLoading } = useWeekData();

  if (isLoading || !data) {
    return <div className="px-5"><PageHeader title="Weekly Report" subtitle="Last 7 days" /><div className="text-muted-foreground">Loading…</div></div>;
  }

  const { foods, steps, workouts, sets, dates, prevDates } = data;

  // Per-day calorie series
  const calsByDay = sumByDate(foods as any, dates, (f: any) => Number(f.calories));
  const proteinByDay = sumByDate(foods as any, dates, (f: any) => Number(f.protein));
  const carbsByDay = sumByDate(foods as any, dates, (f: any) => Number(f.carbs));
  const fatByDay = sumByDate(foods as any, dates, (f: any) => Number(f.fat));
  const stepsByDay = sumByDate(steps as any, dates, (s: any) => Number(s.steps));
  const workoutDays = new Set(workouts.map((w: any) => w.log_date));

  const totalCals = calsByDay.reduce((a, b) => a + b.value, 0);
  const totalProtein = proteinByDay.reduce((a, b) => a + b.value, 0);
  const totalCarbs = carbsByDay.reduce((a, b) => a + b.value, 0);
  const totalFat = fatByDay.reduce((a, b) => a + b.value, 0);
  const totalSteps = stepsByDay.reduce((a, b) => a + b.value, 0);
  const trainingDays = workoutDays.size;
  const restDays = 7 - trainingDays;

  // Targets summed across the week (training vs rest specific)
  const tTrain = getEffectiveTargets(profile, true);
  const tRest = getEffectiveTargets(profile, false);
  const targetCals = tTrain.calories * trainingDays + tRest.calories * restDays;
  const targetProtein = tTrain.protein * trainingDays + tRest.protein * restDays;
  const targetCarbs = tTrain.carbs * trainingDays + tRest.carbs * restDays;
  const targetFat = tTrain.fat * trainingDays + tRest.fat * restDays;

  // Previous 7 days for comparison
  const prevCals = (foods as any[]).filter(f => prevDates.includes(f.log_date)).reduce((s, f) => s + Number(f.calories), 0);
  const prevSteps = (steps as any[]).filter(s => prevDates.includes(s.log_date)).reduce((s, x) => s + Number(x.steps), 0);
  const prevWorkouts = (workouts as any[]).filter(w => prevDates.includes(w.log_date)).length;
  const prevVolume = (sets as any[]).filter((s: any) => prevDates.includes(s.workouts?.log_date)).reduce((acc, s: any) => acc + (Number(s.weight_kg) || 0) * (Number(s.reps) || 0), 0);

  // Workout volume + top exercises
  const currVolume = (sets as any[]).filter((s: any) => dates.includes(s.workouts?.log_date)).reduce((acc, s: any) => acc + (Number(s.weight_kg) || 0) * (Number(s.reps) || 0), 0);
  const exerciseTally = new Map<string, { sets: number; volume: number }>();
  (sets as any[]).filter((s: any) => dates.includes(s.workouts?.log_date)).forEach((s: any) => {
    const key = s.exercise || 'Unknown';
    const cur = exerciseTally.get(key) || { sets: 0, volume: 0 };
    cur.sets += 1;
    cur.volume += (Number(s.weight_kg) || 0) * (Number(s.reps) || 0);
    exerciseTally.set(key, cur);
  });
  const topExercises = [...exerciseTally.entries()].sort((a, b) => b[1].volume - a[1].volume).slice(0, 5);

  const maxCal = Math.max(...calsByDay.map(d => d.value), 1);
  const maxStep = Math.max(...stepsByDay.map(d => d.value), profile?.step_goal ?? 10000, 1);

  // Insights
  const insights: string[] = [];
  const avgCal = totalCals / 7;
  const avgTargetCal = targetCals / 7;
  if (avgTargetCal > 0) {
    const diff = Math.round(avgCal - avgTargetCal);
    if (diff < -200) insights.push(`You averaged ${Math.abs(diff)} kcal under target — likely under-eating for recovery.`);
    else if (diff > 200) insights.push(`You averaged ${diff} kcal over target — adjust if not bulking.`);
    else insights.push(`Calories are on track (avg ${Math.round(avgCal)} vs target ${Math.round(avgTargetCal)}).`);
  }
  if (targetProtein > 0) {
    const pPct = Math.round((totalProtein / targetProtein) * 100);
    if (pPct < 85) insights.push(`Protein at ${pPct}% of goal — aim higher to support training.`);
    else insights.push(`Protein hit ${pPct}% of goal — great for recovery.`);
  }
  if (trainingDays >= 4) insights.push(`${trainingDays} training days this week — solid frequency.`);
  else if (trainingDays === 0) insights.push(`No workouts logged — schedule at least 2–3 sessions next week.`);
  else insights.push(`${trainingDays} training day${trainingDays === 1 ? '' : 's'} this week — try adding one more.`);
  if (currVolume > prevVolume * 1.05) insights.push(`Workout volume up ${Math.round(((currVolume - prevVolume) / Math.max(prevVolume, 1)) * 100)}% vs last week — progressive overload working.`);
  else if (currVolume < prevVolume * 0.9 && prevVolume > 0) insights.push(`Volume down ${Math.round(((prevVolume - currVolume) / prevVolume) * 100)}% vs last week — could be a deload or missed sessions.`);
  const avgSteps = totalSteps / 7;
  const stepGoal = profile?.step_goal ?? 10000;
  if (avgSteps < stepGoal * 0.7) insights.push(`Average steps ${Math.round(avgSteps).toLocaleString()} — well below ${stepGoal.toLocaleString()} goal.`);
  else if (avgSteps >= stepGoal) insights.push(`Crushing step goal — averaging ${Math.round(avgSteps).toLocaleString()}/day.`);

  return (
    <div className="px-5 pb-8">
      <PageHeader title="Weekly Report" subtitle="Last 7 days vs previous week" />

      {/* Summary tiles */}
      <div className="grid grid-cols-2 gap-3">
        <div className="bg-card border border-border rounded-2xl p-4 shadow-card">
          <div className="flex items-center gap-2 text-muted-foreground text-xs mb-1"><Dumbbell className="h-3.5 w-3.5" /> Training days</div>
          <div className="text-2xl font-bold tabular-nums">{trainingDays}<span className="text-sm text-muted-foreground font-normal"> / 7</span></div>
          <Delta curr={workouts.length} prev={prevWorkouts} />
        </div>
        <div className="bg-card border border-border rounded-2xl p-4 shadow-card">
          <div className="flex items-center gap-2 text-muted-foreground text-xs mb-1"><Footprints className="h-3.5 w-3.5" /> Avg steps</div>
          <div className="text-2xl font-bold tabular-nums">{Math.round(totalSteps / 7).toLocaleString()}</div>
          <Delta curr={totalSteps} prev={prevSteps} />
        </div>
        <div className="bg-card border border-border rounded-2xl p-4 shadow-card">
          <div className="flex items-center gap-2 text-muted-foreground text-xs mb-1"><Flame className="h-3.5 w-3.5" /> Avg calories</div>
          <div className="text-2xl font-bold tabular-nums">{Math.round(totalCals / 7).toLocaleString()}</div>
          <Delta curr={totalCals} prev={prevCals} />
        </div>
        <div className="bg-card border border-border rounded-2xl p-4 shadow-card">
          <div className="flex items-center gap-2 text-muted-foreground text-xs mb-1"><TrendingUp className="h-3.5 w-3.5" /> Lift volume</div>
          <div className="text-2xl font-bold tabular-nums">{Math.round(currVolume).toLocaleString()}<span className="text-xs text-muted-foreground font-normal"> kg</span></div>
          <Delta curr={currVolume} prev={prevVolume} />
        </div>
      </div>

      {/* Insights */}
      <section className="mt-5 bg-card border border-border rounded-2xl p-4 shadow-card">
        <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider mb-2">Insights</h2>
        <ul className="space-y-2">
          {insights.map((i, idx) => (
            <li key={idx} className="text-sm flex gap-2"><span className="text-accent mt-0.5">•</span><span>{i}</span></li>
          ))}
        </ul>
      </section>

      {/* Calories chart */}
      <section className="mt-5 bg-card border border-border rounded-2xl p-4 shadow-card">
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-sm font-semibold">Calories per day</h2>
          <span className="text-xs text-muted-foreground">target avg {Math.round(avgTargetCal)}</span>
        </div>
        <div className="flex items-end gap-1.5 h-32">
          {calsByDay.map(({ date, value }) => {
            const isTrain = workoutDays.has(date);
            const h = (value / maxCal) * 100;
            const d = new Date(date);
            return (
              <div key={date} className="flex-1 flex flex-col items-center gap-1">
                <div className="text-[9px] tabular-nums text-muted-foreground">{value ? Math.round(value) : ''}</div>
                <div className="w-full flex-1 flex items-end">
                  <div className={cn('w-full rounded-t-md transition-all', isTrain ? 'bg-accent' : 'bg-secondary')} style={{ height: `${h}%`, minHeight: value ? 4 : 0 }} />
                </div>
                <div className="text-[10px] text-muted-foreground">{d.toLocaleDateString(undefined, { weekday: 'narrow' })}</div>
              </div>
            );
          })}
        </div>
        <div className="flex gap-3 mt-3 text-[10px] text-muted-foreground">
          <span className="inline-flex items-center gap-1"><span className="h-2 w-2 rounded-sm bg-accent" /> Training</span>
          <span className="inline-flex items-center gap-1"><span className="h-2 w-2 rounded-sm bg-secondary" /> Rest</span>
        </div>
      </section>

      {/* Steps chart */}
      <section className="mt-4 bg-card border border-border rounded-2xl p-4 shadow-card">
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-sm font-semibold">Steps per day</h2>
          <span className="text-xs text-muted-foreground">goal {stepGoal.toLocaleString()}</span>
        </div>
        <div className="flex items-end gap-1.5 h-28">
          {stepsByDay.map(({ date, value }) => {
            const h = (value / maxStep) * 100;
            const d = new Date(date);
            const hit = value >= stepGoal;
            return (
              <div key={date} className="flex-1 flex flex-col items-center gap-1">
                <div className="text-[9px] tabular-nums text-muted-foreground">{value ? (value >= 1000 ? `${(value/1000).toFixed(1)}k` : value) : ''}</div>
                <div className="w-full flex-1 flex items-end">
                  <div className={cn('w-full rounded-t-md', hit ? 'bg-emerald-500' : 'bg-secondary')} style={{ height: `${h}%`, minHeight: value ? 4 : 0 }} />
                </div>
                <div className="text-[10px] text-muted-foreground">{d.toLocaleDateString(undefined, { weekday: 'narrow' })}</div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Macro totals vs targets */}
      <section className="mt-4 bg-card border border-border rounded-2xl p-4 shadow-card">
        <h2 className="text-sm font-semibold mb-3 flex items-center gap-2"><Utensils className="h-4 w-4" /> Macros vs weekly targets</h2>
        <div className="space-y-3">
          <MacroBar label="Protein" consumed={totalProtein} target={targetProtein} color="protein" />
          <MacroBar label="Carbs" consumed={totalCarbs} target={targetCarbs} color="carbs" />
          <MacroBar label="Fat" consumed={totalFat} target={targetFat} color="fat" />
        </div>
        <div className="mt-3 text-xs text-muted-foreground">
          Calorie total: <span className="font-medium text-foreground tabular-nums">{Math.round(totalCals).toLocaleString()}</span> / <span className="tabular-nums">{Math.round(targetCals).toLocaleString()}</span> kcal
        </div>
      </section>

      {/* Top exercises */}
      {topExercises.length > 0 && (
        <section className="mt-4 bg-card border border-border rounded-2xl p-4 shadow-card">
          <h2 className="text-sm font-semibold mb-3">Top exercises by volume</h2>
          <div className="space-y-2">
            {topExercises.map(([name, v]) => (
              <div key={name} className="flex items-center justify-between text-sm">
                <span className="font-medium truncate">{name}</span>
                <span className="text-muted-foreground tabular-nums text-xs">{v.sets} sets · {Math.round(v.volume).toLocaleString()} kg</span>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

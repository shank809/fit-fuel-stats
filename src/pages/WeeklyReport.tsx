import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import PageHeader from '@/components/PageHeader';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/hooks/useAuth';
import { supabase } from '@/integrations/supabase/client';
import { useProfile, getEffectiveTargets } from '@/hooks/useProfile';
import { useExerciseTags } from '@/hooks/useExerciseTags';
import { sumMacros } from '@/hooks/useDailyData';
import {
  addDaysISO,
  enumerateWeekDaysAscending,
  weekRangeFromOffset,
} from '@/lib/dateRange';
import {
  computeDynamicTargets,
  MUSCLE_LABEL,
  resolveMuscleGroup,
  todayISO,
  type MuscleGroup,
  type WorkoutSetLike,
} from '@/lib/macros';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { AIWeeklySummary } from '@/components/AIWeeklySummary';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';

const MUSCLE_ORDER: MuscleGroup[] = [
  'chest',
  'back',
  'legs',
  'shoulders',
  'biceps',
  'triceps',
  'core',
  'full_body',
  'general',
];

const MACRO_COLORS = {
  protein: 'hsl(var(--macro-protein))',
  carbs: 'hsl(var(--macro-carbs))',
  fat: 'hsl(var(--macro-fat))',
};

function formatWeekTitle(start: string, end: string) {
  const a = new Date(start + 'T12:00:00');
  const b = new Date(end + 'T12:00:00');
  return `${a.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })} – ${b.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })}`;
}

function setsInDateRange(sets: any[], from: string, to: string) {
  return sets.filter(s => {
    const d = s.workouts?.log_date as string | undefined;
    return d && d >= from && d <= to;
  });
}

function volumeByMuscle(sets: any[], tags: Record<string, MuscleGroup>): Record<MuscleGroup, number> {
  const acc = {} as Record<MuscleGroup, number>;
  for (const g of MUSCLE_ORDER) acc[g] = 0;
  for (const s of sets) {
    const g = resolveMuscleGroup(s.exercise ?? '', tags) ?? 'general';
    const v = (Number(s.weight_kg) || 0) * (Number(s.reps) || 0);
    acc[g] = (acc[g] || 0) + v;
  }
  return acc;
}

function useTwoWeekData(weekOffset: number) {
  const { user } = useAuth();
  const { start, end } = weekRangeFromOffset(weekOffset);
  const prevStart = addDaysISO(start, -7);
  const queryFrom = prevStart;
  const queryTo = end;

  return useQuery({
    queryKey: ['weekly_report_page', user?.id, weekOffset],
    enabled: !!user,
    queryFn: async () => {
      const [foods, steps, workouts, sets] = await Promise.all([
        supabase.from('food_log').select('*').eq('user_id', user!.id).gte('log_date', queryFrom).lte('log_date', queryTo),
        supabase.from('steps_log').select('*').eq('user_id', user!.id).gte('log_date', queryFrom).lte('log_date', queryTo),
        supabase.from('workouts').select('id,log_date').eq('user_id', user!.id).gte('log_date', queryFrom).lte('log_date', queryTo),
        supabase
          .from('workout_sets')
          .select('*, workouts!inner(log_date,user_id)')
          .eq('user_id', user!.id)
          .gte('workouts.log_date', queryFrom)
          .lte('workouts.log_date', queryTo),
      ]);
      if (foods.error) throw foods.error;
      if (steps.error) throw steps.error;
      if (workouts.error) throw workouts.error;
      if (sets.error) throw sets.error;
      return {
        foods: foods.data ?? [],
        steps: steps.data ?? [],
        workouts: workouts.data ?? [],
        sets: sets.data ?? [],
        start,
        end,
        prevStart,
        prevEnd: addDaysISO(end, -7),
      };
    },
  });
}

export default function WeeklyReport() {
  const [weekOffset, setWeekOffset] = useState(0);
  const { data: profile } = useProfile();
  const { data: tags = {} } = useExerciseTags();
  const { data, isLoading } = useTwoWeekData(weekOffset);

  const weekDays = data ? enumerateWeekDaysAscending(data.start) : [];

  const stepMap = useMemo(() => {
    const m = new Map<string, number>();
    if (!data) return m;
    for (const r of data.steps as any[]) {
      m.set(r.log_date, Number(r.steps) || 0);
    }
    return m;
  }, [data]);

  const foodsByDate = useMemo(() => {
    const m = new Map<string, any[]>();
    if (!data) return m;
    for (const f of data.foods as any[]) {
      const d = f.log_date;
      if (!m.has(d)) m.set(d, []);
      m.get(d)!.push(f);
    }
    return m;
  }, [data]);

  const setsByDate = useMemo(() => {
    const m = new Map<string, WorkoutSetLike[]>();
    if (!data) return m;
    for (const s of data.sets as any[]) {
      const d = s.workouts?.log_date as string | undefined;
      if (!d) continue;
      if (!m.has(d)) m.set(d, []);
      m.get(d)!.push({ exercise: s.exercise, reps: s.reps, weight_kg: s.weight_kg });
    }
    return m;
  }, [data]);

  const workoutDaySet = useMemo(() => {
    const s = new Set<string>();
    if (!data) return s;
    for (const w of data.workouts as any[]) {
      if (w.log_date) s.add(w.log_date);
    }
    return s;
  }, [data]);

  const dailyRows = useMemo(() => {
    if (!data) return [];
    const useDynamic = profile?.auto_targets !== false;
    return weekDays.map(date => {
      const foods = foodsByDate.get(date) ?? [];
      const macros = sumMacros(foods);
      const steps = stepMap.get(date) ?? 0;
      const sets = setsByDate.get(date) ?? [];
      const hasWorkout = workoutDaySet.has(date);
      let targets = getEffectiveTargets(profile ?? null, hasWorkout);
      if (useDynamic && profile) {
        targets = computeDynamicTargets(profile, steps, sets, tags).targets;
      }
      return {
        date,
        label: new Date(date + 'T12:00:00').toLocaleDateString(undefined, { weekday: 'short' }),
        calories: macros.calories,
        protein: macros.protein,
        carbs: macros.carbs,
        fat: macros.fat,
        targetCalories: targets.calories,
        targetProtein: targets.protein,
      };
    });
  }, [data, profile, weekDays, foodsByDate, stepMap, setsByDate, workoutDaySet, tags]);

  const pieMacroData = useMemo(() => {
    if (!data) return [];
    const foodsW = (data.foods as any[]).filter(f => f.log_date >= data.start && f.log_date <= data.end);
    const t = sumMacros(foodsW);
    const pCal = t.protein * 4;
    const cCal = t.carbs * 4;
    const fCal = t.fat * 9;
    const sum = pCal + cCal + fCal;
    if (sum < 1) return [];
    return [
      { name: 'Protein', value: Math.round((pCal / sum) * 1000) / 10, fill: MACRO_COLORS.protein },
      { name: 'Carbs', value: Math.round((cCal / sum) * 1000) / 10, fill: MACRO_COLORS.carbs },
      { name: 'Fat', value: Math.round((fCal / sum) * 1000) / 10, fill: MACRO_COLORS.fat },
    ];
  }, [data]);

  const muscleBarThis = useMemo(() => {
    if (!data) return [];
    const setsW = setsInDateRange(data.sets as any[], data.start, data.end);
    const vol = volumeByMuscle(setsW, tags);
    return MUSCLE_ORDER.filter(g => vol[g] > 0.5).map(g => ({
      name: MUSCLE_LABEL[g],
      volume: Math.round(vol[g]),
    }));
  }, [data, tags]);

  const wowMuscleData = useMemo(() => {
    if (!data) return [];
    const thisS = setsInDateRange(data.sets as any[], data.start, data.end);
    const lastS = setsInDateRange(data.sets as any[], data.prevStart, data.prevEnd);
    const a = volumeByMuscle(thisS, tags);
    const b = volumeByMuscle(lastS, tags);
    return MUSCLE_ORDER.map(g => ({
      name: MUSCLE_LABEL[g],
      thisWeek: Math.round(a[g] || 0),
      lastWeek: Math.round(b[g] || 0),
    })).filter(row => row.thisWeek > 0 || row.lastWeek > 0);
  }, [data, tags]);

  const stats = useMemo(() => {
    if (!data || dailyRows.length === 0) {
      return null;
    }
    let proteinHitDays = 0;
    let best: { date: string; score: number } | null = null;
    let worst: { date: string; score: number } | null = null;
    for (const row of dailyRows) {
      const tp = row.targetProtein || 1;
      const tc = row.targetCalories || 1;
      if (row.protein >= 0.9 * tp) proteinHitDays += 1;
      if (row.calories < 50) continue;
      const score = Math.min(1, row.protein / tp) * 0.55 + Math.min(1, row.calories / tc) * 0.45;
      if (!best || score > best.score) best = { date: row.date, score };
      if (!worst || score < worst.score) worst = { date: row.date, score };
    }
    const workoutsThis = (data.workouts as any[]).filter(w => w.log_date >= data.start && w.log_date <= data.end).length;
    const volThis = setsInDateRange(data.sets as any[], data.start, data.end).reduce(
      (acc, s) => acc + (Number(s.weight_kg) || 0) * (Number(s.reps) || 0),
      0,
    );
    return { proteinHitDays, best, worst, workoutsThis, volThis };
  }, [data, dailyRows]);

  const calBarData = dailyRows.map(r => ({
    day: r.label,
    consumed: Math.round(r.calories),
    target: Math.round(r.targetCalories),
  }));

  const proteinLineData = dailyRows.map(r => ({
    day: r.label,
    protein: Math.round(r.protein),
    target: Math.round(r.targetProtein),
  }));

  if (isLoading || !data) {
    return (
      <div className="px-5 pb-8">
        <PageHeader title="Weekly report" subtitle="Charts & trends" />
        <p className="text-muted-foreground text-sm">Loading…</p>
      </div>
    );
  }

  const title = formatWeekTitle(data.start, data.end);
  const canGoFuture = weekOffset < 0;

  return (
    <div className="px-5 pb-8 space-y-5">
      <PageHeader title="Weekly report" subtitle="Monday–Sunday week" />

      <div className="flex items-center justify-between gap-2 bg-card border border-border rounded-2xl p-3 shadow-card">
        <Button
          variant="outline"
          size="icon"
          className="shrink-0 rounded-xl h-10 w-10"
          onClick={() => setWeekOffset(o => o - 1)}
          aria-label="Previous week"
        >
          <ChevronLeft className="h-4 w-4" />
        </Button>
        <div className="text-center min-w-0 flex-1">
          <div className="text-sm font-semibold truncate">{title}</div>
          {weekOffset === 0 ? (
            <div className="text-[10px] text-muted-foreground">Current week</div>
          ) : weekOffset === -1 ? (
            <div className="text-[10px] text-muted-foreground">Last week</div>
          ) : (
            <div className="text-[10px] text-muted-foreground">{-weekOffset} weeks ago</div>
          )}
        </div>
        <Button
          variant="outline"
          size="icon"
          className="shrink-0 rounded-xl h-10 w-10"
          disabled={!canGoFuture}
          onClick={() => setWeekOffset(o => Math.min(0, o + 1))}
          aria-label="Next week"
        >
          <ChevronRight className="h-4 w-4" />
        </Button>
      </div>

      <ChartCard title="Daily calories vs target">
        {calBarData.every(d => d.consumed === 0) ? (
          <EmptyChart />
        ) : (
          <div className="h-56 w-full mt-2">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={calBarData} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" className="stroke-border/60" />
                <XAxis dataKey="day" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 10 }} width={36} />
                <Tooltip
                  contentStyle={{ borderRadius: 12, fontSize: 12 }}
                  formatter={(v: number) => [v.toLocaleString(), '']}
                />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                <Bar dataKey="consumed" name="Logged" fill="hsl(var(--accent))" radius={[4, 4, 0, 0]} />
                <Bar dataKey="target" name="Target" fill="hsl(var(--muted-foreground) / 0.35)" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </ChartCard>

      <ChartCard title="Average macro split (week)">
        <p className="text-[11px] text-muted-foreground mb-1">% of calories from each macro (P×4, C×4, F×9)</p>
        {pieMacroData.length === 0 ? (
          <EmptyChart message="Log food this week to see the split." />
        ) : (
          <div className="h-52 w-full mx-auto max-w-xs">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={pieMacroData}
                  dataKey="value"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  outerRadius={72}
                  label={({ name, value }) => `${name} ${value}%`}
                >
                  {pieMacroData.map((e, i) => (
                    <Cell key={i} fill={e.fill} />
                  ))}
                </Pie>
                <Tooltip formatter={(v: number) => [`${v}%`, 'Share']} />
              </PieChart>
            </ResponsiveContainer>
          </div>
        )}
      </ChartCard>

      <ChartCard title="Training volume by muscle group">
        {muscleBarThis.length === 0 ? (
          <EmptyChart message="No sets logged this week." />
        ) : (
          <div className="h-56 w-full mt-2">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={muscleBarThis} layout="vertical" margin={{ top: 8, right: 12, left: 4, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" className="stroke-border/60" horizontal={false} />
                <XAxis type="number" tick={{ fontSize: 10 }} />
                <YAxis type="category" dataKey="name" width={88} tick={{ fontSize: 10 }} />
                <Tooltip formatter={(v: number) => [`${v.toLocaleString()} kg reps`, 'Volume']} />
                <Bar dataKey="volume" fill="hsl(var(--primary))" radius={[0, 4, 4, 0]} name="kg·reps" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </ChartCard>

      <ChartCard title="Daily protein vs target">
        {proteinLineData.every(d => d.protein === 0) ? (
          <EmptyChart />
        ) : (
          <div className="h-56 w-full mt-2">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={proteinLineData} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" className="stroke-border/60" />
                <XAxis dataKey="day" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 10 }} width={36} />
                <Tooltip formatter={(v: number) => [`${v} g`, '']} />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                <Line type="monotone" dataKey="protein" name="Logged" stroke="hsl(var(--macro-protein))" strokeWidth={2.5} dot={{ r: 3 }} />
                <Line type="monotone" dataKey="target" name="Target" stroke="hsl(var(--muted-foreground))" strokeDasharray="4 4" strokeWidth={2} dot={false} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        )}
      </ChartCard>

      {stats && (
        <section className="bg-card border border-border rounded-2xl p-4 shadow-card space-y-4 text-sm">
          <h2 className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Summary</h2>
          <div className="grid grid-cols-2 gap-3">
            <StatBlock
              label="Protein consistency"
              value={`${stats.proteinHitDays}/7`}
              hint="Days at ≥90% of protein target"
            />
            <StatBlock
              label="Workouts"
              value={String(stats.workoutsThis)}
              hint="Sessions logged this week"
            />
            <StatBlock
              label="Lift volume"
              value={`${Math.round(stats.volThis).toLocaleString()}`}
              hint="kg × reps (all sets)"
            />
            <StatBlock
              label="Week context"
              value={todayISO() >= data.start && todayISO() <= data.end ? 'Includes today' : 'Past week'}
              hint="Targets use each day’s steps & training"
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1 border-t border-border">
            <div className="rounded-xl bg-secondary/80 p-3">
              <div className="text-[10px] uppercase tracking-wider text-muted-foreground font-semibold mb-1">Best nutrition day</div>
              <div className="font-semibold">
                {stats.best
                  ? new Date(stats.best.date + 'T12:00:00').toLocaleDateString(undefined, { weekday: 'long', month: 'short', day: 'numeric' })
                  : '—'}
              </div>
              <p className="text-xs text-muted-foreground mt-1">Highest adherence to calorie + protein targets among days with meaningful intake.</p>
            </div>
            <div className="rounded-xl bg-secondary/80 p-3">
              <div className="text-[10px] uppercase tracking-wider text-muted-foreground font-semibold mb-1">Weakest nutrition day</div>
              <div className="font-semibold">
                {stats.worst
                  ? new Date(stats.worst.date + 'T12:00:00').toLocaleDateString(undefined, { weekday: 'long', month: 'short', day: 'numeric' })
                  : '—'}
              </div>
              <p className="text-xs text-muted-foreground mt-1">Lowest same score — often under-fuelled or low protein vs plan.</p>
            </div>
          </div>
        </section>
      )}

      <ChartCard title="Volume by muscle: this week vs last week">
        {wowMuscleData.length === 0 ? (
          <EmptyChart message="No training volume in this or last week." />
        ) : (
          <div className="h-[min(360px,50vh)] w-full mt-2">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={wowMuscleData} margin={{ top: 8, right: 8, left: -18, bottom: 48 }}>
                <CartesianGrid strokeDasharray="3 3" className="stroke-border/60" />
                <XAxis dataKey="name" tick={{ fontSize: 9 }} interval={0} angle={-28} textAnchor="end" height={56} />
                <YAxis tick={{ fontSize: 10 }} width={40} />
                <Tooltip formatter={(v: number) => [v.toLocaleString(), 'kg·reps']} />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                <Bar dataKey="lastWeek" name="Last week" fill="hsl(var(--muted-foreground) / 0.4)" radius={[3, 3, 0, 0]} />
                <Bar dataKey="thisWeek" name="This week" fill="hsl(var(--accent))" radius={[3, 3, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </ChartCard>

      {data && (
        <AIWeeklySummary
          weekStart={data.start}
          weekEnd={data.end}
          weeklyData={{
            dailyCalories: dailyRows.map(r => Math.round(r.calories)),
            dailyProtein: dailyRows.map(r => Math.round(r.protein)),
            dailySteps: dailyRows.map(r => stepMap.get(r.date) || 0),
            workoutCount: stats?.workoutsThis || 0,
            volumeByMuscle: muscleBarThis.reduce((acc, m) => ({ ...acc, [m.name]: m.volume }), {}),
            avgRecoveryScore: null,
          }}
        />
      )}
    </div>
  );
}

function ChartCard({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="bg-card border border-border rounded-2xl p-4 shadow-card">
      <h2 className="text-sm font-semibold">{title}</h2>
      {children}
    </section>
  );
}

function StatBlock({ label, value, hint }: { label: string; value: string; hint: string }) {
  return (
    <div className="rounded-xl border border-border/80 p-3">
      <div className="text-[10px] uppercase tracking-wider text-muted-foreground font-semibold">{label}</div>
      <div className="text-xl font-bold tabular-nums mt-0.5">{value}</div>
      <p className="text-[11px] text-muted-foreground mt-1 leading-snug">{hint}</p>
    </div>
  );
}

function EmptyChart({ message = 'No data for this week.' }: { message?: string }) {
  return <p className="text-sm text-muted-foreground py-10 text-center">{message}</p>;
}

import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useState, useMemo, useEffect } from 'react';
import PageHeader from '@/components/PageHeader';
import { DateBanner } from '@/components/DateBanner';
import { Button } from '@/components/ui/button';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { useAuth } from '@/hooks/useAuth';
import { supabase } from '@/integrations/supabase/client';
import { useQuery, useQueryClient, useMutation } from '@tanstack/react-query';
import { Plus, Trash2, Dumbbell, Calendar, ChevronLeft, ChevronRight, X, TrendingUp, Sparkles, Pencil } from 'lucide-react';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';
import { todayISO, MUSCLE_LABEL, resolveMuscleGroup, type MuscleGroup } from '@/lib/macros';
import { useExerciseTags } from '@/hooks/useExerciseTags';
import { useDate } from '@/contexts/DateContext';
import { TrainingLoadMap } from '@/components/TrainingLoadMap';
import { useTrainingLoad } from '@/hooks/useTrainingLoad';
import AIWorkoutCoach from '@/components/AIWorkoutCoach';

type ViewMode = 'log' | 'calendar' | 'load' | 'coach';


const MUSCLE_SHORT: Record<MuscleGroup, string> = {
  chest: 'CH', back: 'BK', legs: 'LG', shoulders: 'SH',
  biceps: 'AR', triceps: 'AR', core: 'CR', full_body: 'FB', general: '',
};

export default function Workouts() {
  const [params, setParams] = useSearchParams();
  const initial = (params.get('view') as ViewMode) || 'log';
  const [view, setView] = useState<ViewMode>(initial);
  const { selectedDate, setSelectedDate, resetToToday } = useDate();

  useEffect(() => {
    const v = params.get('view') as ViewMode | null;
    if (v && v !== view) setView(v);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params]);

  const onChangeView = (v: ViewMode) => {
    setView(v);
    if (v === 'log') {
      params.delete('view');
    } else {
      params.set('view', v);
    }
    setParams(params, { replace: true });
  };

  return (
    <div className="px-5 pb-8">
      <PageHeader title="Workouts" right={
        <Link to="/workouts/new">
          <Button size="sm" className="rounded-full"><Plus className="h-4 w-4 mr-1" /> New</Button>
        </Link>
      } />

      {view !== 'load' && view !== 'coach' && <DateBanner date={selectedDate} onGoToToday={resetToToday} />}

      <div className="mb-4">
        <ToggleGroup type="single" value={view} onValueChange={(v) => v && onChangeView(v as ViewMode)} className="bg-secondary rounded-xl p-1 w-full grid grid-cols-4">
          <ToggleGroupItem value="log" className="rounded-lg data-[state=on]:bg-card data-[state=on]:shadow-sm text-xs h-9">
            Log
          </ToggleGroupItem>
          <ToggleGroupItem value="calendar" className="rounded-lg data-[state=on]:bg-card data-[state=on]:shadow-sm text-xs h-9">
            <Calendar className="h-4 w-4 mr-1" /> Cal
          </ToggleGroupItem>
          <ToggleGroupItem value="load" className="rounded-lg data-[state=on]:bg-card data-[state=on]:shadow-sm text-xs h-9">
            <TrendingUp className="h-4 w-4 mr-1" /> Load
          </ToggleGroupItem>
          <ToggleGroupItem value="coach" className="rounded-lg data-[state=on]:bg-card data-[state=on]:shadow-sm text-xs h-9">
            <Sparkles className="h-4 w-4 mr-1" /> AI
          </ToggleGroupItem>
        </ToggleGroup>
      </div>

      {view === 'log' && <WorkoutLog />}
      {view === 'calendar' && <WorkoutCalendar selectedDate={selectedDate} onDateSelect={setSelectedDate} />}
      {view === 'load' && <WorkoutLoadView />}
      {view === 'coach' && <AIWorkoutCoach />}

    </div>
  );
}

function WorkoutLoadView() {
  const { data: loads, isLoading } = useTrainingLoad();
  if (isLoading) return <div className="text-muted-foreground text-sm py-12 text-center">Loading…</div>;
  if (!loads || loads.length === 0) {
    return (
      <div className="text-center py-16 text-muted-foreground">
        <TrendingUp className="h-10 w-10 mx-auto mb-3 opacity-40" />
        <p className="text-sm">No training load data yet. Log a few workouts to see acute vs chronic load.</p>
      </div>
    );
  }
  return <TrainingLoadMap loads={loads} showDetails={true} />;
}


function WorkoutLog() {
  const { user } = useAuth();
  const qc = useQueryClient();

  const { data: workouts = [] } = useQuery({
    queryKey: ['workouts_all', user?.id],
    enabled: !!user,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('workouts').select('*, workout_sets(*)')
        .eq('user_id', user!.id).order('log_date', { ascending: false }).limit(60);
      if (error) throw error;
      return data ?? [];
    },
  });

  const del = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from('workouts').delete().eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['workouts_all'] }); qc.invalidateQueries({ queryKey: ['workouts'] }); toast.success('Deleted'); },
  });

  // Group by date
  const byDate = (workouts as any[]).reduce<Record<string, any[]>>((acc, w) => {
    (acc[w.log_date] ||= []).push(w); return acc;
  }, {});

  if (workouts.length === 0) {
    return (
      <div className="text-center py-16 text-muted-foreground">
        <Dumbbell className="h-10 w-10 mx-auto mb-3 opacity-40" />
        <p className="text-sm">No workouts logged yet.</p>
        <Link to="/workouts/new"><Button className="mt-4">Log your first workout</Button></Link>
      </div>
    );
  }

  return (
    <div className="space-y-6 mt-2">
      {Object.entries(byDate).map(([date, ws]) => (
        <div key={date}>
          <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-2">
            {new Date(date).toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' })}
          </h3>
          <div className="space-y-2">
            {ws.map((w: any) => (
              <div key={w.id} className="bg-card border border-border rounded-2xl p-4 shadow-card">
                <div className="flex items-start justify-between gap-3 mb-2">
                  <div className="min-w-0">
                    <div className="font-semibold">{w.name || 'Workout'}</div>
                    {w.duration_min && <div className="text-xs text-muted-foreground">{w.duration_min} min</div>}
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <Link to={`/workouts/new?edit=${w.id}`} className="p-1 text-muted-foreground hover:text-foreground" aria-label="Edit workout">
                      <Pencil className="h-4 w-4" />
                    </Link>
                    <button onClick={() => del.mutate(w.id)} className="p-1 text-muted-foreground hover:text-destructive" aria-label="Delete workout">
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>

                </div>
                {w.workout_sets?.length > 0 && (
                  <ExerciseList sets={w.workout_sets} />
                )}
                {w.notes && <p className="text-xs text-muted-foreground mt-2 italic">{w.notes}</p>}
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

function ExerciseList({ sets }: { sets: any[] }) {
  // Group by exercise
  const grouped = sets.reduce<Record<string, any[]>>((a, s) => {
    (a[s.exercise] ||= []).push(s); return a;
  }, {});
  return (
    <div className="space-y-1.5 mt-1">
      {Object.entries(grouped).map(([ex, ss]) => (
        <div key={ex} className="text-sm">
          <div className="font-medium text-sm">{ex}</div>
          <div className="text-xs text-muted-foreground tabular-nums flex flex-wrap gap-x-2">
            {ss.sort((a, b) => a.set_number - b.set_number).map(s => (
              <span key={s.id}>
                {s.weight_kg ? `${s.weight_kg}kg` : ''}{s.weight_kg && s.reps ? ' x ' : ''}{s.reps ? `${s.reps}` : ''}{s.duration_sec ? `${s.duration_sec}s` : ''}
              </span>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

interface WorkoutCalendarProps {
  selectedDate: string;
  onDateSelect: (date: string) => void;
}

function WorkoutCalendar({ selectedDate, onDateSelect }: WorkoutCalendarProps) {
  const { user } = useAuth();
  const { data: tags = {} } = useExerciseTags();
  const navigate = useNavigate();
  const today = todayISO();
  const [monthOffset, setMonthOffset] = useState(0);
  const [detailDate, setDetailDate] = useState<string | null>(null);

  // Get current month
  const currentMonth = useMemo(() => {
    const d = new Date();
    d.setMonth(d.getMonth() + monthOffset);
    return d;
  }, [monthOffset]);

  const monthStart = useMemo(() => {
    const d = new Date(currentMonth.getFullYear(), currentMonth.getMonth(), 1);
    return d.toISOString().slice(0, 10);
  }, [currentMonth]);

  const monthEnd = useMemo(() => {
    const d = new Date(currentMonth.getFullYear(), currentMonth.getMonth() + 1, 0);
    return d.toISOString().slice(0, 10);
  }, [currentMonth]);

  // Fetch workouts for the month
  const { data: monthWorkouts = [] } = useQuery({
    queryKey: ['workouts_calendar', user?.id, monthStart, monthEnd],
    enabled: !!user,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('workouts')
        .select('id, log_date, name, duration_min, notes, workout_sets(exercise, weight_kg, reps)')
        .eq('user_id', user!.id)
        .gte('log_date', monthStart)
        .lte('log_date', monthEnd);
      if (error) throw error;
      return data ?? [];
    },
  });

  // Build calendar data with primary muscle per day
  const calendarDays = useMemo(() => {
    const days: { date: string; workouts: any[]; volume: number; primaryMuscle: MuscleGroup | null }[] = [];
    const startDay = new Date(currentMonth);
    const dayOfWeek = startDay.getDay();
    const offset = dayOfWeek === 0 ? 6 : dayOfWeek - 1;
    startDay.setDate(startDay.getDate() - offset);

    for (let i = 0; i < 42; i++) {
      const d = new Date(startDay);
      d.setDate(startDay.getDate() + i);
      const dateStr = d.toISOString().slice(0, 10);
      const ws = monthWorkouts.filter((w: any) => w.log_date === dateStr);
      const vol = ws.reduce((sum: number, w: any) =>
        sum + (w.workout_sets || []).reduce((s: number, set: any) =>
          s + (Number(set.weight_kg) || 0) * (Number(set.reps) || 0), 0), 0);

      // Primary muscle by volume
      const muscleVol: Partial<Record<MuscleGroup, number>> = {};
      for (const w of ws) {
        for (const s of w.workout_sets || []) {
          const g = resolveMuscleGroup(s.exercise, tags);
          if (!g) continue;
          muscleVol[g] = (muscleVol[g] ?? 0) + (Number(s.weight_kg) || 0) * (Number(s.reps) || 0);
        }
      }
      const topEntry = Object.entries(muscleVol).sort((a, b) => b[1] - a[1])[0];
      const primaryMuscle = topEntry ? topEntry[0] as MuscleGroup : null;

      days.push({ date: dateStr, workouts: ws, volume: vol, primaryMuscle });
    }
    return days;
  }, [currentMonth, monthWorkouts, tags]);

  // Calculate monthly stats
  const monthlyStats = useMemo(() => {
    const workoutDays = new Set(monthWorkouts.map((w: any) => w.log_date));
    const totalVolume = monthWorkouts.reduce((sum: number, w: any) => {
      return sum + (w.workout_sets || []).reduce((s: number, set: any) => {
        return s + (Number(set.weight_kg) || 0) * (Number(set.reps) || 0);
      }, 0);
    }, 0);

    // Muscle groups
    const muscleCounts: Record<string, number> = {};
    for (const w of monthWorkouts as any[]) {
      for (const set of w.workout_sets || []) {
        const g = resolveMuscleGroup(set.exercise, tags);
        if (g) muscleCounts[g] = (muscleCounts[g] || 0) + 1;
      }
    }
    const topMuscle = Object.entries(muscleCounts).sort((a, b) => b[1] - a[1])[0];

    // Streaks
    const sortedDates = Array.from(workoutDays).sort();
    let currentStreak = 0;
    let longestStreak = 0;
    let tempStreak = 0;
    for (let i = 0; i < sortedDates.length; i++) {
      if (i === 0) {
        tempStreak = 1;
      } else {
        const prev = new Date(sortedDates[i - 1]);
        const curr = new Date(sortedDates[i]);
        const diff = (curr.getTime() - prev.getTime()) / (1000 * 60 * 60 * 24);
        if (diff === 1) {
          tempStreak++;
        } else {
          longestStreak = Math.max(longestStreak, tempStreak);
          tempStreak = 1;
        }
      }
      longestStreak = Math.max(longestStreak, tempStreak);
    }
    // Current streak from today or yesterday
    const todayDate = new Date(today);
    const yesterdayDate = new Date(today);
    yesterdayDate.setDate(yesterdayDate.getDate() - 1);
    const todayStr = todayDate.toISOString().slice(0, 10);
    const yesterdayStr = yesterdayDate.toISOString().slice(0, 10);
    if (workoutDays.has(todayStr) || workoutDays.has(yesterdayStr)) {
      const checkDate = workoutDays.has(todayStr) ? todayDate : yesterdayDate;
      currentStreak = 0;
      while (workoutDays.has(checkDate.toISOString().slice(0, 10))) {
        currentStreak++;
        checkDate.setDate(checkDate.getDate() - 1);
      }
    }

    return {
      workoutDays: workoutDays.size,
      totalDaysInMonth: new Date(currentMonth.getFullYear(), currentMonth.getMonth() + 1, 0).getDate(),
      totalVolume,
      topMuscle: topMuscle ? MUSCLE_LABEL[topMuscle[0] as MuscleGroup] : null,
      currentStreak,
      longestStreak,
    };
  }, [monthWorkouts, currentMonth, tags, today]);

  // Week labels
  const weekLabels = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

  return (
    <div>
      {/* Month navigation */}
      <div className="flex items-center justify-between mb-4 bg-card border border-border rounded-2xl p-3 shadow-card">
        <Button
          variant="outline"
          size="icon"
          onClick={() => setMonthOffset(o => o - 1)}
          className="rounded-xl h-9 w-9"
        >
          <ChevronLeft className="h-4 w-4" />
        </Button>
        <div className="text-sm font-semibold">
          {currentMonth.toLocaleDateString(undefined, { month: 'long', year: 'numeric' })}
        </div>
        <Button
          variant="outline"
          size="icon"
          onClick={() => setMonthOffset(o => Math.min(0, o + 1))}
          disabled={monthOffset >= 0}
          className="rounded-xl h-9 w-9"
        >
          <ChevronRight className="h-4 w-4" />
        </Button>
      </div>

      {/* Calendar grid */}
      <div className="bg-card border border-border rounded-2xl p-3 shadow-card mb-4">
        {/* Day headers */}
        <div className="grid grid-cols-7 gap-1 mb-2">
          {weekLabels.map(d => (
            <div key={d} className="text-center text-[10px] font-semibold uppercase text-muted-foreground">
              {d}
            </div>
          ))}
        </div>

        {/* Days */}
        <div className="grid grid-cols-7 gap-1">
          {calendarDays.map((d, i) => {
            const isCurrentMonth = d.date >= monthStart && d.date <= monthEnd;
            const isToday = d.date === today;
            const hasWorkout = d.workouts.length > 0;
            const isSelected = d.date === detailDate;
            const isFuture = d.date > today;
            const short = d.primaryMuscle ? MUSCLE_SHORT[d.primaryMuscle] : '';

            function handleDayClick() {
              onDateSelect(d.date);
              if (hasWorkout) {
                setDetailDate(d.date === detailDate ? null : d.date);
              } else {
                setDetailDate(null);
                navigate('/workouts/new');
              }
            }

            return (
              <button
                key={i}
                onClick={handleDayClick}
                className={cn(
                  'aspect-square rounded-lg flex flex-col items-center justify-center text-xs relative transition cursor-pointer hover:bg-secondary/80',
                  !isCurrentMonth && 'text-muted-foreground/30',
                  isCurrentMonth && isFuture && 'text-foreground/50',
                  isCurrentMonth && !isFuture && 'text-foreground',
                  isToday && 'ring-2 ring-accent ring-offset-1 ring-offset-card',
                  isSelected && hasWorkout && 'bg-foreground text-background'
                )}
              >
                <span className="font-medium">{new Date(d.date + 'T12:00:00').getDate()}</span>
                {hasWorkout && (
                  <div className={cn(
                    'text-[7px] font-bold leading-none mt-0.5 px-0.5 rounded',
                    isSelected ? 'text-background/80' : 'text-accent-foreground bg-accent/25'
                  )}>
                    {short || '·'}
                  </div>
                )}
              </button>
            );
          })}
        </div>

        {/* Weekly summaries */}
        <div className="mt-3 pt-3 border-t border-border space-y-1">
          {Array.from({ length: 6 }, (_, weekIdx) => {
            const weekDays = calendarDays.slice(weekIdx * 7, (weekIdx + 1) * 7);
            const weekWorkouts = weekDays.filter(d => d.workouts.length > 0);
            if (weekWorkouts.length === 0) return null;
            const weekStart = weekDays[0].date;
            const weekEnd = weekDays[6].date;
            const isCurrentWeek = today >= weekStart && today <= weekEnd;
            return (
              <div key={weekIdx} className="flex items-center justify-between text-xs">
                <span className="text-muted-foreground">
                  {new Date(weekStart + 'T12:00:00').toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}
                  {' - '}
                  {new Date(weekEnd + 'T12:00:00').toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}
                  {isCurrentWeek && ' (this week)'}
                </span>
                <span className="font-semibold">{weekWorkouts.length} session{weekWorkouts.length !== 1 ? 's' : ''}</span>
              </div>
            );
          })}
        </div>
      </div>

      {/* Monthly stats */}
      <div className="bg-card border border-border rounded-2xl p-4 shadow-card">
        <h3 className="text-sm font-semibold mb-3">Monthly Stats</h3>
        <div className="grid grid-cols-2 gap-3">
          <StatItem label="Workout days" value={`${monthlyStats.workoutDays} / ${monthlyStats.totalDaysInMonth}`} />
          <StatItem label="Current streak" value={`${monthlyStats.currentStreak} day${monthlyStats.currentStreak !== 1 ? 's' : ''}`} />
          <StatItem label="Longest streak" value={`${monthlyStats.longestStreak} day${monthlyStats.longestStreak !== 1 ? 's' : ''}`} />
          <StatItem label="Total volume" value={`${Math.round(monthlyStats.totalVolume).toLocaleString()} kg`} />
          {monthlyStats.topMuscle && (
            <StatItem label="Top muscle" value={monthlyStats.topMuscle} className="col-span-2" />
          )}
        </div>
      </div>

      {/* Day detail — inline card below calendar */}
      {detailDate && (
        <div className="bg-card border border-border rounded-2xl shadow-card overflow-hidden">
          <div className="flex items-center justify-between px-4 pt-3 pb-2 border-b border-border">
            <span className="text-sm font-semibold">
              {new Date(detailDate + 'T12:00:00').toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' })}
            </span>
            <button
              onClick={() => setDetailDate(null)}
              className="h-7 w-7 rounded-full flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-secondary transition"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          <div className="p-4">
            <DayDetail workouts={calendarDays.find(d => d.date === detailDate)?.workouts || []} />
          </div>
        </div>
      )}
    </div>
  );
}

function StatItem({ label, value, className }: { label: string; value: string; className?: string }) {
  return (
    <div className={cn('bg-secondary rounded-lg p-2.5', className)}>
      <div className="text-[10px] uppercase tracking-wider text-muted-foreground">{label}</div>
      <div className="text-sm font-semibold mt-0.5">{value}</div>
    </div>
  );
}

function DayDetail({ workouts }: { workouts: any[] }) {
  const { data: tags = {} } = useExerciseTags();

  const muscleVolumeMap = useMemo(() => {
    const vol: Record<string, number> = {};
    let total = 0;
    for (const w of workouts) {
      for (const s of w.workout_sets || []) {
        const g = resolveMuscleGroup(s.exercise, tags);
        const label = g ? MUSCLE_LABEL[g] : 'General';
        const v = (Number(s.weight_kg) || 0) * (Number(s.reps) || 0);
        vol[label] = (vol[label] ?? 0) + v;
        total += v;
      }
    }
    return { vol, total };
  }, [workouts, tags]);

  const totalSets = workouts.reduce((sum, w) => sum + (w.workout_sets?.length || 0), 0);
  const totalReps = workouts.reduce((sum, w) =>
    sum + (w.workout_sets || []).reduce((s: number, set: any) => s + (Number(set.reps) || 0), 0), 0);

  if (workouts.length === 0) {
    return <p className="text-muted-foreground text-sm">No workouts on this day.</p>;
  }

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-4 gap-2">
        <div className="bg-secondary rounded-lg p-2 text-center">
          <div className="text-[9px] uppercase text-muted-foreground">Volume</div>
          <div className="text-sm font-bold tabular-nums">{Math.round(muscleVolumeMap.total).toLocaleString()}</div>
          <div className="text-[9px] text-muted-foreground">kg·reps</div>
        </div>
        <div className="bg-secondary rounded-lg p-2 text-center">
          <div className="text-[9px] uppercase text-muted-foreground">Sets</div>
          <div className="text-sm font-bold tabular-nums">{totalSets}</div>
        </div>
        <div className="bg-secondary rounded-lg p-2 text-center">
          <div className="text-[9px] uppercase text-muted-foreground">Reps</div>
          <div className="text-sm font-bold tabular-nums">{totalReps}</div>
        </div>
        <div className="bg-secondary rounded-lg p-2 text-center">
          <div className="text-[9px] uppercase text-muted-foreground">Sessions</div>
          <div className="text-sm font-bold tabular-nums">{workouts.length}</div>
        </div>
      </div>

      {muscleVolumeMap.total > 0 && (
        <div>
          <div className="text-[10px] uppercase tracking-wider text-muted-foreground mb-2">Muscle Distribution</div>
          <div className="space-y-1.5">
            {Object.entries(muscleVolumeMap.vol)
              .sort((a, b) => b[1] - a[1])
              .map(([label, vol]) => {
                const pct = Math.round((vol / muscleVolumeMap.total) * 100);
                return (
                  <div key={label} className="flex items-center gap-2">
                    <span className="text-xs w-20 shrink-0 font-medium">{label}</span>
                    <div className="flex-1 h-1.5 rounded-full bg-muted overflow-hidden">
                      <div className="h-full rounded-full bg-accent" style={{ width: `${pct}%` }} />
                    </div>
                    <span className="text-[10px] tabular-nums text-muted-foreground w-7 text-right">{pct}%</span>
                  </div>
                );
              })}
          </div>
        </div>
      )}

      <div>
        <div className="text-[10px] uppercase tracking-wider text-muted-foreground mb-2">Exercises</div>
        <div className="space-y-2">
          {workouts.map((w, i) => (
            <div key={i} className="bg-secondary rounded-lg p-2">
              <div className="font-medium text-sm mb-1">{w.name || 'Workout'}</div>
              <ExerciseList sets={w.workout_sets || []} />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { cn } from '@/lib/utils';
import { todayISO } from '@/lib/macros';
import { addDaysISO, startOfWeekMondayISO, enumerateWeekDaysAscending } from '@/lib/dateRange';
import { useAuth } from '@/hooks/useAuth';
import { supabase } from '@/integrations/supabase/client';
import { ChevronLeft, ChevronRight } from 'lucide-react';

export function weekDaysFor(anchor: string): string[] {
  return enumerateWeekDaysAscending(startOfWeekMondayISO(anchor));
}

function dayShortLabel(iso: string): string {
  const today = todayISO();
  if (iso === today) return 'Today';
  return new Date(iso + 'T12:00:00').toLocaleDateString(undefined, { weekday: 'short' });
}

function useWeekActivityDots(from: string, to: string) {
  const { user } = useAuth();

  const { data: foodDates = [] } = useQuery({
    queryKey: ['strip_food', user?.id, from, to],
    enabled: !!user,
    staleTime: 30_000,
    queryFn: async () => {
      const { data } = await supabase
        .from('food_log').select('log_date')
        .eq('user_id', user!.id).gte('log_date', from).lte('log_date', to);
      return [...new Set((data ?? []).map((r: any) => r.log_date as string))];
    },
  });

  const { data: workoutDates = [] } = useQuery({
    queryKey: ['strip_workouts', user?.id, from, to],
    enabled: !!user,
    staleTime: 30_000,
    queryFn: async () => {
      const { data } = await supabase
        .from('workouts').select('log_date')
        .eq('user_id', user!.id).gte('log_date', from).lte('log_date', to);
      return [...new Set((data ?? []).map((r: any) => r.log_date as string))];
    },
  });

  const { data: stepDates = [] } = useQuery({
    queryKey: ['strip_steps', user?.id, from, to],
    enabled: !!user,
    staleTime: 30_000,
    queryFn: async () => {
      const { data } = await supabase
        .from('steps_log').select('log_date')
        .eq('user_id', user!.id).gte('log_date', from).lte('log_date', to);
      return [...new Set((data ?? []).map((r: any) => r.log_date as string))];
    },
  });

  return useMemo(() => ({
    food: new Set(foodDates),
    workouts: new Set(workoutDates),
    steps: new Set(stepDates),
  }), [foodDates, workoutDates, stepDates]);
}

interface DayStripProps {
  date: string;
  onChange: (d: string) => void;
}

export default function DayStrip({ date, onChange }: DayStripProps) {
  const today = todayISO();
  const weekStart = startOfWeekMondayISO(date);
  const weekDays = useMemo(() => enumerateWeekDaysAscending(weekStart), [weekStart]);
  const dots = useWeekActivityDots(weekDays[0], weekDays[6]);

  const currentWeekStart = startOfWeekMondayISO(today);
  const canGoForward = weekStart < currentWeekStart;

  function prevWeek() {
    const newStart = addDaysISO(weekStart, -7);
    const idx = weekDays.indexOf(date);
    onChange(addDaysISO(newStart, idx >= 0 ? idx : 0));
  }

  function nextWeek() {
    if (!canGoForward) return;
    const newStart = addDaysISO(weekStart, 7);
    const idx = weekDays.indexOf(date);
    const candidate = addDaysISO(newStart, idx >= 0 ? idx : 0);
    onChange(candidate > today ? today : candidate);
  }

  return (
    <div className="flex items-center gap-1 mb-4">
      <button
        onClick={prevWeek}
        className="shrink-0 h-8 w-8 flex items-center justify-center rounded-xl bg-card border border-border text-muted-foreground hover:text-foreground hover:bg-secondary transition"
        aria-label="Previous week"
      >
        <ChevronLeft className="h-4 w-4" />
      </button>

      <div className="flex-1 grid grid-cols-7 gap-1">
        {weekDays.map(d => {
          const active = d === date;
          const isToday = d === today;
          const dayNum = new Date(d + 'T12:00:00').getDate();
          const hasFood = dots.food.has(d);
          const hasWorkout = dots.workouts.has(d);
          const hasSteps = dots.steps.has(d);
          const hasAny = hasFood || hasWorkout || hasSteps;

          return (
            <button
              key={d}
              onClick={() => onChange(d)}
              className={cn(
                'flex flex-col items-center justify-center py-1.5 rounded-xl border text-xs transition',
                active
                  ? 'bg-foreground text-background border-foreground font-semibold'
                  : isToday
                  ? 'bg-card border-accent text-foreground ring-1 ring-accent'
                  : 'bg-card border-border text-muted-foreground hover:text-foreground hover:bg-secondary'
              )}
            >
              <span className="text-[9px] uppercase tracking-wider leading-none mb-0.5">
                {dayShortLabel(d)}
              </span>
              <span className="text-sm tabular-nums font-bold leading-none">{dayNum}</span>
              <div className="flex gap-0.5 mt-0.5 h-1.5 items-center justify-center">
                {hasFood && (
                  <span className={cn('h-1 w-1 rounded-full', active ? 'bg-background/70' : 'bg-emerald-500')} />
                )}
                {hasWorkout && (
                  <span className={cn('h-1 w-1 rounded-full', active ? 'bg-background/70' : 'bg-accent')} />
                )}
                {hasSteps && !hasFood && !hasWorkout && (
                  <span className={cn('h-1 w-1 rounded-full', active ? 'bg-background/70' : 'bg-sky-400')} />
                )}
              </div>
            </button>
          );
        })}
      </div>

      <button
        onClick={nextWeek}
        disabled={!canGoForward}
        className={cn(
          'shrink-0 h-8 w-8 flex items-center justify-center rounded-xl bg-card border border-border transition',
          canGoForward
            ? 'text-muted-foreground hover:text-foreground hover:bg-secondary'
            : 'text-muted-foreground/25 cursor-not-allowed'
        )}
        aria-label="Next week"
      >
        <ChevronRight className="h-4 w-4" />
      </button>
    </div>
  );
}

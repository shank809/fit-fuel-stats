import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { X } from 'lucide-react';
import { cn } from '@/lib/utils';
import { todayISO, resolveMuscleGroup, type MuscleGroup } from '@/lib/macros';
import { addDaysISO, startOfWeekMondayISO } from '@/lib/dateRange';
import { useAuth } from '@/hooks/useAuth';
import { useExerciseTags } from '@/hooks/useExerciseTags';
import { supabase } from '@/integrations/supabase/client';

const MUSCLE_SHORT: Record<MuscleGroup, string> = {
  chest: 'CH', back: 'BK', legs: 'LG', shoulders: 'SH',
  biceps: 'AR', triceps: 'AR', core: 'CR', full_body: 'FB', general: '',
};

interface CalendarModalProps {
  selectedDate: string;
  onSelectDate: (date: string) => void;
  onClose: () => void;
}

export function CalendarModal({ selectedDate, onSelectDate, onClose }: CalendarModalProps) {
  const { user } = useAuth();
  const { data: tags = {} } = useExerciseTags();
  const today = todayISO();

  const [monthOffset, setMonthOffset] = useState(() => {
    const sel = new Date(selectedDate + 'T12:00:00');
    const now = new Date(today + 'T12:00:00');
    return (sel.getFullYear() - now.getFullYear()) * 12 + (sel.getMonth() - now.getMonth());
  });

  const currentMonth = useMemo(() => {
    const d = new Date();
    d.setDate(1);
    d.setMonth(d.getMonth() + monthOffset);
    return d;
  }, [monthOffset]);

  const monthStart = useMemo(() =>
    new Date(currentMonth.getFullYear(), currentMonth.getMonth(), 1).toISOString().slice(0, 10),
  [currentMonth]);

  const monthEnd = useMemo(() =>
    new Date(currentMonth.getFullYear(), currentMonth.getMonth() + 1, 0).toISOString().slice(0, 10),
  [currentMonth]);

  const { data: foodDates = [] } = useQuery({
    queryKey: ['cal_food', user?.id, monthStart],
    enabled: !!user,
    staleTime: 30_000,
    queryFn: async () => {
      const { data } = await supabase.from('food_log').select('log_date')
        .eq('user_id', user!.id).gte('log_date', monthStart).lte('log_date', monthEnd);
      return [...new Set((data ?? []).map((r: any) => r.log_date as string))];
    },
  });

  const { data: workoutData = [] } = useQuery({
    queryKey: ['cal_workouts', user?.id, monthStart],
    enabled: !!user,
    staleTime: 30_000,
    queryFn: async () => {
      const { data } = await supabase
        .from('workouts').select('log_date, workout_sets(exercise, weight_kg, reps)')
        .eq('user_id', user!.id).gte('log_date', monthStart).lte('log_date', monthEnd);
      return data ?? [];
    },
  });

  const workoutDayMap = useMemo(() => {
    const map: Record<string, MuscleGroup | null> = {};
    for (const w of workoutData as any[]) {
      const d = w.log_date as string;
      const vol: Partial<Record<MuscleGroup, number>> = {};
      for (const s of w.workout_sets || []) {
        const g = resolveMuscleGroup(s.exercise, tags);
        if (!g) continue;
        vol[g] = (vol[g] ?? 0) + (Number(s.weight_kg) || 0) * (Number(s.reps) || 0);
      }
      const top = Object.entries(vol).sort((a, b) => b[1] - a[1])[0];
      if (!map[d] || (top && (vol[top[0] as MuscleGroup] ?? 0) > 0)) {
        map[d] = top ? top[0] as MuscleGroup : null;
      }
    }
    return map;
  }, [workoutData, tags]);

  const calendarDays = useMemo(() => {
    const start = new Date(monthStart + 'T12:00:00');
    const dow = start.getDay();
    start.setDate(start.getDate() - (dow === 0 ? 6 : dow - 1));
    return Array.from({ length: 42 }, (_, i) => {
      const d = new Date(start);
      d.setDate(start.getDate() + i);
      return d.toISOString().slice(0, 10);
    });
  }, [monthStart]);

  const foodSet = new Set(foodDates);
  const weekLabels = ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'];

  function handleDayClick(d: string) {
    onSelectDate(d);
    onClose();
  }

  return (
    <div
      className="fixed inset-0 z-50 bg-black/50 flex items-start justify-center pt-16 px-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-sm bg-card border border-border rounded-2xl shadow-2xl overflow-hidden"
        onClick={e => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-4 pt-4 pb-2">
          <button
            onClick={() => setMonthOffset(o => o - 1)}
            className="h-8 w-8 rounded-xl bg-secondary flex items-center justify-center text-muted-foreground hover:text-foreground transition text-lg"
          >
            ‹
          </button>
          <span className="text-sm font-semibold">
            {currentMonth.toLocaleDateString(undefined, { month: 'long', year: 'numeric' })}
          </span>
          <div className="flex items-center gap-1">
            <button
              onClick={() => setMonthOffset(o => Math.min(0, o + 1))}
              disabled={monthOffset >= 0}
              className={cn(
                'h-8 w-8 rounded-xl bg-secondary flex items-center justify-center transition text-lg',
                monthOffset >= 0 ? 'text-muted-foreground/25 cursor-not-allowed' : 'text-muted-foreground hover:text-foreground'
              )}
            >
              ›
            </button>
            <button
              onClick={onClose}
              className="h-8 w-8 rounded-xl bg-secondary flex items-center justify-center text-muted-foreground hover:text-foreground transition"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Legend */}
        <div className="flex items-center justify-center gap-4 py-1 text-[10px] text-muted-foreground">
          <span className="flex items-center gap-1.5">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 inline-block" /> Food
          </span>
          <span className="flex items-center gap-1.5">
            <span className="h-1.5 w-1.5 rounded-full bg-accent inline-block" /> Workout
          </span>
        </div>

        {/* Weekday headers */}
        <div className="grid grid-cols-7 px-3 pb-1 pt-1">
          {weekLabels.map(l => (
            <div key={l} className="text-center text-[10px] font-semibold uppercase text-muted-foreground py-1">
              {l}
            </div>
          ))}
        </div>

        {/* Days grid */}
        <div className="grid grid-cols-7 gap-0.5 px-3 pb-3">
          {calendarDays.map(d => {
            const inMonth = d >= monthStart && d <= monthEnd;
            const isToday = d === today;
            const isSelected = d === selectedDate;
            const isFuture = d > today;
            const hasFood = foodSet.has(d);
            const hasWorkout = d in workoutDayMap;
            const muscle = workoutDayMap[d];
            const dayNum = new Date(d + 'T12:00:00').getDate();

            return (
              <button
                key={d}
                onClick={() => handleDayClick(d)}
                className={cn(
                  'flex flex-col items-center py-1 rounded-xl transition',
                  !inMonth && 'opacity-20',
                  isFuture && inMonth && 'opacity-50',
                  isSelected && 'bg-foreground',
                  !isSelected && isToday && 'ring-2 ring-accent ring-offset-1 ring-offset-card',
                  !isSelected && 'hover:bg-secondary'
                )}
              >
                <span className={cn(
                  'text-xs tabular-nums font-medium',
                  isSelected ? 'text-background' : 'text-foreground'
                )}>
                  {dayNum}
                </span>
                <div className="flex items-center gap-0.5 h-3">
                  {hasFood && (
                    <span className={cn('h-1 w-1 rounded-full', isSelected ? 'bg-background/60' : 'bg-emerald-500')} />
                  )}
                  {hasWorkout && (
                    <span className={cn(
                      'text-[7px] font-bold leading-none px-0.5 rounded',
                      isSelected ? 'text-background/80' : 'text-accent-foreground bg-accent/25'
                    )}>
                      {muscle && MUSCLE_SHORT[muscle] ? MUSCLE_SHORT[muscle] : '·'}
                    </span>
                  )}
                </div>
              </button>
            );
          })}
        </div>

        {/* Go to today */}
        <div className="px-4 pb-4">
          <button
            onClick={() => handleDayClick(today)}
            className="w-full h-9 rounded-xl bg-foreground text-background text-sm font-semibold hover:opacity-90 transition"
          >
            Go to today
          </button>
        </div>
      </div>
    </div>
  );
}

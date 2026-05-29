import { useQuery } from '@tanstack/react-query';
import { useAuth } from './useAuth';
import { useExerciseTags } from './useExerciseTags';
import { supabase } from '@/integrations/supabase/client';
import { calculateTrainingLoad, type DayVolume, type MuscleLoad } from '@/lib/trainingLoad';
import { type MuscleGroup } from '@/lib/macros';
import { addDaysISO } from '@/lib/dateRange';

export function useTrainingLoad(date: string): {
  data: MuscleLoad[];
  isLoading: boolean;
} {
  const { user } = useAuth();
  const { data: tags = {} } = useExerciseTags();

  const last7Start = addDaysISO(date, -7);
  const last28Start = addDaysISO(date, -28);

  const { data, isLoading } = useQuery({
    queryKey: ['training_load', user?.id, last7Start, date],
    enabled: !!user,
    staleTime: 60_000,
    retry: 1,
    queryFn: async () => {
      try {
      // Fetch workout sets for last 28 days
      const { data: workouts, error: workoutsError } = await supabase
        .from('workouts')
        .select('id, log_date')
        .eq('user_id', user!.id)
        .gte('log_date', last28Start)
        .lte('log_date', date);

      if (workoutsError) throw workoutsError;

      if (!workouts || workouts.length === 0) {
        return [];
      }

      const workoutIds = workouts.map(w => w.id);
      const workoutDateMap = new Map(workouts.map(w => [w.id, w.log_date]));

      const { data: sets, error: setsError } = await supabase
        .from('workout_sets')
        .select('workout_id, exercise, weight_kg, reps')
        .in('workout_id', workoutIds);

      if (setsError) throw setsError;

      // Group sets by date
      const setsByDate = new Map<string, DayVolume>();
      for (const set of sets || []) {
        const d = workoutDateMap.get(set.workout_id);
        if (!d) continue;
        if (!setsByDate.has(d)) {
          setsByDate.set(d, { date: d, sets: [] });
        }
        setsByDate.get(d)!.sets.push({
          exercise: set.exercise,
          weight_kg: set.weight_kg,
          reps: set.reps,
        });
      }

      // Split into 7-day and 28-day
      const last7Days: DayVolume[] = [];
      const last28Days: DayVolume[] = [];

      for (const [d, vol] of setsByDate) {
        last28Days.push(vol);
        if (d >= last7Start) {
          last7Days.push(vol);
        }
      }

      return calculateTrainingLoad(last7Days, last28Days, tags);
      } catch (error) {
        console.error('Training load calculation error:', error);
        return [];
      }
    },
  });

  return { data: data || [], isLoading };
}

import { useQuery } from '@tanstack/react-query';
import { useAuth } from './useAuth';
import { useProfile, getEffectiveTargets } from './useProfile';
import { useExerciseTags } from './useExerciseTags';
import { supabase } from '@/integrations/supabase/client';
import { calculateRecoveryScore, type RecoveryInputs, type RecoveryResult } from '@/lib/recovery';
import { resolveMuscleGroup, type MuscleGroup } from '@/lib/macros';
import { addDaysISO } from '@/lib/dateRange';
import { sumMacros } from './useDailyData';

export function useRecoveryScore(date: string): {
  data: RecoveryResult | null;
  isLoading: boolean;
} {
  const { user } = useAuth();
  const { data: profile } = useProfile();
  const { data: tags = {} } = useExerciseTags();

  const yesterday = addDaysISO(date, -1);
  const dayBefore = addDaysISO(date, -2);

  const { data, isLoading } = useQuery({
    queryKey: ['recovery_score', user?.id, yesterday, dayBefore],
    enabled: !!user && !!profile,
    staleTime: 60_000,
    retry: 1,
    queryFn: async () => {
      try {
      // Fetch foods and workouts for yesterday
      const [yesterdayFoods, dayBeforeFoods, last3DaysWorkouts, last7DaysFood] = await Promise.all([
        supabase.from('food_log').select('*').eq('user_id', user!.id).eq('log_date', yesterday),
        supabase.from('food_log').select('*').eq('user_id', user!.id).eq('log_date', dayBefore),
        supabase.from('workouts').select('id, log_date').eq('user_id', user!.id).gte('log_date', addDaysISO(date, -3)).lte('log_date', yesterday),
        supabase.from('food_log').select('*').eq('user_id', user!.id).gte('log_date', addDaysISO(date, -7)).lte('log_date', yesterday),
      ]);

      if (yesterdayFoods.error) throw yesterdayFoods.error;
      if (dayBeforeFoods.error) throw dayBeforeFoods.error;
      if (last3DaysWorkouts.error) throw last3DaysWorkouts.error;
      if (last7DaysFood.error) throw last7DaysFood.error;

      // Get workout sets for yesterday and day before
      const yesterdayWorkoutIds = (last3DaysWorkouts.data || [])
        .filter(w => w.log_date === yesterday)
        .map(w => w.id);
      const dayBeforeWorkoutIds = (last3DaysWorkouts.data || [])
        .filter(w => w.log_date === dayBefore)
        .map(w => w.id);

      const [yesterdaySets, dayBeforeSets] = await Promise.all([
        yesterdayWorkoutIds.length > 0
          ? supabase.from('workout_sets').select('exercise').in('workout_id', yesterdayWorkoutIds)
          : { data: [] },
        dayBeforeWorkoutIds.length > 0
          ? supabase.from('workout_sets').select('exercise').in('workout_id', dayBeforeWorkoutIds)
          : { data: [] },
      ]);

      // Get yesterday's macro totals
      const yesterdayMacros = sumMacros(yesterdayFoods.data || []);
      const dayBeforeMacros = sumMacros(dayBeforeFoods.data || []);

      // Get targets
      const hasWorkoutYesterday = yesterdayWorkoutIds.length > 0;
      const targets = getEffectiveTargets(profile, hasWorkoutYesterday);

      // Get muscle groups trained
      const yesterdayMuscles = getMuscleGroups(yesterdaySets.data || [], tags);
      const dayBeforeMuscles = getMuscleGroups(dayBeforeSets.data || [], tags);

      // Calculate consecutive training days
      const workoutDates = (last3DaysWorkouts.data || [])
        .map(w => w.log_date)
        .filter(d => d < date)
        .sort()
        .reverse();
      let consecutiveDays = 0;
      let checkDate = yesterday;
      for (const d of workoutDates) {
        if (d === checkDate) {
          consecutiveDays++;
          checkDate = addDaysISO(checkDate, -1);
        } else {
          break;
        }
      }

      // Workouts in last 3 days
      const workoutsInLast3Days = (last3DaysWorkouts.data || [])
        .filter(w => w.log_date >= addDaysISO(date, -3))
        .length;

      const inputs: RecoveryInputs = {
        yesterdayProtein: yesterdayMacros.protein,
        yesterdayProteinTarget: targets.protein,
        yesterdayCalories: yesterdayMacros.calories,
        yesterdayCalorieTarget: targets.calories,
        yesterdaySteps: 0, // Would need steps data
        yesterdayMuscleGroups: yesterdayMuscles,
        dayBeforeYesterdayMuscleGroups: dayBeforeMuscles,
        consecutiveTrainingDays: consecutiveDays,
        totalCaloriesLast2Days: yesterdayMacros.calories + dayBeforeMacros.calories,
        workoutsInLast3Days,
      };

      return calculateRecoveryScore(inputs);
      } catch (error) {
        console.error('Recovery score calculation error:', error);
        return null;
      }
    },
  });

  return { data: data || null, isLoading };
}

function getMuscleGroups(sets: any[], tags: Record<string, MuscleGroup>): MuscleGroup[] {
  const groups = new Set<MuscleGroup>();
  for (const set of sets) {
    const g = resolveMuscleGroup(set.exercise || '', tags);
    if (g && g !== 'general') {
      groups.add(g);
    }
  }
  return Array.from(groups);
}

import { useQuery } from '@tanstack/react-query';
import { useAuth } from './useAuth';
import { useProfile, getEffectiveTargets } from './useProfile';
import { useExerciseTags } from './useExerciseTags';
import { supabase } from '@/integrations/supabase/client';
import { calculateRecoveryScore, type RecoveryInputs, type RecoveryResult } from '@/lib/recovery';
import { resolveMuscleGroup, type MuscleGroup } from '@/lib/macros';
import { addDaysISO } from '@/lib/dateRange';
import { sumMacros } from './useDailyData';

export interface DailyCheckin {
  id: string;
  user_id: string;
  checkin_date: string;
  sleep_hours: number;
  sleep_quality: number;
  soreness_level: number;
  energy_level: number;
  stress_level: number;
  hydration: boolean;
  created_at: string;
  updated_at: string;
}

export interface CombinedRecoveryResult extends RecoveryResult {
  checkin?: DailyCheckin;
  calculatedScore: number;
  selfReportedScore: number;
}

export function useRecoveryScore(date: string): {
  data: CombinedRecoveryResult | null;
  isLoading: boolean;
  checkin?: DailyCheckin;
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
        const [yesterdayFoods, dayBeforeFoods, last3DaysWorkouts, last7DaysFood, yesterdaySteps, yesterdayCheckin] = await Promise.all([
          supabase.from('food_log').select('*').eq('user_id', user!.id).eq('log_date', yesterday),
          supabase.from('food_log').select('*').eq('user_id', user!.id).eq('log_date', dayBefore),
          supabase.from('workouts').select('id, log_date').eq('user_id', user!.id).gte('log_date', addDaysISO(date, -3)).lte('log_date', yesterday),
          supabase.from('food_log').select('*').eq('user_id', user!.id).gte('log_date', addDaysISO(date, -7)).lte('log_date', yesterday),
          supabase.from('steps_log').select('steps').eq('user_id', user!.id).eq('log_date', yesterday).maybeSingle(),
          supabase.from('daily_checkin').select('*').eq('user_id', user!.id).eq('checkin_date', yesterday).maybeSingle(),
        ]);

        if (yesterdayFoods.error) throw yesterdayFoods.error;
        if (dayBeforeFoods.error) throw dayBeforeFoods.error;
        if (last3DaysWorkouts.error) throw last3DaysWorkouts.error;
        if (last7DaysFood.error) throw last7DaysFood.error;
        if (yesterdaySteps.error) throw yesterdaySteps.error;
        if (yesterdayCheckin.error) throw yesterdayCheckin.error;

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

        const yesterdayMacros = sumMacros(yesterdayFoods.data || []);
        const dayBeforeMacros = sumMacros(dayBeforeFoods.data || []);
        const stepsYesterday = yesterdaySteps.data?.steps || 0;

        const hasWorkoutYesterday = yesterdayWorkoutIds.length > 0;
        const targets = getEffectiveTargets(profile, hasWorkoutYesterday);

        const yesterdayMuscles = getMuscleGroups(yesterdaySets.data || [], tags);
        const dayBeforeMuscles = getMuscleGroups(dayBeforeSets.data || [], tags);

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

        const workoutsInLast3Days = (last3DaysWorkouts.data || [])
          .filter(w => w.log_date >= addDaysISO(date, -3))
          .length;

        const inputs: RecoveryInputs = {
          yesterdayProtein: yesterdayMacros.protein,
          yesterdayProteinTarget: targets.protein,
          yesterdayCalories: yesterdayMacros.calories,
          yesterdayCalorieTarget: targets.calories,
          yesterdaySteps: stepsYesterday,
          yesterdayMuscleGroups: yesterdayMuscles,
          dayBeforeYesterdayMuscleGroups: dayBeforeMuscles,
          consecutiveTrainingDays: consecutiveDays,
          totalCaloriesLast2Days: yesterdayMacros.calories + dayBeforeMacros.calories,
          workoutsInLast3Days,
        };

        const calculatedResult = calculateRecoveryScore(inputs);
        const checkin = yesterdayCheckin.data as DailyCheckin | null;

        if (checkin) {
          const selfReportedScore = calculateSelfReportedScore(checkin);
          return {
            ...calculatedResult,
            checkin,
            calculatedScore: calculatedResult.score,
            selfReportedScore,
            score: Math.round((calculatedResult.score + selfReportedScore) / 2),
          };
        }

        return {
          ...calculatedResult,
          calculatedScore: calculatedResult.score,
          selfReportedScore: 0,
        };
      } catch (error) {
        console.error('Recovery score calculation error:', error);
        return null;
      }
    },
  });

  return { data: data || null, isLoading, checkin: (data as CombinedRecoveryResult | null)?.checkin };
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

function calculateSelfReportedScore(checkin: DailyCheckin): number {
  let score = 5;

  if (checkin.sleep_hours >= 7 && checkin.sleep_quality >= 4) {
    score += 2;
  } else if (checkin.sleep_hours < 6) {
    score -= 2;
  }
  if (checkin.sleep_quality <= 2) {
    score -= 1;
  }

  if (checkin.soreness_level >= 4) {
    score -= 2;
  } else if (checkin.soreness_level <= 2) {
    score += 1;
  }

  if (checkin.energy_level >= 4) {
    score += 1;
  } else if (checkin.energy_level <= 2) {
    score -= 1;
  }

  if (checkin.stress_level >= 4) {
    score -= 2;
  }

  if (checkin.hydration) {
    score += 0.5;
  }

  return Math.max(1, Math.min(10, score));
}

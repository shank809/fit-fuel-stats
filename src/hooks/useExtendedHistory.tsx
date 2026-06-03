import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from './useAuth';
import { useProfile } from './useProfile';
import { addDaysISO } from '@/lib/dateRange';
import { todayISO } from '@/lib/macros';
import { sumMacros } from './useDailyData';

export type DateRange = '7d' | '30d' | '90d' | '180d' | 'all';

export interface DailySummary {
  date: string;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  steps: number;
  workoutVolume: number;
  hasWorkout: boolean;
  calorieTarget: number;
  accuracy: number; // % close to target (100 = exact)
}

export interface PersonalBests {
  highestDayProtein: { value: number; date: string } | null;
  highestWorkoutVolume: { value: number; date: string } | null;
  longestStreak: number;
  bestCalorieAccuracy: { date: string; accuracy: number } | null;
}

export interface MonthlyAverage {
  month: string;
  avgCalories: number;
  avgCalorieTarget: number;
  avgProtein: number;
  avgProteinTarget: number;
  daysPerWeek: number;
  mostTrainedMuscle: string;
}

export interface ExtendedHistoryData {
  dailySummaries: DailySummary[];
  personalBests: PersonalBests;
  monthlyAverages: MonthlyAverage[];
}

export function useExtendedHistory(range: DateRange) {
  const { user } = useAuth();
  const { data: profile } = useProfile();

  const today = todayISO();
  const startDate = range === 'all'
    ? '2020-01-01'
    : range === '180d'
    ? addDaysISO(today, -180)
    : range === '90d'
    ? addDaysISO(today, -90)
    : range === '30d'
    ? addDaysISO(today, -30)
    : addDaysISO(today, -7);

  return useQuery({
    queryKey: ['extended_history', user?.id, range],
    enabled: !!user && !!profile,
    staleTime: 60_000,
    queryFn: async () => {
      try {
        const [foodLogs, workouts, stepLogs] = await Promise.all([
          supabase
            .from('food_log')
            .select('*')
            .eq('user_id', user!.id)
            .gte('log_date', startDate)
            .lte('log_date', today),
          supabase
            .from('workouts')
            .select('*, workout_sets(*)')
            .eq('user_id', user!.id)
            .gte('log_date', startDate)
            .lte('log_date', today),
          supabase
            .from('steps_log')
            .select('*')
            .eq('user_id', user!.id)
            .gte('log_date', startDate)
            .lte('log_date', today),
        ]);

        if (foodLogs.error) throw foodLogs.error;
        if (workouts.error) throw workouts.error;
        if (stepLogs.error) throw stepLogs.error;

        // Build daily summaries
        const dailyMap = new Map<string, DailySummary>();
        const dateSet = new Set<string>();

        // Process food logs
        (foodLogs.data || []).forEach(entry => {
          dateSet.add(entry.log_date);
          if (!dailyMap.has(entry.log_date)) {
            dailyMap.set(entry.log_date, {
              date: entry.log_date,
              calories: 0,
              protein: 0,
              carbs: 0,
              fat: 0,
              steps: 0,
              workoutVolume: 0,
              hasWorkout: false,
              calorieTarget: profile?.calorie_target || 2000,
              accuracy: 0,
            });
          }
          const day = dailyMap.get(entry.log_date)!;
          day.calories += Number(entry.calories) || 0;
          day.protein += Number(entry.protein) || 0;
          day.carbs += Number(entry.carbs) || 0;
          day.fat += Number(entry.fat) || 0;
        });

        // Process workouts
        (workouts.data || []).forEach(workout => {
          dateSet.add(workout.log_date);
          if (!dailyMap.has(workout.log_date)) {
            dailyMap.set(workout.log_date, {
              date: workout.log_date,
              calories: 0,
              protein: 0,
              carbs: 0,
              fat: 0,
              steps: 0,
              workoutVolume: 0,
              hasWorkout: true,
              calorieTarget: profile?.calorie_target || 2000,
              accuracy: 0,
            });
          }
          const day = dailyMap.get(workout.log_date)!;
          day.hasWorkout = true;

          // Calculate volume
          (workout.workout_sets || []).forEach((set: any) => {
            const sets = Number(set.sets) || 0;
            const reps = Number(set.reps) || 0;
            const weight = Number(set.weight) || 0;
            day.workoutVolume += sets * reps * weight;
          });
        });

        // Process steps
        (stepLogs.data || []).forEach(log => {
          dateSet.add(log.log_date);
          if (!dailyMap.has(log.log_date)) {
            dailyMap.set(log.log_date, {
              date: log.log_date,
              calories: 0,
              protein: 0,
              carbs: 0,
              fat: 0,
              steps: 0,
              workoutVolume: 0,
              hasWorkout: false,
              calorieTarget: profile?.calorie_target || 2000,
              accuracy: 0,
            });
          }
          dailyMap.get(log.log_date)!.steps = Number(log.steps) || 0;
        });

        // Calculate accuracy for each day
        dailyMap.forEach(day => {
          const diff = Math.abs(day.calories - day.calorieTarget);
          day.accuracy = Math.max(0, 100 - (diff / day.calorieTarget) * 100);
        });

        const dailySummaries = Array.from(dailyMap.values()).sort(
          (a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()
        );

        // Calculate personal bests
        const personalBests: PersonalBests = {
          highestDayProtein: null,
          highestWorkoutVolume: null,
          longestStreak: 0,
          bestCalorieAccuracy: null,
        };

        // Highest protein day
        let maxProtein = 0;
        dailySummaries.forEach(day => {
          if (day.protein > maxProtein) {
            maxProtein = day.protein;
            personalBests.highestDayProtein = { value: day.protein, date: day.date };
          }
        });

        // Highest workout volume
        let maxVolume = 0;
        dailySummaries.forEach(day => {
          if (day.workoutVolume > maxVolume) {
            maxVolume = day.workoutVolume;
            personalBests.highestWorkoutVolume = { value: day.workoutVolume, date: day.date };
          }
        });

        // Best calorie accuracy
        let bestAccuracy = 0;
        dailySummaries.forEach(day => {
          if (day.accuracy > bestAccuracy) {
            bestAccuracy = day.accuracy;
            personalBests.bestCalorieAccuracy = { date: day.date, accuracy: day.accuracy };
          }
        });

        // Longest training streak
        let currentStreak = 0;
        let maxStreak = 0;
        const sortedByDate = [...dailySummaries].sort(
          (a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()
        );

        for (const day of sortedByDate) {
          if (day.hasWorkout) {
            currentStreak++;
            maxStreak = Math.max(maxStreak, currentStreak);
          } else {
            currentStreak = 0;
          }
        }
        personalBests.longestStreak = maxStreak;

        // Monthly averages (only for ranges > 30 days)
        const monthlyAverages: MonthlyAverage[] = [];
        if (range === '90d' || range === '180d' || range === 'all') {
          const monthlyMap = new Map<string, DailySummary[]>();

          dailySummaries.forEach(day => {
            const monthKey = day.date.slice(0, 7); // YYYY-MM
            if (!monthlyMap.has(monthKey)) {
              monthlyMap.set(monthKey, []);
            }
            monthlyMap.get(monthKey)!.push(day);
          });

          Array.from(monthlyMap.entries())
            .sort(([a], [b]) => b.localeCompare(a))
            .forEach(([month, days]) => {
              const workoutDays = days.filter(d => d.hasWorkout).length;
              const totalDays = days.length;

              const muscleGroups = new Map<string, number>();
              (workouts.data || [])
                .filter(w => w.log_date.startsWith(month))
                .forEach(workout => {
                  (workout.workout_sets || []).forEach((set: any) => {
                    const muscle = set.exercise || 'general';
                    muscleGroups.set(muscle, (muscleGroups.get(muscle) || 0) + 1);
                  });
                });

              const mostTrainedMuscle = Array.from(muscleGroups.entries()).sort(
                (a, b) => b[1] - a[1]
              )[0]?.[0] || 'N/A';

              monthlyAverages.push({
                month,
                avgCalories: Math.round(days.reduce((sum, d) => sum + d.calories, 0) / totalDays),
                avgCalorieTarget: Math.round(days.reduce((sum, d) => sum + d.calorieTarget, 0) / totalDays),
                avgProtein: Math.round(days.reduce((sum, d) => sum + d.protein, 0) / totalDays),
                avgProteinTarget: profile?.protein_target || 150,
                daysPerWeek: Math.round((workoutDays / totalDays) * 7),
                mostTrainedMuscle,
              });
            });
        }

        return { dailySummaries, personalBests, monthlyAverages };
      } catch (error) {
        console.error('Extended history error:', error);
        throw error;
      }
    },
  });
}

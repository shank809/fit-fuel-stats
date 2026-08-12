import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from './useAuth';
import { useExerciseTags } from './useExerciseTags';
import { resolveMuscleGroup, type MuscleGroup } from '@/lib/macros';
import { addDaysISO } from '@/lib/dateRange';
import { todayISO } from '@/lib/macros';

export const COACH_MUSCLES: MuscleGroup[] = [
  'chest', 'back', 'legs', 'shoulders', 'biceps', 'triceps', 'core',
];

export interface SetRow {
  exercise: string;
  reps: number | null;
  weight_kg: number | null;
  set_number: number;
}

export interface SessionSummary {
  date: string;
  sets: { weight: number | null; reps: number | null }[];
}

export interface ExerciseHistory {
  exercise: string;
  muscle: MuscleGroup;
  bestWeight: number;
  bestReps: number;
  bestVolume: number;
  sessions: SessionSummary[]; // most recent first
}

export interface MuscleStat {
  muscle: MuscleGroup;
  setsLast7: number;
  setsLast28: number;
  weeklyChronic: number; // 28-day average weekly sets
  acr: number; // acute:chronic ratio
  lastTrained: string | null;
  daysSince: number | null;
  lastSession: { date: string; exercises: { exercise: string; sets: { weight: number | null; reps: number | null }[] }[] } | null;
}

export interface WorkoutAnalysis {
  muscles: Record<string, MuscleStat>;
  exercises: ExerciseHistory[];
  recommended: MuscleStat | null;
  notReady: MuscleGroup[];
  totalSessions: number;
}

function daysBetween(a: string, b: string) {
  return Math.round(
    (new Date(b + 'T12:00:00').getTime() - new Date(a + 'T12:00:00').getTime()) / 86400000,
  );
}

export function useWorkoutAnalysis() {
  const { user } = useAuth();
  const { data: tags = {} } = useExerciseTags();
  const today = todayISO();
  const start = addDaysISO(today, -56);

  return useQuery({
    queryKey: ['workout_analysis', user?.id, start, today, Object.keys(tags).length],
    enabled: !!user,
    staleTime: 60_000,
    queryFn: async (): Promise<WorkoutAnalysis> => {
      const { data, error } = await supabase
        .from('workouts')
        .select('id, log_date, name, workout_sets(exercise, reps, weight_kg, set_number)')
        .eq('user_id', user!.id)
        .gte('log_date', start)
        .lte('log_date', today)
        .order('log_date', { ascending: false });
      if (error) throw error;

      const workouts = (data ?? []) as any[];
      const cutoff7 = addDaysISO(today, -6);
      const cutoff28 = addDaysISO(today, -27);
      const cutoff4w = addDaysISO(today, -27);

      const muscles: Record<string, MuscleStat> = {};
      for (const m of COACH_MUSCLES) {
        muscles[m] = {
          muscle: m, setsLast7: 0, setsLast28: 0, weeklyChronic: 0, acr: 0,
          lastTrained: null, daysSince: null, lastSession: null,
        };
      }

      const exMap = new Map<string, ExerciseHistory>();

      for (const w of workouts) {
        const sets = (w.workout_sets ?? []) as SetRow[];
        const dayMuscles = new Set<MuscleGroup>();
        const byExercise = new Map<string, { weight: number | null; reps: number | null }[]>();

        for (const s of sets) {
          if (!s.exercise) continue;
          const g = (resolveMuscleGroup(s.exercise, tags) ?? 'general') as MuscleGroup;
          const stat = muscles[g];
          if (stat) {
            if (w.log_date >= cutoff7) stat.setsLast7 += 1;
            if (w.log_date >= cutoff28) stat.setsLast28 += 1;
            dayMuscles.add(g);
          }
          const key = s.exercise.trim();
          if (!byExercise.has(key)) byExercise.set(key, []);
          byExercise.get(key)!.push({ weight: s.weight_kg, reps: s.reps });

          let eh = exMap.get(key.toLowerCase());
          if (!eh) {
            eh = { exercise: key, muscle: g, bestWeight: 0, bestReps: 0, bestVolume: 0, sessions: [] };
            exMap.set(key.toLowerCase(), eh);
          }
          if (w.log_date >= cutoff4w) {
            const vol = (Number(s.weight_kg) || 0) * (Number(s.reps) || 0);
            if (vol > eh.bestVolume) {
              eh.bestVolume = vol;
              eh.bestWeight = Number(s.weight_kg) || 0;
              eh.bestReps = Number(s.reps) || 0;
            }
          }
        }

        // per-exercise session history (most recent first, max 4)
        for (const [name, setList] of byExercise) {
          const eh = exMap.get(name.toLowerCase())!;
          if (eh.sessions.length < 4 && !eh.sessions.some(s => s.date === w.log_date)) {
            eh.sessions.push({ date: w.log_date, sets: setList });
          }
        }

        for (const g of dayMuscles) {
          const stat = muscles[g];
          if (!stat.lastTrained) {
            stat.lastTrained = w.log_date;
            stat.daysSince = daysBetween(w.log_date, today);
            stat.lastSession = {
              date: w.log_date,
              exercises: Array.from(byExercise.entries())
                .filter(([name]) => (resolveMuscleGroup(name, tags) ?? 'general') === g)
                .map(([exercise, setList]) => ({ exercise, sets: setList })),
            };
          }
        }
      }

      for (const m of COACH_MUSCLES) {
        const s = muscles[m];
        s.weeklyChronic = Math.round((s.setsLast28 / 4) * 10) / 10;
        s.acr = s.weeklyChronic > 0 ? Math.round((s.setsLast7 / s.weeklyChronic) * 100) / 100 : 0;
      }

      const notReady = COACH_MUSCLES.filter(
        m => muscles[m].daysSince !== null && (muscles[m].daysSince as number) < 2,
      );

      const candidates = COACH_MUSCLES.filter(m => !notReady.includes(m));
      const scored = candidates
        .map(m => {
          const s = muscles[m];
          const days = s.daysSince === null ? 21 : s.daysSince;
          return { stat: s, score: days * 6 - s.setsLast7 * 1.5 };
        })
        .sort((a, b) => b.score - a.score);

      return {
        muscles,
        exercises: Array.from(exMap.values()),
        recommended: scored[0]?.stat ?? null,
        notReady,
        totalSessions: workouts.length,
      };
    },
  });
}

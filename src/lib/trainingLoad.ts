import { resolveMuscleGroup, MUSCLE_LABEL, type MuscleGroup } from './macros';

export interface WorkoutSetForLoad {
  exercise: string;
  weight_kg: number | null;
  reps: number | null;
}

export interface MuscleLoad {
  muscle: MuscleGroup;
  acuteLoad: number; // 7-day volume
  chronicLoad: number; // 28-day average per week
  ratio: number;
  status: 'recovered' | 'moderate' | 'high';
}

export interface DayVolume {
  date: string;
  sets: WorkoutSetForLoad[];
}

export function calculateTrainingLoad(
  last7Days: DayVolume[],
  last28Days: DayVolume[],
  tags: Record<string, MuscleGroup>,
): MuscleLoad[] {
  const acuteByMuscle = new Map<MuscleGroup, number>();
  const chronicByMuscle = new Map<MuscleGroup, number>();

  // Calculate acute load (7-day total volume)
  for (const day of last7Days) {
    const vol = volumeByMuscleGroup(day.sets, tags);
    for (const [muscle, v] of vol) {
      acuteByMuscle.set(muscle, (acuteByMuscle.get(muscle) || 0) + v);
    }
  }

  // Calculate chronic load (28-day average weekly volume)
  for (const day of last28Days) {
    const vol = volumeByMuscleGroup(day.sets, tags);
    for (const [muscle, v] of vol) {
      chronicByMuscle.set(muscle, (chronicByMuscle.get(muscle) || 0) + v);
    }
  }

  // Convert chronic to weekly average
  const chronicWeeklyAvg = new Map<MuscleGroup, number>();
  for (const [muscle, total] of chronicByMuscle) {
    chronicWeeklyAvg.set(muscle, total / 4);
  }

  // Build results for all muscles that have volume
  const allMuscles = new Set<MuscleGroup>();
  for (const m of acuteByMuscle.keys()) allMuscles.add(m);
  for (const m of chronicByMuscle.keys()) allMuscles.add(m);

  const results: MuscleLoad[] = [];
  for (const muscle of allMuscles) {
    const acute = acuteByMuscle.get(muscle) || 0;
    const chronic = chronicWeeklyAvg.get(muscle) || 0;
    const ratio = chronic > 0 ? acute / chronic : acute > 0 ? 2 : 1; // If no chronic but has acute, it's high

    let status: 'recovered' | 'moderate' | 'high';
    if (ratio > 1.5) {
      status = 'high';
    } else if (ratio > 1.3) {
      status = 'moderate';
    } else {
      status = 'recovered';
    }

    results.push({
      muscle,
      acuteLoad: Math.round(acute),
      chronicLoad: Math.round(chronic),
      ratio: Math.round(ratio * 100) / 100,
      status,
    });
  }

  // Sort by ratio descending (most loaded first)
  return results.sort((a, b) => b.ratio - a.ratio);
}

function volumeByMuscleGroup(
  sets: WorkoutSetForLoad[],
  tags: Record<string, MuscleGroup>,
): Map<MuscleGroup, number> {
  const vol = new Map<MuscleGroup, number>();
  for (const set of sets) {
    const muscle = resolveMuscleGroup(set.exercise, tags) || 'general';
    const v = (Number(set.weight_kg) || 0) * (Number(set.reps) || 0);
    vol.set(muscle, (vol.get(muscle) || 0) + v);
  }
  return vol;
}

export function getOverallLoadStatus(loads: MuscleLoad[]): {
  status: 'recovered' | 'moderate' | 'high';
  message: string;
  overloadedMuscles: MuscleGroup[];
} {
  const high = loads.filter(l => l.status === 'high');
  const moderate = loads.filter(l => l.status === 'moderate');

  if (high.length > 0) {
    const muscles = high.map(l => MUSCLE_LABEL[l.muscle]);
    return {
      status: 'high',
      message: `High load on ${muscles.join(', ')}. Consider resting these muscle groups.`,
      overloadedMuscles: high.map(l => l.muscle),
    };
  }

  if (moderate.length > 0) {
    const muscles = moderate.map(l => MUSCLE_LABEL[l.muscle]);
    return {
      status: 'moderate',
      message: `Moderate load on ${muscles.join(', ')}. Monitor intensity.`,
      overloadedMuscles: [],
    };
  }

  return {
    status: 'recovered',
    message: 'All muscle groups adequately recovered.',
    overloadedMuscles: [],
  };
}

export const LOAD_COLORS = {
  recovered: { bg: 'bg-green-500', text: 'text-green-500' },
  moderate: { bg: 'bg-amber-500', text: 'text-amber-500' },
  high: { bg: 'bg-red-500', text: 'text-red-500' },
} as const;

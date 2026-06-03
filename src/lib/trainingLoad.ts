import { resolveMuscleGroup, MUSCLE_LABEL, type MuscleGroup } from './macros';

export const EXERCISE_MUSCLE_MAP: Record<string, Record<string, number>> = {
  'Barbell Bench Press': { 'chest': 0.6, 'front_delt': 0.2, 'triceps': 0.2 },
  'Dumbbell Bench Press': { 'chest': 0.6, 'front_delt': 0.2, 'triceps': 0.2 },
  'Incline Bench Press': { 'chest': 0.5, 'front_delt': 0.3, 'triceps': 0.2 },
  'Decline Bench Press': { 'chest': 0.7, 'triceps': 0.3 },
  'Chest Fly': { 'chest': 0.8, 'front_delt': 0.2 },
  'Machine Chest Press': { 'chest': 0.7, 'front_delt': 0.2, 'triceps': 0.1 },
  'Push-ups': { 'chest': 0.5, 'front_delt': 0.25, 'triceps': 0.25 },
  'Barbell Deadlift': { 'back': 0.4, 'glutes': 0.3, 'hamstrings': 0.2, 'lower_back': 0.1 },
  'Romanian Deadlift': { 'hamstrings': 0.4, 'glutes': 0.3, 'back': 0.2, 'lower_back': 0.1 },
  'Pull-ups': { 'lats': 0.6, 'back': 0.2, 'biceps': 0.2 },
  'Lat Pulldown': { 'lats': 0.7, 'back': 0.15, 'biceps': 0.15 },
  'Barbell Row': { 'lats': 0.5, 'back': 0.3, 'biceps': 0.2 },
  'Dumbbell Row': { 'lats': 0.5, 'back': 0.3, 'biceps': 0.2 },
  'Chest Supported Row': { 'lats': 0.6, 'back': 0.4 },
  'Face Pull': { 'back': 0.4, 'rear_delt': 0.6 },
  'Inverted Row': { 'lats': 0.4, 'back': 0.4, 'biceps': 0.2 },
  'Barbell Overhead Press': { 'front_delt': 0.5, 'side_delt': 0.2, 'triceps': 0.3 },
  'Dumbbell Overhead Press': { 'front_delt': 0.5, 'side_delt': 0.2, 'triceps': 0.3 },
  'Lateral Raise': { 'side_delt': 0.9, 'front_delt': 0.1 },
  'Front Raise': { 'front_delt': 0.9, 'side_delt': 0.1 },
  'Reverse Fly': { 'rear_delt': 0.9, 'back': 0.1 },
  'Barbell Curl': { 'biceps': 0.9, 'front_delt': 0.1 },
  'Dumbbell Curl': { 'biceps': 0.9, 'front_delt': 0.1 },
  'EZ Bar Curl': { 'biceps': 0.9, 'forearms': 0.1 },
  'Cable Curl': { 'biceps': 0.9, 'forearms': 0.1 },
  'Tricep Dips': { 'triceps': 0.7, 'chest': 0.2, 'front_delt': 0.1 },
  'Tricep Pushdown': { 'triceps': 0.95, 'forearms': 0.05 },
  'Overhead Tricep Extension': { 'triceps': 0.9, 'front_delt': 0.1 },
  'Skull Crushers': { 'triceps': 0.95, 'forearms': 0.05 },
  'Barbell Back Squat': { 'quads': 0.4, 'glutes': 0.35, 'hamstrings': 0.15, 'calves': 0.1 },
  'Front Squat': { 'quads': 0.6, 'glutes': 0.2, 'hamstrings': 0.1, 'calves': 0.1 },
  'Leg Press': { 'quads': 0.5, 'glutes': 0.3, 'hamstrings': 0.2 },
  'Leg Extension': { 'quads': 0.95, 'calves': 0.05 },
  'Leg Curl': { 'hamstrings': 0.95, 'calves': 0.05 },
  'Standing Calf Raise': { 'calves': 1.0 },
  'Lunge': { 'quads': 0.4, 'glutes': 0.3, 'hamstrings': 0.2, 'calves': 0.1 },
  'Cable Crunch': { 'abs': 1.0 },
  'Hanging Leg Raise': { 'abs': 0.6, 'hip_flexors': 0.4 },
};

export interface WorkoutSetForLoad {
  exercise: string;
  weight_kg: number | null;
  reps: number | null;
  sets: number | null;
  rpe: number | null;
}

export interface MuscleLoad {
  muscle: MuscleGroup;
  acuteLoad: number; // 7-day volume
  chronicLoad: number; // 28-day average per week
  ratio: number;
  status: 'recovered' | 'moderate' | 'high' | 'undertrained';
  ratioPercent: number;
}

export interface DayVolume {
  date: string;
  sets: WorkoutSetForLoad[];
}

function getRPEIntensityFactor(rpe: number | null): number {
  if (!rpe) return 1.0;
  if (rpe >= 10) return 1.3;
  if (rpe >= 9) return 1.2;
  if (rpe >= 8) return 1.1;
  if (rpe >= 7) return 1.0;
  return 0.9;
}

function getExerciseMuscleMap(exercise: string): Record<string, number> {
  const normalized = Object.keys(EXERCISE_MUSCLE_MAP).find(
    key => key.toLowerCase() === exercise.toLowerCase()
  );
  if (normalized) {
    return EXERCISE_MUSCLE_MAP[normalized];
  }

  const lowerExercise = exercise.toLowerCase();
  for (const [key, mapping] of Object.entries(EXERCISE_MUSCLE_MAP)) {
    if (key.toLowerCase().includes(lowerExercise) || lowerExercise.includes(key.toLowerCase())) {
      return mapping;
    }
  }

  return { 'back': 0.5, 'chest': 0.3, 'legs': 0.2 };
}

export function calculateTrainingLoad(
  last7Days: DayVolume[],
  last28Days: DayVolume[],
  tags: Record<string, MuscleGroup>,
): MuscleLoad[] {
  const acuteByMuscle = new Map<MuscleGroup, number>();
  const chronicByMuscle = new Map<MuscleGroup, number>();

  // Calculate acute load (7-day total volume with RPE weighting)
  for (const day of last7Days) {
    const vol = volumeByMuscleGroupRPE(day.sets, tags);
    for (const [muscle, v] of vol) {
      acuteByMuscle.set(muscle, (acuteByMuscle.get(muscle) || 0) + v);
    }
  }

  // Calculate chronic load (28-day average weekly volume with RPE weighting)
  for (const day of last28Days) {
    const vol = volumeByMuscleGroupRPE(day.sets, tags);
    for (const [muscle, v] of vol) {
      chronicByMuscle.set(muscle, (chronicByMuscle.get(muscle) || 0) + v);
    }
  }

  // Convert chronic to weekly average (28 days = 4 weeks)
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
    const ratio = chronic > 0 ? acute / chronic : acute > 0 ? 2 : 1;

    let status: 'recovered' | 'moderate' | 'high' | 'undertrained';
    if (ratio > 1.5) {
      status = 'high';
    } else if (ratio > 1.3) {
      status = 'moderate';
    } else if (ratio < 0.8) {
      status = 'undertrained';
    } else {
      status = 'recovered';
    }

    results.push({
      muscle,
      acuteLoad: Math.round(acute),
      chronicLoad: Math.round(chronic),
      ratio: Math.round(ratio * 100) / 100,
      ratioPercent: Math.round(ratio * 100),
      status,
    });
  }

  // Sort by ratio descending (most loaded first)
  return results.sort((a, b) => b.ratio - a.ratio);
}

function volumeByMuscleGroupRPE(
  sets: WorkoutSetForLoad[],
  tags: Record<string, MuscleGroup>,
): Map<MuscleGroup, number> {
  const vol = new Map<MuscleGroup, number>();
  for (const set of sets) {
    const muscle = resolveMuscleGroup(set.exercise, tags) || 'general';
    const setsCount = Number(set.sets) || 1;
    const repsCount = Number(set.reps) || 0;
    const weight = Number(set.weight_kg) || 0;
    const rpeIntensity = getRPEIntensityFactor(set.rpe);
    const v = setsCount * repsCount * weight * rpeIntensity;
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
  undertrained: { bg: 'bg-blue-500', text: 'text-blue-500' },
} as const;

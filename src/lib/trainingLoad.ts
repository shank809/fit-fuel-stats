import { resolveMuscleGroup, MUSCLE_LABEL, type MuscleGroup } from './macros';

export const EXERCISE_MUSCLE_MAP: Record<string, Record<string, number>> = {
  // Chest Press Variations
  'Bench Press': { 'chest': 0.5, 'front_delt': 0.3, 'triceps': 0.2 },
  'Barbell Bench Press': { 'chest': 0.5, 'front_delt': 0.3, 'triceps': 0.2 },
  'Dumbbell Bench Press': { 'chest': 0.5, 'front_delt': 0.3, 'triceps': 0.2 },
  'Incline Bench Press': { 'chest': 0.4, 'front_delt': 0.4, 'triceps': 0.2 },
  'Decline Bench Press': { 'chest': 0.6, 'front_delt': 0.2, 'triceps': 0.2 },
  'Dumbbell Incline Press': { 'chest': 0.4, 'front_delt': 0.4, 'triceps': 0.2 },
  'Machine Chest Press': { 'chest': 0.5, 'front_delt': 0.3, 'triceps': 0.2 },

  // Shoulder Press Variations
  'Overhead Press': { 'front_delt': 0.5, 'triceps': 0.3, 'upper_chest': 0.2 },
  'Barbell Overhead Press': { 'front_delt': 0.5, 'triceps': 0.3, 'upper_chest': 0.2 },
  'Dumbbell Overhead Press': { 'front_delt': 0.5, 'triceps': 0.3, 'upper_chest': 0.2 },
  'Machine Shoulder Press': { 'front_delt': 0.5, 'triceps': 0.3, 'upper_chest': 0.2 },
  'Pike Push-ups': { 'front_delt': 0.5, 'triceps': 0.3, 'upper_chest': 0.2 },

  // Back & Pull Variations
  'Pull Up': { 'back': 0.6, 'biceps': 0.3, 'rear_delt': 0.1 },
  'Pull-ups': { 'back': 0.6, 'biceps': 0.3, 'rear_delt': 0.1 },
  'Lat Pulldown': { 'back': 0.6, 'biceps': 0.3, 'rear_delt': 0.1 },
  'Bent Over Row': { 'back': 0.6, 'biceps': 0.25, 'rear_delt': 0.15 },
  'Barbell Row': { 'back': 0.6, 'biceps': 0.25, 'rear_delt': 0.15 },
  'Dumbbell Row': { 'back': 0.6, 'biceps': 0.25, 'rear_delt': 0.15 },
  'Seated Row': { 'back': 0.6, 'biceps': 0.25, 'rear_delt': 0.15 },
  'Machine Row': { 'back': 0.6, 'biceps': 0.25, 'rear_delt': 0.15 },
  'Chest Supported Row': { 'back': 0.6, 'biceps': 0.25, 'rear_delt': 0.15 },
  'T-Bar Row': { 'back': 0.6, 'biceps': 0.25, 'rear_delt': 0.15 },
  'Face Pull': { 'rear_delt': 0.7, 'back': 0.3 },
  'Reverse Fly': { 'rear_delt': 0.8, 'back': 0.2 },

  // Deadlift Variations
  'Deadlift': { 'back': 0.4, 'legs': 0.4, 'core': 0.2 },
  'Barbell Deadlift': { 'back': 0.4, 'legs': 0.4, 'core': 0.2 },
  'Romanian Deadlift': { 'hamstrings': 0.6, 'glutes': 0.3, 'back': 0.1 },
  'Sumo Deadlift': { 'glutes': 0.4, 'quads': 0.3, 'back': 0.2, 'core': 0.1 },
  'Trap Bar Deadlift': { 'back': 0.4, 'legs': 0.4, 'core': 0.2 },

  // Squat Variations
  'Squat': { 'quads': 0.5, 'glutes': 0.3, 'core': 0.2 },
  'Barbell Back Squat': { 'quads': 0.5, 'glutes': 0.3, 'core': 0.2 },
  'Front Squat': { 'quads': 0.6, 'glutes': 0.25, 'core': 0.15 },
  'Goblet Squat': { 'quads': 0.5, 'glutes': 0.3, 'core': 0.2 },
  'Leg Press': { 'quads': 0.6, 'glutes': 0.3, 'hamstrings': 0.1 },
  'Machine Squat': { 'quads': 0.5, 'glutes': 0.3, 'core': 0.2 },

  // Dips
  'Dips': { 'chest': 0.5, 'triceps': 0.4, 'front_delt': 0.1 },
  'Tricep Dips': { 'chest': 0.5, 'triceps': 0.4, 'front_delt': 0.1 },
  'Chest Dips': { 'chest': 0.5, 'triceps': 0.4, 'front_delt': 0.1 },

  // Push-ups
  'Push-ups': { 'chest': 0.5, 'triceps': 0.3, 'front_delt': 0.2 },
  'Push Up': { 'chest': 0.5, 'triceps': 0.3, 'front_delt': 0.2 },
  'Incline Push-ups': { 'chest': 0.4, 'front_delt': 0.4, 'triceps': 0.2 },

  // Arm Curls
  'Bicep Curl': { 'biceps': 0.8, 'forearms': 0.2 },
  'Barbell Curl': { 'biceps': 0.8, 'forearms': 0.2 },
  'Dumbbell Curl': { 'biceps': 0.8, 'forearms': 0.2 },
  'EZ Bar Curl': { 'biceps': 0.8, 'forearms': 0.2 },
  'Cable Curl': { 'biceps': 0.8, 'forearms': 0.2 },
  'Machine Curl': { 'biceps': 0.8, 'forearms': 0.2 },
  'Hammer Curl': { 'biceps': 0.8, 'forearms': 0.2 },

  // Tricep Exercises
  'Tricep Pushdown': { 'triceps': 0.9, 'forearms': 0.1 },
  'Cable Tricep Pushdown': { 'triceps': 0.9, 'forearms': 0.1 },
  'Rope Pushdown': { 'triceps': 0.9, 'forearms': 0.1 },
  'Overhead Tricep Extension': { 'triceps': 0.85, 'upper_chest': 0.15 },
  'Dumbbell Overhead Extension': { 'triceps': 0.85, 'upper_chest': 0.15 },
  'Skull Crushers': { 'triceps': 0.9, 'forearms': 0.1 },
  'EZ Bar Skull Crushers': { 'triceps': 0.9, 'forearms': 0.1 },

  // Shoulder Raises
  'Lateral Raise': { 'side_delt': 0.9, 'traps': 0.1 },
  'Dumbbell Lateral Raise': { 'side_delt': 0.9, 'traps': 0.1 },
  'Cable Lateral Raise': { 'side_delt': 0.9, 'traps': 0.1 },
  'Front Raise': { 'front_delt': 0.85, 'upper_chest': 0.15 },
  'Dumbbell Front Raise': { 'front_delt': 0.85, 'upper_chest': 0.15 },

  // Core & Planks
  'Plank': { 'core': 1.0 },
  'Planks': { 'core': 1.0 },
  'Side Plank': { 'core': 1.0 },
  'Cable Crunch': { 'core': 1.0 },
  'Machine Crunch': { 'core': 0.9, 'hip_flexors': 0.1 },
  'Hanging Leg Raise': { 'core': 0.6, 'hip_flexors': 0.4 },
  'Ab Wheel': { 'core': 1.0 },
  'Decline Situps': { 'core': 0.8, 'hip_flexors': 0.2 },

  // Leg Isolation
  'Leg Extension': { 'quads': 0.95, 'hip_flexors': 0.05 },
  'Leg Curl': { 'hamstrings': 0.95, 'glutes': 0.05 },
  'Standing Calf Raise': { 'calves': 1.0 },
  'Seated Calf Raise': { 'calves': 1.0 },
  'Leg Press Calf': { 'calves': 1.0 },

  // Compound Lower Body
  'Lunge': { 'quads': 0.5, 'glutes': 0.3, 'hamstrings': 0.15, 'calves': 0.05 },
  'Bulgarian Split Squat': { 'quads': 0.5, 'glutes': 0.3, 'hamstrings': 0.15, 'calves': 0.05 },
  'Step Up': { 'quads': 0.5, 'glutes': 0.3, 'hamstrings': 0.15, 'calves': 0.05 },
  'Walking Lunge': { 'quads': 0.5, 'glutes': 0.3, 'hamstrings': 0.15, 'calves': 0.05 },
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
  daysSinceLastTrained?: number | null;
  insufficientData?: boolean;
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

  // Unrecognized exercises: check if a muscle group tag was provided
  // If not, default to balanced distribution
  return { 'back': 0.5, 'chest': 0.3, 'legs': 0.2 };
}

export function calculateTrainingLoad(
  last7Days: DayVolume[],
  last28Days: DayVolume[],
  tags: Record<string, MuscleGroup>,
  today?: string,
): MuscleLoad[] {
  const acuteByMuscle = new Map<MuscleGroup, number>();
  const chronicByMuscle = new Map<MuscleGroup, number>();
  const lastTrainedByMuscle = new Map<MuscleGroup, string>();

  // Calculate acute load (7-day total volume with RPE weighting)
  for (const day of last7Days) {
    const vol = volumeByMuscleGroupRPE(day.sets, tags);
    for (const [muscle, v] of vol) {
      acuteByMuscle.set(muscle, (acuteByMuscle.get(muscle) || 0) + v);
    }
  }

  // Calculate chronic load (28-day average weekly volume with RPE weighting)
  // Also track most recent training date per muscle
  for (const day of last28Days) {
    const vol = volumeByMuscleGroupRPE(day.sets, tags);
    for (const [muscle, v] of vol) {
      chronicByMuscle.set(muscle, (chronicByMuscle.get(muscle) || 0) + v);
      const prev = lastTrainedByMuscle.get(muscle);
      if (!prev || day.date > prev) {
        lastTrainedByMuscle.set(muscle, day.date);
      }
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

  const todayStr = today || new Date().toISOString().slice(0, 10);
  const todayMs = Date.parse(todayStr + 'T00:00:00Z');

  const results: MuscleLoad[] = [];
  for (const muscle of allMuscles) {
    const acute = acuteByMuscle.get(muscle) || 0;
    const chronic = chronicWeeklyAvg.get(muscle) || 0;
    const ratio = chronic > 0 ? acute / chronic : acute > 0 ? 2 : 1;

    const lastDate = lastTrainedByMuscle.get(muscle);
    let daysSinceLastTrained: number | null = null;
    if (lastDate) {
      const diffMs = todayMs - Date.parse(lastDate + 'T00:00:00Z');
      daysSinceLastTrained = Math.max(0, Math.floor(diffMs / 86400000));
    }

    const insufficientData = chronic === 0 && acute === 0;

    let status: 'recovered' | 'moderate' | 'high' | 'undertrained';
    if (ratio > 1.5) {
      status = 'high';
    } else if (ratio > 1.3) {
      status = 'moderate';
    } else if (ratio < 0.8 || (daysSinceLastTrained !== null && daysSinceLastTrained >= 5)) {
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
      daysSinceLastTrained,
      insufficientData,
    });
  }

  // Sort by ratio descending (most loaded first)
  return results.sort((a, b) => b.ratio - a.ratio);
}

// Map detailed sub-muscle keys used in EXERCISE_MUSCLE_MAP to canonical MuscleGroup buckets
const SUBMUSCLE_TO_GROUP: Record<string, MuscleGroup> = {
  chest: 'chest', upper_chest: 'chest',
  back: 'back', traps: 'back',
  front_delt: 'shoulders', side_delt: 'shoulders', rear_delt: 'shoulders', shoulders: 'shoulders',
  biceps: 'biceps', forearms: 'biceps',
  triceps: 'triceps',
  quads: 'legs', hamstrings: 'legs', glutes: 'legs', calves: 'legs', legs: 'legs',
  core: 'core', hip_flexors: 'core',
  full_body: 'full_body', general: 'general',
};

function findExerciseMap(name: string): Record<string, number> | null {
  if (!name) return null;
  const lower = name.toLowerCase();
  const exact = Object.keys(EXERCISE_MUSCLE_MAP).find(k => k.toLowerCase() === lower);
  if (exact) return EXERCISE_MUSCLE_MAP[exact];
  for (const [key, mapping] of Object.entries(EXERCISE_MUSCLE_MAP)) {
    const kl = key.toLowerCase();
    if (kl.includes(lower) || lower.includes(kl)) return mapping;
  }
  return null;
}

function volumeByMuscleGroupRPE(
  sets: WorkoutSetForLoad[],
  tags: Record<string, MuscleGroup>,
): Map<MuscleGroup, number> {
  const vol = new Map<MuscleGroup, number>();
  for (const set of sets) {
    const setsCount = Number(set.sets) || 1;
    const repsCount = Number(set.reps) || 0;
    const weight = Number(set.weight_kg) || 0;
    const rpeIntensity = getRPEIntensityFactor(set.rpe);
    const baseVolume = setsCount * repsCount * weight * rpeIntensity;
    if (baseVolume === 0) continue;

    // Use detailed exercise → muscle contribution map so secondary muscles
    // (e.g. triceps & front delts on a bench press) also accumulate volume.
    const exerciseMap = findExerciseMap(set.exercise);
    if (exerciseMap) {
      for (const [subMuscle, share] of Object.entries(exerciseMap)) {
        const group = SUBMUSCLE_TO_GROUP[subMuscle] || 'general';
        vol.set(group, (vol.get(group) || 0) + baseVolume * share);
      }
    } else {
      const muscle = resolveMuscleGroup(set.exercise, tags) || 'general';
      vol.set(muscle, (vol.get(muscle) || 0) + baseVolume);
    }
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

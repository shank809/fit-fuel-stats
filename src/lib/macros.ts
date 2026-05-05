// Macro & calorie calculation utilities
// BMR via Mifflin-St Jeor. TDEE is dynamic from logged steps + workouts.
// Activity multiplier is kept ONLY as a fallback for days with no logged data.

export type Sex = 'male' | 'female' | 'other';
export type ActivityLevel = 'sedentary' | 'light' | 'moderate' | 'active' | 'very_active';
export type Goal = 'cut' | 'maintain' | 'bulk';
export type MuscleGroup =
  | 'legs' | 'back' | 'chest' | 'shoulders'
  | 'biceps' | 'triceps' | 'core' | 'full_body' | 'general';

export const ACTIVITY_MULTIPLIER: Record<ActivityLevel, number> = {
  sedentary: 1.2,
  light: 1.375,
  moderate: 1.55,
  active: 1.725,
  very_active: 1.9,
};

export const ACTIVITY_LABEL: Record<ActivityLevel, string> = {
  sedentary: 'Sedentary (little/no exercise)',
  light: 'Light (1–3 days/wk)',
  moderate: 'Moderate (3–5 days/wk)',
  active: 'Active (6–7 days/wk)',
  very_active: 'Very active (2x/day)',
};

// MET values from 2024 Compendium of Physical Activities
export const MUSCLE_MET: Record<MuscleGroup, number> = {
  legs: 5.0,
  back: 4.5,
  chest: 3.8,
  shoulders: 3.5,
  biceps: 3.0,
  triceps: 3.0,
  core: 3.0,
  full_body: 6.0,
  general: 3.5, // default for unmatched
};

export const MUSCLE_LABEL: Record<MuscleGroup, string> = {
  legs: 'Legs',
  back: 'Back',
  chest: 'Chest',
  shoulders: 'Shoulders',
  biceps: 'Biceps',
  triceps: 'Triceps',
  core: 'Core',
  full_body: 'Full body / Cardio',
  general: 'General resistance',
};

export interface ProfileLike {
  sex?: Sex | null;
  age?: number | null;
  height_cm?: number | null;
  weight_kg?: number | null;
  activity_level?: string | null;
  goal?: string | null;
}

// ---------- BMR / fallback TDEE ----------

export function bmr({ sex, age, height_cm, weight_kg }: ProfileLike): number {
  if (!age || !height_cm || !weight_kg) return 0;
  const base = 10 * weight_kg + 6.25 * height_cm - 5 * age;
  if (sex === 'female') return Math.round(base - 161);
  return Math.round(base + 5);
}

export function fallbackTDEE(p: ProfileLike): number {
  const lvl = (p.activity_level as ActivityLevel) || 'moderate';
  return Math.round(bmr(p) * (ACTIVITY_MULTIPLIER[lvl] ?? 1.55));
}

// ---------- Steps ----------

export function stepsCalories(steps: number, weight_kg: number): number {
  if (!steps || !weight_kg) return 0;
  return Math.round(steps * 0.04 * (weight_kg / 70));
}

// ---------- Workout muscle-group resolver ----------

const KEYWORD_RULES: Array<{ re: RegExp; group: MuscleGroup }> = [
  { re: /(squat|leg press|lunge|romanian|rdl|leg curl|leg extension|calf|hip thrust|glute)/i, group: 'legs' },
  { re: /(deadlift|pull[\s-]?up|chin[\s-]?up|row|lat\s|pulldown|pull[\s-]?down|back ext)/i, group: 'back' },
  { re: /(bench|chest|fly|flye|push[\s-]?up|dip)/i, group: 'chest' },
  { re: /(shoulder|overhead press|ohp|arnold|lateral raise|front raise|rear delt)/i, group: 'shoulders' },
  { re: /(curl)/i, group: 'biceps' },
  { re: /(tricep|pushdown|push[\s-]?down|skull|tricep extension)/i, group: 'triceps' },
  { re: /(plank|crunch|sit[\s-]?up|\bab(s|\b)|russian twist|leg raise)/i, group: 'core' },
  { re: /(burpee|thruster|clean|snatch|run|cycle|row erg|cardio)/i, group: 'full_body' },
];

export function resolveMuscleGroup(
  exerciseName: string,
  customTags: Record<string, MuscleGroup> = {}
): MuscleGroup | null {
  if (!exerciseName) return null;
  const key = exerciseName.trim().toLowerCase();
  if (customTags[key]) return customTags[key];
  for (const r of KEYWORD_RULES) if (r.re.test(exerciseName)) return r.group;
  return null; // unmatched — caller may prompt user
}

// ---------- Workout calories ----------

export interface WorkoutSetLike {
  exercise: string;
  reps?: number | null;
  weight_kg?: number | null;
}

export interface WorkoutCalcResult {
  workoutCalories: number;
  epoc: number;
  total: number;
  totalVolume: number;
  exerciseCount: number;
  unmatched: string[]; // distinct names with no group
}

export function workoutCalories(
  sets: WorkoutSetLike[],
  weight_kg: number,
  customTags: Record<string, MuscleGroup> = {}
): WorkoutCalcResult {
  if (!sets?.length || !weight_kg) {
    return { workoutCalories: 0, epoc: 0, total: 0, totalVolume: 0, exerciseCount: 0, unmatched: [] };
  }

  // Group sets by exercise
  const byEx = new Map<string, WorkoutSetLike[]>();
  for (const s of sets) {
    const k = (s.exercise || '').trim();
    if (!k) continue;
    if (!byEx.has(k)) byEx.set(k, []);
    byEx.get(k)!.push(s);
  }

  let cals = 0;
  let totalVolume = 0;
  const unmatched: string[] = [];

  byEx.forEach((exSets, name) => {
    const numSets = exSets.length;
    const durationMin = numSets * 3;
    const group = resolveMuscleGroup(name, customTags);
    if (group === null) unmatched.push(name);
    const met = MUSCLE_MET[group ?? 'general'];
    cals += met * weight_kg * (durationMin / 60);
    for (const s of exSets) {
      const w = Number(s.weight_kg) || 0;
      const r = Number(s.reps) || 0;
      totalVolume += w * r;
    }
  });

  const workoutCals = Math.round(cals);
  let epocPct = 0.05;
  if (totalVolume >= 3000) epocPct = 0.09;
  else if (totalVolume >= 1500) epocPct = 0.07;
  const epoc = Math.round(workoutCals * epocPct);

  return {
    workoutCalories: workoutCals,
    epoc,
    total: workoutCals + epoc,
    totalVolume: Math.round(totalVolume),
    exerciseCount: byEx.size,
    unmatched,
  };
}

// ---------- Targets ----------

export interface MacroTargets {
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
}

export interface DynamicBreakdown {
  bmr: number;
  stepsKcal: number;
  steps: number;
  workoutKcal: number;
  epocKcal: number;
  workoutTotal: number;
  exerciseCount: number;
  totalVolume: number;
  tdee: number;
  goalAdjustment: number;
  goal: Goal;
  isFallback: boolean;
  targets: MacroTargets;
  unmatched: string[];
}

export function goalAdjustment(goal: Goal | string | null | undefined): number {
  if (goal === 'cut') return -400;
  if (goal === 'bulk') return 250;
  return 0;
}

function macroSplit(calories: number, weight_kg: number, goal: Goal): MacroTargets {
  // Protein: ISSN position stand (2.0 bulk, 1.8 maintain, 2.4 cut g/kg)
  const proteinPerKg = goal === 'bulk' ? 2.0 : goal === 'cut' ? 2.4 : 1.8;
  const protein = Math.round(weight_kg * proteinPerKg);
  // Fat: 25% of total calories (ACSM recommended 20–35% range)
  const fat = Math.round((calories * 0.25) / 9);
  // Carbs: remainder
  const carbs = Math.max(0, Math.round((calories - protein * 4 - fat * 9) / 4));
  return { calories, protein, carbs, fat };
}

/**
 * Fully dynamic calorie target.
 * - If steps > 0 OR workouts logged → BMR + stepsKcal + workoutKcal + EPOC + goal
 * - Otherwise → BMR × activity multiplier + goal (fallback)
 */
export function computeDynamicTargets(
  profile: ProfileLike,
  steps: number,
  sets: WorkoutSetLike[],
  customTags: Record<string, MuscleGroup> = {}
): DynamicBreakdown {
  const weight = profile.weight_kg || 70;
  const goal = ((profile.goal as Goal) || 'maintain') as Goal;
  const adj = goalAdjustment(goal);
  const baseBmr = bmr(profile);

  const sKcal = stepsCalories(steps || 0, weight);
  const w = workoutCalories(sets || [], weight, customTags);

  const hasLoggedActivity = (steps || 0) > 0 || (sets?.length || 0) > 0;

  let tdee: number;
  let isFallback = false;
  if (hasLoggedActivity) {
    tdee = baseBmr + sKcal + w.total;
  } else {
    tdee = fallbackTDEE(profile);
    isFallback = true;
  }

  const targetCals = Math.max(1100, tdee + adj);
  const targets = macroSplit(targetCals, weight, goal);

  return {
    bmr: baseBmr,
    stepsKcal: sKcal,
    steps: steps || 0,
    workoutKcal: w.workoutCalories,
    epocKcal: w.epoc,
    workoutTotal: w.total,
    exerciseCount: w.exerciseCount,
    totalVolume: w.totalVolume,
    tdee,
    goalAdjustment: adj,
    goal,
    isFallback,
    targets,
    unmatched: w.unmatched,
  };
}

// Legacy: kept so existing settings preview still works (training vs rest).
// Training-day = fallback TDEE + goal; Rest = BMR + goal.
export function computeTargets(p: ProfileLike): { training: MacroTargets; rest: MacroTargets } {
  const goal = ((p.goal as Goal) || 'maintain') as Goal;
  const weight = p.weight_kg || 70;
  const adj = goalAdjustment(goal);
  const trainCals = Math.max(1200, fallbackTDEE(p) + adj);
  const restCals = Math.max(1100, bmr(p) + adj);
  return {
    training: macroSplit(trainCals, weight, goal),
    rest: macroSplit(restCals, weight, goal),
  };
}

export function statusColor(consumed: number, target: number, type: 'cals' | 'macro' = 'macro') {
  if (!target) return 'muted';
  const pct = consumed / target;
  if (type === 'cals') {
    if (pct < 0.8) return 'warning';
    if (pct <= 1.05) return 'success';
    return 'danger';
  }
  if (pct < 0.7) return 'warning';
  if (pct <= 1.1) return 'success';
  return 'danger';
}

export function todayISO() {
  const d = new Date();
  const tz = d.getTimezoneOffset() * 60000;
  return new Date(d.getTime() - tz).toISOString().slice(0, 10);
}

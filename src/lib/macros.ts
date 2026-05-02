// Macro & calorie calculation utilities (Mifflin-St Jeor)

export type Sex = 'male' | 'female' | 'other';
export type ActivityLevel = 'sedentary' | 'light' | 'moderate' | 'active' | 'very_active';
export type Goal = 'cut' | 'maintain' | 'bulk';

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

export interface ProfileLike {
  sex?: Sex | null;
  age?: number | null;
  height_cm?: number | null;
  weight_kg?: number | null;
  activity_level?: string | null;
  goal?: string | null;
}

export function bmr({ sex, age, height_cm, weight_kg }: ProfileLike): number {
  if (!age || !height_cm || !weight_kg) return 0;
  // Mifflin-St Jeor
  const base = 10 * weight_kg + 6.25 * height_cm - 5 * age;
  if (sex === 'female') return Math.round(base - 161);
  return Math.round(base + 5); // male / other default to male formula
}

export function tdee(p: ProfileLike): number {
  const lvl = (p.activity_level as ActivityLevel) || 'moderate';
  return Math.round(bmr(p) * (ACTIVITY_MULTIPLIER[lvl] ?? 1.55));
}

export interface MacroTargets {
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
}

/**
 * Compute training-day and rest-day targets.
 * - Training day: TDEE adjusted for goal
 * - Rest day: ~ -10% calories (less carbs), keep protein high for recovery
 */
export function computeTargets(p: ProfileLike): { training: MacroTargets; rest: MacroTargets } {
  const t = tdee(p);
  const goal = (p.goal as Goal) || 'maintain';
  const goalAdj = goal === 'cut' ? -400 : goal === 'bulk' ? 300 : 0;
  const trainingCals = Math.max(1200, t + goalAdj);
  const restCals = Math.max(1100, Math.round(trainingCals * 0.9));

  const weight = p.weight_kg || 70;
  const protein = Math.round(weight * 1.8); // g
  const proteinCals = protein * 4;

  const fatTrainPct = 0.27;
  const fatRestPct = 0.32;
  const fatTrain = Math.round((trainingCals * fatTrainPct) / 9);
  const fatRest = Math.round((restCals * fatRestPct) / 9);

  const carbsTrain = Math.max(0, Math.round((trainingCals - proteinCals - fatTrain * 9) / 4));
  const carbsRest = Math.max(0, Math.round((restCals - proteinCals - fatRest * 9) / 4));

  return {
    training: { calories: trainingCals, protein, carbs: carbsTrain, fat: fatTrain },
    rest: { calories: restCals, protein, carbs: carbsRest, fat: fatRest },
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

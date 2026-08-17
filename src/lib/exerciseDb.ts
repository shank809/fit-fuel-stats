// Exercise library helpers: dataset ↔ FitTrack mapping + equipment filtering.
import type { MuscleGroup } from './macros';
import type { Equipment } from './equipment';

export interface ExerciseRow {
  id: string;
  name: string;
  keywords: string[] | null;
  primary_muscles: string[] | null;
  secondary_muscles: string[] | null;
  body_part: string | null;
  equipment: string | null;
  mechanic: string | null;
  force: string | null;
  difficulty: string | null;
  instructions: string | null;
  is_custom: boolean | null;
}

/** Dataset body_part → display label. */
export const BODY_PART_LABEL: Record<string, string> = {
  chest: 'Chest',
  back: 'Back',
  'upper arms': 'Arms',
  'lower arms': 'Forearms',
  'upper legs': 'Legs',
  'lower legs': 'Calves',
  shoulders: 'Shoulders',
  waist: 'Core',
  cardio: 'Cardio',
  neck: 'Neck',
};

export function bodyPartLabel(bodyPart?: string | null): string {
  if (!bodyPart) return 'Other';
  return BODY_PART_LABEL[bodyPart.toLowerCase()] ?? bodyPart;
}

/** Pretty label for a specific muscle name coming from the dataset. */
export function muscleLabel(m: string): string {
  return m.replace(/\b\w/g, c => c.toUpperCase());
}

/** Equipment value → display badge. */
export function equipmentLabel(eq?: string | null): string {
  if (!eq) return 'Other';
  const map: Record<string, string> = {
    'body weight': 'Bodyweight',
    'ez bar': 'EZ Bar',
    dumbbell: 'Dumbbell',
    barbell: 'Barbell',
    cable: 'Cable',
    machine: 'Machine',
    kettlebell: 'Kettlebell',
    'resistance band': 'Band',
  };
  return map[eq.toLowerCase()] ?? muscleLabel(eq);
}

/** Specific muscle → FitTrack MuscleGroup used for tagging / MET estimates. */
export function muscleToGroup(muscle?: string | null): MuscleGroup | null {
  const m = (muscle ?? '').toLowerCase();
  if (!m) return null;
  if (/pec|chest/.test(m)) return 'chest';
  if (/lat|back|trap|rhomboid|spine|erector/.test(m)) return 'back';
  if (/delt|shoulder/.test(m)) return 'shoulders';
  if (/tricep/.test(m)) return 'triceps';
  if (/bicep|brachi|forearm/.test(m)) return 'biceps';
  if (/abdominal|abs|oblique|core/.test(m)) return 'core';
  if (/quad|hamstring|glute|calf|calves|adductor|abductor|leg/.test(m)) return 'legs';
  if (/cardio|full/.test(m)) return 'full_body';
  return null;
}

/** Row → FitTrack MuscleGroup (primary muscle first, body part fallback). */
export function rowMuscleGroup(row: Pick<ExerciseRow, 'primary_muscles' | 'body_part'>): MuscleGroup {
  const p = row.primary_muscles?.[0];
  return muscleToGroup(p) ?? muscleToGroup(row.body_part) ?? 'general';
}

/** Legacy signature kept for older callers (body part + target muscle). */
export function toMuscleGroup(bodyPart?: string | null, target?: string | null): MuscleGroup {
  return muscleToGroup(target) ?? muscleToGroup(bodyPart) ?? 'general';
}

/** Tailwind classes for the FitTrack muscle tag, using the app's semantic tokens. */
export const MUSCLE_TAG_CLASS: Record<MuscleGroup, string> = {
  legs: 'bg-primary/15 text-primary',
  back: 'bg-accent/15 text-accent',
  chest: 'bg-danger/15 text-danger',
  shoulders: 'bg-success/15 text-success',
  biceps: 'bg-accent/15 text-accent',
  triceps: 'bg-warning/15 text-warning',
  core: 'bg-secondary text-muted-foreground',
  full_body: 'bg-accent/15 text-accent',
  general: 'bg-secondary text-muted-foreground',
};

/** Colour classes for a specific muscle name in the dropdown. */
export function muscleTagClass(muscle: string): string {
  const g = muscleToGroup(muscle);
  const m = muscle.toLowerCase();
  if (/glute/.test(m)) return 'bg-danger/10 text-danger';
  if (/hamstring/.test(m)) return 'bg-warning/15 text-warning';
  if (/calf|calves/.test(m)) return 'bg-secondary text-foreground/70';
  return MUSCLE_TAG_CLASS[g ?? 'general'];
}

/** Specific primary muscles offered in the custom-exercise picker. */
export const PRIMARY_MUSCLE_CHOICES = [
  'chest', 'lats', 'middle back', 'lower back', 'traps',
  'shoulders', 'biceps', 'triceps', 'forearms',
  'quadriceps', 'hamstrings', 'glutes', 'calves',
  'abdominals', 'adductors', 'abductors', 'neck',
] as const;

/** Equipment values offered in the custom-exercise picker. */
export const EQUIPMENT_CHOICES = [
  'body weight',
  'dumbbell',
  'ez bar',
  'barbell',
  'cable',
  'machine',
  'kettlebell',
  'resistance band',
  'other',
] as const;

/** Search-term aliases → dataset muscle names. */
export const MUSCLE_ALIASES: Record<string, string> = {
  quads: 'quadriceps',
  quad: 'quadriceps',
  hams: 'hamstrings',
  ham: 'hamstrings',
  abs: 'abdominals',
  ab: 'abdominals',
  core: 'abdominals',
  delts: 'shoulders',
  delt: 'shoulders',
  pecs: 'chest',
  pec: 'chest',
  bis: 'biceps',
  tris: 'triceps',
  glute: 'glutes',
  calf: 'calves',
  lat: 'lats',
};

const BODYWEIGHT_SET = ['body weight', 'other', 'exercise ball', 'foam roll', 'medicine ball'];
const BARBELL_SET = ['barbell', 'ez bar'];
const MACHINE_SET = ['machine', 'cable'];

/**
 * Dataset equipment values the user can actually train with.
 * Returns null when the user hasn't configured equipment yet (→ show everything).
 */
export function allowedEquipment(eq: Equipment | null | undefined): string[] | null {
  if (!eq) return null;
  const hasAny = eq.dumbbells.length > 0 || eq.has_ez_bar || eq.has_bench || eq.has_pullup_bar;
  if (!hasAny) return null;
  const allow = new Set<string>(BODYWEIGHT_SET);
  if (eq.dumbbells.length > 0) allow.add('dumbbell');
  if (eq.has_ez_bar) BARBELL_SET.forEach(v => allow.add(v));
  const other = (eq.other ?? '').toLowerCase();
  if (/cable|machine|smith|lat pull/.test(other)) MACHINE_SET.forEach(v => allow.add(v));
  if (/kettlebell/.test(other)) allow.add('kettlebell');
  if (/band/.test(other)) allow.add('resistance band');
  if (/barbell|bar\b/.test(other)) BARBELL_SET.forEach(v => allow.add(v));
  return Array.from(allow);
}

// Exercise library helpers: dataset ↔ FitTrack mapping + equipment filtering.
import type { MuscleGroup } from './macros';
import type { Equipment } from './equipment';

export interface ExerciseRow {
  id: string;
  name: string;
  body_part: string | null;
  equipment: string | null;
  target_muscle: string | null;
  secondary_muscles: string[] | null;
  instructions_en: string | null;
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

/** Dataset body_part (+ target muscle) → FitTrack MuscleGroup used for tagging/MET. */
export function toMuscleGroup(bodyPart?: string | null, target?: string | null): MuscleGroup {
  const bp = (bodyPart ?? '').toLowerCase();
  const t = (target ?? '').toLowerCase();
  if (bp === 'chest') return 'chest';
  if (bp === 'back') return 'back';
  if (bp === 'shoulders') return 'shoulders';
  if (bp === 'waist') return 'core';
  if (bp === 'cardio') return 'full_body';
  if (bp === 'upper legs' || bp === 'lower legs') return 'legs';
  if (bp === 'upper arms' || bp === 'lower arms') {
    if (t.includes('tricep')) return 'triceps';
    if (t.includes('bicep') || t.includes('forearm')) return 'biceps';
    return 'biceps';
  }
  return 'general';
}

/** Tailwind classes for the muscle tag, reusing the app's semantic tokens. */
export const MUSCLE_TAG_CLASS: Record<MuscleGroup, string> = {
  legs: 'bg-primary/15 text-primary',
  back: 'bg-accent/15 text-accent',
  chest: 'bg-danger/15 text-danger',
  shoulders: 'bg-warning/15 text-warning',
  biceps: 'bg-success/15 text-success',
  triceps: 'bg-success/15 text-success',
  core: 'bg-primary/15 text-primary',
  full_body: 'bg-accent/15 text-accent',
  general: 'bg-secondary text-muted-foreground',
};

/** Equipment values offered in the custom-exercise picker. */
export const EQUIPMENT_CHOICES = [
  'body weight',
  'dumbbell',
  'barbell',
  'cable',
  'machine',
  'kettlebell',
  'resistance band',
  'other',
] as const;

const BODYWEIGHT_SET = ['body weight', 'assisted', 'weighted', 'other'];
const BARBELL_SET = ['barbell', 'ez barbell', 'olympic barbell', 'trap bar'];
const MACHINE_SET = ['machine', 'leverage machine', 'smith machine', 'sled machine', 'cable'];
const BAND_SET = ['band', 'resistance band'];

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
  if (/band/.test(other)) BAND_SET.forEach(v => allow.add(v));
  if (/(ball)/.test(other)) { allow.add('stability ball'); allow.add('medicine ball'); allow.add('bosu ball'); }
  return Array.from(allow);
}

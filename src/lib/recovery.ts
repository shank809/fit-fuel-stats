import type { MuscleGroup } from './macros';

export interface RecoveryInputs {
  yesterdayProtein: number;
  yesterdayProteinTarget: number;
  yesterdayCalories: number;
  yesterdayCalorieTarget: number;
  yesterdaySteps: number;
  yesterdayMuscleGroups: MuscleGroup[];
  dayBeforeYesterdayMuscleGroups: MuscleGroup[];
  consecutiveTrainingDays: number;
  totalCaloriesLast2Days: number;
  workoutsInLast3Days: number;
}

export interface RecoveryResult {
  score: number;
  color: 'red' | 'amber' | 'green';
  label: string;
  message: string;
  factors: string[];
}

export function calculateRecoveryScore(inputs: RecoveryInputs): RecoveryResult {
  const factors: string[] = [];
  let score = 5;

  // Hit over 90% of protein target yesterday: +2
  const proteinPct = inputs.yesterdayProteinTarget > 0
    ? inputs.yesterdayProtein / inputs.yesterdayProteinTarget
    : 0;
  if (proteinPct >= 0.9) {
    score += 2;
    factors.push(`Protein target hit (${Math.round(proteinPct * 100)}%)`);
  }

  // Hit 85-110% of calorie target yesterday: +2
  const caloriePct = inputs.yesterdayCalorieTarget > 0
    ? inputs.yesterdayCalories / inputs.yesterdayCalorieTarget
    : 0;
  if (caloriePct >= 0.85 && caloriePct <= 1.1) {
    score += 2;
    factors.push(`Calorie target hit (${Math.round(caloriePct * 100)}%)`);
  }

  // Trained same muscle group as day before yesterday: -3
  const sameMuscleYesterday = inputs.yesterdayMuscleGroups.some(g =>
    inputs.dayBeforeYesterdayMuscleGroups.includes(g) && g !== 'general' && g !== 'full_body'
  );
  if (sameMuscleYesterday) {
    score -= 3;
    const overlap = inputs.yesterdayMuscleGroups.filter(g =>
      inputs.dayBeforeYesterdayMuscleGroups.includes(g) && g !== 'general' && g !== 'full_body'
    );
    factors.push(`Trained ${overlap.join(', ')} back-to-back`);
  }

  // 3 or more consecutive training days: -2
  if (inputs.consecutiveTrainingDays >= 3) {
    score -= 2;
    factors.push(`${inputs.consecutiveTrainingDays} consecutive training days`);
  }

  // Over 12,000 steps yesterday: +1
  if (inputs.yesterdaySteps > 12000) {
    score += 1;
    factors.push(`${inputs.yesterdaySteps.toLocaleString()} steps (active day)`);
  }

  // Total calories under 1,800 in last 2 days combined: -2
  if (inputs.totalCaloriesLast2Days < 1800) {
    score -= 2;
    factors.push(`Only ${inputs.totalCaloriesLast2Days} kcal over 2 days (under-fueled)`);
  }

  // No workout logged in last 3 days: -1 (detraining signal)
  if (inputs.workoutsInLast3Days === 0) {
    score -= 1;
    factors.push('No training in 3 days (detraining)');
  }

  // Cap score between 1 and 10
  score = Math.max(1, Math.min(10, Math.round(score)));

  // Determine color and label
  let color: 'red' | 'amber' | 'green';
  let label: string;
  if (score <= 4) {
    color = 'red';
    label = 'Recover';
  } else if (score <= 7) {
    color = 'amber';
    label = 'Moderate';
  } else {
    color = 'green';
    label = 'Ready';
  }

  // Generate message
  const message = generateRecoveryMessage(score, inputs, sameMuscleYesterday);

  return { score, color, label, message, factors };
}

function generateRecoveryMessage(score: number, inputs: RecoveryInputs, sameMuscle: boolean): string {
  const messages: string[] = [];
  const proteinPct = inputs.yesterdayProteinTarget > 0
    ? inputs.yesterdayProtein / inputs.yesterdayProteinTarget
    : 0;


  if (score <= 4) {
    if (sameMuscle) {
      const muscles = inputs.yesterdayMuscleGroups.filter(g => g !== 'general' && g !== 'full_body');
      if (muscles.length > 0) {
        messages.push(`You trained ${muscles.join(' and ')} yesterday.`);
      }
    }
    if (inputs.totalCaloriesLast2Days < 1800) {
      messages.push(`You're under-fueled with only ${inputs.totalCaloriesLast2Days} calories over 2 days.`);
    }
    if (inputs.consecutiveTrainingDays >= 3) {
      messages.push(`${inputs.consecutiveTrainingDays} days in a row — your body needs rest.`);
    }
    if (messages.length === 0) {
      messages.push('Take it easy today or focus on recovery activities.');
    }
  } else if (score <= 7) {
    if (sameMuscle) {
      messages.push('Consider training a different muscle group today.');
    }
    if (proteinPct < 0.8) {
      messages.push('Prioritize hitting protein target today.');
    }
    if (messages.length === 0) {
      messages.push('Solid recovery. Listen to your body during training.');
    }
  } else {
    if (inputs.yesterdaySteps > 10000 && inputs.yesterdayProtein >= inputs.yesterdayProteinTarget * 0.9) {
      messages.push('Great recovery metrics — you\'re ready to push hard today.');
    } else {
      messages.push('Good to go. Hit protein and stay hydrated.');
    }
  }

  const proteinPct = inputs.yesterdayProteinTarget > 0
    ? inputs.yesterdayProtein / inputs.yesterdayProteinTarget
    : 0;

  return messages.join(' ');
}

export const RECOVERY_COLORS = {
  red: { bg: 'bg-red-500', border: 'border-red-500', text: 'text-red-500', fill: 'fill-red-500' },
  amber: { bg: 'bg-amber-500', border: 'border-amber-500', text: 'text-amber-500', fill: 'fill-amber-500' },
  green: { bg: 'bg-green-500', border: 'border-green-500', text: 'text-green-500', fill: 'fill-green-500' },
} as const;

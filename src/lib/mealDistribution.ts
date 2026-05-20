/** Science-based meal timing helpers for Dashboard + Daily Report */

export type TrackedMeal = 'breakfast' | 'lunch' | 'dinner' | 'snacks';
export const TRACKED_MEALS_ORDER: TrackedMeal[] = ['breakfast', 'lunch', 'dinner', 'snacks'];
const TRACKED: TrackedMeal[] = TRACKED_MEALS_ORDER;

const MS_HOUR = 3600000;

function sumFoods(items: { calories?: number; protein?: number; carbs?: number; fat?: number }[]) {
  return items.reduce(
    (acc, e) => ({
      calories: acc.calories + Number(e.calories),
      protein: acc.protein + Number(e.protein),
      carbs: acc.carbs + Number(e.carbs),
      fat: acc.fat + Number(e.fat),
    }),
    { calories: 0, protein: 0, carbs: 0, fat: 0 },
  );
}

function minLoggedAt(items: { logged_at?: string | null }[]): number | null {
  let m: number | null = null;
  for (const it of items) {
    if (!it.logged_at) continue;
    const t = new Date(it.logged_at).getTime();
    if (Number.isNaN(t)) continue;
    if (m === null || t < m) m = t;
  }
  return m;
}

function maxLoggedAt(items: { logged_at?: string | null }[]): number | null {
  let m: number | null = null;
  for (const it of items) {
    if (!it.logged_at) continue;
    const t = new Date(it.logged_at).getTime();
    if (Number.isNaN(t)) continue;
    if (m === null || t > m) m = t;
  }
  return m;
}

export function formatFastingDuration(ms: number): string {
  const totalMin = Math.max(0, Math.round(ms / 60000));
  const h = Math.floor(totalMin / 60);
  const min = totalMin % 60;
  return `${h}h ${min}min`;
}

/**
 * Fasting from last bite previous calendar day → first log current day (logged_at).
 */
export function computeOvernightFastingWindow(
  prevDayFoods: { logged_at?: string | null }[],
  currentDayFoods: { logged_at?: string | null }[],
): string | null {
  if (!prevDayFoods?.length || !currentDayFoods?.length) return null;
  let lastPrev = -Infinity;
  for (const f of prevDayFoods) {
    if (!f.logged_at) continue;
    const t = new Date(f.logged_at).getTime();
    if (!Number.isNaN(t) && t > lastPrev) lastPrev = t;
  }
  let firstCur = Infinity;
  for (const f of currentDayFoods) {
    if (!f.logged_at) continue;
    const t = new Date(f.logged_at).getTime();
    if (!Number.isNaN(t) && t < firstCur) firstCur = t;
  }
  if (!Number.isFinite(lastPrev) || !Number.isFinite(firstCur)) return null;
  const ms = firstCur - lastPrev;
  if (ms <= 0) return null;
  return formatFastingDuration(ms);
}

export interface MealTimingReport {
  proteinMealsAtLeast20g: number;
  maxGapHoursBetweenProteinMeals: number | null;
  proteinGapOver5h: boolean;
  mealCalorieShares: Partial<Record<TrackedMeal, number>>;
  dinnerShareOfCalories: number | null;
  dinnerOver45Pct: boolean;
  maxGapHoursBetweenConsecutiveMeals: number | null;
  mealGapOver5h: boolean;
}

function byMealBuckets(foods: any[]): Record<TrackedMeal, any[]> {
  const by: Record<TrackedMeal, any[]> = { breakfast: [], lunch: [], dinner: [], snacks: [] };
  for (const f of foods) {
    const m = (f.meal as TrackedMeal) ?? 'snacks';
    if (by[m]) by[m].push(f);
  }
  return by;
}

/** Analyse tracked foods (non-manual) for daily report flags. */
export function analyzeMealTimingForReport(foods: any[]): MealTimingReport {
  const by = byMealBuckets(foods);
  const totals = sumFoods(foods);
  const cals = totals.calories || 0;

  const mealCalorieShares: Partial<Record<TrackedMeal, number>> = {};
  for (const m of TRACKED) {
    const s = sumFoods(by[m]);
    if (s.calories > 0 && cals > 0) mealCalorieShares[m] = Math.round((s.calories / cals) * 1000) / 10;
  }

  const dinnerCals = sumFoods(by.dinner).calories;
  const dinnerShareOfCalories = cals > 0 ? dinnerCals / cals : null;
  const dinnerOver45Pct = !!(dinnerShareOfCalories && dinnerShareOfCalories > 0.45 && cals > 200);

  let proteinMealsAtLeast20g = 0;
  const proteinMealSlots: { meal: TrackedMeal; minT: number; maxT: number; protein: number }[] = [];
  for (const m of TRACKED) {
    const s = sumFoods(by[m]);
    if (by[m].length === 0) continue;
    if (s.protein >= 20) {
      proteinMealsAtLeast20g += 1;
      const mn = minLoggedAt(by[m]);
      const mx = maxLoggedAt(by[m]);
      if (mn != null && mx != null) {
        proteinMealSlots.push({ meal: m, minT: mn, maxT: mx, protein: s.protein });
      }
    }
  }

  proteinMealSlots.sort((a, b) => a.minT - b.minT);
  let maxGapHoursBetweenProteinMeals: number | null = null;
  for (let i = 1; i < proteinMealSlots.length; i++) {
    const gapMs = proteinMealSlots[i].minT - proteinMealSlots[i - 1].maxT;
    if (gapMs <= 0) continue;
    const h = gapMs / MS_HOUR;
    if (maxGapHoursBetweenProteinMeals == null || h > maxGapHoursBetweenProteinMeals) {
      maxGapHoursBetweenProteinMeals = h;
    }
  }
  const proteinGapOver5h = maxGapHoursBetweenProteinMeals != null && maxGapHoursBetweenProteinMeals > 5;

  const slotsWithFood = TRACKED.map(m => ({
    meal: m,
    items: by[m],
    minT: minLoggedAt(by[m]),
    maxT: maxLoggedAt(by[m]),
  })).filter(x => x.items.length > 0 && x.minT != null && x.maxT != null) as {
    meal: TrackedMeal;
    items: any[];
    minT: number;
    maxT: number;
  }[];
  slotsWithFood.sort((a, b) => a.minT - b.minT);

  let maxGapHoursBetweenConsecutiveMeals: number | null = null;
  for (let i = 1; i < slotsWithFood.length; i++) {
    const gapMs = slotsWithFood[i].minT - slotsWithFood[i - 1].maxT;
    if (gapMs <= 0) continue;
    const h = gapMs / MS_HOUR;
    if (maxGapHoursBetweenConsecutiveMeals == null || h > maxGapHoursBetweenConsecutiveMeals) {
      maxGapHoursBetweenConsecutiveMeals = h;
    }
  }
  const mealGapOver5h = maxGapHoursBetweenConsecutiveMeals != null && maxGapHoursBetweenConsecutiveMeals > 5;

  return {
    proteinMealsAtLeast20g,
    maxGapHoursBetweenProteinMeals,
    proteinGapOver5h,
    mealCalorieShares,
    dinnerShareOfCalories,
    dinnerOver45Pct,
    maxGapHoursBetweenConsecutiveMeals,
    mealGapOver5h,
  };
}

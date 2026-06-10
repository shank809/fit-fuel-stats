import { useMemo, useState } from 'react';
import { ChevronDown, ChevronUp, FileText, AlertCircle, CheckCircle2, TrendingDown, TrendingUp } from 'lucide-react';
import { sumMacros } from '@/hooks/useDailyData';
import { resolveMuscleGroup, MUSCLE_LABEL, type MuscleGroup, type DynamicBreakdown } from '@/lib/macros';
import { analyzeMealTimingForReport } from '@/lib/mealDistribution';
import { useProfile } from '@/hooks/useProfile';

type Meal = 'breakfast' | 'lunch' | 'dinner' | 'snacks' | 'manual';
type Diet = 'omnivore' | 'vegetarian' | 'vegan' | 'pescatarian';
const MEAL_LABEL: Record<Meal, string> = {
  breakfast: 'Breakfast', lunch: 'Lunch', dinner: 'Dinner', snacks: 'Snacks', manual: 'Manual',
};
const TRACKED_MEALS: Meal[] = ['breakfast', 'lunch', 'dinner', 'snacks'];

interface Props {
  foods: any[];
  workouts: any[];
  steps: number;
  breakdown: DynamicBreakdown | null;
  tags: Record<string, MuscleGroup>;
}

export default function DailyReport({ foods, workouts, steps, breakdown, tags }: Props) {
  const [open, setOpen] = useState(false);

  const tracked = useMemo(() => foods.filter(f => f.meal !== 'manual'), [foods]);
  const hasManualOnly = foods.length > 0 && tracked.length === 0;
  const tooFew = tracked.length > 0 && tracked.length < 3;

  if (!breakdown) return null;

  return (
    <section className="mt-4 bg-card border border-border rounded-2xl shadow-card overflow-hidden">
      <button
        onClick={() => setOpen(o => !o)}
        className="w-full flex items-center justify-between p-4 active:bg-secondary/50 transition"
      >
        <div className="flex items-center gap-2">
          <FileText className="h-4 w-4 text-accent-foreground" />
          <span className="font-semibold text-sm">Daily Report</span>
        </div>
        {open ? <ChevronUp className="h-4 w-4 text-muted-foreground" /> : <ChevronDown className="h-4 w-4 text-muted-foreground" />}
      </button>

      {open && (
        <div className="px-4 pb-4 border-t border-border pt-4">
          {hasManualOnly ? (
            <Notice text="Report not available — manual macro entry doesn't include enough detail to analyse your diet. Log individual foods to get a daily report." />
          ) : foods.length === 0 ? (
            <Notice text="Log some food today to generate your report." />
          ) : tooFew ? (
            <Notice text={`Only ${tracked.length} item${tracked.length === 1 ? '' : 's'} logged — log at least 3 to generate a meaningful report.`} />
          ) : (
            <ReportBody foods={tracked} workouts={workouts} steps={steps} breakdown={breakdown} tags={tags} />
          )}
        </div>
      )}
    </section>
  );
}

function Notice({ text }: { text: string }) {
  return (
    <div className="flex items-start gap-2 p-3 rounded-xl bg-secondary text-sm text-muted-foreground">
      <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
      <span>{text}</span>
    </div>
  );
}

function ReportBody({ foods, workouts, steps, breakdown, tags }:
  { foods: any[]; workouts: any[]; steps: number; breakdown: DynamicBreakdown; tags: Record<string, MuscleGroup> }) {
  const { data: profile } = useProfile();
  const diet: Diet = (profile?.dietary_preference as Diet) || 'omnivore';

  const totals = sumMacros(foods);
  const t = breakdown.targets;
  const isTrainingDay = workouts.length > 0;
  const timing = useMemo(() => analyzeMealTimingForReport(foods), [foods]);
  const dProtein = totals.protein - t.protein;
  const dCarbs = totals.carbs - t.carbs;
  const dFat = totals.fat - t.fat;
  const dCals = totals.calories - t.calories;

  // Verdict
  let verdict = 'On track';
  let verdictDetail = `Calories within range and macros balanced for a ${isTrainingDay ? 'training' : 'rest'} day.`;
  if (totals.calories < t.calories * 0.85) {
    verdict = 'Under-fuelled';
    verdictDetail = `You ate ${Math.round(t.calories - totals.calories)} kcal under target — this can hurt recovery and energy tomorrow.`;
  } else if (dFat > 15) {
    verdict = 'Over on fat';
    verdictDetail = `Fat was ${Math.round(dFat)}g over target — calories likely came from energy-dense foods.`;
  } else if (dProtein < -20) {
    verdict = 'Protein short';
    verdictDetail = `You're ${Math.round(-dProtein)}g short on protein — important for recovery and satiety.`;
  } else if (totals.calories > t.calories * 1.1) {
    verdict = 'Over on calories';
    verdictDetail = `You ate ${Math.round(dCals)} kcal over target.`;
  }

  // Meal grouping
  const byMeal: Record<Meal, any[]> = { breakfast: [], lunch: [], dinner: [], snacks: [], manual: [] };
  for (const f of foods) byMeal[(f.meal as Meal) ?? 'snacks']?.push(f);
  const mealTotals = TRACKED_MEALS.map(m => ({ meal: m, ...sumMacros(byMeal[m]), count: byMeal[m].length }));
  const nonEmpty = mealTotals.filter(m => m.count > 0);

  const topBy = (key: 'protein' | 'carbs' | 'fat' | 'calories') =>
    nonEmpty.reduce((a, b) => (b[key] > (a?.[key] ?? -1) ? b : a), nonEmpty[0]);
  const zeroProtein = nonEmpty.filter(m => m.protein < 1);

  // Workout analysis
  const allSets: any[] = [];
  for (const w of workouts) for (const s of (w.workout_sets ?? [])) allSets.push({ ...s, _wCreated: w.created_at });
  const exerciseGroups = new Map<string, MuscleGroup>();
  for (const s of allSets) {
    const g = resolveMuscleGroup(s.exercise, tags);
    if (g) exerciseGroups.set(s.exercise, g);
  }
  const muscleGroups = Array.from(new Set(Array.from(exerciseGroups.values()))).map(g => MUSCLE_LABEL[g]);

  const POST_WORKOUT_WINDOW_MS = 2 * 60 * 60 * 1000;
  const MIN_PROTEIN_POST_WORKOUT = 20;

  const proteinWithinTwoHoursAfterWorkout = (workoutCreated: string) => {
    const start = new Date(workoutCreated).getTime();
    const end = start + POST_WORKOUT_WINDOW_MS;
    let sum = 0;
    for (const f of foods) {
      if (!f.logged_at) continue;
      const t = new Date(f.logged_at).getTime();
      if (t >= start && t <= end) sum += Number(f.protein) || 0;
    }
    return sum >= MIN_PROTEIN_POST_WORKOUT;
  };
  const workoutsMissingPostProtein = workouts.filter(w => !proteinWithinTwoHoursAfterWorkout(w.created_at));
  const proteinAfterWorkoutsOk = workouts.length === 0 || workoutsMissingPostProtein.length === 0;
  // Remaining budget — never recommend something that breaks the day's ceilings
  const budget = {
    calories: Math.max(0, t.calories - totals.calories),
    protein: Math.max(0, t.protein - totals.protein),
    carbs: Math.max(0, t.carbs - totals.carbs),
    fat: Math.max(0, t.fat - totals.fat),
  };

  // Tomorrow recommendations
  const recs: string[] = [];
  if (dProtein < -20) {
    const sugg = suggestProtein(-dProtein, budget, diet, byMeal);
    recs.push(`Protein came in ${Math.round(-dProtein)}g short. Tomorrow try ${sugg}.`);
  }
  if (dFat > 15) {
    const fatTop = topBy('fat');
    recs.push(`Fat was ${Math.round(dFat)}g over — ${MEAL_LABEL[fatTop.meal]} was the biggest source. Ease back on nuts, oils or cheese there tomorrow.`);
  }
  if (steps > 12000 && dCarbs < -50) {
    const sugg = suggestCarb(-dCarbs, budget, diet);
    recs.push(`You racked up ${steps.toLocaleString()} steps but were ${Math.round(-dCarbs)}g short on carbs. Tomorrow add ${sugg}.`);
  }
  if (isTrainingDay && !proteinAfterWorkoutsOk) {
    const sugg = suggestProtein(25, budget, diet, byMeal, 1);
    recs.push(`${workoutsMissingPostProtein.length} workout${workoutsMissingPostProtein.length === 1 ? '' : 's'} had under ${MIN_PROTEIN_POST_WORKOUT}g protein in the 2h after. Next session, have ${sugg} soon after training.`);
  }
  if (timing.proteinGapOver5h && timing.maxGapHoursBetweenProteinMeals != null) {
    recs.push(`Your protein meals were ${timing.maxGapHoursBetweenProteinMeals.toFixed(1)}h apart — try a small protein snack between them to keep recovery steady.`);
  }
  if (timing.dinnerOver45Pct) {
    recs.push(`Dinner was over 45% of today’s calories. Shifting some food earlier usually helps body composition.`);
  }
  if (timing.mealGapOver5h && timing.maxGapHoursBetweenConsecutiveMeals != null) {
    recs.push(`A ${timing.maxGapHoursBetweenConsecutiveMeals.toFixed(1)}h gap between meals is a lot — plan a snack to bridge it next time.`);
  }
  if (zeroProtein.length > 0) {
    const sugg = suggestProtein(15, budget, diet, byMeal, 1);
    recs.push(`${zeroProtein.map(m => MEAL_LABEL[m.meal]).join(', ')} had no protein. A simple add: ${sugg}.`);
  }
  if (totals.calories < t.calories * 0.85) {
    recs.push(`You came in ${Math.round(t.calories - totals.calories)} kcal under target — under-eating on ${isTrainingDay ? 'training' : 'rest'} days slows recovery. Add a balanced snack.`);
  }
  if (recs.length === 0) recs.push('Solid day overall — keep this template going tomorrow.');

  return (
    <div className="space-y-5 text-sm">
      {/* 1. Day Summary */}
      <div>
        <SectionTitle>Day Summary</SectionTitle>
        <div className="bg-secondary rounded-xl p-3 space-y-1.5">
          <div className="flex items-baseline justify-between">
            <span className="text-xs text-muted-foreground">Calories</span>
            <span className="tabular-nums font-semibold">{Math.round(totals.calories)} / {t.calories} kcal</span>
          </div>
          <div className="text-xs text-muted-foreground">{isTrainingDay ? 'Training day' : 'Rest day'}</div>
          <div className="pt-2 flex items-start gap-2">
            <VerdictIcon verdict={verdict} />
            <div>
              <div className="font-semibold">{verdict}</div>
              <div className="text-xs text-muted-foreground">{verdictDetail}</div>
            </div>
          </div>
        </div>
      </div>

      {/* 2. Macro Analysis */}
      <div>
        <SectionTitle>Macro Analysis</SectionTitle>
        <div className="space-y-2">
          <MacroRow label="Protein" consumed={totals.protein} target={t.protein} delta={dProtein}
            advice={
              dProtein < -10 ? (
                diet === 'vegan' ? `A bit short. Tomorrow lean on tofu, tempeh, lentils or a plant protein scoop spread across two meals.`
                : diet === 'vegetarian' ? `A bit short. Tomorrow add Greek yoghurt, eggs, paneer or tofu across two meals.`
                : diet === 'pescatarian' ? `A bit short. Tomorrow add salmon, tuna, eggs or Greek yoghurt across two meals.`
                : `A bit short. Tomorrow add chicken, salmon, eggs or Greek yoghurt across two meals.`
              )
              : dProtein > 30 ? `Plenty of protein — no need to push higher.`
              : `Right on point.`
            } />
          <MacroRow label="Carbs" consumed={totals.carbs} target={t.carbs} delta={dCarbs}
            advice={
              dCarbs < -50 ? `Carbs were low${steps > 10000 ? ` for a day with ${steps.toLocaleString()} steps` : ''}. Add an extra cup of rice or a banana.`
              : dCarbs > 40 ? `Carbs over — consider smaller rice/roti portions tomorrow.`
              : `In a good range.`
            } />
          <MacroRow label="Fat" consumed={totals.fat} target={t.fat} delta={dFat}
            advice={
              dFat > 15 ? `Fat came mostly from ${MEAL_LABEL[topBy('fat').meal]}. Reduce nuts/oils/cheese there tomorrow.`
              : dFat < -15 ? `Fat low — add half an avocado or a tbsp of olive oil for hormones.`
              : `Within range.`
            } />
        </div>
      </div>

      {/* 3. Meal Breakdown */}
      <div>
        <SectionTitle>Meal Breakdown</SectionTitle>
        <div className="space-y-1.5 text-xs">
          <BreakdownRow label="Most protein" value={`${MEAL_LABEL[topBy('protein').meal]} · ${Math.round(topBy('protein').protein)}g`} />
          <BreakdownRow label="Most carbs" value={`${MEAL_LABEL[topBy('carbs').meal]} · ${Math.round(topBy('carbs').carbs)}g`} />
          <BreakdownRow label="Most fat" value={`${MEAL_LABEL[topBy('fat').meal]} · ${Math.round(topBy('fat').fat)}g`} />
          <BreakdownRow label="Most calories" value={`${MEAL_LABEL[topBy('calories').meal]} · ${Math.round(topBy('calories').calories)} kcal`} />
          {zeroProtein.length > 0 && (
            <div className="mt-2 p-2 rounded-lg bg-secondary text-muted-foreground">
              ⚠ {zeroProtein.map(m => MEAL_LABEL[m.meal]).join(', ')} had no protein — missed opportunity.
            </div>
          )}
          <BreakdownRow
            label="Protein-rich meals (≥20g)"
            value={`${timing.proteinMealsAtLeast20g} of ${nonEmpty.length} eating occasions`}
          />
          {TRACKED_MEALS.map(m => {
            const pct = timing.mealCalorieShares[m];
            if (pct == null || pct <= 0) return null;
            return <BreakdownRow key={m} label={`${MEAL_LABEL[m]} (calories)`} value={`${pct}% of day`} />;
          })}
          {(timing.proteinGapOver5h || timing.dinnerOver45Pct || timing.mealGapOver5h) && (
            <div className="mt-3 space-y-2 text-muted-foreground">
              {timing.proteinGapOver5h && timing.maxGapHoursBetweenProteinMeals != null && (
                <div className="p-2 rounded-lg bg-secondary text-xs leading-relaxed">
                  <span className="font-semibold text-foreground">Protein spacing:</span>{' '}
                  Up to {timing.maxGapHoursBetweenProteinMeals.toFixed(1)}h between meals with ≥20g protein — MPS typically subsides within a few hours of a protein feeding.
                </div>
              )}
              {timing.dinnerOver45Pct && (
                <div className="p-2 rounded-lg bg-secondary text-xs leading-relaxed">
                  <span className="font-semibold text-foreground">Evening calories:</span>{' '}
                  Dinner supplied over 45% of today’s calories — studies often associate front-loading intake toward dinner with poorer body-composition trajectories than spreading food earlier.
                </div>
              )}
              {timing.mealGapOver5h && timing.maxGapHoursBetweenConsecutiveMeals != null && (
                <div className="p-2 rounded-lg bg-secondary text-xs leading-relaxed">
                  <span className="font-semibold text-foreground">Meal gaps:</span>{' '}
                  Up to {timing.maxGapHoursBetweenConsecutiveMeals.toFixed(1)}h between consecutive meals (from first to last eating occasion today) — very long gaps can interrupt steady amino acid availability.
                </div>
              )}
            </div>
          )}        </div>
      </div>

      {/* 4. Workout & Recovery */}
      {workouts.length > 0 && (
        <div>
          <SectionTitle>Workout & Recovery</SectionTitle>
          <div className="bg-secondary rounded-xl p-3 space-y-1.5 text-xs">
            <BreakdownRow label="Muscle groups" value={muscleGroups.join(', ') || '—'} />
            <BreakdownRow label="Volume" value={`${breakdown.totalVolume.toLocaleString()} kg`} />
            <BreakdownRow label="Burned" value={`${breakdown.workoutTotal} kcal (incl. EPOC)`} />
            <div className={`flex items-center gap-1.5 pt-1 ${proteinAfterWorkoutsOk ? 'text-success' : 'text-warning'}`}>
              {proteinAfterWorkoutsOk ? <CheckCircle2 className="h-3.5 w-3.5" /> : <AlertCircle className="h-3.5 w-3.5" />}
              {proteinAfterWorkoutsOk
                ? `≥${MIN_PROTEIN_POST_WORKOUT}g protein within 2h after each workout ✓`
                : `${workoutsMissingPostProtein.length} workout${workoutsMissingPostProtein.length === 1 ? '' : 's'}: under ${MIN_PROTEIN_POST_WORKOUT}g protein logged in the 2h after`}
            </div>          </div>
        </div>
      )}

      {/* 5. What to adjust tomorrow */}
      <div>
        <SectionTitle>What to adjust tomorrow</SectionTitle>
        <ol className="space-y-2">
          {recs.slice(0, 3).map((r, i) => (
            <li key={i} className="flex gap-2 text-xs">
              <span className="shrink-0 h-5 w-5 rounded-full bg-accent text-accent-foreground grid place-items-center font-bold text-[10px]">{i + 1}</span>
              <span className="leading-relaxed">{r}</span>
            </li>
          ))}
        </ol>
      </div>
    </div>
  );
}

type Budget = { calories: number; protein: number; carbs: number; fat: number };
type FoodOpt = {
  name: string;
  unit: 'g' | 'scoop' | 'egg' | 'banana' | 'cup';
  per: { p: number; c: number; f: number; kcal: number };
  diets: Diet[];
};

const PROTEIN_OPTS: FoodOpt[] = [
  { name: 'Greek yoghurt',     unit: 'g',     per: { p: 0.10, c: 0.04, f: 0.04,  kcal: 0.97 }, diets: ['omnivore','vegetarian','pescatarian'] },
  { name: 'tofu (firm)',       unit: 'g',     per: { p: 0.15, c: 0.02, f: 0.08,  kcal: 1.45 }, diets: ['omnivore','vegetarian','vegan','pescatarian'] },
  { name: 'tempeh',            unit: 'g',     per: { p: 0.19, c: 0.09, f: 0.11,  kcal: 1.92 }, diets: ['omnivore','vegetarian','vegan','pescatarian'] },
  { name: 'cooked lentils',    unit: 'g',     per: { p: 0.09, c: 0.20, f: 0.004, kcal: 1.16 }, diets: ['omnivore','vegetarian','vegan','pescatarian'] },
  { name: 'cooked chickpeas',  unit: 'g',     per: { p: 0.09, c: 0.27, f: 0.026, kcal: 1.64 }, diets: ['omnivore','vegetarian','vegan','pescatarian'] },
  { name: 'edamame',           unit: 'g',     per: { p: 0.11, c: 0.10, f: 0.05,  kcal: 1.22 }, diets: ['omnivore','vegetarian','vegan','pescatarian'] },
  { name: 'paneer',            unit: 'g',     per: { p: 0.18, c: 0.03, f: 0.20,  kcal: 2.65 }, diets: ['omnivore','vegetarian','pescatarian'] },
  { name: 'cottage cheese',    unit: 'g',     per: { p: 0.11, c: 0.03, f: 0.04,  kcal: 0.98 }, diets: ['omnivore','vegetarian','pescatarian'] },
  { name: 'plant protein scoop', unit: 'scoop', per: { p: 22, c: 3, f: 2, kcal: 120 },         diets: ['omnivore','vegetarian','vegan','pescatarian'] },
  { name: 'whey scoop',        unit: 'scoop', per: { p: 24,   c: 3,    f: 1.5,   kcal: 120  }, diets: ['omnivore','vegetarian','pescatarian'] },
  { name: 'egg',               unit: 'egg',   per: { p: 6,    c: 0.5,  f: 5,     kcal: 72   }, diets: ['omnivore','vegetarian','pescatarian'] },
  { name: 'salmon fillet',     unit: 'g',     per: { p: 0.22, c: 0,    f: 0.12,  kcal: 2.08 }, diets: ['omnivore','pescatarian'] },
  { name: 'tuna',              unit: 'g',     per: { p: 0.25, c: 0,    f: 0.01,  kcal: 1.16 }, diets: ['omnivore','pescatarian'] },
  { name: 'chicken breast',    unit: 'g',     per: { p: 0.31, c: 0,    f: 0.036, kcal: 1.65 }, diets: ['omnivore'] },
  { name: 'lean beef',         unit: 'g',     per: { p: 0.26, c: 0,    f: 0.10,  kcal: 1.92 }, diets: ['omnivore'] },
];

const CARB_OPTS: FoodOpt[] = [
  { name: 'cooked rice',   unit: 'g',      per: { p: 0.027, c: 0.28, f: 0.003, kcal: 1.30 }, diets: ['omnivore','vegetarian','vegan','pescatarian'] },
  { name: 'cooked oats',   unit: 'g',      per: { p: 0.025, c: 0.12, f: 0.015, kcal: 0.71 }, diets: ['omnivore','vegetarian','vegan','pescatarian'] },
  { name: 'sweet potato',  unit: 'g',      per: { p: 0.016, c: 0.20, f: 0.001, kcal: 0.86 }, diets: ['omnivore','vegetarian','vegan','pescatarian'] },
  { name: 'wholegrain pasta', unit: 'g',   per: { p: 0.055, c: 0.30, f: 0.011, kcal: 1.50 }, diets: ['omnivore','vegetarian','vegan','pescatarian'] },
  { name: 'banana',        unit: 'banana', per: { p: 1.3,   c: 27,   f: 0.3,   kcal: 105  }, diets: ['omnivore','vegetarian','vegan','pescatarian'] },
];

const MAX_PROTEIN_PER_SUGGESTION = 35; // g
const MAX_CARB_PER_SUGGESTION = 50; // g
const MAX_GAP_FRACTION = 0.6;

function formatAmount(o: FoodOpt, rounded: number): string {
  if (o.unit === 'g') return `${rounded}g ${o.name}`;
  return `${rounded} ${o.name}${rounded > 1 ? 's' : ''}`;
}

function lowestProteinMeals(byMeal: Record<Meal, any[]>, count: number): Meal[] {
  return TRACKED_MEALS
    .map(m => ({ m, p: sumMacros(byMeal[m]).protein, c: byMeal[m].length }))
    .sort((a, b) => a.p - b.p)
    .slice(0, count)
    .map(x => x.m);
}

// Build N protein suggestions across different meals, each capped at MAX_PROTEIN_PER_SUGGESTION
// and at MAX_GAP_FRACTION of the total gap. Filtered by dietary preference.
function suggestProtein(
  needG: number,
  b: Budget,
  diet: Diet,
  byMeal: Record<Meal, any[]>,
  forceCount?: number,
): string {
  const pool = PROTEIN_OPTS.filter(o => o.diets.includes(diet));
  const perItemCap = Math.min(MAX_PROTEIN_PER_SUGGESTION, Math.round(needG * MAX_GAP_FRACTION));
  const targetCount = forceCount ?? (needG > 30 ? 3 : needG > 18 ? 2 : 1);
  const perItemTarget = Math.min(perItemCap, Math.max(10, Math.round(needG / targetCount)));
  const meals = lowestProteinMeals(byMeal, targetCount);

  const remaining = { ...b };
  const picks: string[] = [];
  const usedNames = new Set<string>();

  for (let i = 0; i < targetCount; i++) {
    let chosen: { text: string; mealLabel: string } | null = null;
    for (const o of pool) {
      if (usedNames.has(o.name)) continue;
      const amtRaw = perItemTarget / o.per.p;
      const rounded = o.unit === 'g' ? Math.max(20, Math.round(amtRaw / 10) * 10) : Math.max(1, Math.round(amtRaw));
      if (rounded <= 0) continue;
      const proteinDelivered = rounded * o.per.p;
      if (proteinDelivered > perItemCap + 3) continue;
      // Per-item must fit comfortably in remaining day budget
      if (o.per.kcal * rounded > remaining.calories + 50) continue;
      if (o.per.f   * rounded > remaining.fat + 5) continue;
      if (o.per.c   * rounded > remaining.carbs + 15) continue;
      const ml = meals[i] ? MEAL_LABEL[meals[i]].toLowerCase() : 'snack time';
      chosen = { text: formatAmount(o, rounded), mealLabel: ml };
      usedNames.add(o.name);
      remaining.calories = Math.max(0, remaining.calories - o.per.kcal * rounded);
      remaining.fat      = Math.max(0, remaining.fat - o.per.f * rounded);
      remaining.carbs    = Math.max(0, remaining.carbs - o.per.c * rounded);
      break;
    }
    if (chosen) picks.push(`${chosen.text} at ${chosen.mealLabel}`);
  }

  if (picks.length === 0) {
    return `a ${diet === 'vegan' ? 'plant' : diet === 'vegetarian' ? 'plant, egg or dairy' : 'lean'} protein source (~${Math.round(Math.min(needG, perItemCap))}g) that fits your remaining calories`;
  }
  if (picks.length === 1) return picks[0];
  if (picks.length === 2) return `${picks[0]} and ${picks[1]}`;
  return `${picks.slice(0, -1).join(', ')} and ${picks[picks.length - 1]}`;
}

// Carbs: split across up to 2 meals, each capped at MAX_CARB_PER_SUGGESTION and 60% of gap
function suggestCarb(needG: number, b: Budget, diet: Diet): string {
  const pool = CARB_OPTS.filter(o => o.diets.includes(diet));
  const perItemCap = Math.min(MAX_CARB_PER_SUGGESTION, Math.round(needG * MAX_GAP_FRACTION));
  const splits = needG > 60 ? 2 : 1;
  const perItemTarget = Math.min(perItemCap, Math.max(20, Math.round(needG / splits)));
  const mealLabels = splits === 2 ? ['lunch', 'dinner'] : ['dinner'];

  const remaining = { ...b };
  const picks: string[] = [];
  const usedNames = new Set<string>();

  for (let i = 0; i < splits; i++) {
    for (const o of pool) {
      if (usedNames.has(o.name)) continue;
      const amtRaw = perItemTarget / o.per.c;
      const rounded = o.unit === 'g' ? Math.max(30, Math.round(amtRaw / 10) * 10) : Math.max(1, Math.round(amtRaw));
      if (rounded <= 0) continue;
      const carbsDelivered = rounded * o.per.c;
      if (carbsDelivered > perItemCap + 5) continue;
      if (o.per.kcal * rounded > remaining.calories + 50) continue;
      if (o.per.f   * rounded > remaining.fat + 5) continue;
      picks.push(`${formatAmount(o, rounded)} at ${mealLabels[i]}`);
      usedNames.add(o.name);
      remaining.calories = Math.max(0, remaining.calories - o.per.kcal * rounded);
      remaining.fat      = Math.max(0, remaining.fat - o.per.f * rounded);
      break;
    }
  }

  if (picks.length === 0) return `extra carbs (~${Math.round(Math.min(needG, perItemCap))}g) that fit your remaining calories`;
  if (picks.length === 1) return picks[0];
  return `${picks[0]} and ${picks[1]}`;
}


function SectionTitle({ children }: { children: React.ReactNode }) {
  return <h3 className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground mb-2">{children}</h3>;
}

function VerdictIcon({ verdict }: { verdict: string }) {
  if (verdict === 'On track') return <CheckCircle2 className="h-4 w-4 text-success shrink-0 mt-0.5" />;
  if (verdict === 'Under-fuelled' || verdict === 'Protein short') return <TrendingDown className="h-4 w-4 text-warning shrink-0 mt-0.5" />;
  return <TrendingUp className="h-4 w-4 text-warning shrink-0 mt-0.5" />;
}

function MacroRow({ label, consumed, target, delta, advice }:
  { label: string; consumed: number; target: number; delta: number; advice: string }) {
  const status = Math.abs(delta) <= target * 0.1 ? 'Met' : delta < 0 ? 'Short' : 'Over';
  const color = status === 'Met' ? 'text-success' : status === 'Short' ? 'text-warning' : 'text-warning';
  return (
    <div className="bg-secondary rounded-xl p-3">
      <div className="flex items-baseline justify-between mb-1">
        <span className="font-semibold">{label}</span>
        <div className="text-xs tabular-nums">
          <span className="font-semibold">{Math.round(consumed)}g</span>
          <span className="text-muted-foreground"> / {target}g</span>
          <span className={`ml-2 font-semibold ${color}`}>{status}</span>
        </div>
      </div>
      <div className="text-xs text-muted-foreground leading-relaxed">{advice}</div>
    </div>
  );
}

function BreakdownRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between gap-2">
      <span className="text-muted-foreground">{label}</span>
      <span className="font-medium text-right">{value}</span>
    </div>
  );
}

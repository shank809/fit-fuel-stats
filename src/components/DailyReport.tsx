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
    const sugg = suggestProtein(-dProtein, budget);
    recs.push(`You were ${Math.round(-dProtein)}g short on protein — at ${suggestMealForProtein(byMeal)} tomorrow add ${sugg}.`);
  }
  if (dFat > 15) {
    const fatTop = topBy('fat');
    recs.push(`Fat was ${Math.round(dFat)}g over — ${MEAL_LABEL[fatTop.meal]} contributed most. Trim nuts/oils there tomorrow.`);
  }
  if (steps > 12000 && dCarbs < -50) {
    const sugg = suggestCarb(-dCarbs, budget);
    recs.push(`Steps were ${steps.toLocaleString()} but carbs were ${Math.round(-dCarbs)}g under target. Add ${sugg} at dinner.`);
  }
  if (isTrainingDay && !proteinAfterWorkoutsOk) {
    const sugg = suggestProtein(25, budget);
    recs.push(`${workoutsMissingPostProtein.length} workout${workoutsMissingPostProtein.length === 1 ? '' : 's'} had under ${MIN_PROTEIN_POST_WORKOUT}g total protein within 2h after — aim for ≥20g in that window to maximally stimulate MPS (Witard et al.). Next session: ${sugg} soon after training.`);
  }
  if (timing.proteinGapOver5h && timing.maxGapHoursBetweenProteinMeals != null) {
    recs.push(`Gap of ${timing.maxGapHoursBetweenProteinMeals.toFixed(1)}h between 20g+ protein meals — MPS wanes within ~3–5h; add a modest protein hit between those meals when you can.`);
  }
  if (timing.dinnerOver45Pct) {
    recs.push(`Dinner supplied over 45% of today’s calories — research often links heavy evening loads to less favourable body-composition patterns than spreading intake earlier.`);
  }
  if (timing.mealGapOver5h && timing.maxGapHoursBetweenConsecutiveMeals != null) {
    recs.push(`${timing.maxGapHoursBetweenConsecutiveMeals.toFixed(1)}h between meals today — very long gaps can make steady amino acid delivery harder; consider a planned snack next time.`);
  }
  if (zeroProtein.length > 0) {
    const sugg = suggestProtein(15, budget);
    recs.push(`${zeroProtein.map(m => MEAL_LABEL[m.meal]).join(', ')} had no protein. Add ${sugg} to make it count.`);
  }
  if (totals.calories < t.calories * 0.85) {
    recs.push(`You were ${Math.round(t.calories - totals.calories)} kcal under target — under-eating on ${isTrainingDay ? 'training' : 'rest'} days slows recovery. Add a balanced snack.`);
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
              dProtein < -10 ? `Add one more protein source tomorrow — 150g tofu, 3 eggs or 200g paneer would close this gap.`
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

function suggestMealForProtein(byMeal: Record<Meal, any[]>): string {
  const lowest = TRACKED_MEALS
    .map(m => ({ m, p: sumMacros(byMeal[m]).protein, count: byMeal[m].length }))
    .filter(x => x.count > 0)
    .sort((a, b) => a.p - b.p)[0];
  return lowest ? MEAL_LABEL[lowest.m].toLowerCase() : 'dinner';
}

type Budget = { calories: number; protein: number; carbs: number; fat: number };

const PROTEIN_OPTS = [
  { name: 'Greek yoghurt', unit: 'g',     per: { p: 0.10, c: 0.04, f: 0.04,  kcal: 0.97 } },
  { name: 'tofu (firm)',   unit: 'g',     per: { p: 0.15, c: 0.02, f: 0.08,  kcal: 1.45 } },
  { name: 'paneer',        unit: 'g',     per: { p: 0.18, c: 0.03, f: 0.20,  kcal: 2.65 } },
  { name: 'cooked lentils',unit: 'g',     per: { p: 0.09, c: 0.20, f: 0.004, kcal: 1.16 } },
  { name: 'whey scoop',    unit: 'scoop', per: { p: 24,   c: 3,    f: 1.5,   kcal: 120  } },
  { name: 'egg',           unit: 'egg',   per: { p: 6,    c: 0.5,  f: 5,     kcal: 72   } },
];
const CARB_OPTS = [
  { name: 'cooked rice',  unit: 'g',      per: { p: 0.027, c: 0.28, f: 0.003, kcal: 1.30 } },
  { name: 'cooked oats',  unit: 'g',      per: { p: 0.025, c: 0.12, f: 0.015, kcal: 0.71 } },
  { name: 'sweet potato', unit: 'g',      per: { p: 0.016, c: 0.20, f: 0.001, kcal: 0.86 } },
  { name: 'banana',       unit: 'banana', per: { p: 1.3,   c: 27,   f: 0.3,   kcal: 105  } },
];

function fits(amount: number, per: any, b: Budget) {
  return per.kcal * amount <= b.calories + 30
      && per.f * amount    <= b.fat + 3
      && per.c * amount    <= b.carbs + 10;
}

function suggestProtein(needG: number, b: Budget): string {
  for (const o of PROTEIN_OPTS) {
    const amt = needG / o.per.p;
    const rounded = o.unit === 'g' ? Math.round(amt / 10) * 10 : Math.max(1, Math.round(amt));
    if (rounded <= 0) continue;
    if (fits(rounded, o.per, b)) {
      if (o.unit === 'g') return `${rounded}g ${o.name}`;
      return `${rounded} ${o.name}${rounded > 1 ? 's' : ''}`;
    }
  }
  return `a lean protein source (~${Math.round(needG)}g) within today's calorie budget`;
}

function suggestCarb(needG: number, b: Budget): string {
  for (const o of CARB_OPTS) {
    const amt = needG / o.per.c;
    const rounded = o.unit === 'g' ? Math.round(amt / 10) * 10 : Math.max(1, Math.round(amt));
    if (rounded <= 0) continue;
    if (fits(rounded, o.per, b)) {
      if (o.unit === 'g') return `${rounded}g ${o.name}`;
      return `${rounded} ${o.name}${rounded > 1 ? 's' : ''}`;
    }
  }
  return `extra carbs (~${Math.round(needG)}g) that fit your remaining calorie budget`;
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

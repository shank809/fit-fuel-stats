import { Link } from 'react-router-dom';
import { useMemo, useRef, useState } from 'react';
import PageHeader from '@/components/PageHeader';
import CalorieRing from '@/components/CalorieRing';
import MacroBar from '@/components/MacroBar';
import DayStrip from '@/components/DayStrip';
import { CalendarModal } from '@/components/CalendarModal';
import { DateBanner } from '@/components/DateBanner';
import { useProfile, getEffectiveTargets } from '@/hooks/useProfile';
import { useFoodLog, useStepsToday, useWorkoutsToday, sumMacros } from '@/hooks/useDailyData';
import { useExerciseTags } from '@/hooks/useExerciseTags';
import { useDate } from '@/contexts/DateContext';
import { Dumbbell, Footprints, Plus, Sparkles, Activity, Info, ChevronLeft, ChevronRight, ChartBar as BarChart3, CalendarRange, TrendingUp, Calendar, ChevronDown } from 'lucide-react';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
import { todayISO, computeDynamicTargets, MUSCLE_LABEL, type WorkoutSetLike } from '@/lib/macros';
import { addDaysISO } from '@/lib/dateRange';
import { computeOvernightFastingWindow } from '@/lib/mealDistribution';
import DailyReport from '@/components/DailyReport';
import FastingWindowCard from '@/components/FastingWindowCard';
import { AICoaching } from '@/components/AICoaching';
import { RecoveryIndicator } from '@/components/RecoveryIndicator';

import { useRecoveryScore } from '@/hooks/useRecovery';
import { useTrainingLoad } from '@/hooks/useTrainingLoad';

function formatDateLabel(iso: string) {
  const d = new Date(iso + 'T00:00:00');
  const today = todayISO();
  if (iso === today) return `Today - ${d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}`;
  return d.toLocaleDateString(undefined, { weekday: 'long', month: 'short', day: 'numeric' });
}

export default function Dashboard() {
  const today = todayISO();
  const { selectedDate: date, setSelectedDate: setDate, resetToToday } = useDate();
  const [calOpen, setCalOpen] = useState(false);
  const canNext = date < today;
  const goPrev = () => setDate(addDaysISO(date, -1));
  const goNext = () => canNext && setDate(addDaysISO(date, 1));

  const touchStartX = useRef<number | null>(null);
  const onTouchStart = (e: React.TouchEvent) => { touchStartX.current = e.touches[0].clientX; };
  const onTouchEnd = (e: React.TouchEvent) => {
    if (touchStartX.current == null) return;
    const dx = e.changedTouches[0].clientX - touchStartX.current;
    touchStartX.current = null;
    if (Math.abs(dx) < 50) return;
    if (dx < 0) goNext(); else goPrev();
  };

  const { data: profile } = useProfile();
  const { data: foods = [] } = useFoodLog(date);
  const prevDate = useMemo(() => addDaysISO(date, -1), [date]);
  const { data: prevDayFoods = [] } = useFoodLog(prevDate);
  const { data: steps } = useStepsToday(date);
  const { data: workouts = [] } = useWorkoutsToday(date);
  const { data: tags = {} } = useExerciseTags();

  const stepCount = steps?.steps ?? 0;
  const stepGoal = profile?.step_goal ?? 10000;
  const stepPct = Math.min(100, (stepCount / stepGoal) * 100);

  const allSets = useMemo<WorkoutSetLike[]>(() => {
    const out: WorkoutSetLike[] = [];
    for (const w of workouts as any[]) {
      for (const s of (w.workout_sets ?? [])) {
        out.push({ exercise: s.exercise, reps: s.reps, weight_kg: s.weight_kg });
      }
    }
    return out;
  }, [workouts]);

  // Dynamic when auto_targets (default). Manual override path keeps legacy behavior.
  const useDynamic = profile?.auto_targets !== false;
  const breakdown = useMemo(
    () => (profile ? computeDynamicTargets(profile, stepCount, allSets, tags) : null),
    [profile, stepCount, allSets, tags]
  );
  const targets = useDynamic && breakdown
    ? breakdown.targets
    : getEffectiveTargets(profile, workouts.length > 0);

  const totals = sumMacros(foods as any);
  const needsSetup = !profile?.weight_kg || !profile?.height_cm || !profile?.age;

  const fastingLabel = useMemo(
    () => computeOvernightFastingWindow(prevDayFoods as any[], foods as any[]),
    [prevDayFoods, foods],
  );

  return (
    <div className="px-5">
      {calOpen && (
        <CalendarModal
          selectedDate={date}
          onSelectDate={setDate}
          onClose={() => setCalOpen(false)}
        />
      )}
      <PageHeader
        title={profile?.display_name ? `Hi, ${profile.display_name}` : 'Today'}
        subtitle={formatDateLabel(date)}
        right={
          <button
            onClick={() => setCalOpen(true)}
            className="h-9 w-9 rounded-full flex items-center justify-center bg-secondary hover:bg-muted text-muted-foreground hover:text-foreground transition"
            aria-label="Open calendar"
          >
            <Calendar className="h-5 w-5" />
          </button>
        }
      />

      <DayStrip date={date} onChange={setDate} />
      <DateBanner date={date} onGoToToday={resetToToday} />

      {date === today && (
        <div className="mb-4">
          <FastingWindowCard prevDayFoods={prevDayFoods as any[]} todayFoods={foods as any[]} />
        </div>
      )}
      {date !== today && fastingLabel && (
        <p className="text-xs text-muted-foreground mb-4 text-center tabular-nums">
          Fasting window: {fastingLabel}
        </p>
      )}
      <div className="grid grid-cols-2 gap-2 mb-4">
        <Link
          to="/weekly-report"
          className="flex items-center gap-2 rounded-2xl border border-border bg-card px-3 py-3 shadow-card active:scale-[0.99] transition hover:bg-secondary/60"
        >
          <div className="h-9 w-9 rounded-xl bg-accent/25 grid place-items-center shrink-0">
            <BarChart3 className="h-4 w-4 text-accent-foreground" />
          </div>
          <div className="min-w-0 text-left">
            <div className="text-xs font-semibold leading-tight">Weekly report</div>
            <div className="text-[10px] text-muted-foreground leading-tight">Charts & trends</div>
          </div>
        </Link>
        <Link
          to="/history"
          className="flex items-center gap-2 rounded-2xl border border-border bg-card px-3 py-3 shadow-card active:scale-[0.99] transition hover:bg-secondary/60"
        >
          <div className="h-9 w-9 rounded-xl bg-secondary grid place-items-center shrink-0">
            <CalendarRange className="h-4 w-4 text-foreground" />
          </div>
          <div className="min-w-0 text-left">
            <div className="text-xs font-semibold leading-tight">History</div>
            <div className="text-[10px] text-muted-foreground leading-tight">Day-by-day totals</div>
          </div>
        </Link>
        <Link
          to="/workouts?view=load"
          className="flex items-center gap-2 rounded-2xl border border-border bg-card px-3 py-3 shadow-card active:scale-[0.99] transition hover:bg-secondary/60"
        >
          <div className="h-9 w-9 rounded-xl bg-orange-100 dark:bg-orange-950/40 grid place-items-center shrink-0">
            <TrendingUp className="h-4 w-4 text-orange-600 dark:text-orange-400" />
          </div>
          <div className="min-w-0 text-left">
            <div className="text-xs font-semibold leading-tight">Training load</div>
            <div className="text-[10px] text-muted-foreground leading-tight">Acute vs chronic</div>
          </div>
        </Link>
      </div>

      {needsSetup && (
        <Link to="/settings" className="block mb-4 p-4 rounded-2xl bg-gradient-hero text-accent-foreground shadow-card">
          <div className="flex items-center gap-3">
            <Sparkles className="h-5 w-5 shrink-0" />
            <div className="text-sm font-medium">Set your stats to get personal macro targets →</div>
          </div>
        </Link>
      )}

      <section
        className="bg-card border border-border rounded-3xl p-6 shadow-card relative select-none"
        onTouchStart={onTouchStart}
        onTouchEnd={onTouchEnd}
      >
        <button
          onClick={goPrev}
          className="absolute left-2 top-1/2 -translate-y-1/2 h-9 w-9 grid place-items-center rounded-full bg-secondary text-foreground active:scale-95 transition"
          aria-label="Previous day"
        >
          <ChevronLeft className="h-4 w-4" />
        </button>
        <button
          onClick={goNext}
          disabled={!canNext}
          className="absolute right-2 top-1/2 -translate-y-1/2 h-9 w-9 grid place-items-center rounded-full bg-secondary text-foreground disabled:opacity-30 active:scale-95 transition"
          aria-label="Next day"
        >
          <ChevronRight className="h-4 w-4" />
        </button>
        <div className="flex items-center justify-between mb-1">
          <div className="text-sm font-medium text-muted-foreground">Calories</div>
          {breakdown && useDynamic && (
            <div className="text-xs font-semibold px-2.5 py-1 rounded-full inline-flex items-center gap-1 bg-accent text-accent-foreground">
              <Activity className="h-3 w-3" />
              {breakdown.isFallback ? 'Estimated' : 'Live'}
            </div>
          )}
        </div>
        <div className="flex justify-center my-4">
          <CalorieRing consumed={totals.calories} target={targets.calories} />
        </div>
        <div className="grid grid-cols-1 gap-3 mt-2">
          <MacroBar label="Protein" consumed={totals.protein} target={targets.protein} color="protein" />
          <MacroBar label="Carbs" consumed={totals.carbs} target={targets.carbs} color="carbs" />
          <MacroBar label="Fat" consumed={totals.fat} target={targets.fat} color="fat" />
        </div>
      </section>

      {breakdown && useDynamic && (
        <section className="mt-4 bg-card border border-border rounded-2xl p-5 shadow-card">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-sm font-semibold flex items-center gap-1.5">
              <Info className="h-3.5 w-3.5 text-muted-foreground" /> How today's target is calculated
            </h2>
          </div>
          <dl className="text-sm space-y-1.5">
            <Row label="BMR (resting)" value={`${breakdown.bmr} kcal`} sub="Mifflin-St Jeor" />
            {breakdown.isFallback ? (
              <Row
                label="Activity (fallback)"
                value={`${breakdown.tdee - breakdown.bmr} kcal`}
                sub={`No steps or workouts logged — using ${profile?.activity_level ?? 'moderate'} multiplier`}
              />
            ) : (
              <>
                <Row
                  label="Steps burn"
                  value={`+${breakdown.stepsKcal} kcal`}
                  sub={`${breakdown.steps.toLocaleString()} steps × 0.04 × weight/70`}
                />
                <Row
                  label="Workout burn"
                  value={`+${breakdown.workoutKcal} kcal`}
                  sub={
                    breakdown.exerciseCount
                      ? `${breakdown.exerciseCount} exercise${breakdown.exerciseCount !== 1 ? 's' : ''}, ${breakdown.totalVolume.toLocaleString()}kg volume`
                      : 'No workout logged'
                  }
                />
                <Row label="EPOC afterburn" value={`+${breakdown.epocKcal} kcal`} sub="Post-exercise metabolism boost" />
              </>
            )}
            <div className="border-t border-border my-1" />
            <Row label="TDEE" value={`${breakdown.tdee} kcal`} bold />
            <Row
              label="Goal adjustment"
              value={`${breakdown.goalAdjustment >= 0 ? '+' : ''}${breakdown.goalAdjustment} kcal`}
              sub={breakdown.goal === 'cut' ? 'Fat loss' : breakdown.goal === 'bulk' ? 'Muscle building' : 'Maintain'}
            />
            <div className="border-t border-border my-1" />
            <Row label="Daily target" value={`${breakdown.targets.calories} kcal`} bold accent />
            <div className="text-xs text-muted-foreground tabular-nums pt-1">
              Protein {breakdown.targets.protein}g · Carbs {breakdown.targets.carbs}g · Fat {breakdown.targets.fat}g
            </div>
            {breakdown.unmatched.length > 0 && (
              <div className="mt-3 text-xs p-2.5 rounded-lg bg-secondary text-muted-foreground">
                Tag muscle groups for: <b className="text-foreground">{breakdown.unmatched.join(', ')}</b> in the workout to refine the estimate.
              </div>
            )}
          </dl>
        </section>
      )}

      <div className="grid grid-cols-2 gap-3 mt-4">
        <Link to="/steps" className="bg-card border border-border rounded-2xl p-4 shadow-card hover:shadow-elevated transition-shadow">
          <div className="flex items-center gap-2 text-muted-foreground text-sm mb-2"><Footprints className="h-4 w-4" /> Steps</div>
          <div className="text-2xl font-bold tabular-nums">{stepCount.toLocaleString()}</div>
          <div className="text-xs text-muted-foreground mb-2 tabular-nums">/ {stepGoal.toLocaleString()}</div>
          <div className="h-1.5 rounded-full bg-secondary overflow-hidden">
            <div className="h-full bg-accent rounded-full" style={{ width: `${stepPct}%` }} />
          </div>
        </Link>

        <Link to="/workouts" className="bg-card border border-border rounded-2xl p-4 shadow-card hover:shadow-elevated transition-shadow">
          <div className="flex items-center gap-2 text-muted-foreground text-sm mb-2"><Dumbbell className="h-4 w-4" /> Workouts</div>
          <div className="text-2xl font-bold tabular-nums">{workouts.length}</div>
          <div className="text-xs text-muted-foreground mb-2">today</div>
          <div className="flex flex-wrap gap-1">
            {workouts.slice(0, 3).map((w: any) => (
              <span key={w.id} className="text-[10px] font-medium px-1.5 py-0.5 rounded bg-secondary truncate max-w-[80px]">
                {w.name || 'Workout'}
              </span>
            ))}
          </div>
        </Link>
      </div>

      {/* Recovery Score Section */}
      <div className="mt-4">
        <RecoveryIndicatorSection date={date} />
      </div>

      {/* Training Load Summary (one-liner, tap → Workouts > Load) */}
      <div className="mt-4">
        <TrainingLoadSummary />
      </div>


      {/* AI Coaching Section */}
      <div className="mt-4">
        <AICoaching
          foods={foods as any[]}
          workouts={workouts as any[]}
          steps={stepCount}
          targets={targets}
          tags={tags}
          recoveryScore={null}
          date={date}
        />
      </div>

      <div className="grid grid-cols-2 gap-3 mt-3">
        <Link to="/food" className="flex items-center justify-center gap-2 h-12 rounded-2xl bg-foreground text-background font-medium shadow-card active:scale-95 transition">
          <Plus className="h-4 w-4" /> Food
        </Link>
        <Link to="/workouts/new" className="flex items-center justify-center gap-2 h-12 rounded-2xl bg-accent text-accent-foreground font-semibold shadow-card active:scale-95 transition">
          <Plus className="h-4 w-4" /> Workout
        </Link>
      </div>

      {foods.length > 0 && (
        <Collapsible className="mt-6 group">
          <CollapsibleTrigger className="w-full flex items-center justify-between px-1 py-2">
            <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider">
              {date === today ? "Today's Food Log" : "Food Log"} ({foods.length} {foods.length === 1 ? 'item' : 'items'})
            </h2>
            <ChevronDown className="h-4 w-4 text-muted-foreground transition-transform duration-200 group-data-[state=open]:rotate-180" />
          </CollapsibleTrigger>
          <CollapsibleContent>
            <div className="space-y-4 mt-2">
              {(['breakfast','lunch','dinner','snacks','manual'] as const).map(meal => {
                const items = (foods as any[]).filter(f => f.meal === meal);
                if (items.length === 0) return null;
                const mt = sumMacros(items as any);
                return (
                  <div key={meal}>
                    <div className="flex items-baseline justify-between mb-1.5 px-1">
                      <h3 className="text-xs font-semibold capitalize tracking-wide">{meal}</h3>
                      <div className="text-[10px] text-muted-foreground tabular-nums">
                        {Math.round(mt.calories)} kcal · P{Math.round(mt.protein)} C{Math.round(mt.carbs)} F{Math.round(mt.fat)}
                      </div>
                    </div>
                    <div className="space-y-1.5">
                      {items.map((f: any) => (
                        <Link
                          key={f.id}
                          to="/food"
                          className="block bg-card border border-border rounded-xl p-3 active:scale-[0.99] transition"
                        >
                          <div className="flex items-center justify-between gap-3">
                            <div className="min-w-0 flex-1">
                              <div className="font-medium truncate text-sm">{f.name}</div>
                              <div className="text-[11px] text-muted-foreground tabular-nums">
                                {Number(f.servings)} × · P{Math.round(f.protein)} C{Math.round(f.carbs)} F{Math.round(f.fat)}
                              </div>
                            </div>
                            <div className="text-sm tabular-nums font-semibold shrink-0">{Math.round(f.calories)}<span className="text-[10px] text-muted-foreground font-normal ml-1">kcal</span></div>
                          </div>
                        </Link>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          </CollapsibleContent>
        </Collapsible>
      )}

      <DailyReport
        foods={foods as any[]}
        workouts={workouts as any[]}
        steps={stepCount}
        breakdown={breakdown}
        tags={tags}
      />

      <div className="h-8" />
    </div>
  );
}

function Row({ label, value, sub, bold, accent }: { label: string; value: string; sub?: string; bold?: boolean; accent?: boolean }) {
  return (
    <div className="flex items-start justify-between gap-3">
      <div className="min-w-0">
        <div className={`${bold ? 'font-semibold' : ''} ${accent ? 'text-accent-foreground' : ''}`}>{label}</div>
        {sub && <div className="text-xs text-muted-foreground">{sub}</div>}
      </div>
      <div className={`tabular-nums shrink-0 ${bold ? 'font-bold' : 'font-medium'}`}>{value}</div>
    </div>
  );
}

function RecoveryIndicatorSection({ date }: { date: string }) {
  const { data: recovery, isLoading } = useRecoveryScore(date);
  if (isLoading || !recovery) return null;
  return <RecoveryIndicator result={recovery} />;
}

function TrainingLoadSummary() {
  const { data: loads, isLoading } = useTrainingLoad();
  if (isLoading || !loads || loads.length === 0) return null;
  const high = loads.filter(l => l.status === 'high');
  const moderate = loads.filter(l => l.status === 'moderate');
  const under = loads.filter(l => l.status === 'undertrained');
  const parts: string[] = [];
  if (high.length) parts.push(`${MUSCLE_LABEL[high[0].muscle] || high[0].muscle}: high load`);
  if (moderate.length && parts.length < 2) parts.push(`${MUSCLE_LABEL[moderate[0].muscle] || moderate[0].muscle}: moderate`);
  if (under.length && parts.length < 2) parts.push(`${MUSCLE_LABEL[under[0].muscle] || under[0].muscle}: undertrained`);
  if (parts.length === 0) parts.push('All muscle groups recovered');
  return (
    <Link
      to="/workouts?view=load"
      className="flex items-center justify-between gap-3 bg-card border border-border rounded-2xl p-4 shadow-card active:scale-[0.99] transition hover:bg-secondary/60"
    >
      <div className="flex items-center gap-2 min-w-0">
        <TrendingUp className="h-4 w-4 text-orange-500 shrink-0" />
        <div className="min-w-0">
          <div className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Training load</div>
          <div className="text-sm font-medium truncate">{parts.join(' · ')}</div>
        </div>
      </div>
      <ChevronRight className="h-4 w-4 text-muted-foreground shrink-0" />
    </Link>
  );
}

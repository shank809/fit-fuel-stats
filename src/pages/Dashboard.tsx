import { Link } from 'react-router-dom';
import PageHeader from '@/components/PageHeader';
import CalorieRing from '@/components/CalorieRing';
import MacroBar from '@/components/MacroBar';
import { useProfile, getEffectiveTargets } from '@/hooks/useProfile';
import { useFoodLog, useStepsToday, useWorkoutsToday, sumMacros } from '@/hooks/useDailyData';
import { Utensils, Dumbbell, Footprints, Plus, Sparkles, Moon } from 'lucide-react';
import { cn } from '@/lib/utils';
import { todayISO } from '@/lib/macros';

function formatDate() {
  return new Date().toLocaleDateString(undefined, { weekday: 'long', month: 'short', day: 'numeric' });
}

export default function Dashboard() {
  const today = todayISO();
  const { data: profile } = useProfile();
  const { data: foods = [] } = useFoodLog(today);
  const { data: steps } = useStepsToday(today);
  const { data: workouts = [] } = useWorkoutsToday(today);

  const isTrainingDay = workouts.length > 0;
  const targets = getEffectiveTargets(profile, isTrainingDay);
  const totals = sumMacros(foods as any);
  const stepCount = steps?.steps ?? 0;
  const stepGoal = profile?.step_goal ?? 10000;
  const stepPct = Math.min(100, (stepCount / stepGoal) * 100);

  const needsSetup = !profile?.weight_kg || !profile?.height_cm || !profile?.age;

  return (
    <div className="px-5">
      <PageHeader
        title={profile?.display_name ? `Hi, ${profile.display_name}` : 'Today'}
        subtitle={formatDate()}
      />

      {needsSetup && (
        <Link to="/settings" className="block mb-4 p-4 rounded-2xl bg-gradient-hero text-accent-foreground shadow-card">
          <div className="flex items-center gap-3">
            <Sparkles className="h-5 w-5 shrink-0" />
            <div className="text-sm font-medium">Set your stats to get personal macro targets →</div>
          </div>
        </Link>
      )}

      <section className="bg-card border border-border rounded-3xl p-6 shadow-card">
        <div className="flex items-center justify-between mb-1">
          <div className="text-sm font-medium text-muted-foreground">Calories</div>
          <div className={cn(
            'text-xs font-semibold px-2.5 py-1 rounded-full inline-flex items-center gap-1',
            isTrainingDay ? 'bg-accent text-accent-foreground' : 'bg-secondary text-muted-foreground'
          )}>
            {isTrainingDay ? <><Dumbbell className="h-3 w-3" /> Training day</> : <><Moon className="h-3 w-3" /> Rest day</>}
          </div>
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

      <div className="grid grid-cols-2 gap-3 mt-3">
        <Link to="/food" className="flex items-center justify-center gap-2 h-12 rounded-2xl bg-foreground text-background font-medium shadow-card active:scale-95 transition">
          <Plus className="h-4 w-4" /> Food
        </Link>
        <Link to="/workouts/new" className="flex items-center justify-center gap-2 h-12 rounded-2xl bg-accent text-accent-foreground font-semibold shadow-card active:scale-95 transition">
          <Plus className="h-4 w-4" /> Workout
        </Link>
      </div>

      {foods.length > 0 && (
        <section className="mt-6">
          <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider mb-2">Eaten today</h2>
          <div className="space-y-2">
            {foods.map((f: any) => (
              <div key={f.id} className="bg-card border border-border rounded-xl p-3 flex items-center justify-between">
                <div className="min-w-0">
                  <div className="font-medium truncate">{f.name}</div>
                  <div className="text-xs text-muted-foreground capitalize">{f.meal} · {Number(f.servings)} serving{Number(f.servings) !== 1 ? 's' : ''}</div>
                </div>
                <div className="text-sm tabular-nums font-semibold">{Math.round(f.calories)} kcal</div>
              </div>
            ))}
          </div>
        </section>
      )}

      <div className="h-8" />
    </div>
  );
}

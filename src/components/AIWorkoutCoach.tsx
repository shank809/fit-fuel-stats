import { useMemo, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import {
  Sparkles, Loader as Loader2, CircleAlert as AlertCircle, RefreshCw, Trash2, Plus,
  Check, Dumbbell, Trophy,
} from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import { useHasNvidiaKey } from '@/hooks/useNvidiaKey';
import { useProfile } from '@/hooks/useProfile';
import { useRecoveryScore } from '@/hooks/useRecovery';
import { useWorkoutAnalysis, COACH_MUSCLES, type MuscleStat } from '@/hooks/useWorkoutAnalysis';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';
import { toast } from 'sonner';
import { MUSCLE_LABEL, todayISO, type MuscleGroup } from '@/lib/macros';
import { parseEquipment, equipmentPayload, isEquipmentEmpty } from '@/lib/equipment';

const BODY_FEEL = ['Fresh and ready', 'Good, slight fatigue', 'Tired but manageable', 'Very fatigued'];
const FOCUS = ['Heavy compound', 'Mix compound and isolation', 'Pump and volume', 'Quick session'];
const AVOID = ['Lower back', 'Knees', 'Shoulders', 'Elbows', 'None'];

interface PlanItem {
  id: string;
  exercise: string;
  sets: number;
  reps: number;
  weight: number;
  why: string;
}

interface SessionSet {
  id: string;
  exercise: string;
  setNumber: number;
  weight: string;
  reps: string;
  done: boolean;
}

type Phase = 'setup' | 'plan' | 'session' | 'feedback';

function uid() {
  return Math.random().toString(36).slice(2, 10);
}

export function parsePlan(text: string): { items: PlanItem[]; success: string } {
  // Preferred path: the model returns raw JSON.
  const jsonMatch = text.match(/\{[\s\S]*\}/);
  if (jsonMatch) {
    try {
      const obj = JSON.parse(jsonMatch[0]);
      const list = Array.isArray(obj?.exercises) ? obj.exercises : [];
      const items: PlanItem[] = list
        .map((e: any) => ({
          id: uid(),
          exercise: String(e?.exercise ?? e?.name ?? '').trim(),
          sets: Math.max(1, Math.min(12, Number(e?.sets) || 3)),
          reps: Math.max(1, Number(e?.reps) || 10),
          weight: Number(e?.weight) || 0,
          why: String(e?.why ?? e?.reason ?? '').trim(),
        }))
        .filter((e: PlanItem) => e.exercise.length > 0);
      if (items.length) return { items, success: String(obj?.success ?? '').trim() };
    } catch {
      // fall through to text parsing
    }
  }

  const lines = text.split('\n').map(l => l.replace(/\*\*/g, '').trim()).filter(Boolean);

  const items: PlanItem[] = [];
  let success = '';
  let pendingName = '';

  const setRe = /(\d+)\s*(?:sets?)?\s*[x×]\s*(\d+)(?:\s*-\s*(\d+))?\s*(?:reps?)?\s*(?:[—–\-:]|at)?\s*([\d.]+)?\s*(kg|bodyweight|bw)?/i;

  for (const raw of lines) {
    const line = raw.replace(/^[-•*\d]+[.)]?\s*/, '').trim();
    if (/^why[:\-]/i.test(line)) {
      if (items.length) items[items.length - 1].why = line.replace(/^why[:\-]\s*/i, '');
      continue;
    }
    const m = line.match(setRe);
    if (m && /[x×]/i.test(line)) {
      const sets = parseInt(m[1]);
      const reps = parseInt(m[2]);
      const weight = m[4] ? Number(m[4]) : 0;
      const name = pendingName || `Exercise ${items.length + 1}`;
      if (sets > 0 && sets <= 12 && reps > 0) {
        items.push({ id: uid(), exercise: name, sets, reps, weight, why: '' });
        pendingName = '';
        continue;
      }
    }
    if (/^(success|today success|what success)/i.test(line)) {
      success = line.replace(/^[^:]*:\s*/, '');
      continue;
    }
    if (line.length < 60 && !/\.$/.test(line)) {
      pendingName = line.replace(/[:.]$/, '');
    } else if (items.length >= 1) {
      success = success || line;
    }
  }
  return { items, success };
}

function parseFeedback(text: string) {
  const grab = (key: string) => {
    const re = new RegExp(`${key}\\s*[:\\-]\\s*(.+)`, 'i');
    const m = text.replace(/\*\*/g, '').match(re);
    return m ? m[1].trim() : '';
  };
  return {
    volume: grab('VOLUME'),
    bests: grab('BESTS'),
    next: grab('NEXT'),
    rest: grab('REST'),
    raw: text,
  };
}

export default function AIWorkoutCoach() {
  const { user } = useAuth();
  const qc = useQueryClient();
  const { data: profile } = useProfile();
  const today = todayISO();
  const { data: analysis, isLoading } = useWorkoutAnalysis();
  const { data: recovery } = useRecoveryScore(today);

  const [phase, setPhase] = useState<Phase>('setup');
  const [override, setOverride] = useState<MuscleGroup | null>(null);
  const [bodyFeel, setBodyFeel] = useState(BODY_FEEL[0]);
  const [focus, setFocus] = useState(FOCUS[1]);
  const [avoid, setAvoid] = useState<string[]>(['None']);
  const [plan, setPlan] = useState<PlanItem[]>([]);
  const [successLine, setSuccessLine] = useState('');
  const [sessionSets, setSessionSets] = useState<SessionSet[]>([]);
  const [feedback, setFeedback] = useState<ReturnType<typeof parseFeedback> | null>(null);

  const { data: hasKey } = useHasNvidiaKey();
  const nvidiaKey = hasKey ? 'stored' : '';
  const equipment = useMemo(() => parseEquipment((profile as any)?.equipment), [profile]);
  const noEquipment = !!profile && isEquipmentEmpty(equipment);

  const target: MuscleStat | null = useMemo(() => {
    if (!analysis) return null;
    if (override) return analysis.muscles[override] ?? null;
    return analysis.recommended;
  }, [analysis, override]);

  function toggleAvoid(a: string) {
    if (a === 'None') { setAvoid(['None']); return; }
    setAvoid(prev => {
      const next = prev.filter(p => p !== 'None');
      return next.includes(a) ? (next.filter(p => p !== a).length ? next.filter(p => p !== a) : ['None']) : [...next, a];
    });
  }

  const buildPayload = () => {
    if (!analysis || !target) return null;
    const relevant = analysis.exercises.filter(e => e.muscle === target.muscle);
    return {
      feature: 'workout_coach',
      ...equipmentPayload(equipment),
      goal: profile?.goal ?? 'maintain',
      bodyweight_kg: profile?.weight_kg ?? null,
      target_muscle: MUSCLE_LABEL[target.muscle],
      body_feel: bodyFeel,
      session_focus: focus,
      areas_to_avoid: avoid,
      recovery_score: recovery?.score ?? null,
      last_session_this_muscle: target.lastSession
        ? {
            date: target.lastSession.date,
            exercises: target.lastSession.exercises.map(e => ({
              exercise: e.exercise,
              sets: e.sets.map(s => `${s.weight ?? 0}kg x ${s.reps ?? 0}`),
            })),
          }
        : null,
      best_sets_per_exercise: relevant.map(e => ({
        exercise: e.exercise, best: `${e.bestWeight}kg x ${e.bestReps}`,
      })),
      weekly_volume_per_muscle: Object.fromEntries(
        COACH_MUSCLES.map(m => [MUSCLE_LABEL[m], analysis.muscles[m].setsLast7]),
      ),
      chronic_volume_per_muscle: Object.fromEntries(
        COACH_MUSCLES.map(m => [MUSCLE_LABEL[m], analysis.muscles[m].weeklyChronic]),
      ),
      progression_history: relevant.map(e => ({
        exercise: e.exercise,
        sessions: e.sessions.map(s => ({
          date: s.date,
          sets: s.sets.map(x => `${x.weight ?? 0}kg x ${x.reps ?? 0}`),
        })),
      })),
    };
  };

  const generate = useMutation({
    mutationFn: async () => {
      if (!nvidiaKey) throw new Error('Add your NVIDIA API key in Settings to enable the AI coach');
      const payload = buildPayload();
      if (!payload) throw new Error('Not enough workout data yet — log a session first');
      const { data, error } = await supabase.functions.invoke('nvidia-coaching', {
        body: { ...payload },
      });
      if (error) throw new Error(error.message || 'Coach request failed');
      if (data?.error) throw new Error(data.error);
      const parsed = parsePlan(data?.content || '');
      if (!parsed.items.length) throw new Error('Coach reply could not be read — try regenerating');
      return parsed;
    },
    onSuccess: ({ items, success }) => {
      setPlan(items);
      setSuccessLine(success);
      setPhase('plan');
    },
    onError: (e: any) => toast.error(e.message),
  });

  function startSession() {
    const rows: SessionSet[] = [];
    plan.forEach(p => {
      for (let i = 0; i < p.sets; i++) {
        rows.push({
          id: uid(), exercise: p.exercise, setNumber: i + 1,
          weight: p.weight ? String(p.weight) : '', reps: p.reps ? String(p.reps) : '', done: false,
        });
      }
    });
    setSessionSets(rows);
    setPhase('session');
  }

  const finish = useMutation({
    mutationFn: async (rows: SessionSet[]) => {
      const completed = rows.filter(r => r.done);
      const { data: w, error } = await supabase.from('workouts').insert({
        user_id: user!.id,
        log_date: today,
        name: target ? `${MUSCLE_LABEL[target.muscle]} (AI Coach)` : 'AI Coach session',
        notes: successLine || null,
      }).select('id').single();
      if (error) throw error;

      const perExercise = new Map<string, number>();
      const setRows = completed.map(r => {
        const n = (perExercise.get(r.exercise) ?? 0) + 1;
        perExercise.set(r.exercise, n);
        return {
          workout_id: w.id, user_id: user!.id, exercise: r.exercise, set_number: n,
          reps: r.reps ? parseInt(r.reps) : null,
          weight_kg: r.weight ? Number(r.weight) : null,
        };
      });
      if (setRows.length) {
        const { error: e2 } = await supabase.from('workout_sets').insert(setRows);
        if (e2) throw e2;
      }

      qc.invalidateQueries({ queryKey: ['workouts_all'] });
      qc.invalidateQueries({ queryKey: ['workouts'] });
      qc.invalidateQueries({ queryKey: ['workout_analysis'] });
      qc.invalidateQueries({ queryKey: ['training_load'] });

      if (!nvidiaKey || !analysis || !target) return null;
      const todayVolume = completed.reduce((s, r) => s + (Number(r.weight) || 0) * (Number(r.reps) || 0), 0);
      const lastVolume = (target.lastSession?.exercises ?? []).reduce(
        (s, e) => s + e.sets.reduce((x, st) => x + (Number(st.weight) || 0) * (Number(st.reps) || 0), 0), 0);
      const bests = analysis.exercises
        .filter(e => completed.some(c => c.exercise.toLowerCase() === e.exercise.toLowerCase()))
        .map(e => ({ exercise: e.exercise, previous_best: `${e.bestWeight}kg x ${e.bestReps}` }));

      const { data: fb } = await supabase.functions.invoke('nvidia-coaching', {
        body: {
          feature: 'workout_feedback',
          target_muscle: MUSCLE_LABEL[target.muscle],
          goal: profile?.goal ?? 'maintain',
          body_feel: bodyFeel,
          completed_sets: completed.map(r => ({ exercise: r.exercise, weight_kg: r.weight, reps: r.reps })),
          today_volume_kg: Math.round(todayVolume),
          last_session_volume_kg: Math.round(lastVolume),
          previous_bests: bests,
          weekly_sets_this_muscle: target.setsLast7,
          chronic_weekly_sets_this_muscle: target.weeklyChronic,
        },
      });
      if (fb?.error) throw new Error(fb.error);
      return fb?.content ? parseFeedback(fb.content) : null;
    },
    onSuccess: (fb) => {
      setFeedback(fb);
      setPhase('feedback');
      toast.success('Session saved');
    },
    onError: (e: any) => toast.error(e.message),
  });

  function markDone(id: string) {
    const next = sessionSets.map(r => (r.id === id ? { ...r, done: !r.done } : r));
    setSessionSets(next);
    if (next.length && next.every(r => r.done) && !finish.isPending) finish.mutate(next);
  }

  if (isLoading) return <div className="text-muted-foreground text-sm py-12 text-center">Loading history…</div>;

  if (!nvidiaKey) {
    return (
      <div className="bg-card border border-border rounded-2xl p-5 shadow-card text-center">
        <AlertCircle className="h-8 w-8 mx-auto mb-3 text-muted-foreground" />
        <p className="text-sm text-muted-foreground mb-3">Add your NVIDIA API key to unlock the AI Workout Coach.</p>
        <Link to="/settings"><Button variant="secondary">Open Settings</Button></Link>
      </div>
    );
  }

  if (noEquipment) {
    return (
      <div className="bg-card border border-border rounded-2xl p-5 shadow-card text-center">
        <Dumbbell className="h-8 w-8 mx-auto mb-3 text-muted-foreground" />
        <p className="text-sm text-muted-foreground mb-3">
          Add your equipment in Settings first so the AI can give accurate weight suggestions
        </p>
        <Link to="/settings"><Button>Go to Settings</Button></Link>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {phase === 'setup' && (
        <>
          {/* Recommendation */}
          <div className="bg-card border border-border rounded-2xl p-4 shadow-card">
            <div className="text-[10px] uppercase tracking-wider text-muted-foreground mb-1">Recommended</div>
            {target ? (
              <>
                <div className="font-semibold text-lg">{MUSCLE_LABEL[target.muscle]}</div>
                <p className="text-xs text-muted-foreground mt-0.5">
                  {target.daysSince === null
                    ? 'not trained in the last 8 weeks'
                    : `last trained ${target.daysSince} day${target.daysSince === 1 ? '' : 's'} ago`}
                  {' · '}{target.setsLast7} sets this week vs {target.weeklyChronic} typical
                </p>
              </>
            ) : (
              <p className="text-sm text-muted-foreground">Log a workout to get a recommendation.</p>
            )}
            <div className="grid grid-cols-4 gap-1.5 mt-3">
              {COACH_MUSCLES.map(m => {
                const notReady = analysis?.notReady.includes(m);
                const active = target?.muscle === m;
                return (
                  <button
                    key={m}
                    onClick={() => setOverride(m)}
                    className={cn(
                      'rounded-lg py-2 text-[11px] font-medium border transition',
                      active ? 'bg-foreground text-background border-foreground' : 'bg-secondary border-transparent',
                      !active && notReady && 'text-muted-foreground/60',
                    )}
                  >
                    {MUSCLE_LABEL[m]}
                    {notReady && <span className="block text-[9px]">not ready</span>}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Quick check in */}
          <QuestionBlock label="How does your body feel today?" options={BODY_FEEL} value={[bodyFeel]} onSelect={setBodyFeel} />
          <QuestionBlock label="Session focus?" options={FOCUS} value={[focus]} onSelect={setFocus} />
          <QuestionBlock label="Any areas to avoid?" options={AVOID} value={avoid} onSelect={toggleAvoid} />

          <Button className="w-full h-12" disabled={!target || generate.isPending} onClick={() => generate.mutate()}>
            {generate.isPending ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Sparkles className="h-4 w-4 mr-2" />}
            Generate Today's Plan
          </Button>
        </>
      )}

      {phase === 'plan' && (
        <>
          <div className="text-xs text-muted-foreground">
            {target && `${MUSCLE_LABEL[target.muscle]} · ${bodyFeel} · ${focus}`}
          </div>
          {plan.map((p, i) => (
            <div key={p.id} className="bg-card border border-border rounded-2xl p-3 shadow-card space-y-2">
              <div className="flex items-center gap-2">
                <Input value={p.exercise} className="font-medium"
                  onChange={e => setPlan(pl => pl.map((x, ix) => ix === i ? { ...x, exercise: e.target.value } : x))} />
                <button onClick={() => setPlan(pl => pl.filter((_, ix) => ix !== i))}
                  className="p-2 text-muted-foreground hover:text-destructive" aria-label="Remove">
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
              <div className="grid grid-cols-3 gap-2">
                <LabeledInput label="Sets" value={String(p.sets)} onChange={v => setPlan(pl => pl.map((x, ix) => ix === i ? { ...x, sets: parseInt(v) || 0 } : x))} />
                <LabeledInput label="Reps" value={String(p.reps)} onChange={v => setPlan(pl => pl.map((x, ix) => ix === i ? { ...x, reps: parseInt(v) || 0 } : x))} />
                <LabeledInput label="kg" value={String(p.weight)} onChange={v => setPlan(pl => pl.map((x, ix) => ix === i ? { ...x, weight: Number(v) || 0 } : x))} />
              </div>
              {p.why && <p className="text-[11px] text-muted-foreground leading-snug">{p.why}</p>}
            </div>
          ))}
          <Button variant="secondary" className="w-full"
            onClick={() => setPlan(pl => [...pl, { id: uid(), exercise: '', sets: 3, reps: 10, weight: 0, why: '' }])}>
            <Plus className="h-4 w-4 mr-1" /> Add exercise
          </Button>
          {successLine && (
            <div className="bg-secondary rounded-xl p-3 text-xs">
              <span className="font-semibold">Success today: </span>{successLine}
            </div>
          )}
          <div className="grid grid-cols-2 gap-2">
            <Button className="h-12" onClick={startSession} disabled={!plan.length}>
              <Dumbbell className="h-4 w-4 mr-2" /> Start Session
            </Button>
            <Button variant="secondary" className="h-12" onClick={() => generate.mutate()} disabled={generate.isPending}>
              {generate.isPending ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <RefreshCw className="h-4 w-4 mr-2" />}
              Regenerate
            </Button>
          </div>
        </>
      )}

      {phase === 'session' && (
        <>
          <div className="flex items-center justify-between">
            <span className="text-sm font-semibold">
              {sessionSets.filter(s => s.done).length} / {sessionSets.length} sets done
            </span>
            <Button variant="ghost" size="sm" onClick={() => setPhase('plan')}>Back to plan</Button>
          </div>
          {Array.from(new Set(sessionSets.map(s => s.exercise))).map(ex => (
            <div key={ex} className="bg-card border border-border rounded-2xl p-3 shadow-card">
              <div className="font-medium text-sm mb-2">{ex || 'Exercise'}</div>
              <div className="space-y-1.5">
                {sessionSets.filter(s => s.exercise === ex).map(s => (
                  <div key={s.id} className="grid grid-cols-[24px_1fr_1fr_auto] gap-2 items-center">
                    <span className="text-xs text-muted-foreground tabular-nums">{s.setNumber}</span>
                    <Input inputMode="decimal" placeholder="kg" value={s.weight} className="h-9"
                      onChange={e => setSessionSets(rs => rs.map(r => r.id === s.id ? { ...r, weight: e.target.value } : r))} />
                    <Input inputMode="numeric" placeholder="reps" value={s.reps} className="h-9"
                      onChange={e => setSessionSets(rs => rs.map(r => r.id === s.id ? { ...r, reps: e.target.value } : r))} />
                    <button onClick={() => markDone(s.id)}
                      className={cn('h-9 w-9 rounded-lg flex items-center justify-center border transition',
                        s.done ? 'bg-foreground text-background border-foreground' : 'bg-secondary border-transparent text-muted-foreground')}
                      aria-label="Mark set complete">
                      <Check className="h-4 w-4" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          ))}
          <Button className="w-full h-12" disabled={finish.isPending || !sessionSets.some(s => s.done)}
            onClick={() => finish.mutate(sessionSets)}>
            {finish.isPending && <Loader2 className="h-4 w-4 mr-2 animate-spin" />} Finish & save session
          </Button>
        </>
      )}

      {phase === 'feedback' && (
        <>
          <div className="bg-card border border-border rounded-2xl p-4 shadow-card space-y-3">
            <div className="flex items-center gap-2">
              <Trophy className="h-4 w-4 text-accent" />
              <span className="font-semibold text-sm">Session complete</span>
            </div>
            {feedback ? (
              <div className="space-y-2 text-sm">
                {feedback.volume && <FeedbackRow label="Volume" text={feedback.volume} />}
                {feedback.bests && <FeedbackRow label="Personal bests" text={feedback.bests} />}
                {feedback.next && <FeedbackRow label="Next session" text={feedback.next} />}
                {feedback.rest && <FeedbackRow label="Rest" text={feedback.rest} />}
                {!feedback.volume && !feedback.next && (
                  <p className="text-sm whitespace-pre-line">{feedback.raw}</p>
                )}
              </div>
            ) : (
              <p className="text-sm text-muted-foreground">Workout saved. No coach feedback available.</p>
            )}
          </div>
          <Button variant="secondary" className="w-full" onClick={() => {
            setPhase('setup'); setPlan([]); setSessionSets([]); setFeedback(null); setOverride(null);
          }}>Done</Button>
        </>
      )}
    </div>
  );
}

function FeedbackRow({ label, text }: { label: string; text: string }) {
  return (
    <div>
      <div className="text-[10px] uppercase tracking-wider text-muted-foreground">{label}</div>
      <p className="text-sm leading-snug">{text}</p>
    </div>
  );
}

function LabeledInput({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  return (
    <div>
      <div className="text-[10px] uppercase tracking-wider text-muted-foreground mb-1">{label}</div>
      <Input inputMode="decimal" value={value} className="h-9" onChange={e => onChange(e.target.value)} />
    </div>
  );
}

function QuestionBlock({ label, options, value, onSelect }: {
  label: string; options: string[]; value: string[]; onSelect: (v: string) => void;
}) {
  return (
    <div className="bg-card border border-border rounded-2xl p-3 shadow-card">
      <div className="text-xs font-semibold mb-2">{label}</div>
      <div className="flex flex-wrap gap-1.5">
        {options.map(o => (
          <button key={o} onClick={() => onSelect(o)}
            className={cn('px-3 py-2 rounded-lg text-xs font-medium border transition',
              value.includes(o) ? 'bg-foreground text-background border-foreground' : 'bg-secondary border-transparent')}>
            {o}
          </button>
        ))}
      </div>
    </div>
  );
}

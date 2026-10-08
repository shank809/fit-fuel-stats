import { useState, useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';

import PageHeader from '@/components/PageHeader';
import DayStrip from '@/components/DayStrip';
import { DateBanner } from '@/components/DateBanner';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';
import { useAuth } from '@/hooks/useAuth';
import { supabase } from '@/integrations/supabase/client';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { todayISO, resolveMuscleGroup, MUSCLE_LABEL, type MuscleGroup } from '@/lib/macros';
import { useExerciseTags, useTagExercise } from '@/hooks/useExerciseTags';
import ExerciseAutocomplete from '@/components/ExerciseAutocomplete';
import { MUSCLE_TAG_CLASS, muscleLabel, type ExerciseRow } from '@/lib/exerciseDb';
import { useDate } from '@/contexts/DateContext';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { toast } from 'sonner';
import { Plus, Trash2, Loader as Loader2, ClipboardPaste, Tag } from 'lucide-react';

interface ExerciseDraft {
  exercise: string;
  sets: { reps?: string; weight?: string; duration?: string }[];
  info?: Pick<ExerciseRow, 'primary_muscles' | 'secondary_muscles'>;
}

export default function NewWorkout() {
  const nav = useNavigate();
  const { user } = useAuth();
  const qc = useQueryClient();
  const [params] = useSearchParams();
  const editId = params.get('edit');
  const { selectedDate: contextDate, setSelectedDate: setContextDate, resetToToday } = useDate();
  const [date, setDate] = useState<string>(contextDate);
  const [name, setName] = useState('');
  const [duration, setDuration] = useState('');
  const [notes, setNotes] = useState('');
  const [exs, setExs] = useState<ExerciseDraft[]>([{ exercise: '', sets: [{ reps: '', weight: '' }] }]);
  const [pasted, setPasted] = useState('');
  const { data: tags = {} } = useExerciseTags();
  const tagMutation = useTagExercise();

  const { data: existing } = useQuery({
    queryKey: ['workout_edit', editId],
    enabled: !!editId && !!user,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('workouts')
        .select('*, workout_sets(*)')
        .eq('id', editId!)
        .single();
      if (error) throw error;
      return data as any;
    },
  });

  useEffect(() => {
    if (!existing) return;
    setDate(existing.log_date);
    setName(existing.name ?? '');
    setDuration(existing.duration_min ? String(existing.duration_min) : '');
    setNotes(existing.notes ?? '');
    const grouped = new Map<string, ExerciseDraft>();
    for (const s of [...(existing.workout_sets ?? [])].sort((a: any, b: any) => a.set_number - b.set_number)) {
      if (!grouped.has(s.exercise)) grouped.set(s.exercise, { exercise: s.exercise, sets: [] });
      grouped.get(s.exercise)!.sets.push({
        reps: s.reps != null ? String(s.reps) : '',
        weight: s.weight_kg != null ? String(s.weight_kg) : '',
        duration: s.duration_sec != null ? String(s.duration_sec) : '',
      });
    }
    const list = Array.from(grouped.values());
    setExs(list.length ? list : [{ exercise: '', sets: [{ reps: '', weight: '' }] }]);
  }, [existing]);

  function handleDateChange(d: string) {
    setDate(d);
    setContextDate(d);
  }


  const save = useMutation({
    mutationFn: async () => {
      let workoutId = editId;
      if (editId) {
        const { error } = await supabase.from('workouts').update({
          log_date: date,
          name: name || null,
          duration_min: duration ? Number(duration) : null,
          notes: notes || null,
        }).eq('id', editId);
        if (error) throw error;
        const { error: eDel } = await supabase.from('workout_sets').delete().eq('workout_id', editId);
        if (eDel) throw eDel;
      } else {
        const { data: w, error } = await supabase.from('workouts').insert({
          user_id: user!.id, log_date: date,
          name: name || null,
          duration_min: duration ? Number(duration) : null,
          notes: notes || null,
        }).select('id').single();
        if (error) throw error;
        workoutId = w.id;
      }
      const setsRows: any[] = [];
      exs.forEach(ex => {
        if (!ex.exercise.trim()) return;
        ex.sets.forEach((s, i) => {
          if (!s.reps && !s.weight && !s.duration) return;
          setsRows.push({
            workout_id: workoutId, user_id: user!.id, exercise: ex.exercise.trim(),
            set_number: i + 1,
            reps: s.reps ? parseInt(s.reps) : null,
            weight_kg: s.weight ? Number(s.weight) : null,
            duration_sec: s.duration ? parseInt(s.duration) : null,
          });
        });
      });
      if (setsRows.length) {
        const { error: e2 } = await supabase.from('workout_sets').insert(setsRows);
        if (e2) throw e2;
      }
    },
    onSuccess: () => {
      toast.success(editId ? 'Workout updated' : 'Workout saved');
      qc.invalidateQueries({ queryKey: ['workouts'] });
      qc.invalidateQueries({ queryKey: ['workouts_all'] });
      qc.invalidateQueries({ queryKey: ['workouts_calendar'] });
      qc.invalidateQueries({ queryKey: ['workout_analysis'] });
      nav('/workouts');
    },

    onError: (e: any) => toast.error(e.message),
  });

  function parsePasted() {
    // Hevy-like format parser
    // Common patterns:
    //   "Bench Press"
    //   "Set 1: 60 kg × 10"  or "1: 60 kg x 10"
    //   "60 kg × 10"
    const lines = pasted.split('\n').map(l => l.trim()).filter(Boolean);
    const result: ExerciseDraft[] = [];
    let cur: ExerciseDraft | null = null;
    const setRe = /(?:set\s*\d+\s*[:\-]\s*)?(?:(\d+(?:\.\d+)?)\s*(?:kg|lb|lbs)?\s*[x×]\s*(\d+))|(?:(\d+)\s*reps?)|(?:(\d+)\s*(?:s|sec|seconds))/i;
    let titleLine = '';
    for (const line of lines) {
      const m = line.match(setRe);
      if (m && cur) {
        cur.sets.push({
          weight: m[1] ?? '',
          reps: m[2] ?? m[3] ?? '',
          duration: m[4] ?? '',
        });
      } else if (m && !cur) {
        cur = { exercise: titleLine || 'Exercise', sets: [] };
        cur.sets.push({ weight: m[1] ?? '', reps: m[2] ?? m[3] ?? '', duration: m[4] ?? '' });
      } else {
        // treat as exercise name
        if (cur) result.push(cur);
        // strip leading bullets / numbers
        const cleaned = line.replace(/^[-•\d\.\)\s]+/, '').trim();
        cur = { exercise: cleaned || 'Exercise', sets: [] };
        titleLine = cleaned;
      }
    }
    if (cur) result.push(cur);
    if (!result.length) { toast.error('Couldn\'t parse — try manual'); return; }
    setExs(result.map(r => ({ exercise: r.exercise, sets: r.sets.length ? r.sets : [{ reps: '', weight: '' }] })));
    toast.success(`Parsed ${result.length} exercise${result.length !== 1 ? 's' : ''}`);
  }

  return (
    <div className="px-5 pb-8">
      <PageHeader title={editId ? 'Edit workout' : 'New workout'} back="/workouts" />

      <DayStrip date={date} onChange={handleDateChange} />
      <DateBanner date={date} onGoToToday={() => { handleDateChange(todayISO()); resetToToday(); }} />

      <Tabs defaultValue="manual">
        <TabsList className="grid grid-cols-2 w-full bg-secondary h-11 rounded-xl">
          <TabsTrigger value="manual" className="rounded-lg data-[state=active]:bg-card">Manual</TabsTrigger>
          <TabsTrigger value="paste" className="rounded-lg data-[state=active]:bg-card">Paste</TabsTrigger>
        </TabsList>

        <TabsContent value="paste" className="mt-4 space-y-3">
          <Textarea rows={8} placeholder={`Paste from Hevy (or similar)…\n\nBench Press\nSet 1: 60 kg × 10\nSet 2: 65 kg × 8\n\nSquat\n80 kg × 5`}
            value={pasted} onChange={e => setPasted(e.target.value)} />
          <Button onClick={parsePasted} variant="secondary" className="w-full"><ClipboardPaste className="h-4 w-4 mr-2" /> Parse</Button>
        </TabsContent>

        <TabsContent value="manual" className="mt-4" />
      </Tabs>

      <div className="space-y-4 mt-4">
        <div className="grid grid-cols-2 gap-3">
          <Input placeholder="Workout name (e.g. Push)" value={name} onChange={e => setName(e.target.value)} />
          <Input inputMode="numeric" placeholder="Duration (min)" value={duration} onChange={e => setDuration(e.target.value)} />
        </div>

        {exs.map((ex, ei) => (
          <div key={ei} className="bg-card border border-border rounded-2xl p-4 shadow-card space-y-2">
            <div className="flex items-center gap-2">
              <ExerciseAutocomplete
                value={ex.exercise}
                className="font-medium"
                onChange={(name) => { const c = [...exs]; if (c[ei].exercise !== name) c[ei].info = undefined; c[ei].exercise = name; setExs(c); }}
                onPick={(name, group, row) => {
                  const c = [...exs]; c[ei].exercise = name;
                  c[ei].info = row ? { primary_muscles: row.primary_muscles, secondary_muscles: row.secondary_muscles } : undefined;
                  setExs(c);
                  tagMutation.mutate({ name, group });
                }}
              />
              <button onClick={() => setExs(exs.filter((_, i) => i !== ei))} className="p-2 text-muted-foreground hover:text-danger" aria-label="Remove">
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
            {(() => {
              const g = ex.exercise.trim() ? resolveMuscleGroup(ex.exercise, tags) : null;
              return g ? (
                <span className={`inline-block text-[10px] px-1.5 py-0.5 rounded-md font-medium ${MUSCLE_TAG_CLASS[g]}`}>
                  {MUSCLE_LABEL[g]}
                </span>
              ) : null;
            })()}
            {ex.info && (ex.info.primary_muscles?.length ?? 0) > 0 && (
              <div className="text-[11px] text-muted-foreground space-y-0.5">
                <p><span className="font-medium text-foreground">Primary:</span> {(ex.info.primary_muscles ?? []).map(muscleLabel).join(', ')}</p>
                {(ex.info.secondary_muscles?.length ?? 0) > 0 && (
                  <p><span className="font-medium text-foreground">Secondary:</span> {(ex.info.secondary_muscles ?? []).map(muscleLabel).join(', ')}</p>
                )}
              </div>
            )}
            {ex.exercise.trim() && resolveMuscleGroup(ex.exercise, tags) === null && (
              <div className="flex items-center gap-2 p-2 rounded-lg bg-secondary text-xs">
                <Tag className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
                <span className="text-muted-foreground shrink-0">Muscle group?</span>
                <Select onValueChange={(v) => tagMutation.mutate({ name: ex.exercise, group: v as MuscleGroup })}>
                  <SelectTrigger className="h-8 text-xs"><SelectValue placeholder="Pick one" /></SelectTrigger>
                  <SelectContent>
                    {Object.entries(MUSCLE_LABEL).map(([k, l]) => (
                      <SelectItem key={k} value={k}>{l}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}
            <div className="space-y-1.5">
              {ex.sets.map((s, si) => (
                <div key={si} className="grid grid-cols-[28px_1fr_1fr_1fr_auto] gap-2 items-center text-sm">
                  <span className="text-muted-foreground tabular-nums">{si + 1}</span>
                  <Input inputMode="decimal" placeholder="kg" value={s.weight ?? ''} onChange={e => {
                    const c = [...exs]; c[ei].sets[si].weight = e.target.value; setExs(c);
                  }} className="h-9" />
                  <Input inputMode="numeric" placeholder="reps" value={s.reps ?? ''} onChange={e => {
                    const c = [...exs]; c[ei].sets[si].reps = e.target.value; setExs(c);
                  }} className="h-9" />
                  <Input inputMode="numeric" placeholder="sec" value={s.duration ?? ''} onChange={e => {
                    const c = [...exs]; c[ei].sets[si].duration = e.target.value; setExs(c);
                  }} className="h-9" />
                  <button onClick={() => {
                    const c = [...exs]; c[ei].sets = c[ei].sets.filter((_, i) => i !== si); setExs(c);
                  }} className="p-1 text-muted-foreground hover:text-danger">
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>
            <Button variant="ghost" size="sm" onClick={() => {
              const c = [...exs]; c[ei].sets.push({ reps: '', weight: '' }); setExs(c);
            }}><Plus className="h-3.5 w-3.5 mr-1" /> Add set</Button>
          </div>
        ))}

        <Button variant="secondary" className="w-full" onClick={() => setExs([...exs, { exercise: '', sets: [{ reps: '', weight: '' }] }])}>
          <Plus className="h-4 w-4 mr-1" /> Add exercise
        </Button>

        <Textarea placeholder="Notes (optional)" value={notes} onChange={e => setNotes(e.target.value)} />

        <Button onClick={() => save.mutate()} disabled={save.isPending} className="w-full h-12">
          {save.isPending && <Loader2 className="h-4 w-4 mr-2 animate-spin" />} {editId ? 'Update workout' : 'Save workout'}
        </Button>
      </div>
    </div>
  );
}

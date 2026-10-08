import { useState, useEffect } from 'react';
import PageHeader from '@/components/PageHeader';
import DayStrip from '@/components/DayStrip';
import { DateBanner } from '@/components/DateBanner';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogTitle, DialogTrigger, DialogHeader } from '@/components/ui/dialog';
import { Plus, Search, X, Loader as Loader2, Trash2, Sparkles, Bookmark, Copy, MoveVertical as MoreVertical, Pencil, BadgeCheck, Star, ChevronDown, ChevronRight, Bookmark as BookmarkIcon } from 'lucide-react';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger, DropdownMenuSeparator, DropdownMenuLabel } from '@/components/ui/dropdown-menu';
import { useAuth } from '@/hooks/useAuth';
import { supabase } from '@/integrations/supabase/client';
import { useQuery, useQueryClient, useMutation } from '@tanstack/react-query';
import { todayISO } from '@/lib/macros';
import { useFoodLog, useWorkoutsToday, sumMacros } from '@/hooks/useDailyData';
import { useDate } from '@/contexts/DateContext';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';
import { useProfile, getEffectiveTargets } from '@/hooks/useProfile';
import {
  composeLoggedAtIso,
  formatFoodLogTime,
  localTimeInputValueFromLoggedAt,
} from '@/lib/mealTiming';

type Meal = 'breakfast' | 'lunch' | 'dinner' | 'snacks' | 'manual';
const MEALS: Meal[] = ['breakfast', 'lunch', 'dinner', 'snacks', 'manual'];

interface FoodItem {
  id?: string;
  name: string;
  brand?: string | null;
  serving_label: string;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  source?: string;
  external_id?: string;
  is_favourite?: boolean;
}

function loggedAtSort(a: { logged_at?: string }, b: { logged_at?: string }) {
  const ta = a.logged_at ? new Date(a.logged_at).getTime() : 0;
  const tb = b.logged_at ? new Date(b.logged_at).getTime() : 0;
  return ta - tb;
}

export default function Food() {
  const [meal, setMeal] = useState<Meal>(currentMealGuess());
  const { selectedDate: date, setSelectedDate: setDate, resetToToday } = useDate();
  const { data: profile } = useProfile();
  const { data: foods = [] } = useFoodLog(date);
  const { data: dayWorkouts = [] } = useWorkoutsToday(date);
  const dailyProteinTarget = getEffectiveTargets(profile, dayWorkouts.length > 0).protein;
  const totals = sumMacros(foods as any);

  // Session-scoped meal times: once a time is chosen for a meal category, reuse it
  // for subsequent items in the same session. Reset when the selected date changes.
  const [sessionTimes, setSessionTimes] = useState<Partial<Record<Meal, string>>>({});
  useEffect(() => { setSessionTimes({}); }, [date]);
  const setSessionTime = (m: Meal, t: string) =>
    setSessionTimes(prev => ({ ...prev, [m]: t }));

  return (
    <div className="px-5 pb-8">
      <PageHeader title="Food" subtitle={date === todayISO() ? 'today' : new Date(date + 'T00:00:00').toLocaleDateString(undefined, { weekday: 'long', month: 'short', day: 'numeric' })} right={
        <div className="text-right">
          <div className="text-lg font-bold tabular-nums">{Math.round(totals.calories)}</div>
          <div className="text-[10px] text-muted-foreground uppercase tracking-wider">kcal</div>
        </div>
      } />

      <DayStrip date={date} onChange={setDate} />
      <DateBanner date={date} onGoToToday={resetToToday} />

      <Tabs value={meal} onValueChange={v => setMeal(v as Meal)}>
        <TabsList className="grid grid-cols-5 w-full bg-secondary rounded-xl h-11">
          {MEALS.map(m => (
            <TabsTrigger key={m} value={m} className="capitalize text-[11px] data-[state=active]:bg-card data-[state=active]:shadow-sm rounded-lg">
              {m}
            </TabsTrigger>
          ))}
        </TabsList>

        {MEALS.map(m => (
          <TabsContent key={m} value={m} className="mt-4 space-y-3">
            {m === 'manual' ? (
              <ManualEntrySection
                date={date}
                dailyProteinTarget={dailyProteinTarget}
                entries={(foods as any[]).filter(f => f.meal === 'manual').slice().sort(loggedAtSort)}
                sessionTime={sessionTimes.manual}
                onSessionTime={(t) => setSessionTime('manual', t)}
              />
            ) : (
              <MealSection
                meal={m}
                date={date}
                dailyProteinTarget={dailyProteinTarget}
                entries={(foods as any[]).filter(f => f.meal === m).slice().sort(loggedAtSort)}
                sessionTime={sessionTimes[m]}
                onSessionTime={(t) => setSessionTime(m, t)}
              />
            )}
          </TabsContent>
        ))}
      </Tabs>
    </div>
  );
}

function currentMealGuess(): Meal {
  const h = new Date().getHours();
  if (h < 11) return 'breakfast';
  if (h < 15) return 'lunch';
  if (h < 21) return 'dinner';
  return 'snacks';
}

function MealSection({ meal, date, entries, dailyProteinTarget, sessionTime, onSessionTime }: { meal: Meal; date: string; entries: any[]; dailyProteinTarget: number; sessionTime?: string; onSessionTime: (t: string) => void }) {
  const totals = sumMacros(entries);
  const qc = useQueryClient();
  const [editing, setEditing] = useState<any | null>(null);
  const [timeEdit, setTimeEdit] = useState<any | null>(null);
  const [sectionTimeOpen, setSectionTimeOpen] = useState(false);

  const del = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from('food_log').delete().eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['food_log'] });
      toast.success('Removed');
    },
  });

  const mealProtein = totals.protein;
  const proteinBarPct = Math.min(100, (mealProtein / Math.max(dailyProteinTarget, 1)) * 100);

  const pillTime = sessionTime
    ? formatFoodLogTime(composeLoggedAtIso(date, sessionTime))
    : (entries.length > 0 ? formatFoodLogTime(entries[0].logged_at) : '');

  return (
    <>
      <div className="mb-2 space-y-1.5">
        <div className="flex items-center gap-2">
          <span className="text-[10px] uppercase tracking-wider text-muted-foreground font-semibold shrink-0">Protein</span>
          <div className="flex-1 h-1.5 rounded-full bg-secondary overflow-hidden">
            <div
              className="h-full rounded-full bg-[hsl(var(--macro-protein))] transition-[width]"
              style={{ width: `${proteinBarPct}%` }}
            />
          </div>
          <span className="text-[10px] tabular-nums text-muted-foreground shrink-0">{Math.round(mealProtein)}g</span>
        </div>
        {(sessionTime || entries.length > 0) && pillTime && (
          <button
            type="button"
            onClick={() => setSectionTimeOpen(true)}
            className="inline-flex items-center gap-1.5 text-xs font-medium px-2.5 py-1 rounded-full bg-secondary hover:bg-secondary/70 text-foreground capitalize"
          >
            <span>{meal}</span>
            <span className="opacity-50">·</span>
            <span className="tabular-nums normal-case">{pillTime}</span>
            <Pencil className="h-3 w-3 opacity-60" />
          </button>
        )}
      </div>
      <div className="flex gap-2">
        <div className="flex-1"><AddFoodDialog meal={meal} date={date} sessionTime={sessionTime} onSessionTime={onSessionTime} /></div>
        <MealActionsMenu meal={meal} date={date} entries={entries} sessionTime={sessionTime} onSessionTime={onSessionTime} />
      </div>


      {entries.length === 0 ? (
        <div className="text-center py-10 text-muted-foreground text-sm">No {meal} logged yet.</div>
      ) : (
        <div className="space-y-2">
          {entries.map(f => {
            const t = formatFoodLogTime(f.logged_at);
            return (
            <div key={f.id} className="bg-card border border-border rounded-xl p-3 flex items-center justify-between gap-2">
              <div className="min-w-0 flex-1 flex items-start gap-2">
                <button type="button" onClick={() => setEditing(f)} className="min-w-0 flex-1 text-left">
                  <div className="font-medium truncate flex items-center gap-1.5 min-w-0">
                    <span className="truncate">{f.name}</span>
                    <Pencil className="h-3 w-3 text-muted-foreground opacity-60 shrink-0" />
                  </div>
                  <div className="text-xs text-muted-foreground tabular-nums">
                    {Number(f.servings)} × · {Math.round(f.calories)} kcal · P{Math.round(f.protein)} C{Math.round(f.carbs)} F{Math.round(f.fat)}
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => setTimeEdit(f)}
                  aria-label="Edit meal time"
                  className="shrink-0 text-sm font-medium tabular-nums text-muted-foreground hover:text-foreground underline decoration-dotted underline-offset-4 pt-0.5"
                >
                  {t || 'Set time'}
                </button>
              </div>
              <button type="button" onClick={() => del.mutate(f.id)} className="p-2 text-muted-foreground hover:text-danger shrink-0">
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          );})}
          <div className="text-right text-xs text-muted-foreground pt-2 tabular-nums">
            Meal total: <b className="text-foreground">{Math.round(totals.calories)}</b> kcal · P{Math.round(totals.protein)} C{Math.round(totals.carbs)} F{Math.round(totals.fat)}
          </div>
        </div>
      )}

      <EditEntryDialog entry={editing} onClose={() => setEditing(null)} />
      <LoggedAtTimeDialog entry={timeEdit} onClose={() => setTimeEdit(null)} />
      <SectionTimeDialog
        open={sectionTimeOpen}
        onClose={() => setSectionTimeOpen(false)}
        meal={meal}
        date={date}
        entries={entries}
        initialTime={sessionTime ?? (entries[0]?.logged_at ? localTimeInputValueFromLoggedAt(entries[0].logged_at) : nowHHmm())}
        onSaved={(t) => onSessionTime(t)}
      />
    </>
  );
}

function SectionTimeDialog({ open, onClose, meal, date, entries, initialTime, onSaved }: {
  open: boolean; onClose: () => void; meal: Meal; date: string; entries: any[]; initialTime: string; onSaved: (t: string) => void;
}) {
  const qc = useQueryClient();
  const [time, setTime] = useState(initialTime);
  useEffect(() => { if (open) setTime(initialTime); }, [open, initialTime]);

  const save = useMutation({
    mutationFn: async () => {
      const logged_at = composeLoggedAtIso(date, time);
      if (entries.length > 0) {
        const ids = entries.map(e => e.id);
        const { error } = await supabase.from('food_log').update({ logged_at }).in('id', ids);
        if (error) throw error;
      }
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['food_log'] });
      onSaved(time);
      toast.success(entries.length > 0 ? `Updated ${entries.length} item${entries.length === 1 ? '' : 's'}` : 'Time set');
      onClose();
    },
    onError: (e: any) => toast.error(e.message),
  });

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-sm">
        <DialogHeader><DialogTitle className="capitalize">{meal} time</DialogTitle></DialogHeader>
        <div className="space-y-4">
          <p className="text-xs text-muted-foreground leading-relaxed">
            Sets the time for the whole <span className="capitalize font-medium text-foreground">{meal}</span> section
            {entries.length > 0 && <> — all {entries.length} item{entries.length === 1 ? '' : 's'} will be updated</>}.
            New items added in this session will use this time too.
          </p>
          <div>
            <label htmlFor="section-time" className="text-xs font-medium text-muted-foreground">Time</label>
            <Input
              id="section-time"
              type="time"
              value={time}
              onChange={e => setTime(e.target.value)}
              className="h-12 mt-1.5 text-base tabular-nums"
            />
          </div>
          <Button className="w-full h-11 rounded-xl" onClick={() => save.mutate()} disabled={save.isPending}>
            {save.isPending && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
            Save
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function LoggedAtTimeDialog({ entry, onClose }: { entry: any | null; onClose: () => void }) {
  const qc = useQueryClient();
  const [time, setTime] = useState('12:00');
  useEffect(() => {
    if (entry) setTime(localTimeInputValueFromLoggedAt(entry.logged_at));
  }, [entry]);

  const save = useMutation({
    mutationFn: async () => {
      if (!entry) return;
      const logged_at = composeLoggedAtIso(entry.log_date, time);
      const { error } = await supabase.from('food_log').update({ logged_at }).eq('id', entry.id);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['food_log'] });
      toast.success('Time updated');
      onClose();
    },
    onError: (e: any) => toast.error(e.message),
  });

  return (
    <Dialog open={!!entry} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-sm">
        <DialogHeader><DialogTitle>Meal time</DialogTitle></DialogHeader>
        {entry && (
          <div className="space-y-4">
            <p className="text-xs text-muted-foreground leading-relaxed">
              When did you eat this on{' '}
              <span className="font-medium text-foreground">{new Date(entry.log_date + 'T12:00:00').toLocaleDateString(undefined, { weekday: 'long', month: 'short', day: 'numeric' })}</span>
              ? Adjust if you’re logging a past meal.
            </p>
            <div>
              <label htmlFor="food-log-time" className="text-xs font-medium text-muted-foreground">Time</label>
              <Input
                id="food-log-time"
                type="time"
                value={time}
                onChange={e => setTime(e.target.value)}
                className="h-12 mt-1.5 text-base tabular-nums"
              />
            </div>
            <Button className="w-full h-11 rounded-xl" onClick={() => save.mutate()} disabled={save.isPending}>
              {save.isPending && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
              Save
            </Button>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}

function EditEntryDialog({ entry, onClose }: { entry: any | null; onClose: () => void }) {
  const qc = useQueryClient();
  const [servings, setServings] = useState('1');
  const [name, setName] = useState('');
  useEffect(() => { if (entry) { setServings(String(entry.servings)); setName(entry.name); } }, [entry]);

  const save = useMutation({
    mutationFn: async () => {
      if (!entry) return;
      const s = Number(servings) || 1;
      const ratio = s / Number(entry.servings || 1);
      const { error } = await supabase.from('food_log').update({
        name,
        servings: s,
        calories: Number(entry.calories) * ratio,
        protein: Number(entry.protein) * ratio,
        carbs: Number(entry.carbs) * ratio,
        fat: Number(entry.fat) * ratio,
      }).eq('id', entry.id);
      if (error) throw error;
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['food_log'] }); toast.success('Updated'); onClose(); },
    onError: (e: any) => toast.error(e.message),
  });

  return (
    <Dialog open={!!entry} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-sm">
        <DialogHeader><DialogTitle>Edit entry</DialogTitle></DialogHeader>
        {entry && (
          <div className="space-y-3">
            <Input value={name} onChange={e => setName(e.target.value)} />
            <div>
              <label className="text-xs text-muted-foreground">Servings</label>
              <Input inputMode="decimal" value={servings} onChange={e => setServings(e.target.value)} className="h-12 text-lg text-center font-semibold" />
            </div>
            <div className="bg-secondary rounded-xl p-3 text-sm tabular-nums text-center">
              <b className="text-lg">{Math.round((Number(entry.calories) / Number(entry.servings || 1)) * (Number(servings) || 0))}</b> kcal
            </div>
            <Button onClick={() => save.mutate()} disabled={save.isPending} className="w-full h-11">Save</Button>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}

function MealActionsMenu({ meal, date, entries, sessionTime, onSessionTime }: { meal: Meal; date: string; entries: any[]; sessionTime?: string; onSessionTime: (t: string) => void }) {
  const { user } = useAuth();
  const qc = useQueryClient();
  const [presetDialog, setPresetDialog] = useState(false);
  const [copyDialog, setCopyDialog] = useState(false);
  const [presetName, setPresetName] = useState('');

  // Fetch all user presets (not filtered by meal - available for all sections)
  const { data: presets = [] } = useQuery({
    queryKey: ['meal_presets', user?.id],
    enabled: !!user,
    queryFn: async () => {
      const { data } = await supabase.from('meal_presets').select('*').eq('user_id', user!.id).order('created_at', { ascending: false });
      return data ?? [];
    },
  });

  const savePreset = useMutation({
    mutationFn: async () => {
      if (!presetName.trim() || entries.length === 0) throw new Error('Name + at least one item required');
      const items = entries.map(e => ({
        name: e.name, servings: Number(e.servings),
        calories: Number(e.calories), protein: Number(e.protein), carbs: Number(e.carbs), fat: Number(e.fat),
        food_id: e.food_id ?? null, notes: e.notes ?? null,
      }));
      // Store with source_meal for reference, but meal is nullable so it can be used anywhere
      const { error } = await supabase.from('meal_presets').insert({
        user_id: user!.id,
        name: presetName.trim(),
        meal: null, // Make available for all sections
        source_meal: meal, // Track where it was originally saved from
        items
      });
      if (error) throw error;
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['meal_presets'] }); setPresetDialog(false); setPresetName(''); toast.success('Preset saved'); },
    onError: (e: any) => toast.error(e.message),
  });

  const applyPreset = useMutation({
    mutationFn: async (preset: any) => {
      const effectiveTime = sessionTime ?? nowHHmm();
      const ts = composeLoggedAtIso(date, effectiveTime);
      const rows = (preset.items as any[]).map(it => ({
        user_id: user!.id, log_date: date, meal,
        food_id: it.food_id ?? null, name: it.name,
        servings: it.servings, calories: it.calories,
        protein: it.protein, carbs: it.carbs, fat: it.fat, notes: it.notes ?? null,
        logged_at: ts,
      }));
      const { error } = await supabase.from('food_log').insert(rows);
      if (error) throw error;
      return effectiveTime;
    },
    onSuccess: (effectiveTime) => {
      qc.invalidateQueries({ queryKey: ['food_log'] });
      if (!sessionTime) onSessionTime(effectiveTime);
      toast.success('Applied — tap the section time to adjust');
    },
    onError: (e: any) => toast.error(e.message),
  });

  const deletePreset = useMutation({
    mutationFn: async (id: string) => { const { error } = await supabase.from('meal_presets').delete().eq('id', id); if (error) throw error; },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['meal_presets'] }); toast.success('Preset deleted'); },
  });

  const copyFromDay = useMutation({
    mutationFn: async (fromDate: string) => {
      const { data, error } = await supabase.from('food_log').select('*').eq('user_id', user!.id).eq('log_date', fromDate).eq('meal', meal);
      if (error) throw error;
      if (!data || data.length === 0) throw new Error('Nothing to copy from that day');
      const effectiveTime = sessionTime ?? nowHHmm();
      const ts = composeLoggedAtIso(date, effectiveTime);
      const rows = data.map(e => ({
        user_id: user!.id, log_date: date, meal,
        food_id: e.food_id, name: e.name, servings: e.servings,
        calories: e.calories, protein: e.protein, carbs: e.carbs, fat: e.fat, notes: e.notes,
        logged_at: ts,
      }));
      const { error: e2 } = await supabase.from('food_log').insert(rows);
      if (e2) throw e2;
      return effectiveTime;
    },
    onSuccess: (effectiveTime) => {
      qc.invalidateQueries({ queryKey: ['food_log'] });
      if (!sessionTime) onSessionTime(effectiveTime);
      setCopyDialog(false);
      toast.success('Copied — tap the section time to adjust');
    },
    onError: (e: any) => toast.error(e.message),
  });

  const pastDays = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(date + 'T00:00:00');
    d.setDate(d.getDate() - (i + 1));
    return d.toISOString().slice(0, 10);
  });
  const dayLabel = (d: string) => {
    const today = new Date(date + 'T00:00:00');
    const target = new Date(d + 'T00:00:00');
    const diff = Math.round((today.getTime() - target.getTime()) / 86400000);
    if (diff === 1) return 'yesterday';
    return `${diff}d ago`;
  };

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="outline" className="h-12 px-3 rounded-2xl shrink-0"><MoreVertical className="h-4 w-4" /></Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-64 bg-popover">
          <DropdownMenuItem disabled={entries.length === 0} onClick={() => setPresetDialog(true)}>
            <Bookmark className="h-4 w-4 mr-2" /> Save this meal as preset
          </DropdownMenuItem>
          <DropdownMenuItem onClick={() => setCopyDialog(true)}>
            <Copy className="h-4 w-4 mr-2" /> Copy from past day
          </DropdownMenuItem>
          {presets.length > 0 && <DropdownMenuSeparator />}
          {presets.length > 0 && <DropdownMenuLabel className="text-[10px] uppercase tracking-wider text-muted-foreground">Apply preset</DropdownMenuLabel>}
          {presets.map((p: any) => (
            <DropdownMenuItem key={p.id} className="flex items-center justify-between gap-2" onSelect={(e) => { e.preventDefault(); applyPreset.mutate(p); }}>
              <span className="truncate flex-1">
                {p.name}
                {p.source_meal && <span className="text-xs text-muted-foreground ml-1">({p.source_meal})</span>}
                <span className="text-xs text-muted-foreground ml-1">({(p.items as any[]).length})</span>
              </span>
              <button onClick={(e) => { e.stopPropagation(); deletePreset.mutate(p.id); }} className="p-1 text-muted-foreground hover:text-destructive">
                <Trash2 className="h-3 w-3" />
              </button>
            </DropdownMenuItem>
          ))}
        </DropdownMenuContent>
      </DropdownMenu>

      <Dialog open={presetDialog} onOpenChange={setPresetDialog}>
        <DialogContent className="max-w-sm">
          <DialogHeader><DialogTitle>Save {meal} as preset</DialogTitle></DialogHeader>
          <div className="text-xs text-muted-foreground">Saves all {entries.length} items so you can re-apply to any day and tweak after.</div>
          <Input placeholder="e.g. Oats + nuts bowl" value={presetName} onChange={e => setPresetName(e.target.value)} autoFocus />
          <Button onClick={() => savePreset.mutate()} disabled={savePreset.isPending || !presetName.trim()} className="w-full h-11">Save preset</Button>
        </DialogContent>
      </Dialog>

      <Dialog open={copyDialog} onOpenChange={setCopyDialog}>
        <DialogContent className="max-w-sm">
          <DialogHeader><DialogTitle>Copy {meal} from…</DialogTitle></DialogHeader>
          <div className="space-y-1.5 max-h-80 overflow-y-auto">
            {pastDays.map(d => (
              <button key={d} onClick={() => copyFromDay.mutate(d)} className="w-full text-left p-3 rounded-xl bg-secondary hover:bg-secondary/70 flex items-center justify-between">
                <span className="text-sm font-medium">{new Date(d + 'T00:00:00').toLocaleDateString(undefined, { weekday: 'long', month: 'short', day: 'numeric' })}</span>
                <span className="text-xs text-muted-foreground">{dayLabel(d)}</span>
              </button>
            ))}
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}

function nowHHmm() {
  const d = new Date();
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

function AddFoodDialog({ meal, date, sessionTime, onSessionTime }: { meal: Meal; date: string; sessionTime?: string; onSessionTime: (t: string) => void }) {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState('');
  const [debouncedQ, setDebouncedQ] = useState('');
  const [picked, setPicked] = useState<FoodItem | null>(null);
  const [servings, setServings] = useState('1');
  const [notes, setNotes] = useState('');
  const [time, setTime] = useState<string>(sessionTime ?? nowHHmm());
  const { user } = useAuth();
  const qc = useQueryClient();

  // When a food gets picked, pre-fill the time field with the session time
  // (if one is already set for this meal) or the current wall-clock time.
  useEffect(() => {
    if (picked) setTime(sessionTime ?? nowHHmm());
  }, [picked, sessionTime]);


  useEffect(() => { const t = setTimeout(() => setDebouncedQ(q), 300); return () => clearTimeout(t); }, [q]);

  // Fetch user's personal food library
  const { data: userFoods = [] } = useQuery({
    queryKey: ['user_foods', user?.id],
    enabled: open && !!user,
    queryFn: async () => {
      const { data } = await supabase.from('user_foods').select('*').eq('user_id', user!.id).order('times_used', { ascending: false }).limit(300);
      return (data ?? []) as FoodItem[];
    },
  });

  const { data: presets = [] } = useQuery({
    queryKey: ['meal_presets', user?.id],
    enabled: open && !!user,
    queryFn: async () => {
      const { data } = await supabase.from('meal_presets').select('*').eq('user_id', user!.id).order('created_at', { ascending: false });
      return data ?? [];
    },
  });
  const [favOpen, setFavOpen] = useState(true);
  const favNames = new Set(userFoods.filter(f => f.is_favourite).map(f => f.name.toLowerCase()));
  const isFav = (name: string) => favNames.has(name.toLowerCase());

  const toggleFav = useMutation({
    mutationFn: async (f: FoodItem) => {
      const next = !isFav(f.name);
      const existing = userFoods.find(u => u.name.toLowerCase() === f.name.toLowerCase());
      if (existing?.id) {
        const { error } = await supabase.from('user_foods').update({ is_favourite: next }).eq('id', existing.id);
        if (error) throw error;
      } else {
        const { error } = await supabase.from('user_foods').upsert({
          user_id: user!.id, name: f.name, brand: f.brand ?? null, serving_label: f.serving_label,
          calories: Math.round(f.calories), protein: f.protein, carbs: f.carbs, fat: f.fat,
          is_favourite: next,
        }, { onConflict: 'user_id,name' });
        if (error) throw error;
      }
      return next;
    },
    onMutate: async (f: FoodItem) => {
      const key = ['user_foods', user?.id];
      await qc.cancelQueries({ queryKey: key });
      const prev = qc.getQueryData<FoodItem[]>(key);
      const next = !isFav(f.name);
      qc.setQueryData<FoodItem[]>(key, (old = []) => {
        const hit = old.some(u => u.name.toLowerCase() === f.name.toLowerCase());
        return hit
          ? old.map(u => u.name.toLowerCase() === f.name.toLowerCase() ? { ...u, is_favourite: next } : u)
          : [...old, { ...f, id: undefined, is_favourite: next }];
      });
      return { prev };
    },
    onError: (e: any, _f, ctx) => { if (ctx?.prev) qc.setQueryData(['user_foods', user?.id], ctx.prev); toast.error(e.message); },
    onSettled: () => qc.invalidateQueries({ queryKey: ['user_foods'] }),
  });

  const presetAsFood = (p: any): FoodItem => {
    const items = (p.items ?? []) as any[];
    const sum = (k: string) => items.reduce((a, it) => a + (Number(it[k]) || 0), 0);
    return { name: p.name, serving_label: '1 meal', calories: sum('calories'), protein: sum('protein'), carbs: sum('carbs'), fat: sum('fat') };
  };

  const applyPreset = useMutation({
    mutationFn: async (preset: any) => {
      const effectiveTime = sessionTime ?? nowHHmm();
      const ts = composeLoggedAtIso(date, effectiveTime);
      const rows = ((preset.items ?? []) as any[]).map(it => ({
        user_id: user!.id, log_date: date, meal,
        food_id: it.food_id ?? null, name: it.name,
        servings: it.servings, calories: it.calories,
        protein: it.protein, carbs: it.carbs, fat: it.fat, notes: it.notes ?? null,
        logged_at: ts,
      }));
      const { error } = await supabase.from('food_log').insert(rows);
      if (error) throw error;
      return effectiveTime;
    },
    onSuccess: (effectiveTime) => {
      qc.invalidateQueries({ queryKey: ['food_log'] });
      if (!sessionTime) onSessionTime(effectiveTime);
      toast.success(`Preset added to ${meal}`);
      setOpen(false); setQ('');
    },
    onError: (e: any) => toast.error(e.message),
  });

  // Fetch foods the user has logged before (for green tick indicator)
  const { data: loggedSet } = useQuery({
    queryKey: ['logged_food_ids', user?.id],
    enabled: open && !!user,
    queryFn: async () => {
      const { data } = await supabase.from('food_log').select('food_id').eq('user_id', user!.id).not('food_id', 'is', null).limit(1000);
      return new Set((data ?? []).map((r: any) => r.food_id));
    },
  });

  const { data: seedResults = [] } = useQuery({
    queryKey: ['foods', debouncedQ],
    enabled: open,
    queryFn: async () => {
      let query = supabase.from('foods').select('*').limit(40);
      if (debouncedQ) query = query.ilike('name', `%${debouncedQ}%`);
      const { data } = await query;
      return (data ?? []) as FoodItem[];
    },
  });

  const { data: offResults = [] } = useQuery({
    queryKey: ['off', debouncedQ],
    enabled: open && debouncedQ.length > 2,
    queryFn: async () => {
      try {
        // Bias toward Australian products (Coles, Woolworths, Aldi, IGA brands well indexed under country=australia)
        const url = `https://world.openfoodfacts.org/cgi/search.pl?search_terms=${encodeURIComponent(debouncedQ)}&tagtype_0=countries&tag_contains_0=contains&tag_0=australia&search_simple=1&action=process&json=1&page_size=15&fields=code,product_name,brands,nutriments,serving_size,countries_tags`;
        const r = await fetch(url);
        const j = await r.json();
        const items: FoodItem[] = (j.products ?? [])
          .filter((p: any) => p.product_name && p.nutriments?.['energy-kcal_100g'])
          .map((p: any) => ({
            name: p.product_name,
            brand: p.brands ?? null,
            serving_label: p.serving_size || '100g',
            calories: Number(p.nutriments['energy-kcal_100g']) || 0,
            protein: Number(p.nutriments.proteins_100g) || 0,
            carbs: Number(p.nutriments.carbohydrates_100g) || 0,
            fat: Number(p.nutriments.fat_100g) || 0,
            source: 'openfoodfacts',
            external_id: p.code,
          }));
        return items;
      } catch { return []; }
    },
  });

  const estimateAI = useMutation({
    mutationFn: async () => {
      const { data, error } = await supabase.functions.invoke('estimate-food', {
        body: { description: q },
      });
      if (error) throw error;
      if (data?.error) throw new Error(data.error);
      return data as { name: string; serving_label: string; calories: number; protein: number; carbs: number; fat: number; confidence: string; notes?: string };
    },
    onSuccess: (data) => {
      setPicked({
        name: data.name,
        serving_label: data.serving_label,
        calories: data.calories,
        protein: data.protein,
        carbs: data.carbs,
        fat: data.fat,
        source: 'ai',
      });
      toast.success(`AI estimate (${data.confidence} confidence)`);
    },
    onError: (e: any) => toast.error(e.message ?? 'AI estimate failed'),
  });

  // Delete from user_foods library
  const deleteUserFood = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from('user_foods').delete().eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['user_foods'] });
      toast.success('Removed from your library');
    },
  });

  const add = useMutation({
    mutationFn: async () => {
      if (!picked) throw new Error('Pick a food');
      const s = Number(servings) || 1;
      let foodId: string | undefined = picked.id;

      // Save custom/user foods to user_foods table
      if (!foodId && (picked.source === 'openfoodfacts' || picked.source === 'ai' || picked.source === 'custom')) {
        // Save to both foods table (for global library) and user_foods (for personal library with tracking)
        const { data: foodData, error: foodError } = await supabase.from('foods').insert({
          user_id: user!.id,
          name: picked.name, brand: picked.brand,
          serving_label: picked.serving_label,
          calories: picked.calories, protein: picked.protein, carbs: picked.carbs, fat: picked.fat,
          source: picked.source, external_id: picked.external_id,
        }).select('id').single();
        if (foodError) throw foodError;
        foodId = foodData.id;

        // Also save to user_foods for personal tracking
        await supabase.from('user_foods').upsert({
          user_id: user!.id,
          name: picked.name,
          brand: picked.brand,
          serving_label: picked.serving_label,
          calories: picked.calories,
          protein: picked.protein,
          carbs: picked.carbs,
          fat: picked.fat,
          times_used: 1,
        }, { onConflict: 'user_id,name' });
      }

      // Update times_used if from user_foods
      if (picked.source === 'user_food') {
        await (supabase as any).rpc('increment_user_food_usage', { food_id: picked.id });
      }


      const { error } = await supabase.from('food_log').insert({
        user_id: user!.id,
        log_date: date,
        meal,
        food_id: foodId,
        name: picked.name + (picked.brand ? ` (${picked.brand})` : ''),
        servings: s,
        calories: picked.calories * s,
        protein: picked.protein * s,
        carbs: picked.carbs * s,
        fat: picked.fat * s,
        notes: notes || null,
        logged_at: composeLoggedAtIso(date, time),
      });
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success(`Added to ${meal}`);
      if (!sessionTime) onSessionTime(time);
      qc.invalidateQueries({ queryKey: ['food_log'] });
      qc.invalidateQueries({ queryKey: ['user_foods'] });
      setOpen(false); setPicked(null); setQ(''); setServings('1'); setNotes('');
    },
    onError: (e: any) => toast.error(e.message),
  });

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button className="w-full h-12 rounded-2xl text-base font-semibold"><Plus className="h-4 w-4 mr-1.5" /> Add to {meal}</Button>
      </DialogTrigger>
      <DialogContent className="max-w-md max-h-[90vh] flex flex-col p-0 gap-0">
        <DialogHeader className="p-5 pb-3 border-b">
          <DialogTitle className="capitalize">Add to {meal}</DialogTitle>
        </DialogHeader>

        {!picked ? (
          <>
            <div className="p-4 pb-2 relative">
              <Search className="h-4 w-4 absolute left-7 top-1/2 -translate-y-1/2 text-muted-foreground" />
              <Input value={q} onChange={e => setQ(e.target.value)} placeholder="Search foods..." className="pl-9 h-11" autoFocus />
            </div>
            <div className="overflow-y-auto px-2 pb-4 space-y-1 flex-1">
              {(() => {
                const ql = debouncedQ.trim().toLowerCase();
                const match = (n: string) => !ql || n.toLowerCase().includes(ql);
                const favs = userFoods.filter(f => f.is_favourite && match(f.name));
                const presetList = (presets as any[]).filter(p => match(p.name));
                const history = userFoods.filter(f => !f.is_favourite && f.id && match(f.name)).slice(0, ql ? 8 : 10);
                const historyNames = new Set(userFoods.map(f => f.name.toLowerCase()));
                const seedLogged = seedResults.filter(f => f.id && loggedSet?.has(f.id) && !historyNames.has(f.name.toLowerCase()) && !isFav(f.name));
                const seedOther = seedResults.filter(f => !(f.id && loggedSet?.has(f.id)) && !isFav(f.name));
                const Header = ({ children }: { children: React.ReactNode }) => (
                  <div className="px-2 pt-3 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">{children}</div>
                );
                return (
                  <>
                    {favs.length > 0 && (
                      <>
                        <button onClick={() => setFavOpen(o => !o)} className="w-full flex items-center gap-1 px-2 pt-2 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                          {favOpen ? <ChevronDown className="h-3 w-3" /> : <ChevronRight className="h-3 w-3" />}
                          <Star className="h-3 w-3 fill-warning text-warning" /> Favourites ({favs.length})
                        </button>
                        {favOpen && favs.map(f => (
                          <FoodRow key={'fav'+(f.id ?? f.name)} f={{ ...f, source: 'user_food' }} onPick={setPicked}
                            fav onToggleFav={() => toggleFav.mutate(f)} />
                        ))}
                      </>
                    )}
                    {presetList.length > 0 && (
                      <>
                        <Header>Preset meals</Header>
                        {presetList.map((p: any) => {
                          const pf = presetAsFood(p);
                          return (
                            <div key={'preset'+p.id} className="flex items-center gap-1">
                              <button onClick={() => applyPreset.mutate(p)} disabled={applyPreset.isPending}
                                className="flex-1 min-w-0 text-left p-3 rounded-xl hover:bg-secondary transition flex items-center justify-between gap-3">
                                <div className="min-w-0">
                                  <div className="font-medium truncate text-sm flex items-center gap-1.5">
                                    <BookmarkIcon className="h-3.5 w-3.5 text-primary shrink-0" /><span className="truncate">{p.name}</span>
                                  </div>
                                  <div className="text-[11px] text-muted-foreground truncate">{(p.items ?? []).length} items · tap to add all</div>
                                </div>
                                <div className="text-right shrink-0">
                                  <div className="text-sm font-semibold tabular-nums">{Math.round(pf.calories)}</div>
                                  <div className="text-[10px] text-muted-foreground tabular-nums">P{Math.round(pf.protein)} C{Math.round(pf.carbs)} F{Math.round(pf.fat)}</div>
                                </div>
                              </button>
                              <StarButton fav={isFav(p.name)} onClick={() => toggleFav.mutate(pf)} />
                            </div>
                          );
                        })}
                      </>
                    )}
                    {(history.length > 0 || seedLogged.length > 0) && <Header>Previously logged</Header>}
                    {history.map(f => (
                      <FoodRow key={f.id} f={{ ...f, source: 'user_food' }} onPick={setPicked} logged
                        onDelete={() => deleteUserFood.mutate(f.id!)}
                        fav={false} onToggleFav={() => toggleFav.mutate(f)} />
                    ))}
                    {seedLogged.map(f => (
                      <FoodRow key={'sl'+f.id} f={f} onPick={setPicked} logged fav={false} onToggleFav={() => toggleFav.mutate(f)} />
                    ))}
                    {seedOther.length > 0 && <Header>Food database</Header>}
                    {seedOther.map(f => (
                      <FoodRow key={f.id} f={f} onPick={setPicked} fav={false} onToggleFav={() => toggleFav.mutate(f)} />
                    ))}
                  </>
                );
              })()}
              <CustomRow q={q} onPick={setPicked} />
              {q.trim().length > 1 && (
                <button
                  onClick={() => estimateAI.mutate()}
                  disabled={estimateAI.isPending}
                  className="w-full text-left p-3 rounded-xl bg-gradient-to-r from-primary/10 to-accent/20 border border-primary/20 hover:from-primary/15 hover:to-accent/30 transition flex items-center gap-2 text-sm font-medium disabled:opacity-60"
                >
                  {estimateAI.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4 text-primary" />}
                  <span className="flex-1 truncate">
                    {estimateAI.isPending ? 'Estimating...' : <>Estimate <b>"{q}"</b> with AI</>}
                  </span>
                </button>
              )}
              {offResults.length > 0 && (
                <div className="px-2 pt-3 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">Open Food Facts - AU</div>
              )}
              {offResults.map((f, i) => <FoodRow key={'off'+i} f={f} onPick={setPicked} fav={isFav(f.name)} onToggleFav={() => toggleFav.mutate(f)} />)}
            </div>
          </>
        ) : (
          <div className="p-5 space-y-4">
            <button onClick={() => setPicked(null)} className="text-xs text-muted-foreground inline-flex items-center gap-1"><X className="h-3 w-3" /> change food</button>
            <div>
              <div className="font-semibold">{picked.name}</div>
              {picked.brand && <div className="text-xs text-muted-foreground">{picked.brand}</div>}
              <div className="text-xs text-muted-foreground mt-1">per {picked.serving_label}: {Math.round(picked.calories)} kcal · P{Math.round(picked.protein)} C{Math.round(picked.carbs)} F{Math.round(picked.fat)}</div>
            </div>
            <div>
              <label className="text-xs font-medium text-muted-foreground">Servings</label>
              <Input inputMode="decimal" value={servings} onChange={e => setServings(e.target.value)} className="h-12 text-lg text-center font-semibold" />
            </div>
            <div className="bg-secondary rounded-xl p-3 text-sm tabular-nums text-center">
              <b className="text-lg">{Math.round(picked.calories * (Number(servings) || 0))}</b> kcal · P{Math.round(picked.protein * (Number(servings) || 0))} C{Math.round(picked.carbs * (Number(servings) || 0))} F{Math.round(picked.fat * (Number(servings) || 0))}
            </div>
            {sessionTime ? (
              <div className="text-[11px] text-muted-foreground bg-secondary/50 rounded-lg px-3 py-2">
                Will be logged at <span className="font-medium text-foreground tabular-nums">{formatFoodLogTime(composeLoggedAtIso(date, sessionTime))}</span>
                <span className="opacity-70"> — change the time from the {meal} pill above.</span>
              </div>
            ) : (
              <div>
                <label className="text-xs font-medium text-muted-foreground">Time for this {meal}</label>
                <Input
                  type="time"
                  value={time}
                  onChange={e => setTime(e.target.value)}
                  className="h-11 mt-1.5 text-base tabular-nums"
                />
                <p className="text-[10px] text-muted-foreground mt-1">
                  Saved as this meal’s time — reused for additional items you add now.
                </p>
              </div>
            )}
            <Input placeholder="Notes (optional)" value={notes} onChange={e => setNotes(e.target.value)} />
            <Button onClick={() => add.mutate()} disabled={add.isPending} className="w-full h-12">
              {add.isPending && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}Add
            </Button>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}

function StarButton({ fav, onClick }: { fav: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={(e) => { e.stopPropagation(); onClick(); }}
      className="p-2 rounded-lg hover:bg-secondary shrink-0"
      aria-label={fav ? 'Remove from favourites' : 'Add to favourites'}
      aria-pressed={fav}
    >
      <Star className={cn('h-4 w-4', fav ? 'fill-warning text-warning' : 'text-muted-foreground')} />
    </button>
  );
}

function FoodRow({ f, onPick, logged, onDelete, fav, onToggleFav }: { f: FoodItem; onPick: (f: FoodItem) => void; logged?: boolean; onDelete?: () => void; fav?: boolean; onToggleFav?: () => void }) {
  return (
    <div className="relative group flex items-center gap-1">
      <button onClick={() => onPick(f)} className="flex-1 min-w-0 text-left p-3 rounded-xl hover:bg-secondary transition flex items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="font-medium truncate text-sm flex items-center gap-1.5">
            <span className="truncate">{f.name}</span>
            {logged && <BadgeCheck className="h-3.5 w-3.5 text-success shrink-0" aria-label="Logged before" />}
          </div>
          <div className="text-[11px] text-muted-foreground truncate">
            {f.brand ? `${f.brand} - ` : ''}{f.serving_label}
          </div>
        </div>
        <div className="text-right shrink-0">
          <div className="text-sm font-semibold tabular-nums">{Math.round(f.calories)}</div>
          <div className="text-[10px] text-muted-foreground tabular-nums">P{Math.round(f.protein)} C{Math.round(f.carbs)} F{Math.round(f.fat)}</div>
        </div>
      </button>
      {onToggleFav && <StarButton fav={!!fav} onClick={onToggleFav} />}
      {onDelete && (
        <button
          onClick={(e) => { e.stopPropagation(); onDelete(); }}
          className="absolute right-12 top-1/2 -translate-y-1/2 p-1.5 rounded-lg bg-secondary/80 text-muted-foreground hover:text-destructive opacity-0 group-hover:opacity-100 transition"
          aria-label="Remove from library"
        >
          <Trash2 className="h-3.5 w-3.5" />
        </button>
      )}
    </div>
  );
}

function CustomRow({ q, onPick }: { q: string; onPick: (f: FoodItem) => void }) {
  const [show, setShow] = useState(false);
  const [name, setName] = useState('');
  const [cals, setCals] = useState(''); const [p, setP] = useState(''); const [c, setC] = useState(''); const [f, setF] = useState('');

  useEffect(() => { setName(q); }, [q]);

  if (!show) return (
    <button onClick={() => setShow(true)} className="w-full text-left p-3 rounded-xl hover:bg-secondary text-sm text-accent-foreground bg-accent/30 inline-flex items-center gap-2">
      <Plus className="h-4 w-4" /> Quick add custom food
    </button>
  );

  return (
    <div className={cn("p-3 rounded-xl bg-secondary space-y-2")}>
      <Input placeholder="Food name" value={name} onChange={e => setName(e.target.value)} className="h-9" />
      <div className="grid grid-cols-4 gap-2">
        <Input inputMode="decimal" placeholder="kcal" value={cals} onChange={e => setCals(e.target.value)} className="h-9" />
        <Input inputMode="decimal" placeholder="P" value={p} onChange={e => setP(e.target.value)} className="h-9" />
        <Input inputMode="decimal" placeholder="C" value={c} onChange={e => setC(e.target.value)} className="h-9" />
        <Input inputMode="decimal" placeholder="F" value={f} onChange={e => setF(e.target.value)} className="h-9" />
      </div>
      <Button size="sm" className="w-full" onClick={() => {
        if (!name || !cals) return;
        onPick({ name, serving_label: '1 serving', calories: +cals, protein: +p || 0, carbs: +c || 0, fat: +f || 0, source: 'custom' });
      }}>Use this</Button>
    </div>
  );
}

function ManualEntrySection({ date, entries, dailyProteinTarget, sessionTime, onSessionTime }: { date: string; entries: any[]; dailyProteinTarget: number; sessionTime?: string; onSessionTime: (t: string) => void }) {
  const { user } = useAuth();
  const qc = useQueryClient();
  const [timeEdit, setTimeEdit] = useState<any | null>(null);
  const [name, setName] = useState('');
  const [cals, setCals] = useState('');
  const [p, setP] = useState('');
  const [c, setC] = useState('');
  const [f, setF] = useState('');
  const [time, setTime] = useState<string>(sessionTime ?? nowHHmm());
  useEffect(() => { setTime(sessionTime ?? nowHHmm()); }, [sessionTime]);
  const totals = sumMacros(entries);
  const proteinBarPct = Math.min(100, (totals.protein / Math.max(dailyProteinTarget, 1)) * 100);

  const add = useMutation({
    mutationFn: async () => {
      const computed = (+p || 0) * 4 + (+c || 0) * 4 + (+f || 0) * 9;
      if (!computed) throw new Error('Enter at least one macro');
      const { error } = await supabase.from('food_log').insert({
        user_id: user!.id,
        log_date: date,
        meal: 'manual',
        name: name || 'Manual entry',
        servings: 1,
        calories: Math.round(computed),
        protein: +p || 0,
        carbs: +c || 0,
        fat: +f || 0,
        logged_at: composeLoggedAtIso(date, time),
      });
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success('Logged');
      if (!sessionTime) onSessionTime(time);
      qc.invalidateQueries({ queryKey: ['food_log'] });
      setName(''); setCals(''); setP(''); setC(''); setF('');
    },
    onError: (e: any) => toast.error(e.message),
  });


  const del = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from('food_log').delete().eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['food_log'] });
      toast.success('Removed');
    },
  });

  const pillTime = sessionTime
    ? formatFoodLogTime(composeLoggedAtIso(date, sessionTime))
    : (entries.length > 0 ? formatFoodLogTime(entries[0].logged_at) : '');
  const [sectionTimeOpen, setSectionTimeOpen] = useState(false);

  return (
    <>
      <div className="mb-2 space-y-1.5">
        <div className="flex items-center gap-2">
          <span className="text-[10px] uppercase tracking-wider text-muted-foreground font-semibold shrink-0">Protein</span>
          <div className="flex-1 h-1.5 rounded-full bg-secondary overflow-hidden">
            <div
              className="h-full rounded-full bg-[hsl(var(--macro-protein))] transition-[width]"
              style={{ width: `${proteinBarPct}%` }}
            />
          </div>
          <span className="text-[10px] tabular-nums text-muted-foreground shrink-0">{Math.round(totals.protein)}g</span>
        </div>
        {(sessionTime || entries.length > 0) && pillTime && (
          <button
            type="button"
            onClick={() => setSectionTimeOpen(true)}
            className="inline-flex items-center gap-1.5 text-xs font-medium px-2.5 py-1 rounded-full bg-secondary hover:bg-secondary/70 text-foreground"
          >
            <span>Manual</span>
            <span className="opacity-50">·</span>
            <span className="tabular-nums">{pillTime}</span>
            <Pencil className="h-3 w-3 opacity-60" />
          </button>
        )}
      </div>
      <div className="bg-card border border-border rounded-2xl p-4 space-y-3">
        <div className="text-sm font-semibold">Quick macro entry</div>
        <Input placeholder="Label (optional)" value={name} onChange={e => setName(e.target.value)} className="h-10" />
        <div className="grid grid-cols-2 gap-2">
          <div>
            <label className="text-[10px] uppercase tracking-wider text-muted-foreground font-semibold">Protein (g)</label>
            <Input inputMode="decimal" placeholder="0" value={p} onChange={e => setP(e.target.value)} className="h-11 text-base tabular-nums" />
          </div>
          <div>
            <label className="text-[10px] uppercase tracking-wider text-muted-foreground font-semibold">Carbs (g)</label>
            <Input inputMode="decimal" placeholder="0" value={c} onChange={e => setC(e.target.value)} className="h-11 text-base tabular-nums" />
          </div>
          <div>
            <label className="text-[10px] uppercase tracking-wider text-muted-foreground font-semibold">Fat (g)</label>
            <Input inputMode="decimal" placeholder="0" value={f} onChange={e => setF(e.target.value)} className="h-11 text-base tabular-nums" />
          </div>
          <div>
            <label className="text-[10px] uppercase tracking-wider text-muted-foreground font-semibold">Calories (auto)</label>
            <Input readOnly tabIndex={-1} value={Math.round((+p || 0) * 4 + (+c || 0) * 4 + (+f || 0) * 9) || ''} placeholder="0" className="h-11 text-base tabular-nums bg-secondary" />
          </div>
        </div>
        {sessionTime ? (
          <div className="text-[11px] text-muted-foreground bg-secondary/50 rounded-lg px-3 py-2">
            Will be logged at <span className="font-medium text-foreground tabular-nums">{formatFoodLogTime(composeLoggedAtIso(date, sessionTime))}</span>
            <span className="opacity-70"> — change from the Manual pill above.</span>
          </div>
        ) : (
          <div>
            <label className="text-[10px] uppercase tracking-wider text-muted-foreground font-semibold">Time</label>
            <Input
              type="time"
              value={time}
              onChange={e => setTime(e.target.value)}
              className="h-11 mt-1 text-base tabular-nums"
            />
            <p className="text-[10px] text-muted-foreground mt-1">
              Saved as the time for further manual entries you add now.
            </p>
          </div>
        )}
        <Button onClick={() => add.mutate()} disabled={add.isPending || !(+p || +c || +f)} className="w-full h-12 rounded-xl text-base font-semibold">
          {add.isPending && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}Log entry
        </Button>
      </div>

      <AddFoodDialog meal="manual" date={date} sessionTime={sessionTime} onSessionTime={onSessionTime} />

      {entries.length === 0 ? (
        <div className="text-center py-6 text-muted-foreground text-sm">No manual entries yet.</div>
      ) : (
        <div className="space-y-2">
          {entries.map(e => {
            const t = formatFoodLogTime(e.logged_at);
            return (
            <div key={e.id} className="bg-card border border-border rounded-xl p-3 flex items-center justify-between gap-2">
              <div className="min-w-0 flex-1 flex items-start gap-2">
                <div className="min-w-0 flex-1">
                  <div className="font-medium truncate flex items-center gap-1.5">
                    <span className="truncate">{e.name}</span>
                  </div>
                  <div className="text-xs text-muted-foreground tabular-nums">
                    {Math.round(e.calories)} kcal · P{Math.round(e.protein)} C{Math.round(e.carbs)} F{Math.round(e.fat)}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setTimeEdit(e)}
                  aria-label="Edit meal time"
                  className="shrink-0 text-sm font-medium tabular-nums text-muted-foreground hover:text-foreground underline decoration-dotted underline-offset-4 pt-0.5"
                >
                  {t || 'Set time'}
                </button>
              </div>
              <button type="button" onClick={() => del.mutate(e.id)} className="p-2 text-muted-foreground hover:text-danger shrink-0">
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          );})}
          <div className="text-right text-xs text-muted-foreground pt-2 tabular-nums">
            Manual total: <b className="text-foreground">{Math.round(totals.calories)}</b> kcal · P{Math.round(totals.protein)} C{Math.round(totals.carbs)} F{Math.round(totals.fat)}
          </div>
        </div>
      )}
      <LoggedAtTimeDialog entry={timeEdit} onClose={() => setTimeEdit(null)} />
      <SectionTimeDialog
        open={sectionTimeOpen}
        onClose={() => setSectionTimeOpen(false)}
        meal={'manual' as Meal}
        date={date}
        entries={entries}
        initialTime={sessionTime ?? (entries[0]?.logged_at ? localTimeInputValueFromLoggedAt(entries[0].logged_at) : nowHHmm())}
        onSaved={(t) => onSessionTime(t)}
      />
    </>
  );
}

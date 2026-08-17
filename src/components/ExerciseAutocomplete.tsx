import { useEffect, useMemo, useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { History, Plus, Loader as Loader2 } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useAuth } from '@/hooks/useAuth';
import { useProfile } from '@/hooks/useProfile';
import { parseEquipment } from '@/lib/equipment';
import type { MuscleGroup } from '@/lib/macros';
import {
  allowedEquipment, equipmentLabel, muscleLabel, muscleTagClass, rowMuscleGroup,
  EQUIPMENT_CHOICES, PRIMARY_MUSCLE_CHOICES, MUSCLE_ALIASES, type ExerciseRow,
} from '@/lib/exerciseDb';
import { toast } from 'sonner';

interface Props {
  value: string;
  onChange: (name: string) => void;
  /** Called when an exercise is picked from the library / created as custom. */
  onPick: (name: string, group: MuscleGroup, row?: ExerciseRow) => void;
  className?: string;
  placeholder?: string;
}

const SELECT_COLS =
  'id,name,keywords,primary_muscles,secondary_muscles,body_part,equipment,mechanic,force,difficulty,instructions,is_custom';

export default function ExerciseAutocomplete({ value, onChange, onPick, className, placeholder }: Props) {
  const { user } = useAuth();
  const { data: profile } = useProfile();
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState(value);
  const [customOpen, setCustomOpen] = useState(false);
  const [customName, setCustomName] = useState('');
  const [customEquip, setCustomEquip] = useState<string>('body weight');
  const [customMuscle, setCustomMuscle] = useState<string>('chest');
  const [customMechanic, setCustomMechanic] = useState<'compound' | 'isolation'>('compound');
  const [saving, setSaving] = useState(false);
  const boxRef = useRef<HTMLDivElement>(null);

  useEffect(() => { setQ(value); }, [value]);

  // debounce
  const [term, setTerm] = useState('');
  useEffect(() => {
    const t = setTimeout(() => setTerm(q.trim()), 150);
    return () => clearTimeout(t);
  }, [q]);

  useEffect(() => {
    function onDoc(e: MouseEvent) {
      if (boxRef.current && !boxRef.current.contains(e.target as Node)) setOpen(false);
    }
    document.addEventListener('mousedown', onDoc);
    return () => document.removeEventListener('mousedown', onDoc);
  }, []);

  const allow = useMemo(() => allowedEquipment(parseEquipment(profile?.equipment)), [profile?.equipment]);

  // Exercise names the user has logged before
  const { data: logged = new Set<string>() } = useQuery({
    queryKey: ['logged_exercise_names', user?.id],
    enabled: !!user,
    staleTime: 5 * 60 * 1000,
    queryFn: async () => {
      const { data, error } = await supabase.from('workout_sets').select('exercise').eq('user_id', user!.id).limit(1000);
      if (error) throw error;
      return new Set((data ?? []).map(r => (r.exercise as string).toLowerCase()));
    },
  });

  const { data: results = [], isFetching } = useQuery({
    queryKey: ['exercise_search', term.toLowerCase(), allow?.join(',') ?? 'all'],
    enabled: term.length >= 2,
    staleTime: 60 * 1000,
    queryFn: async (): Promise<ExerciseRow[]> => {
      const raw = term.toLowerCase();
      const cleaned = raw.replace(/[%_,()]/g, ' ').trim();
      const alias = MUSCLE_ALIASES[cleaned] ?? cleaned;

      const ors = [
        `name.ilike.%${cleaned}%`,
        `body_part.ilike.%${cleaned}%`,
        `keywords.cs.{"${cleaned}"}`,
        `primary_muscles.cs.{"${alias}"}`,
        `primary_muscles.cs.{"${cleaned}"}`,
      ];

      let query = supabase.from('exercises').select(SELECT_COLS).or(ors.join(',')).limit(80);
      if (allow) {
        query = query.or(`equipment.in.(${allow.map(e => `"${e}"`).join(',')}),is_custom.eq.true`);
      }
      const { data, error } = await query;
      if (error) throw error;
      let rows = (data ?? []) as unknown as ExerciseRow[];

      // Keyword substring matches (PostgREST can only do exact array containment)
      if (rows.length < 8 && cleaned.length >= 3) {
        let q2 = supabase.from('exercises').select(SELECT_COLS).limit(400);
        if (allow) q2 = q2.or(`equipment.in.(${allow.map(e => `"${e}"`).join(',')}),is_custom.eq.true`);
        const { data: extra } = await q2.overlaps('keywords', [cleaned, alias]);
        const seen = new Set(rows.map(r => r.id));
        rows = rows.concat(((extra ?? []) as unknown as ExerciseRow[]).filter(r => !seen.has(r.id)));
      }
      return rows;
    },
  });

  const ranked = useMemo(() => {
    const t = term.toLowerCase();
    return [...results]
      .sort((a, b) => score(b) - score(a) || a.name.localeCompare(b.name))
      .slice(0, 8);
    function score(r: ExerciseRow) {
      let s = 0;
      const n = r.name.toLowerCase();
      if (logged.has(n)) s += 200;
      if (n === t) s += 120;
      else if (n.startsWith(t)) s += 60;
      else if (n.includes(t)) s += 40;
      else if ((r.keywords ?? []).some(k => k.toLowerCase().includes(t))) s += 25;
      else if ((r.primary_muscles ?? []).some(m => m.toLowerCase().includes(t))) s += 10;
      if (r.is_custom) s += 15;
      return s;
    }
  }, [results, logged, term]);

  const exactMatch = ranked.some(r => r.name.toLowerCase() === term.toLowerCase());
  const showDropdown = open && term.length >= 2;

  function pick(r: ExerciseRow) {
    onChange(r.name);
    onPick(r.name, rowMuscleGroup(r), r);
    setOpen(false);
  }

  function openCustom() {
    setCustomName(term.trim());
    setCustomOpen(true);
  }

  async function saveCustom() {
    const name = customName.trim().toLowerCase();
    if (!name || !user) return;
    setSaving(true);
    const row = {
      id: `custom-${crypto.randomUUID()}`,
      name,
      keywords: name.split(/\s+/).filter(w => w.length > 2),
      primary_muscles: [customMuscle],
      secondary_muscles: [] as string[],
      body_part: null as string | null,
      equipment: customEquip,
      mechanic: customMechanic,
      force: null as string | null,
      difficulty: null as string | null,
      instructions: null as string | null,
      is_custom: true,
      user_id: user.id,
    };
    const { error } = await supabase.from('exercises').insert(row);
    setSaving(false);
    if (error) { toast.error(error.message); return; }
    toast.success('Custom exercise added');
    setCustomOpen(false);
    onChange(name);
    onPick(name, rowMuscleGroup(row), row as unknown as ExerciseRow);
    setOpen(false);
  }

  return (
    <div ref={boxRef} className="relative flex-1">
      <Input
        value={q}
        placeholder={placeholder ?? 'Exercise name'}
        className={className}
        onChange={e => { setQ(e.target.value); onChange(e.target.value); setOpen(true); }}
        onFocus={() => setOpen(true)}
        autoComplete="off"
      />

      {showDropdown && (
        <div className="absolute z-50 left-0 right-0 mt-1 bg-card border border-border rounded-xl shadow-lg overflow-hidden">
          {isFetching && ranked.length === 0 && (
            <div className="flex items-center gap-2 px-3 py-3 text-xs text-muted-foreground">
              <Loader2 className="h-3.5 w-3.5 animate-spin" /> Searching…
            </div>
          )}
          <ul className="max-h-80 overflow-y-auto divide-y divide-border">
            {ranked.map(r => {
              const seen = logged.has(r.name.toLowerCase());
              const secondary = (r.secondary_muscles ?? []).slice(0, 4);
              return (
                <li key={r.id}>
                  <button
                    type="button"
                    onClick={() => pick(r)}
                    className="w-full text-left px-3 py-2.5 hover:bg-secondary transition-colors"
                  >
                    <div className="flex items-center gap-1.5">
                      {seen && <History className="h-3.5 w-3.5 text-muted-foreground shrink-0" />}
                      <span className="font-medium text-sm capitalize truncate">{r.name}</span>
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5 mt-1">
                      {(r.primary_muscles ?? []).slice(0, 2).map(m => (
                        <span key={m} className={`text-[10px] px-1.5 py-0.5 rounded-md font-medium capitalize ${muscleTagClass(m)}`}>
                          {muscleLabel(m)}
                        </span>
                      ))}
                      <span className="text-[10px] px-1.5 py-0.5 rounded-md bg-secondary text-muted-foreground">
                        {equipmentLabel(r.equipment)}
                      </span>
                      {r.mechanic && (
                        <span className="text-[10px] px-1.5 py-0.5 rounded-md bg-secondary text-muted-foreground capitalize">
                          {r.mechanic}
                        </span>
                      )}
                      {r.is_custom && <span className="text-[10px] text-muted-foreground">· Custom</span>}
                    </div>
                    {secondary.length > 0 && (
                      <p className="text-[10px] text-muted-foreground mt-1 capitalize">
                        Also works: {secondary.join(', ')}
                      </p>
                    )}
                  </button>
                </li>
              );
            })}
          </ul>
          {!exactMatch && term.length >= 2 && !isFetching && (
            <button
              type="button"
              onClick={openCustom}
              className="w-full flex items-center gap-2 px-3 py-2.5 text-xs text-primary hover:bg-secondary border-t border-border text-left"
            >
              <Plus className="h-3.5 w-3.5 shrink-0" />
              {ranked.length === 0
                ? `No match found — add “${term}” as custom exercise`
                : `Add “${term}” as custom exercise`}
            </button>
          )}
        </div>
      )}

      <Dialog open={customOpen} onOpenChange={setCustomOpen}>
        <DialogContent className="max-w-sm">
          <DialogHeader><DialogTitle className="text-base">Add custom exercise</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <div>
              <p className="text-xs text-muted-foreground mb-1">Name</p>
              <Input value={customName} onChange={e => setCustomName(e.target.value)} />
            </div>
            <div>
              <p className="text-xs text-muted-foreground mb-1">Primary muscle</p>
              <Select value={customMuscle} onValueChange={setCustomMuscle}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {PRIMARY_MUSCLE_CHOICES.map(m => (
                    <SelectItem key={m} value={m} className="capitalize">{muscleLabel(m)}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <p className="text-xs text-muted-foreground mb-1">Equipment</p>
              <Select value={customEquip} onValueChange={setCustomEquip}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {EQUIPMENT_CHOICES.map(e => <SelectItem key={e} value={e}>{equipmentLabel(e)}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div>
              <p className="text-xs text-muted-foreground mb-1">Mechanic</p>
              <Select value={customMechanic} onValueChange={v => setCustomMechanic(v as 'compound' | 'isolation')}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="compound">Compound</SelectItem>
                  <SelectItem value="isolation">Isolation</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <Button onClick={saveCustom} disabled={saving} className="w-full">
              {saving && <Loader2 className="h-4 w-4 mr-2 animate-spin" />} Save exercise
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

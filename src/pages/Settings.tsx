import { useEffect, useState } from 'react';
import PageHeader from '@/components/PageHeader';
import { useProfile } from '@/hooks/useProfile';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import { useQueryClient, useQuery, useMutation } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { ACTIVITY_LABEL, computeTargets, todayISO } from '@/lib/macros';
import { toast } from 'sonner';
import { LogOut, Loader as Loader2, Scale, Cpu, Eye, EyeOff } from 'lucide-react';
import EquipmentSection from '@/components/EquipmentSection';
import { useHasNvidiaKey, useSaveNvidiaKey } from '@/hooks/useNvidiaKey';
import { parseEquipment, EMPTY_EQUIPMENT, type Equipment } from '@/lib/equipment';

export default function Settings() {
  const { signOut, user } = useAuth();
  const { data: profile, isLoading } = useProfile();
  const qc = useQueryClient();
  const [form, setForm] = useState<any>({});
  const [bw, setBw] = useState<string>('');
  const [showApiKey, setShowApiKey] = useState(false);
  const [apiKeyInput, setApiKeyInput] = useState('');
  const { data: hasKey } = useHasNvidiaKey();
  const saveKey = useSaveNvidiaKey();
  const [equipment, setEquipment] = useState<Equipment>(EMPTY_EQUIPMENT);

  useEffect(() => {
    if (profile) {
      setForm(profile);
      setEquipment(parseEquipment((profile as any).equipment));
    }
  }, [profile]);

  const { data: lastBw } = useQuery({
    queryKey: ['bw_last', user?.id],
    enabled: !!user,
    queryFn: async () => {
      const { data } = await supabase.from('bodyweight_log').select('*').eq('user_id', user!.id).order('log_date', { ascending: false }).limit(1).maybeSingle();
      return data;
    },
  });

  const save = useMutation({
    mutationFn: async () => {
      const payload = {
        display_name: form.display_name,
        sex: form.sex,
        age: form.age ? Number(form.age) : null,
        height_cm: form.height_cm ? Number(form.height_cm) : null,
        weight_kg: form.weight_kg ? Number(form.weight_kg) : null,
        activity_level: form.activity_level,
        goal: form.goal,
        auto_targets: !!form.auto_targets,
        step_goal: form.step_goal ? Number(form.step_goal) : 10000,
        calorie_target: form.calorie_target ? Number(form.calorie_target) : null,
        protein_target: form.protein_target ? Number(form.protein_target) : null,
        carbs_target: form.carbs_target ? Number(form.carbs_target) : null,
        fat_target: form.fat_target ? Number(form.fat_target) : null,
        rest_calorie_target: form.rest_calorie_target ? Number(form.rest_calorie_target) : null,
        rest_protein_target: form.rest_protein_target ? Number(form.rest_protein_target) : null,
        rest_carbs_target: form.rest_carbs_target ? Number(form.rest_carbs_target) : null,
        rest_fat_target: form.rest_fat_target ? Number(form.rest_fat_target) : null,
        dietary_preference: form.dietary_preference || 'omnivore',
        equipment: equipment as any,
      };
      const { error } = await supabase.from('profiles').update(payload).eq('id', user!.id);
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success('Saved');
      qc.invalidateQueries({ queryKey: ['profile'] });
    },
    onError: (e: any) => toast.error(e.message),
  });

  const logBw = useMutation({
    mutationFn: async () => {
      const w = Number(bw);
      if (!w) throw new Error('Enter a weight');
      const { error } = await supabase.from('bodyweight_log').upsert({
        user_id: user!.id, log_date: todayISO(), weight_kg: w,
      }, { onConflict: 'user_id,log_date' });
      if (error) throw error;
      // also update current weight
      await supabase.from('profiles').update({ weight_kg: w }).eq('id', user!.id);
    },
    onSuccess: () => {
      toast.success('Bodyweight logged');
      setBw('');
      qc.invalidateQueries({ queryKey: ['bw_last'] });
      qc.invalidateQueries({ queryKey: ['profile'] });
      qc.invalidateQueries({ queryKey: ['bw_history'] });
    },
    onError: (e: any) => toast.error(e.message),
  });

  if (isLoading) return <div className="p-6"><Loader2 className="animate-spin" /></div>;

  const preview = computeTargets(form);

  return (
    <div className="px-5 pb-8">
      <PageHeader title="Settings" right={
        <button onClick={() => signOut()} className="p-2 rounded-full hover:bg-muted text-muted-foreground" aria-label="Sign out">
          <LogOut className="h-5 w-5" />
        </button>
      } />

      <section className="bg-card border border-border rounded-2xl p-5 shadow-card space-y-4">
        <h2 className="font-semibold">Profile</h2>
        <div className="space-y-3">
          <Field label="Display name">
            <Input value={form.display_name ?? ''} onChange={e => setForm({...form, display_name: e.target.value})} />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Sex">
              <Select value={form.sex ?? ''} onValueChange={v => setForm({...form, sex: v})}>
                <SelectTrigger><SelectValue placeholder="Select" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="male">Male</SelectItem>
                  <SelectItem value="female">Female</SelectItem>
                  <SelectItem value="other">Other</SelectItem>
                </SelectContent>
              </Select>
            </Field>
            <Field label="Age">
              <Input inputMode="numeric" value={form.age ?? ''} onChange={e => setForm({...form, age: e.target.value})} />
            </Field>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Height (cm)">
              <Input inputMode="decimal" value={form.height_cm ?? ''} onChange={e => setForm({...form, height_cm: e.target.value})} />
            </Field>
            <Field label="Weight (kg)">
              <Input inputMode="decimal" value={form.weight_kg ?? ''} onChange={e => setForm({...form, weight_kg: e.target.value})} />
            </Field>
          </div>
          <Field label="Activity level">
            <Select value={form.activity_level ?? 'moderate'} onValueChange={v => setForm({...form, activity_level: v})}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                {Object.entries(ACTIVITY_LABEL).map(([k, l]) => <SelectItem key={k} value={k}>{l}</SelectItem>)}
              </SelectContent>
            </Select>
          </Field>
          <Field label="Goal">
            <Select value={form.goal ?? 'maintain'} onValueChange={v => setForm({...form, goal: v})}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="cut">Cut (lose fat)</SelectItem>
                <SelectItem value="maintain">Maintain</SelectItem>
                <SelectItem value="bulk">Bulk (gain muscle)</SelectItem>
              </SelectContent>
            </Select>
          </Field>
          <Field label="Dietary preference">
            <Select value={form.dietary_preference ?? 'omnivore'} onValueChange={v => setForm({...form, dietary_preference: v})}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="omnivore">Omnivore (anything)</SelectItem>
                <SelectItem value="pescatarian">Pescatarian (fish + plants)</SelectItem>
                <SelectItem value="vegetarian">Vegetarian (eggs + dairy)</SelectItem>
                <SelectItem value="vegan">Vegan (plant-only)</SelectItem>
              </SelectContent>
            </Select>
          </Field>
          <Field label="Daily step goal">
            <Input inputMode="numeric" value={form.step_goal ?? 10000} onChange={e => setForm({...form, step_goal: e.target.value})} />
          </Field>

        </div>
      </section>

      <section className="bg-card border border-border rounded-2xl p-5 shadow-card mt-4">
        <div className="flex items-center justify-between mb-3">
          <div>
            <h2 className="font-semibold">Macro targets</h2>
            <p className="text-xs text-muted-foreground">Auto-calculate from your stats</p>
          </div>
          <Switch checked={!!form.auto_targets} onCheckedChange={v => setForm({...form, auto_targets: v})} />
        </div>
        {form.auto_targets ? (
          <div className="text-sm space-y-2">
            <Preview title="Training day" t={preview.training} />
            <Preview title="Rest day" t={preview.rest} />
          </div>
        ) : (
          <div className="space-y-4">
            <div>
              <div className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-2">Training day</div>
              <div className="grid grid-cols-2 gap-2">
                <Field label="Calories"><Input inputMode="numeric" value={form.calorie_target ?? ''} onChange={e => setForm({...form, calorie_target: e.target.value})} /></Field>
                <Field label="Protein g"><Input inputMode="numeric" value={form.protein_target ?? ''} onChange={e => setForm({...form, protein_target: e.target.value})} /></Field>
                <Field label="Carbs g"><Input inputMode="numeric" value={form.carbs_target ?? ''} onChange={e => setForm({...form, carbs_target: e.target.value})} /></Field>
                <Field label="Fat g"><Input inputMode="numeric" value={form.fat_target ?? ''} onChange={e => setForm({...form, fat_target: e.target.value})} /></Field>
              </div>
            </div>
            <div>
              <div className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-2">Rest day</div>
              <div className="grid grid-cols-2 gap-2">
                <Field label="Calories"><Input inputMode="numeric" value={form.rest_calorie_target ?? ''} onChange={e => setForm({...form, rest_calorie_target: e.target.value})} /></Field>
                <Field label="Protein g"><Input inputMode="numeric" value={form.rest_protein_target ?? ''} onChange={e => setForm({...form, rest_protein_target: e.target.value})} /></Field>
                <Field label="Carbs g"><Input inputMode="numeric" value={form.rest_carbs_target ?? ''} onChange={e => setForm({...form, rest_carbs_target: e.target.value})} /></Field>
                <Field label="Fat g"><Input inputMode="numeric" value={form.rest_fat_target ?? ''} onChange={e => setForm({...form, rest_fat_target: e.target.value})} /></Field>
              </div>
            </div>
          </div>
        )}
      </section>

      <EquipmentSection value={equipment} onChange={setEquipment} />

      {/* NVIDIA API Key Section */}
      <section className="bg-card border border-border rounded-2xl p-5 shadow-card mt-4">
        <h2 className="font-semibold flex items-center gap-2 mb-2"><Cpu className="h-4 w-4" /> AI Coaching</h2>
        <p className="text-xs text-muted-foreground mb-3">
          Add your NVIDIA NIM API key (starts with nvapi-) to enable AI-powered daily coaching.
        </p>
        <div className="relative">
          <Input
            type={showApiKey ? 'text' : 'password'}
            placeholder={hasKey ? 'Key saved — enter a new key to replace it' : 'nvapi-...'}
            value={apiKeyInput}
            onChange={e => setApiKeyInput(e.target.value)}
            className="pr-10"
          />
          <button
            type="button"
            onClick={() => setShowApiKey(!showApiKey)}
            className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
          >
            {showApiKey ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
          </button>
        </div>
        <div className="flex gap-2 mt-3">
          <Button
            size="sm"
            disabled={saveKey.isPending || !apiKeyInput.trim()}
            onClick={() => saveKey.mutate(apiKeyInput.trim(), {
              onSuccess: () => { setApiKeyInput(''); toast.success('API key saved'); },
              onError: (e: any) => toast.error(e.message),
            })}
          >
            {hasKey ? 'Replace key' : 'Save key'}
          </Button>
          {hasKey && (
            <Button
              size="sm"
              variant="outline"
              disabled={saveKey.isPending}
              onClick={() => saveKey.mutate('', {
                onSuccess: () => { setApiKeyInput(''); toast.success('API key removed'); },
                onError: (e: any) => toast.error(e.message),
              })}
            >
              Remove
            </Button>
          )}
        </div>
        <p className="text-[10px] text-muted-foreground mt-2">
          Your key is stored write-only — it can never be read back by the app.
        </p>
        <p className="text-[10px] text-muted-foreground mt-1">
          Get your key from <a href="https://build.nvidia.com" target="_blank" rel="noopener noreferrer" className="underline">build.nvidia.com</a>
        </p>
      </section>

      <section className="bg-card border border-border rounded-2xl p-5 shadow-card mt-4">
        <h2 className="font-semibold flex items-center gap-2 mb-3"><Scale className="h-4 w-4" /> Log bodyweight</h2>
        {lastBw && <p className="text-xs text-muted-foreground mb-2">Last: {Number(lastBw.weight_kg)} kg on {lastBw.log_date}</p>}
        <div className="flex gap-2">
          <Input inputMode="decimal" placeholder="Today's weight (kg)" value={bw} onChange={e => setBw(e.target.value)} />
          <Button onClick={() => logBw.mutate()} disabled={logBw.isPending}>Log</Button>
        </div>
      </section>

      <Button onClick={() => save.mutate()} disabled={save.isPending} className="w-full mt-6 h-12 text-base">
        {save.isPending && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
        Save settings
      </Button>
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="space-y-1.5">
      <Label className="text-xs">{label}</Label>
      {children}
    </div>
  );
}

function Preview({ title, t }: { title: string; t: { calories: number; protein: number; carbs: number; fat: number } }) {
  return (
    <div className="flex items-center justify-between p-3 rounded-xl bg-secondary">
      <span className="text-sm font-medium">{title}</span>
      <span className="text-xs tabular-nums text-muted-foreground">
        <b className="text-foreground">{t.calories}</b> kcal · P{t.protein} C{t.carbs} F{t.fat}
      </span>
    </div>
  );
}

import { useState, useEffect } from 'react';
import PageHeader from '@/components/PageHeader';
import DayStrip from '@/components/DayStrip';
import { DateBanner } from '@/components/DateBanner';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/hooks/useAuth';
import { supabase } from '@/integrations/supabase/client';
import { useProfile } from '@/hooks/useProfile';
import { useDate } from '@/contexts/DateContext';
import { useQueryClient, useQuery, useMutation } from '@tanstack/react-query';
import { todayISO } from '@/lib/macros';
import { toast } from 'sonner';
import { LineChart, Line, ResponsiveContainer, XAxis, YAxis, Tooltip, CartesianGrid, ReferenceLine } from 'recharts';
import { Footprints } from 'lucide-react';

export default function Steps() {
  const { user } = useAuth();
  const { data: profile } = useProfile();
  const qc = useQueryClient();
  const { selectedDate: date, setSelectedDate: setDate, resetToToday } = useDate();
  const [val, setVal] = useState('');

  const { data: dayData } = useQuery({
    queryKey: ['steps', user?.id, date],
    enabled: !!user,
    queryFn: async () => {
      const { data } = await supabase.from('steps_log').select('*').eq('user_id', user!.id).eq('log_date', date).maybeSingle();
      return data;
    },
  });

  useEffect(() => { setVal(dayData ? String(dayData.steps) : ''); }, [dayData, date]);

  const { data: history = [] } = useQuery({
    queryKey: ['steps_history', user?.id],
    enabled: !!user,
    queryFn: async () => {
      const since = new Date(Date.now() - 30 * 86400000).toISOString().slice(0, 10);
      const { data } = await supabase.from('steps_log').select('*').eq('user_id', user!.id).gte('log_date', since).order('log_date');
      return data ?? [];
    },
  });

  const save = useMutation({
    mutationFn: async () => {
      const n = parseInt(val) || 0;
      const { error } = await supabase.from('steps_log').upsert({
        user_id: user!.id, log_date: date, steps: n,
      }, { onConflict: 'user_id,log_date' });
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success('Steps saved');
      qc.invalidateQueries({ queryKey: ['steps'] });
      qc.invalidateQueries({ queryKey: ['steps_history'] });
    },
  });

  const goal = profile?.step_goal ?? 10000;
  const isToday = date === todayISO();
  const subtitle = isToday ? 'today' : new Date(date + 'T00:00:00').toLocaleDateString(undefined, { weekday: 'long', month: 'short', day: 'numeric' });

  return (
    <div className="px-5">
      <PageHeader title="Steps" subtitle={subtitle} />

      <DayStrip date={date} onChange={setDate} />
      <DateBanner date={date} onGoToToday={resetToToday} />

      <section className="bg-card border border-border rounded-3xl p-6 shadow-card text-center">
        <Footprints className="h-8 w-8 mx-auto text-accent mb-2" />
        <Input
          inputMode="numeric"
          value={val}
          onChange={e => setVal(e.target.value.replace(/\D/g, ''))}
          className="text-5xl font-bold text-center h-20 tabular-nums border-0 bg-transparent shadow-none focus-visible:ring-0"
          placeholder="0"
        />
        <div className="text-sm text-muted-foreground mt-1">/ {goal.toLocaleString()} goal</div>
        <Button onClick={() => save.mutate()} className="mt-4 w-full h-11">Save steps</Button>
      </section>

      <section className="mt-6">
        <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider mb-2">Last 30 days</h2>
        <div className="bg-card border border-border rounded-2xl p-3 shadow-card h-56">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={history}>
              <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
              <XAxis dataKey="log_date" tick={{ fontSize: 10 }} tickFormatter={d => d.slice(5)} />
              <YAxis tick={{ fontSize: 10 }} />
              <Tooltip contentStyle={{ borderRadius: 12, border: '1px solid hsl(var(--border))', background: 'hsl(var(--card))' }} />
              <ReferenceLine y={goal} stroke="hsl(var(--accent))" strokeDasharray="3 3" />
              <Line type="monotone" dataKey="steps" stroke="hsl(var(--macro-cals))" strokeWidth={2.5} dot={{ r: 3 }} />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </section>
    </div>
  );
}

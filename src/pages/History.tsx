import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import PageHeader from '@/components/PageHeader';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useAuth } from '@/hooks/useAuth';
import { useExtendedHistory, type DateRange } from '@/hooks/useExtendedHistory';
import { supabase } from '@/integrations/supabase/client';
import { sumMacros } from '@/hooks/useDailyData';
import {
  getHistoryRangeBounds,
  enumerateDaysDescending,
  type HistoryRangePreset,
} from '@/lib/dateRange';
import { todayISO } from '@/lib/macros';
import { cn } from '@/lib/utils';

const RANGE_TABS: { value: DateRange; label: string }[] = [
  { value: '7d', label: '7 days' },
  { value: '30d', label: '30 days' },
  { value: '90d', label: '3 months' },
  { value: '180d', label: '6 months' },
  { value: 'all', label: 'All time' },
];

const PRESETS: { value: HistoryRangePreset; label: string }[] = [
  { value: '7d', label: '7 days' },
  { value: '30d', label: '30 days' },
  { value: '3m', label: '3 months' },
  { value: '6m', label: '6 months' },
  { value: 'all', label: 'All time' },
];

export default function History() {
  const [rangeTab, setRangeTab] = useState<DateRange>('30d');
  const { data: extendedData, isLoading: extendedLoading } = useExtendedHistory(rangeTab);

  const chartData = useMemo(() => {
    if (!extendedData?.dailySummaries) return [];
    return extendedData.dailySummaries
      .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime())
      .map(day => ({
        date: new Date(day.date + 'T12:00:00').toLocaleDateString(undefined, { month: 'short', day: 'numeric' }),
        calories: day.calories,
        target: day.calorieTarget,
        protein: day.protein,
      }));
  }, [extendedData]);

  const stats = useMemo(() => {
    if (!extendedData?.dailySummaries) return null;
    const days = extendedData.dailySummaries;
    const trainedDays = days.filter(d => d.hasWorkout).length;
    const avgProtein = Math.round(days.reduce((sum, d) => sum + d.protein, 0) / days.length);
    const consistency = Math.round((trainedDays / days.length) * 100);
    return { avgProtein, consistency, trainedDays, totalDays: days.length };
  }, [extendedData]);

  return (
    <div className="px-5 pb-8">
      <PageHeader title="History" subtitle="Daily totals across your log" />

      <Tabs value={rangeTab} onValueChange={v => setRangeTab(v as DateRange)} className="mb-6">
        <TabsList className="grid w-full grid-cols-5 h-10">
          {RANGE_TABS.map(tab => (
            <TabsTrigger key={tab.value} value={tab.value} className="text-xs">
              {tab.label}
            </TabsTrigger>
          ))}
        </TabsList>
      </Tabs>

      {stats && (
        <div className="grid grid-cols-3 gap-2 mb-6">
          <div className="rounded-xl border border-border bg-card p-3">
            <div className="text-[10px] uppercase tracking-wider text-muted-foreground font-semibold mb-1">Avg Protein</div>
            <div className="text-lg font-bold">{stats.avgProtein}g</div>
          </div>
          <div className="rounded-xl border border-border bg-card p-3">
            <div className="text-[10px] uppercase tracking-wider text-muted-foreground font-semibold mb-1">Consistency</div>
            <div className="text-lg font-bold">{stats.consistency}%</div>
          </div>
          <div className="rounded-xl border border-border bg-card p-3">
            <div className="text-[10px] uppercase tracking-wider text-muted-foreground font-semibold mb-1">Trained Days</div>
            <div className="text-lg font-bold">{stats.trainedDays}/{stats.totalDays}</div>
          </div>
        </div>
      )}

      {chartData.length > 0 && (
        <div className="rounded-2xl border border-border bg-card shadow-card p-4 mb-6">
          <h2 className="text-xs font-bold uppercase tracking-wider text-muted-foreground mb-3">Daily Calories</h2>
          <ResponsiveContainer width="100%" height={300}>
            <LineChart data={chartData}>
              <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
              <XAxis dataKey="date" stroke="hsl(var(--muted-foreground))" style={{ fontSize: '11px' }} />
              <YAxis stroke="hsl(var(--muted-foreground))" style={{ fontSize: '11px' }} />
              <Tooltip
                contentStyle={{ backgroundColor: 'hsl(var(--card))', border: '1px solid hsl(var(--border))' }}
                labelStyle={{ color: 'hsl(var(--foreground))' }}
              />
              <Line type="monotone" dataKey="calories" stroke="hsl(var(--accent))" strokeWidth={2} dot={false} name="Calories" />
              <Line type="monotone" dataKey="target" stroke="hsl(var(--muted-foreground))" strokeWidth={1} strokeDasharray="5 5" dot={false} name="Target" />
            </LineChart>
          </ResponsiveContainer>
        </div>
      )}

      {extendedData?.personalBests && (
        <section className="bg-card border border-border rounded-2xl p-4 shadow-card mb-6">
          <h2 className="text-xs font-bold uppercase tracking-wider text-muted-foreground mb-3">Personal Bests</h2>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {extendedData.personalBests.highestDayProtein && (
              <div className="rounded-xl border border-border/80 p-3 bg-secondary/30">
                <div className="text-[10px] uppercase tracking-wider text-muted-foreground font-semibold mb-1">Highest Protein</div>
                <div className="text-xl font-bold tabular-nums">{Math.round(extendedData.personalBests.highestDayProtein.value)}g</div>
                <div className="text-[11px] text-muted-foreground mt-0.5">
                  {new Date(extendedData.personalBests.highestDayProtein.date + 'T12:00:00').toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}
                </div>
              </div>
            )}
            {extendedData.personalBests.highestWorkoutVolume && (
              <div className="rounded-xl border border-border/80 p-3 bg-secondary/30">
                <div className="text-[10px] uppercase tracking-wider text-muted-foreground font-semibold mb-1">Highest Volume</div>
                <div className="text-xl font-bold tabular-nums">{Math.round(extendedData.personalBests.highestWorkoutVolume.value).toLocaleString()}</div>
                <div className="text-[11px] text-muted-foreground mt-0.5">
                  {new Date(extendedData.personalBests.highestWorkoutVolume.date + 'T12:00:00').toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}
                </div>
              </div>
            )}
            {extendedData.personalBests.bestCalorieAccuracy && (
              <div className="rounded-xl border border-border/80 p-3 bg-secondary/30">
                <div className="text-[10px] uppercase tracking-wider text-muted-foreground font-semibold mb-1">Best Accuracy</div>
                <div className="text-xl font-bold tabular-nums">{Math.round(extendedData.personalBests.bestCalorieAccuracy.accuracy)}%</div>
                <div className="text-[11px] text-muted-foreground mt-0.5">
                  {new Date(extendedData.personalBests.bestCalorieAccuracy.date + 'T12:00:00').toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}
                </div>
              </div>
            )}
            {extendedData.personalBests.longestStreak > 0 && (
              <div className="rounded-xl border border-border/80 p-3 bg-secondary/30">
                <div className="text-[10px] uppercase tracking-wider text-muted-foreground font-semibold mb-1">Longest Streak</div>
                <div className="text-xl font-bold tabular-nums">{extendedData.personalBests.longestStreak} day{extendedData.personalBests.longestStreak === 1 ? '' : 's'}</div>
              </div>
            )}
          </div>
        </section>
      )}

      {(rangeTab === '90d' || rangeTab === '180d' || rangeTab === 'all') && extendedData?.monthlyAverages && extendedData.monthlyAverages.length > 0 && (
        <section className="bg-card border border-border rounded-2xl p-4 shadow-card mb-6">
          <h2 className="text-xs font-bold uppercase tracking-wider text-muted-foreground mb-3">Monthly Averages</h2>
          <div className="space-y-3">
            {extendedData.monthlyAverages.map((month, idx) => (
              <div key={idx} className="grid grid-cols-2 sm:grid-cols-4 gap-2 p-2 rounded-lg border border-border/50 bg-secondary/20">
                <div>
                  <div className="text-[10px] uppercase tracking-wider text-muted-foreground font-semibold mb-1">Month</div>
                  <div className="font-semibold text-sm">{new Date(month.month + '-01T12:00:00').toLocaleDateString(undefined, { month: 'long', year: '2-digit' })}</div>
                </div>
                <div>
                  <div className="text-[10px] uppercase tracking-wider text-muted-foreground font-semibold mb-1">Avg Calories</div>
                  <div className="text-sm">{month.avgCalories} / {month.avgCalorieTarget}</div>
                </div>
                <div>
                  <div className="text-[10px] uppercase tracking-wider text-muted-foreground font-semibold mb-1">Avg Protein</div>
                  <div className="text-sm">{month.avgProtein}g / {month.avgProteinTarget}g</div>
                </div>
                <div>
                  <div className="text-[10px] uppercase tracking-wider text-muted-foreground font-semibold mb-1">Training / Muscle</div>
                  <div className="text-sm">{month.daysPerWeek}/wk · {month.mostTrainedMuscle}</div>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {extendedLoading ? (
        <div className="text-muted-foreground text-sm py-12">Loading…</div>
      ) : extendedData?.dailySummaries && extendedData.dailySummaries.length > 0 ? (
        <div className="rounded-2xl border border-border bg-card shadow-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm min-w-[720px]">
              <thead>
                <tr className="border-b border-border bg-secondary/50 text-left text-[10px] uppercase tracking-wider text-muted-foreground">
                  <th className="px-3 py-2.5 font-semibold whitespace-nowrap">Date</th>
                  <th className="px-3 py-2.5 font-semibold text-right tabular-nums">Cal</th>
                  <th className="px-3 py-2.5 font-semibold text-right tabular-nums">P</th>
                  <th className="px-3 py-2.5 font-semibold text-right tabular-nums">C</th>
                  <th className="px-3 py-2.5 font-semibold text-right tabular-nums">F</th>
                  <th className="px-3 py-2.5 font-semibold text-right tabular-nums">Steps</th>
                  <th className="px-3 py-2.5 font-semibold text-right tabular-nums">Vol (kg)</th>
                </tr>
              </thead>
              <tbody>
                {extendedData.dailySummaries.map(day => {
                  const d = new Date(day.date + 'T12:00:00');
                  const isToday = day.date === todayISO();
                  return (
                    <tr
                      key={day.date}
                      className={cn('border-b border-border/80 last:border-0', isToday && 'bg-accent/10')}
                    >
                      <td className="px-3 py-2.5 whitespace-nowrap">
                        <span className="font-medium">{d.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' })}</span>
                        {isToday && <span className="ml-1.5 text-[10px] text-accent-foreground font-semibold">Today</span>}
                      </td>
                      <td className="px-3 py-2.5 text-right tabular-nums">{Math.round(day.calories) || '—'}</td>
                      <td className="px-3 py-2.5 text-right tabular-nums text-muted-foreground">{Math.round(day.protein) || '—'}</td>
                      <td className="px-3 py-2.5 text-right tabular-nums text-muted-foreground">{Math.round(day.carbs) || '—'}</td>
                      <td className="px-3 py-2.5 text-right tabular-nums text-muted-foreground">{Math.round(day.fat) || '—'}</td>
                      <td className="px-3 py-2.5 text-right tabular-nums">{day.steps ? day.steps.toLocaleString() : '—'}</td>
                      <td className="px-3 py-2.5 text-right tabular-nums">{day.workoutVolume ? Math.round(day.workoutVolume).toLocaleString() : '—'}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div className="text-muted-foreground text-sm py-12 text-center">No data for this range</div>
      )}
    </div>
  );
}

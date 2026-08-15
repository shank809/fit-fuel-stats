import { useState, useEffect, useMemo } from 'react';
import { useMutation } from '@tanstack/react-query';
import { Sparkles, Loader as Loader2, CircleAlert as AlertCircle, RefreshCw } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import { useProfile } from '@/hooks/useProfile';
import { useHasNvidiaKey } from '@/hooks/useNvidiaKey';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

interface WeeklySummaryProps {
  weekStart: string;
  weekEnd: string;
  weeklyData: {
    dailyCalories: number[];
    dailyProtein: number[];
    dailySteps: number[];
    workoutCount: number;
    volumeByMuscle: Record<string, number>;
    avgRecoveryScore: number | null;
  };
}

interface WeeklySummaryResponse {
  summary: string;
  patterns: string[];
  nextWeek: string[];
}

export function AIWeeklySummary({ weekStart, weekEnd, weeklyData }: WeeklySummaryProps) {
  const { user } = useAuth();
  const { data: profile } = useProfile();
  const [cachedResponse, setCachedResponse] = useState<WeeklySummaryResponse | null>(null);
  const [cacheTime, setCacheTime] = useState<number | null>(null);

  const { data: hasKey } = useHasNvidiaKey();
  const nvidiaKey = hasKey ? 'stored' : '';

  // Check cache validity (2 hours for weekly)
  const isCacheValid = useMemo(() => {
    if (!cacheTime) return false;
    return Date.now() - cacheTime < 2 * 60 * 60 * 1000;
  }, [cacheTime]);

  const generateSummary = useMutation({
    mutationFn: async () => {
      const key = (nvidiaKey || '').trim();
      if (!key) {
        throw new Error('Add your NVIDIA API key in Settings to enable coaching');
      }

      const { data, error } = await supabase.functions.invoke('nvidia-coaching', {
        body: {
                    mode: 'weekly',
          coachingData: { weekStart, weekEnd, ...weeklyData },
        },
      });

      if (error) {
        console.error('[AIWeeklySummary] edge function transport error', error);
        throw new Error(`Summary request failed: ${error.message || 'network error'}`);
      }
      if (data?.error) {
        console.error('[AIWeeklySummary] summary error response', data);
        throw new Error(data.error);
      }

      return parseSummaryResponse(data?.content || '');
    },
    onSuccess: (data) => {
      setCachedResponse(data);
      setCacheTime(Date.now());
    },
  });


  // Load cached response from localStorage
  useEffect(() => {
    const cached = localStorage.getItem(`weekly_summary_${user?.id}_${weekStart}`);
    if (cached) {
      try {
        const parsed = JSON.parse(cached);
        setCachedResponse(parsed.response);
        setCacheTime(parsed.timestamp);
      } catch {}
    }
  }, [user?.id, weekStart]);

  // Save to localStorage
  useEffect(() => {
    if (cachedResponse && cacheTime) {
      localStorage.setItem(`weekly_summary_${user?.id}_${weekStart}`, JSON.stringify({
        response: cachedResponse,
        timestamp: cacheTime,
      }));
    }
  }, [cachedResponse, cacheTime, user?.id, weekStart]);

  if (!nvidiaKey) {
    return null;
  }

  const showResponse = cachedResponse || generateSummary.data;

  return (
    <div className="bg-card border border-border rounded-2xl p-4 shadow-card">
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2">
          <Sparkles className="h-4 w-4 text-primary" />
          <h3 className="text-sm font-semibold">AI Weekly Summary</h3>
        </div>
        {!generateSummary.isPending && (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => generateSummary.mutate()}
            className="h-7 px-2 text-xs"
          >
            <RefreshCw className="h-3 w-3 mr-1" />
            {isCacheValid ? 'Refresh' : 'Generate'}
          </Button>
        )}
      </div>

      {generateSummary.isPending && (
        <div className="flex items-center justify-center py-8">
          <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
          <span className="ml-2 text-sm text-muted-foreground">Analyzing your week...</span>
        </div>
      )}

      {generateSummary.isError && !cachedResponse && (
        <div className="flex items-center gap-2 text-destructive text-sm py-4">
          <AlertCircle className="h-4 w-4" />
          <span>{generateSummary.error?.message || 'Failed to generate summary'}</span>
        </div>
      )}

      {showResponse && !generateSummary.isPending && (
        <div className="space-y-4">
          <SummarySection
            title="Week Summary"
            content={showResponse.summary}
            color="summary"
          />
          <SummarySection
            title="Patterns"
            content={showResponse.patterns}
            color="patterns"
            isList
          />
          <SummarySection
            title="Next Week Targets"
            content={showResponse.nextWeek}
            color="targets"
            isList
          />
        </div>
      )}
    </div>
  );
}

function parseSummaryResponse(content: string): WeeklySummaryResponse {
  const sections = {
    summary: '',
    patterns: [] as string[],
    nextWeek: [] as string[],
  };

  const summaryMatch = content.match(/WEEK SUMMARY:?\s*([\s\S]*?)(?=PATTERNS:|$)/i);
  const patternsMatch = content.match(/PATTERNS:?\s*([\s\S]*?)(?=NEXT WEEK|NEXT WEEK TARGETS:|$)/i);
  const nextWeekMatch = content.match(/NEXT WEEK(?: TARGETS)?:?\s*([\s\S]*?)$/i);

  if (summaryMatch) sections.summary = summaryMatch[1].trim();
  if (patternsMatch) {
    const bullets = patternsMatch[1]
      .split(/\n/)
      .map(l => l.replace(/^[\-\*•]\s*/, '').trim())
      .filter(l => l.length > 0);
    sections.patterns = bullets.length > 0 ? bullets : [patternsMatch[1].trim()];
  }
  if (nextWeekMatch) {
    const bullets = nextWeekMatch[1]
      .split(/\n/)
      .map(l => l.replace(/^[\-\*•]\s*/, '').trim())
      .filter(l => l.length > 0);
    sections.nextWeek = bullets.length > 0 ? bullets : [nextWeekMatch[1].trim()];
  }

  if (!sections.summary && !sections.patterns.length && !sections.nextWeek.length) {
    sections.summary = content;
  }

  return sections;
}

function SummarySection({
  title,
  content,
  color,
  isList,
}: {
  title: string;
  content: string | string[];
  color: 'summary' | 'patterns' | 'targets';
  isList?: boolean;
}) {
  const colors = {
    summary: 'bg-sky-500/10 border-sky-500/20',
    patterns: 'bg-amber-500/10 border-amber-500/20',
    targets: 'bg-emerald-500/10 border-emerald-500/20',
  };

  return (
    <div className={cn('rounded-xl p-3 border', colors[color])}>
      <div className="text-[10px] uppercase tracking-wider font-semibold text-muted-foreground mb-1.5">
        {title}
      </div>
      {isList && Array.isArray(content) ? (
        <ul className="text-xs space-y-1.5">
          {content.map((item, i) => (
            <li key={i} className="flex items-start gap-2">
              <span className="text-primary">-</span>
              <span>{item}</span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-xs leading-relaxed">{content as string}</p>
      )}
    </div>
  );
}

import { useState, useEffect, useMemo } from 'react';
import { useMutation } from '@tanstack/react-query';
import { Sparkles, Loader as Loader2, CircleAlert as AlertCircle, RefreshCw } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import { useProfile } from '@/hooks/useProfile';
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

  const nvidiaKey = profile?.nvidia_api_key;

  // Check cache validity (2 hours for weekly)
  const isCacheValid = useMemo(() => {
    if (!cacheTime) return false;
    return Date.now() - cacheTime < 2 * 60 * 60 * 1000;
  }, [cacheTime]);

  const generateSummary = useMutation({
    mutationFn: async () => {
      if (!nvidiaKey || !nvidiaKey.startsWith('nvapi-')) {
        throw new Error('NVIDIA API key not configured');
      }

      const systemPrompt = `You are a fitness coach reviewing a client's week. Analyse their data and give:
WEEK SUMMARY (3 sentences): what went well and what didn't based on actual numbers.
PATTERNS (2 bullet points): identify the biggest nutrition or training pattern that needs addressing.
NEXT WEEK TARGETS (3 bullet points): specific measurable targets for next week based on this week's gaps.`;

      const response = await fetch('https://integrate.api.nvidia.com/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${nvidiaKey}`,
        },
        body: JSON.stringify({
          model: 'meta/llama-3.1-70b-instruct',
          messages: [
            { role: 'system', content: systemPrompt },
            { role: 'user', content: `Here is my fitness data for the week of ${weekStart} to ${weekEnd}:\n\n${JSON.stringify(weeklyData, null, 2)}` },
          ],
          temperature: 0.7,
          max_tokens: 600,
        }),
      });

      if (!response.ok) {
        const text = await response.text();
        throw new Error(`API error: ${response.status}`);
      }

      const data = await response.json();
      const content = data.choices?.[0]?.message?.content || '';

      const sections = parseSummaryResponse(content);
      return sections;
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

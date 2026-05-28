import { useState, useEffect, useMemo } from 'react';
import { useMutation, useQuery } from '@tanstack/react-query';
import { Sparkles, Loader as Loader2, CircleAlert as AlertCircle, RefreshCw } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import { useProfile } from '@/hooks/useProfile';
import { Link } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import type { MuscleGroup } from '@/lib/macros';

interface AICoachingProps {
  foods: any[];
  workouts: any[];
  steps: number;
  targets: { calories: number; protein: number; carbs: number; fat: number };
  tags: Record<string, MuscleGroup>;
  recoveryScore: number | null;
  date: string;
}

interface CoachingResponse {
  recovery: string;
  today: string;
  tomorrow: string[];
  recipe: string;
}

export function AICoaching({ foods, workouts, steps, targets, tags, recoveryScore, date }: AICoachingProps) {
  const { user } = useAuth();
  const { data: profile } = useProfile();
  const [cachedResponse, setCachedResponse] = useState<CoachingResponse | null>(null);
  const [cacheTime, setCacheTime] = useState<number | null>(null);

  const nvidiaKey = profile?.nvidia_api_key;

  // Check cache validity (30 minutes)
  const isCacheValid = useMemo(() => {
    if (!cacheTime) return false;
    return Date.now() - cacheTime < 30 * 60 * 1000;
  }, [cacheTime]);

  // Build the prompt data
  const coachingData = useMemo(() => {
    const foodItems = foods.map(f => ({
      name: f.name,
      meal: f.meal,
      time: f.logged_at ? new Date(f.logged_at).toLocaleTimeString() : null,
      protein: Math.round(Number(f.protein)),
      carbs: Math.round(Number(f.carbs)),
      fat: Math.round(Number(f.fat)),
      calories: Math.round(Number(f.calories)),
    }));

    const workoutData = workouts.map(w => ({
      name: w.name || 'Workout',
      exercises: (w.workout_sets || []).map((s: any) => ({
        exercise: s.exercise,
        sets: `${s.weight_kg || 0}kg x ${s.reps || 0}`,
      })),
    }));

    const totals = {
      calories: foods.reduce((s, f) => s + Number(f.calories), 0),
      protein: foods.reduce((s, f) => s + Number(f.protein), 0),
      carbs: foods.reduce((s, f) => s + Number(f.carbs), 0),
      fat: foods.reduce((s, f) => s + Number(f.fat), 0),
    };

    return {
      date,
      foods: foodItems,
      workouts: workoutData,
      steps,
      targets,
      consumed: totals,
      recoveryScore,
    };
  }, [foods, workouts, steps, targets, recoveryScore, date]);

  const generateCoaching = useMutation({
    mutationFn: async () => {
      if (!nvidiaKey || !nvidiaKey.startsWith('nvapi-')) {
        throw new Error('NVIDIA API key not configured');
      }

      const systemPrompt = `You are a precision fitness and nutrition coach. Analyse the user's data and respond in exactly four sections:
RECOVERY (2 sentences): score readiness 1-10 and explain why.
TODAY (2-3 sentences): assess nutrition and training so far, be specific about gaps.
TOMORROW (3 bullet points): specific actionable recommendations referencing actual numbers from their data, not generic advice.
RECIPE (1 suggestion): one specific meal that closes the biggest macro gap, fits remaining calories, avoids foods already logged today, state meal name ingredients and exact macros.`;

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
            { role: 'user', content: `Here is my fitness data for today:\n\n${JSON.stringify(coachingData, null, 2)}` },
          ],
          temperature: 0.7,
          max_tokens: 800,
        }),
      });

      if (!response.ok) {
        const text = await response.text();
        throw new Error(`API error: ${response.status} - ${text}`);
      }

      const data = await response.json();
      const content = data.choices?.[0]?.message?.content || '';

      // Parse the response into sections
      const sections = parseCoachingResponse(content);
      return sections;
    },
    onSuccess: (data) => {
      setCachedResponse(data);
      setCacheTime(Date.now());
    },
  });

  // Load cached response from localStorage on mount
  useEffect(() => {
    const cached = localStorage.getItem(`coaching_${user?.id}_${date}`);
    if (cached) {
      try {
        const parsed = JSON.parse(cached);
        setCachedResponse(parsed.response);
        setCacheTime(parsed.timestamp);
      } catch {}
    }
  }, [user?.id, date]);

  // Save to localStorage when we get a new response
  useEffect(() => {
    if (cachedResponse && cacheTime) {
      localStorage.setItem(`coaching_${user?.id}_${date}`, JSON.stringify({
        response: cachedResponse,
        timestamp: cacheTime,
      }));
    }
  }, [cachedResponse, cacheTime, user?.id, date]);

  if (!nvidiaKey) {
    return (
      <div className="bg-card border border-border rounded-2xl p-4 shadow-card">
        <div className="flex items-center gap-2 mb-2">
          <Sparkles className="h-4 w-4 text-muted-foreground" />
          <h3 className="text-sm font-semibold">AI Coaching</h3>
        </div>
        <p className="text-xs text-muted-foreground mb-3">
          Add your NVIDIA API key in Settings to get personalized AI coaching.
        </p>
        <Link to="/settings">
          <Button variant="outline" size="sm" className="w-full">
            Configure AI Key
          </Button>
        </Link>
      </div>
    );
  }

  if (generateCoaching.isError && !cachedResponse) {
    return (
      <div className="bg-card border border-destructive/30 rounded-2xl p-4 shadow-card">
        <div className="flex items-center gap-2 mb-2 text-destructive">
          <AlertCircle className="h-4 w-4" />
          <h3 className="text-sm font-semibold">AI Coaching Error</h3>
        </div>
        <p className="text-xs text-muted-foreground mb-3">
          {generateCoaching.error?.message || 'Failed to generate coaching'}
        </p>
        <Button variant="outline" size="sm" onClick={() => generateCoaching.mutate()}>
          Try Again
        </Button>
      </div>
    );
  }

  const showResponse = cachedResponse || generateCoaching.data;

  return (
    <div className="bg-card border border-border rounded-2xl p-4 shadow-card">
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2">
          <Sparkles className="h-4 w-4 text-primary" />
          <h3 className="text-sm font-semibold">AI Coaching</h3>
        </div>
        {!generateCoaching.isPending && (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => generateCoaching.mutate()}
            className="h-7 px-2 text-xs"
          >
            <RefreshCw className="h-3 w-3 mr-1" />
            {isCacheValid ? 'Refresh' : 'Generate'}
          </Button>
        )}
      </div>

      {generateCoaching.isPending && (
        <div className="flex items-center justify-center py-8">
          <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
          <span className="ml-2 text-sm text-muted-foreground">Analyzing your data...</span>
        </div>
      )}

      {showResponse && !generateCoaching.isPending && (
        <div className="space-y-4">
          <CoachingSection
            title="Recovery"
            content={showResponse.recovery}
            color="recovery"
          />
          <CoachingSection
            title="Today"
            content={showResponse.today}
            color="today"
          />
          <CoachingSection
            title="Tomorrow"
            content={showResponse.tomorrow}
            color="tomorrow"
            isList
          />
          <CoachingSection
            title="Recipe Suggestion"
            content={showResponse.recipe}
            color="recipe"
          />
        </div>
      )}
    </div>
  );
}

function parseCoachingResponse(content: string): CoachingResponse {
  const sections = {
    recovery: '',
    today: '',
    tomorrow: [] as string[],
    recipe: '',
  };

  // Try to parse by section headers
  const recoveryMatch = content.match(/RECOVERY:?\s*([\s\S]*?)(?=TODAY:|$)/i);
  const todayMatch = content.match(/TODAY:?\s*([\s\S]*?)(?=TOMORROW:|$)/i);
  const tomorrowMatch = content.match(/TOMORROW:?\s*([\s\S]*?)(?=RECIPE:|$)/i);
  const recipeMatch = content.match(/RECIPE:?\s*([\s\S]*?)$/i);

  if (recoveryMatch) sections.recovery = recoveryMatch[1].trim();
  if (todayMatch) sections.today = todayMatch[1].trim();
  if (tomorrowMatch) {
    // Parse bullet points
    const bullets = tomorrowMatch[1]
      .split(/\n/)
      .map(l => l.replace(/^[\-\*•]\s*/, '').trim())
      .filter(l => l.length > 0);
    sections.tomorrow = bullets.length > 0 ? bullets : [tomorrowMatch[1].trim()];
  }
  if (recipeMatch) sections.recipe = recipeMatch[1].trim();

  // Fallback: if parsing failed, use the whole content in recovery
  if (!sections.recovery && !sections.today && !sections.tomorrow.length && !sections.recipe) {
    sections.recovery = content;
  }

  return sections;
}

function CoachingSection({
  title,
  content,
  color,
  isList,
}: {
  title: string;
  content: string | string[];
  color: 'recovery' | 'today' | 'tomorrow' | 'recipe';
  isList?: boolean;
}) {
  const colors = {
    recovery: 'bg-emerald-500/10 border-emerald-500/20',
    today: 'bg-sky-500/10 border-sky-500/20',
    tomorrow: 'bg-amber-500/10 border-amber-500/20',
    recipe: 'bg-purple-500/10 border-purple-500/20',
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

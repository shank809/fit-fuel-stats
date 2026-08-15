import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
};

const dailyPrompt = `You are a precision fitness and nutrition coach. Analyse the user's data and respond in exactly four sections:
RECOVERY (2 sentences): score readiness 1-10 and explain why.
TODAY (2-3 sentences): assess nutrition and training so far, be specific about gaps.
TOMORROW (3 bullet points): specific actionable recommendations referencing actual numbers from their data, not generic advice.
RECIPE (1 suggestion): one specific meal that closes the biggest macro gap, fits remaining calories, avoids foods already logged today, state meal name ingredients and exact macros.`;

const weeklyPrompt = `You are a fitness coach reviewing a client's week. Analyse their data and give:
WEEK SUMMARY (3 sentences): what went well and what didn't based on actual numbers.
PATTERNS (2 bullet points): identify the biggest nutrition or training pattern that needs addressing.
NEXT WEEK TARGETS (3 bullet points): specific measurable targets for next week based on this week's gaps.`;

function buildWorkoutPrompt(d: Record<string, unknown>) {
  const dumbbells = Array.isArray(d.available_dumbbells) ? d.available_dumbbells as number[] : [];
  const plates = Array.isArray(d.available_plates) ? d.available_plates as number[] : [];
  const inv = Array.isArray(d.plate_inventory_pairs)
    ? (d.plate_inventory_pairs as Array<{ size_kg: number; pairs: number }>)
        .map(p => `${p.pairs}x pair of ${p.size_kg}kg`).join(", ")
    : "";
  const maxBar = Number(d.max_ez_bar_load_kg) || 0;
  const dbList = dumbbells.length ? dumbbells.join(", ") + " kg" : "none";

  return `You are a precision strength coach with access to this user's complete training history and their exact home equipment. Generate a workout session.

EQUIPMENT RULES — CRITICAL:
The user only has these dumbbells: ${dbList}
${d.has_ez_bar ? `The user's EZ bar / barbell max load is: ${maxBar}kg (bar ${d.bar_weight_kg}kg, plates owned: ${inv || (plates.join(", ") + "kg") || "none"}).` : "The user has NO EZ bar or barbell — do not prescribe any barbell exercise."}
${d.has_bench ? `Bench available: ${d.bench_type}.` : "No bench — do not prescribe bench-based exercises."}
${d.has_pullup_bar ? "Pull up bar available." : "No pull up bar — do not prescribe pull ups or chin ups."}
${d.other_equipment ? `Other equipment: ${d.other_equipment}.` : ""}
Never suggest a weight that is not in the available dumbbell list or that exceeds the max EZ bar load.
For dumbbell exercises, only suggest weights from this exact list: ${dbList}.
For EZ bar / barbell exercises, only suggest loads up to ${maxBar}kg, in increments achievable with the available plate pairs.
Use 0 for weight when the exercise is bodyweight.

PROGRESSION RULES:
Base every weight suggestion on the actual last session data provided. Never invent weights.
If the user did an exercise at Wkg x R reps last time:
- reps at top of range (12+): move to the next weight available in their equipment
- reps in middle of range (8-11): same weight, add 1-2 reps
- reps at bottom of range (6-7): same weight, same reps, focus on form
Always state the previous performance before the new target in the "why" field.
Format: "Last session: 14kg x 12. Today: try 14kg x 13 or move to next available weight".
If there is no history for an exercise, say so and start conservatively from the lightest sensible available weight.

SESSION RULES:
1. Recommend 4-6 exercises only, compounds before isolation.
2. If body feel is tired or very fatigued, reduce volume by 20% and say so in the reasoning.
3. If areas to avoid are specified, exclude exercises that stress those areas.

OUTPUT FORMAT — respond with raw JSON only, no markdown fences, no text before or after:
{"exercises":[{"exercise":"Dumbbell Bench Press","sets":4,"reps":8,"weight":16,"why":"Last session: 14kg x 12. Today: 16kg x 8 as the next available dumbbell."}],"success":"one sentence on what success looks like today"}`;
}


const workoutFeedbackPrompt = `You are a precision strength coach reviewing a session the user just completed. Use the actual numbers provided. Respond in exactly this format:
VOLUME: one sentence comparing today's volume to the last session for this muscle, including the percentage change.
BESTS: one sentence naming any personal bests hit today, or say none were hit.
NEXT: one sentence on what to focus on next session for this muscle.
REST: state the recommended number of rest days before training this muscle again, as a number followed by a short reason.`;


// Always return HTTP 200 so the error text reaches the browser
// (supabase.functions.invoke swallows non-2xx bodies).
function json(payload: unknown) {
  return new Response(JSON.stringify(payload), {
    status: 200,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    // Authenticate the caller — the API key is never accepted from the client.
    const authHeader = req.headers.get("Authorization") ?? "";
    if (!authHeader.startsWith("Bearer ")) {
      return json({ error: "Please sign in to use AI coaching" });
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const userClient = createClient(supabaseUrl, Deno.env.get("SUPABASE_ANON_KEY")!, {
      global: { headers: { Authorization: authHeader } },
    });
    const { data: userData, error: userErr } = await userClient.auth.getUser();
    const userId = userData?.user?.id;
    if (userErr || !userId) {
      return json({ error: "Please sign in to use AI coaching" });
    }

    // Read the caller's own key with the service role — clients cannot read it.
    const adminClient = createClient(supabaseUrl, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
    const { data: keyRow } = await adminClient
      .from("user_api_keys")
      .select("nvidia_api_key")
      .eq("user_id", userId)
      .maybeSingle();
    const rawKey = (keyRow?.nvidia_api_key ?? "").trim();

    const body = await req.json().catch(() => ({}));
    const feature = typeof body?.feature === "string" ? body.feature : "";
    const isWorkout = feature === "workout_coach" || feature === "workout_feedback";

    let mode = body?.mode === "weekly" ? "weekly" : "daily";
    let systemPrompt = mode === "weekly" ? weeklyPrompt : dailyPrompt;
    let userPrefix = mode === "weekly"
      ? "Here is my fitness data for the week"
      : "Here is my fitness data for today";
    let coachingData = body?.coachingData;

    if (isWorkout) {
      mode = feature;
      const { nvidiaKey: _k, ...rest } = body as Record<string, unknown>;
      coachingData = rest;
      systemPrompt = feature === "workout_coach"
        ? buildWorkoutPrompt(coachingData as Record<string, unknown>)
        : workoutFeedbackPrompt;
      userPrefix = feature === "workout_coach"
        ? "Here is my complete training history and today's check-in"
        : "Here is the session I just completed";
    }

    if (!rawKey) {
      return json({ error: "Add your NVIDIA API key in Settings to enable coaching" });
    }
    if (!rawKey.startsWith("nvapi-")) {
      return json({ error: "API key invalid — NVIDIA keys start with 'nvapi-'. Check your key in Settings" });
    }
    if (!coachingData) {
      return json({ error: "No data to analyse yet — log some food or training first" });
    }

    const requestBody = {
      model: "meta/llama-3.1-8b-instruct",
      messages: [
        { role: "system", content: systemPrompt },
        {
          role: "user",
          content: `${userPrefix}:\n\n${JSON.stringify(coachingData, null, 2)}`,
        },
      ],
      max_tokens: isWorkout ? 700 : 450,
      temperature: 0.5,
      stream: false,
    };



    console.log("nvidia-coaching request", {
      mode,
      model: requestBody.model,
      payloadBytes: JSON.stringify(requestBody).length,
    });

    let r: Response;
    try {
      r = await fetch("https://integrate.api.nvidia.com/v1/chat/completions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${rawKey}`,
        },
        body: JSON.stringify(requestBody),
        signal: AbortSignal.timeout(45_000),
      });
    } catch (netErr) {
      console.error("nvidia-coaching network failure", netErr);
      return json({ error: "NVIDIA service unavailable — try again in a few minutes" });
    }



    if (!r.ok) {
      const text = await r.text();
      console.error("NVIDIA API error", r.status, text.slice(0, 2000));
      let detail = "";
      try {
        const parsed = JSON.parse(text);
        detail = parsed?.detail || parsed?.error?.message || parsed?.message || "";
      } catch {
        detail = text.slice(0, 300);
      }

      if (r.status === 401 || r.status === 403) {
        return json({ error: "API key invalid — check your key in Settings", status: r.status, detail });
      }
      if (r.status === 402) {
        return json({
          error: "NVIDIA credits expired — generate a new key at build.nvidia.com",
          status: r.status,
          detail,
        });
      }
      if (r.status === 429) {
        return json({ error: "NVIDIA rate limit hit — try again shortly", status: r.status, detail });
      }
      if (r.status >= 500) {
        return json({
          error: "NVIDIA service unavailable — try again in a few minutes",
          status: r.status,
          detail,
        });
      }
      return json({ error: `NVIDIA error ${r.status}: ${detail || "unknown error"}`, status: r.status, detail });
    }

    let content = "";
    try {
      const result = await r.json();
      content = result?.choices?.[0]?.message?.content || "";
    } catch (parseErr) {
      console.error("nvidia-coaching response parse failure", parseErr);
      return json({ error: "Coaching response could not be read — try again" });
    }

    if (!content.trim()) {
      console.error("nvidia-coaching empty content");
      return json({ error: "NVIDIA returned an empty response — try again" });
    }

    console.log("nvidia-coaching success", { chars: content.length });
    return json({ content });

  } catch (e) {
    console.error("nvidia-coaching error", e);
    return json({ error: e instanceof Error ? e.message : "Unknown coaching error" });
  }
});

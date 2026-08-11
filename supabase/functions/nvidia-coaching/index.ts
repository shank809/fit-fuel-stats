import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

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
    const body = await req.json().catch(() => ({}));
    const rawKey = typeof body?.nvidiaKey === "string" ? body.nvidiaKey.trim() : "";
    const coachingData = body?.coachingData;
    const mode = body?.mode === "weekly" ? "weekly" : "daily";
    const userPrefix = mode === "weekly"
      ? "Here is my fitness data for the week"
      : "Here is my fitness data for today";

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
      model: "meta/llama-3.3-70b-instruct",
      messages: [
        { role: "system", content: mode === "weekly" ? weeklyPrompt : dailyPrompt },
        {
          role: "user",
          content: `${userPrefix}:\n\n${JSON.stringify(coachingData, null, 2)}`,
        },
      ],
      max_tokens: 600,
      temperature: 0.7,
      stream: true,
    };


    console.log("nvidia-coaching request", {
      mode,
      model: requestBody.model,
      keyPrefix: `${rawKey.slice(0, 9)}…`,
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

    // Consume the SSE stream so the connection keeps receiving bytes
    // (a buffered request can exceed the platform timeout and hang).
    let content = "";
    try {
      const reader = r.body!.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split("\n");
        buffer = lines.pop() || "";
        for (const line of lines) {
          const trimmed = line.trim();
          if (!trimmed.startsWith("data:")) continue;
          const data = trimmed.slice(5).trim();
          if (!data || data === "[DONE]") continue;
          try {
            const chunk = JSON.parse(data);
            content += chunk?.choices?.[0]?.delta?.content || "";
          } catch {
            // ignore partial/keep-alive frames
          }
        }
      }
    } catch (streamErr) {
      console.error("nvidia-coaching stream failure", streamErr);
      if (!content) {
        return json({ error: "Coaching stream interrupted — try again" });
      }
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

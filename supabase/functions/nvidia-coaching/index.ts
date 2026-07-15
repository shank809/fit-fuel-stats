import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
};

const systemPrompt = `You are a precision fitness and nutrition coach. Analyse the user's data and respond in exactly four sections:
RECOVERY (2 sentences): score readiness 1-10 and explain why.
TODAY (2-3 sentences): assess nutrition and training so far, be specific about gaps.
TOMORROW (3 bullet points): specific actionable recommendations referencing actual numbers from their data, not generic advice.
RECIPE (1 suggestion): one specific meal that closes the biggest macro gap, fits remaining calories, avoids foods already logged today, state meal name ingredients and exact macros.`;

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { nvidiaKey, coachingData } = await req.json();

    if (!nvidiaKey || typeof nvidiaKey !== "string" || !nvidiaKey.startsWith("nvapi-")) {
      return new Response(
        JSON.stringify({ error: "Invalid or missing NVIDIA API key. Add it in Settings." }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }
    if (!coachingData) {
      return new Response(JSON.stringify({ error: "coachingData required" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const r = await fetch("https://integrate.api.nvidia.com/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${nvidiaKey}`,
      },
      body: JSON.stringify({
        model: "meta/llama-3.1-70b-instruct",
        messages: [
          { role: "system", content: systemPrompt },
          {
            role: "user",
            content: `Here is my fitness data for today:\n\n${JSON.stringify(coachingData, null, 2)}`,
          },
        ],
        temperature: 0.7,
        max_tokens: 800,
      }),
    });

    if (!r.ok) {
      const text = await r.text();
      console.error("NVIDIA API error", r.status, text);
      if (r.status === 401 || r.status === 403) {
        return new Response(
          JSON.stringify({ error: "Your NVIDIA API key was rejected. Check it in Settings." }),
          { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } },
        );
      }
      if (r.status === 429) {
        return new Response(
          JSON.stringify({ error: "NVIDIA rate limit hit, try again shortly." }),
          { status: 429, headers: { ...corsHeaders, "Content-Type": "application/json" } },
        );
      }
      return new Response(JSON.stringify({ error: `NVIDIA API error (${r.status})` }), {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const j = await r.json();
    const content = j.choices?.[0]?.message?.content || "";
    return new Response(JSON.stringify({ content }), {
      status: 200,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (e) {
    console.error("nvidia-coaching error", e);
    return new Response(
      JSON.stringify({ error: e instanceof Error ? e.message : "unknown error" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } },
    );
  }
});

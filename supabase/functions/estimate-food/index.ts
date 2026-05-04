import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
};

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { description } = await req.json();
    if (!description || typeof description !== "string" || description.trim().length < 2) {
      return new Response(JSON.stringify({ error: "description required" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
    if (!LOVABLE_API_KEY) throw new Error("LOVABLE_API_KEY missing");

    const systemPrompt = `You are a precise nutrition estimator with deep knowledge of Indian home cooking, Australian supermarket products (Coles, Woolworths, Aldi, IGA), and restaurant/takeaway meals (Indian, Asian, cafe, pub food common in Australia).
Given a free-text food description from a user, return a single best-guess nutrition entry per ONE realistic serving.
- Use typical home/restaurant portion sizes (e.g. 1 cup dal = ~200g, 1 roti = ~40g, 1 samosa = ~60g, 1 flat white = ~240ml).
- Macros must be physically plausible: calories ≈ protein*4 + carbs*4 + fat*9 (within 10%).
- For Indian dishes assume traditional preparation with ghee/oil unless stated otherwise.
- For restaurant meals assume standard Australian portion sizes.
Always call the return_estimate tool. Never reply in prose.`;

    const body = {
      model: "google/gemini-2.5-flash",
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: description },
      ],
      tools: [
        {
          type: "function",
          function: {
            name: "return_estimate",
            description: "Return the structured nutrition estimate for one serving.",
            parameters: {
              type: "object",
              properties: {
                name: { type: "string", description: "Clean food name, capitalised" },
                serving_label: { type: "string", description: "Realistic serving size, e.g. '1 cup (200g)' or '1 piece (60g)'" },
                calories: { type: "number" },
                protein: { type: "number", description: "grams" },
                carbs: { type: "number", description: "grams" },
                fat: { type: "number", description: "grams" },
                confidence: { type: "string", enum: ["low", "medium", "high"] },
                notes: { type: "string", description: "Brief assumption note, max 120 chars" },
              },
              required: ["name", "serving_label", "calories", "protein", "carbs", "fat", "confidence"],
              additionalProperties: false,
            },
          },
        },
      ],
      tool_choice: { type: "function", function: { name: "return_estimate" } },
    };

    const r = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${LOVABLE_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(body),
    });

    if (!r.ok) {
      if (r.status === 429) {
        return new Response(JSON.stringify({ error: "Rate limit hit, try again in a moment." }), {
          status: 429, headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      if (r.status === 402) {
        return new Response(JSON.stringify({ error: "AI credits exhausted. Add credits in Settings → Workspace → Usage." }), {
          status: 402, headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      const t = await r.text();
      console.error("AI gateway error", r.status, t);
      return new Response(JSON.stringify({ error: "AI estimator failed" }), {
        status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const j = await r.json();
    const call = j.choices?.[0]?.message?.tool_calls?.[0];
    if (!call) {
      return new Response(JSON.stringify({ error: "No estimate returned" }), {
        status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    const args = JSON.parse(call.function.arguments);
    return new Response(JSON.stringify(args), {
      status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (e) {
    console.error("estimate-food error", e);
    return new Response(JSON.stringify({ error: e instanceof Error ? e.message : "unknown" }), {
      status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});

/**
 * Resilient Multi-Model LLM Client with OpenRouter for CSA Press Studio
 * 10-model live free cascade with automatic failover.
 */

export const MODEL_CASCADE = [
  "google/gemma-4-31b-it:free",
  "google/gemma-4-26b-a4b-it:free",
  "nvidia/nemotron-3.5-super-vl:free",
  "nvidia/nemotron-3.5-lightning:free",
  "nvidia/nemotron-3-ultra-550b-a55b:free",
  "nvidia/nemotron-3-nano-omni-30b-a3b-reasoning:free",
  "baidu/ernie-5.5-flash-preview:free",
  "particle-ai/particle-1:free",
  "recursive/flint-v1.0:free",
  "liquid/lfm-3-1.7b:free"
];

export async function runOpenRouterPrompt(
  systemPrompt: string,
  userPrompt: string,
  apiKey?: string
): Promise<{ content: string; modelUsed: string }> {
  const token = apiKey || (typeof process !== "undefined" ? process.env.OPENROUTER_API_KEY : "");
  if (!token) throw new Error("OPENROUTER_API_KEY missing");

  let lastError: Error | null = null;
  for (const model of MODEL_CASCADE) {
    try {
      const response = await fetch("https://openrouter.ai/api/v1/chat/completions", {
        method: "POST",
        headers: {
          "Authorization": `Bearer ${token}`,
          "HTTP-Referer": "https://press.csaonlineshop.com",
          "X-Title": "CSA Press Studio",
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          model,
          messages: [
            { role: "system", content: systemPrompt },
            { role: "user", content: userPrompt }
          ],
          temperature: 0.45
        })
      });

      if (response.ok) {
        const data = await response.json();
        const content = data.choices?.[0]?.message?.content || "";
        if (content.trim()) {
          return { content, modelUsed: data.model || model };
        }
      }
      if ([402, 404, 429].includes(response.status) || response.status >= 500) {
        continue;
      }
    } catch (err: any) {
      lastError = err;
    }
  }
  throw new Error(`OpenRouter cascade exhausted: ${lastError?.message || "unavailable"}`);
}

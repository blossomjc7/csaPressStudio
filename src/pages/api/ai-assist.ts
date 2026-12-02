import type { APIRoute } from 'astro';
import { env } from 'cloudflare:workers';
import { runOpenRouterPrompt } from '../../lib/ai/openrouter';

export const prerender = false;

export const POST: APIRoute = async ({ request }) => {
  try {
    const body = await request.json();
    const action = String(body?.action || "");
    const apiKey = (env as any)?.OPENROUTER_API_KEY || "";
    const cfAi = (env as any)?.AI;

    if (action === "blurb") {
      const title = String(body?.title || "Untitled Book").slice(0, 120);
      const subtitle = String(body?.subtitle || "").slice(0, 160);
      const author = String(body?.author || "Author").slice(0, 80);
      const genre = String(body?.genre || "poetry");
      const excerpt = String(body?.excerpt || "").slice(0, 1600);

      const sys = `You are a senior book publisher copywriter at CSA Press. Write a compelling, warm, bookstore-ready back-cover blurb (2 short paragraphs, 90-140 words total) tailored for a ${genre} book. Plain clean text only — no markdown stars or quotes around the whole blurb.`;
      const usr = `Book Title: ${title}\nSubtitle: ${subtitle}\nAuthor: ${author}\nGenre: ${genre}\nSample Excerpt:\n${excerpt}`;

      try {
        const res = await runOpenRouterPrompt(sys, usr, apiKey);
        return new Response(JSON.stringify({ success: true, blurb: res.content.trim(), modelUsed: res.modelUsed }), {
          status: 200,
          headers: { "Content-Type": "application/json" }
        });
      } catch {
        if (cfAi) {
          try {
            const ai = await cfAi.run("@cf/meta/llama-3.1-8b-instruct", {
              messages: [{ role: "system", content: sys }, { role: "user", content: usr }],
              max_tokens: 350
            });
            if (ai?.response) {
              return new Response(JSON.stringify({ success: true, blurb: ai.response.trim(), modelUsed: "@cf/meta/llama-3.1-8b-instruct" }), {
                status: 200,
                headers: { "Content-Type": "application/json" }
              });
            }
          } catch {}
        }
        // Clean editorial fallback
        const fallback = `${title}${subtitle ? ` — ${subtitle}` : ""} invites readers into an unhurried, deeply crafted ${genre} experience by ${author}.\n\nThoughtfully formatted for both print and digital shelves, every page balances timeless typography with heartfelt craft—making it a lasting companion to keep, share, and revisit for years to come.`;
        return new Response(JSON.stringify({ success: true, blurb: fallback, modelUsed: "editorial-fallback" }), {
          status: 200,
          headers: { "Content-Type": "application/json" }
        });
      }
    }

    return new Response(JSON.stringify({ success: false, error: "Unsupported AI action" }), {
      status: 400,
      headers: { "Content-Type": "application/json" }
    });
  } catch (err: any) {
    return new Response(JSON.stringify({ success: false, error: err?.message || "AI assistant error" }), {
      status: 500,
      headers: { "Content-Type": "application/json" }
    });
  }
};

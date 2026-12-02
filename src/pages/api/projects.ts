import type { APIRoute } from 'astro';
import { env } from 'cloudflare:workers';

export const prerender = false;

export const GET: APIRoute = async ({ url }) => {
  const userKey = url.searchParams.get("userKey")?.trim();
  const db = (env as any)?.DB;
  if (!userKey || !db) {
    return new Response(JSON.stringify({ success: true, projects: [] }), {
      status: 200,
      headers: { "Content-Type": "application/json" }
    });
  }
  try {
    const rows = await db.prepare(
      `SELECT id, title, genre, trim_size, project_json, updated_at
       FROM book_projects
       WHERE user_key = ?
       ORDER BY updated_at DESC
       LIMIT 30`
    ).bind(userKey).all();

    const projects = (rows?.results || []).map((r: any) => {
      try {
        return JSON.parse(r.project_json);
      } catch {
        return null;
      }
    }).filter(Boolean);

    return new Response(JSON.stringify({ success: true, projects }), {
      status: 200,
      headers: { "Content-Type": "application/json" }
    });
  } catch (err: any) {
    return new Response(JSON.stringify({ success: false, projects: [], error: err?.message }), {
      status: 500,
      headers: { "Content-Type": "application/json" }
    });
  }
};

export const POST: APIRoute = async ({ request }) => {
  try {
    const { userKey, project } = await request.json();
    const db = (env as any)?.DB;
    if (!userKey || !project?.id || !db) {
      return new Response(JSON.stringify({ success: false, error: "Cloud sync requires an unlocked Publishing Pass." }), {
        status: 400,
        headers: { "Content-Type": "application/json" }
      });
    }

    await db.prepare(
      `INSERT OR REPLACE INTO book_projects (id, user_key, title, subtitle, author, genre, trim_size, project_json, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP)`
    ).bind(
      String(project.id),
      String(userKey),
      String(project.title || "Untitled Book"),
      String(project.subtitle || ""),
      String(project.author || ""),
      String(project.genre || "poetry"),
      String(project.trimSize || "5x8"),
      JSON.stringify(project)
    ).run();

    return new Response(JSON.stringify({ success: true, message: "Book project synced to CSA Press Cloud." }), {
      status: 200,
      headers: { "Content-Type": "application/json" }
    });
  } catch (err: any) {
    return new Response(JSON.stringify({ success: false, error: err?.message || "Could not sync project" }), {
      status: 500,
      headers: { "Content-Type": "application/json" }
    });
  }
};

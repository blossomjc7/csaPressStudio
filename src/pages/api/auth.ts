import type { APIRoute } from 'astro';
import { env } from 'cloudflare:workers';

export const prerender = false;

const TIER_MAP: Record<string, { label: string; unlimited: boolean }> = {
  "csapress-single": { label: "Single Book Publishing Pass", unlimited: false },
  "csapress-yearly": { label: "Author Yearly Unlimited", unlimited: true },
  "csapress-lifetime": { label: "Founders Lifetime Press Pro", unlimited: true }
};

export const POST: APIRoute = async ({ request }) => {
  try {
    const { action, licenseKey } = await request.json();

    if (action === "verify_gumroad") {
      const cleanKey = String(licenseKey || "").trim();
      if (!cleanKey) {
        return new Response(JSON.stringify({ success: false, error: "Please enter your Gumroad License Key or Author Master Pass." }), {
          status: 400,
          headers: { "Content-Type": "application/json" }
        });
      }

      // 1. Check private Author Master Pass stored securely in Cloudflare Worker Secrets
      const masterSecret = (env as any)?.AUTHOR_MASTER_KEY;
      if (masterSecret && cleanKey.toUpperCase() === String(masterSecret).trim().toUpperCase()) {
        return new Response(JSON.stringify({
          success: true,
          message: "Author Master Pass unlocked! Unlimited full-book exports & Cloud Sync active.",
          purchaser_email: "Christine A. (Founder)",
          tier: "master",
          tierLabel: "Author Master Pass (Unlimited)",
          unlimited: true,
          userKey: "master:christine"
        }), {
          status: 200,
          headers: { "Content-Type": "application/json" }
        });
      }

      // 2. Verify against all 3 CSA Press Studio Gumroad permalinks
      for (const [permalink, meta] of Object.entries(TIER_MAP)) {
        try {
          const gumroadRes = await fetch("https://api.gumroad.com/v2/licenses/verify", {
            method: "POST",
            headers: { "Content-Type": "application/x-www-form-urlencoded" },
            body: new URLSearchParams({
              product_permalink: permalink,
              license_key: cleanKey
            })
          });
          const data = await gumroadRes.json();
          if (data?.success) {
            const purchaserEmail = data.purchase?.email || "Verified Author";
            const db = (env as any)?.DB;
            if (db) {
              try {
                await db.prepare(
                  `INSERT OR REPLACE INTO press_passes (license_key, purchaser_email, tier) VALUES (?, ?, ?)`
                ).bind(cleanKey, purchaserEmail, permalink).run();
              } catch {
                // ignore non-fatal D1 log
              }
            }
            return new Response(JSON.stringify({
              success: true,
              message: `${meta.label} verified! Unwatermarked Paperback PDF, Hardcover PDF, EPUB 3 & Full-Wrap Covers unlocked.`,
              purchaser_email: purchaserEmail,
              tier: permalink,
              tierLabel: meta.label,
              unlimited: meta.unlimited,
              userKey: cleanKey
            }), {
              status: 200,
              headers: { "Content-Type": "application/json" }
            });
          }
        } catch {
          // continue checking remaining permalinks
        }
      }

      return new Response(JSON.stringify({
        success: false,
        error: "License key not recognized. Please copy the exact key from your Gumroad receipt email."
      }), {
        status: 400,
        headers: { "Content-Type": "application/json" }
      });
    }

    return new Response(JSON.stringify({ success: false, error: "Invalid action" }), {
      status: 400,
      headers: { "Content-Type": "application/json" }
    });
  } catch (err: any) {
    return new Response(JSON.stringify({ success: false, error: err?.message || "Verification error" }), {
      status: 500,
      headers: { "Content-Type": "application/json" }
    });
  }
};

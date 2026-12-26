import { createAdmin, hasServiceRole } from "./supabase/admin";

const hits = new Map<string, { count: number; until: number }>();

/** In-process counter. Only used when Supabase is not configured (local catalog-only mode). */
function localLimited(key: string, max: number, windowMs: number) {
  const now = Date.now();
  const current = hits.get(key);
  if (!current || current.until <= now) {
    hits.set(key, { count: 1, until: now + windowMs });
    return false;
  }
  current.count += 1;
  return current.count > max;
}

/**
 * True when `key` has gone over `max` hits in the window. Counters live in Postgres (`rate_hit`), so they survive
 * restarts and are shared by every server instance. If the database call fails the request is let through:
 * a rate-limit outage must not take the library down.
 */
export async function limited(key: string, max: number, windowMs: number) {
  if (!hasServiceRole()) return localLimited(key, max, windowMs);
  const result = await createAdmin().rpc("rate_hit", { p_key: key, p_max: max, p_window_seconds: Math.ceil(windowMs / 1000) });
  if (result.error) return localLimited(key, max, windowMs);
  return result.data === true;
}

/**
 * The caller's address. `x-forwarded-for` is a list that every proxy appends to, and a client can write the front of
 * it, so only the entry added by our own proxy is trusted. TRUSTED_PROXY_HOPS is how many proxies sit in front of
 * the app (default 1). Without the header the caller is treated as local.
 */
export function clientIp(request: Request) {
  const hops = Math.max(1, Number(process.env.TRUSTED_PROXY_HOPS) || 1);
  const parts = (request.headers.get("x-forwarded-for") ?? "").split(",").map((part) => part.trim()).filter(Boolean);
  return parts.length ? parts[Math.max(0, parts.length - hops)] : "local";
}

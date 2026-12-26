import { createClient as createSupabase } from "@supabase/supabase-js";
import { profileFor } from "./library";
import { createClient } from "./supabase/server";
import { hasServiceRole } from "./supabase/admin";
import type { Reader } from "./types";

export async function actorFrom(request: Request): Promise<{ user: Reader | null; guestId: string | null }> {
  const guestId = request.headers.get("x-guest-id");
  const header = request.headers.get("authorization");
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !anon || !hasServiceRole()) return { user: null, guestId };

  if (header?.toLowerCase().startsWith("bearer ")) {
    const token = header.slice(7).trim();
    const supabase = createSupabase(url, anon, { auth: { persistSession: false, autoRefreshToken: false } });
    const { data } = await supabase.auth.getUser(token);
    if (!data.user) return { user: null, guestId };
    return { user: await profileFor(data.user), guestId };
  }

  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  if (!data.user) return { user: null, guestId };
  return { user: await profileFor(data.user), guestId };
}

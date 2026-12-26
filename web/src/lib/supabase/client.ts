"use client";

import { createBrowserClient } from "@supabase/ssr";

export function hasBrowserSupabase() {
  return Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY);
}

export function rememberSignIn(keep: boolean) {
  if (keep) {
    localStorage.removeItem("ql-ephemeral");
    document.cookie = "ql-tab=; Path=/; Max-Age=0; SameSite=Lax";
    return;
  }
  localStorage.setItem("ql-ephemeral", "1");
  document.cookie = "ql-tab=1; Path=/; SameSite=Lax";
}

export function ephemeralSessionEnded() {
  return localStorage.getItem("ql-ephemeral") === "1" && !document.cookie.split("; ").some((part) => part.trim() === "ql-tab=1");
}

export function createClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) throw new Error("Supabase is not configured.");
  return createBrowserClient(url, key);
}

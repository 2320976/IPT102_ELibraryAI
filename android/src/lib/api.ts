import * as SecureStore from "expo-secure-store";
import { supabase } from "@/lib/supabase";

const base = process.env.EXPO_PUBLIC_API_URL ?? "http://10.0.2.2:3000";

async function guestId() {
  const key = "ql-guest-id";
  const existing = await SecureStore.getItemAsync(key);
  if (existing && /^[A-Za-z0-9-]{16,64}$/.test(existing)) return existing;
  const created = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;
  await SecureStore.setItemAsync(key, created);
  return created;
}

export async function api<T>(path: string, init?: RequestInit): Promise<T> {
  const headers = new Headers(init?.headers);
  headers.set("X-Guest-Id", await guestId());
  const session = await supabase.auth.getSession();
  const token = session.data.session?.access_token;
  if (token) headers.set("Authorization", `Bearer ${token}`);
  if (init?.body && !headers.has("Content-Type")) headers.set("Content-Type", "application/json");
  const response = await fetch(`${base}${path}`, { ...init, headers });
  const data = (await response.json().catch(() => ({}))) as T & { error?: string };
  if (!response.ok) throw new Error(data.error || "Request failed.");
  return data;
}

export type Book = {
  id: string;
  gutenbergId: number;
  title: string;
  author: string;
  category: string;
  year: number | null;
  description: string | null;
  source: string;
};

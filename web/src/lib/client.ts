"use client";

export function guestId() {
  const key = "ql-guest-id";
  let id = localStorage.getItem(key);
  if (!id || !/^[A-Za-z0-9-]{16,64}$/.test(id)) {
    id = crypto.randomUUID();
    localStorage.setItem(key, id);
  }
  return id;
}

export async function api<T>(path: string, init?: RequestInit) {
  const headers = new Headers(init?.headers);
  headers.set("X-Guest-Id", guestId());
  if (init?.body && !headers.has("Content-Type")) headers.set("Content-Type", "application/json");
  const response = await fetch(path, { ...init, headers });
  const data = (await response.json().catch(() => ({}))) as T;
  return { ok: response.ok, status: response.status, data };
}

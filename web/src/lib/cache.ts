"use client";

import { openDB } from "idb";

const database = () => openDB("quadralib", 1, {
  upgrade(db) {
    if (!db.objectStoreNames.contains("kv")) db.createObjectStore("kv");
  },
});

export async function cacheGet<T>(key: string): Promise<T | undefined> {
  return (await database()).get("kv", key);
}

export async function cacheSet(key: string, value: unknown) {
  await (await database()).put("kv", value, key);
}

import "react-native-url-polyfill/auto";
import * as SecureStore from "expo-secure-store";
import { createClient } from "@supabase/supabase-js";

const chunk = 1800;
let remember = true;
const memory = new Map<string, string>();

export function setRememberSession(value: boolean) {
  remember = value;
  if (!value) memory.clear();
}

const storage = {
  async getItem(key: string) {
    if (!remember) return memory.get(key) ?? null;
    const count = await SecureStore.getItemAsync(`${key}.n`);
    if (!count) return SecureStore.getItemAsync(key);
    let value = "";
    for (let index = 0; index < Number(count); index += 1) {
      value += (await SecureStore.getItemAsync(`${key}.${index}`)) ?? "";
    }
    return value;
  },
  async setItem(key: string, value: string) {
    if (!remember) {
      memory.set(key, value);
      await storage.removeItem(key);
      memory.set(key, value);
      return;
    }
    if (value.length <= chunk) {
      await SecureStore.setItemAsync(key, value);
      return;
    }
    const parts = Math.ceil(value.length / chunk);
    await SecureStore.setItemAsync(`${key}.n`, String(parts));
    for (let index = 0; index < parts; index += 1) {
      await SecureStore.setItemAsync(`${key}.${index}`, value.slice(index * chunk, (index + 1) * chunk));
    }
  },
  async removeItem(key: string) {
    memory.delete(key);
    const count = await SecureStore.getItemAsync(`${key}.n`);
    const drop = async (name: string) => {
      try { await SecureStore.deleteItemAsync(name); } catch { /* Already absent. */ }
    };
    if (count) {
      for (let index = 0; index < Number(count); index += 1) await drop(`${key}.${index}`);
      await drop(`${key}.n`);
    }
    await drop(key);
  },
};

const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL || "https://example.supabase.co";
const supabaseKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY || "public-anon-key";

export const supabase = createClient(
  supabaseUrl,
  supabaseKey,
  { auth: { storage, autoRefreshToken: true, persistSession: true, detectSessionInUrl: false } },
);

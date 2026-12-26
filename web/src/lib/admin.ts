import { actorFrom } from "@/lib/actor";
import { json, type Reader } from "@/lib/types";

export async function requireAdmin(request: Request): Promise<{ user: Reader } | { error: Response }> {
  const actor = await actorFrom(request);
  if (!actor.user) return { error: json({ error: "Sign in required." }, 401) };
  if (actor.user.role !== "admin") return { error: json({ error: "Administrators only." }, 403) };
  return { user: actor.user };
}

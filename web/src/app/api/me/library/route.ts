import { actorFrom } from "@/lib/actor";
import { libraryFor } from "@/lib/library";
import { json } from "@/lib/types";

export async function GET(request: Request) {
  const actor = await actorFrom(request);
  if (!actor.user) return json({ error: "Sign in required." }, 401);
  if (actor.user.role === "admin") return json({ error: "Administrators do not keep a library." }, 403);
  return json(await libraryFor(actor.user));
}

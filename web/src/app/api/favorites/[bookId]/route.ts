import { actorFrom } from "@/lib/actor";
import { setFavorite } from "@/lib/library";
import { json } from "@/lib/types";

export async function DELETE(request: Request, context: { params: Promise<{ bookId: string }> }) {
  const actor = await actorFrom(request);
  if (!actor.user) return json({ error: "Sign in required." }, 401);
  if (actor.user.role === "admin") return json({ error: "Administrators do not save books." }, 403);
  const { bookId } = await context.params;
  const saved = await setFavorite(actor.user, bookId, false);
  return json(saved.body, saved.status);
}

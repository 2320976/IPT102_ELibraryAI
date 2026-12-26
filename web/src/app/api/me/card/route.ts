import { actorFrom } from "@/lib/actor";
import { cardFor } from "@/lib/library";
import { json } from "@/lib/types";

export async function GET(request: Request) {
  const actor = await actorFrom(request);
  if (actor.user?.role === "admin") return json({ error: "Administrators do not borrow books." }, 403);
  return json(await cardFor(actor.user, actor.guestId));
}

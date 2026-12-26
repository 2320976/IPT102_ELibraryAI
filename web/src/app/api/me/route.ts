import { actorFrom } from "@/lib/actor";
import { cardFor, claimGuest } from "@/lib/library";
import { errorText, json } from "@/lib/types";

export async function GET(request: Request) {
  try {
    const actor = await actorFrom(request);
    return json({ user: actor.user, card: await cardFor(actor.user, actor.guestId) });
  } catch (error) {
    const message = errorText(error, "Could not load the account.");
    return json({ error: message }, 500);
  }
}

export async function POST(request: Request) {
  const actor = await actorFrom(request);
  if (!actor.user) return json({ error: "Sign in required." }, 401);
  if (actor.user.role === "admin") return json({ error: "Administrators do not borrow books." }, 403);
  return json({ card: await claimGuest(actor.user, actor.guestId) });
}

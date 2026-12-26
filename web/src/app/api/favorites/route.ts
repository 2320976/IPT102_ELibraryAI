import { actorFrom } from "@/lib/actor";
import { libraryFor, setFavorite } from "@/lib/library";
import { json } from "@/lib/types";

async function reader(request: Request) {
  const actor = await actorFrom(request);
  if (!actor.user) return { error: json({ error: "Sign in required." }, 401) };
  if (actor.user.role === "admin") return { error: json({ error: "Administrators do not save books." }, 403) };
  return { user: actor.user };
}

export async function GET(request: Request) {
  const who = await reader(request);
  if ("error" in who) return who.error;
  const library = await libraryFor(who.user);
  return json({ favorites: library.favorites });
}

export async function POST(request: Request) {
  const who = await reader(request);
  if ("error" in who) return who.error;
  const body = await request.json().catch(() => ({})) as { bookId?: string };
  if (!body.bookId) return json({ error: "Choose a book." }, 400);
  const saved = await setFavorite(who.user, body.bookId, true);
  return json(saved.body, saved.status);
}

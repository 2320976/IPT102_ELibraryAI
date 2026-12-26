import { actorFrom } from "@/lib/actor";
import { signedEpub } from "@/lib/epub";
import { clientIp, limited } from "@/lib/limit";
import { recordDownload, refundDownload } from "@/lib/library";
import { errorText, json } from "@/lib/types";

export async function POST(request: Request) {
  if (await limited(`download:${clientIp(request)}`, 40, 15 * 60 * 1000)) {
    return json({ error: "Too many downloads. Try again later." }, 429);
  }
  const body = await request.json().catch(() => ({})) as { bookId?: string };
  if (!body.bookId) return json({ error: "Choose a book." }, 400);
  try {
    const actor = await actorFrom(request);
    const recorded = await recordDownload(actor.user, actor.guestId, body.bookId);
    const saved = recorded.body;
    if (recorded.status !== 200 || !("book" in saved) || !saved.book || saved.downloadId == null) {
      return json(recorded.body, recorded.status);
    }
    try {
      const signed = await signedEpub(saved.book);
      return json({ ...signed, ...saved.card });
    } catch (error) {
      await refundDownload(saved.downloadId);
      const message = errorText(error, "The file could not be prepared.");
      return json({ error: message }, 503);
    }
  } catch (error) {
    const message = errorText(error, "Could not start the download.");
    return json({ error: message }, 500);
  }
}

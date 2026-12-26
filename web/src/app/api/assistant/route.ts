import { actorFrom } from "@/lib/actor";
import { assist, assistantUsage } from "@/lib/assistant";
import { clientIp, limited } from "@/lib/limit";
import { errorText, json } from "@/lib/types";

/** Says whether the smart mode is on, so the chat can show it before anyone types. */
export async function GET() {
  return json({ usage: assistantUsage() });
}

export async function POST(request: Request) {
  if (await limited(`assistant:${clientIp(request)}`, 40, 60 * 1000)) {
    return json({ error: "You are sending messages too quickly. Wait a minute, then try again.", rateLimited: true }, 429);
  }
  const body = await request.json().catch(() => ({})) as { prompt?: string; history?: { role?: string; text?: string; books?: { id?: string; title?: string }[]; pending?: string }[] };
  const prompt = (body.prompt ?? "").trim();
  if (prompt.length < 2) return json({ error: "Ask a question about the catalog." }, 400);
  if (prompt.length > 1000) return json({ error: "That question is too long." }, 400);
  try {
    const actor = await actorFrom(request);
    const answer = await assist(prompt, Array.isArray(body.history) ? body.history : [], actor.user, actor.guestId);
    return json(answer);
  } catch (error) {
    console.error("assistant: request failed", errorText(error, "unknown"));
    return json({ error: "The assistant could not answer just now. Try again in a moment." }, 502);
  }
}

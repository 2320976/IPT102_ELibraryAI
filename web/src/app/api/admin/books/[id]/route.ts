import { requireAdmin } from "@/lib/admin";
import { createAdmin } from "@/lib/supabase/admin";
import { json } from "@/lib/types";

const categories = new Set(["Technology", "Science", "Business", "Literature"]);

export async function PUT(request: Request, context: { params: Promise<{ id: string }> }) {
  const admin = await requireAdmin(request);
  if ("error" in admin) return admin.error;
  const { id } = await context.params;
  const body = await request.json().catch(() => ({})) as Record<string, unknown>;
  const title = String(body.title ?? "").trim();
  const author = String(body.author ?? "").trim();
  const category = String(body.category ?? "").trim();
  const year = body.year == null || body.year === "" ? null : Number(body.year);
  if (title.length < 2 || author.length < 2 || !categories.has(category)) {
    return json({ error: "Title, author, and category are required." }, 400);
  }
  const { error } = await createAdmin().from("books").update({
    title,
    author,
    category,
    year,
    description: String(body.description ?? "").trim() || null,
  }).eq("id", id);
  if (error) return json({ error: error.message }, 500);
  return json({ ok: true });
}

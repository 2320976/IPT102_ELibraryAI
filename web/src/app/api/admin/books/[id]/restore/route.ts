import { requireAdmin } from "@/lib/admin";
import { createAdmin } from "@/lib/supabase/admin";
import { json } from "@/lib/types";

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const admin = await requireAdmin(request);
  if ("error" in admin) return admin.error;
  const { id } = await context.params;
  const { error } = await createAdmin().from("books").update({ archived: false }).eq("id", id);
  if (error) return json({ error: error.message }, 500);
  return json({ ok: true, archived: false });
}

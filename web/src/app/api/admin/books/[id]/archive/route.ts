import { requireAdmin } from "@/lib/admin";
import { createAdmin } from "@/lib/supabase/admin";
import { json } from "@/lib/types";

async function setArchived(request: Request, id: string, archived: boolean) {
  const admin = await requireAdmin(request);
  if ("error" in admin) return admin.error;
  const { error } = await createAdmin().from("books").update({ archived }).eq("id", id);
  if (error) return json({ error: error.message }, 500);
  return json({ ok: true, archived });
}

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  return setArchived(request, id, true);
}

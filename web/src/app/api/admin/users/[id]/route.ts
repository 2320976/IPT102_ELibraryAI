import { requireAdmin } from "@/lib/admin";
import { createAdmin } from "@/lib/supabase/admin";
import { json } from "@/lib/types";

async function guard(request: Request, id: string) {
  const admin = await requireAdmin(request);
  if ("error" in admin) return admin;
  if (admin.user.id === id) return { error: json({ error: "You cannot change your own account here." }, 400) };
  const { data } = await createAdmin().from("profiles").select("role").eq("id", id).maybeSingle();
  if (!data) return { error: json({ error: "User not found." }, 404) };
  if (data.role === "admin") return { error: json({ error: "You cannot change another administrator." }, 400) };
  return { ok: true };
}

export async function DELETE(request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const allowed = await guard(request, id);
  if ("error" in allowed) return allowed.error;
  const { error } = await createAdmin().auth.admin.deleteUser(id);
  if (error) return json({ error: error.message }, 500);
  return json({ ok: true });
}

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const allowed = await guard(request, id);
  if ("error" in allowed) return allowed.error;
  const { error } = await createAdmin().from("downloads").delete().eq("user_id", id);
  if (error) return json({ error: error.message }, 500);
  return json({ ok: true });
}

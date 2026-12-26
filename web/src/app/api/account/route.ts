import { actorFrom } from "@/lib/actor";
import { createClient } from "@/lib/supabase/server";
import { createAdmin } from "@/lib/supabase/admin";
import { limited } from "@/lib/limit";
import { json } from "@/lib/types";

export async function DELETE(request: Request) {
  const actor = await actorFrom(request);
  if (!actor.user) return json({ error: "Sign in required." }, 401);
  if (actor.user.role === "admin") return json({ error: "An administrator account is not deleted here." }, 403);
  // The password check below is a guessing oracle for anyone holding a session, so it is rate limited per account.
  if (await limited(`account-delete:${actor.user.id}`, 5, 15 * 60 * 1000)) return json({ error: "Too many attempts. Try again later." }, 429);
  const body = await request.json().catch(() => ({})) as { password?: string };
  const password = body.password ?? "";
  if (password.length < 8) return json({ error: "Enter your current password.", fields: { password: "Enter your current password." } }, 400);
  const supabase = await createClient();
  const check = await supabase.auth.signInWithPassword({ email: actor.user.email, password });
  if (check.error) return json({ error: "That password is incorrect.", fields: { password: "That password is incorrect." } }, 400);
  const { error } = await createAdmin().auth.admin.deleteUser(actor.user.id);
  if (error) return json({ error: error.message }, 500);
  return json({ ok: true });
}

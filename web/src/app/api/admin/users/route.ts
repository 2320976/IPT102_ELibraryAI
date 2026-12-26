import { requireAdmin } from "@/lib/admin";
import { listUsers } from "@/lib/library";
import { json } from "@/lib/types";

export async function GET(request: Request) {
  const admin = await requireAdmin(request);
  if ("error" in admin) return admin.error;
  return json({ users: await listUsers() });
}

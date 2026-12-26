import { requireAdmin } from "@/lib/admin";
import { adminStats } from "@/lib/library";
import { json } from "@/lib/types";

export async function GET(request: Request) {
  const admin = await requireAdmin(request);
  if ("error" in admin) return admin.error;
  const days = Number(new URL(request.url).searchParams.get("days") ?? 14);
  const window = [7, 14, 30, 90].includes(days) ? days : 14;
  return json(await adminStats(window));
}

import { categoryCounts } from "@/lib/books";
import { hasServiceRole } from "@/lib/supabase/admin";
import { json } from "@/lib/types";

export async function GET() {
  const categories = await categoryCounts();
  return json({
    status: "ok",
    database: hasServiceRole() ? "supabase" : "catalog-file",
    books: categories.reduce((sum, row) => sum + row.count, 0),
  });
}

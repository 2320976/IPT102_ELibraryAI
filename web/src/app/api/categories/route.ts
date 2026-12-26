import { categoryCounts } from "@/lib/books";
import { json } from "@/lib/types";

export async function GET() {
  return json({ categories: await categoryCounts() });
}

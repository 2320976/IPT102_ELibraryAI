import { requireAdmin } from "@/lib/admin";
import { searchBooks } from "@/lib/books";
import { createAdmin } from "@/lib/supabase/admin";
import { json } from "@/lib/types";

const categories = new Set(["Technology", "Science", "Business", "Literature"]);

function readBook(body: Record<string, unknown>) {
  const title = String(body.title ?? "").trim();
  const author = String(body.author ?? "").trim();
  const category = String(body.category ?? "").trim();
  const gutenbergId = Number(body.gutenbergId);
  const year = body.year == null || body.year === "" ? null : Number(body.year);
  const description = String(body.description ?? "").trim() || null;
  const fields: Record<string, string> = {};
  if (title.length < 2) fields.title = "Enter a title.";
  if (author.length < 2) fields.author = "Enter an author.";
  if (!categories.has(category)) fields.category = "Choose a category.";
  if (!Number.isInteger(gutenbergId) || gutenbergId <= 0) fields.gutenbergId = "Enter the Gutenberg number.";
  if (year != null && !Number.isInteger(year)) fields.year = "Year must be a whole number.";
  return { title, author, category, gutenbergId, year, description, fields };
}

export async function GET(request: Request) {
  const admin = await requireAdmin(request);
  if ("error" in admin) return admin.error;
  const result = await searchBooks({ includeArchived: true, limit: 500 });
  return json(result);
}

export async function POST(request: Request) {
  const admin = await requireAdmin(request);
  if ("error" in admin) return admin.error;
  const parsed = readBook(await request.json().catch(() => ({})) as Record<string, unknown>);
  if (Object.keys(parsed.fields).length) return json({ error: "Check the highlighted fields.", fields: parsed.fields }, 400);
  const id = `book-${parsed.gutenbergId}`;
  const { error } = await createAdmin().from("books").insert({
    id,
    gutenberg_id: parsed.gutenbergId,
    title: parsed.title,
    author: parsed.author,
    category: parsed.category,
    year: parsed.year,
    description: parsed.description,
  });
  if (error) return json({ error: error.message }, 409);
  return json({ id }, 201);
}

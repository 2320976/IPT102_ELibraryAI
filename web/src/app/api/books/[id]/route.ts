import { bookById } from "@/lib/books";
import { json } from "@/lib/types";

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const book = await bookById(id);
  if (!book) return json({ error: "Book not found." }, 404);
  return json({ book });
}

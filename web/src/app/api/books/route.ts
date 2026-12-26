import { searchBooks } from "@/lib/books";
import { errorText, json } from "@/lib/types";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const limit = url.searchParams.get("limit");
  const offset = url.searchParams.get("offset");
  try {
    const result = await searchBooks({
      query: url.searchParams.get("query") ?? undefined,
      author: url.searchParams.get("author") ?? undefined,
      category: url.searchParams.get("category") ?? undefined,
      limit: limit ? Number(limit) : undefined,
      offset: offset ? Number(offset) : undefined,
    });
    return json(result);
  } catch (error) {
    return json({ error: errorText(error, "Could not load the catalog.") }, 500);
  }
}

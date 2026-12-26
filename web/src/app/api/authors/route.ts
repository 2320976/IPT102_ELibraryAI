import { listAuthors } from "@/lib/books";
import { errorText, json } from "@/lib/types";

export async function GET() {
  try {
    return json({ authors: await listAuthors() });
  } catch (error) {
    return json({ error: errorText(error, "Could not load authors.") }, 500);
  }
}

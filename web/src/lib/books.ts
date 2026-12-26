import catalogFile from "../../data/catalog.json";
import { createAdmin, hasServiceRole } from "./supabase/admin";
import { publicBook, type Book } from "./types";

type Seed = {
  id: string;
  gutenbergId: number;
  title: string;
  author: string;
  category: string;
  year?: number | null;
};

const catalog = catalogFile as Seed[];

export type SearchInput = {
  query?: string;
  author?: string;
  category?: string;
  limit?: number;
  offset?: number;
  includeArchived?: boolean;
};

let ready: Promise<void> | null = null;

function fileBooks(): Book[] {
  return catalog.map((book) => publicBook({
    id: book.id,
    gutenberg_id: book.gutenbergId,
    title: book.title,
    author: book.author,
    category: book.category,
    year: book.year ?? null,
    description: null,
    archived: false,
  }));
}

export function ensureBooks() {
  if (!hasServiceRole()) return Promise.resolve();
  ready ??= seedIfEmpty().catch((error: unknown) => {
    ready = null;
    throw error;
  });
  return ready;
}

async function seedIfEmpty() {
  const admin = createAdmin();
  const { count, error } = await admin.from("books").select("id", { count: "exact", head: true });
  if (error) throw error;
  if ((count ?? 0) > 0) return;
  const rows = catalog.map((book) => ({
    id: book.id,
    gutenberg_id: book.gutenbergId,
    title: book.title,
    author: book.author,
    category: book.category,
    year: book.year ?? null,
  }));
  const { error: upsertError } = await admin.from("books").upsert(rows, { onConflict: "id", ignoreDuplicates: true });
  if (upsertError) throw upsertError;
}

function clean(value: string | undefined) {
  return (value ?? "").replace(/[%_]/g, "").trim();
}

export async function searchBooks(input: SearchInput) {
  const query = clean(input.query).toLowerCase();
  const author = clean(input.author).toLowerCase();
  const category = clean(input.category).toLowerCase();
  const offset = Math.max(0, input.offset ?? 0);
  const limit = input.limit && input.limit > 0 ? Math.min(input.limit, 500) : 500;

  if (!hasServiceRole()) {
    const matched = fileBooks().filter((book) => (
      (!category || book.category.toLowerCase() === category)
      && (!author || book.author.toLowerCase().includes(author))
      && (!query || book.title.toLowerCase().includes(query) || book.author.toLowerCase().includes(query))
    ));
    return { total: matched.length, books: matched.slice(offset, offset + limit) };
  }

  await ensureBooks();
  const admin = createAdmin();
  let request = admin.from("books").select("id, gutenberg_id, title, author, category, year, description, archived", { count: "exact" });
  if (!input.includeArchived) request = request.eq("archived", false);
  if (category) request = request.ilike("category", category);
  if (author) request = request.ilike("author", `%${author}%`);
  if (query) request = request.or(`title.ilike.%${query}%,author.ilike.%${query}%`);
  const { data, error, count } = await request.order("id").range(offset, offset + limit - 1);
  if (error) throw error;
  return { total: count ?? data?.length ?? 0, books: (data ?? []).map(publicBook) };
}

export async function bookById(id: string, includeArchived = false) {
  const found = (await searchBooks({ includeArchived: true, limit: 500 })).books.find((book) => book.id === id);
  if (!found || (found.archived && !includeArchived)) return null;
  return found;
}

export async function listAuthors() {
  if (!hasServiceRole()) {
    return [...new Set(fileBooks().map((book) => book.author))].sort((left, right) => left.localeCompare(right));
  }
  await ensureBooks();
  const { data, error } = await createAdmin().from("books").select("author").eq("archived", false);
  if (error) throw error;
  return [...new Set((data ?? []).map((row) => row.author as string))].sort((left, right) => left.localeCompare(right));
}

export async function categoryCounts() {
  const { books } = await searchBooks({ includeArchived: false, limit: 500 });
  const names = ["Technology", "Science", "Business", "Literature"];
  return names.map((name) => ({ name, count: books.filter((book) => book.category === name).length }));
}

export const GUEST_LIMIT = 5;
export const MEMBER_LIMIT = 10;
export const CATEGORIES = ["Technology", "Science", "Business", "Literature"] as const;

export type Role = "user" | "admin";

export type Book = {
  id: string;
  gutenbergId: number;
  title: string;
  author: string;
  category: string;
  year: number | null;
  description: string | null;
  archived: boolean;
  source: string;
};

export type Reader = {
  id: string;
  name: string;
  email: string;
  role: Role;
};

export type Stamp = { bookId: string; at: string };

export function json(body: unknown, status = 200) {
  return Response.json(body, { status, headers: { "Cache-Control": "no-store" } });
}

export function errorText(error: unknown, fallback: string) {
  if (error instanceof Error && error.message) return error.message;
  if (error && typeof error === "object" && "message" in error) {
    const message = error.message;
    if (typeof message === "string" && message) return message;
  }
  return fallback;
}

export function isGuestId(value: string | null): value is string {
  return !!value && /^[A-Za-z0-9-]{16,64}$/.test(value);
}

export function stampLabel(iso: string) {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

export function publicBook(row: {
  id: string;
  gutenberg_id: number;
  title: string;
  author: string;
  category: string;
  year: number | null;
  description: string | null;
  archived?: boolean;
}): Book {
  return {
    id: row.id,
    gutenbergId: row.gutenberg_id,
    title: row.title,
    author: row.author,
    category: row.category,
    year: row.year,
    description: row.description,
    archived: !!row.archived,
    source: `https://www.gutenberg.org/ebooks/${row.gutenberg_id}`,
  };
}

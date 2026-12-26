import type { User } from "@supabase/supabase-js";
import { bookById, searchBooks } from "./books";
import { createAdmin, hasServiceRole } from "./supabase/admin";
import { GUEST_LIMIT, MEMBER_LIMIT, isGuestId, publicBook, stampLabel, type Reader, type Stamp } from "./types";

type Owner = { userId?: string; guestId?: string };

export async function profileFor(user: User): Promise<Reader> {
  const admin = createAdmin();
  const email = user.email?.toLowerCase() ?? "";
  const fallback = (typeof user.user_metadata?.name === "string" && user.user_metadata.name) || email.split("@")[0] || "Reader";
  const { data } = await admin.from("profiles").select("id, name, role").eq("id", user.id).maybeSingle();
  let name = data?.name || fallback;
  let role: Reader["role"] = data?.role === "admin" ? "admin" : "user";
  const adminEmail = (process.env.ADMIN_EMAIL || "").trim().toLowerCase();
  // Only a confirmed address can take the admin role, otherwise whoever registers it first would become admin.
  if (adminEmail && email === adminEmail && user.email_confirmed_at) role = "admin";
  if (!data) {
    await admin.from("profiles").insert({ id: user.id, name, role });
  } else if (data.role !== role) {
    await admin.from("profiles").update({ role }).eq("id", user.id);
  }
  if (!name) name = fallback;
  return { id: user.id, name, email, role };
}

async function rows(owner: Owner): Promise<Stamp[]> {
  const admin = createAdmin();
  let query = admin.from("downloads").select("book_id, downloaded_at").order("downloaded_at");
  query = owner.userId ? query.eq("user_id", owner.userId) : query.eq("guest_id", owner.guestId ?? "");
  const { data, error } = await query;
  if (error) throw error;
  return (data ?? []).map((row) => ({ bookId: row.book_id as string, at: row.downloaded_at as string }));
}

export async function cardFor(reader: Reader | null, guestHeader: string | null) {
  if (reader?.role === "admin") return null;
  if (!hasServiceRole()) {
    return shapeCard(reader?.name ?? "Guest", !reader, reader ? MEMBER_LIMIT : GUEST_LIMIT, []);
  }
  if (reader) {
    const stamps = await rows({ userId: reader.id });
    return shapeCard(reader.name, false, MEMBER_LIMIT, stamps);
  }
  const guestId = isGuestId(guestHeader) ? guestHeader : null;
  const stamps = guestId ? await rows({ guestId }) : [];
  return shapeCard("Guest", true, GUEST_LIMIT, stamps);
}

function shapeCard(name: string, isGuest: boolean, limit: number, stamps: Stamp[]) {
  return {
    isGuest,
    name,
    limit,
    used: stamps.length,
    remaining: Math.max(0, limit - stamps.length),
    stamps: stamps.map((stamp) => stampLabel(stamp.at)),
    events: stamps,
  };
}

export async function recordDownload(reader: Reader | null, guestHeader: string | null, bookId: string) {
  if (reader?.role === "admin") return { status: 403, body: { error: "Administrators do not borrow books." } };
  const book = await bookById(bookId);
  if (!book) return { status: 404, body: { error: "Book not found." } };
  const guestId = isGuestId(guestHeader) ? guestHeader : null;
  if (!reader && !guestId) return { status: 400, body: { error: "Missing guest id." } };
  const limit = reader ? MEMBER_LIMIT : GUEST_LIMIT;
  const admin = createAdmin();
  // One locked database step counts the card and records the download, so parallel requests cannot overshoot.
  const taken = await admin.rpc("take_download", {
    p_user: reader?.id ?? null,
    p_guest: reader ? null : guestId,
    p_book: book.id,
    p_limit: limit,
  });
  if (taken.error) throw taken.error;
  const row = (taken.data as { download_id: number | null; used: number }[] | null)?.[0];
  if (!row) throw new Error("Could not record the download.");
  if (row.download_id == null) {
    const card = await cardFor(reader, guestId);
    return { status: 403, body: { error: "No downloads left on this card.", ...card } };
  }
  return { status: 200, body: { book, downloadId: row.download_id, card: await cardFor(reader, guestId) } };
}

export async function refundDownload(id: number) {
  await createAdmin().from("downloads").delete().eq("id", id);
}

export async function claimGuest(reader: Reader, guestHeader: string | null) {
  if (reader.role === "admin" || !isGuestId(guestHeader)) return cardFor(reader, null);
  // Copies the guest card onto the account once; later calls (or another account) copy nothing.
  const claimed = await createAdmin().rpc("claim_guest", { p_user: reader.id, p_guest: guestHeader, p_limit: MEMBER_LIMIT });
  if (claimed.error) throw claimed.error;
  return cardFor(reader, null);
}

export async function libraryFor(reader: Reader) {
  const admin = createAdmin();
  const stamps = await rows({ userId: reader.id });
  const { data: favoriteRows, error } = await admin.from("favorites").select("book_id, created_at").eq("user_id", reader.id).order("created_at");
  if (error) throw error;
  const books = (await searchBooks({ includeArchived: true, limit: 500 })).books;
  const byId = new Map(books.map((book) => [book.id, book]));
  return {
    favorites: (favoriteRows ?? []).map((row) => byId.get(row.book_id as string)).filter((book) => !!book),
    downloads: stamps.map((stamp) => ({ ...stamp, title: byId.get(stamp.bookId)?.title ?? "Unknown book" })),
  };
}

export async function setFavorite(reader: Reader, bookId: string, save: boolean) {
  const book = await bookById(bookId);
  if (!book) return { status: 404, body: { error: "Book not found." } };
  const admin = createAdmin();
  const result = save
    ? await admin.from("favorites").upsert({ user_id: reader.id, book_id: book.id }, { onConflict: "user_id,book_id" })
    : await admin.from("favorites").delete().eq("user_id", reader.id).eq("book_id", book.id);
  if (result.error) throw result.error;
  return { status: 200, body: { ok: true, book } };
}

export async function adminStats(days: number) {
  const admin = createAdmin();
  const since = new Date(Date.now() - days * 24 * 60 * 60 * 1000).toISOString();
  const [books, profiles, downloads, favorites] = await Promise.all([
    admin.from("books").select("id, title, author, category, archived"),
    admin.from("profiles").select("id, role, created_at"),
    admin.from("downloads").select("book_id, user_id, guest_id, downloaded_at").gte("downloaded_at", since).is("claimed_by", null),
    admin.from("favorites").select("user_id, created_at").gte("created_at", since),
  ]);
  if (books.error) throw books.error;
  if (profiles.error) throw profiles.error;
  if (downloads.error) throw downloads.error;
  if (favorites.error) throw favorites.error;
  const catalog = books.data ?? [];
  const people = profiles.data ?? [];
  const events = downloads.data ?? [];
  const saved = favorites.data ?? [];
  const byBook = new Map<string, number>();
  const byAuthor = new Map<string, number>();
  const byReader = new Map<string, number>();
  for (const event of events) {
    const book = catalog.find((item) => item.id === event.book_id);
    byBook.set(event.book_id as string, (byBook.get(event.book_id as string) ?? 0) + 1);
    const author = book?.author ?? "Unknown";
    byAuthor.set(author, (byAuthor.get(author) ?? 0) + 1);
    if (event.user_id) byReader.set(event.user_id as string, (byReader.get(event.user_id as string) ?? 0) + 1);
  }
  const ranked = (entries: [string, number][]) => entries.sort((left, right) => right[1] - left[1]).slice(0, 8);
  const topBooks = ranked([...byBook.entries()]).map(([id, count]) => ({
    id,
    count,
    title: catalog.find((book) => book.id === id)?.title ?? id,
  }));
  const topAuthors = ranked([...byAuthor.entries()]).map(([name, count]) => ({ name, count }));
  const activeReaders = byReader.size;
  const memberDownloads = events.filter((event) => event.user_id).length;
  const guestDownloads = events.filter((event) => event.guest_id).length;
  return {
    days,
    books: catalog.filter((book) => !book.archived).length,
    archived: catalog.filter((book) => book.archived).length,
    users: people.length,
    admins: people.filter((person) => person.role === "admin").length,
    downloads: events.length,
    newAccounts: people.filter((person) => person.created_at >= since).length,
    activeReaders,
    guestDownloads,
    memberDownloads,
    favorites: saved.length,
    readersWhoSaved: new Set(saved.map((row) => row.user_id)).size,
    repeatReaders: [...byReader.values()].filter((count) => count > 1).length,
    downloadsPerReader: activeReaders ? Math.round((memberDownloads / activeReaders) * 10) / 10 : 0,
    topBooks,
    topAuthors,
    byCategory: ["Technology", "Science", "Business", "Literature"].map((name) => ({
      name,
      downloads: events.filter((event) => catalog.find((book) => book.id === event.book_id)?.category === name).length,
    })),
  };
}

export async function listUsers() {
  const admin = createAdmin();
  const [{ data: profiles, error }, authList] = await Promise.all([
    admin.from("profiles").select("id, name, role, created_at").order("created_at"),
    admin.auth.admin.listUsers({ perPage: 1000 }),
  ]);
  if (error) throw error;
  if (authList.error) throw authList.error;
  const emails = new Map(authList.data.users.map((user) => [user.id, user.email ?? ""]));
  const { data: downloads, error: downloadError } = await admin.from("downloads").select("user_id");
  if (downloadError) throw downloadError;
  return (profiles ?? []).map((profile) => ({
    id: profile.id as string,
    name: profile.name as string,
    email: emails.get(profile.id as string) ?? "",
    role: profile.role as string,
    downloads: (downloads ?? []).filter((row) => row.user_id === profile.id).length,
  }));
}

export { publicBook };

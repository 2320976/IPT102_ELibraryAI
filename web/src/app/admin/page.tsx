"use client";

import { useEffect, useState } from "react";
import { Archive, ArchiveRestore, Pencil, RotateCcw, Search, Trash2, ChevronLeft, ChevronRight, Plus, Save } from "lucide-react";
import { Button, Field, Labeled, Select } from "@/components/ui";
import { api } from "@/lib/client";
import type { Book } from "@/lib/types";

const PAGE_SIZE = 12;

type Stats = {
  days: number;
  books: number;
  users: number;
  admins: number;
  downloads: number;
  newAccounts: number;
  activeReaders: number;
  guestDownloads: number;
  memberDownloads: number;
  favorites: number;
  readersWhoSaved: number;
  repeatReaders: number;
  downloadsPerReader: number;
  topBooks: { id: string; title: string; count: number }[];
  topAuthors: { name: string; count: number }[];
  byCategory: { name: string; downloads: number }[];
  error?: string;
};
type UserRow = { id: string; name: string; email: string; role: string; downloads: number };

export default function AdminPage() {
  const [tab, setTab] = useState<"dashboard" | "books" | "users">("dashboard");
  const [days, setDays] = useState(14);
  const [stats, setStats] = useState<Stats | null>(null);
  const [books, setBooks] = useState<Book[]>([]);
  const [users, setUsers] = useState<UserRow[]>([]);
  const [message, setMessage] = useState("");
  const [bookQuery, setBookQuery] = useState("");
  const [bookPage, setBookPage] = useState(0);
  const [userQuery, setUserQuery] = useState("");
  const [userPage, setUserPage] = useState(0);
  const [editing, setEditing] = useState<Book | null>(null);

  async function load() {
    const [statsResult, booksResult, usersResult] = await Promise.all([
      api<Stats>(`/api/admin/stats?days=${days}`),
      api<{ books: Book[]; error?: string }>("/api/admin/books"),
      api<{ users: UserRow[]; error?: string }>("/api/admin/users"),
    ]);
    if (!statsResult.ok) { setMessage(statsResult.data.error || "Administrators only."); return; }
    setStats(statsResult.data);
    if (!booksResult.ok) setMessage(booksResult.data.error || "The catalog could not be loaded.");
    else setBooks(booksResult.data.books);
    if (!usersResult.ok) setMessage(usersResult.data.error || "Readers could not be loaded.");
    else setUsers(usersResult.data.users);
  }

  useEffect(() => {
    let ignore = false;
    Promise.all([
      api<Stats>(`/api/admin/stats?days=${days}`),
      api<{ books: Book[]; error?: string }>("/api/admin/books"),
      api<{ users: UserRow[]; error?: string }>("/api/admin/users"),
    ]).then(([statsResult, booksResult, usersResult]) => {
      if (ignore) return;
      if (!statsResult.ok) { setMessage(statsResult.data.error || "Administrators only."); return; }
      setStats(statsResult.data);
      if (!booksResult.ok) setMessage(booksResult.data.error || "The catalog could not be loaded.");
      else setBooks(booksResult.data.books);
      if (!usersResult.ok) setMessage(usersResult.data.error || "Readers could not be loaded.");
      else setUsers(usersResult.data.users);
    }).catch(() => setMessage("The desk could not be loaded."));
    return () => { ignore = true; };
  }, [days]);

  async function addBook(formData: FormData) {
    const result = await api<{ error?: string }>("/api/admin/books", {
      method: "POST",
      body: JSON.stringify({
        title: formData.get("title"),
        author: formData.get("author"),
        category: formData.get("category"),
        gutenbergId: Number(formData.get("gutenbergId")),
        year: formData.get("year") || null,
        description: formData.get("description"),
      }),
    });
    setMessage(result.ok ? "Book added." : result.data.error || "Could not add the book.");
    if (result.ok) await load();
  }

  async function saveBook(formData: FormData) {
    if (!editing) return;
    const result = await api<{ error?: string }>(`/api/admin/books/${editing.id}`, {
      method: "PUT",
      body: JSON.stringify({
        title: formData.get("title"),
        author: formData.get("author"),
        category: formData.get("category"),
        year: formData.get("year") || null,
        description: formData.get("description"),
      }),
    });
    setMessage(result.ok ? "Book updated." : result.data.error || "Could not update the book.");
    if (result.ok) { setEditing(null); await load(); }
  }

  async function toggleArchive(book: Book) {
    const result = await api<{ error?: string }>(`/api/admin/books/${book.id}/${book.archived ? "restore" : "archive"}`, { method: "POST" });
    if (!result.ok) { setMessage(result.data.error || "Could not update the book."); return; }
    setMessage(book.archived ? "Book restored." : "Book archived.");
    await load();
  }

  async function resetCard(person: UserRow) {
    const result = await api<{ error?: string }>(`/api/admin/users/${person.id}`, { method: "POST" });
    setMessage(result.ok ? "Download card reset." : result.data.error || "Could not reset the card.");
    if (result.ok) await load();
  }

  async function deleteUser(person: UserRow) {
    const result = await api<{ error?: string }>(`/api/admin/users/${person.id}`, { method: "DELETE" });
    setMessage(result.ok ? "Reader deleted." : result.data.error || "Could not delete the reader.");
    if (result.ok) await load();
  }

  const bookNeedle = bookQuery.trim().toLowerCase();
  const visibleBooks = books.filter((book) => !bookNeedle || book.title.toLowerCase().includes(bookNeedle) || book.author.toLowerCase().includes(bookNeedle));
  const bookPages = Math.max(1, Math.ceil(visibleBooks.length / PAGE_SIZE));
  const safeBookPage = Math.min(bookPage, bookPages - 1);
  const bookSlice = visibleBooks.slice(safeBookPage * PAGE_SIZE, safeBookPage * PAGE_SIZE + PAGE_SIZE);
  const userNeedle = userQuery.trim().toLowerCase();
  const visibleUsers = users.filter((person) => !userNeedle || person.name.toLowerCase().includes(userNeedle) || person.email.toLowerCase().includes(userNeedle));
  const userPages = Math.max(1, Math.ceil(visibleUsers.length / PAGE_SIZE));
  const safeUserPage = Math.min(userPage, userPages - 1);
  const userSlice = visibleUsers.slice(safeUserPage * PAGE_SIZE, safeUserPage * PAGE_SIZE + PAGE_SIZE);

  function exportCsv() {
    if (!stats) return;
    const lines = ["title,downloads", ...stats.topBooks.map((book) => `"${book.title.replaceAll('"', '""')}",${book.count}`)];
    const blob = new Blob([lines.join("\n")], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "quadralib-downloads.csv";
    link.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="mx-auto max-w-5xl px-4 py-6 sm:px-6 sm:py-10">
      <h1 className="text-3xl font-medium tracking-tight">Library desk</h1>
      <div className="mt-3 flex gap-1 overflow-x-auto text-sm [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {(["dashboard", "books", "users"] as const).map((name) => (
          <button key={name} type="button" aria-pressed={tab === name} className={`h-11 shrink-0 touch-manipulation border-b-2 px-3 capitalize transition-colors duration-150 ${tab === name ? "border-accent text-ink" : "border-transparent text-muted hover:text-ink"}`} onClick={() => setTab(name)}>{name}</button>
        ))}
      </div>
      {message ? <p className="mt-4 text-sm text-muted">{message}</p> : null}
      {tab === "dashboard" && stats ? (
        <section className="mt-6">
          <label className="text-sm">Window <select className="ml-2 h-11 rounded-md border border-line bg-card px-2 text-base" value={days} onChange={(event) => setDays(Number(event.target.value))}><option value={7}>7 days</option><option value={14}>14 days</option><option value={30}>30 days</option><option value={90}>90 days</option></select></label>
          <dl className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
            <Stat label="Books" value={stats.books} />
            <Stat label="Readers" value={stats.users - stats.admins} />
            <Stat label="Downloads" value={stats.downloads} />
            <Stat label="New accounts" value={stats.newAccounts} />
          </dl>
          <p className="mt-4 text-sm text-muted">{stats.activeReaders} active readers, {stats.repeatReaders} of them downloaded more than once, and {stats.downloadsPerReader} downloads per active reader. Members borrowed {stats.memberDownloads}. Guests borrowed {stats.guestDownloads}. {stats.readersWhoSaved} readers saved {stats.favorites} books.</p>
          <h2 className="mt-6 text-sm font-medium">Most downloaded</h2>
          <ul className="mt-2 space-y-1 text-sm">{stats.topBooks.map((book) => <li key={book.id}>{book.title} <span className="text-muted">· {book.count}</span></li>)}</ul>
          <h2 className="mt-6 text-sm font-medium">Most downloaded authors</h2>
          <ul className="mt-2 space-y-1 text-sm">{stats.topAuthors.map((author) => <li key={author.name}>{author.name} <span className="text-muted">· {author.count}</span></li>)}</ul>
          <h2 className="mt-6 text-sm font-medium">By category</h2>
          <ul className="mt-2 space-y-1 text-sm">{stats.byCategory.map((row) => <li key={row.name}>{row.name} <span className="text-muted">· {row.downloads}</span></li>)}</ul>
          <Button className="mt-6" variant="quiet" onClick={exportCsv}>Export CSV</Button>
        </section>
      ) : null}
      {tab === "books" ? (
        <section className="mt-6">
          <form action={addBook} className="grid gap-3 sm:grid-cols-2">
            <Labeled htmlFor="add-title" label="Title"><Field id="add-title" name="title" required /></Labeled>
            <Labeled htmlFor="add-author" label="Author"><Field id="add-author" name="author" required /></Labeled>
            <Labeled htmlFor="add-category" label="Category"><Select id="add-category" name="category" defaultValue="Literature"><option>Technology</option><option>Science</option><option>Business</option><option>Literature</option></Select></Labeled>
            <Labeled htmlFor="add-gid" label="Gutenberg number"><Field id="add-gid" name="gutenbergId" inputMode="numeric" required /></Labeled>
            <Labeled htmlFor="add-year" label="Year"><Field id="add-year" name="year" placeholder="1851" /></Labeled>
            <Labeled htmlFor="add-desc" label="Description"><Field id="add-desc" name="description" /></Labeled>
            <Button type="submit" className="sm:col-span-2 sm:justify-self-start"><Plus size={16} aria-hidden />Add book</Button>
          </form>
          <div className="relative mt-6"><Search size={16} aria-hidden className="pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 text-muted" /><Field value={bookQuery} onChange={(event) => { setBookQuery(event.target.value); setBookPage(0); }} className="pl-11" placeholder="Search title or author" aria-label="Search the catalog" /></div>
          {editing ? (
            <form key={editing.id} action={saveBook} className="mt-4 grid gap-3 sm:grid-cols-2">
              <Labeled htmlFor="edit-title" label="Title"><Field id="edit-title" name="title" defaultValue={editing.title} required /></Labeled>
              <Labeled htmlFor="edit-author" label="Author"><Field id="edit-author" name="author" defaultValue={editing.author} required /></Labeled>
              <Labeled htmlFor="edit-category" label="Category"><Select id="edit-category" name="category" defaultValue={editing.category}><option>Technology</option><option>Science</option><option>Business</option><option>Literature</option></Select></Labeled>
              <Labeled htmlFor="edit-year" label="Year"><Field id="edit-year" name="year" defaultValue={editing.year ?? ""} /></Labeled>
              <Labeled htmlFor="edit-desc" label="Description"><Field id="edit-desc" name="description" defaultValue={editing.description ?? ""} /></Labeled>
              <span className="flex gap-2 sm:col-span-2"><Button type="submit"><Save size={16} aria-hidden />Save changes</Button><Button type="button" variant="quiet" onClick={() => setEditing(null)}>Cancel</Button></span>
            </form>
          ) : null}
          <ul className="mt-6 divide-y divide-line text-sm">
            {bookSlice.map((book) => (
              <li key={book.id} className="flex flex-col gap-2 py-3 sm:flex-row sm:items-center sm:justify-between sm:gap-3">
                <span className="min-w-0 break-words">{book.archived ? <s>{book.title}</s> : book.title} <span className="text-muted">· {book.author}</span></span>
                <span className="flex gap-2">
                  <Button variant="quiet" size="sm" onClick={() => setEditing(book)}><Pencil size={14} aria-hidden />Edit</Button>
                  <Button variant="quiet" size="sm" onClick={() => void toggleArchive(book)}>{book.archived ? <ArchiveRestore size={14} aria-hidden /> : <Archive size={14} aria-hidden />}{book.archived ? "Restore" : "Archive"}</Button>
                </span>
              </li>
            ))}
          </ul>
          <Pager page={safeBookPage} pages={bookPages} onPage={setBookPage} label="Catalog pages" />
        </section>
      ) : null}
      {tab === "users" ? (
        <section className="mt-6">
          <div className="relative"><Search size={16} aria-hidden className="pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 text-muted" /><Field value={userQuery} onChange={(event) => { setUserQuery(event.target.value); setUserPage(0); }} className="pl-11" placeholder="Search name or email" aria-label="Search readers" /></div>
          <ul className="mt-4 divide-y divide-line text-sm">
            {userSlice.map((person) => (
              <li key={person.id} className="flex flex-col gap-2 py-3 sm:flex-row sm:items-center sm:justify-between sm:gap-3">
                <span className="min-w-0 break-words">{person.name} <span className="text-muted">· {person.email} · {person.downloads} downloads · {person.role}</span></span>
                {person.role !== "admin" ? (
                  <span className="flex w-full gap-2 sm:w-80">
                    <Button variant="danger" size="sm" className="mr-auto" onClick={() => { if (window.confirm(`Delete ${person.name}? This cannot be undone.`)) void deleteUser(person); }}><Trash2 size={14} aria-hidden />Delete</Button>
                    <Button variant="quiet" size="sm" onClick={() => void resetCard(person)}><RotateCcw size={14} aria-hidden />Reset card</Button>
                  </span>
                ) : null}
              </li>
            ))}
          </ul>
          <Pager page={safeUserPage} pages={userPages} onPage={setUserPage} label="Reader pages" />
        </section>
      ) : null}
    </div>
  );
}

function Pager({ page, pages, onPage, label }: { page: number; pages: number; onPage: (page: number) => void; label: string }) {
  if (pages < 2) return null;
  return (
    <nav className="mt-4 flex items-center justify-between gap-3 text-sm sm:justify-center" aria-label={label}>
      <Button type="button" variant="quiet" disabled={page === 0} onClick={() => onPage(page - 1)}><ChevronLeft size={16} aria-hidden />Previous</Button>
      <span className="text-muted tabular-nums">Page {page + 1} of {pages}</span>
      <Button type="button" variant="quiet" disabled={page >= pages - 1} onClick={() => onPage(page + 1)}>Next<ChevronRight size={16} aria-hidden /></Button>
    </nav>
  );
}

function Stat({ label, value }: { label: string; value: number }) {
  return <div className="rounded-lg border border-line bg-card p-3"><dt className="text-xs text-muted">{label}</dt><dd className="text-2xl font-medium tabular-nums">{value}</dd></div>;
}

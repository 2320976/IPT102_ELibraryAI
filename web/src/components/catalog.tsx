"use client";

import * as Tooltip from "@radix-ui/react-tooltip";
import { ChevronLeft, ChevronRight, Download, FilterX, Heart, Info, Lock, Search } from "lucide-react";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { SignUpPrompt } from "@/components/locked";
import { CardPill, useCard } from "@/components/card";
import { Button, Empty, Field, Labeled, Select, buttonStyles } from "@/components/ui";
import { api } from "@/lib/client";
import { cacheGet, cacheSet } from "@/lib/cache";
import type { Book } from "@/lib/types";

const PAGE_SIZE = 12;
const categories = ["", "Technology", "Science", "Business", "Literature"];

export function Catalog() {
  const [books, setBooks] = useState<Book[]>([]);
  const [query, setQuery] = useState("");
  const [author, setAuthor] = useState("");
  const [category, setCategory] = useState("");
  const [page, setPage] = useState(0);
  const [error, setError] = useState("");
  const [ready, setReady] = useState(false);
  const [favorites, setFavorites] = useState<string[]>([]);
  const { card, spend } = useCard();
  // A 401 from /api/favorites means a guest: the hearts stay visible but ask for an account.
  const [guest, setGuest] = useState(false);
  const [prompt, setPrompt] = useState(false);

  useEffect(() => {
    api<{ books: Book[]; error?: string }>("/api/books?limit=500").then(async (result) => {
      if (!result.ok) {
        const cached = await cacheGet<Book[]>("books");
        if (cached?.length) setBooks(cached);
        else setError(result.data.error || "The catalog could not be loaded.");
        setReady(true);
        return;
      }
      setBooks(result.data.books);
      setReady(true);
      await cacheSet("books", result.data.books);
    }).catch(async () => {
      const cached = await cacheGet<Book[]>("books");
      if (cached?.length) setBooks(cached);
      else setError("The catalog could not be loaded.");
      setReady(true);
    });
    api<{ favorites?: Book[] }>("/api/favorites").then((result) => {
      if (result.status === 401) setGuest(true);
      if (result.ok && result.data.favorites) setFavorites(result.data.favorites.map((book) => book.id));
    }).catch(() => undefined);
  }, []);

  const authors = useMemo(() => Array.from(new Set(books.map((book) => book.author))).sort((a, b) => a.localeCompare(b)), [books]);
  const filtered = books.filter((book) => {
    const q = query.trim().toLowerCase();
    return (!category || book.category === category)
      && (!author || book.author === author)
      && (!q || book.title.toLowerCase().includes(q) || book.author.toLowerCase().includes(q));
  });
  const pages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, pages - 1);
  const shown = filtered.slice(safePage * PAGE_SIZE, safePage * PAGE_SIZE + PAGE_SIZE);

  async function download(book: Book) {
    const result = await api<{ url?: string; error?: string; remaining?: number }>("/api/download", { method: "POST", body: JSON.stringify({ bookId: book.id }) });
    if (!result.ok || !result.data.url) {
      if (result.status === 403) spend(0);
      window.alert(result.data.error || "The download could not start.");
      return;
    }
    spend(result.data.remaining);
    window.location.href = result.data.url;
  }

  async function favorite(book: Book) {
    if (guest) { setPrompt(true); return; }
    const saved = favorites.includes(book.id);
    const result = await api(saved ? `/api/favorites/${book.id}` : "/api/favorites", { method: saved ? "DELETE" : "POST", body: saved ? undefined : JSON.stringify({ bookId: book.id }) });
    if (result.ok) setFavorites((current) => saved ? current.filter((id) => id !== book.id) : [...current, book.id]);
  }

  return (
    <div className="mx-auto max-w-6xl px-4 pt-6 pb-28 sm:px-6 sm:pt-10">
      <h1 className="max-w-3xl text-3xl font-medium tracking-tight sm:text-5xl">Borrow from {books.length || 203} public-domain books</h1>
      <div className="mt-6 grid gap-3 sm:mt-8 sm:grid-cols-[1fr_16rem]">
        <div className="relative self-end">
          <Search size={16} aria-hidden className="pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 text-muted" />
          <Field type="search" value={query} onChange={(event) => { setQuery(event.target.value); setPage(0); }} className="pl-11" placeholder="Search by title or author" aria-label="Search books by title or author" />
        </div>
        <Labeled htmlFor="author-filter" label="Author">
          <Select id="author-filter" value={author} onChange={(event) => { setAuthor(event.target.value); setPage(0); }}>
            <option value="">All authors</option>
            {authors.map((name) => <option key={name}>{name}</option>)}
          </Select>
        </Labeled>
      </div>
      <div className="-mx-4 mt-3 flex gap-1 overflow-x-auto px-4 [scrollbar-width:none] sm:mx-0 sm:px-0 [&::-webkit-scrollbar]:hidden" role="group" aria-label="Category">
        {categories.map((name) => (
          <button key={name || "all"} type="button" aria-pressed={category === name} className={`h-11 shrink-0 touch-manipulation border-b-2 px-3 text-sm transition-colors duration-150 ${category === name ? "border-accent text-ink" : "border-transparent text-muted hover:text-ink"}`} onClick={() => { setCategory(name); setPage(0); }}>{name || "All"}</button>
        ))}
      </div>
      <div className="mt-5 flex min-h-6 items-center justify-between gap-3"><p className="font-mono text-xs text-muted tabular-nums">{filtered.length ? `Showing ${safePage * PAGE_SIZE + 1}–${safePage * PAGE_SIZE + shown.length} of ${filtered.length}` : ""}</p>{card ? <CardPill card={card} className="sm:hidden" /> : null}</div>
      {error ? <p className="mt-6 text-muted">{error}</p> : null}
      {ready && !error && !shown.length ? <Empty icon={Search} title={query.trim() ? `No books match “${query.trim()}”` : "No books match these filters"} text="Try a shorter title, another author, or a different category.">
        <Button variant="quiet" onClick={() => { setQuery(""); setAuthor(""); setCategory(""); setPage(0); }}><FilterX size={16} aria-hidden />Clear filters</Button>
      </Empty> : null}
      <Tooltip.Provider delayDuration={300}>
        <div className="mt-3 grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 lg:grid-cols-4" aria-busy={!ready}>
          {!ready ? Array.from({ length: 8 }, (_, index) => (
            <div key={index} className="overflow-hidden rounded-lg border border-line bg-card" aria-hidden="true">
              <div className="aspect-[2/3] animate-pulse bg-line/60 motion-reduce:animate-none" />
              <div className="space-y-2 p-4"><div className="h-4 w-4/5 rounded bg-line/60" /><div className="h-3 w-1/2 rounded bg-line/60" /></div>
            </div>
          )) : null}
          {shown.map((book) => (
            <article key={book.id} className="relative flex flex-col overflow-hidden rounded-lg border border-line bg-card" aria-label={`${book.title}, ${book.author}`}>
              <Link href={`/book/${book.id}`} className="block no-underline">
                <span className="block aspect-[2/3] overflow-hidden bg-paper">
                  <img src={`https://www.gutenberg.org/cache/epub/${book.gutenbergId}/pg${book.gutenbergId}.cover.medium.jpg`} alt="" loading="lazy" decoding="async" className="h-full w-full object-cover" onError={(event) => { event.currentTarget.style.display = "none"; }} />
                </span>
                <span className="mt-3 line-clamp-3 px-3 text-base leading-snug font-medium sm:px-4 sm:text-lg">{book.title}</span>
                <span className="mt-1 line-clamp-1 px-3 text-sm text-muted sm:px-4">{book.author}</span>
              </Link>
              <button type="button" aria-pressed={favorites.includes(book.id)} aria-label={guest ? `Save ${book.title} (members only)` : `${favorites.includes(book.id) ? "Remove" : "Save"} ${book.title}`} className="absolute top-1.5 right-1.5 grid h-11 w-11 touch-manipulation place-items-center rounded-full bg-card/85 text-ink shadow-sm backdrop-blur transition-[transform,color] duration-150 active:scale-[0.92] motion-reduce:transition-none" onClick={() => void favorite(book)}>
                <Heart size={18} className={favorites.includes(book.id) ? "text-accent" : ""} fill={favorites.includes(book.id) ? "currentColor" : "none"} />
                {guest ? <span className="absolute right-1.5 bottom-1.5 grid h-4 w-4 place-items-center rounded-full bg-accent text-accent-ink" aria-hidden><Lock size={9} /></span> : null}
              </button>
              <p className="mt-2 px-3 font-mono text-[11px] tracking-wide text-muted tabular-nums sm:px-4">{book.category.slice(0, 4).toUpperCase()}{book.year != null ? ` · ${book.year < 0 ? `${-book.year} BC` : book.year}` : ""}</p>
              <div className="mt-auto flex gap-1 p-3 pt-3 sm:px-4 sm:pb-4">
                <Tooltip.Root>
                  <Tooltip.Trigger asChild>
                    <Button variant="tonal" size="sm" className="flex-1" disabled={card?.remaining === 0} onClick={() => void download(book)}><Download size={16} aria-hidden />{card?.remaining === 0 ? "Limit reached" : "Download"}</Button>
                  </Tooltip.Trigger>
                  <Tooltip.Portal>
                    <Tooltip.Content className="max-w-60 rounded bg-ink px-2 py-1 text-xs text-paper" sideOffset={6}>{card?.remaining === 0 ? "You have used every download on your card." : "Uses one stamp on your card. The link lasts 60 seconds."}</Tooltip.Content>
                  </Tooltip.Portal>
                </Tooltip.Root>
                <Link href={`/book/${book.id}`} className={buttonStyles({ variant: "ghost", size: "sm" }) + " no-underline"} aria-label={`About ${book.title}`}><Info size={16} aria-hidden />Info</Link>
              </div>
            </article>
          ))}
        </div>
      </Tooltip.Provider>
      <SignUpPrompt open={prompt} onOpenChange={setPrompt} title="Favorites are for members" text="Create a free account to save books to your library and see them on the website and in the app." />
      {pages > 1 ? (
        <nav className="mt-8 flex items-center justify-between gap-3 sm:justify-center" aria-label="Catalog pages">
          <Button variant="quiet" disabled={safePage === 0} onClick={() => { setPage(safePage - 1); window.scrollTo({ top: 0, behavior: "smooth" }); }}><ChevronLeft size={16} aria-hidden />Previous</Button>
          <span className="font-mono text-xs text-muted tabular-nums">Page {safePage + 1} of {pages}</span>
          <Button variant="quiet" disabled={safePage >= pages - 1} onClick={() => { setPage(safePage + 1); window.scrollTo({ top: 0, behavior: "smooth" }); }}>Next<ChevronRight size={16} aria-hidden /></Button>
        </nav>
      ) : null}
    </div>
  );
}

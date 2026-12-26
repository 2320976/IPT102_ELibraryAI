"use client";

import { BookOpen, Download, Heart } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { buttonStyles, Empty } from "@/components/ui";
import { api } from "@/lib/client";
import { CardMeter, useCard } from "@/components/card";
import { LockedPanel } from "@/components/locked";
import { cacheGet, cacheSet } from "@/lib/cache";
import type { Book } from "@/lib/types";

type Library = { favorites: Book[]; downloads: { bookId: string; title: string; at: string }[]; error?: string };

const LOCKED = "locked";

export default function LibraryPage() {
  const [library, setLibrary] = useState<Library | null>(null);
  const { card } = useCard();

  useEffect(() => {
    api<Library>("/api/me/library").then(async (result) => {
      if (result.status === 401) {
        // A guest, or a session that ended: show the locked page and drop whatever the last reader left on this device.
        await cacheSet("library", null);
        setLibrary({ favorites: [], downloads: [], error: LOCKED });
        return;
      }
      if (!result.ok) {
        const cached = await cacheGet<Library>("library");
        setLibrary(cached ?? { favorites: [], downloads: [], error: result.data.error || "Sign in to see your library." });
        return;
      }
      setLibrary(result.data);
      await cacheSet("library", result.data);
    });
  }, []);

  if (!library) return <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6 sm:py-16 text-muted">Loading…</div>;
  if (library.error === LOCKED) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-8 sm:px-6 sm:py-10">
        <h1 className="text-3xl font-medium tracking-tight">My library</h1>
        <p className="mt-2 text-muted">Your favorites and download history, kept in one place.</p>
        <LockedPanel title="Your library is for members" text="Create a free account to save favorites and keep a record of your downloads. Everything follows you between the website and the app." />
      </div>
    );
  }
  if (library.error) return <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6 sm:py-16"><p>{library.error}</p><Link href="/login" className="underline">Sign in</Link></div>;

  return (
    <div className="mx-auto max-w-3xl px-4 py-8 sm:px-6 sm:py-10">
      <h1 className="text-3xl font-medium tracking-tight">My library</h1>
      {card ? <div className="mt-4 rounded-lg border border-line bg-card p-4"><CardMeter card={card} /></div> : null}
      <section className="mt-8">
        <h2 className="text-sm font-medium">Favorites</h2>
        {library.favorites.length ? (
          <ul className="mt-2 divide-y divide-line">{library.favorites.map((book) => <li key={book.id} className="py-1"><Link className="block py-1 no-underline" href={`/book/${book.id}`}>{book.title} <span className="text-muted">· {book.author}</span></Link></li>)}</ul>
        ) : <Empty icon={Heart} title="No favorites yet" text="Tap the heart on a book to keep it here for later."><Link href="/" className={buttonStyles({ variant: "primary" }) + " no-underline"}><BookOpen size={16} aria-hidden />Browse books</Link></Empty>}
      </section>
      <section className="mt-8">
        <h2 className="text-sm font-medium">Downloads</h2>
        {library.downloads.length ? (
          <ul className="mt-2 divide-y divide-line">{library.downloads.map((item, index) => <li key={`${item.bookId}-${index}`} className="py-2">{item.title} <span className="text-muted tabular-nums">· {new Date(item.at).toLocaleDateString()}</span></li>)}</ul>
        ) : <Empty icon={Download} title="No downloads yet" text="Books you download appear here, with the date."><Link href="/" className={buttonStyles({ variant: "primary" }) + " no-underline"}><BookOpen size={16} aria-hidden />Browse books</Link></Empty>}
      </section>
    </div>
  );
}

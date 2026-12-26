"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Download } from "lucide-react";
import { CardMeter, useCard } from "@/components/card";
import { Button } from "@/components/ui";
import { api } from "@/lib/client";
import type { Book } from "@/lib/types";

export default function BookPage({ params }: { params: Promise<{ id: string }> }) {
  const [book, setBook] = useState<Book | null>(null);
  const [related, setRelated] = useState<Book[]>([]);
  const [missing, setMissing] = useState(false);
  const [id, setId] = useState("");
  const { card, spend } = useCard();
  const [notice, setNotice] = useState<{ text: string; error?: boolean } | null>(null);

  useEffect(() => {
    void params.then((value) => setId(value.id));
  }, [params]);

  useEffect(() => {
    if (!id) return;
    api<{ book?: Book }>(`/api/books/${id}`).then(async (result) => {
      if (!result.ok || !result.data.book) { setMissing(true); return; }
      setBook(result.data.book);
      const more = await api<{ books: Book[] }>(`/api/books?category=${encodeURIComponent(result.data.book.category)}&limit=5`);
      if (more.ok) setRelated(more.data.books.filter((item) => item.id !== result.data.book?.id).slice(0, 4));
    });
  }, [id]);

  async function download() {
    if (!book) return;
    setNotice(null);
    const result = await api<{ url?: string; error?: string; remaining?: number }>("/api/download", { method: "POST", body: JSON.stringify({ bookId: book.id }) });
    if (!result.ok || !result.data.url) {
      if (result.status === 403) spend(0);
      setNotice({ text: result.data.error || "The download could not start.", error: true });
      return;
    }
    spend(result.data.remaining);
    setNotice({ text: result.data.remaining == null ? "Your file is ready. The link lasts 60 seconds." : `Your file is ready. ${result.data.remaining} downloads left.` });
    window.location.href = result.data.url;
  }

  if (missing) return <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6 sm:py-16"><p>That book is not in the catalog.</p><Link href="/" className="underline">Browse books</Link></div>;
  if (!book) return <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6 sm:py-16 text-muted">Loading…</div>;

  return (
    <article className="mx-auto grid max-w-5xl gap-6 px-4 py-6 sm:px-6 sm:py-10 md:grid-cols-[240px_1fr] md:gap-10">
      <img src={`https://www.gutenberg.org/cache/epub/${book.gutenbergId}/pg${book.gutenbergId}.cover.medium.jpg`} alt="" className="mx-auto w-full max-w-[200px] rounded-lg border border-line bg-card object-cover md:mx-0 md:max-w-none" decoding="async" onError={(event) => { event.currentTarget.style.display = "none"; }} />
      <div>
        <p className="font-mono text-xs tracking-wide text-muted">{book.category}{book.year != null ? ` · ${book.year < 0 ? `${-book.year} BC` : book.year}` : ""}</p>
        <h1 className="mt-2 text-3xl font-medium tracking-tight sm:text-4xl">{book.title}</h1>
        <p className="mt-2 text-lg text-muted">{book.author}</p>
        <p className="mt-6 max-w-xl leading-7">{book.description || "Public domain. The file comes from Project Gutenberg."}</p>
        <p className="mt-4 text-sm"><a className="underline" href={book.source}>View the Gutenberg record</a></p>
        <div className="mt-6 flex flex-col gap-3">
          {card ? <CardMeter card={card} /> : null}
          <Button className="w-full sm:w-auto sm:self-start" disabled={card?.remaining === 0} onClick={() => void download()}><Download size={16} aria-hidden />Download</Button>
          <p role="status" className={`min-h-5 text-sm ${notice?.error ? "text-danger" : "text-muted"}`}>{notice?.text ?? (card?.remaining === 0 ? "No downloads left on this card." : "")}</p>
        </div>
        {related.length ? (
          <div className="mt-10">
            <h2 className="text-sm font-medium">More in {book.category}</h2>
            <ul className="mt-2 divide-y divide-line text-sm">
              {related.map((item) => <li key={item.id}><Link className="block py-3 no-underline" href={`/book/${item.id}`}>{item.title} <span className="text-muted">· {item.author}</span></Link></li>)}
            </ul>
          </div>
        ) : null}
      </div>
    </article>
  );
}

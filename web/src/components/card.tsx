"use client";

import { Download } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useSyncExternalStore } from "react";
import { api } from "@/lib/client";

export type Card = { name: string; limit: number; used: number; remaining: number; isGuest: boolean };

/** One card for the whole page: the header, the catalog, the book page and the chat all read and update the same numbers. */
let shared: Card | null = null;
let loading = false;
const listeners = new Set<() => void>();
const publish = (next: Card | null) => { shared = next; listeners.forEach((listener) => listener()); };

/** Fetch the card again, e.g. after signing in or out. */
export function refreshCard() {
  api<Card | null>("/api/me/card").then((result) => {
    publish(result.ok && result.data && typeof result.data.limit === "number" ? result.data : null);
  }).catch(() => undefined);
}

/** The reader's download card. Null while loading, and for administrators, who have none. */
export function useCard() {
  const card = useSyncExternalStore((listener) => { listeners.add(listener); return () => { listeners.delete(listener); }; }, () => shared, () => null);
  useEffect(() => {
    if (!shared && !loading) { loading = true; refreshCard(); }
  }, []);
  const spend = useCallback((remaining?: number) => {
    if (!shared) return;
    const left = remaining ?? Math.max(0, shared.remaining - 1);
    publish({ ...shared, remaining: left, used: shared.limit - left });
  }, []);
  return { card, spend };
}

/** How the card is running: plenty, getting low, or spent. Words and a tone, never color alone. */
export function cardTone(card: Card) {
  if (card.remaining === 0) return { tone: "out" as const, text: "No downloads left" };
  if (card.remaining <= 2) return { tone: "low" as const, text: `${card.remaining} download${card.remaining === 1 ? "" : "s"} left` };
  return { tone: "ok" as const, text: `${card.remaining} of ${card.limit} left` };
}

const toneClass = { ok: "text-ink", low: "text-warn", out: "text-danger" } as const;
const barClass = { ok: "bg-accent", low: "bg-warn", out: "bg-danger" } as const;

/** Small, always visible: a bar that drains as stamps are spent, with the count written beside it. */
export function CardPill({ card, className = "" }: { card: Card; className?: string }) {
  const { tone, text } = cardTone(card);
  const share = card.limit ? card.remaining / card.limit : 0;
  return (
    <span className={`inline-flex items-center gap-2 text-sm tabular-nums ${toneClass[tone]} ${className}`} role="status" aria-label={`Download card: ${text}`} title={card.isGuest ? `Guests get ${card.limit} downloads. An account gets more.` : "Downloads left on your card"}>
      <Download size={16} aria-hidden />
      <span className="h-1.5 w-10 overflow-hidden rounded-full bg-line" aria-hidden>
        <span className={`block h-full origin-left rounded-full transition-transform duration-300 ease-out motion-reduce:transition-none ${barClass[tone]}`} style={{ transform: `scaleX(${share})` }} />
      </span>
      <span className="font-medium">{tone === "ok" ? `${card.remaining}/${card.limit}` : card.remaining}</span>
      <span className="sr-only">{text}</span>
    </span>
  );
}

/** One row of stamps, one per download allowed: a spent stamp is filled. The count is also written in words. */
export function CardMeter({ card }: { card: Card }) {
  const left = card.remaining;
  return (
    <div className="flex flex-col gap-2" role="group" aria-label="Your download card">
      <p className="text-sm">
        <span className={`font-medium tabular-nums ${toneClass[cardTone(card).tone]}`}>{left} of {card.limit}</span> downloads left{left === 0 ? ". Ask an administrator to reset your card." : ""}
        {card.isGuest ? <span className="text-muted"> · <Link href="/register" className="underline">Make an account for 10</Link></span> : null}
      </p>
      <ol className="flex flex-wrap gap-1.5" aria-hidden="true">
        {Array.from({ length: card.limit }, (_, index) => (
          <li key={index} className={`h-2.5 w-2.5 rounded-full border border-accent transition-colors duration-150 ${index < card.used ? "bg-accent" : "bg-transparent"}`} />
        ))}
      </ol>
    </div>
  );
}

"use client";

import * as Dialog from "@radix-ui/react-dialog";
import { BookOpen, Check, Gauge, Heart, MessageCircle, RotateCcw, SendHorizontal, Sparkles, Trash2, X } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { CardPill, useCard } from "@/components/card";
import { api } from "@/lib/client";
import type { Book } from "@/lib/types";
import { Button, Field } from "@/components/ui";

type Turn = { role: "user" | "assistant"; text: string; books?: Book[]; failed?: string; pending?: string; steps?: string[] };

type Usage = { smart: boolean; reason?: "off" | "limit" | "busy"; resetsAt?: string };

/** "about 5 h", "about 12 min": the reset time in words, rounded so it never claims more precision than it has. */
function inWords(iso?: string) {
  if (!iso) return "";
  const minutes = Math.max(1, Math.round((new Date(iso).getTime() - Date.now()) / 60000));
  return minutes >= 90 ? `about ${Math.round(minutes / 60)} h` : `about ${minutes} min`;
}

/** Says which mode the librarian is in, and why. Smart answers come from the model; basic ones from a catalog search. */
function UsageChip({ usage, wait }: { usage: Usage | null; wait: number }) {
  if (!usage && !wait) return null;
  const base = "inline-flex min-h-7 items-center gap-1.5 rounded-full px-3 text-xs leading-[1.4]";
  if (wait) return <span className={`${base} bg-warn/15 text-warn`} role="status"><Gauge size={14} aria-hidden />Too many messages. Try again in <span className="tabular-nums">{wait}s</span></span>;
  if (usage?.smart) return <span className={`${base} bg-accent/10 text-accent`} role="status"><Sparkles size={14} aria-hidden />Smart mode</span>;
  const why = usage?.reason === "limit" ? `usage limit reached${usage.resetsAt ? `, resets in ${inWords(usage.resetsAt)}` : ""}` : usage?.reason === "busy" ? "assistant busy" : "smart mode is off";
  return <span className={`${base} bg-warn/15 text-warn`} role="status" title="Answers come from a plain catalog search until smart mode is back."><Gauge size={14} aria-hidden />Basic mode · {why}</span>;
}

const greeting: Turn = { role: "assistant", text: "Hi, I'm the librarian. I can find books, recommend one, save favorites, and tell you how many downloads you have left." };
const suggestions = [
  { icon: Sparkles, text: "Recommend something to read" },
  { icon: BookOpen, text: "What categories do you have?" },
  { icon: Heart, text: "Show my favorites" },
  { icon: RotateCcw, text: "How many downloads do I have left?" },
];

export function Assistant() {
  const [open, setOpen] = useState(false);
  const [prompt, setPrompt] = useState("");
  const [turns, setTurns] = useState<Turn[]>([greeting]);
  const [busy, setBusy] = useState(false);
  const [usage, setUsage] = useState<Usage | null>(null);
  const [wait, setWait] = useState(0);
  const { card } = useCard();
  const end = useRef<HTMLDivElement>(null);

  useEffect(() => { end.current?.scrollIntoView({ behavior: "smooth", block: "end" }); }, [turns, busy, open]);

  useEffect(() => {
    if (!open) return;
    api<{ usage?: Usage }>("/api/assistant").then((result) => { if (result.ok && result.data.usage) setUsage(result.data.usage); }).catch(() => undefined);
  }, [open]);

  useEffect(() => {
    if (!wait) return;
    const timer = setTimeout(() => setWait((current) => Math.max(0, current - 1)), 1000);
    return () => clearTimeout(timer);
  }, [wait]);

  async function ask(text: string, base: Turn[] = turns) {
    const trimmed = text.trim();
    if (trimmed.length < 2 || busy || wait) return;
    const history = base.slice(-8).filter((turn) => !turn.failed).map((turn) => ({ role: turn.role, text: turn.text, pending: turn.pending, books: turn.books?.slice(0, 5).map((book) => ({ id: book.id, title: book.title })) }));
    setTurns([...base, { role: "user", text: trimmed }]);
    setPrompt("");
    setBusy(true);
    const result = await api<{ response?: string; books?: Book[]; pending?: string; steps?: string[]; usage?: Usage; error?: string; rateLimited?: boolean }>("/api/assistant", {
      method: "POST",
      body: JSON.stringify({ prompt: trimmed, history }),
    }).catch(() => null);
    if (result?.data.usage) setUsage(result.data.usage);
    if (result?.status === 429) setWait(60);
    const reply: Turn = result?.ok
      ? { role: "assistant", text: result.data.response || "I could not find an answer in the catalog.", books: result.data.books, pending: result.data.pending, steps: result.data.steps }
      : { role: "assistant", text: result?.data.error || "I could not reach the library. Check your connection and try again.", failed: trimmed };
    setTurns((current) => [...current, reply]);
    setBusy(false);
  }

  function retry(index: number) {
    const turn = turns[index];
    if (!turn.failed) return;
    void ask(turn.failed, turns.slice(0, index - 1));
  }

  const fresh = turns.length === 1;

  return (
    <Dialog.Root open={open} onOpenChange={setOpen}>
      <Dialog.Trigger className="fixed right-4 bottom-[max(1rem,env(safe-area-inset-bottom))] z-40 flex h-12 min-w-12 touch-manipulation items-center justify-center gap-2 rounded-full bg-accent px-3.5 sm:px-5 text-sm font-medium text-accent-ink shadow-lg transition-[transform,background-color] duration-150 hover:bg-accent/90 active:scale-[0.97] motion-reduce:transition-none sm:right-5 sm:bottom-5">
        <MessageCircle size={18} aria-hidden /> <span className="sr-only sm:not-sr-only">Ask the librarian</span>
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-ink/40" />
        <Dialog.Content aria-describedby={undefined} className="fixed inset-x-2 bottom-2 z-50 flex h-[min(680px,calc(100dvh-1rem))] flex-col overflow-hidden rounded-xl border border-line bg-card shadow-2xl sm:inset-x-auto sm:right-4 sm:bottom-4 sm:w-[420px]">
          <div className="flex items-center justify-between border-b border-line py-1 pr-2 pl-4">
            <Dialog.Title className="flex items-center gap-2 text-sm font-medium"><Sparkles size={16} className="text-accent" aria-hidden />Librarian</Dialog.Title>
            <div className="flex items-center gap-1">
              {card ? <CardPill card={card} className="mr-1" /> : null}
              {fresh ? null : <Button variant="ghost" size="icon" aria-label="Start a new chat" onClick={() => { setTurns([greeting]); setPrompt(""); }}><Trash2 size={16} /></Button>}
              <Dialog.Close aria-label="Close" className="grid h-11 w-11 touch-manipulation place-items-center rounded-md transition-colors duration-150 hover:bg-line/50"><X size={18} /></Dialog.Close>
            </div>
          </div>
          {usage || wait ? <div className="border-b border-line bg-paper/60 px-4 py-2"><UsageChip usage={usage} wait={wait} /></div> : null}
          <div className="flex flex-1 flex-col gap-3 overflow-y-auto p-4" role="log" aria-live="polite" aria-label="Conversation">
            {turns.map((turn, index) => (
              <div key={index} className={turn.role === "user" ? "max-w-[85%] self-end rounded-2xl rounded-br-md bg-accent px-4 py-2 text-sm leading-[1.5] text-accent-ink" : "max-w-[92%] self-start"}>
                {turn.role === "user" ? <p className="whitespace-pre-wrap">{turn.text}</p> : (
                  <div className="flex flex-col gap-2">
                    <p className={`w-fit rounded-2xl rounded-bl-md border px-4 py-2 text-sm leading-[1.5] whitespace-pre-wrap ${turn.failed ? "border-danger/40 bg-danger/10" : "border-line bg-paper"}`}>{turn.text}</p>
                    {turn.books?.length ? (
                      <ul className="flex flex-col gap-1.5">
                        {turn.books.slice(0, 5).map((book) => (
                          <li key={book.id}>
                            <Link href={`/book/${book.id}`} onClick={() => setOpen(false)} className="flex items-center gap-3 rounded-lg border border-line bg-card p-2 no-underline transition-colors duration-150 hover:border-muted/60">
                              <img src={`https://www.gutenberg.org/cache/epub/${book.gutenbergId}/pg${book.gutenbergId}.cover.small.jpg`} alt="" loading="lazy" className="h-14 w-10 shrink-0 rounded bg-paper object-cover" onError={(event) => { event.currentTarget.style.visibility = "hidden"; }} />
                              <span className="min-w-0"><span className="line-clamp-2 block text-sm font-medium leading-snug">{book.title}</span><span className="mt-0.5 line-clamp-1 block text-xs text-muted">{book.author}</span></span>
                            </Link>
                          </li>
                        ))}
                      </ul>
                    ) : null}
                    {turn.steps?.length ? <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted">{turn.steps.map((label, at) => <span key={label} className="inline-flex items-center gap-1">{at ? <span aria-hidden>→</span> : null}{label}</span>)}</p> : null}
                    {turn.pending && index === turns.length - 1 ? (
                      <div className="flex gap-2">
                        <Button size="sm" disabled={busy} onClick={() => void ask("Yes, save it")}><Check size={14} aria-hidden />Save to my library</Button>
                        <Button size="sm" variant="quiet" disabled={busy} onClick={() => void ask("No, do not save it")}>Not now</Button>
                      </div>
                    ) : null}
                    {turn.failed ? <Button variant="quiet" size="sm" className="self-start" onClick={() => retry(index)} disabled={busy}><RotateCcw size={14} aria-hidden />Try again</Button> : null}
                  </div>
                )}
              </div>
            ))}
            {busy ? (
              <div className="w-fit self-start rounded-2xl rounded-bl-md border border-line bg-paper px-4 py-3" role="status" aria-label="The librarian is typing">
                <span className="flex gap-1" aria-hidden>{[0, 1, 2].map((dot) => <span key={dot} className="h-1.5 w-1.5 animate-bounce rounded-full bg-muted motion-reduce:animate-none" style={{ animationDelay: `${dot * 120}ms` }} />)}</span>
              </div>
            ) : null}
            {fresh && !busy ? (
              <div className="mt-1 flex flex-wrap gap-2">
                {suggestions.map(({ icon: Icon, text }) => (
                  <button key={text} type="button" className="inline-flex min-h-9 touch-manipulation items-center gap-2 rounded-full border border-line bg-card px-4 text-sm transition-colors duration-150 hover:border-muted/60" onClick={() => void ask(text)}><Icon size={14} className="text-accent" aria-hidden />{text}</button>
                ))}
              </div>
            ) : null}
            <div ref={end} />
          </div>
          <form className="flex gap-2 border-t border-line p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]" onSubmit={(event) => { event.preventDefault(); void ask(prompt); }}>
            <Field value={prompt} onChange={(event) => setPrompt(event.target.value)} maxLength={1000} placeholder="Ask about a book" aria-label="Message the librarian" autoComplete="off" />
            <Button type="submit" disabled={busy || wait > 0 || prompt.trim().length < 2} aria-label="Send message"><SendHorizontal size={16} aria-hidden /><span className="hidden sm:inline">Send</span></Button>
          </form>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

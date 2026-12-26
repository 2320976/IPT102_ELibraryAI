import { bookById, categoryCounts, searchBooks } from "./books";
import { cardFor, libraryFor, setFavorite } from "./library";
import type { Book, Reader } from "./types";

type HistoryTurn = { role?: string; text?: string; books?: { id?: string; title?: string }[]; pending?: string };
type ToolResult = { payload: Record<string, unknown>; books?: Book[]; pending?: Book };
/** `confirmedId` is the book the reader just agreed to save: the last assistant turn asked about it and the new message says yes. */
type Context = { confirmedId: string | null };

const declarations = [
  { name: "search_books", description: "Search the public-domain catalog by title, author, or category.", parameters: { type: "OBJECT", properties: { query: { type: "STRING" }, author: { type: "STRING" }, category: { type: "STRING" } } } },
  { name: "recommend_books", description: "Suggest a few books, optionally in one category.", parameters: { type: "OBJECT", properties: { category: { type: "STRING" } } } },
  { name: "get_book", description: "Full details of one book (description, year, category) by id or title.", parameters: { type: "OBJECT", properties: { id: { type: "STRING" }, title: { type: "STRING" } } } },
  { name: "compare_books", description: "Details of two or more books side by side, by id or title, so they can be compared.", parameters: { type: "OBJECT", properties: { ids: { type: "ARRAY", items: { type: "STRING" } }, titles: { type: "ARRAY", items: { type: "STRING" } } } } },
  { name: "add_favorite", description: "Save a book to the reader's library. The reader is always asked to confirm first: if the result says confirmation is needed, ask them to confirm and do not say it is saved. Never call it twice for the same book in one answer.", parameters: { type: "OBJECT", properties: { bookId: { type: "STRING" } }, required: ["bookId"] } },
  { name: "remove_favorite", description: "Remove a saved book.", parameters: { type: "OBJECT", properties: { bookId: { type: "STRING" } }, required: ["bookId"] } },
  { name: "list_favorites", description: "List the signed-in reader's favorites.", parameters: { type: "OBJECT", properties: {} } },
  { name: "list_downloads", description: "List downloads on the current card.", parameters: { type: "OBJECT", properties: {} } },
  { name: "download_status", description: "How many downloads are left.", parameters: { type: "OBJECT", properties: {} } },
  { name: "catalog_overview", description: "Counts of books in each category.", parameters: { type: "OBJECT", properties: {} } },
];

/** What the reader sees under an answer: one line per tool the librarian actually used. */
const stepLabels: Record<string, string> = {
  search_books: "Searched the catalog",
  recommend_books: "Picked recommendations",
  get_book: "Looked up book details",
  compare_books: "Compared the books",
  catalog_overview: "Counted the categories",
  add_favorite: "Prepared to save a favorite",
  remove_favorite: "Removed a favorite",
  list_favorites: "Checked your favorites",
  list_downloads: "Checked your downloads",
  download_status: "Checked your download card",
};

/** Whether the smart (Gemini) mode is available right now, and when a spent quota comes back. */
export type Usage = { smart: boolean; reason?: "off" | "limit" | "busy"; resetsAt?: string };

let quotaUntil = 0;

/** Pulls "Please retry in 5h18m49.8s" out of a Gemini quota error. */
function retryMs(detail: string) {
  const match = detail.match(/retry in (?:(\d+)h)?(?:(\d+)m)?(?:([\d.]+)s)?/i);
  if (!match) return 60 * 60 * 1000;
  return (Number(match[1] ?? 0) * 3600 + Number(match[2] ?? 0) * 60 + Math.ceil(Number(match[3] ?? 0))) * 1000 || 60 * 60 * 1000;
}

export function assistantUsage(): Usage {
  if (!process.env.GEMINI_API_KEY) return { smart: false, reason: "off" };
  if (quotaUntil > Date.now()) return { smart: false, reason: "limit", resetsAt: new Date(quotaUntil).toISOString() };
  return { smart: true };
}

const affirmative = /^\s*(yes|yep|yeah|yup|sure|ok|okay|confirm|confirmed|please do|do it|go ahead|save it|save)\b/i;

/** Gives the model the books shown earlier, so "the second one" and "save that" mean something. */
function remembered(turn: HistoryTurn) {
  const shown = (turn.books ?? []).filter((book) => book.id && book.title).map((book) => `"${book.title}" (id ${book.id})`);
  return `${turn.text ?? ""}${shown.length ? `\n[Books shown with this message: ${shown.join("; ")}]` : ""}`;
}

function confirmedFrom(prompt: string, history: HistoryTurn[]) {
  const last = history[history.length - 1];
  return last?.role === "assistant" && last.pending && affirmative.test(prompt) ? last.pending : null;
}

async function runTool(name: string, args: Record<string, unknown>, reader: Reader | null, guestId: string | null, context: Context): Promise<ToolResult> {
  const text = (key: string) => (typeof args[key] === "string" ? args[key] : "");
  const list = (key: string) => (Array.isArray(args[key]) ? (args[key] as unknown[]).filter((item): item is string => typeof item === "string" && !!item) : []);
  if (name === "search_books") {
    const result = await searchBooks({ query: text("query"), author: text("author"), category: text("category"), limit: 8 });
    return { books: result.books, payload: { total: result.total, books: result.books.map(brief) } };
  }
  if (name === "recommend_books") {
    const result = await searchBooks({ category: text("category"), limit: 4 });
    return { books: result.books, payload: { books: result.books.map(brief) } };
  }
  if (name === "get_book") {
    const id = text("id");
    const book = id ? await bookById(id) : (await searchBooks({ query: text("title"), limit: 1 })).books[0] ?? null;
    return { books: book ? [book] : [], payload: { book: book ? detail(book) : null } };
  }
  if (name === "compare_books") {
    const found: Book[] = [];
    for (const id of list("ids").slice(0, 4)) {
      const book = await bookById(id);
      if (book) found.push(book);
    }
    for (const title of list("titles").slice(0, 4)) {
      const book = (await searchBooks({ query: title, limit: 1 })).books[0];
      if (book && !found.some((item) => item.id === book.id)) found.push(book);
    }
    return { books: found, payload: found.length < 2 ? { error: "Need at least two books from the catalog to compare." } : { books: found.map(detail) } };
  }
  if (name === "catalog_overview") {
    return { payload: { categories: await categoryCounts() } };
  }
  if (!reader || reader.role === "admin") {
    return { payload: { error: "Sign in as a reader to use this." } };
  }
  if (name === "add_favorite") {
    const book = await bookById(text("bookId"));
    if (!book) return { payload: { error: "Book not found." } };
    // Saving changes the reader's library, so it only happens after they said yes to this exact book.
    if (context.confirmedId !== book.id) {
      return { books: [book], pending: book, payload: { needsConfirmation: true, book: brief(book), note: "Ask the reader to confirm saving this book. It is not saved yet." } };
    }
    const saved = await setFavorite(reader, book.id, true);
    return { books: [book], payload: { ...saved.body, saved: true } };
  }
  if (name === "remove_favorite") {
    const saved = await setFavorite(reader, text("bookId"), false);
    const book = "book" in saved.body ? saved.body.book : undefined;
    return { books: book ? [book] : [], payload: saved.body };
  }
  if (name === "list_favorites" || name === "list_downloads") {
    const library = await libraryFor(reader);
    const books = name === "list_favorites" ? library.favorites : [];
    return { books, payload: name === "list_favorites" ? { favorites: library.favorites.map(brief) } : { downloads: library.downloads } };
  }
  if (name === "download_status") {
    const card = await cardFor(reader, guestId);
    return { payload: card ?? { error: "No card." } };
  }
  return { payload: { error: "Unknown tool." } };
}

function brief(book: Book) {
  return { id: book.id, title: book.title, author: book.author, category: book.category, year: book.year };
}

function detail(book: Book) {
  return { ...brief(book), description: (book.description ?? "").slice(0, 400) || "No description." };
}

async function localReply(prompt: string, history: HistoryTurn[], reader: Reader | null, guestId: string | null) {
  const context: Context = { confirmedId: confirmedFrom(prompt, history) };
  const lower = prompt.toLowerCase();
  const done = (response: string, books: Book[] = [], extra: { pending?: Book; steps?: string[] } = {}) => ({
    response, books, mode: "catalog", pending: extra.pending?.id, steps: extra.steps ?? [], usage: assistantUsage(),
  });
  if (context.confirmedId) {
    const result = await runTool("add_favorite", { bookId: context.confirmedId }, reader, guestId, context);
    const book = result.books?.[0];
    return done(result.payload.saved ? `Saved “${book?.title}” to your library.` : "I could not save that book.", result.books ?? [], { steps: [stepLabels.add_favorite] });
  }
  if (lower.includes("left") || lower.includes("limit") || lower.includes("download")) {
    const card = await cardFor(reader, guestId);
    return done(card ? `${card.remaining} of ${card.limit} downloads left.` : "Administrators do not have a download card.", [], { steps: [stepLabels.download_status] });
  }
  if (lower.includes("favorite")) {
    if (!reader || reader.role === "admin") return done("Sign in to a reader account to see your favorites.");
    const result = await runTool("list_favorites", {}, reader, guestId, context);
    const titles = (result.books ?? []).map((book) => book.title);
    return done(titles.length ? `Saved: ${titles.join(", ")}.` : "You have no favorites yet. Ask me to recommend a book and I can save one for you.", result.books ?? [], { steps: [stepLabels.list_favorites] });
  }
  const save = lower.match(/^\s*(?:save|add)\s+(?:the book\s+)?(.+?)(?:\s+to (?:my )?(?:library|favorites))?[.!?]*\s*$/);
  if (save) {
    if (!reader || reader.role === "admin") return done("Sign in to a reader account to save books.");
    const found = (await searchBooks({ query: save[1].replace(/^["“]|["”]$/g, ""), limit: 1 })).books[0];
    if (!found) return done("I could not find that book in the catalog.");
    return done(`Save “${found.title}” by ${found.author} to your library?`, [found], { pending: found, steps: [stepLabels.search_books, stepLabels.add_favorite] });
  }
  const category = ["technology", "science", "business", "literature"].find((name) => lower.includes(name));
  const result = await runTool(lower.includes("recommend") ? "recommend_books" : "search_books", { query: prompt, category }, reader, guestId, context);
  const titles = (result.books ?? []).slice(0, 4).map((book) => book.title);
  return done(titles.length ? `I found ${titles.join(", ")}.` : "Nothing in the catalog matched that.", result.books ?? [], { steps: [stepLabels[lower.includes("recommend") ? "recommend_books" : "search_books"]] });
}

export async function assist(prompt: string, history: HistoryTurn[], reader: Reader | null, guestId: string | null) {
  const key = process.env.GEMINI_API_KEY;
  if (!key || quotaUntil > Date.now()) return localReply(prompt, history, reader, guestId);
  try {
    return await askGemini(key, prompt, history, reader, guestId);
  } catch (error) {
    // The model is down, rate limited, or rejected a turn. The catalog still works, so answer from it instead of showing a raw error.
    console.error("assistant: model call failed", error instanceof Error ? error.message : error);
    const fallback = await localReply(prompt, history, reader, guestId);
    const detail = error instanceof Error ? error.message : String(error);
    const spent = /RESOURCE_EXHAUSTED|"code": ?429/.test(detail);
    if (spent) quotaUntil = Date.now() + retryMs(detail);
    const why = spent ? "The smart assistant has reached its usage limit for now" : "The smart assistant is busy";
    return { ...fallback, usage: spent ? assistantUsage() : { smart: false, reason: "busy" } as Usage, ...(process.env.NODE_ENV !== "production" ? { debug: detail.slice(0, 400) } : {}), response: `${fallback.response}\n\n${why}, so this answer came from a plain catalog search.` };
  }
}

async function askGemini(key: string, prompt: string, history: HistoryTurn[], reader: Reader | null, guestId: string | null) {
  const model = process.env.GEMINI_MODEL || "gemini-2.5-flash";
  const recent = history.slice(-8);
  const context: Context = { confirmedId: confirmedFrom(prompt, recent) };
  const contents: { role: string; parts: Record<string, unknown>[] }[] = [
    ...recent.filter((turn) => turn.text).map((turn) => ({
      role: turn.role === "assistant" ? "model" : "user",
      parts: [{ text: remembered(turn) }],
    })),
    { role: "user", parts: [{ text: prompt }] },
  ];
  // Gemini wants the conversation to open with the reader, and the greeting is the assistant's.
  while (contents.length > 1 && contents[0].role === "model") contents.shift();
  const system = [
    "You are the QuadraLib librarian for a public-domain library. Only help with the catalog, recommendations, favorites, and downloads. For anything else, say briefly that you only help with the library and offer something you can do.",
    "Use tools for every catalog, favorite, or download question, and never invent a title, an id or a number. Combine tools when it helps: search, then look up details, then compare.",
    "Keep answers to a few short sentences in plain text, with no markdown and never an internal id. When you recommend, find or compare books, name them and say in a few words why they fit.",
    "Follow-ups like \"the second one\", \"that book\" or \"save it\" refer to the books listed in the notes marked [Books shown with this message]. Use those ids.",
    "Saving a favorite always needs the reader's confirmation. Call add_favorite for the book, then ask \"Save <title> to your library?\" and wait. Only the reader's next message of yes saves it.",
    reader ? `The reader is signed in as ${reader.name}.` : "The reader is a guest: favorites need an account, but downloads work. If a tool says to sign in, say so kindly and offer to keep searching.",
  ].join(" ");
  let books: Book[] = [];
  let pending: Book | undefined;
  const steps: string[] = [];
  for (let step = 0; step < 5; step += 1) {
    const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(key)}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ systemInstruction: { parts: [{ text: system }] }, contents, tools: [{ functionDeclarations: declarations }] }),
    });
    if (!response.ok) throw new Error(await response.text());
    const data = await response.json() as { candidates?: { content?: { parts?: { text?: string; functionCall?: { name: string; id?: string; args?: Record<string, unknown> } }[] } }[] };
    const parts = data.candidates?.[0]?.content?.parts ?? [];
    const calls = parts.flatMap((part) => (part.functionCall ? [part.functionCall] : []));
    const text = parts.map((part) => part.text).filter(Boolean).join("\n");
    const answer = { books, pending: pending?.id, steps, mode: "gemini", usage: { smart: true } as Usage };
    if (!calls.length) return { response: text || "I could not find an answer in the catalog.", ...answer };
    const toolParts = [];
    for (const call of calls) {
      const result = await runTool(call.name, call.args ?? {}, reader, guestId, context);
      if (result.books?.length) books = result.books;
      if (result.pending) pending = result.pending;
      const label = stepLabels[call.name];
      if (label && !steps.includes(label)) steps.push(label);
      toolParts.push({ functionResponse: { name: call.name, ...(call.id ? { id: call.id } : {}), response: result.payload } });
    }
    // Send the model's own parts back untouched. They carry the thoughtSignature that Gemini requires on every function call.
    contents.push({ role: "model", parts });
    contents.push({ role: "user", parts: toolParts });
  }
  return { response: "I looked through the catalog several times. Try a shorter question.", books, pending: pending?.id, steps, mode: "gemini", usage: { smart: true } as Usage };
}

import JSZip from "jszip";
import { isHtmlEntry, sanitizeHtml } from "./epub-sanitizer";
import { createAdmin } from "./supabase/admin";
import type { Book } from "./types";

const SIGNED_SECONDS = 60;

function sources(gutenbergId: number) {
  return [
    `https://www.gutenberg.org/cache/epub/${gutenbergId}/pg${gutenbergId}.epub`,
    `https://gutenberg.pglaf.org/cache/epub/${gutenbergId}/pg${gutenbergId}.epub`,
  ];
}

async function fetchEpub(book: Book) {
  for (const url of sources(book.gutenbergId)) {
    try {
      const response = await fetch(url, { signal: AbortSignal.timeout(15000) });
      if (!response.ok) continue;
      const type = response.headers.get("content-type") ?? "";
      if (type.includes("text/html")) continue;
      return Buffer.from(await response.arrayBuffer());
    } catch {
      /* Try the next mirror. */
    }
  }
  throw new Error("No EPUB source answered.");
}

async function sanitizeEpub(raw: Buffer) {
  const zip = await JSZip.loadAsync(raw);
  const writes: Promise<void>[] = [];
  zip.forEach((path, entry) => {
    if (entry.dir || !isHtmlEntry(path)) return;
    writes.push(entry.async("string").then((html) => {
      zip.file(path, sanitizeHtml(html));
    }));
  });
  await Promise.all(writes);
  return Buffer.from(await zip.generateAsync({ type: "nodebuffer", compression: "DEFLATE" }));
}

export async function signedEpub(book: Book) {
  const admin = createAdmin();
  const path = `${book.id}.epub`;
  const existing = await admin.storage.from("books").createSignedUrl(path, SIGNED_SECONDS);
  if (!existing.error && existing.data?.signedUrl) {
    const head = await fetch(existing.data.signedUrl, { method: "HEAD" }).catch(() => null);
    if (head?.ok) return { url: existing.data.signedUrl, expiresIn: SIGNED_SECONDS };
  }
  const clean = await sanitizeEpub(await fetchEpub(book));
  const uploaded = await admin.storage.from("books").upload(path, clean, {
    contentType: "application/epub+zip",
    upsert: true,
  });
  if (uploaded.error) throw uploaded.error;
  const signed = await admin.storage.from("books").createSignedUrl(path, SIGNED_SECONDS);
  if (signed.error || !signed.data?.signedUrl) throw signed.error ?? new Error("Could not sign the download.");
  return { url: signed.data.signedUrl, expiresIn: SIGNED_SECONDS };
}

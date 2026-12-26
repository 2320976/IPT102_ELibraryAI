import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { Download, Heart } from "lucide-react-native";
import { Image, Linking, StyleSheet, View } from "react-native";
import { useStyles, type Theme } from "@/lib/theme";
import { Button, DownloadMeter, Link, Screen, Text } from "@/lib/ui";
import { api, type Book } from "@/lib/api";
import { saveEpub } from "@/lib/download";
import { askForAccount } from "@/lib/locked";
import { supabase } from "@/lib/supabase";

type Card = { remaining: number; limit: number };

export default function BookScreen() {
  const styles = useStyles(makeStyles);
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const [guest, setGuest] = useState(false);
  const [book, setBook] = useState<Book | null>(null);
  const [saved, setSaved] = useState(false);
  const [card, setCard] = useState<Card | null>(null);
  const [message, setMessage] = useState("");

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setGuest(!data.session));
  }, []);

  useEffect(() => {
    if (!id) return;
    api<{ book: Book }>(`/api/books/${id}`).then((result) => setBook(result.book)).catch((reason: Error) => setMessage(reason.message));
    api<{ favorites?: Book[] }>("/api/favorites").then((result) => setSaved(!!result.favorites?.some((item) => item.id === id))).catch(() => setSaved(false));
    api<Card>("/api/me/card").then(setCard).catch(() => setCard(null));
  }, [id]);

  async function download() {
    if (!book) return;
    try {
      const result = await api<{ url: string; remaining?: number }>("/api/download", { method: "POST", body: JSON.stringify({ bookId: book.id }) });
      if (result.remaining != null) setCard((current) => current ? { ...current, remaining: result.remaining ?? current.remaining } : current);
      setMessage(result.remaining == null ? "The file is ready for 60 seconds." : `${result.remaining} downloads left. The file is ready for 60 seconds.`);
      await saveEpub(result.url, book.id);
    } catch (reason) {
      setMessage(reason instanceof Error ? reason.message : "The download could not start.");
    }
  }

  async function favorite() {
    if (!book) return;
    if (guest) { askForAccount(router, "Favorites are for members", "Create a free account to save books to your library and see them in the app and on the website."); return; }
    try {
      await api(saved ? `/api/favorites/${book.id}` : "/api/favorites", { method: saved ? "DELETE" : "POST", body: saved ? undefined : JSON.stringify({ bookId: book.id }) });
      setSaved((current) => !current);
      setMessage(saved ? "Removed from your library." : "Saved to your library.");
    } catch (reason) {
      setMessage(reason instanceof Error ? reason.message : "Sign in to save a book.");
    }
  }

  if (!book) return <Screen><Text>{message || "Loading…"}</Text></Screen>;
  return (
    <Screen>
      <View style={styles.head}>
        <Image source={{ uri: `https://www.gutenberg.org/cache/epub/${book.gutenbergId}/pg${book.gutenbergId}.cover.medium.jpg` }} style={styles.cover} resizeMode="cover" accessibilityIgnoresInvertColors />
        <View style={styles.headCopy}>
          <Text style={styles.title}>{book.title}</Text>
          <Text style={styles.muted}>{book.author}</Text>
          {card ? <DownloadMeter remaining={card.remaining} limit={card.limit} /> : null}
        </View>
      </View>
      <Text style={styles.body}>{book.description || "Public domain. The file comes from Project Gutenberg."}</Text>
      <Link href={book.source as never} onPress={(event) => { event.preventDefault(); void Linking.openURL(book.source); }}>View the Gutenberg record</Link>
      <Button icon={Download} disabled={card?.remaining === 0} onPress={() => void download()}>{card?.remaining === 0 ? "Limit reached" : "Download"}</Button>
      <Button variant="quiet" icon={Heart} onPress={() => void favorite()}>{saved ? "Remove favorite" : "Save favorite"}</Button>
      {message ? <Text style={styles.muted} accessibilityLiveRegion="polite">{message}</Text> : null}
    </Screen>
  );
}

const makeStyles = (t: Theme) => StyleSheet.create({
  head: { flexDirection: "row", gap: 16, alignItems: "flex-start" },
  headCopy: { flex: 1, gap: 6 },
  cover: { width: 112, height: 168, borderRadius: 8, backgroundColor: t.card, borderWidth: 1, borderColor: t.line },
  title: { fontSize: 24, lineHeight: 30, fontWeight: "600", color: t.ink },
  muted: { color: t.muted },
  body: { fontSize: 16, lineHeight: 24, color: t.ink },
});

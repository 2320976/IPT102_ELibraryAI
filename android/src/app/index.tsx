import { useRouter, type Href } from "expo-router";
import { useEffect, useState } from "react";
import { ChevronLeft, ChevronRight, Download, FilterX, Heart, LibraryBig, LogIn, Lock, MessageCircle, Search, UserRound, type LucideIcon } from "lucide-react-native";
import { FlatList, Image, Pressable, StyleSheet, useWindowDimensions, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useStyles, useTheme, type Theme } from "@/lib/theme";
import { Button, Chips, DownloadMeter, Empty, Field, Text } from "@/lib/ui";
import { api, type Book } from "@/lib/api";
import { askForAccount } from "@/lib/locked";
import { saveEpub } from "@/lib/download";
import { supabase } from "@/lib/supabase";

const PAGE_SIZE = 12;
const categories = ["", "Technology", "Science", "Business", "Literature"];

type Card = { name: string; limit: number; remaining: number; isGuest: boolean };

export default function CatalogScreen() {
  const styles = useStyles(makeStyles);
  const t = useTheme();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  // One column on a phone, two on a tablet or in landscape
  const columns = width >= 720 ? 2 : 1;
  const [books, setBooks] = useState<Book[]>([]);
  const [total, setTotal] = useState(0);
  const [authors, setAuthors] = useState<string[]>([]);
  const [favorites, setFavorites] = useState<string[]>([]);
  const [card, setCard] = useState<Card | null>(null);
  const [email, setEmail] = useState<string | null>(null);
  // Nothing shows as locked until we know the session, so a signed-in reader never sees a flash of lock icons.
  const [sessionKnown, setSessionKnown] = useState(false);
  const [query, setQuery] = useState("");
  const [author, setAuthor] = useState("");
  const [category, setCategory] = useState("");
  const [page, setPage] = useState(0);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => { setEmail(data.session?.user.email ?? null); setSessionKnown(true); });
    const { data } = supabase.auth.onAuthStateChange((_event, session) => setEmail(session?.user.email ?? null));
    api<{ authors: string[] }>("/api/authors").then((result) => setAuthors(result.authors)).catch(() => undefined);
    return () => data.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    const handle = setTimeout(() => {
      const params = new URLSearchParams({ limit: String(PAGE_SIZE), offset: String(page * PAGE_SIZE) });
      if (query.trim()) params.set("query", query.trim());
      if (author) params.set("author", author);
      if (category) params.set("category", category);
      api<{ books: Book[]; total: number }>(`/api/books?${params}`).then((result) => {
        setBooks(result.books);
        setTotal(result.total);
        setError("");
      }).catch((reason: Error) => setError(reason.message));
    }, 250);
    return () => clearTimeout(handle);
  }, [query, author, category, page]);

  useEffect(() => {
    let ignore = false;
    api<Card>("/api/me/card").then((result) => { if (!ignore) setCard(result); }).catch(() => { if (!ignore) setCard(null); });
    const saved = email ? api<{ favorites: Book[] }>("/api/favorites") : Promise.resolve({ favorites: [] as Book[] });
    saved.then((result) => { if (!ignore) setFavorites(result.favorites.map((book) => book.id)); }).catch(() => { if (!ignore) setFavorites([]); });
    return () => { ignore = true; };
  }, [email, notice]);

  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  async function download(book: Book) {
    try {
      const result = await api<{ url: string; remaining?: number }>("/api/download", { method: "POST", body: JSON.stringify({ bookId: book.id }) });
      setNotice(result.remaining == null ? "The file is ready for 60 seconds." : `${result.remaining} downloads left. The file is ready for 60 seconds.`);
      await saveEpub(result.url, book.id);
    } catch (reason) {
      setNotice(reason instanceof Error ? reason.message : "The download could not start.");
    }
  }

  const guest = sessionKnown && !email;

  async function favorite(book: Book) {
    if (guest) { askForAccount(router, "Favorites are for members", "Create a free account to save books to your library and see them in the app and on the website."); return; }
    const saved = favorites.includes(book.id);
    try {
      await api(saved ? `/api/favorites/${book.id}` : "/api/favorites", { method: saved ? "DELETE" : "POST", body: saved ? undefined : JSON.stringify({ bookId: book.id }) });
      setFavorites((current) => saved ? current.filter((id) => id !== book.id) : [...current, book.id]);
    } catch (reason) {
      setNotice(reason instanceof Error ? reason.message : "Sign in to save a book.");
    }
  }

  const header = (
    <View style={styles.header}>
      <Text style={styles.title}>Borrow from {total || 203} books</Text>
      {card ? <DownloadMeter remaining={card.remaining} limit={card.limit} isGuest={card.isGuest} /> : null}
      <Field label="Search" value={query} onChangeText={(value) => { setQuery(value); setPage(0); }} placeholder="Title or author" returnKeyType="search" clearButtonMode="while-editing" />
      <Field label="Author" value={author} onChangeText={(value) => { setAuthor(value); setPage(0); }} placeholder={authors.length ? `Type a name, from ${authors.length} authors` : "Type a name"} />
      <Chips label="Category" value={category} onChange={(next) => { setCategory(next); setPage(0); }} options={categories.map((name) => ({ value: name, label: name || "All" }))} />
      {error ? <Text style={styles.error} accessibilityLiveRegion="polite">{error}</Text> : null}
      {notice ? <Text style={styles.muted} accessibilityLiveRegion="polite">{notice}</Text> : null}
    </View>
  );

  const nav: { label: string; href: Href; icon: LucideIcon; locked?: boolean }[] = [
    { label: "Library", href: "/library", icon: LibraryBig, locked: guest },
    { label: "Assistant", href: "/assistant", icon: MessageCircle },
    email ? { label: "Account", href: "/account", icon: UserRound } : { label: "Sign in", href: "/login", icon: LogIn },
  ];

  return (
    <View style={styles.page}>
      <FlatList
        key={columns}
        numColumns={columns}
        data={books}
        keyExtractor={(book) => book.id}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        contentContainerStyle={styles.list}
        columnWrapperStyle={columns > 1 ? styles.columns : undefined}
        ListHeaderComponent={header}
        ListEmptyComponent={error ? undefined : (
          <Empty icon={Search} title={query.trim() ? `No books match “${query.trim()}”` : "No books match these filters"} text="Try a shorter title, another author, or a different category.">
            <Button variant="quiet" icon={FilterX} onPress={() => { setQuery(""); setAuthor(""); setCategory(""); setPage(0); }}>Clear filters</Button>
          </Empty>
        )}
        renderItem={({ item }) => (
          <View style={[styles.card, columns > 1 && styles.cardWide]}>
            <Pressable style={styles.bookRow} accessibilityRole="link" accessibilityLabel={`${item.title}, ${item.author}`} onPress={() => router.push(`/book/${item.id}`)}>
              <Image source={{ uri: `https://www.gutenberg.org/cache/epub/${item.gutenbergId}/pg${item.gutenbergId}.cover.medium.jpg` }} style={styles.cover} resizeMode="cover" accessibilityIgnoresInvertColors />
              <View style={styles.bookCopy}>
                <Text style={styles.book} numberOfLines={3}>{item.title}</Text>
                <Text style={styles.muted} numberOfLines={1}>{item.author}</Text>
              </View>
            </Pressable>
            <View style={styles.actions}>
              <Button variant="tonal" icon={Download} disabled={card?.remaining === 0} style={styles.action} onPress={() => void download(item)}>{card?.remaining === 0 ? "Limit reached" : "Download"}</Button>
              <Button variant="quiet" icon={Heart} style={styles.action} onPress={() => void favorite(item)}>{favorites.includes(item.id) ? "Saved" : "Save"}</Button>
            </View>
          </View>
        )}
        ListFooterComponent={pages > 1 ? (
          <View style={styles.pager}>
            <Button variant="quiet" icon={ChevronLeft} disabled={page === 0} onPress={() => setPage(page - 1)}>Previous</Button>
            <Text style={styles.muted}>Page {page + 1} of {pages}</Text>
            <Button variant="quiet" icon={ChevronRight} disabled={page >= pages - 1} onPress={() => setPage(page + 1)}>Next</Button>
          </View>
        ) : undefined}
      />
      <View style={[styles.nav, { paddingBottom: insets.bottom }]}>
        {nav.map((item) => (
          <Pressable key={item.label} accessibilityRole="link" accessibilityLabel={item.locked ? `${item.label}, members only` : item.label} style={({ pressed }) => [styles.navItem, pressed && styles.navPressed]} onPress={() => router.push(item.href)}>
            <View>
              <item.icon size={20} color={t.accent} />
              {item.locked ? <View style={styles.lock}><Lock size={8} color={t.accentInk} /></View> : null}
            </View>
            <Text style={styles.navText}>{item.label}</Text>
          </Pressable>
        ))}
      </View>
    </View>
  );
}

const makeStyles = (t: Theme) => StyleSheet.create({
  page: { flex: 1 },
  list: { padding: 16, gap: 12, width: "100%", maxWidth: 1100, alignSelf: "center" },
  columns: { gap: 12 },
  header: { gap: 12, paddingBottom: 4 },
  title: { fontSize: 28, lineHeight: 34, fontWeight: "600", color: t.ink },
  card: { gap: 12, padding: 12, borderRadius: 12, borderWidth: 1, borderColor: t.line, backgroundColor: t.card },
  cardWide: { flex: 1 },
  bookRow: { flexDirection: "row", gap: 12 },
  cover: { width: 64, height: 96, borderRadius: 6, backgroundColor: t.paper, borderWidth: 1, borderColor: t.line },
  bookCopy: { flex: 1, gap: 4 },
  book: { fontSize: 16, lineHeight: 22, fontWeight: "500", color: t.ink },
  muted: { color: t.muted },
  lock: { position: "absolute", right: -8, bottom: -4, width: 14, height: 14, borderRadius: 7, alignItems: "center", justifyContent: "center", backgroundColor: t.accent },
  error: { color: t.danger },
  actions: { flexDirection: "row", gap: 8 },
  action: { flex: 1 },
  pager: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingVertical: 8 },
  nav: { flexDirection: "row", borderTopWidth: 1, borderTopColor: t.line, backgroundColor: t.card },
  navItem: { flex: 1, minHeight: 56, alignItems: "center", justifyContent: "center", gap: 2 },
  navPressed: { backgroundColor: t.paper },
  navText: { color: t.accent, fontSize: 14, fontWeight: "600" },
});

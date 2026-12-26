
import { useEffect, useState } from "react";
import { BookOpen, Download, Heart, Trash2 } from "lucide-react-native";
import { StyleSheet, View } from "react-native";
import { useRouter } from "expo-router";
import { useStyles, type Theme } from "@/lib/theme";
import { Button, Empty, Link, Screen, Text } from "@/lib/ui";
import { api, type Book } from "@/lib/api";
import { LockedPanel } from "@/lib/locked";
import { supabase } from "@/lib/supabase";

type Library = { favorites: Book[]; downloads: { bookId: string; title: string }[] };

export default function LibraryScreen() {
  const styles = useStyles(makeStyles);
  const router = useRouter();
  const [library, setLibrary] = useState<Library | null>(null);
  const [error, setError] = useState("");
  // null while we find out; false is a guest
  const [signedIn, setSignedIn] = useState<boolean | null>(null);

  function load() {
    api<Library>("/api/me/library").then(setLibrary).catch((reason: Error) => setError(reason.message));
  }

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      const yes = !!data.session;
      setSignedIn(yes);
      if (yes) load();
    });
  }, []);

  async function remove(book: Book) {
    try {
      await api(`/api/favorites/${book.id}`, { method: "DELETE" });
      setLibrary((current) => current ? { ...current, favorites: current.favorites.filter((item) => item.id !== book.id) } : current);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not remove the book.");
    }
  }

  if (signedIn === false) {
    return (
      <Screen>
        <Text style={styles.title}>My library</Text>
        <Text style={styles.muted}>Your favorites and download history, kept in one place.</Text>
        <LockedPanel router={router} title="Your library is for members" text="Create a free account to save favorites and keep a record of your downloads. Everything follows you between the app and the website." />
      </Screen>
    );
  }

  return (
    <Screen>
      <Text style={styles.title}>My library</Text>
      {error ? <Text style={styles.muted}>{error}</Text> : null}
      <Text style={styles.heading}>Favorites</Text>
      {library && !library.favorites.length ? (
        <Empty icon={Heart} title="No favorites yet" text="Save a book from the catalog to keep it here.">
          <Button icon={BookOpen} onPress={() => router.push("/")}>Browse books</Button>
        </Empty>
      ) : null}
      {library?.favorites.map((book) => (
        <View key={book.id} style={styles.row}>
          <Link href={`/book/${book.id}`}>{book.title}</Link>
          <Button variant="ghost" small icon={Trash2} onPress={() => void remove(book)}>Remove</Button>
        </View>
      ))}
      <Text style={styles.heading}>Downloads</Text>
      {library && !library.downloads.length ? (
        <Empty icon={Download} title="No downloads yet" text="Books you download appear here.">
          <Button icon={BookOpen} onPress={() => router.push("/")}>Browse books</Button>
        </Empty>
      ) : null}
      {library?.downloads.map((item) => <Link key={item.bookId} href={`/book/${item.bookId}`}>{item.title}</Link>)}
      <Link href="/account">Account</Link>
    </Screen>
  );
}

const makeStyles = (t: Theme) => StyleSheet.create({
  title: { fontSize: 28, lineHeight: 34, fontWeight: "500" },
  heading: { marginTop: 24, fontWeight: "600", fontSize: 15 },
  muted: { color: t.muted },
  row: { flexDirection: "row", justifyContent: "space-between", gap: 12 },
});

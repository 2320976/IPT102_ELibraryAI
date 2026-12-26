import { useRouter } from "expo-router";
import { BookOpen, Check, Heart, RotateCcw, SendHorizontal, Sparkles, Trash2, type LucideIcon } from "lucide-react-native";
import { useEffect, useRef, useState, type ComponentRef } from "react";
import { ActivityIndicator, Image, Pressable, ScrollView, StyleSheet, View } from "react-native";
import { useStyles, useTheme, type Theme } from "@/lib/theme";
import { Button, DownloadMeter, Field, Screen, Text, UsageChip, type Usage } from "@/lib/ui";
import { api, type Book } from "@/lib/api";

type Turn = { role: "user" | "assistant"; text: string; books?: Book[]; failed?: string; pending?: string; steps?: string[] };

const suggestions: { icon: LucideIcon; text: string }[] = [
  { icon: Sparkles, text: "Recommend something to read" },
  { icon: BookOpen, text: "What categories do you have?" },
  { icon: Heart, text: "Show my favorites" },
  { icon: RotateCcw, text: "How many downloads do I have left?" },
];

export default function AssistantScreen() {
  const styles = useStyles(makeStyles);
  const t = useTheme();
  const router = useRouter();
  const [prompt, setPrompt] = useState("");
  const [turns, setTurns] = useState<Turn[]>([]);
  const [busy, setBusy] = useState(false);
  const [usage, setUsage] = useState<Usage | null>(null);
  const [wait, setWait] = useState(0);
  const [card, setCard] = useState<{ remaining: number; limit: number; isGuest: boolean } | null>(null);
  const scroller = useRef<ComponentRef<typeof ScrollView>>(null);

  useEffect(() => {
    api<{ usage?: Usage }>("/api/assistant").then((result) => { if (result.usage) setUsage(result.usage); }).catch(() => undefined);
    api<{ remaining: number; limit: number; isGuest: boolean }>("/api/me/card").then(setCard).catch(() => setCard(null));
  }, []);

  useEffect(() => {
    if (!wait) return;
    const timer = setTimeout(() => setWait((current) => Math.max(0, current - 1)), 1000);
    return () => clearTimeout(timer);
  }, [wait]);

  useEffect(() => { setTimeout(() => scroller.current?.scrollToEnd({ animated: true }), 50); }, [turns, busy]);

  async function ask(raw: string, base: Turn[] = turns) {
    const text = raw.trim();
    if (text.length < 2 || busy || wait) return;
    const history = base.slice(-8).filter((turn) => !turn.failed).map((turn) => ({ role: turn.role, text: turn.text, pending: turn.pending, books: turn.books?.slice(0, 5).map((book) => ({ id: book.id, title: book.title })) }));
    setPrompt("");
    setTurns([...base, { role: "user", text }]);
    setBusy(true);
    try {
      const result = await api<{ response: string; books?: Book[]; pending?: string; steps?: string[]; usage?: Usage }>("/api/assistant", { method: "POST", body: JSON.stringify({ prompt: text, history }) });
      if (result.usage) setUsage(result.usage);
      setTurns((current) => [...current, { role: "assistant", text: result.response || "I could not find an answer in the catalog.", books: result.books ?? [], pending: result.pending, steps: result.steps }]);
    } catch (reason) {
      if (reason instanceof Error && /too quickly/i.test(reason.message)) setWait(60);
      setTurns((current) => [...current, { role: "assistant", text: reason instanceof Error && reason.message ? reason.message : "I could not reach the library. Check your connection and try again.", failed: text }]);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Screen
      scrollRef={scroller}
      footer={(
        <View style={styles.composer}>
          <View style={styles.message}><Field label="Message" value={prompt} onChangeText={setPrompt} maxLength={1000} placeholder="Ask about a book" returnKeyType="send" onSubmitEditing={() => void ask(prompt)} /></View>
          <Button icon={SendHorizontal} disabled={busy || wait > 0 || prompt.trim().length < 2} accessibilityLabel="Send message" onPress={() => void ask(prompt)}>Send</Button>
        </View>
      )}
    >
      <UsageChip usage={usage} wait={wait} />
      {card ? <DownloadMeter remaining={card.remaining} limit={card.limit} isGuest={card.isGuest} /> : null}
      <View style={styles.head}>
        <Text style={styles.title}>Librarian</Text>
        {turns.length ? <Button variant="ghost" small icon={Trash2} onPress={() => setTurns([])}>New chat</Button> : null}
      </View>
      {turns.length ? null : (
        <View style={styles.intro}>
          <Text style={styles.muted}>Hi, I&apos;m the librarian. I can find books, recommend one, save favorites, and tell you how many downloads you have left.</Text>
          <View style={styles.chips}>
            {suggestions.map(({ icon: Icon, text }) => (
              <Pressable key={text} accessibilityRole="button" onPress={() => void ask(text)} style={({ pressed }) => [styles.chip, pressed && { opacity: 0.8 }]}>
                <Icon size={16} color={t.accent} />
                <Text style={styles.chipText}>{text}</Text>
              </Pressable>
            ))}
          </View>
        </View>
      )}
      {turns.map((turn, index) => (
        <View key={index} style={turn.role === "user" ? styles.userWrap : styles.replyWrap}>
          <View style={[turn.role === "user" ? styles.user : styles.reply, turn.failed ? styles.failed : null]}>
            <Text style={turn.role === "user" ? styles.userText : styles.body}>{turn.text}</Text>
          </View>
          {turn.books?.slice(0, 5).map((book) => (
            <Pressable key={book.id} accessibilityRole="link" accessibilityLabel={`${book.title}, ${book.author}`} onPress={() => router.push(`/book/${book.id}`)} style={({ pressed }) => [styles.book, pressed && { opacity: 0.8 }]}>
              <Image source={{ uri: `https://www.gutenberg.org/cache/epub/${book.gutenbergId}/pg${book.gutenbergId}.cover.small.jpg` }} style={styles.cover} accessibilityIgnoresInvertColors />
              <View style={styles.bookCopy}>
                <Text style={styles.bookTitle} numberOfLines={2}>{book.title}</Text>
                <Text style={styles.muted} numberOfLines={1}>{book.author}</Text>
              </View>
            </Pressable>
          ))}
          {turn.steps?.length ? <Text style={styles.steps}>{turn.steps.join("  →  ")}</Text> : null}
          {turn.pending && index === turns.length - 1 ? (
            <View style={styles.confirm}>
              <Button small icon={Check} disabled={busy} onPress={() => void ask("Yes, save it")}>Save to my library</Button>
              <Button small variant="quiet" disabled={busy} onPress={() => void ask("No, do not save it")}>Not now</Button>
            </View>
          ) : null}
          {turn.failed ? <Button variant="quiet" small icon={RotateCcw} disabled={busy} onPress={() => void ask(turn.failed ?? "", turns.slice(0, index - 1))}>Try again</Button> : null}
        </View>
      ))}
      {busy ? <View style={styles.reply}><ActivityIndicator color={t.muted} /></View> : null}
    </Screen>
  );
}

const makeStyles = (t: Theme) => StyleSheet.create({
  head: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  composer: { flexDirection: "row", alignItems: "flex-end", gap: 8, paddingHorizontal: 16, paddingTop: 8, paddingBottom: 8, borderTopWidth: 1, borderTopColor: t.line, backgroundColor: t.paper },
  message: { flex: 1 },
  muted: { color: t.muted, fontSize: 14, lineHeight: 21 },
  title: { fontSize: 28, lineHeight: 34, fontWeight: "500" },
  intro: { gap: 16 },
  chips: { gap: 8 },
  chip: { flexDirection: "row", alignItems: "center", gap: 10, minHeight: 48, paddingHorizontal: 16, borderRadius: 24, borderWidth: 1, borderColor: t.line, backgroundColor: t.card },
  chipText: { fontSize: 14, lineHeight: 20 },
  userWrap: { alignSelf: "flex-end", maxWidth: "88%" },
  replyWrap: { alignSelf: "flex-start", maxWidth: "94%", gap: 8 },
  user: { backgroundColor: t.accent, borderRadius: 18, borderBottomRightRadius: 6, paddingHorizontal: 16, paddingVertical: 10 },
  userText: { color: t.accentInk, fontSize: 15, lineHeight: 22 },
  reply: { alignSelf: "flex-start", backgroundColor: t.card, borderWidth: 1, borderColor: t.line, borderRadius: 18, borderBottomLeftRadius: 6, paddingHorizontal: 16, paddingVertical: 10 },
  failed: { borderColor: `${t.danger}66` },
  body: { fontSize: 15, lineHeight: 22 },
  book: { flexDirection: "row", alignItems: "center", gap: 12, padding: 8, borderRadius: 12, borderWidth: 1, borderColor: t.line, backgroundColor: t.card },
  cover: { width: 40, height: 56, borderRadius: 4, backgroundColor: t.paper },
  bookCopy: { flex: 1, gap: 2 },
  steps: { color: t.muted, fontSize: 12, lineHeight: 17 },
  confirm: { flexDirection: "row", gap: 8 },
  bookTitle: { fontSize: 14, lineHeight: 20, fontWeight: "600" },
});

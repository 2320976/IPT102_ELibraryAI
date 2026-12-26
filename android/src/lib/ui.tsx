import { Link as RouterLink } from "expo-router";
import type { ComponentProps, ComponentRef, ReactNode, Ref } from "react";
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text as NativeText,
  TextInput as NativeInput,
  View,
  type StyleProp,
  type ViewStyle,
} from "react-native";
import { Download, Gauge, Inbox, Sparkles, type LucideIcon } from "lucide-react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useTheme } from "@/lib/theme";

/** Widest a column of content gets. Phones fill the width; tablets and landscape keep a readable column. */
export const CONTENT_WIDTH = 640;

/** Text and inputs that follow the palette, so no screen has to remember to colour them for dark mode. */
export function Text({ style, ...props }: ComponentProps<typeof NativeText>) {
  const t = useTheme();
  return <NativeText {...props} style={[{ color: t.ink }, style]} />;
}

/** 48dp tall and 16sp, so a phone keyboard never zooms or crowds it. */
export function TextInput({ style, ...props }: ComponentProps<typeof NativeInput>) {
  const t = useTheme();
  return (
    <NativeInput
      placeholderTextColor={t.muted}
      selectionColor={t.accent}
      {...props}
      style={[{
        minHeight: 48, borderWidth: 1, borderColor: t.line, borderRadius: 10, paddingHorizontal: 14,
        fontSize: 16, backgroundColor: t.card, color: t.ink,
      }, style]}
    />
  );
}

export function Link({ style, ...props }: ComponentProps<typeof RouterLink>) {
  const t = useTheme();
  return <RouterLink {...props} style={[{ color: t.accent, fontWeight: "500", paddingVertical: 10 }, style]} />;
}

type Variant = "primary" | "tonal" | "quiet" | "ghost" | "danger";

/**
 * One button for every screen. 48dp tall (40dp with 4dp of hit slop when small), so a thumb never misses.
 * Pressing dims and shrinks it a little, and Android adds a ripple. A disabled button says so without moving.
 */
export function Button({
  children, variant = "primary", small = false, icon: Icon, disabled, style, ...props
}: Omit<ComponentProps<typeof Pressable>, "children" | "style"> & { children: ReactNode; variant?: Variant; small?: boolean; icon?: LucideIcon; style?: StyleProp<ViewStyle> }) {
  const t = useTheme();
  const look = {
    primary: { bg: t.accent, fg: t.accentInk, border: "transparent" },
    tonal: { bg: `${t.accent}1f`, fg: t.accent, border: "transparent" },
    quiet: { bg: t.card, fg: t.ink, border: t.line },
    ghost: { bg: "transparent", fg: t.muted, border: "transparent" },
    danger: { bg: t.card, fg: t.danger, border: `${t.danger}66` },
  }[variant];
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: !!disabled }}
      disabled={disabled}
      hitSlop={small ? 4 : 0}
      android_ripple={{ color: `${look.fg}22`, foreground: true }}
      {...props}
      style={({ pressed }) => [{
        minHeight: small ? 40 : 48, paddingHorizontal: small ? 16 : 24, borderRadius: 10, borderWidth: 1,
        flexDirection: "row", gap: 8, alignItems: "center", justifyContent: "center", overflow: "hidden",
        backgroundColor: look.bg, borderColor: look.border,
        opacity: disabled ? 0.4 : pressed ? 0.85 : 1,
        transform: [{ scale: pressed && !disabled ? 0.98 : 1 }],
      }, style]}
    >
      {Icon ? <Icon size={small ? 16 : 18} color={look.fg} /> : null}
      <NativeText style={{ color: look.fg, fontSize: small ? 14 : 15, lineHeight: small ? 20 : 21, fontWeight: "600", textAlign: "center" }}>{children}</NativeText>
    </Pressable>
  );
}

/** A visible label above a text input. Placeholders vanish when typing starts, so they only give an example. */
export function Field({ label, hint, style, ...props }: ComponentProps<typeof NativeInput> & { label: string; hint?: string }) {
  const t = useTheme();
  return (
    <View style={{ gap: 6 }}>
      <NativeText style={{ color: t.ink, fontSize: 14, lineHeight: 20, fontWeight: "600" }}>{label}</NativeText>
      <TextInput accessibilityLabel={label} style={style} {...props} />
      {hint ? <NativeText style={{ color: t.muted, fontSize: 14, lineHeight: 20 }}>{hint}</NativeText> : null}
    </View>
  );
}

/** How many downloads are left: a bar that drains, a count in words, and a tone that warns at 2 and at 0. */
export function DownloadMeter({ remaining, limit, isGuest }: { remaining: number; limit: number; isGuest?: boolean }) {
  const t = useTheme();
  const tone = remaining === 0 ? t.danger : remaining <= 2 ? t.warn : t.accent;
  const words = remaining === 0 ? "No downloads left" : `${remaining} of ${limit} downloads left`;
  return (
    <View accessible accessibilityRole="progressbar" accessibilityLabel={words} accessibilityValue={{ min: 0, max: limit, now: remaining }} style={{ gap: 6 }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
        <Download size={16} color={remaining === 0 ? t.danger : t.muted} />
        <NativeText style={{ color: remaining === 0 ? t.danger : remaining <= 2 ? t.warn : t.ink, fontSize: 14, lineHeight: 20, fontWeight: "600" }}>{words}</NativeText>
        {isGuest ? <NativeText style={{ color: t.muted, fontSize: 14, lineHeight: 20 }}>· guest</NativeText> : null}
      </View>
      <View style={{ height: 6, borderRadius: 3, backgroundColor: t.line, overflow: "hidden" }}>
        <View style={{ height: 6, borderRadius: 3, width: `${limit ? (remaining / limit) * 100 : 0}%`, backgroundColor: tone }} />
      </View>
    </View>
  );
}

export type Usage = { smart: boolean; reason?: "off" | "limit" | "busy"; resetsAt?: string };

function inWords(iso?: string) {
  if (!iso) return "";
  const minutes = Math.max(1, Math.round((new Date(iso).getTime() - Date.now()) / 60000));
  return minutes >= 90 ? `about ${Math.round(minutes / 60)} h` : `about ${minutes} min`;
}

/** Which mode the librarian is in: smart answers come from the model, basic ones from a catalog search. */
export function UsageChip({ usage, wait }: { usage: Usage | null; wait?: number }) {
  const t = useTheme();
  if (!usage && !wait) return null;
  const smart = !wait && usage?.smart;
  const color = smart ? t.accent : t.warn;
  const Icon = smart ? Sparkles : Gauge;
  const text = wait ? `Too many messages. Try again in ${wait}s`
    : smart ? "Smart mode"
    : `Basic mode · ${usage?.reason === "limit" ? `usage limit reached${usage.resetsAt ? `, resets in ${inWords(usage.resetsAt)}` : ""}` : usage?.reason === "busy" ? "assistant busy" : "smart mode is off"}`;
  return (
    <View accessible accessibilityRole="text" accessibilityLiveRegion="polite" style={{ flexDirection: "row", alignItems: "center", gap: 6, alignSelf: "flex-start", minHeight: 28, paddingHorizontal: 12, borderRadius: 14, backgroundColor: `${color}26` }}>
      <Icon size={14} color={color} />
      <NativeText style={{ color, fontSize: 12, lineHeight: 17, flexShrink: 1 }}>{text}</NativeText>
    </View>
  );
}

/** What is empty, what goes here, and the next step. */
export function Empty({ icon: Icon = Inbox, title, text, children }: { icon?: LucideIcon; title: string; text: string; children?: ReactNode }) {
  const t = useTheme();
  return (
    <View style={{ gap: 4, padding: 20, borderRadius: 12, borderWidth: 1, borderStyle: "dashed", borderColor: t.line, backgroundColor: t.card, alignItems: "flex-start" }}>
      <Icon size={20} color={t.muted} />
      <NativeText style={{ color: t.ink, fontSize: 16, lineHeight: 22, fontWeight: "600", marginTop: 8 }}>{title}</NativeText>
      <NativeText style={{ color: t.muted, fontSize: 14, lineHeight: 21 }}>{text}</NativeText>
      {children ? <View style={{ marginTop: 12 }}>{children}</View> : null}
    </View>
  );
}

/** A row of choices that scrolls sideways instead of wrapping onto a second line. */
export function Chips<T extends string>({ options, value, onChange, label }: { options: { value: T; label: string }[]; value: T; onChange: (next: T) => void; label: string }) {
  const t = useTheme();
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} accessibilityLabel={label} contentContainerStyle={{ gap: 8, paddingRight: 16 }} keyboardShouldPersistTaps="handled">
      {options.map((option) => {
        const on = option.value === value;
        return (
          <Pressable
            key={option.value || "all"}
            accessibilityRole="button"
            accessibilityState={{ selected: on }}
            onPress={() => onChange(option.value)}
            style={({ pressed }) => ({
              minHeight: 44, paddingHorizontal: 16, borderRadius: 22, borderWidth: 1, justifyContent: "center",
              backgroundColor: on ? t.accent : t.card, borderColor: on ? t.accent : t.line, opacity: pressed ? 0.85 : 1,
            })}
          >
            <NativeText style={{ color: on ? t.accentInk : t.ink, fontSize: 14, fontWeight: "500" }}>{option.label}</NativeText>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

/**
 * The page every screen sits in: scrolls when the content is taller than the screen (small phones, landscape, the
 * keyboard), keeps taps working while the keyboard is open, stays clear of the gesture bar, and holds a centred
 * column on wide screens. `footer` stays pinned under the scroll, for a message box or a nav bar.
 */
export function Screen({ children, footer, contentStyle, scrollRef }: { children: ReactNode; footer?: ReactNode; contentStyle?: StyleProp<ViewStyle>; scrollRef?: Ref<ComponentRef<typeof ScrollView>> }) {
  const insets = useSafeAreaInsets();
  return (
    <KeyboardAvoidingView style={styles.fill} behavior={Platform.OS === "ios" ? "padding" : undefined}>
      <ScrollView
        ref={scrollRef}
        style={styles.fill}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        contentContainerStyle={[styles.content, { paddingBottom: footer ? 16 : insets.bottom + 24, paddingLeft: Math.max(16, insets.left), paddingRight: Math.max(16, insets.right) }, contentStyle]}
      >
        {children}
      </ScrollView>
      {footer ? <View style={{ paddingBottom: insets.bottom }}>{footer}</View> : null}
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  content: { gap: 12, paddingTop: 16, width: "100%", maxWidth: CONTENT_WIDTH, alignSelf: "center" },
});

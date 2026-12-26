import { useRouter } from "expo-router";
import { useState } from "react";
import { LogIn } from "lucide-react-native";
import { Pressable, StyleSheet, View } from "react-native";
import { useStyles, type Theme } from "@/lib/theme";
import { Button, Field, Link, Screen, Text } from "@/lib/ui";
import { setRememberSession, supabase } from "@/lib/supabase";

export default function LoginScreen() {
  const styles = useStyles(makeStyles);
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [keep, setKeep] = useState(true);
  const [error, setError] = useState("");

  async function signIn() {
    setRememberSession(keep);
    const result = await supabase.auth.signInWithPassword({ email: email.trim(), password });
    if (result.error) { setError(result.error.message); return; }
    router.replace("/");
  }

  return (
    <Screen>
      <Text style={styles.title}>Sign in</Text>
      <Field label="Email" autoCapitalize="none" autoComplete="email" textContentType="username" keyboardType="email-address" value={email} onChangeText={setEmail} placeholder="name@example.com" />
      <Field label="Password" secureTextEntry autoComplete="current-password" textContentType="password" value={password} onChangeText={setPassword} />
      <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: keep }} onPress={() => setKeep((current) => !current)} style={styles.check}>
        <View style={[styles.box, keep && styles.boxOn]}>{keep ? <Text style={styles.tick}>✓</Text> : null}</View>
        <Text>Keep me signed in</Text>
      </Pressable>
      {error ? <Text style={styles.error}>{error}</Text> : null}
      <Button icon={LogIn} onPress={() => void signIn()}>Sign in</Button>
      <Link href="/forgot">Forgot your password?</Link>
      <Link href="/register">Create an account</Link>
    </Screen>
  );
}

const makeStyles = (t: Theme) => StyleSheet.create({
  title: { fontSize: 28, lineHeight: 34, fontWeight: "500" },
  error: { color: t.danger },
  check: { flexDirection: "row", alignItems: "center", gap: 10, minHeight: 44 },
  box: { width: 22, height: 22, borderRadius: 6, borderWidth: 1.5, borderColor: t.muted, alignItems: "center", justifyContent: "center" },
  boxOn: { backgroundColor: t.accent, borderColor: t.accent },
  tick: { color: t.accentInk, fontSize: 14, fontWeight: "700", lineHeight: 16 },
});

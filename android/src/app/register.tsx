import { useRouter } from "expo-router";
import { useState } from "react";
import { UserPlus } from "lucide-react-native";
import { StyleSheet } from "react-native";
import { useStyles, type Theme } from "@/lib/theme";
import { Button, Field, Screen, Text } from "@/lib/ui";
import { api } from "@/lib/api";
import { passwordIssue } from "@/lib/password";
import { supabase } from "@/lib/supabase";

export default function RegisterScreen() {
  const styles = useStyles(makeStyles);
  const router = useRouter();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");

  async function register() {
    const weak = passwordIssue(password);
    if (name.trim().length < 2) { setError("Enter your full name."); return; }
    if (weak) { setError(weak); return; }
    const result = await supabase.auth.signUp({ email: email.trim(), password, options: { data: { name: name.trim() } } });
    if (result.error) { setError(result.error.message); return; }
    if (!result.data.session) { setError("Check your email to confirm your account, then sign in."); return; }
    await api("/api/me", { method: "POST" }).catch(() => undefined);
    router.replace("/");
  }

  return (
    <Screen>
      <Text style={styles.title}>Create an account</Text>
      <Field label="Name" autoComplete="name" value={name} onChangeText={setName} />
      <Field label="Email" autoCapitalize="none" autoComplete="email" keyboardType="email-address" value={email} onChangeText={setEmail} placeholder="name@example.com" />
      <Field label="Password" secureTextEntry autoComplete="new-password" value={password} onChangeText={setPassword} hint="At least 8 characters, with an uppercase letter, a lowercase letter, and a number." />
      {error ? <Text style={styles.error}>{error}</Text> : null}
      <Button icon={UserPlus} onPress={() => void register()}>Create account</Button>
    </Screen>
  );
}

const makeStyles = (t: Theme) => StyleSheet.create({
  title: { fontSize: 28, lineHeight: 34, fontWeight: "500" },
  error: { color: t.danger },
  muted: { color: t.muted },
});

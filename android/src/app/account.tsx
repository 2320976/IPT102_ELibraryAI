import { useRouter } from "expo-router";
import { useState } from "react";
import { KeyRound, LogOut, Trash2 } from "lucide-react-native";
import { StyleSheet, View } from "react-native";
import { useStyles, type Theme } from "@/lib/theme";
import { Button, Field, Link, Screen, Text } from "@/lib/ui";
import { api } from "@/lib/api";
import { passwordIssue } from "@/lib/password";
import { supabase } from "@/lib/supabase";

const site = process.env.EXPO_PUBLIC_API_URL ?? "http://10.0.2.2:3000";

export default function AccountScreen() {
  const styles = useStyles(makeStyles);
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [current, setCurrent] = useState("");
  const [message, setMessage] = useState("");

  async function updatePassword() {
    const weak = passwordIssue(password);
    if (weak) { setMessage(weak); return; }
    const { error } = await supabase.auth.updateUser({ password });
    setMessage(error ? error.message : "Password updated.");
  }

  async function forgot() {
    const { data } = await supabase.auth.getUser();
    const email = data.user?.email;
    if (!email) { setMessage("Sign in again, then ask for a reset link."); return; }
    const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: `${site}/reset` });
    setMessage(error ? error.message : "Check your email for the reset link.");
  }

  async function signOutEverywhere() {
    await supabase.auth.signOut({ scope: "global" });
    router.replace("/");
  }

  async function remove() {
    try {
      await api("/api/account", { method: "DELETE", body: JSON.stringify({ password: current }) });
      await supabase.auth.signOut();
      router.replace("/");
    } catch (reason) {
      setMessage(reason instanceof Error ? reason.message : "Could not delete the account.");
    }
  }

  return (
    <Screen>
      <Text style={styles.title}>Account</Text>
      {message ? <Text style={styles.muted} accessibilityLiveRegion="polite">{message}</Text> : null}
      <View style={styles.section}>
        <Text style={styles.heading}>New password</Text>
        <Field label="New password" secureTextEntry autoComplete="new-password" textContentType="newPassword" value={password} onChangeText={setPassword} hint="At least 8 characters, with an uppercase letter, a lowercase letter, and a number." />
        <Button icon={KeyRound} onPress={() => void updatePassword()}>Update password</Button>
        <Button variant="ghost" small onPress={() => void forgot()}>Forgot your password?</Button>
      </View>
      <View style={styles.section}>
        <Text style={styles.heading}>Sessions</Text>
        <Button variant="quiet" icon={LogOut} onPress={() => void supabase.auth.signOut().then(() => router.replace("/"))}>Sign out</Button>
        <Button variant="quiet" onPress={() => void signOutEverywhere()}>Sign out everywhere</Button>
      </View>
      <View style={[styles.section, styles.danger]}>
        <Text style={styles.heading}>Delete account</Text>
        <Field label="Current password" secureTextEntry autoComplete="current-password" textContentType="password" value={current} onChangeText={setCurrent} />
        <Button variant="danger" icon={Trash2} onPress={() => void remove()}>Delete account</Button>
      </View>
      <Link href="/">Back to the catalog</Link>
    </Screen>
  );
}

const makeStyles = (t: Theme) => StyleSheet.create({
  section: { gap: 10, paddingTop: 12, borderTopWidth: 1, borderTopColor: t.line },
  heading: { fontSize: 15, fontWeight: "600" },
  title: { fontSize: 28, lineHeight: 34, fontWeight: "500" },
  muted: { color: t.muted },
  link: { color: t.accent },
  danger: { marginTop: 24 },
});

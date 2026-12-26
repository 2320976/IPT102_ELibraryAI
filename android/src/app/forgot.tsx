import { useState } from "react";
import { Mail } from "lucide-react-native";
import { StyleSheet } from "react-native";
import { useStyles, type Theme } from "@/lib/theme";
import { Button, Field, Screen, Text } from "@/lib/ui";
import { supabase } from "@/lib/supabase";

const api = process.env.EXPO_PUBLIC_API_URL ?? "http://10.0.2.2:3000";

export default function ForgotScreen() {
  const styles = useStyles(makeStyles);
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState("");

  async function send() {
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), { redirectTo: `${api}/reset` });
    setMessage(error ? error.message : "Check your email for the reset link.");
  }

  return (
    <Screen>
      <Text style={styles.title}>Reset your password</Text>
      <Field label="Email" autoCapitalize="none" autoComplete="email" keyboardType="email-address" value={email} onChangeText={setEmail} placeholder="name@example.com" />
      <Button icon={Mail} onPress={() => void send()}>Send reset link</Button>
      {message ? <Text>{message}</Text> : null}
    </Screen>
  );
}

const makeStyles = (t: Theme) => StyleSheet.create({
  title: { fontSize: 28, lineHeight: 34, fontWeight: "500" },
});

"use client";

import { useState } from "react";
import { Button, Field, FormField } from "@/components/ui";
import { passwordIssue } from "@/lib/password";
import { createClient } from "@/lib/supabase/client";

export default function ResetPage() {
  const [message, setMessage] = useState("");

  async function submit(formData: FormData) {
    const password = String(formData.get("password") ?? "");
    const weak = passwordIssue(password);
    if (weak) { setMessage(weak); return; }
    const supabase = createClient();
    const code = new URLSearchParams(window.location.search).get("code");
    if (code) {
      const exchanged = await supabase.auth.exchangeCodeForSession(code);
      if (exchanged.error) { setMessage(exchanged.error.message); return; }
    }
    const { error } = await supabase.auth.updateUser({ password });
    setMessage(error ? error.message : "Password updated. You can sign in.");
  }

  return (
    <form action={submit} className="mx-auto flex max-w-md flex-col gap-5 px-4 py-10 sm:px-6 sm:py-16">
      <h1 className="text-3xl font-medium tracking-tight">Choose a new password</h1>
      <FormField id="password" label="New password">
        <Field id="password" name="password" type="password" required minLength={8} autoComplete="new-password" />
      </FormField>
      {message ? <p className="text-sm text-muted">{message}</p> : null}
      <Button type="submit">Update password</Button>
    </form>
  );
}

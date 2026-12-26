"use client";

import { useState } from "react";
import { Button, Field, FormField } from "@/components/ui";
import { createClient } from "@/lib/supabase/client";

export default function ForgotPage() {
  const [message, setMessage] = useState("");

  async function submit(formData: FormData) {
    const email = String(formData.get("email") ?? "").trim();
    const { error } = await createClient().auth.resetPasswordForEmail(email, { redirectTo: `${window.location.origin}/reset` });
    setMessage(error ? error.message : "If that email has an account, a reset link is on its way.");
  }

  return (
    <form action={submit} className="mx-auto flex max-w-md flex-col gap-5 px-4 py-10 sm:px-6 sm:py-16">
      <h1 className="text-3xl font-medium tracking-tight">Reset your password</h1>
      <FormField id="email" label="Email">
        <Field id="email" name="email" type="email" required />
      </FormField>
      {message ? <p className="text-sm text-muted">{message}</p> : null}
      <Button type="submit">Send reset link</Button>
    </form>
  );
}

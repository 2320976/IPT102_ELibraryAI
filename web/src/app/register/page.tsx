"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button, Field, FormField } from "@/components/ui";
import { api } from "@/lib/client";
import { passwordIssue } from "@/lib/password";
import { createClient } from "@/lib/supabase/client";

export default function RegisterPage() {
  const router = useRouter();
  const [error, setError] = useState("");

  async function submit(formData: FormData) {
    setError("");
    const name = String(formData.get("name") ?? "").trim();
    const email = String(formData.get("email") ?? "").trim();
    const password = String(formData.get("password") ?? "");
    if (name.length < 2) { setError("Enter your full name."); return; }
    const weak = passwordIssue(password);
    if (weak) { setError(weak); return; }
    const result = await createClient().auth.signUp({ email, password, options: { data: { name } } });
    if (result.error) { setError(result.error.message); return; }
    if (!result.data.session) { setError("Check your email to confirm your account, then sign in."); return; }
    await api("/api/me", { method: "POST" });
    router.push("/");
    router.refresh();
  }

  return (
    <form action={submit} className="mx-auto flex max-w-md flex-col gap-5 px-4 py-10 sm:px-6 sm:py-16">
      <h1 className="text-3xl font-medium tracking-tight">Create an account</h1>
      <p className="text-sm text-muted">A reader gets 10 downloads. Downloads already made as a guest come with you.</p>
      <FormField id="name" label="Name">
        <Field id="name" name="name" required minLength={2} autoComplete="name" />
      </FormField>
      <FormField id="email" label="Email">
        <Field id="email" name="email" type="email" required autoComplete="email" />
      </FormField>
      <FormField id="password" label="Password">
        <Field id="password" name="password" type="password" required minLength={8} autoComplete="new-password" aria-describedby="password-rules" />
      </FormField>
      <p id="password-rules" className="text-sm text-muted">At least 8 characters, with an uppercase letter, a lowercase letter, and a number.</p>
      {error ? <p className="text-sm text-danger">{error}</p> : null}
      <Button type="submit">Create account</Button>
      <p className="text-sm text-muted"><Link className="underline" href="/login">Already have an account?</Link></p>
    </form>
  );
}

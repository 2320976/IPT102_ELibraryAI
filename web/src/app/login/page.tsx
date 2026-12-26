"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button, Field, FormField } from "@/components/ui";
import { createClient, rememberSignIn } from "@/lib/supabase/client";

export default function LoginPage() {
  const router = useRouter();
  const [error, setError] = useState("");

  async function submit(formData: FormData) {
    setError("");
    const supabase = createClient();
    const result = await supabase.auth.signInWithPassword({
      email: String(formData.get("email") ?? ""),
      password: String(formData.get("password") ?? ""),
    });
    if (result.error) { setError(result.error.message); return; }
    rememberSignIn(formData.get("remember") === "on");
    router.push("/");
    router.refresh();
  }

  return (
    <form action={submit} className="mx-auto flex max-w-md flex-col gap-5 px-4 py-10 sm:px-6 sm:py-16">
      <h1 className="text-3xl font-medium tracking-tight">Sign in</h1>
      <FormField id="email" label="Email">
        <Field id="email" name="email" type="email" required autoComplete="email" />
      </FormField>
      <FormField id="password" label="Password">
        <Field id="password" name="password" type="password" required minLength={8} autoComplete="current-password" />
      </FormField>
      <label className="flex items-center gap-2 text-sm"><input name="remember" type="checkbox" defaultChecked /> Keep me signed in</label>
      {error ? <p className="text-sm text-danger">{error}</p> : null}
      <Button type="submit">Sign in</Button>
      <p className="text-sm text-muted"><Link className="underline" href="/forgot">Forgot your password?</Link> · <Link className="underline" href="/register">Create an account</Link></p>
    </form>
  );
}
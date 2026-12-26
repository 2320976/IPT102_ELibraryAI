"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Button, Field, FormField } from "@/components/ui";
import { api } from "@/lib/client";
import { passwordIssue } from "@/lib/password";
import { createClient } from "@/lib/supabase/client";
import type { Reader } from "@/lib/types";

export default function AccountPage() {
  const router = useRouter();
  const [user, setUser] = useState<Reader | null>(null);
  const [message, setMessage] = useState("");

  useEffect(() => {
    api<{ user: Reader | null }>("/api/me").then((result) => setUser(result.data.user));
  }, []);

  async function changePassword(formData: FormData) {
    const password = String(formData.get("password") ?? "");
    const weak = passwordIssue(password);
    if (weak) { setMessage(weak); return; }
    const { error } = await createClient().auth.updateUser({ password });
    setMessage(error ? error.message : "Password updated.");
  }

  async function remove(formData: FormData) {
    const result = await api<{ error?: string }>("/api/account", { method: "DELETE", body: JSON.stringify({ password: String(formData.get("password") ?? "") }) });
    if (!result.ok) { setMessage(result.data.error || "Could not delete the account."); return; }
    await createClient().auth.signOut();
    router.push("/");
    router.refresh();
  }

  if (!user) return <div className="mx-auto max-w-md px-4 py-10 sm:px-6 sm:py-16 text-muted">Sign in to manage your account.</div>;

  return (
    <div className="mx-auto flex max-w-md flex-col gap-8 px-4 py-10 sm:px-6 sm:py-16">
      <div>
        <h1 className="text-3xl font-medium tracking-tight">Account</h1>
        <p className="mt-2 text-muted">{user.name} · {user.email}</p>
      </div>
      <form action={changePassword} className="flex flex-col gap-3">
        <h2 className="text-sm font-medium">New password</h2>
        <FormField id="password" label="Password">
          <Field id="password" name="password" type="password" minLength={8} autoComplete="new-password" />
        </FormField>
        <Button type="submit" variant="quiet">Update password</Button>
      </form>
      <form action={remove} className="flex flex-col gap-3">
        <h2 className="text-sm font-medium">Delete account</h2>
        <FormField id="current" label="Current password">
          <Field id="current" name="password" type="password" minLength={8} autoComplete="current-password" />
        </FormField>
        <Button type="submit" variant="danger">Delete account</Button>
      </form>
      {message ? <p className="text-sm text-muted">{message}</p> : null}
      <Button variant="quiet" onClick={() => { void createClient().auth.signOut({ scope: "global" }).then(() => { router.push("/"); router.refresh(); }); }}>Sign out everywhere</Button>
    </div>
  );
}

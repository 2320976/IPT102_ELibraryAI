"use client";

import * as Avatar from "@radix-ui/react-avatar";
import * as Dropdown from "@radix-ui/react-dropdown-menu";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, useSyncExternalStore } from "react";
import { LibraryBig, LogIn, LogOut, Lock, Moon, ShieldCheck, Sun, UserRound } from "lucide-react";
import { Assistant } from "@/components/assistant";
import { CardPill, refreshCard, useCard } from "@/components/card";
import { Button, buttonStyles } from "@/components/ui";
import { api } from "@/lib/client";
import { createClient, ephemeralSessionEnded, hasBrowserSupabase } from "@/lib/supabase/client";
import type { Reader } from "@/lib/types";

const themeListeners = new Set<() => void>();

function readTheme(): "light" | "dark" {
  const stored = document.documentElement.dataset.theme ?? localStorage.getItem("ql-theme");
  if (stored === "dark" || stored === "light") return stored;
  return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

function subscribeTheme(listener: () => void) {
  themeListeners.add(listener);
  return () => { themeListeners.delete(listener); };
}

function applyTheme(next: "light" | "dark") {
  document.documentElement.dataset.theme = next;
  localStorage.setItem("ql-theme", next);
  themeListeners.forEach((listener) => listener());
}

export function Shell({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const [user, setUser] = useState<Reader | null>(null);
  // Until /api/me answers we do not know whether the reader is a guest, so nothing shows as locked yet.
  const [ready, setReady] = useState(false);
  const { card } = useCard();
  const theme = useSyncExternalStore(subscribeTheme, readTheme, () => "light");

  useEffect(() => {
    let active = true;
    function refresh() {
      api<{ user: Reader | null }>("/api/me").then((result) => {
        if (active && result.ok) { setUser(result.data.user); setReady(true); }
      }).catch(() => undefined);
    }
    if (hasBrowserSupabase() && ephemeralSessionEnded()) {
      void createClient().auth.signOut().then(() => { if (active) refresh(); });
    } else {
      refresh();
    }
    if (!hasBrowserSupabase()) return () => { active = false; };
    const { data } = createClient().auth.onAuthStateChange(() => { refresh(); refreshCard(); });
    return () => {
      active = false;
      data.subscription.unsubscribe();
    };
  }, []);

  function toggleTheme() {
    applyTheme(theme === "dark" ? "light" : "dark");
  }

  async function signOut() {
    if (hasBrowserSupabase()) await createClient().auth.signOut();
    setUser(null);
    router.push("/");
    router.refresh();
  }

  return (
    <>
      <header className="sticky top-0 z-30 border-b border-line/60 bg-paper/85 backdrop-blur supports-[backdrop-filter]:bg-paper/70">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-4 sm:px-6">
          <div className="flex items-center gap-1 sm:gap-3">
            <Link href="/" className="inline-flex h-11 items-center rounded-md text-[17px] font-semibold tracking-tight no-underline">QuadraLib <span className="font-mono text-xs tracking-widest text-muted">AI</span></Link>
            <nav aria-label="Main">
              <Link
                href={user?.role === "admin" ? "/admin" : "/library"}
                aria-label={ready && !user ? "My library, members only" : user?.role === "admin" ? "Admin" : "My library"}
                className="inline-flex h-11 items-center gap-1.5 rounded-md px-2.5 text-sm text-muted no-underline transition-colors duration-150 hover:bg-line/50 hover:text-ink"
              >
                {user?.role === "admin" ? <ShieldCheck size={18} aria-hidden /> : <LibraryBig size={18} aria-hidden />}
                <span className="hidden sm:inline">{user?.role === "admin" ? "Admin" : "My library"}</span>
                {ready && !user ? <Lock size={13} aria-hidden /> : null}
              </Link>
            </nav>
          </div>
          <div className="flex items-center gap-1 sm:gap-2">
            <Button variant="ghost" size="icon" aria-label={theme === "dark" ? "Switch to light theme" : "Switch to dark theme"} onClick={toggleTheme}>
              {theme === "dark" ? <Sun size={18} /> : <Moon size={18} />}
            </Button>
            {card ? <CardPill card={card} className="mr-1 max-[400px]:hidden sm:mr-2" /> : null}
            {user ? (
              <Dropdown.Root>
                <Dropdown.Trigger className="flex h-11 items-center gap-2 rounded-md px-1.5 transition-colors duration-150 hover:bg-line/50" aria-label="Account menu">
                  <Avatar.Root className="grid h-8 w-8 place-items-center rounded-full bg-accent text-xs font-semibold text-accent-ink">
                    <Avatar.Fallback>{user.name.slice(0, 1).toUpperCase()}</Avatar.Fallback>
                  </Avatar.Root>
                  <span className="hidden max-w-32 truncate text-sm sm:inline">{user.name}</span>
                </Dropdown.Trigger>
                <Dropdown.Portal>
                  <Dropdown.Content className="z-50 min-w-48 rounded-md border border-line bg-card p-1 shadow-lg" sideOffset={8} align="end">
                    {user.role === "admin" ? <MenuLink href="/admin" icon={<ShieldCheck size={16} aria-hidden />}>Admin</MenuLink> : <MenuLink href="/library" icon={<LibraryBig size={16} aria-hidden />}>My library</MenuLink>}
                    <MenuLink href="/account" icon={<UserRound size={16} aria-hidden />}>Account</MenuLink>
                    <Dropdown.Item className="flex cursor-pointer items-center gap-2 rounded px-4 py-3 text-sm outline-none data-[highlighted]:bg-paper" onSelect={signOut}><LogOut size={16} aria-hidden />Sign out</Dropdown.Item>
                  </Dropdown.Content>
                </Dropdown.Portal>
              </Dropdown.Root>
            ) : (
              <Link href="/login" className={buttonStyles({ variant: "primary", size: "md" }) + " no-underline"}><LogIn size={16} aria-hidden />Sign in</Link>
            )}
          </div>
        </div>
      </header>
      <main>{children}</main>
      <Assistant />
    </>
  );
}

function MenuLink({ href, icon, children }: { href: string; icon: React.ReactNode; children: React.ReactNode }) {
  return <Dropdown.Item asChild><Link href={href} className="flex items-center gap-2 rounded px-4 py-3 text-sm no-underline outline-none data-[highlighted]:bg-paper">{icon}{children}</Link></Dropdown.Item>;
}

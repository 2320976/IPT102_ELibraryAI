"use client";

import * as Dialog from "@radix-ui/react-dialog";
import { Download, Heart, LibraryBig, Lock, X } from "lucide-react";
import Link from "next/link";
import { buttonStyles } from "@/components/ui";

const perks = [
  { icon: Heart, text: "Favorites saved to your account" },
  { icon: Download, text: "10 downloads instead of 5" },
  { icon: LibraryBig, text: "The same library on the website and in the app" },
];

/** The two ways in, in the order most people want them: make an account first, sign in second. */
function Ways({ onNavigate }: { onNavigate?: () => void }) {
  return (
    <div className="flex flex-col gap-2 sm:flex-row">
      <Link href="/register" onClick={onNavigate} className={buttonStyles({ variant: "primary" }) + " no-underline"}>Create a free account</Link>
      <Link href="/login" onClick={onNavigate} className={buttonStyles({ variant: "quiet" }) + " no-underline"}>Sign in</Link>
    </div>
  );
}

/** A page a guest can see but not use: it says what the page is for and why an account unlocks it. */
export function LockedPanel({ title, text }: { title: string; text: string }) {
  return (
    <section className="mt-6 rounded-lg border border-dashed border-line bg-card p-5 sm:p-8" aria-labelledby="locked-title">
      <span className="grid h-10 w-10 place-items-center rounded-full bg-accent/10 text-accent"><Lock size={18} aria-hidden /></span>
      <h2 id="locked-title" className="mt-4 text-lg font-medium">{title}</h2>
      <p className="mt-1 max-w-md text-sm text-muted">{text}</p>
      <ul className="mt-4 space-y-2 text-sm">
        {perks.map(({ icon: Icon, text: perk }) => <li key={perk} className="flex items-center gap-2"><Icon size={16} className="text-accent" aria-hidden />{perk}</li>)}
      </ul>
      <div className="mt-6"><Ways /></div>
    </section>
  );
}

/** The same ask as a dialog, for a locked control inside a page the guest is already using. */
export function SignUpPrompt({ open, onOpenChange, title, text }: { open: boolean; onOpenChange: (open: boolean) => void; title: string; text: string }) {
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-ink/40" />
        <Dialog.Content className="fixed inset-x-4 top-1/2 z-50 mx-auto max-w-sm -translate-y-1/2 rounded-xl border border-line bg-card p-5 shadow-2xl">
          <Dialog.Close aria-label="Close" className="absolute top-2 right-2 grid h-11 w-11 touch-manipulation place-items-center rounded-md transition-colors duration-150 hover:bg-line/50"><X size={18} /></Dialog.Close>
          <span className="grid h-10 w-10 place-items-center rounded-full bg-accent/10 text-accent"><Lock size={18} aria-hidden /></span>
          <Dialog.Title className="mt-4 pr-8 text-lg font-medium">{title}</Dialog.Title>
          <Dialog.Description className="mt-1 text-sm text-muted">{text}</Dialog.Description>
          <div className="mt-5"><Ways onNavigate={() => onOpenChange(false)} /></div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

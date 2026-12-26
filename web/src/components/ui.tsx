import { cva, type VariantProps } from "class-variance-authority";
import * as Label from "@radix-ui/react-label";
import { Inbox } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/cn";

/* One button anatomy: the visible box is the size below, and a ::before grows the touch target to 44px.
   Hover is gated to real pointers by Tailwind; press shrinks to 0.97; only named properties transition.
   Label is about half the height (1.4 line height), side padding twice the top and bottom. */
export const buttonStyles = cva(
  "relative inline-flex shrink-0 select-none items-center justify-center gap-2 whitespace-nowrap rounded-md font-medium leading-[1.4] touch-manipulation transition-[background-color,border-color,color,transform] duration-150 ease-out active:scale-[0.97] disabled:pointer-events-none disabled:opacity-40 motion-reduce:transition-none motion-reduce:active:scale-100",
  {
    variants: {
      variant: {
        primary: "bg-accent text-accent-ink hover:bg-accent/90",
        tonal: "bg-accent/10 text-accent hover:bg-accent/15",
        quiet: "border border-line bg-card hover:border-muted/60",
        ghost: "text-muted hover:bg-line/50 hover:text-ink",
        danger: "border border-danger/40 bg-card text-danger hover:bg-danger/10",
      },
      size: {
        md: "h-11 px-5 text-sm md:h-10",
        sm: "h-9 px-4 text-sm before:absolute before:inset-x-0 before:-inset-y-[5px] before:content-['']",
        icon: "h-11 w-11",
      },
    },
    defaultVariants: { variant: "primary", size: "md" },
  },
);

export function Button({
  className,
  variant,
  size,
  type = "button",
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & VariantProps<typeof buttonStyles>) {
  return <button type={type} className={cn(buttonStyles({ variant, size }), className)} {...props} />;
}

export const fieldStyles = "h-11 w-full rounded-md border border-line bg-card px-4 text-base leading-[1.4] transition-colors duration-150 placeholder:text-muted/80 hover:border-muted/60 focus:border-muted aria-invalid:border-danger disabled:opacity-50";

export function Field(props: React.InputHTMLAttributes<HTMLInputElement>) {
  return <input {...props} className={cn(fieldStyles, props.className)} />;
}

export function Select(props: React.SelectHTMLAttributes<HTMLSelectElement>) {
  return <select {...props} className={cn(fieldStyles, "pr-8", props.className)} />;
}

/** A visible label above a control, tied to it by `htmlFor`. The label sits closer to its control than to the field above. */
export function Labeled({ htmlFor, label, hint, children, className }: { htmlFor: string; label: string; hint?: string; children: React.ReactNode; className?: string }) {
  return (
    <div className={cn("flex flex-col gap-1.5", className)}>
      <Label.Root htmlFor={htmlFor} className="text-sm font-medium">{label}</Label.Root>
      {children}
      {hint ? <p className="text-sm text-muted">{hint}</p> : null}
    </div>
  );
}

export function FormField({ id, label, hint, children }: { id: string; label: string; hint?: string; children: React.ReactNode }) {
  return <Labeled htmlFor={id} label={label} hint={hint}>{children}</Labeled>;
}

/** What is empty, why or what goes here, and the next step. */
export function Empty({ icon: Icon = Inbox, title, text, children }: { icon?: LucideIcon; title: string; text: string; children?: React.ReactNode }) {
  return (
    <div className="mt-6 flex flex-col items-start gap-1 rounded-lg border border-dashed border-line bg-card px-6 py-8">
      <Icon size={20} className="text-muted" aria-hidden />
      <h2 className="mt-3 text-base font-medium">{title}</h2>
      <p className="max-w-md text-sm text-muted">{text}</p>
      {children ? <div className="mt-3">{children}</div> : null}
    </div>
  );
}

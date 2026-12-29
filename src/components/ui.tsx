import type { ReactNode } from "react";
import Link from "next/link";

const base = "items-center justify-center gap-2 rounded-2xl font-semibold disabled:opacity-50";

export const button = {
  primary: `inline-flex min-h-13 px-6 bg-accent text-on-accent ${base}`,
  secondary: `inline-flex min-h-13 px-6 bg-surface text-ink ${base}`,
  small: `inline-flex min-h-11 px-4 bg-accent-soft text-sm text-ink ${base}`,
  danger: `inline-flex min-h-11 px-4 bg-accent-soft text-sm text-danger ${base}`,
};

export const field =
  "w-full min-h-12 rounded-2xl border border-line bg-surface px-4 text-base font-medium text-ink placeholder:text-muted";

export function PageTitle({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return (
    <header className="flex min-h-11 items-center justify-between gap-3">
      <h1 className="min-w-0 text-3xl leading-tight font-bold break-words">{children}</h1>
      {action}
    </header>
  );
}

export function SectionTitle({ children }: { children: ReactNode }) {
  return <h2 className="mb-2 text-base font-semibold">{children}</h2>;
}

export function Card({ title, subtitle, children }: { title: string; subtitle?: string; children: ReactNode }) {
  return (
    <section className="rounded-3xl bg-surface p-4">
      <h2 className="text-base font-semibold">{title}</h2>
      {subtitle && <p className="mt-0.5 text-xs text-muted">{subtitle}</p>}
      <div className="mt-4">{children}</div>
    </section>
  );
}

/** Horizontal meter. `share` runs from 0 to 1. */
export function Meter({ share }: { share: number }) {
  return (
    <div className="h-1.5 overflow-hidden rounded-full bg-line">
      <div className="h-full rounded-full bg-accent" style={{ width: `${share * 100}%` }} />
    </div>
  );
}

export function Loading() {
  return (
    <div role="status" className="space-y-3 motion-safe:animate-pulse">
      <span className="sr-only">Loading…</span>
      <div className="h-12 rounded-2xl bg-surface" />
      <div className="h-28 rounded-3xl bg-surface" />
      <div className="h-20 rounded-3xl bg-surface" />
      <div className="h-20 rounded-3xl bg-surface" />
    </div>
  );
}

export function ErrorText({ children }: { children: ReactNode }) {
  return <p role="alert" className="rounded-2xl bg-surface p-4 text-sm text-danger">{children}</p>;
}

/** Explains why a screen has nothing to show, with an optional next step. */
export function EmptyState({ title, children, action }: {
  title: string; children?: ReactNode; action?: { href: string; label: string };
}) {
  return (
    <div className="flex flex-col items-center pt-16 text-center">
      <h1 className="text-2xl font-bold">{title}</h1>
      {children && <p className="mt-2 text-muted">{children}</p>}
      {action && <Link href={action.href} className={`mt-6 ${button.primary}`}>{action.label}</Link>}
    </div>
  );
}

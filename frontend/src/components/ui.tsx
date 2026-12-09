import Link from "next/link";
import type { ReactNode } from "react";
import { IconChevronRight } from "./icons";

export type Tone = "ok" | "warn" | "risk" | "info" | "neutral";

const SOFT: Record<Tone, string> = {
  ok: "bg-ok/10 text-ok",
  warn: "bg-warn/10 text-warn",
  risk: "bg-risk/10 text-risk",
  info: "bg-info/10 text-info",
  neutral: "bg-black/[0.05] text-muted",
};
const DOT: Record<Tone, string> = {
  ok: "bg-ok",
  warn: "bg-warn",
  risk: "bg-risk",
  info: "bg-info",
  neutral: "bg-subtle",
};

export function Badge({ tone = "neutral", children }: { tone?: Tone; children: ReactNode }) {
  return (
    <span className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-medium ${SOFT[tone]}`}>
      <span className={`h-1.5 w-1.5 rounded-full ${DOT[tone]}`} />
      {children}
    </span>
  );
}

export function toneFor(value: string | null | undefined): Tone {
  switch (value) {
    case "no_indications":
    case "reconciled":
    case "resolved":
    case "reviewed":
    case "approved_internal":
      return "ok";
    case "risk_identified":
    case "discrepancy":
    case "open":
    case "not_approved":
      return "risk";
    case "insufficient_information":
    case "incomplete":
    case "pending_verification":
    case "justification_requested":
    case "in_review":
    case "pending_review":
      return "warn";
    case "in_transit":
      return "info";
    default:
      return "neutral";
  }
}

export function PageHeader({ title, subtitle, actions, back }: { title: string; subtitle?: string; actions?: ReactNode; back?: { href: string; label: string } }) {
  return (
    <header className="mb-8 sm:mb-10">
      {back ? (
        <Link href={back.href} className="mb-3 inline-flex items-center gap-0.5 text-sm text-link hover:underline">
          <IconChevronRight className="h-4 w-4 rotate-180" />
          {back.label}
        </Link>
      ) : null}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          <h1 className="text-[2rem] font-semibold leading-tight tracking-tight sm:text-5xl">{title}</h1>
          {subtitle ? <p className="mt-2 max-w-2xl text-base text-muted sm:text-lg">{subtitle}</p> : null}
        </div>
        {actions ? <div className="flex shrink-0 flex-wrap gap-2">{actions}</div> : null}
      </div>
    </header>
  );
}

export function Card({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <div className={`rounded-3xl bg-surface p-5 shadow-[0_1px_3px_rgba(0,0,0,0.04)] sm:p-7 ${className}`}>{children}</div>;
}

export function Section({ title, children, aside, className = "" }: { title: string; children: ReactNode; aside?: ReactNode; className?: string }) {
  return (
    <section className={`mb-6 ${className}`}>
      <Card>
        <div className="mb-4 flex items-baseline justify-between gap-3">
          <h2 className="text-xl font-semibold tracking-tight">{title}</h2>
          {aside ? <div className="text-sm text-muted">{aside}</div> : null}
        </div>
        {children}
      </Card>
    </section>
  );
}

/** Collapsible section for secondary information: closed by default to keep pages calm. */
export function Disclosure({ title, aside, children, defaultOpen = false }: { title: string; aside?: ReactNode; children: ReactNode; defaultOpen?: boolean }) {
  return (
    <details open={defaultOpen} className="group mb-6 rounded-3xl bg-surface shadow-[0_1px_3px_rgba(0,0,0,0.04)]">
      <summary className="flex cursor-pointer select-none items-center justify-between gap-3 p-5 sm:px-7">
        <span className="text-xl font-semibold tracking-tight">{title}</span>
        <span className="flex items-center gap-2 text-sm text-muted">
          {aside}
          <IconChevronRight className="disclosure-chevron h-4 w-4 transition-transform" />
        </span>
      </summary>
      <div className="px-5 pb-5 sm:px-7 sm:pb-7">{children}</div>
    </details>
  );
}

/** Grouped list, like iOS Settings. Rows stack nicely on phones and desktops alike. */
export function List({ children }: { children: ReactNode }) {
  return <ul className="-mx-2 divide-y divide-hairline/70">{children}</ul>;
}

export function ListRow({
  title,
  subtitle,
  trailing,
  href,
  onClick,
  active,
}: {
  title: ReactNode;
  subtitle?: ReactNode;
  trailing?: ReactNode;
  href?: string;
  onClick?: () => void;
  active?: boolean;
}) {
  const interactive = Boolean(href || onClick);
  // On phones the trailing block drops below the text so titles never get squeezed.
  const body = (
    <>
      <div className="flex min-w-0 flex-1 flex-col gap-2 sm:flex-row sm:items-center sm:gap-4">
        <div className="min-w-0 flex-1">
          <div className="font-medium">{title}</div>
          {subtitle ? <div className="mt-0.5 text-sm text-muted">{subtitle}</div> : null}
        </div>
        {trailing ? <div className="flex shrink-0 flex-wrap items-center gap-1.5 text-sm sm:flex-col sm:items-end sm:gap-1 sm:text-right">{trailing}</div> : null}
      </div>
      {interactive ? <IconChevronRight className="h-4 w-4 shrink-0 text-subtle" /> : null}
    </>
  );
  const cls = `flex w-full items-center gap-4 rounded-2xl px-2 py-3.5 text-left ${
    interactive ? "transition-colors hover:bg-black/[0.03]" : ""
  } ${active ? "bg-black/[0.05]" : ""}`;
  return (
    <li>
      {href ? (
        <Link href={href} className={cls}>
          {body}
        </Link>
      ) : onClick ? (
        <button type="button" onClick={onClick} className={cls}>
          {body}
        </button>
      ) : (
        <div className={cls}>{body}</div>
      )}
    </li>
  );
}

/** "A → B" with an SVG arrow, so it renders the same on every device and font. */
export function Route({ from, to }: { from: ReactNode; to: ReactNode }) {
  return (
    <span className="inline">
      {from}
      <svg viewBox="0 0 24 24" width="14" height="14" aria-label="a" className="mx-1.5 inline -translate-y-px text-subtle" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M5 12h14M13 6l6 6-6 6" />
      </svg>
      {to}
    </span>
  );
}

export function Stat({ label, value, hint, tone }: { label: string; value: ReactNode; hint?: ReactNode; tone?: Tone }) {
  const color = tone === "risk" ? "text-risk" : tone === "ok" ? "text-ok" : tone === "warn" ? "text-warn" : "text-ink";
  return (
    <div>
      <div className="text-sm text-muted">{label}</div>
      <div className={`mt-1 text-2xl font-semibold tracking-tight sm:text-3xl ${color}`}>{value}</div>
      {hint ? <div className="mt-1 text-xs text-subtle">{hint}</div> : null}
    </div>
  );
}

export function Notice({ children, tone = "info" }: { children: ReactNode; tone?: Tone }) {
  return <div className={`mb-6 rounded-2xl px-4 py-3 text-sm leading-relaxed ${SOFT[tone]}`}>{children}</div>;
}

export function Loading({ label = "Cargando" }: { label?: string }) {
  return (
    <div className="flex items-center gap-3 py-10 text-sm text-muted" role="status">
      <span className="h-4 w-4 animate-spin rounded-full border-2 border-hairline border-t-muted" />
      {label}
    </div>
  );
}

export function ErrorBox({ message }: { message: string }) {
  return <Notice tone="risk">{message}</Notice>;
}

export function Empty({ children }: { children: ReactNode }) {
  return <p className="py-8 text-center text-sm text-muted">{children}</p>;
}

export function FinePrint({ children }: { children: ReactNode }) {
  return <p className="mt-3 text-xs leading-relaxed text-subtle">{children}</p>;
}

const BTN_BASE =
  "inline-flex items-center justify-center gap-2 rounded-full px-5 py-2.5 text-sm font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-40";
const BTN_STYLE = {
  primary: "bg-accent text-white hover:bg-accent-hover",
  secondary: "bg-black/[0.06] text-ink hover:bg-black/[0.1]",
};

export function Button({
  children,
  variant = "primary",
  className = "",
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & { variant?: "primary" | "secondary" }) {
  return (
    <button {...props} className={`${BTN_BASE} ${BTN_STYLE[variant]} ${className}`}>
      {children}
    </button>
  );
}

export function ButtonLink({ href, children, variant = "primary", external }: { href: string; children: ReactNode; variant?: "primary" | "secondary"; external?: boolean }) {
  const cls = `${BTN_BASE} ${BTN_STYLE[variant]}`;
  return external ? (
    <a href={href} className={cls}>
      {children}
    </a>
  ) : (
    <Link href={href} className={cls}>
      {children}
    </Link>
  );
}

/** iOS-style segmented control. */
export function Segmented<T extends string>({ value, options, onChange }: { value: T; options: { value: T; label: string }[]; onChange: (v: T) => void }) {
  return (
    <div className="inline-flex rounded-full bg-black/[0.06] p-1 text-sm">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          onClick={() => onChange(o.value)}
          className={`rounded-full px-3.5 py-1.5 font-medium transition-all ${value === o.value ? "bg-surface text-ink shadow-sm" : "text-muted hover:text-ink"}`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

export const inputCls =
  "w-full rounded-xl border border-hairline bg-surface px-4 py-3 text-[15px] outline-none transition focus:border-accent focus:ring-4 focus:ring-accent/15";

export const linkCls = "text-link hover:underline";

export const DISCLAIMER =
  "Esta plataforma apoya la recopilación y revisión de evidencias para la diligencia debida. No constituye una certificación ni sustituye las responsabilidades legales del operador.";

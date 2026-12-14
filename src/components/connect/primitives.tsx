import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { Heading, HeadingActions, HeadingContent, HeadingDescription, HeadingTitle } from "@/components/ui/heading";
import type { Risk } from "@/data/contracts";
import { Sparkles } from "lucide-react";

/** The one page header used on every screen: optional back link + label, title, badges, inline controls, description and actions. */
export function PageHeader({ eyebrow, title, description, right, back, badges, inline, className, level = 1 }: { level?: 1 | 2; eyebrow?: ReactNode; title: ReactNode; description?: ReactNode; right?: ReactNode; back?: ReactNode; badges?: ReactNode; inline?: ReactNode; className?: string }) {
  return (
    <Heading appearance="ghost" className={cn("mb-section", className)}>
      <HeadingContent>
        {(back || eyebrow) && <div className="flex items-center gap-2 text-[11px] font-medium uppercase tracking-widest text-muted-foreground">{back}{eyebrow}</div>}
        <div className="flex flex-wrap items-center gap-2.5">
          <HeadingTitle level={level}>{title}</HeadingTitle>
          {badges}
          {inline}
        </div>
        {description && <HeadingDescription>{description}</HeadingDescription>}
      </HeadingContent>
      {right && <HeadingActions>{right}</HeadingActions>}
    </Heading>
  );
}

/** Shared centered message for empty, not-found and not-allowed states. */
export function EmptyState({ title, description, actions }: { title: string; description?: ReactNode; actions?: ReactNode }) {
  return (
    <div className="mx-auto mt-16 max-w-md rounded-lg border bg-card p-6 text-center">
      <h1 className="text-lg font-semibold">{title}</h1>
      {description && <p className="mt-2 text-sm text-muted-foreground">{description}</p>}
      {actions && <div className="mt-4 flex justify-center gap-2">{actions}</div>}
    </div>
  );
}

export function Panel({ title, description, right, children, padded = true, className }: { title: string; description?: string; right?: ReactNode; children: ReactNode; padded?: boolean; className?: string }) {
  return (
    <section className={cn("mb-6 rounded-sm border bg-card", className)}>
      <header className="flex flex-wrap items-start justify-between gap-4 border-b p-4">
        <div>
          <h2 className="text-base font-semibold leading-5">{title}</h2>
          {description && <p className="mt-1 text-xs text-muted-foreground">{description}</p>}
        </div>
        {right}
      </header>
      <div className={padded ? "p-4" : ""}>{children}</div>
    </section>
  );
}

export function KpiCard({ label, value, sub, tone = "neutral" }: { label: string; value: string; sub?: string; tone?: "favorable" | "unfavorable" | "neutral" }) {
  return (
    <div
      className={cn(
        "rounded-sm border border-l-[3px] bg-card p-4",
        tone === "favorable" ? "border-l-favorable" : tone === "unfavorable" ? "border-l-unfavorable" : "border-l-primary",
      )}
    >
      <div className="text-[11px] uppercase tracking-wider text-muted-foreground">{label}</div>
      <div className="mt-2 text-2xl font-semibold">{value}</div>
      {sub && <div className="mt-1 text-[11px] text-muted-foreground">{sub}</div>}
    </div>
  );
}

export function RiskPill({ risk }: { risk: Risk | null }) {
  if (!risk) return <Pill tone="favorable">In playbook</Pill>;
  return <Pill tone={risk === "high" ? "unfavorable" : risk === "medium" ? "primary" : "neutral"}>{risk} risk</Pill>;
}

export function Pill({ children, tone = "neutral" }: { children: ReactNode; tone?: "favorable" | "unfavorable" | "primary" | "neutral" }) {
  return (
    <span
      className={cn(
        "inline-flex items-center whitespace-nowrap rounded-sm px-2 py-0.5 text-[11px] font-medium capitalize",
        tone === "favorable" && "bg-favorable-soft text-favorable",
        tone === "unfavorable" && "bg-unfavorable-soft text-unfavorable",
        tone === "primary" && "bg-primary-soft text-foreground",
        tone === "neutral" && "bg-muted text-muted-foreground",
      )}
    >
      {children}
    </span>
  );
}

export function AgentStrip({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="mb-6 flex items-start gap-3 rounded-sm border border-primary bg-primary-soft p-4">
      <Sparkles className="mt-0.5 h-4 w-4 shrink-0" />
      <div className="text-sm">
        <div className="font-semibold">{title}</div>
        <div className="mt-1 text-muted-foreground">{children}</div>
      </div>
    </div>
  );
}

export function Bar({ value, tone = "primary" }: { value: number; tone?: "primary" | "favorable" | "unfavorable" }) {
  return (
    <div className="h-1.5 w-full rounded-full bg-muted">
      <div
        className={cn("h-1.5 rounded-full", tone === "primary" ? "bg-primary" : tone === "favorable" ? "bg-favorable" : "bg-unfavorable")}
        style={{ width: `${Math.min(100, Math.max(0, value))}%` }}
      />
    </div>
  );
}

export const th = "px-3 py-2 text-left text-[11px] font-medium uppercase tracking-wider text-muted-foreground";
export const td = "px-3 py-2.5 text-sm border-t";

/** Compact one-line metric strip used at the top of every Contracts page. */
export function SummaryStrip({ label, items }: { label: string; items: { label: string; value: string | number; tone?: "favorable" | "unfavorable" | "primary" | "neutral" }[] }) {
  return (
    <div className="mb-3 flex flex-wrap gap-x-6 gap-y-2 border-y py-2 text-xs" aria-label={label}>
      {items.map((s) => (
        <div key={s.label} className="flex items-baseline gap-2">
          <span className="text-muted-foreground">{s.label}</span>
          <strong className={cn("text-base tabular-nums", s.tone === "unfavorable" ? "text-unfavorable" : s.tone === "favorable" ? "text-favorable" : s.tone === "primary" ? "text-primary" : "")}>{s.value}</strong>
        </div>
      ))}
    </div>
  );
}

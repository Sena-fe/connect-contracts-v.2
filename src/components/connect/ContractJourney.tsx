import { Link } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { Award, Check, Circle, Minus } from "lucide-react";
import { toast } from "sonner";
import { SlaPill } from "@/components/connect/SlaChip";
import type { SlaState } from '@/lib/contract-extras';
import { useRequests } from "@/components/connect/RequestContext";
import { contractJourney, journeyBadges, journeyProgress, journeyStatus, journeyTimingState, type JourneyKey, type JourneyStep } from "@/lib/contract-journey";
import { DEMO_AS_OF, repositoryRows, type RepositoryRow } from "@/data/contracts";

type Ctx = ReturnType<typeof useRequests>;
export function journeyFor(row: Pick<RepositoryRow, "id" | "stage">, ctx: Ctx): JourneyStep[] {
  return contractJourney({ id: row.id, stage: row.stage, slaTargets: ctx.slaTargets, asOf: DEMO_AS_OF, requests: ctx.requests, drafts: ctx.drafts, negotiations: ctx.negotiations, approvals: ctx.approvals, packets: ctx.signaturePackets, obligations: ctx.obligations, closed: ctx.repositoryRecords.some(r => r.id === row.id && r.archived && r.archiveReason.startsWith("Closed out")) });
}

/** Thin circular completion indicator. */
export function ProgressRing({ pct, size = 28, label, timingState }: { pct: number; size?: number; label?: string; timingState?: SlaState | undefined }) {
  const r = (size - 4) / 2, c = 2 * Math.PI * r;
  return <span className="relative inline-grid shrink-0 place-items-center" style={{ width: size, height: size }} role="img" aria-label={`${label ?? `${pct}% complete`}${timingState ? ` · SLA ${timingState}` : ''}`}>
    <svg aria-hidden="true" width={size} height={size} className="-rotate-90">
      <circle cx={size / 2} cy={size / 2} r={r} fill="none" strokeWidth={3} className="stroke-muted" />
      <circle cx={size / 2} cy={size / 2} r={r} fill="none" strokeWidth={3} strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c * (1 - pct / 100)} className={`transition-[stroke-dashoffset,stroke] duration-700 motion-reduce:transition-none ${timingState === 'Breached' ? 'stroke-destructive' : timingState === 'At risk' ? 'stroke-primary' : timingState === 'On track' || pct === 100 ? "stroke-favorable" : "stroke-primary"}`} />
    </svg>
    {size >= 40 && <span className="absolute text-[11px] font-semibold tabular-nums">{pct}%</span>}
  </span>;
}

export function JourneyProgressCell({ row }: { row: Pick<RepositoryRow, "id" | "stage"> }) {
  const ctx = useRequests(); const steps = journeyFor(row, ctx); const p = journeyProgress(steps);
  const health = journeyTimingState(steps);
  return <span className="inline-flex items-center gap-2 whitespace-nowrap"><ProgressRing pct={p.pct} size={22} timingState={health} /><span><span className="text-sm font-medium">{journeyStatus(steps)}</span><span className={`block text-xs tabular-nums ${health === 'Breached' ? 'text-destructive' : 'text-muted-foreground'}`}>{p.pct}% · {health ?? `${p.done}/${p.total}`}</span></span></span>;
}

/** Horizontal end-to-end journey for one contract; each step opens the screen where that step happens. */
export function ContractJourney({ row, onObligations }: { row: RepositoryRow; onObligations: () => void }) {
  const ctx = useRequests();
  const steps = journeyFor(row, ctx);
  const progress = journeyProgress(steps);
  const health = journeyTimingState(steps);
  const activeTiming = steps.find(s => s.timing?.state === health && s.state !== 'done' && !s.timing?.completedAt)?.timing;
  const overdue = ctx.obligations.filter(o => o.contract.id === row.id && o.status === "Overdue").length;
  const badges = journeyBadges(steps, overdue);
  const draftId = steps.find(s => s.key === "draft")?.state !== "skipped";
  const link = (key: JourneyKey, body: React.ReactNode, cls: string) => {
    if (key === "closed") return <Link to="/close-out/$id" params={{ id: row.id }} className={cls}>{body}</Link>;
    if (key === "obligations") return <button type="button" onClick={onObligations} className={cls}>{body}</button>;
    if (key === "request") { const rid = ctx.drafts.find(d => d.id === row.id)?.requestId; return <Link to="/requests" search={rid ? { requestId: rid } : {}} className={cls}>{body}</Link>; }
    if ((key === "draft" || key === "legal") && draftId) return <Link to="/contract-creation" search={{ contractId: row.id, step: "authoring" }} className={cls}>{body}</Link>;
    if (key === "negotiation" && ctx.negotiations.some(n => n.id === row.id)) return <Link to="/contract-creation" search={{ contractId: row.id, step: "supplier-review" }} className={cls}>{body}</Link>;
    if (key === "approval" || key === "signature") return <Link to="/approvals-signature" search={{ contractId: row.id, step: key === "signature" ? "signature" : "approvals" }} className={cls}>{body}</Link>;
    return <div className={cls}>{body}</div>;
  };
  return <section aria-label="Contract journey" className="mb-5 rounded-lg border bg-card">
    <div className="flex flex-wrap items-center gap-3 border-b px-4 py-2.5">
      <ProgressRing pct={progress.pct} size={44} timingState={health} />
      <div className="min-w-0"><p className="text-sm font-semibold">{journeyStatus(steps)} · {progress.done} of {progress.total} steps</p><div className="mt-1 h-1.5 w-48 overflow-hidden rounded-full bg-muted"><div className={`h-full rounded-full transition-all duration-700 ${progress.pct === 100 ? "bg-favorable" : "bg-primary"}`} style={{ width: `${progress.pct}%` }} /></div></div>
      <div className="ml-auto flex flex-wrap gap-1.5">{activeTiming && <SlaPill state={activeTiming.state} days={activeTiming.days} target={activeTiming.target} />}{badges.map(b => <span key={b} className="inline-flex items-center gap-1 rounded-full border border-favorable/40 bg-favorable/10 px-2 py-0.5 text-xs font-medium"><Award className="size-3.5 text-favorable" />{b}</span>)}</div>
    </div>
    <ol className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8">
      {steps.map((s, n) => {
        const icon = s.state === "done" ? <Check className="size-3.5" /> : s.state === "skipped" ? <Minus className="size-3.5" /> : <Circle className="size-2.5 fill-current" />;
        const tone = s.state === "done" ? "bg-favorable text-background" : s.state === "current" ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground";
        return <li key={s.key} className="min-w-0 border-b border-r last:border-r-0 lg:border-b-0">
          {link(s.key, <>
            <span className="flex items-center gap-2"><span className={`grid size-6 shrink-0 place-items-center rounded-full ${tone}`}>{icon}</span><span className={`truncate text-sm ${s.state === "current" ? "font-semibold" : "font-medium"}`}>{n + 1}. {s.label}</span></span>
            <span className="mt-1 block truncate text-xs text-muted-foreground">{s.state === "current" ? "Now · " : ""}{s.detail}</span>
            {s.timing ? <span className={`mt-1.5 block text-[11px] tabular-nums ${s.timing.state === 'Breached' ? 'text-destructive' : 'text-muted-foreground'}`}>
              <span className="block">Started {s.timing.startedAt}</span>
              <span className="block">Due {s.timing.dueAt}</span>
              <span className="block">{s.timing.completedAt ? `Finished ${s.timing.completedAt}` : `${s.timing.days}/${s.timing.target}d · ${s.timing.state}`}</span>
              {s.timing.completedAt && <span className="block">{s.timing.days}/{s.timing.target}d · {s.timing.state === 'Breached' ? 'Completed late' : 'Within target'}</span>}
            </span> : s.state !== 'skipped' && s.key !== 'closed' && s.key !== 'obligations' && <span className="mt-1.5 block text-[11px] text-muted-foreground">{s.state === 'todo' ? 'Date set when started' : 'Dates not recorded'}</span>}
          </>, `block w-full p-3 text-left transition-colors hover:bg-muted/50 ${s.state === "current" ? "bg-primary-soft/40" : ""}`)}
        </li>;
      })}
    </ol>
  </section>;
}

const MILESTONE: Partial<Record<JourneyKey, string>> = { draft: "Draft ready", legal: "Legal cleared", negotiation: "Supplier agreed", approval: "Approved", signature: "Contract live", closed: "Contract closed out" };

/** Watches every contract's journey in session memory and celebrates newly completed steps. */
export function JourneyMilestones() {
  const ctx = useRequests();
  const seen = useRef<Map<string, Set<JourneyKey>> | null>(null);
  const [burst, setBurst] = useState(0);
  const rows = repositoryRows(ctx.drafts, ctx.approvals, ctx.signaturePackets, ctx.negotiations, ctx.repositoryRecords);
  const snapshot = rows.map(r => [r, journeyFor(r, ctx)] as const);
  useEffect(() => {
    const first = !seen.current; if (!seen.current) seen.current = new Map();
    for (const [row, steps] of snapshot) {
      const done = new Set(steps.filter(s => s.state === "done").map(s => s.key));
      const prev = seen.current.get(row.id);
      if (!first && prev) for (const k of done) if (!prev.has(k) && MILESTONE[k]) {
        const next = steps.find(s => s.state === "current");
        toast.success(`${MILESTONE[k]} · ${row.id}`, { description: `${journeyProgress(steps).pct}% complete${next ? ` · Next: ${next.label}` : ""}` });
        if (k === "signature") setBurst(b => b + 1);
      }
      seen.current.set(row.id, done);
    }
  });
  if (!burst) return null;
  return <div key={burst} aria-hidden className="confetti pointer-events-none fixed inset-0 z-[100] overflow-hidden">
    {Array.from({ length: 36 }, (_, i) => <span key={i} style={{ left: `${(i * 37) % 100}%`, animationDelay: `${(i % 9) * 60}ms` }} className={i % 3 === 0 ? "bg-primary" : i % 3 === 1 ? "bg-favorable" : "bg-accent"} />)}
  </div>;
}

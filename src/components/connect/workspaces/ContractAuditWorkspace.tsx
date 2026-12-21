import { NativeSelect } from "@/components/ui/select";
import { useState } from "react";
import { Download, History, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Pill } from "@/components/connect/primitives";
import { useRequests } from "@/components/connect/RequestContext";
import { AUDIT_CATEGORIES, contractAuditTimeline, filterContractAudit } from "@/lib/contract-audit";
import type { RepositoryRow, RepositoryState } from "@/data/contracts";

export function ContractAuditWorkspace({ row, state }: { row: RepositoryRow; state: RepositoryState }) {
  const { negotiations, approvals, signaturePackets } = useRequests();
  const [category, setCategory] = useState("All");
  const [query, setQuery] = useState("");
  const events = contractAuditTimeline(row, state, negotiations, approvals, signaturePackets);
  const filtered = filterContractAudit(events, category, query);
  const appliedAmendments = (state.changes ?? []).filter(change => change.kind === 'Amendment' && change.status === 'Applied').slice().sort((a, b) => a.baseVersion - b.baseVersion);
  function exportEvents() {
    const rows = [["Contract", "Category", "Date", "Actor", "Event", "Reference", "Note", "Details"], ...filtered.map(e => [row.id, e.category, e.date ?? "Not recorded", e.actor, e.title, e.reference, e.note, e.details.join("\n\n")])];
    const url = URL.createObjectURL(new Blob([rows.map(r => r.map(v => `"${v.replace(/"/g, '""')}"`).join(",")).join("\r\n")], { type: "text/csv" }));
    const a = document.createElement("a"); a.href = url; a.download = `${row.id}-audit.csv`; a.click(); URL.revokeObjectURL(url);
  }
  return <section className="space-y-6">
    <section className="rounded-md border bg-card p-4">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2"><div><h2 className="font-semibold">Contract evolution</h2><p className="mt-0.5 text-xs text-muted-foreground">The executed agreement changes as soon as each amendment is signed, even when its new dates begin later.</p></div><Pill>{appliedAmendments.length} amendment{appliedAmendments.length === 1 ? '' : 's'}</Pill></div>
      {appliedAmendments.length ? <ol className="space-y-2">{appliedAmendments.map(change => {
        const delta = change.terms.value - change.before.value;
        const datesChanged = change.terms.start !== change.before.start || change.terms.end !== change.before.end;
        const paymentChanged = change.terms.paymentTerms !== change.before.paymentTerms || change.terms.paymentTermMethod !== change.before.paymentTermMethod || change.terms.paymentRunFrequency !== change.before.paymentRunFrequency;
        return <li key={change.id} className="rounded-sm border bg-background p-3">
          <div className="flex flex-wrap items-start justify-between gap-2"><div><p className="text-sm font-medium">{change.title}</p><p className="mt-0.5 text-xs text-muted-foreground">{change.id} · signed {change.effectiveDate} · contract v{change.baseVersion} → v{change.baseVersion + 1}</p></div><Pill>Applied</Pill></div>
          <div className="mt-3 grid gap-2 text-xs sm:grid-cols-3"><p><span className="block text-muted-foreground">Committed spend</span><span className="font-medium tabular-nums">{fmtMoney(change.before.value)} → {fmtMoney(change.terms.value)}</span><span className="ml-1 text-muted-foreground">({delta >= 0 ? '+' : ''}{fmtMoney(delta)})</span></p>{datesChanged && <p><span className="block text-muted-foreground">Contract dates</span><span className="font-medium tabular-nums">{change.before.start} – {change.before.end || 'Perpetual'} → {change.terms.start} – {change.terms.end || 'Perpetual'}</span></p>}{paymentChanged && <p><span className="block text-muted-foreground">Payment terms</span><span className="font-medium">{change.before.paymentTermMethod ?? 'Net'} {change.before.paymentTerms} → {change.terms.paymentTermMethod ?? 'Net'} {change.terms.paymentTerms}{change.terms.paymentRunFrequency ? ` · ${change.terms.paymentRunFrequency}` : ''}</span></p>}</div>
        </li>;
      })}</ol> : <p className="rounded-sm border border-dashed px-3 py-5 text-center text-sm text-muted-foreground">No executed amendments have changed this contract yet.</p>}
    </section>
    <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
      <h2 className="flex items-center gap-2 font-semibold"><History className="size-4" />Audit timeline <span className="text-sm font-normal text-muted-foreground">{filtered.length} events</span></h2>
      <Button variant="outline" onClick={exportEvents}><Download className="size-4" />Export audit</Button>
    </div>
    <div className="mb-5 flex flex-wrap gap-3">
      <div className="relative min-w-48 flex-1"><Search className="absolute left-3 top-3 size-4 text-muted-foreground" /><Input aria-label="Search audit events" placeholder="Search events, people, versions…" className="pl-9" value={query} onChange={e => setQuery(e.target.value)} /></div>
      <NativeSelect aria-label="Audit event type" className="h-10 rounded-sm border bg-background px-3 text-sm" value={category} onChange={e => setCategory(e.target.value)}>
        {["All", ...AUDIT_CATEGORIES].map(c => <option key={c} value={c}>{c === "All" ? "All event types" : c}</option>)}
      </NativeSelect>
    </div>
    <p className="mb-5 text-xs text-muted-foreground">Session-only audit · dated events first; undated records retain source order. Historic timestamps and actors may not be recorded.</p>
    {!filtered.length && <p className="py-8 text-sm text-muted-foreground">No audit events match this selection.</p>}
    <ol className="space-y-5">
      {filtered.map(e => <li key={e.id} className="min-w-0 border-l-2 border-border pl-4">
        <div className="mb-2 flex flex-wrap items-center gap-3"><Pill>{e.category}</Pill><span className="text-xs text-muted-foreground">{e.date ?? "Date not recorded"}</span></div>
        <h3 className="break-words text-sm font-semibold">{e.title}</h3>
        <p className="mt-1 break-words text-xs text-muted-foreground">{e.actor} · {e.reference}</p>
        {e.note && <p className="mt-2 whitespace-pre-wrap break-words text-sm">{e.note}</p>}
        {!!e.details.length && <details className="mt-3 text-sm"><summary className="cursor-pointer text-primary">Review details ({e.details.length})</summary><div className="mt-3 space-y-3">{e.details.map((detail, i) => <pre key={i} className="whitespace-pre-wrap break-words border-t pt-3 font-sans text-sm">{detail}</pre>)}</div></details>}
      </li>)}
    </ol>
  </section>;
}

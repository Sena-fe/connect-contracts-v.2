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
  function exportEvents() {
    const rows = [["Contract", "Category", "Date", "Actor", "Event", "Reference", "Note", "Details"], ...filtered.map(e => [row.id, e.category, e.date ?? "Not recorded", e.actor, e.title, e.reference, e.note, e.details.join("\n\n")])];
    const url = URL.createObjectURL(new Blob([rows.map(r => r.map(v => `"${v.replace(/"/g, '""')}"`).join(",")).join("\r\n")], { type: "text/csv" }));
    const a = document.createElement("a"); a.href = url; a.download = `${row.id}-audit.csv`; a.click(); URL.revokeObjectURL(url);
  }
  return <section>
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
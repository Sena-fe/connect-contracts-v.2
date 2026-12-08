import { Link } from "@tanstack/react-router";
import { useRequests } from "@/components/connect/RequestContext";
import { SourceLink } from "@/components/connect/workspaces/HomeInsightsWorkspace";
import { Pill } from "@/components/connect/primitives";
import { fmtMoney, intelligenceReport, type IntelligenceFinding } from "@/data/contracts";

const MONEY: IntelligenceFinding["kind"][] = ["Budget variance", "Material price", "Payment terms"];
const RISK: IntelligenceFinding["kind"][] = ["Privacy", "Renewal"];
const PIPE: IntelligenceFinding["kind"][] = ["Negotiation", "Approval", "Signature"];

function Findings({ items, empty }: { items: IntelligenceFinding[]; empty: string }) {
  if (!items.length) return <p className="py-2 text-sm text-muted-foreground">{empty}</p>;
  return <ul className="divide-y">{items.slice(0, 4).map(f => <li key={f.id} className="flex items-start justify-between gap-3 py-2.5">
    <div className="min-w-0"><p className="flex items-center gap-2 truncate text-sm font-medium"><Pill tone={f.severity === "High" ? "unfavorable" : "primary"}>{f.kind}</Pill><span className="truncate">{f.supplier}</span></p><p className="mt-1 line-clamp-2 text-xs text-muted-foreground">{f.evidence}</p></div>
    <SourceLink finding={f} />
  </li>)}</ul>;
}

function Card({ title, sub, children }: { title: string; sub: string; children: React.ReactNode }) {
  return <section className="rounded-lg border bg-card p-4"><h2 className="font-semibold">{title}</h2><p className="mb-2 text-xs text-muted-foreground">{sub}</p>{children}</section>;
}

/** Short, action-only insights for the Buyer: money, risk and pipeline, each item opening its source. */
export function BuyerInsights() {
  const report = intelligenceReport(useRequests());
  const of = (kinds: IntelligenceFinding["kind"][]) => report.findings.filter(f => kinds.includes(f.kind));
  const top = report.suppliers.slice(0, 3);
  const pipeline = report.stages.filter(s => ["Request", "Authoring", "Negotiation", "Approval", "Signature"].includes(s.stage));
  return <div className="space-y-4">
    <Card title="Money" sub="Overspend, price changes and where commitments concentrate">
      <Findings items={of(MONEY)} empty="No spend or price issues." />
      <div className="mt-2 border-t pt-2 text-xs"><p className="mb-1 text-muted-foreground">Top suppliers by committed value</p>
        {top.map(s => <p key={s.supplier} className="flex justify-between py-0.5"><span>{s.supplier} · {s.count} contracts</span><span className="font-medium tabular-nums">{fmtMoney(s.value)}</span></p>)}</div>
    </Card>
    <Card title="Risk" sub="Data protection, renewal deadlines and overdue commitments">
      <Findings items={of(RISK)} empty="No open risks." />
    </Card>
    <Card title="Pipeline" sub="Contracts on their way and where they are stuck">
      <div className="mb-2 flex flex-wrap gap-2">{pipeline.map(s => <Link key={s.stage} to="/repository" className="rounded-full border px-3 py-1 text-xs hover:bg-muted">{s.stage} <strong className="tabular-nums">{s.count}</strong></Link>)}</div>
      <Findings items={of(PIPE)} empty="Nothing stuck." />
    </Card>
  </div>;
}

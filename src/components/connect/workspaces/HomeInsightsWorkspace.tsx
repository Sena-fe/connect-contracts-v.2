import { HandshakeLoader } from '@/components/connect/HandshakeLoader';
import { Link } from "@tanstack/react-router";
import { useState } from "react";
import { ArrowRight, Download, Search, RotateCcw, Sparkles, Save } from "lucide-react";
import { Bar, KpiCard, PageHeader, Pill, td, th } from "@/components/connect/primitives";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
} from "@/components/ui/sheet";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { useRequests } from "@/components/connect/RequestContext";
import {
  BUYER_POLICY,
  CATEGORIES,
  LEGAL_ENTITIES,
  STAGES,
  DEMO_AS_OF,
  fmtMoney,
  intelligenceReport,
  intelligenceBrief,
  emptyIntelligenceFilter,
  updateIntelligenceAction,
  saveIntelligenceSnapshot,
  currentMaterialPrice,
  simulateAI,
  type IntelligenceFinding,
  type IntelligenceSnapshot,
} from "@/data/contracts";

const field = "rounded-sm border bg-background px-3 py-2 text-sm";
const number = (n: number) => n.toLocaleString("en-US", { maximumFractionDigits: 2 });
function download(name: string, data: string, type = "text/plain") {
  const url = URL.createObjectURL(new Blob([data], { type }));
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  URL.revokeObjectURL(url);
}
export function SourceLink({ finding }: { finding: IntelligenceFinding }) {
  const props = { variant: "outline" as const, size: "sm" as const, asChild: true };
  if (finding.destination === "renewals")
    return (
      <Button {...props}>
        <Link to="/renewals" search={{ contractId: finding.contractId }}>
          Open renewal
          <ArrowRight className="size-3" />
        </Link>
      </Button>
    );
  if (finding.destination === "obligations")
    return (
      <Button {...props}>
        <Link to="/obligations" search={{ obligationId: finding.sourceId }}>
          Open obligation
          <ArrowRight className="size-3" />
        </Link>
      </Button>
    );
  if (finding.destination === "negotiation")
    return (
      <Button {...props}>
        <Link
          to="/contract-creation"
          search={{ contractId: finding.contractId, step: "supplier-review" }}
        >
          Open supplier review
          <ArrowRight className="size-3" />
        </Link>
      </Button>
    );
  if (finding.destination === "execution")
    return (
      <Button {...props}>
        <Link to="/approvals-signature">
          Open approvals & signature
          <ArrowRight className="size-3" />
        </Link>
      </Button>
    );
  if (finding.destination === "prices")
    return (
      <Button {...props}>
        <Link to="/price-sheet">
          Open Price Sheet
          <ArrowRight className="size-3" />
        </Link>
      </Button>
    );
  return (
    <Button {...props}>
      <Link to="/repository/$id" params={{ id: finding.contractId }}>
        Open contract
        <ArrowRight className="size-3" />
      </Link>
    </Button>
  );
}
export function HomeInsightsWorkspace() {
  const context = useRequests();
  const [filter, setFilter] = useState(emptyIntelligenceFilter);
  const [tab, setTab] = useState("Overview");
  const [kind, setKind] = useState("All");
  const [severity, setSeverity] = useState("All");
  const [status, setStatus] = useState("All");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [actionStatus, setActionStatus] = useState<"Open" | "Assigned" | "Dismissed">("Assigned");
  const [actionOwner, setActionOwner] = useState("");
  const [note, setNote] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [brief, setBrief] = useState("");
  const [briefKey, setBriefKey] = useState("");
  const [saveOpen, setSaveOpen] = useState(false);
  const [name, setName] = useState("");
  const [snapshot, setSnapshot] = useState<IntelligenceSnapshot | null>(null);
  const [message, setMessage] = useState("");
  const report = intelligenceReport(context, filter);
  const scopeKey = JSON.stringify({
    filter,
    findings: report.findings,
    ids: report.rows.map((r) => [r.id, r.stage, r.value, r.owner]),
  });
  const currentBrief = briefKey === scopeKey ? brief : "";
  const selected = report.findings.find((f) => f.id === selectedId);
  const selectedAction = context.intelligenceActions.find((a) => a.findingId === selectedId);
  const triage = (id: string) =>
    context.intelligenceActions.find((a) => a.findingId === id)?.status ?? "Open";
  const visible = report.findings.filter(
    (f) =>
      (kind === "All" || f.kind === kind) &&
      (severity === "All" || f.severity === severity) &&
      (status === "All" || triage(f.id) === status),
  );
  const openFindings = report.findings.filter((f) => triage(f.id) !== "Dismissed");
  const allRows = intelligenceReport(context).rows;
  function open(f: IntelligenceFinding) {
    const a = context.intelligenceActions.find((a) => a.findingId === f.id);
    setSelectedId(f.id);
    setActionOwner(a?.owner || f.owner);
    setActionStatus(a?.status ?? "Assigned");
    setNote("");
    setError("");
  }
  function saveAction() {
    if (!selected) return;
    const a = updateIntelligenceAction(
      selected.id,
      actionStatus,
      actionOwner,
      note,
      selectedAction,
    );
    if (!a) {
      setError("Add a decision note and an owner for assigned findings.");
      return;
    }
    context.saveIntelligenceAction(a);
    setNote("");
    setError("");
    setMessage(`${selected.kind} · ${a.status}`);
  }
  async function generate() {
    setBusy(true);
    setMessage("");
    try {
      const result = await simulateAI(intelligenceBrief(report));
      setBrief(result);
      setBriefKey(scopeKey);
    } finally {
      setBusy(false);
    }
  }
  function saveReport() {
    const saved = saveIntelligenceSnapshot(report, filter, name, `INT-${Date.now()}`, currentBrief);
    if (!saved) return;
    context.saveIntelligenceSnapshot(saved);
    setSaveOpen(false);
    setTab("Reports");
    setMessage("Report snapshot saved for this session.");
  }
  function exportFindings() {
    const data = [
      [
        "As of",
        "Contract ID",
        "Supplier",
        "Type",
        "Severity",
        "Triage",
        "Owner",
        "Evidence",
        "Recommendation",
        "Variance USD",
      ],
      ...visible.map((f) => [
        DEMO_AS_OF,
        f.contractId,
        f.supplier,
        f.kind,
        f.severity,
        triage(f.id),
        context.intelligenceActions.find((a) => a.findingId === f.id)?.owner ?? f.owner,
        f.evidence,
        f.recommendation,
        f.amount ?? "",
      ]),
    ];
    download(
      "connect-intelligence-findings.csv",
      data.map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(",")).join("\r\n"),
      "text/csv",
    );
  }
  function contractLink(id: string, title: string) {
    return (
      <Button asChild variant="link" className="h-auto whitespace-normal p-0 text-left">
        <Link to="/repository/$id" params={{ id }}>
          {title}
        </Link>
      </Button>
    );
  }
  function findingsTable(items: IntelligenceFinding[]) {
    return (
      <div className="overflow-x-auto">
        <table className="w-full">
          <thead>
            <tr>
              {["Finding / agreement", "Severity", "Evidence", "Owner", "Triage", ""].map((h) => (
                <th key={h} className={th}>
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {items.map((f) => (
              <tr key={f.id}>
                <td className={`${td} min-w-52`}>
                  <Button variant="link" className="h-auto p-0" onClick={() => open(f)}>
                    {f.kind}
                  </Button>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {f.contractId} · {f.title}
                  </p>
                </td>
                <td className={td}>
                  <Pill tone={f.severity === "High" ? "unfavorable" : "primary"}>{f.severity}</Pill>
                </td>
                <td className={`${td} min-w-64 max-w-sm`}>{f.evidence}</td>
                <td className={td}>
                  {context.intelligenceActions.find((a) => a.findingId === f.id)?.owner ?? f.owner}
                </td>
                <td className={td}>
                  <Pill>{triage(f.id)}</Pill>
                </td>
                <td className={td}>
                  <Button variant="outline" size="sm" onClick={() => open(f)}>
                    Review
                  </Button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {!items.length && (
          <p className="py-12 text-center text-sm text-muted-foreground">
            No findings in this view.
          </p>
        )}
      </div>
    );
  }
  return (
    <>
      <PageHeader
        eyebrow="Home"
        title="Portfolio analysis"
        description={`Portfolio as of ${DEMO_AS_OF} · Fictional demo · Session-only changes`}
        right={
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" onClick={exportFindings}>
              <Download className="size-4" />
              Export findings
            </Button>
            <Button
              variant="outline"
              onClick={() => {
                setName(`Portfolio review · ${DEMO_AS_OF}`);
                setSaveOpen(true);
              }}
            >
              <Save className="size-4" />
              Save report
            </Button>
          </div>
        }
      />
      <div className="mb-4 flex flex-wrap gap-2">
        <div className="relative min-w-48 flex-1">
          <Search className="absolute left-3 top-2.5 size-4 text-muted-foreground" />
          <Input
            aria-label="Search portfolio analysis"
            placeholder="Search contract or supplier"
            className="pl-9"
            value={filter.query}
            onChange={(e) => setFilter({ ...filter, query: e.target.value })}
          />
        </div>
        {[
          { key: "category" as const, label: "Category", options: CATEGORIES },
          { key: "entity" as const, label: "Legal entity", options: LEGAL_ENTITIES },
          {
            key: "owner" as const,
            label: "Owner",
            options: [...new Set(allRows.map((r) => r.owner))],
          },
          { key: "stage" as const, label: "Workflow stage", options: STAGES },
        ].map((f) => (
          <select
            key={f.key}
            aria-label={f.label}
            className={field}
            value={filter[f.key]}
            onChange={(e) => setFilter({ ...filter, [f.key]: e.target.value })}
          >
            <option value="All">All · {f.label.toLowerCase()}</option>
            {f.options.map((o) => (
              <option key={o}>{o}</option>
            ))}
          </select>
        ))}
        <Button
          variant="ghost"
          size="icon"
          aria-label="Reset portfolio filters"
          title="Reset portfolio filters"
          onClick={() => {
            setFilter(emptyIntelligenceFilter());
            setKind("All");
            setSeverity("All");
            setStatus("All");
          }}
        >
          <RotateCcw className="size-4" />
        </Button>
      </div>
      <div className="mb-6 grid grid-cols-2 gap-3 xl:grid-cols-4">
        <KpiCard
          label="Executed commercial commitments"
          value={fmtMoney(report.committed)}
          sub={`${report.commercial.length} agreements · total value, not annual spend`}
        />
        <KpiCard
          label="Potential budget variance"
          value={fmtMoney(report.variance)}
          sub={`${report.findings.filter((f) => f.kind === "Budget variance").length} invoice-to-budget exceptions`}
          tone={report.variance ? "unfavorable" : "neutral"}
        />
        <KpiCard
          label="High-priority findings"
          value={String(openFindings.filter((f) => f.severity === "High").length)}
          sub={`${report.findings.filter((f) => triage(f.id) === "Dismissed").length} dismissed · source unchanged`}
          tone="unfavorable"
        />
        <KpiCard
          label="Obligations awaiting acceptance"
          value={String(report.scopedObligations.filter((o) => !o.completed).length)}
          sub={`${report.scopedObligations.filter((o) => o.review === "Accepted" && o.completed).length} accepted of ${report.scopedObligations.length} tracked`}
        />
      </div>
      <div
        className="mb-5 flex flex-wrap gap-2 border-b pb-3"
        role="tablist"
        aria-label="Portfolio views"
      >
        {["Overview", "Findings", "Commercial", "Workflow", "Reports"].map((t) => (
          <Button
            role="tab"
            aria-selected={tab === t}
            variant={tab === t ? "default" : "ghost"}
            key={t}
            onClick={() => setTab(t)}
          >
            {t}
            {t === "Findings" ? ` · ${report.findings.length}` : ""}
          </Button>
        ))}
      </div>
      {message && (
        <p role="status" className="mb-4 text-sm text-favorable">
          {message}
        </p>
      )}
      {!report.rows.length && tab !== "Reports" ? (
        <div className="py-16 text-center">
          <p className="text-muted-foreground">No contracts match this scope.</p>
          <Button variant="link" onClick={() => setFilter(emptyIntelligenceFilter())}>
            Clear portfolio filters
          </Button>
        </div>
      ) : (
        <>
          {tab === "Overview" && (
            <>
              <div className="mb-6 flex flex-wrap items-center justify-between gap-3 border-b pb-4">
                <div>
                  <h2 className="font-semibold">Connect portfolio briefing</h2>
                  <p className="mt-1 text-xs text-muted-foreground">
                    Simulated assessment · {report.rows.length} records · {report.findings.length}{" "}
                    source exceptions
                  </p>
                </div>
                <Button disabled={busy} onClick={generate}>
                  {busy?<HandshakeLoader size="sm" />:<Sparkles className="size-4"/>}
                  {busy ? "Assessing…" : "Generate briefing"}
                </Button>
              </div>
              {currentBrief && (
                <div className="mb-6 border-l-2 border-primary pl-4">
                  <p className="whitespace-pre-wrap text-sm leading-6">{currentBrief}</p>
                  <Button
                    variant="link"
                    className="mt-2 px-0"
                    onClick={() => download("connect-portfolio-brief.txt", currentBrief)}
                  >
                    Download briefing
                  </Button>
                </div>
              )}
              <div className="mb-8 grid gap-8 lg:grid-cols-2">
                <section className="min-w-0">
                  <h2 className="mb-4 font-semibold">Risk by category & contract type</h2>
                  <p className="mb-3 text-xs text-muted-foreground">
                    Sample score 0–100 · average of assessed contracts · score / count
                  </p>
                  <div className="overflow-x-auto">
                    <table className="w-full text-xs">
                      <thead>
                        <tr>
                          <th className={th}>Category</th>
                          {["MSA", "SOW", "NDA", "DPA", "SaaS", "Supply"].map((t) => (
                            <th key={t} className={th}>
                              {t}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {CATEGORIES.map((category) => (
                          <tr key={category}>
                            <td className="py-2 pr-2">{category}</td>
                            {["MSA", "SOW", "NDA", "DPA", "SaaS", "Supply"].map((type) => {
                              const rows = report.rows.filter(
                                (r) => r.contract?.category === category && r.type === type,
                              );
                              const avg = rows.length
                                ? Math.round(
                                    rows.reduce((s, r) => s + (r.contract?.riskScore ?? 0), 0) /
                                      rows.length,
                                  )
                                : 0;
                              return (
                                <td key={type} className="p-0.5">
                                  <Button
                                    variant="ghost"
                                    disabled={!rows.length}
                                    className={`h-10 w-full min-w-12 rounded-sm px-1 text-xs ${avg > 70 ? "bg-unfavorable-soft text-unfavorable" : avg > 45 ? "bg-primary-soft" : rows.length ? "bg-favorable-soft text-favorable" : "bg-muted"}`}
                                    onClick={() => {
                                      setFilter({ ...filter, category });
                                      setTab("Findings");
                                    }}
                                  >
                                    {rows.length ? `${avg} / ${rows.length}` : "—"}
                                  </Button>
                                </td>
                              );
                            })}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </section>
                <section className="min-w-0">
                  <h2 className="mb-4 font-semibold">Exception mix</h2>
                  <div className="space-y-4">
                    {[...new Set(report.findings.map((f) => f.kind))].map((k) => {
                      const count = report.findings.filter((f) => f.kind === k).length;
                      return (
                        <div key={k}>
                          <div className="mb-1 flex justify-between text-sm">
                            <Button
                              variant="link"
                              className="h-auto p-0"
                              onClick={() => {
                                setKind(k);
                                setTab("Findings");
                              }}
                            >
                              {k}
                            </Button>
                            <span>{count}</span>
                          </div>
                          <Bar value={(count / Math.max(1, report.findings.length)) * 100} />
                        </div>
                      );
                    })}
                  </div>
                  {!report.findings.length && (
                    <p className="text-sm text-muted-foreground">No source exceptions detected.</p>
                  )}
                </section>
              </div>
              <div className="mb-3 flex items-center justify-between">
                <h2 className="font-semibold">Priority queue</h2>
                <Button variant="link" onClick={() => setTab("Findings")}>
                  All findings
                  <ArrowRight className="size-4" />
                </Button>
              </div>
              {findingsTable(openFindings.slice(0, 6))}
            </>
          )}
          {tab === "Findings" && (
            <>
              <div className="mb-4 flex flex-wrap gap-2">
                {[
                  {
                    label: "Finding type",
                    value: kind,
                    set: setKind,
                    options: [...new Set(report.findings.map((f) => f.kind))],
                  },
                  {
                    label: "Finding severity",
                    value: severity,
                    set: setSeverity,
                    options: ["High", "Medium"],
                  },
                  {
                    label: "Finding status",
                    value: status,
                    set: setStatus,
                    options: ["Open", "Assigned", "Dismissed"],
                  },
                ].map((f) => (
                  <select
                    key={f.label}
                    aria-label={f.label}
                    className={field}
                    value={f.value}
                    onChange={(e) => f.set(e.target.value)}
                  >
                    <option value="All">All · {f.label.toLowerCase()}</option>
                    {f.options.map((o) => (
                      <option key={o}>{o}</option>
                    ))}
                  </select>
                ))}
              </div>
              <p className="mb-3 text-xs text-muted-foreground">
                {visible.length} findings · Triage decisions do not resolve the source exception.
              </p>
              {findingsTable(visible)}
            </>
          )}
          {tab === "Commercial" && (
            <>
              <div className="mb-8 grid gap-8 lg:grid-cols-2">
                <section className="min-w-0">
                  <h2 className="mb-4 font-semibold">Supplier commitment concentration</h2>
                  <p className="mb-3 text-xs text-muted-foreground">
                    Executed commercial commitments · not spend coverage
                  </p>
                  {report.suppliers.map((s) => (
                    <div key={s.supplier} className="mb-4">
                      <div className="mb-1 flex flex-wrap justify-between gap-2 text-sm">
                        <Button
                          variant="link"
                          className="h-auto p-0"
                          onClick={() => setFilter({ ...filter, query: s.supplier })}
                        >
                          {s.supplier}
                        </Button>
                        <span>
                          {fmtMoney(s.value)} ·{" "}
                          {report.committed ? Math.round((s.value / report.committed) * 100) : 0}%
                        </span>
                      </div>
                      <Bar value={report.committed ? (s.value / report.committed) * 100 : 0} />
                    </div>
                  ))}
                </section>
                <section className="min-w-0">
                  <h2 className="mb-4 font-semibold">Buyer-policy observations</h2>
                  <dl className="space-y-4 text-sm">
                    <div className="border-b pb-3">
                      <dt className="text-muted-foreground">
                        Payment terms · unweighted seeded commercial cohort
                      </dt>
                      <dd className="mt-1">
                        {report.averagePayment === null
                          ? "Not available"
                          : `${report.averagePayment} calendar days average`}{" "}
                        · target {BUYER_POLICY.paymentDays} days
                      </dd>
                    </div>
                    <div className="border-b pb-3">
                      <dt className="text-muted-foreground">Finance approval</dt>
                      <dd className="mt-1">
                        Above USD {number(BUYER_POLICY.financeThresholdUSD)} total committed value
                      </dd>
                    </div>
                    <div className="border-b pb-3">
                      <dt className="text-muted-foreground">Material price validity</dt>
                      <dd className="mt-1">
                        {report.prices.filter((p) => currentMaterialPrice(p)).length} valid today /{" "}
                        {report.prices.length} material lines
                      </dd>
                    </div>
                    <div>
                      <dt className="text-muted-foreground">Benchmark basis</dt>
                      <dd className="mt-1">
                        Illustrative internal policy; no external market medians.
                      </dd>
                    </div>
                  </dl>
                </section>
              </div>
              <h2 className="mb-3 font-semibold">Invoice-to-budget reconciliation</h2>
              <div className="mb-8 overflow-x-auto">
                <table className="w-full">
                  <thead>
                    <tr>
                      {[
                        "Agreement",
                        "Committed USD",
                        "Approved budget USD",
                        "Invoiced USD",
                        "Potential variance USD",
                      ].map((h) => (
                        <th key={h} className={th}>
                          {h}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {report.commercial.map((r) => (
                      <tr key={r.id}>
                        <td className={td}>{contractLink(r.id, r.title)}</td>
                        <td className={td}>{number(r.value)}</td>
                        <td className={td}>
                          {r.contract ? number(r.contract.approvedBudget) : "Not available"}
                        </td>
                        <td className={td}>
                          {r.contract ? number(r.contract.invoiced) : "Not available"}
                        </td>
                        <td className={`${td} text-unfavorable`}>
                          {r.contract
                            ? number(Math.max(0, r.contract.invoiced - r.contract.approvedBudget))
                            : "Not available"}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <h2 className="mb-3 font-semibold">Material price observations</h2>
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead>
                    <tr>
                      {[
                        "Agreement",
                        "Material",
                        "UOM / price unit",
                        "Current price USD",
                        "Validity",
                        "Revisions",
                      ].map((h) => (
                        <th key={h} className={th}>
                          {h}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {report.prices.map((p) => {
                      const price = currentMaterialPrice(p);
                      return (
                        <tr key={p.id}>
                          <td className={td}>{contractLink(p.agreementId, p.agreementId)}</td>
                          <td className={td}>
                            {p.material}
                            <p className="text-xs text-muted-foreground">{p.description}</p>
                          </td>
                          <td className={td}>
                            {p.uom} / {p.priceUnit}
                          </td>
                          <td className={td}>{price ? number(price.price) : "No current price"}</td>
                          <td className={`${td} whitespace-nowrap`}>
                            {price
                              ? `${price.effectiveFrom} – ${price.effectiveTo}`
                              : "Expired or scheduled"}
                          </td>
                          <td className={td}>{p.revisions.length}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
                {!report.prices.length && (
                  <p className="py-8 text-sm text-muted-foreground">
                    No material agreements in this scope.
                  </p>
                )}
              </div>
              <Button asChild variant="outline" className="mt-4">
                <Link to="/price-sheet">
                  Open Price Sheet
                  <ArrowRight className="size-4" />
                </Link>
              </Button>
            </>
          )}
          {tab === "Workflow" && (
            <>
              <div className="mb-8 grid gap-8 lg:grid-cols-2">
                <section className="min-w-0">
                  <h2 className="mb-4 font-semibold">Current contract stages</h2>
                  {report.stages.map((s) => (
                    <div key={s.stage} className="mb-3">
                      <div className="mb-1 flex justify-between text-sm">
                        <Button
                          variant="link"
                          className="h-auto p-0"
                          onClick={() => setFilter({ ...filter, stage: s.stage })}
                        >
                          {s.stage}
                        </Button>
                        <span>
                          {s.count} / {report.rows.length}
                        </span>
                      </div>
                      <Bar value={(s.count / Math.max(1, report.rows.length)) * 100} />
                    </div>
                  ))}
                </section>
                <section className="min-w-0">
                  <h2 className="mb-4 font-semibold">Supplier review & clause observations</h2>
                  <dl className="space-y-4 text-sm">
                    <div className="border-b pb-4">
                      <dt className="text-muted-foreground">
                        Supplier wording changes · current session
                      </dt>
                      <dd className="mt-2 text-xl font-semibold">
                        {report.deviations} / {report.reviewedClauses} clauses
                      </dd>
                    </div>
                    <div className="border-b pb-4">
                      <dt className="text-muted-foreground">Clause library · all categories</dt>
                      <dd className="mt-2">
                        {context.library.filter((c) => c.status === "Approved").length} approved ·{" "}
                        {context.library.filter((c) => c.status === "In review").length} in review ·{" "}
                        {context.library.filter((c) => c.status === "Retired").length} retired
                      </dd>
                    </div>
                    <div>
                      <dt className="text-muted-foreground">Processing time & savings</dt>
                      <dd className="mt-2">
                        Not measured: complete event timestamps and invoice-line rates are
                        unavailable.
                      </dd>
                    </div>
                  </dl>
                  <Button asChild variant="outline" className="mt-5">
                    <Link to="/contract-creation" search={{ step: "clauses" }}>
                      Open clause library
                      <ArrowRight className="size-4" />
                    </Link>
                  </Button>
                </section>
              </div>
              <h2 className="mb-3 font-semibold">Workflow exceptions</h2>
              {findingsTable(
                report.findings.filter((f) =>
                  ["Negotiation", "Approval", "Signature", "Obligation", "Renewal"].includes(
                    f.kind,
                  ),
                ),
              )}
            </>
          )}
          {tab === "Reports" && (
            <>
              <h2 className="mb-2 font-semibold">Saved portfolio reports</h2>
              <p className="mb-5 text-xs text-muted-foreground">
                Immutable point-in-session copies · current source data remains separate
              </p>
              {!context.intelligenceSnapshots.length ? (
                <div className="py-12 text-center text-muted-foreground">No saved reports yet.</div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full">
                    <thead>
                      <tr>
                        {[
                          "Report",
                          "As of",
                          "Records",
                          "Findings",
                          "Committed USD",
                          "Variance USD",
                          "",
                        ].map((h) => (
                          <th key={h} className={th}>
                            {h}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {context.intelligenceSnapshots.map((s) => (
                        <tr key={s.id}>
                          <td className={td}>
                            <Button
                              variant="link"
                              className="h-auto p-0"
                              onClick={() => setSnapshot(s)}
                            >
                              {s.name}
                            </Button>
                          </td>
                          <td className={td}>{s.at}</td>
                          <td className={td}>{s.recordIds.length}</td>
                          <td className={td}>{s.findings.length}</td>
                          <td className={td}>{number(s.committed)}</td>
                          <td className={td}>{number(s.variance)}</td>
                          <td className={td}>
                            <Button
                              variant="ghost"
                              size="icon"
                              title="Download saved report"
                              aria-label={`Download ${s.name}`}
                              onClick={() =>
                                download(
                                  `${s.id}.json`,
                                  JSON.stringify(s, null, 2),
                                  "application/json",
                                )
                              }
                            >
                              <Download className="size-4" />
                            </Button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </>
          )}
        </>
      )}
      <Sheet
        open={Boolean(selected)}
        onOpenChange={(v) => {
          if (!v) setSelectedId(null);
        }}
      >
        <SheetContent className="w-full overflow-y-auto sm:max-w-2xl">
          <SheetHeader>
            <SheetTitle>{selected?.kind ?? "Finding"}</SheetTitle>
            <SheetDescription>
              {selected?.contractId} · {selected?.title}
            </SheetDescription>
          </SheetHeader>
          {selected && (
            <div className="space-y-6 px-4 pb-6">
              <div>
                <Pill tone={selected.severity === "High" ? "unfavorable" : "primary"}>
                  {selected.severity}
                </Pill>
                <Pill>{triage(selected.id)}</Pill>
              </div>
              <section className="min-w-0">
                <h3 className="mb-2 font-semibold">Source evidence</h3>
                <p className="text-sm leading-6">{selected.evidence}</p>
                {selected.amount !== null && (
                  <p className="mt-2 text-sm">Potential variance: USD {number(selected.amount)}</p>
                )}
                <p className="mt-2 text-xs text-muted-foreground">
                  As of {DEMO_AS_OF} · current session
                </p>
              </section>
              <section className="min-w-0">
                <h3 className="mb-2 font-semibold">Recommended next action</h3>
                <p className="mb-4 text-sm leading-6">{selected.recommendation}</p>
                <div className="flex flex-wrap gap-2">
                  <SourceLink finding={selected} />
                  {selected.destination !== "repository" && (
                    <Button asChild variant="ghost" size="sm">
                      <Link to="/repository/$id" params={{ id: selected.contractId }}>
                        Contract record
                      </Link>
                    </Button>
                  )}
                </div>
              </section>
              <section className="space-y-3 border-t pt-4">
                <h3 className="font-semibold">Finding triage</h3>
                <label className="block text-sm">
                  Decision
                  <select
                    aria-label="Triage decision"
                    className={`${field} mt-1 w-full`}
                    value={actionStatus}
                    onChange={(e) => {
                      const v = e.target.value;
                      if (v === "Open" || v === "Assigned" || v === "Dismissed") setActionStatus(v);
                    }}
                  >
                    {["Open", "Assigned", "Dismissed"].map((s) => (
                      <option key={s}>{s}</option>
                    ))}
                  </select>
                </label>
                <label className="block text-sm">
                  Action owner
                  <Input
                    aria-label="Action owner"
                    className="mt-1"
                    value={actionOwner}
                    onChange={(e) => setActionOwner(e.target.value)}
                  />
                </label>
                <label className="block text-sm">
                  Decision note
                  <Textarea
                    aria-label="Decision note"
                    className="mt-1"
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                  />
                </label>
                {error && (
                  <p role="alert" className="text-sm text-unfavorable">
                    {error}
                  </p>
                )}
                <Button onClick={saveAction}>
                  <Save className="size-4" />
                  Save decision
                </Button>
                <p className="text-xs text-muted-foreground">
                  Assignment or dismissal does not approve a contract, close an obligation or send a
                  message.
                </p>
              </section>
              <section className="min-w-0">
                <h3 className="mb-3 font-semibold">Triage history</h3>
                {selectedAction?.history.map((h, i) => (
                  <div key={i} className="border-b py-3 text-sm">
                    <p>
                      {h.status} · {h.owner || "Unassigned"} · {h.at}
                    </p>
                    <p className="mt-1 text-muted-foreground">{h.note}</p>
                  </div>
                )) ?? <p className="text-sm text-muted-foreground">No decisions recorded.</p>}
              </section>
            </div>
          )}
        </SheetContent>
      </Sheet>
      <Dialog open={saveOpen} onOpenChange={setSaveOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Save portfolio report</DialogTitle>
            <DialogDescription>
              {report.rows.length} records · {report.findings.length} findings · as of {DEMO_AS_OF}
            </DialogDescription>
          </DialogHeader>
          <label className="text-sm">
            Report name
            <Input
              aria-label="Report name"
              className="mt-2"
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </label>
          <Button disabled={!name.trim()} onClick={saveReport}>
            <Save className="size-4" />
            Save snapshot
          </Button>
        </DialogContent>
      </Dialog>
      <Dialog
        open={Boolean(snapshot)}
        onOpenChange={(v) => {
          if (!v) setSnapshot(null);
        }}
      >
        <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-3xl">
          <DialogHeader>
            <DialogTitle>{snapshot?.name}</DialogTitle>
            <DialogDescription>Locked report · {snapshot?.at}</DialogDescription>
          </DialogHeader>
          {snapshot && (
            <>
              <p className="text-sm">
                {snapshot.recordIds.length} records · {snapshot.findings.length} findings · USD{" "}
                {number(snapshot.committed)} commitments
              </p>
              <p className="text-xs text-muted-foreground">
                Saved scope:{" "}
                {Object.entries(snapshot.filter)
                  .map(([k, v]) => `${k}: ${v || "All"}`)
                  .join(" · ")}
              </p>
              <p className="whitespace-pre-wrap text-sm leading-6">
                {snapshot.brief || "No briefing included."}
              </p>
              <div className="space-y-3">
                {snapshot.findings.map((f) => (
                  <div key={f.id} className="border-b py-2">
                    <p className="text-sm font-semibold">
                      {f.contractId} · {f.kind}
                    </p>
                    <p className="mt-1 text-sm text-muted-foreground">{f.evidence}</p>
                  </div>
                ))}
              </div>
              <Button
                variant="outline"
                onClick={() => {
                  setFilter({ ...snapshot.filter });
                  setSnapshot(null);
                  setTab("Findings");
                  setMessage("Saved scope loaded against current session data.");
                }}
              >
                Reopen scope with current data
              </Button>
            </>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}

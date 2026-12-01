import { HandshakeLoader } from '@/components/connect/HandshakeLoader';
import { usePersona } from "@/components/connect/PersonaContext";
import { SUPPLIER_ORG } from "@/lib/personas";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useState, useRef } from "react";
import { Download, Upload, Plus, Archive, FileText, Sparkles, ArrowLeft, Building2, MoreHorizontal, Pencil, PenTool, RefreshCw, Signature, Zap } from "lucide-react";
import { DropdownMenu, DropdownMenuTrigger, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator } from "@/components/ui/dropdown-menu";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Sheet, SheetContent, SheetTitle, SheetDescription } from "@/components/ui/sheet";
import { CreateObligationDialog } from "@/components/connect/workspaces/CreateObligationDialog";
import { ObligationDetailWorkspace } from "@/components/connect/workspaces/ObligationDetailWorkspace";
import { ContractAuditWorkspace } from "@/components/connect/workspaces/ContractAuditWorkspace";
import { PriceSheetWorkspace } from "@/components/connect/workspaces/PriceSheetWorkspace";
import { contractRecords } from "@/lib/contract-records";
import { ContractDocument } from "@/components/connect/ContractDocument";
import { ContractJourney } from "@/components/connect/ContractJourney";
import { CloseOutCard } from "@/components/connect/CloseOutCard";
import { ContractOutlineAgreements } from "@/components/connect/OutlineAgreements";
import {
  PageHeader,
  KpiCard,
  Pill,
  RiskPill,
  AgentStrip,
  Bar,
  td,
  th,
  EmptyState,
} from "@/components/connect/primitives";
import { useRequests } from "@/components/connect/RequestContext";
import { WaitingOnStrip, waitingForRow } from "@/components/connect/WaitingOn";
import {
  CONTRACTS,
  DEMO_AS_OF,
  SUPPLIER_PROFILES,
  BUSINESS_UNITS,
  daysUntil,
  renewalNotice,
  dpaStatus,
  fmtMoney,
  newRepositoryState,
  repositoryUploadErrors,
  addRepositoryFile,
  repositoryMetadataErrors,
  archiveRepository,
  repositoryAmendmentErrors,
  saveRepositoryAmendment,
  transitionRepositoryAmendment,
  signaturePacketText,
  simulateAI,
  newObligation,
  type ObligationRecord,
  type RepositoryRow,
  type RepositoryState,
  type RepositoryFileRevision,
  type RepositoryAmendment,
  type RepositoryFile,
} from "@/data/contracts";
export const Route = createFileRoute("/repository/$id")({
  head: ({ params }) => {
    const title = CONTRACTS.find((c) => c.id === params.id)?.title ?? `Record ${params.id}`;
    return {
      meta: [
        { title: `${title} · Connect Contracts` },
        {
          name: "description",
          content:
            "Contract terms, immutable files and versions, amendment reviews and lifecycle activity.",
        },
        { property: "og:title", content: `${title} · Connect Contracts` },
        {
          property: "og:description",
          content: "Contract terms, files, amendments and lifecycle activity.",
        },
        { property: "og:type", content: "website" },
        { name: "twitter:card", content: "summary_large_image" },
      ],
    };
  },
  component: Detail,
});
function download(name: string, text: string, dataUrl = "") {
  const url = dataUrl || URL.createObjectURL(new Blob([text], { type: "text/plain" }));
  const a = window.document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  if (!dataUrl) URL.revokeObjectURL(url);
}
function Detail() {
  const { id } = Route.useParams();
  const context = useRequests();
  const row = contractRecords(context).contracts.find((r) => r.id === id);
  const { persona } = usePersona();
  if (row && persona === "Supplier" && row.supplier !== SUPPLIER_ORG)
    return <EmptyState title="Not shared with you" description="This contract is not shared with your organisation." />;
  if (!row)
    return (
      <EmptyState title="Contract not found" description="Draft records are available only in the session where they were created." actions={<Button asChild variant="outline"><Link to="/my-contracts">Back to contracts</Link></Button>} />
    );
  return <RecordWorkspace key={id} row={row} />;
}
function RecordWorkspace({ row }: { row: RepositoryRow }) {
  const {
    repositoryRecords,
    saveRepositoryRecord,
    signaturePackets,
    negotiations,
    approvals,
    prices,
    obligations:trackedObligations,
    renewals,
  } = useRequests();
  const state = repositoryRecords.find((r) => r.id === row.id) ?? newRepositoryState(row);
  const attachedFiles = state.files.filter((file) => !file.revisions.every((version) => version.note === "Illustrative source copy"));
  const c = row.contract;
  const packet = signaturePackets.find((p) => p.contractId === row.id && p.status === "Executed");
  const negotiation = negotiations.find((n) => n.id === row.id);
  const approval = approvals.find((a) => a.id === row.id);
  const obligations = trackedObligations.filter((o) => o.contract.id === row.id);
  const context = useRequests();
  const record = contractRecords(context).contracts.find(r => r.id === row.id);
  const supplier = SUPPLIER_PROFILES.find((s) => s.id === record?.supplierId);
  const linked = CONTRACTS.filter((r) => r.id === c?.parentId || r.parentId === row.id);
  const [tab, setTab] = useState("contract");
  const [obligationDraft, setObligationDraft] = useState<ObligationRecord | null>(null);
  const [selectedObligation, setSelectedObligation] = useState<string | null>(null);
  const [edit, setEdit] = useState<RepositoryState | null>(null);
  const [errors, setErrors] = useState<string[]>([]);
  const [preview, setPreview] = useState<RepositoryFileRevision | null>(null);
  const [upload, setUpload] = useState(false);
  const [kind, setKind] = useState<RepositoryFile["kind"]>("Supporting file");
  const [fileId, setFileId] = useState("");
  const [note, setNote] = useState("");
  const [revision, setRevision] = useState<RepositoryFileRevision | null>(null);
  const [reading, setReading] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);
  const [archive, setArchive] = useState(false);
  const [reason, setReason] = useState("");
  const [amendment, setAmendment] = useState<RepositoryAmendment | null>(null);
  const [busy, setBusy] = useState(false);
  const [summary, setSummary] = useState("");
  const [profileOpen, setProfileOpen] = useState(false);
  const [profileType, setProfileType] = useState<"supplier" | "owner">("supplier");
  const lifecycleRecord = ["Active", "Renewal", "Expired"].includes(row.stage);
  const terms: [string, string][] = [
    ["Record type", record?.recordKind ?? "Contract"],
    ["Supplier ID", record?.supplierId ?? "Unresolved"],
    ["Buying legal entity", row.legalEntity],
    ["Counterparty", row.supplier],
    ["Workflow", row.stage],
    ["Type", row.type],
    ["Currency", row.currency],
    ["Committed value", fmtMoney(row.value)],
    ["Term", `${row.start || "Not set"} → ${row.end || "Not set"}`],
    ["Contract owner", state.owner],
    ["Business unit", state.businessUnit],
    ["Cost center", state.costCenter || "Unassigned"],
    ["Confidentiality", state.confidentiality],
    ["Tags", state.tags || "None"],
    ["Notes", state.notes || "None"],
    ...(c
      ? ([
          ["Category", c.category],
          ["Subcategory", c.subcategory],
          ["Cost center", c.costCenter],
          ["Confidentiality", c.confidentiality],
          ["Value basis", c.valueBasis],
          ["Requester", c.requester],
          ["Procurement owner", c.procurementOwner],
          ["Legal owner", c.legalOwner],
          ["Sourcing event", c.sourcingEvent],
          ["Purchase order", c.purchaseOrder],
          ["Parent agreement", c.parentId ?? "Standalone"],
          ["Document origin", c.documentOrigin],
          ["Execution date", packet?.executionDate ?? c.executionDate ?? "Not executed"],
          [
            "Auto-renewal",
            row.stage==='Terminated' ? 'Inactive · contract terminated' : c.autoRenew ? `${c.renewalTermMonths} months · ${c.noticeDays} days notice` : "No",
          ],
          ["Liability cap", c.liabilityCap],
          ["Payment terms", `${c.paymentTerms} days`],
          ["Governing law", c.law],
          ["Termination notice", `${c.terminationNoticeDays} days`],
          ["Personal-data processing", c.gdpr ? "Yes" : "No"],
          ["DPA status", dpaStatus({ ...c, stage: row.stage })],
        ] as [string, string][])
      : ([
          ["Request", row.draft?.requestId ?? "Direct creation"],
          ["Template", row.draft?.templateId ?? "Not set"],
          ["Parent agreement", row.draft?.parentId || "Standalone"],
          ["Requester", record?.metadata.request?.requester ?? "Not recorded"],
          ["Sourcing event", record?.metadata.request?.sourcingEvent || "Not recorded"],
          ["Payment terms", row.draft?.paymentDays ? `${row.draft.paymentDays} days` : "Not set"],
          ["Personal-data processing", row.draft?.personalData ? "Yes" : "No"],
          ["Source document", row.draft?.sourceName || "Not recorded"],
          ["Governing law", row.draft?.law ?? "Not set"],
          ["Scope", row.draft?.scope ?? "Not set"],
          ["Origin", row.draft?.origin ?? "Buyer template"],
        ] as [string, string][])),
  ];
  async function readFile(file: File) {
    setRevision(null);
    const issues = repositoryUploadErrors(file);
    setErrors(issues);
    if (issues.length) return;
    setReading(true);
    try {
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () =>
          typeof reader.result === "string"
            ? resolve(reader.result)
            : reject(new Error("File read failed"));
        reader.onerror = () => reject(new Error("File read failed"));
        reader.readAsDataURL(file);
      });
      const text = /\.(txt|csv)$/i.test(file.name) ? await file.text() : "";
      setRevision({
        version: 1,
        name: file.name,
        mime: file.type || "application/octet-stream",
        bytes: file.size,
        dataUrl,
        text,
        at: DEMO_AS_OF,
        note: "",
      });
    } catch {
      setErrors(["Could not read this file. Please choose it again."]);
    } finally {
      setReading(false);
    }
  }
  async function review() {
    setBusy(true);
    try {
      setSummary(
        await simulateAI(
          `${row.title} · ${row.stage}. Committed value: ${fmtMoney(row.value)} USD. Term: ${row.start} to ${row.end}. ${c ? `Liability: ${c.liabilityCap}. ${dpaStatus({ ...c, stage: row.stage })}. Renewal ${renewalNotice(c).date}.` : (row.draft?.scope ?? "Scope not set.")} ${obligations.filter((o) => o.status === "Overdue").length} overdue obligations. ${state.amendments.length} tracked amendment drafts; these do not alter executed terms.`,
        ),
      );
    } finally {
      setBusy(false);
    }
  }
  const activity = [
    ...state.activity,
    ...(packet?.events.map((e) => `${e.at} · ${e.action} · ${e.who} · ${e.note}`) ?? []),
    ...(approval?.events.map(
      (e) => `Approval v${e.version} · ${e.action} · ${e.who} · ${e.note}`,
    ) ?? []),
    ...(row.draft?.activity ?? []),
  ];
  const utilization = c && c.value > 0 ? Math.round((c.invoiced / c.value) * 100) : 0;
  const notice = c && ['Active','Renewal'].includes(row.stage) ? renewalNotice(c) : null;
  const daysLeft = row.end ? daysUntil(row.end) : null;
  const overdue = obligations.filter((o) => o.status === "Overdue").length;
  const openObligations = obligations.filter((o) => o.status !== "Done").length;
  const nextActions: { label: string; run: () => void }[] = [
    ...(overdue ? [{ label: `Resolve ${overdue} overdue obligation${overdue > 1 ? "s" : ""}`, run: () => setTab("obligations") }] : []),
    ...(notice && notice.days >= 0 && notice.days <= 90 ? [{ label: notice.days === 0 ? "Decide renewal · due today" : `Decide renewal · ${notice.days} days left`, run: () => setTab("workflow") }] : []),
    ...(c && c.gdpr && !c.dpa ? [{ label: "Attach data processing agreement", run: () => setTab("documents") }] : []),
    ...(c && c.value > 0 && c.invoiced > c.value ? [{ label: "Review spend over contract value", run: () => setTab("commercial") }] : []),
    ...(!lifecycleRecord && !summary ? [{ label: "Get AI summary", run: () => { void review(); } }] : []),
  ];
  return (
    <>
      <Link to="/my-contracts" className="mb-3 inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground"><ArrowLeft className="size-3.5" />Contracts / {row.id}</Link>
      {!lifecycleRecord && <WaitingOnStrip waiting={waitingForRow(row, context)} onAction={() => { const w = waitingForRow(row, context); window.location.assign(w.party === "Legal" || row.stage === "Authoring" ? `/contract-creation?contractId=${row.id}` : w.next === "Review obligations" ? "/obligations" : ["Approval", "Signature"].includes(row.stage) ? "/approvals-signature" : `/contract-creation?step=negotiation&contractId=${row.id}`); }} />}
      <section className="mb-5 overflow-hidden rounded-md border bg-card">
        <div className="flex flex-wrap items-start justify-between gap-4 p-5 pb-4">
          <div className="min-w-0">
            <div className="mb-1.5 flex flex-wrap items-center gap-2 text-xs text-muted-foreground"><span className="font-mono">{row.id}</span><span>·</span><span>{row.type}</span><span>·</span><span>{row.legalEntity}</span></div>
            <h1 className="text-xl font-semibold tracking-tight">{row.title}</h1>
            <div className="mt-2 flex flex-wrap items-center gap-2">
              {supplier && lifecycleRecord ? <button type="button" onClick={() => { setProfileType("supplier"); setProfileOpen(true); }} className="inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium hover:bg-muted"><Building2 className="size-3.5" />{row.supplier}</button> : supplier ? <Link to="/suppliers/$id" params={{ id: supplier.id }} className="inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium hover:bg-muted"><Building2 className="size-3.5" />{row.supplier}</Link> : <span className="text-xs">{row.supplier}</span>}
              <Pill tone={["Active", "Renewal"].includes(row.stage) ? "favorable" : "neutral"}>{row.stage}</Pill>
              {!lifecycleRecord && (row.risk ? <RiskPill risk={row.risk} /> : <Pill>Risk not assessed</Pill>)}
              {state.archived && <Pill tone="unfavorable">Archived</Pill>}
              {c?.autoRenew && !['Terminated','Closed'].includes(row.stage) && <Pill tone="primary">Auto-renews</Pill>}
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {!lifecycleRecord && <Button disabled={busy} onClick={review}>{busy?<HandshakeLoader size="sm" />:<Sparkles className="size-4"/>}{busy ? "Reviewing…" : "Review with Connect"}</Button>}
            {["Authoring", "Negotiation", "Approval"].includes(row.stage) && <Button asChild variant="outline"><Link to="/contract-creation" search={{ contractId: row.id, step: row.draft && row.stage === "Authoring" ? "authoring" : "negotiation" }}><PenTool className="size-4" />Continue in Create</Link></Button>}
            <DropdownMenu modal={false}>
              <DropdownMenuTrigger asChild><Button variant="outline" size="icon" aria-label="More actions"><MoreHorizontal className="size-4" /></Button></DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                {lifecycleRecord ? <>
                  {row.stage !== 'Expired' && <DropdownMenuItem asChild disabled={state.archived}><Link to="/amendments" search={{contractId:row.id}}><Pencil className="size-4" />Start an amendment</Link></DropdownMenuItem>}
                  {row.stage === 'Expired' && <DropdownMenuItem asChild disabled={state.archived}><Link to="/renewals" search={{contractId:row.id}}><RefreshCw className="size-4" />Start renewal</Link></DropdownMenuItem>}
                  <DropdownMenuItem asChild disabled={state.archived}><Link to="/amendments" search={{contractId:row.id}}><Archive className="size-4" />Request termination</Link></DropdownMenuItem>
                </> : <>
                  <DropdownMenuItem disabled={state.archived} onSelect={() => { setEdit({ ...state }); setErrors([]); }}><Pencil className="size-4" />Edit metadata</DropdownMenuItem>
                  <DropdownMenuItem asChild disabled={state.archived || !['Active','Renewal'].includes(row.stage)}><Link to="/amendments" search={{contractId:row.id}}><Pencil className="size-4" />Amend or terminate</Link></DropdownMenuItem>
                  <DropdownMenuItem asChild><Link to="/close-out/$id" params={{id:row.id}}><Archive className="size-4" />{row.stage === 'Closed' ? 'Close-out statement' : 'Close-out'}</Link></DropdownMenuItem>
                  <DropdownMenuItem onSelect={() => setObligationDraft(newObligation(`O-DEMO-${trackedObligations.length + 1}`, row))}><Plus className="size-4" />New obligation</DropdownMenuItem>
                  <DropdownMenuItem asChild><Link to="/approvals-signature" search={{contractId:row.id,step:row.stage==='Signature'?'signature':'approvals'}}><Signature className="size-4" />Approvals & signature</Link></DropdownMenuItem>
                  {c && <DropdownMenuItem asChild><Link to="/renewals" search={{ contractId: row.id }}><RefreshCw className="size-4" />Renewal workspace</Link></DropdownMenuItem>}
                </>}
                <DropdownMenuItem onSelect={() => download(`${row.id}-record.txt`, `${row.title}\nDEMO RECORD\n${terms.map((t) => t.join(": ")).join("\n")}\n\nACTIVITY\n${activity.join("\n")}`)}><Download className="size-4" />Export record</DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem onSelect={() => { setArchive(true); setReason(""); setErrors([]); }}><Archive className="size-4" />{state.archived ? "Restore" : "Archive"}</DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>
        <dl className="grid grid-cols-2 divide-x divide-y border-t sm:grid-cols-3 sm:divide-y-0 xl:grid-cols-5">
          <div className="p-4"><dt className="text-xs text-muted-foreground">Committed value · {row.currency}</dt><dd className="mt-1 text-lg font-semibold tabular-nums">{fmtMoney(row.value)}</dd>{!lifecycleRecord && c && c.value > 0 && <><div className="mt-2"><Bar value={Math.min(100, utilization)} tone={utilization > 100 ? "unfavorable" : "primary"} /></div><p className="mt-1 text-xs text-muted-foreground">{utilization}% invoiced · {fmtMoney(c.invoiced)}</p></>}</div>
          <div className="p-4"><dt className="text-xs text-muted-foreground">Term</dt><dd className="mt-1 text-sm font-semibold">{row.start || "—"} → {row.end || "—"}</dd><p className="mt-1 text-xs text-muted-foreground">{daysLeft !== null && daysLeft >= 0 ? `${daysLeft} days remaining` : "Term ended"}</p></div>
          <div className="p-4"><dt className="text-xs text-muted-foreground">{row.stage==='Terminated'?'Lifecycle closed':c?.autoRenew ? "Non-renewal notice" : "Renewal review"}</dt><dd className={`mt-1 text-lg font-semibold ${notice && notice.days < 0 ? "text-unfavorable" : notice && notice.days <= 30 ? "text-primary" : ""}`}>{row.stage==='Terminated'?'Terminated':notice ? (notice.days < 0 ? "Passed" : notice.days === 0 ? "Today" : `${notice.days} days`) : "—"}</dd><p className="mt-1 text-xs text-muted-foreground">{row.stage==='Terminated'?`Effective ${row.end}`:notice ? `by ${notice.date}` : "No active renewal"}</p></div>
          <div className="p-4"><dt className="text-xs text-muted-foreground">Obligations</dt><dd className="mt-1 text-lg font-semibold">{openObligations}<span className="text-sm font-normal text-muted-foreground"> open</span></dd><p className={`mt-1 text-xs ${overdue ? "text-unfavorable" : "text-muted-foreground"}`}>{overdue ? `${overdue} overdue` : "None overdue"}</p></div>
          <div className="p-4"><dt className="text-xs text-muted-foreground">Contract owner</dt><dd className="mt-1"><button type="button" onClick={() => { setProfileType("owner"); setProfileOpen(true); }} className="inline-flex max-w-full items-center gap-2 rounded-sm text-sm font-semibold hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"><span aria-hidden className="grid size-7 shrink-0 place-items-center rounded-full bg-primary-soft text-[10px] font-semibold text-primary">{state.owner.split(/\s+/).map(part => part[0]).join("").slice(0,2).toUpperCase()}</span><span className="truncate">{state.owner}</span></button></dd><p className="mt-1 truncate pl-9 text-xs text-muted-foreground">{state.businessUnit}</p></div>
        </dl>
        {nextActions.length > 0 && !lifecycleRecord && <div className="flex flex-wrap items-center gap-2 border-t bg-primary-soft/40 px-5 py-3"><span className="mr-1 inline-flex items-center gap-1.5 text-xs font-semibold"><Zap className="size-3.5 text-primary" />Next best actions</span>{nextActions.map((a) => <Button key={a.label} size="sm" variant="outline" className="h-7 bg-card text-xs" onClick={a.run}>{a.label}</Button>)}</div>}
      </section>
      {!lifecycleRecord && <><ContractJourney row={row} onObligations={() => setTab("obligations")} /><CloseOutCard row={row} /></>}
      {state.archived && <AgentStrip title="Archived record">{state.archiveReason}</AgentStrip>}
      {summary && !lifecycleRecord && <AgentStrip title="Connect review · simulated">{summary}</AgentStrip>}
      <Tabs value={tab} onValueChange={setTab}>
        <div className="mb-4 overflow-x-auto">
          <TabsList className="h-auto justify-start gap-2 bg-transparent p-0">
            {(lifecycleRecord ? [["contract","Contract"],["overview","Details"],["documents","Files"],["commercial","Commercial"],["obligations","Obligations"],["activity","Activity"]] : [["contract","Contract"],["overview","Overview"],["documents","Files"],["commercial","Commercial"],["outline","Outline agreements"],["obligations","Obligations"],["workflow","Workflow"],["activity","Activity"]]).map(([id, label]) => (
              <TabsTrigger key={id} value={id ?? ""} className="rounded-none border-b-2 border-transparent px-3 py-2 data-[state=active]:border-primary data-[state=active]:bg-transparent data-[state=active]:text-foreground data-[state=active]:shadow-none">
                {label}
              </TabsTrigger>
            ))}
          </TabsList>
        </div>
        <TabsContent value="contract"><ContractDocument row={row} /></TabsContent>
        <TabsContent value="overview">
          <dl className="grid gap-x-10 gap-y-4 text-sm md:grid-cols-2 xl:grid-cols-3">
            {terms.map(([label, value]) => (
              <div key={label} className="min-w-0 border-b pb-3">
                <dt className="text-xs text-muted-foreground">{label}</dt>
                <dd className="mt-1 break-words font-medium">{value}</dd>
              </div>
            ))}
          </dl>
        </TabsContent>
        <TabsContent value="commercial"><div className="mb-3 flex justify-end"><Button asChild variant="outline" size="sm"><Link to="/price-adjustments" search={{ contractId: row.id }}>Request price change</Link></Button></div><PriceSheetWorkspace key={row.id} contractId={row.id} /></TabsContent>
        <TabsContent value="outline"><ContractOutlineAgreements contractId={row.id} value={row.value} /></TabsContent>
        <TabsContent value="documents">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="font-semibold">Contract files</h2>
            <Button
              disabled={state.archived}
              onClick={() => {
                setUpload(true);
                setFileId("");
                setRevision(null);
                setNote("");
                setErrors([]);
              }}
            >
              <Upload className="size-4" />
              Add file
            </Button>
          </div>
          {packet && (
            <div className="mb-4 flex flex-wrap items-center gap-3 border-b pb-4">
              <Pill tone="favorable">Executed · simulated</Pill>
              <Button
                variant="outline"
                onClick={() =>
                  download(`${row.id}-executed-demo.txt`, signaturePacketText(packet, "document"))
                }
              >
                <Download className="size-4" />
                Executed demo copy
              </Button>
              <Button
                variant="outline"
                onClick={() =>
                  download(
                    `${row.id}-completion-certificate-demo.txt`,
                    signaturePacketText(packet, "certificate"),
                  )
                }
              >
                <Download className="size-4" />
                Completion certificate
              </Button>
            </div>
          )}
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr>
                  {["File", "Category", "Version", "Size", "Actions"].map((h) => (
                    <th key={h} className={th}>
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {attachedFiles.map((f) => {
                  const v = f.revisions.at(-1);
                  if (!v) return null;
                  return (
                    <tr key={f.id}>
                      <td className={td}>
                        <div className="flex items-center gap-2">
                          <FileText className="size-4 shrink-0" />
                          {v.name}
                        </div>
                        <div className="text-xs text-muted-foreground">
                          {v.at} · {v.note}
                        </div>
                      </td>
                      <td className={td}>{f.kind}</td>
                      <td className={td}>v{v.version}</td>
                      <td className={td}>{Math.ceil(v.bytes / 1024)} KB</td>
                      <td className={td}>
                        <div className="flex gap-1">
                          <Button variant="ghost" size="sm" onClick={() => setPreview(v)}>
                            Preview
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            aria-label={`Download ${v.name}`}
                            title="Download"
                            onClick={() => download(v.name, v.text, v.dataUrl)}
                          >
                            <Download className="size-4" />
                          </Button>
                          <Button
                            variant="outline"
                            size="sm"
                            disabled={state.archived}
                            onClick={() => {
                              setUpload(true);
                              setFileId(f.id);
                              setKind(f.kind);
                              setRevision(null);
                              setNote("");
                              setErrors([]);
                            }}
                          >
                            New version
                          </Button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
                {attachedFiles.length === 0 && <tr><td colSpan={5} className="p-5 text-sm text-muted-foreground">No files have been uploaded yet. The contract tab shows a preview assembled from recorded terms.</td></tr>}
              </tbody>
            </table>
          </div>
        </TabsContent>
        <TabsContent value="documents">
          <h2 className="mb-4 font-semibold">File & contract version history</h2>
          {attachedFiles.map((f) => (
            <div key={f.id} className="mb-5 border-b pb-3">
              <h3 className="mb-2 text-sm font-semibold">
                {f.kind} · {f.revisions.at(-1)?.name}
              </h3>
              {f.revisions
                .slice()
                .reverse()
                .map((v) => (
                  <div
                    key={v.version}
                    className="flex flex-wrap items-center justify-between gap-2 py-2 text-sm"
                  >
                    <span>
                      v{v.version} · {v.at} · {v.note || "File revision"}
                    </span>
                    <div>
                      <Button size="sm" variant="ghost" onClick={() => setPreview(v)}>
                        Preview v{v.version}
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => download(v.name, v.text, v.dataUrl)}
                      >
                        <Download className="size-4" />
                        Download v{v.version}
                      </Button>
                    </div>
                  </div>
                ))}
            </div>
          ))}
          {attachedFiles.length === 0 && <p className="rounded-sm border border-dashed p-5 text-sm text-muted-foreground">No contract files have been uploaded. The contract tab shows a preview assembled from recorded terms.</p>}
          {row.draft?.versions.map((v) => (
            <div
              key={v.version}
              className="flex items-center justify-between border-b py-3 text-sm"
            >
              <span>
                Authoring v{v.version} · {v.note}
              </span>
              <Button
                size="sm"
                variant="outline"
                onClick={() =>
                  download(
                    `${row.id}-authoring-v${v.version}.txt`,
                    `${JSON.stringify(v.content, null, 2)}`,
                  )
                }
              >
                Download copy
              </Button>
            </div>
          ))}
          {negotiation?.snapshots.map((v, i) => (
            <div key={i} className="border-b py-3 text-sm">
              Negotiation round {i + 1} · {v.note}
            </div>
          ))}
          {approval?.submissions.map((v) => (
            <div
              key={v.version}
              className="flex items-center justify-between border-b py-3 text-sm"
            >
              <span>
                Approval v{v.version} · {v.note}
              </span>
              <Button
                size="sm"
                variant="outline"
                onClick={() =>
                  download(
                    `${row.id}-approval-v${v.version}.txt`,
                    v.document.map((c) => `${c.name}\n${c.text}`).join("\n\n"),
                  )
                }
              >
                Download approved submission
              </Button>
            </div>
          ))}
          {c && (
            <p className="mt-4 text-xs text-muted-foreground">
              Indexed seed version: v{c.version}. Historic signed source files were not supplied.
            </p>
          )}
        </TabsContent>
        <TabsContent value="documents">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-semibold">Amendment register</h2>
            <Button asChild variant="outline"><Link to="/amendments" search={{contractId:row.id}}>Amendments & termination</Link></Button>
            <Button
              disabled={state.archived || !["Active", "Renewal"].includes(row.stage)}
              onClick={() => {
                setErrors([]);
                setAmendment({
                  id: `${row.id}-AMD-${state.amendments.length + 1}`,
                  title: "",
                  reason: "",
                  effectiveDate: row.start,
                  status: "Draft",
                  events: [],
                });
              }}
            >
              <Plus className="size-4" />
              Draft amendment
            </Button>
          </div>
          <p className="mb-4 text-xs text-muted-foreground">
            Seed amendments: {c?.amendments ?? 0} · Tracked changes remain proposals until
            separately approved and signed.
          </p>
          {!state.amendments.length && (
            <p className="py-8 text-sm text-muted-foreground">No amendment proposals recorded.</p>
          )}
          {(state.changes ?? []).map(change => <article key={change.id} className="mb-4 border-b pb-4"><div className="flex flex-wrap items-center justify-between gap-2"><h3 className="font-medium">{change.title}</h3><Pill tone={change.status==='Applied'?'favorable':'primary'}>{change.status}</Pill></div><p className="mt-2 text-sm">{change.reason}</p><p className="mt-1 text-xs text-muted-foreground">{change.id} · {change.kind} · effective {change.effectiveDate} · base v{change.baseVersion}</p><Button asChild variant="link" className="px-0"><Link to="/amendments" search={{contractId:row.id}}>Open change register</Link></Button></article>)}
          {state.amendments.map((a) => (
            <article key={a.id} className="mb-4 border-b pb-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="font-medium">{a.title}</h3>
                <Pill>{a.status}</Pill>
              </div>
              <p className="mt-2 text-sm">{a.reason}</p>
              <p className="mt-1 text-xs text-muted-foreground">
                {a.id} · Proposed effective date: {a.effectiveDate}
              </p>
              <div className="mt-3 flex gap-2">
                {a.status !== "Reviewed" && (
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={state.archived}
                    onClick={() =>
                      saveRepositoryRecord(
                        transitionRepositoryAmendment(
                          state,
                          a.id,
                          a.status === "Draft" ? "submit" : "review",
                        ),
                      )
                    }
                  >
                    {a.status === "Draft" ? "Submit for review" : "Simulate review complete"}
                  </Button>
                )}
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() =>
                    download(
                      `${a.id}-proposal.txt`,
                      `${a.title}\nPROPOSAL · NOT EXECUTED\n${a.reason}\n${a.effectiveDate}\n${a.events.join("\n")}`,
                    )
                  }
                >
                  Export proposal
                </Button>
              </div>
              <ul className="mt-3 text-xs text-muted-foreground">
                {a.events.map((e, i) => (
                  <li key={i}>{e}</li>
                ))}
              </ul>
            </article>
          ))}
        </TabsContent>
        <TabsContent value="obligations">
          <div className="mb-6 flex flex-wrap gap-2">
            <Button asChild variant="outline">
              <Link to="/obligations" search={{contractId:row.id}}>Obligations</Link>
            </Button>
            <Button asChild variant="outline">
              <Link to="/renewals" search={{contractId:row.id}}>Renewals</Link>
            </Button>
            <Button asChild variant="outline">
              <Link to="/consumption" search={{contractId:row.id}}>Consumption</Link>
            </Button>
            {prices.some((p) => p.agreementId === row.id) && (
              <Button asChild variant="outline">
                <Link to="/price-sheet" search={{contractId: row.id}}>Price Sheet</Link>
              </Button>
            )}
          </div>
          {c && ['Active','Renewal'].includes(row.stage) && (
            <div className="mb-6 grid gap-4 md:grid-cols-3">
              <KpiCard
                label={c.autoRenew ? "Non-renewal notice deadline" : "Renewal review date"}
                value={renewalNotice(c).date}
              />
              <KpiCard label="Days to notice" value={String(renewalNotice(c).days)} />
              <KpiCard
                label="Renewal term"
                value={c.autoRenew ? `${c.renewalTermMonths} months` : "No auto-renewal"}
              />
            </div>
          )}
          {renewals.some(r=>r.contractId===row.id)&&<p className="mb-5 text-sm">Renewal decision: {renewals.find(r=>r.contractId===row.id)?.assessment.decision||'Not selected'} · <Pill>{renewals.find(r=>r.contractId===row.id)?.status}</Pill>{renewals.find(r=>r.contractId===row.id)?.requestId&&<span className="ml-2">Request {renewals.find(r=>r.contractId===row.id)?.requestId}</span>}</p>}
          <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-semibold">Tracked obligations ({obligations.length})</h2>
            <Button disabled={!['Active', 'Renewal'].includes(row.stage)} onClick={() =>
              setObligationDraft(newObligation(`O-DEMO-${trackedObligations.length + 1}`, row))
            }><Plus className="size-4" />New obligation</Button>
          </div>
          {!obligations.length && (
            <p className="text-sm text-muted-foreground">No tracked obligations.</p>
          )}
          {obligations.map((o) => (
            <div key={o.id} className="flex flex-wrap justify-between gap-3 border-b py-3 text-sm">
              <div>
                <Button variant="link" className="h-auto p-0" onClick={() => setSelectedObligation(o.id)}>{o.type} · {o.id}</Button>
                <p>{o.detail}</p>
                <p className="text-xs text-muted-foreground">
                  {o.clauseRef} · {o.owner} · Due {o.due}
                </p>
                <p className="mt-1 text-xs text-muted-foreground">Evidence: {o.evidence}</p>
                <p className="mt-1 text-xs text-muted-foreground">Reviewer: {o.reviewer} · Completed: {o.completed ?? 'Not completed'}</p>
              </div>
              <Pill
                tone={
                  o.status === "Overdue"
                    ? "unfavorable"
                    : o.status === "Done"
                      ? "favorable"
                      : "neutral"
                }
              >
                {o.status}
              </Pill>
            </div>
          ))}
        </TabsContent>
        {!lifecycleRecord && <TabsContent value="overview">
          <h2 className="mb-3 font-semibold">Agreement hierarchy</h2>
          {!linked.length && (
            <p className="text-sm text-muted-foreground">
              Standalone agreement · no linked parent or child contracts.
            </p>
          )}
          {linked.map((r) => (
            <div
              key={r.id}
              className="flex flex-wrap items-center justify-between gap-2 border-b py-3"
            >
              <Button variant="link" asChild>
                <Link to="/repository/$id" params={{ id: r.id }}>
                  {r.title}
                </Link>
              </Button>
              <Pill>{r.id === c?.parentId ? "Parent agreement" : "Child agreement"}</Pill>
            </div>
          ))}
        </TabsContent>}
        {!lifecycleRecord && <TabsContent value="overview">
          <h2 className="mb-2 mt-6 font-semibold">Recommended actions</h2>
          <ul className="list-disc space-y-1 pl-5 text-sm">
            {obligations.some((o) => o.status === "Overdue") && <li>Resolve {obligations.filter((o) => o.status === "Overdue").length} overdue obligation(s).</li>}
            {c && ['Active','Renewal'].includes(row.stage) && renewalNotice(c).days <= 90 && renewalNotice(c).days >= 0 && <li>Decide renewal before notice date {renewalNotice(c).date}.</li>}
            {c && c.gdpr && !c.dpa && <li>Attach a data processing agreement.</li>}
            {c && c.invoiced > c.value && c.value > 0 && <li>Invoiced spend exceeds contract value by {fmtMoney(c.invoiced - c.value)} — review leakage.</li>}
            <li>Review contract obligations and activity records.</li>
          </ul>
        </TabsContent>}
        <TabsContent value="commercial">
          {c && c.value > 0 && <dl className="mt-6 grid gap-4 rounded-sm border bg-card p-4 sm:grid-cols-3">
            <div><dt className="text-xs text-muted-foreground">Contracted</dt><dd className="font-semibold">{fmtMoney(c.value)}</dd></div>
            <div><dt className="text-xs text-muted-foreground">Invoiced</dt><dd className="font-semibold">{fmtMoney(c.invoiced)}</dd></div>
            <div><dt className="text-xs text-muted-foreground">Utilization</dt><dd className="font-semibold">{Math.round((c.invoiced / c.value) * 100)}%</dd></div>
          </dl>}
        </TabsContent>
        <TabsContent value="workflow">
          <div className="grid gap-4 md:grid-cols-2 text-sm">
            <div className="rounded-sm border bg-card p-4"><h3 className="mb-1 font-semibold">Approval</h3><p className="text-muted-foreground">{approval ? `${approval.events.length} decision event(s) recorded` : "No approval round in this session"}</p></div>
            <div className="rounded-sm border bg-card p-4"><h3 className="mb-1 font-semibold">Signature</h3><p className="text-muted-foreground">{packet ? `Executed ${packet.executionDate ?? ""}` : (c?.executionDate ? `Executed ${c.executionDate}` : "Not executed")}</p></div>
            <div className="rounded-sm border bg-card p-4"><h3 className="mb-1 font-semibold">Negotiation</h3><p className="text-muted-foreground">{negotiation ? "Negotiation workspace available" : "No open negotiation"}</p></div>
          </div>
        </TabsContent>
        <TabsContent value="activity">
          <ContractAuditWorkspace row={row} state={state} />
        </TabsContent>
      </Tabs>
      {obligationDraft && <CreateObligationDialog key={obligationDraft.id} value={obligationDraft}
        contracts={[row]} locked onClose={() => setObligationDraft(null)} onCreated={setSelectedObligation} />}
      <Sheet open={profileOpen} onOpenChange={setProfileOpen}>
        <SheetContent side="right" className="w-full overflow-y-auto sm:max-w-xl">
          <div className="space-y-5 pt-4">
            <SheetTitle className="flex items-center gap-3"><span aria-hidden className="grid size-11 shrink-0 place-items-center rounded-full bg-primary-soft text-sm font-semibold text-primary">{(profileType === "supplier" ? row.supplier : state.owner).split(/\s+/).map(part => part[0]).join("").slice(0,2).toUpperCase()}</span>{profileType === "supplier" ? row.supplier : state.owner}</SheetTitle>
            <SheetDescription>{profileType === "supplier" ? "Supplier profile" : "Contract owner profile"}</SheetDescription>
            {profileType === "supplier" ? <>
              {supplier && <dl className="grid grid-cols-2 gap-3 text-sm">{[["Category",supplier.category],["Headquarters",supplier.headquarters],["Contact",supplier.contact],["Relationship owner",supplier.owner]].map(([label,value])=><div key={label} className="min-w-0 border-b pb-2"><dt className="text-xs text-muted-foreground">{label}</dt><dd className="mt-1 break-words font-medium">{value}</dd></div>)}</dl>}
              <section><h3 className="mb-2 text-sm font-semibold">Contracts with this supplier</h3><div className="divide-y rounded-sm border"><div className="p-3"><p className="text-sm font-medium">{row.title}</p><p className="mt-1 text-xs text-muted-foreground">{row.id} · {row.stage} · {fmtMoney(row.value)}</p></div></div></section>
            </> : <>
              <dl className="grid grid-cols-2 gap-3 text-sm"><div className="border-b pb-2"><dt className="text-xs text-muted-foreground">Role</dt><dd className="mt-1 font-medium">{state.owner === c?.legalOwner ? "Legal counsel" : "Contract owner"}</dd></div><div className="border-b pb-2"><dt className="text-xs text-muted-foreground">Email · demo</dt><dd className="mt-1 font-medium">{state.owner.toLowerCase().replace(/[^a-z0-9]+/g,".")}@connect.example</dd></div></dl>
              <section><h3 className="mb-2 text-sm font-semibold">Contract owned</h3><div className="divide-y rounded-sm border"><div className="p-3"><p className="text-sm font-medium">{row.title}</p><p className="mt-1 text-xs text-muted-foreground">{row.id} · {row.supplier} · {row.stage}</p></div></div></section>
            </>}
          </div>
        </SheetContent>
      </Sheet>
      <Sheet open={!!selectedObligation} onOpenChange={(open) => { if (!open) setSelectedObligation(null); }}>
        <SheetContent className="w-full overflow-y-auto p-6 sm:max-w-3xl">
          <SheetTitle>Obligation record</SheetTitle>
          <SheetDescription className="mb-6">{row.id} · Contract commitment & acceptance</SheetDescription>
          {selectedObligation && <ObligationDetailWorkspace key={selectedObligation} id={selectedObligation} />}
        </SheetContent>
      </Sheet>
      <Dialog
        open={!!edit}
        onOpenChange={(open) => {
          if (!open) setEdit(null);
        }}
      >
        <DialogContent className="max-h-[85vh] overflow-y-auto">
          <DialogTitle>Edit repository metadata</DialogTitle>
          <DialogDescription>
            Administrative record · executed contract terms remain locked.
          </DialogDescription>
          {edit && (
            <>
              <div className="grid gap-3 sm:grid-cols-2">
                {(["owner", "businessUnit", "costCenter", "tags"] as const).map((key) => (
                  <label key={key} className="text-sm">
                    {
                      {
                        owner: "Contract owner",
                        businessUnit: "Business unit",
                        costCenter: "Cost center",
                        tags: "Tags",
                      }[key]
                    }
                    {key === "businessUnit" ? (
                      <select
                        aria-label="Business unit"
                        className="mt-1 w-full rounded-sm border bg-background p-2"
                        value={edit[key]}
                        onChange={(e) => setEdit({ ...edit, [key]: e.target.value })}
                      >
                        {[...new Set([edit.businessUnit, ...BUSINESS_UNITS])].map((v) => (
                          <option key={v}>{v}</option>
                        ))}
                      </select>
                    ) : (
                      <Input
                        className="mt-1"
                        value={edit[key]}
                        onChange={(e) => setEdit({ ...edit, [key]: e.target.value })}
                      />
                    )}
                  </label>
                ))}
              </div>
              <label className="text-sm">
                Confidentiality
                <select
                  className="mt-1 w-full rounded-sm border bg-background p-2"
                  value={edit.confidentiality}
                  onChange={(e) =>
                    setEdit({
                      ...edit,
                      confidentiality: e.target.value as RepositoryState["confidentiality"],
                    })
                  }
                >
                  <option>Internal</option>
                  <option>Confidential</option>
                </select>
              </label>
              <label className="text-sm">
                Notes
                <Textarea
                  value={edit.notes}
                  onChange={(e) => setEdit({ ...edit, notes: e.target.value })}
                />
              </label>
              {errors.map((e) => (
                <p role="alert" className="text-sm text-unfavorable" key={e}>
                  {e}
                </p>
              ))}
              <Button
                onClick={() => {
                  const issues = repositoryMetadataErrors(edit);
                  setErrors(issues);
                  if (issues.length) return;
                  saveRepositoryRecord({
                    ...edit,
                    activity: ["Metadata updated · L. Coelho", ...state.activity],
                  });
                  setEdit(null);
                }}
              >
                Save metadata
              </Button>
            </>
          )}
        </DialogContent>
      </Dialog>
      <Dialog open={upload} onOpenChange={setUpload}>
        <DialogContent className="max-h-[85vh] overflow-y-auto">
          <DialogTitle>{fileId ? "Add file version" : "Add repository file"}</DialogTitle>
          <DialogDescription>
            PDF, DOCX, XLSX, TXT or CSV · up to 5 MB · retained in this session only.
          </DialogDescription>
          <label className="text-sm">
            Category
            <select
              className="mt-1 w-full rounded-sm border bg-background p-2"
              disabled={!!fileId}
              value={kind}
              onChange={(e) => setKind(e.target.value as RepositoryFile["kind"])}
            >
              <option>Agreement</option>
              <option>Schedule</option>
              <option>Supporting file</option>
            </select>
          </label>
          <input
            ref={fileInput}
            type="file"
            className="hidden"
            accept=".pdf,.docx,.xlsx,.txt,.csv"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) void readFile(file);
            }}
          />
          <Button variant="outline" disabled={reading} onClick={() => fileInput.current?.click()}>
            <Upload className="size-4" />
            {reading ? "Reading file…" : "Choose file"}
          </Button>
          {revision && (
            <p className="break-all text-sm">
              {revision.name} · {Math.ceil(revision.bytes / 1024)} KB
            </p>
          )}
          <label className="text-sm">
            Version note
            <Input value={note} onChange={(e) => setNote(e.target.value)} />
          </label>
          {errors.map((e) => (
            <p role="alert" className="text-sm text-unfavorable" key={e}>
              {e}
            </p>
          ))}
          <Button
            disabled={!revision || reading}
            onClick={() => {
              if (!revision) return;
              saveRepositoryRecord(
                addRepositoryFile(
                  state,
                  { ...revision, note: note.trim() || "Uploaded by L. Coelho" },
                  kind,
                  fileId || undefined,
                ),
              );
              setUpload(false);
            }}
          >
            Save file
          </Button>
        </DialogContent>
      </Dialog>
      <Dialog
        open={!!preview}
        onOpenChange={(open) => {
          if (!open) setPreview(null);
        }}
      >
        <DialogContent className="max-h-[85vh] max-w-3xl overflow-y-auto">
          <DialogTitle className="break-all">{preview?.name}</DialogTitle>
          <DialogDescription>
            Version {preview?.version} · {preview?.at} · {preview?.note}
          </DialogDescription>
          {preview?.text ? (
            <pre className="max-h-96 overflow-auto whitespace-pre-wrap break-words bg-muted p-4 text-sm">
              {preview.text}
            </pre>
          ) : preview?.mime === "application/pdf" ? (
            <iframe title="File preview" src={preview.dataUrl} className="h-96 w-full border" />
          ) : (
            <p className="text-sm text-muted-foreground">Preview unavailable for this format.</p>
          )}
          <Button
            variant="outline"
            onClick={() => {
              if (preview) download(preview.name, preview.text, preview.dataUrl);
            }}
          >
            <Download className="size-4" />
            Download file
          </Button>
        </DialogContent>
      </Dialog>
      <Dialog open={archive} onOpenChange={setArchive}>
        <DialogContent>
          <DialogTitle>{state.archived ? "Restore record" : "Archive record"}</DialogTitle>
          <DialogDescription>
            {state.archived
              ? "Return this record to the current repository."
              : "Archiving does not terminate the agreement or remove obligations."}
          </DialogDescription>
          {!state.archived && (
            <label className="text-sm">
              Archive reason
              <Textarea value={reason} onChange={(e) => setReason(e.target.value)} />
            </label>
          )}
          {errors.map((e) => (
            <p role="alert" className="text-sm text-unfavorable" key={e}>
              {e}
            </p>
          ))}
          <Button
            onClick={() => {
              if (!state.archived && !reason.trim()) {
                setErrors(["Enter an archive reason."]);
                return;
              }
              saveRepositoryRecord(archiveRepository(state, reason));
              setArchive(false);
            }}
          >
            {state.archived ? "Restore record" : "Confirm archive"}
          </Button>
        </DialogContent>
      </Dialog>
      <Dialog
        open={!!amendment}
        onOpenChange={(open) => {
          if (!open) setAmendment(null);
        }}
      >
        <DialogContent>
          <DialogTitle>Draft amendment</DialogTitle>
          <DialogDescription>
            Proposed changes · original agreement remains unchanged.
          </DialogDescription>
          {amendment && (
            <>
              {(["title", "reason", "effectiveDate"] as const).map((key) => (
                <label key={key} className="text-sm">
                  {
                    {
                      title: "Amendment title",
                      reason: "Change summary",
                      effectiveDate: "Proposed effective date",
                    }[key]
                  }
                  <Input
                    type={key === "effectiveDate" ? "date" : "text"}
                    className="mt-1"
                    value={amendment[key]}
                    onChange={(e) => setAmendment({ ...amendment, [key]: e.target.value })}
                  />
                </label>
              ))}
              {errors.map((e) => (
                <p role="alert" className="text-sm text-unfavorable" key={e}>
                  {e}
                </p>
              ))}
              <Button
                onClick={() => {
                  const issues = repositoryAmendmentErrors(row, amendment);
                  setErrors(issues);
                  if (issues.length) return;
                  saveRepositoryRecord(saveRepositoryAmendment(state, row, amendment));
                  setAmendment(null);
                }}
              >
                Save amendment draft
              </Button>
            </>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}

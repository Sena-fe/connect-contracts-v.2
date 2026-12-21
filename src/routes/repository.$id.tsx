import { NativeSelect } from "@/components/ui/select";
import { HandshakeLoader } from '@/components/connect/HandshakeLoader';
import { usePersona } from "@/components/connect/PersonaContext";
import { SUPPLIER_ORG } from "@/lib/personas";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState, useRef } from "react";
import { Download, Upload, Archive, FileText, FilePlus2, Copy, Sparkles, ArrowLeft, MoreHorizontal, PenTool, Zap, Columns3 } from "lucide-react";
import { DropdownMenu, DropdownMenuTrigger, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator } from "@/components/ui/dropdown-menu";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Checkbox } from "@/components/ui/checkbox";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { HoverCard, HoverCardContent, HoverCardTrigger } from "@/components/ui/hover-card";
import { IdentityAvatar } from "@/components/ui/avatar";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Sheet, SheetContent, SheetTitle, SheetDescription } from "@/components/ui/sheet";
import { ContractAuditWorkspace } from "@/components/connect/workspaces/ContractAuditWorkspace";
import { contractRecords } from "@/lib/contract-records";
import { ContractDocument } from "@/components/connect/ContractDocument";
import { ContractJourney } from "@/components/connect/ContractJourney";
import { CloseOutCard } from "@/components/connect/CloseOutCard";
import { ContractOaSummary, ContractOutlineAgreements } from "@/components/connect/OutlineAgreements";
import { CreateOaWorkflow } from "@/components/connect/OutlineAgreementAuthoring";
import { MilestoneDateTile, UpcomingMilestonesCard, type UpcomingMilestone } from "@/components/connect/UpcomingMilestonesCard";
import { ContractRemindersManager } from "@/components/connect/ContractRemindersManager";
import { CreateObligationDialog } from "@/components/connect/workspaces/CreateObligationDialog";
import { ObligationFields } from "@/components/connect/workspaces/ObligationDetailWorkspace";
import { createDefaultExpirationReminder, reminderFromField } from "@/lib/contract-reminders";
import {
  PageHeader,
  Pill,
  AgentStrip,
  Bar,
  EmptyState,
} from "@/components/connect/primitives";
import { useRequests } from "@/components/connect/RequestContext";
import { WaitingOnStrip, waitingForRow } from "@/components/connect/WaitingOn";
import {
  CONTRACTS,
  clausePlainText,
  TEMPLATES,
  SUPPLIER_PROFILES,
  BUSINESS_UNITS,
  daysUntil,
  renewalNotice,
  dpaStatus,
  fmtMoney,
  newRepositoryState,
  newAuthoringDraft,
  draftTemplateClauses,
  repositoryMetadataErrors,
  archiveRepository,
  transitionRepositoryAmendment,
  signaturePacketText,
  simulateAI,
  type RepositoryRow,
  type RepositoryState,
  DEMO_AS_OF,
  type DraftClause,
  type ObligationRecord,
  newObligation,
  saveObligation,
  completeObligation,
  nextObligation,
  setObligationState,
} from "@/data/contracts";
import { toast } from "sonner";
import { newRelatedContractDraft } from "@/lib/contract-creation-start";
export const Route = createFileRoute("/repository/$id")({
  validateSearch: (search: Record<string, unknown>): { tab?: string; obligationId?: string; editObligation?: string } => ({ ...(typeof search['tab'] === 'string' ? { tab: search['tab'] } : {}), ...(typeof search['obligationId'] === 'string' ? { obligationId: search['obligationId'] } : {}), ...(typeof search['editObligation'] === 'string' ? { editObligation: search['editObligation'] } : {}) }),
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
const dateLabel = (date: string) => date ? new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }).format(new Date(`${date}T00:00:00Z`)) : "Not set";
function reminderOffsetDate(dateValue: string, amount: number, unit: "days" | "weeks" | "months") {
  if (!dateValue) return "";
  const date = new Date(`${dateValue}T12:00:00Z`);
  if (unit === "days") date.setUTCDate(date.getUTCDate() - amount);
  else if (unit === "weeks") date.setUTCDate(date.getUTCDate() - amount * 7);
  else { const day = date.getUTCDate(); date.setUTCDate(1); date.setUTCMonth(date.getUTCMonth() - amount); date.setUTCDate(Math.min(day, new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 0)).getUTCDate())); }
  return date.toISOString().slice(0, 10);
}
const shortMoney = (value: number, currency: string) => new Intl.NumberFormat("en-US", { style: "currency", currency, notation: "compact", maximumFractionDigits: 1 }).format(value);
const exactMoney = (value: number, currency: string) => new Intl.NumberFormat("en-US", { style: "currency", currency, currencyDisplay: "code", minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(value);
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
  const routeSearch = Route.useSearch();
  const navigate = useNavigate();
  const {
    repositoryRecords,
    saveRepositoryRecord,
    saveDraft,
    signaturePackets,
    negotiations,
    approvals,
    saveApproval,
  } = useRequests();
  const state = repositoryRecords.find((r) => r.id === row.id) ?? newRepositoryState(row);
  const c = row.contract;
  const packet = signaturePackets.find((p) => p.contractId === row.id && p.status === "Executed");
  const sourceClauses: DraftClause[] = row.draft?.clauses?.length
    ? row.draft.clauses
    : packet?.document.map(clause => ({ id: clause.id, name: clause.name, text: clause.text, position: "Custom" as const, comments: [] })) ?? [];
  const [contractReminders, setContractReminders] = useState(() => {
    if (!["Active", "Renewal"].includes(row.stage)) return state.reminders ?? [];
    if (state.reminders?.some(reminder => reminder.kind === 'expiration')) return state.reminders;
    const expiration = createDefaultExpirationReminder(row.owner, row.draft?.contractEditors ?? []);
    expiration.date = row.end;
    const editors = row.draft?.contractEditors ?? [];
    const additionalReminders = state.reminders ?? [
      ...(row.draft?.spendAlert ? [reminderFromField('spend', row.draft.spendAlert, row.owner, editors)] : []),
      ...(row.draft?.paymentTermAlert ? [reminderFromField('paymentTerms', row.draft.paymentTermAlert, row.owner, editors)] : []),
    ];
    return [expiration, ...additionalReminders];
  });
  const clauseText = (...names: string[]) => {
    const clause = sourceClauses.find((item) => names.includes(item.name.trim().toLowerCase()));
    return clause ? clausePlainText(clause.text).trim() || undefined : undefined;
  };
  const negotiation = negotiations.find((n) => n.id === row.id);
  const approval = approvals.find((a) => a.id === row.id);
  const supportingDocuments = state.supportingDocuments ?? approval?.supportingDocuments ?? row.draft?.supportingDocuments ?? [];
  const canAmend = ["Active", "Renewal"].includes(row.stage);
  const amendmentRecordCount = state.amendments.length + (state.changes?.length ?? 0);
  const context = useRequests();
  const [obligationDraft, setObligationDraft] = useState<ObligationRecord | null>(null);
  const [selectedObligationId, setSelectedObligationId] = useState<string | null>(null);
  const [highlightedObligationId, setHighlightedObligationId] = useState<string | null>(null);
  const [completedAnimationId, setCompletedAnimationId] = useState<string | null>(null);
  const [obligationEditDraft, setObligationEditDraft] = useState<ObligationRecord | null>(null);
  const [obligationEditReason, setObligationEditReason] = useState('');
  const [obligationEditErrors, setObligationEditErrors] = useState<string[]>([]);
  const autoEditObligationRef = useRef('');
  const contractObligations = context.obligations.filter(obligation => obligation.contract.id === row.id);
  const obligationUsers = [...new Set([
    ...CONTRACTS.map(contract => contract.procurementOwner),
    ...context.drafts.flatMap(draft => [draft.owner, ...(draft.contractEditors ?? [])]),
    ...context.repositoryRecords.map(record => record.owner),
    ...context.obligations.flatMap(obligation => [obligation.owner, obligation.reviewer]),
  ].filter(Boolean))].sort((a, b) => a.localeCompare(b));
  const createLinkedContract = (contractType: "SOW" | "Amendment" | "MSA" | "DPA" | "NDA" | "POC" | "Short Form" | "Order Form", renewal = false) => {
    const draft = newRelatedContractDraft(row.id, contractType, context.library, renewal);
    if (!draft) { toast.error("This contract can’t be used as the source for a linked draft."); return; }
    context.saveDraft(draft);
    navigate({ to: "/contract-creation", search: { contractId: draft.id, step: "authoring" } });
  };
  const relatedDrafts = context.drafts.filter(draft => draft.parentId === row.id);
  const record = contractRecords(context).contracts.find(r => r.id === row.id);
  function duplicateContract() {
    const id = `D-${Date.now().toString(36).toUpperCase()}`;
    const base = newAuthoringDraft(id);
    const templateId = TEMPLATES.find((template) => template.type === row.type)?.id ?? base.templateId;
    const sourcePacket = signaturePackets.filter((item) => item.contractId === row.id && item.status !== "Voided").at(-1);
    const clauses = row.draft?.clauses ?? (sourcePacket?.document.length ? sourcePacket.document.map((clause) => ({ id: clause.id, name: clause.name, text: clause.text, position: "Custom" as const, comments: [] })) : draftTemplateClauses(row.type, context.library));
    const copied = {
      ...base,
      title: `${row.title} (Copy)`,
      templateId,
      supplier: row.supplier,
      entity: row.legalEntity,
      parentId: row.draft?.parentId ?? row.contract?.parentId ?? "",
      origin: row.draft?.origin ?? row.contract?.documentOrigin ?? "Buyer template",
      sourceName: "",
      value: String(row.value),
      start: row.start,
      end: row.end,
      law: row.draft?.law ?? row.contract?.law ?? base.law,
      paymentDays: String(row.draft?.paymentDays ?? row.contract?.paymentTerms ?? base.paymentDays),
      scope: row.draft?.scope ?? `New agreement based on ${row.title}. Review and update the scope before saving.`,
      personalData: row.draft?.personalData ?? row.contract?.gdpr ?? base.personalData,
      currency: row.draft?.currency ?? row.contract?.currency ?? "USD",
      clauses: structuredClone(clauses),
      ...(row.draft?.paymentTiers ? { paymentTiers: structuredClone(row.draft.paymentTiers) } : {}),
      status: "Draft" as const,
      requestId: null,
      owner: row.owner,
      versions: [],
      activity: [`Created as a new copy of ${row.id}; approvals, signatures and history reset`],
    };
    saveDraft(copied);
    toast.success("New draft created with contract terms and clauses copied");
    navigate({ to: "/contract-creation", search: { contractId: id, step: "authoring" } });
  }
  const supplier = SUPPLIER_PROFILES.find((s) => s.id === record?.supplierId);
  const linked = CONTRACTS.filter((r) => r.id === c?.parentId || r.parentId === row.id);
  const lifecycleRecord = ["Active", "Renewal", "Expired"].includes(row.stage);
  const reminderEligible = ["Active", "Renewal"].includes(row.stage);
  const [tab, setTab] = useState(lifecycleRecord ? "overview" : "contract");
  useEffect(() => {
    if (routeSearch.tab === 'obligations') setTab('obligations');
    if (routeSearch.obligationId) setSelectedObligationId(routeSearch.obligationId);
    if (!routeSearch.editObligation) autoEditObligationRef.current = '';
    if (routeSearch.editObligation && routeSearch.editObligation !== autoEditObligationRef.current) {
      autoEditObligationRef.current = routeSearch.editObligation;
      const item = context.obligations.find(obligation => obligation.id === routeSearch.editObligation);
      if (item) { setObligationEditDraft(item); setObligationEditReason(''); setObligationEditErrors([]); }
    }
  }, [routeSearch.tab, routeSearch.obligationId, routeSearch.editObligation, context.obligations]);
  useEffect(() => {
    const targetId = routeSearch.obligationId;
    if (!targetId || routeSearch.tab !== 'obligations' || selectedObligationId !== targetId) return;
    const timer = window.setTimeout(() => {
      const target = document.getElementById(`contract-obligation-${targetId}`);
      if (!target) return;
      setHighlightedObligationId(targetId);
      target.scrollIntoView({ behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'center' });
      window.setTimeout(() => setHighlightedObligationId(current => current === targetId ? null : current), 2600);
    }, 180);
    return () => window.clearTimeout(timer);
  }, [routeSearch.tab, routeSearch.obligationId, selectedObligationId]);
  const [visibleSummaryTerms, setVisibleSummaryTerms] = useState<string[]>(() => {
    if (typeof window === "undefined") return ["paymentTerms", "governingLaw", "rebate"];
    try {
      const stored = window.localStorage.getItem(`connect-contracts:contract-summary:v1:${row.id}`);
      const parsed = stored ? JSON.parse(stored) : null;
      return Array.isArray(parsed) && parsed.every((value) => typeof value === "string") ? parsed : ["paymentTerms", "governingLaw", "rebate"];
    } catch { return ["paymentTerms", "governingLaw", "rebate"]; }
  });
  const [edit, setEdit] = useState<RepositoryState | null>(null);
  const [errors, setErrors] = useState<string[]>([]);
  const [supportingCategory, setSupportingCategory] = useState<NonNullable<RepositoryState["supportingDocuments"]>[number]["category"]>("Other");
  const supportingDocumentInput = useRef<HTMLInputElement>(null);
  const [archive, setArchive] = useState(false);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [summary, setSummary] = useState("");
  const [profileOpen, setProfileOpen] = useState(false);
  useEffect(() => {
    try { window.localStorage.setItem(`connect-contracts:contract-summary:v1:${row.id}`, JSON.stringify(visibleSummaryTerms)); } catch { /* Keep the selection for this session when storage is unavailable. */ }
  }, [row.id, visibleSummaryTerms]);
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
  const rebate = row.draft?.rebateTerms;
  const summaryTermOptions = [
    { id: "paymentTerms", label: "Payment term", value: row.draft?.paymentDays ? `${row.draft.paymentDays} days` : row.draft?.paymentTermsClause ?? clauseText("payment terms", "payment term") ?? (c ? `${c.paymentTerms} days` : "Not recorded") },
    { id: "governingLaw", label: "Governing law", value: row.draft?.law ?? c?.law ?? clauseText("governing law") ?? "Not recorded" },
    { id: "rebate", label: "Rebate", value: rebate ? `${rebate.rate}% · ${rebate.frequency} · ${rebate.threshold ? `from ${rebate.threshold}` : "no threshold recorded"}` : clauseText("rebate", "rebates") ?? "Not recorded" },
    { id: "liabilityCap", label: "Liability cap", value: clauseText("limitation of liability", "liability cap") ?? c?.liabilityCap ?? "Not recorded" },
    { id: "terminationNotice", label: "Termination notice", value: row.draft?.terminationNoticeDays ? `${row.draft.terminationNoticeDays} days` : clauseText("termination", "termination notice") ?? (c ? `${c.terminationNoticeDays} days` : "Not recorded") },
    { id: "renewalTerm", label: "Renewal term", value: c ? `${c.autoRenew ? "Automatic · " : "Manual · "}${c.renewalTermMonths} months` : row.draft?.renewalTermMonths ? `${row.draft.renewalTermMonths} months` : "Not recorded" },
    { id: "effectiveDate", label: "Effective date", value: dateLabel(row.start) },
    { id: "endDate", label: "End date", value: dateLabel(row.end) },
  ];
  function addSupportingDocuments(files: FileList | null) {
    if (!files?.length || state.archived) return;
    const additions = Array.from(files).map((file, index) => ({
      id: `${Date.now()}-${index}-${file.name}`,
      name: file.name,
      category: supportingCategory,
      type: file.type || "Unknown file type",
      size: file.size,
      file,
    }));
    const next = [...supportingDocuments, ...additions];
    saveRepositoryRecord({ ...state, supportingDocuments: next, activity: [`Supporting document added · ${additions.length} file${additions.length === 1 ? "" : "s"}`, ...state.activity] });
    if (approval) saveApproval({ ...approval, supportingDocuments: next });
    if (row.draft) saveDraft({ ...row.draft, supportingDocuments: next });
  }
  async function review() {
    setBusy(true);
    try {
      setSummary(
        await simulateAI(
          `${row.title} · ${row.stage}. Committed value: ${fmtMoney(row.value)} USD. Term: ${row.start} to ${row.end}. ${c ? `Liability: ${c.liabilityCap}. ${dpaStatus({ ...c, stage: row.stage })}. Renewal ${renewalNotice(c).date}.` : (row.draft?.scope ?? "Scope not set.")} ${state.amendments.length} tracked amendment drafts; these do not alter executed terms.`,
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
  const lifecycleNotice = c && row.stage !== "Terminated" ? renewalNotice(c) : null;
  const nextRenewalDate = lifecycleNotice?.date && lifecycleNotice.date !== "No expiry" && lifecycleNotice.date >= DEMO_AS_OF ? lifecycleNotice.date : row.end;
  const daysLeft = nextRenewalDate ? daysUntil(nextRenewalDate) : null;
  const nextActions: { label: string; run: () => void }[] = [
    ...(notice && notice.days >= 0 && notice.days <= 90 ? [{ label: notice.days === 0 ? "Decide renewal · due today" : `Decide renewal · ${notice.days} days left`, run: () => setTab("workflow") }] : []),
    ...(c && c.gdpr && !c.dpa ? [{ label: "Attach data processing agreement", run: () => setTab("documents") }] : []),
    ...(c && c.value > 0 && c.invoiced > c.value ? [{ label: "Review spend over contract value", run: () => setTab("overview") }] : []),
    ...(!lifecycleRecord && !summary ? [{ label: "Get AI summary", run: () => { void review(); } }] : []),
  ];
  const termStart = row.start ? new Date(`${row.start}T00:00:00Z`).getTime() : 0;
  const termEnd = row.end ? new Date(`${row.end}T00:00:00Z`).getTime() : 0;
  const termToday = new Date(`${DEMO_AS_OF}T00:00:00Z`).getTime();
  const termProgress = termStart && termEnd > termStart ? Math.max(0, Math.min(100, ((termToday - termStart) / (termEnd - termStart)) * 100)) : 0;
  const noticeDays = c?.noticeDays ?? (row.draft?.termType === "Automatic Renewal" ? Number(row.draft.terminationNoticeDays) || null : null);
  const noticePosition = noticeDays != null && termStart && termEnd > termStart ? Math.max(0, Math.min(100, ((termEnd - noticeDays * 86400000 - termStart) / (termEnd - termStart)) * 100)) : null;
  const noticeDate = noticeDays != null && termEnd ? new Date(termEnd - noticeDays * 86400000).toISOString().slice(0, 10) : null;
  const milestones = [
    ...(row.start && row.start >= DEMO_AS_OF ? [{ date: row.start, label: "Contract starts" }] : []),
    ...(lifecycleNotice?.date && lifecycleNotice.date !== "No expiry" && lifecycleNotice.date >= DEMO_AS_OF ? [{ date: lifecycleNotice.date, label: c?.autoRenew ? "Non-renewal notice" : "Renewal review" }] : []),
    ...(row.end && row.end >= DEMO_AS_OF ? [{ date: row.end, label: "Contract end" }] : []),
  ].sort((a, b) => a.date.localeCompare(b.date)).slice(0, 3);
  const upcomingReminders = contractReminders.flatMap(reminder => {
    if (!reminder.enabled) return [];
    const milestoneDate = reminder.kind === "expiration" ? row.end : reminder.date;
    const items = reminder.emailEnabled ? reminder.offsets.map(offset => ({ id: `${reminder.id}-${offset.amount}-${offset.unit}`, title: reminder.title, date: reminderOffsetDate(milestoneDate, offset.amount, offset.unit), detail: `${offset.amount} ${offset.unit} before` })) : [];
    if (reminder.calendarEnabled && milestoneDate) items.push({ id: `${reminder.id}-event`, title: reminder.title, date: milestoneDate, detail: "Calendar event" });
    return items;
  }).filter(item => item.date >= DEMO_AS_OF).sort((a, b) => a.date.localeCompare(b.date)).slice(0, 4);
  const agreementFile = state.files.find((file) => file.kind === "Agreement");
  const agreementRevision = agreementFile?.revisions.at(-1);
  return (
    <>
      <Link to="/my-contracts" className="mb-3 inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground"><ArrowLeft className="size-3.5" />Contracts / {row.id}</Link>
      {!lifecycleRecord && <WaitingOnStrip waiting={waitingForRow(row, context)} onAction={() => { const w = waitingForRow(row, context); window.location.assign(w.party === "Legal" || row.stage === "Authoring" ? `/contract-creation?contractId=${row.id}` : ["Approval", "Signature"].includes(row.stage) ? "/contract-creation?step=approvals&contractId=" + row.id : `/contract-creation?step=supplier-review&contractId=${row.id}`); }} />}
      <section className="mb-5 overflow-hidden rounded-md border bg-card">
        <div className="flex flex-wrap items-start justify-between gap-4 p-5 pb-4">
          <div className="min-w-0 flex-1">
            <p className="mb-1.5 flex flex-wrap items-center gap-2 text-xs text-muted-foreground"><span className="font-mono">{row.id}</span><span aria-hidden="true">·</span><span>{row.type}</span><span aria-hidden="true">·</span><span>{row.legalEntity}</span></p>
            <div className="flex flex-wrap items-center gap-2"><h1 className="text-xl font-semibold tracking-tight">{row.title}</h1><Pill tone={["Active", "Renewal"].includes(row.stage) ? "favorable" : "neutral"}>{row.stage}</Pill>{state.archived && <Pill tone="unfavorable">Archived</Pill>}</div>
            <IdentityAvatar name={row.supplier} size="small" onClick={() => setProfileOpen(true)} className="mt-2" />
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {canAmend && <DropdownMenu modal={false}><DropdownMenuTrigger asChild><Button variant="outline" disabled={state.archived}><FilePlus2 className="size-4" />Create linked contract</Button></DropdownMenuTrigger><DropdownMenuContent align="end"><DropdownMenuItem onSelect={() => createLinkedContract("SOW")}>Statement of Work (SOW)</DropdownMenuItem><DropdownMenuItem onSelect={() => createLinkedContract("Order Form")}>Order Form</DropdownMenuItem><DropdownMenuItem onSelect={() => createLinkedContract("Amendment")}>Amendment</DropdownMenuItem><DropdownMenuItem onSelect={() => createLinkedContract("MSA")}>Master Services Agreement (MSA)</DropdownMenuItem><DropdownMenuItem onSelect={() => createLinkedContract("DPA")}>Data Processing Agreement (DPA)</DropdownMenuItem><DropdownMenuItem onSelect={() => createLinkedContract("NDA")}>NDA</DropdownMenuItem><DropdownMenuItem onSelect={() => createLinkedContract("POC")}>Proof of Concept (POC)</DropdownMenuItem><DropdownMenuItem onSelect={() => createLinkedContract("Short Form")}>Short Form agreement</DropdownMenuItem></DropdownMenuContent></DropdownMenu>}
            {!state.archived && ["Active", "Renewal"].includes(row.stage) && <CreateOaWorkflow contractId={row.id} directFromContract trigger={<Button variant="outline"><FilePlus2 className="size-4" />Create outline agreement</Button>} />}
            {row.stage === "Expired" && !state.archived && <Button variant="outline" onClick={() => createLinkedContract("Amendment", true)}><FilePlus2 className="size-4" />Renew</Button>}
            {!lifecycleRecord && <Button disabled={busy} onClick={review}>{busy?<HandshakeLoader size="sm" />:<Sparkles className="size-4"/>}{busy ? "Reviewing…" : "Review with Connect"}</Button>}
            {["Authoring", "Negotiation", "Approval"].includes(row.stage) && <Button asChild variant="outline"><Link to="/contract-creation" search={{ contractId: row.id, step: row.draft && row.stage === "Authoring" ? "authoring" : "supplier-review" }}><PenTool className="size-4" />Continue in Create</Link></Button>}
            <DropdownMenu modal={false}>
              <DropdownMenuTrigger asChild><Button variant="outline" size="icon" aria-label="More contract actions"><MoreHorizontal className="size-4" /></Button></DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                {!state.archived && !["Terminated", "Closed"].includes(row.stage) && <DropdownMenuItem onSelect={() => createLinkedContract("Amendment")}>Create termination amendment</DropdownMenuItem>}
                <DropdownMenuItem onSelect={() => download(`${row.id}-record.txt`, `${row.title}\nDEMO RECORD\n${terms.map((t) => t.join(": ")).join("\n")}\n\nACTIVITY\n${activity.join("\n")}`)}><Download className="size-4" />Export</DropdownMenuItem>
                <DropdownMenuItem disabled={state.archived} onSelect={duplicateContract}><Copy className="size-4" />Duplicate contract</DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem onSelect={() => { setArchive(true); setReason(""); setErrors([]); }}><Archive className="size-4" />{state.archived ? "Restore" : "Archive"}</DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>
        <div className="grid gap-5 border-t px-5 py-4 md:grid-cols-[minmax(13rem,0.75fr)_minmax(0,1.25fr)] md:items-center">
          <div>
            <p className="text-xs font-medium text-muted-foreground">Committed value</p>
            <div className="mt-1 flex flex-wrap items-baseline gap-x-2"><span className="text-3xl font-semibold tracking-tight tabular-nums">{shortMoney(row.value, row.currency)}</span><span className="text-sm text-muted-foreground">{row.currency}</span></div>
            <p className="mt-1 text-xs tabular-nums text-muted-foreground">{exactMoney(row.value, row.currency)}</p>
            {!lifecycleRecord && c && c.value > 0 && <div className="mt-3"><Bar value={Math.min(100, utilization)} tone={utilization > 100 ? "unfavorable" : "primary"} /><p className="mt-1 text-xs text-muted-foreground">{utilization}% invoiced · {fmtMoney(c.invoiced)} {row.currency}</p></div>}
          </div>
          <div className="grid min-w-0 gap-4 sm:grid-cols-[minmax(0,1fr)_minmax(12rem,0.72fr)]">
          <div className="min-w-0">
            <div className="flex flex-wrap items-end justify-between gap-x-4 gap-y-1">
              <div><p className="text-sm font-semibold">Term &amp; renewal</p><p className="mt-0.5 text-xs text-muted-foreground">{c?.autoRenew ? `${c.noticeDays}-day non-renewal notice` : "Renewal review"}</p></div>
              <p className="text-sm font-medium tabular-nums">{row.stage === "Terminated" ? "Terminated" : daysLeft !== null && daysLeft >= 0 ? `${c?.autoRenew ? "Renewal" : "Renewal review"} in ${daysLeft} days` : "Term ended"}</p>
            </div>
            <HoverCard openDelay={120}>
              <HoverCardTrigger asChild><button type="button" aria-label="View contract term and renewal dates" className="mt-2 block w-full rounded-sm text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                <div className="relative h-2 overflow-visible rounded-full bg-muted"><div className="h-full overflow-hidden rounded-full"><div className="h-full rounded-full bg-primary" style={{ width: `${termProgress}%` }} /></div>{noticePosition !== null && <span aria-label={`Notice period marker · ${dateLabel(noticeDate!)}`} title={`Notice period · ${dateLabel(noticeDate!)}`} className="absolute -top-1 -bottom-1 border-l-2 border-dashed border-red-600" style={{ left: `${noticePosition}%` }} />}</div>
                <div className="mt-1.5 flex justify-between gap-3 text-xs text-muted-foreground"><span>Start · {dateLabel(row.start)}</span><span className="text-right">End · {dateLabel(row.end)}</span></div>
                {noticePosition !== null && <p className="mt-1.5 flex items-center gap-2 text-[11px] text-muted-foreground"><span aria-hidden="true" className="h-3 w-0 border-l-2 border-dashed border-red-600" />Notice period · {dateLabel(noticeDate!)}</p>}
              </button></HoverCardTrigger>
              <HoverCardContent align="end" className="w-80 space-y-3 p-4">
                <p className="text-sm font-semibold">Term &amp; renewal dates</p>
                <dl className="space-y-2 text-xs"><div className="flex justify-between gap-4"><dt className="text-muted-foreground">Effective date</dt><dd className="text-right font-medium tabular-nums">{dateLabel(row.start)}</dd></div><div className="flex justify-between gap-4"><dt className="text-muted-foreground">Contract end</dt><dd className="text-right font-medium tabular-nums">{dateLabel(row.end)}</dd></div>{lifecycleNotice && lifecycleNotice.date !== "No expiry" && <div className="flex justify-between gap-4"><dt className="text-muted-foreground">{c?.autoRenew ? "Non-renewal notice date" : "Renewal review date"}</dt><dd className="text-right font-medium tabular-nums">{dateLabel(lifecycleNotice.date)}</dd></div>}<div className="flex justify-between gap-4"><dt className="text-muted-foreground">Notice period</dt><dd className="text-right font-medium">{noticeDays != null ? `${noticeDays} days` : "Not recorded"}</dd></div><div className="flex justify-between gap-4"><dt className="text-muted-foreground">Renewal terms</dt><dd className="text-right font-medium">{c ? `${c.autoRenew ? "Automatic" : "Manual"} · ${c.renewalTermMonths} months` : row.draft?.renewalTermMonths ? `${row.draft.renewalTermMonths} months` : "Not recorded"}</dd></div></dl>
              </HoverCardContent>
            </HoverCard>
          </div>
          {reminderEligible && <section className="min-w-0 border-t pt-3 sm:border-l sm:border-t-0 sm:pl-4 sm:pt-0" aria-label="Next reminders">
            <div className="flex items-center justify-between gap-2"><p className="text-sm font-semibold">Next reminders</p><Button type="button" size="sm" variant="link" className="h-auto px-0 text-xs" onClick={() => setTab("obligations")}>See obligations</Button></div>
            {upcomingReminders.length ? <ul className="mt-2 space-y-2">{upcomingReminders.slice(0, 2).map(item => <li key={item.id} className="min-w-0"><p className="truncate text-sm font-medium">{item.title}</p><p className="text-xs text-muted-foreground">{dateLabel(item.date)} · {item.detail}</p></li>)}</ul> : <div className="mt-2"><p className="text-xs text-muted-foreground">Create reminders or obligations for this contract.</p><Button type="button" size="sm" variant="tertiary" className="mt-1 h-7 px-2 text-xs" onClick={() => setTab("obligations")}>Open obligations</Button></div>}
          </section>}
          </div>
        </div>
        <ContractOaSummary contractId={row.id} value={row.value}/>
        {nextActions.length > 0 && !lifecycleRecord && <div className="flex flex-wrap items-center gap-2 border-t bg-primary-soft/40 px-5 py-3"><span className="mr-1 inline-flex items-center gap-1.5 text-xs font-semibold"><Zap className="size-3.5 text-primary" />Next best actions</span>{nextActions.map((a) => <Button key={a.label} size="sm" variant="outline" className="h-7 bg-card text-xs" onClick={a.run}>{a.label}</Button>)}</div>}
      </section>
      {!lifecycleRecord && <><ContractJourney row={row} /><CloseOutCard row={row} /></>}
      {state.archived && <AgentStrip title="Archived record">{state.archiveReason}</AgentStrip>}
      {summary && !lifecycleRecord && <AgentStrip title="Connect review · simulated">{summary}</AgentStrip>}
      <Tabs value={tab} onValueChange={setTab}>
        <div className="mb-4 overflow-x-auto">
          <TabsList className="h-auto justify-start gap-2 bg-transparent p-0">
            {(lifecycleRecord ? [["overview","Overview"],["contract","Contract"],...(reminderEligible ? [["obligations","Obligations"]] : []),["documents","Documents"],["amendments","Amendments"],["outline","Outline agreements"],["activity","Activity"]] : [["contract","Contract"],["overview","Overview"],["documents","Documents"],["amendments","Amendments"],["outline","Outline agreements"],["workflow","Workflow"],["activity","Activity"]]).map(([id, label]) => (
              <TabsTrigger key={id} value={id ?? ""} className="rounded-none border-b-2 border-transparent px-3 py-2 data-[state=active]:border-primary data-[state=active]:bg-transparent data-[state=active]:text-foreground data-[state=active]:shadow-none">
                {label}
              </TabsTrigger>
            ))}
          </TabsList>
        </div>
        <TabsContent value="contract"><ContractDocument row={row} /></TabsContent>
        {reminderEligible && <TabsContent value="obligations">
          <section className="space-y-5">
            <header className="flex flex-wrap items-end justify-between gap-3"><div><h2 className="text-lg font-semibold">Obligations</h2><p className="mt-1 max-w-2xl text-sm text-muted-foreground">Track supplier and buyer commitments, assign an owner, set a due date and configure reminders. Link an obligation to a clause when it helps; a clause is optional.</p></div><Button type="button" onClick={() => { const draft = newObligation(`O-${Date.now().toString(36).toUpperCase()}`, row); setObligationDraft(draft); }}><FilePlus2 className="size-4"/>Add obligation</Button></header>
            <div className="grid gap-3 sm:grid-cols-3">
              {[['Open', contractObligations.filter(item => !item.completed && !item.cancelledAt).length], ['Overdue', contractObligations.filter(item => !item.completed && !item.cancelledAt && item.status === 'Overdue').length], ['Completed', contractObligations.filter(item => item.completed).length]].map(([label, count]) => <section key={label} className="rounded-md border bg-card px-4 py-3"><p className="text-xs text-muted-foreground">{label}</p><p className="mt-1 text-xl font-semibold tabular-nums">{count}</p></section>)}
            </div>
            {contractObligations.length ? <div className="space-y-3">{contractObligations.map(obligation => { const nextOccurrence = contractObligations.find(item => item.parentId === obligation.id); return <article id={`contract-obligation-${obligation.id}`} key={obligation.id} className={`rounded-md border bg-card transition-shadow ${highlightedObligationId === obligation.id ? 'obligation-target-highlight' : ''}`}>
              <button type="button" aria-expanded={selectedObligationId === obligation.id} onClick={() => setSelectedObligationId(current => current === obligation.id ? null : obligation.id)} className="flex w-full flex-wrap items-center gap-3 p-4 text-left hover:bg-muted/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                <MilestoneDateTile date={obligation.due}/><span className={`min-w-0 flex-1 transition-all duration-300 ${obligation.completed ? 'text-muted-foreground' : ''}`}><span className="block text-xs text-muted-foreground no-underline">{obligation.type}{obligation.clauseRef ? ` · ${obligation.clauseRef}` : ' · Not linked to a clause'}</span><span className="relative mt-1 block text-sm font-semibold">{obligation.detail}{completedAnimationId === obligation.id && <span aria-hidden="true" className="obligation-done-strike"/>}</span><span className="mt-1 block text-xs text-muted-foreground no-underline">Owner: {obligation.owner || 'Not assigned'} · Responsible party: {obligation.party}{obligation.frequency !== 'One-time' ? ` · ${obligation.frequency}` : ''}</span></span>
                <span className="flex flex-wrap items-center gap-2"><Pill tone={obligation.status === 'Overdue' ? 'unfavorable' : obligation.completed ? 'favorable' : 'neutral'}>{obligation.completed ? 'Occurrence done' : obligation.status}</Pill><Pill>{obligation.priority} priority</Pill>{obligation.completed && nextOccurrence && <Pill tone="neutral">Next · {dateLabel(nextOccurrence.due)}</Pill>}</span>
              </button>
              {selectedObligationId === obligation.id && <div className="space-y-4 border-t p-4">
                <div className="flex flex-wrap gap-2">
                  {!obligation.completed && !obligation.cancelledAt && <Button type="button" size="sm" onClick={() => { const updated = completeObligation(obligation); const next = nextObligation(updated, context.obligations.filter(item => item.id !== obligation.id)); setCompletedAnimationId(obligation.id); context.saveTrackedObligation(updated); window.setTimeout(() => setCompletedAnimationId(current => current === obligation.id ? null : current), 900); toast.success(next ? `Occurrence marked done · Next due ${next.due}` : 'Occurrence marked done'); }}>Mark as done</Button>}
                  {!obligation.completed && !obligation.cancelledAt && <Button type="button" size="sm" variant="outline" onClick={() => context.saveTrackedObligation(setObligationState(obligation, obligation.pausedAt ? 'resume' : 'pause', obligation.pausedAt ? 'Resumed by contract owner' : 'Paused by contract owner'))}>{obligation.pausedAt ? 'Resume' : 'Pause'}</Button>}
                  {!obligation.completed && !obligation.cancelledAt && <Button type="button" size="sm" variant="outline" onClick={() => context.saveTrackedObligation(setObligationState(obligation, 'cancel', 'Cancelled by contract owner'))}>Cancel series</Button>}
                  {!obligation.completed && !obligation.cancelledAt && <Button type="button" size="sm" variant="outline" onClick={() => { setObligationEditDraft(obligation); setObligationEditReason(''); setObligationEditErrors([]); }}>Edit</Button>}
                  <Button type="button" size="sm" variant="outline" onClick={() => { if (window.confirm('Delete this obligation and its tracking history?')) context.deleteTrackedObligation(obligation.id); }}>Delete</Button>
                </div>
                <dl className="grid gap-3 text-sm sm:grid-cols-2"><div><dt className="text-xs text-muted-foreground">Commitment</dt><dd className="mt-1">{obligation.detail}</dd></div><div><dt className="text-xs text-muted-foreground">Source clause</dt><dd className="mt-1">{obligation.clauseRef || 'Not linked to a clause'}</dd></div><div><dt className="text-xs text-muted-foreground">Accountable owner</dt><dd className="mt-1">{obligation.owner || 'Not assigned'}</dd></div><div><dt className="text-xs text-muted-foreground">Responsible party</dt><dd className="mt-1">{obligation.party}</dd></div></dl>
                <details className="rounded-md border p-3"><summary className="cursor-pointer text-sm font-semibold">Reminders ({obligation.reminders?.length ?? 0} scheduled)</summary><div className="mt-4"><ContractRemindersManager heading="Obligation reminders" allowClauseLink={false} reminders={obligation.reminders ?? []} clauses={sourceClauses} owner={obligation.owner || row.owner} editors={row.draft?.contractEditors ?? []} endDate={obligation.due} onChange={reminders => context.saveTrackedObligation({ ...obligation, reminders })} /></div></details>
              </div>}
            </article>;})}</div> : <section className="rounded-md border border-dashed p-8 text-center"><h3 className="text-sm font-semibold">No obligations recorded</h3><p className="mt-1 text-sm text-muted-foreground">Add a commitment from a contract clause or create one without a clause link.</p><Button type="button" variant="outline" className="mt-4" onClick={() => { const draft = newObligation(`O-${Date.now().toString(36).toUpperCase()}`, row); setObligationDraft(draft); }}>Add first obligation</Button></section>}
            <section className="rounded-md border bg-card p-4 sm:p-5"><p className="mb-4 max-w-2xl text-sm text-muted-foreground">Use obligations above for clause-related commitments. These reminders cover contract dates and other milestones.</p><ContractRemindersManager heading="Contract reminders" allowClauseLink={false} reminders={contractReminders} clauses={sourceClauses} owner={row.owner} editors={row.draft?.contractEditors ?? []} endDate={row.end} onChange={reminders => { setContractReminders(reminders); saveRepositoryRecord({ ...state, reminders }); }} /></section>
          </section>
          <CreateObligationDialog value={obligationDraft} contracts={[row]} clauses={sourceClauses} users={obligationUsers} locked onClose={() => setObligationDraft(null)} onCreated={id => { setSelectedObligationId(id); toast.success('Obligation added to this contract'); }} />
          <Dialog open={!!obligationEditDraft} onOpenChange={open => { if (!open) setObligationEditDraft(null); }}>
            <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-2xl"><DialogTitle>Edit obligation</DialogTitle><DialogDescription>Changes update the tracking record only. Signed contract terms stay unchanged.</DialogDescription>
              {obligationEditDraft && <><ObligationFields value={obligationEditDraft} onChange={setObligationEditDraft} contracts={[obligationEditDraft.contract]} clauses={sourceClauses} users={obligationUsers} locked />
                <label className="mt-3 block text-sm">Reason for change<Textarea value={obligationEditReason} onChange={event => setObligationEditReason(event.target.value)} /></label>
                {obligationEditErrors.length > 0 && <p role="alert" className="mt-2 text-sm text-destructive">{obligationEditErrors.join(' ')}</p>}
                <Button className="mt-4" onClick={() => { const previous = contractObligations.find(item => item.id === obligationEditDraft.id); const saved = saveObligation(obligationEditDraft, previous, obligationEditReason); if (!saved) { setObligationEditErrors(['Check the dates and enter a reason when changing the recurrence schedule.']); return; } context.saveTrackedObligation(saved); setObligationEditDraft(null); void navigate({ to: '/repository/$id', params: { id: row.id }, search: { tab: 'obligations', obligationId: obligationEditDraft.id } }); toast.success('Obligation updated'); }}>Save changes</Button>
              </>}
            </DialogContent>
          </Dialog>
        </TabsContent>}
        <TabsContent value="overview">
          {lifecycleRecord ? <div className="grid gap-4 lg:grid-cols-[minmax(0,1.3fr)_minmax(18rem,0.9fr)]">
            <section className="min-w-0 rounded-md border bg-card p-4 sm:p-5">
              <header className="mb-3 flex flex-wrap items-center justify-between gap-3"><h2 className="font-semibold">Contract terms</h2>
                <Popover><PopoverTrigger asChild><Button type="button" size="sm" variant="outline" className="h-8"><Columns3 className="size-3.5" />Add important terms</Button></PopoverTrigger>
                  <PopoverContent align="end" className="w-[min(23rem,calc(100vw-2rem))] p-3"><p className="mb-2 text-sm font-semibold">Choose terms for this summary</p><div className="max-h-72 space-y-1 overflow-y-auto">{summaryTermOptions.map(option => <div key={option.id} className="flex items-start gap-2 rounded-sm px-2 py-1.5 hover:bg-muted"><Checkbox id={`summary-term-${option.id}`} checked={visibleSummaryTerms.includes(option.id)} onCheckedChange={checked => setVisibleSummaryTerms(current => checked ? [...new Set([...current, option.id])] : current.filter(id => id !== option.id))} /><label htmlFor={`summary-term-${option.id}`} className="min-w-0 cursor-pointer text-sm"><span className="block font-medium">{option.label}</span><span className="block text-xs text-muted-foreground">{option.value}</span></label></div>)}</div></PopoverContent>
                </Popover>
              </header>
              {visibleSummaryTerms.length ? <dl className="divide-y">{summaryTermOptions.filter(option => visibleSummaryTerms.includes(option.id)).map(option => <div key={option.id} className="flex min-w-0 flex-wrap items-baseline justify-between gap-x-5 gap-y-1 py-2.5 text-sm"><dt className="text-muted-foreground">{option.label}</dt><dd className="max-w-[65%] break-words text-right font-medium tabular-nums">{option.value}</dd></div>)}</dl> : <p className="rounded-sm border border-dashed px-3 py-6 text-center text-sm text-muted-foreground">Choose terms to show in this summary.</p>}
            </section>
            <div className="grid min-w-0 gap-4">
              <section className="min-w-0 rounded-md border bg-card p-4 sm:p-5">
                <h2 className="font-semibold">Contract document</h2>
                <div className="mt-3 flex min-w-0 items-center gap-3 rounded-sm bg-muted/40 p-3"><span className="grid size-9 shrink-0 place-items-center rounded-sm border bg-background"><FileText className="size-4 text-muted-foreground" /></span><div className="min-w-0"><p className="truncate text-sm font-medium">{agreementRevision?.name ?? "Contract agreement"}</p><p className="mt-0.5 text-xs text-muted-foreground">{agreementRevision ? `Version ${agreementRevision.version} · ${dateLabel(agreementRevision.at)}` : "No agreement file attached"}</p></div></div>
                <div className="mt-2 flex items-center justify-between gap-3"><Button type="button" variant="link" className="h-8 px-0" onClick={() => setTab("contract")}>View document</Button><Button type="button" variant="ghost" size="sm" disabled={!agreementRevision} onClick={() => agreementRevision && download(agreementRevision.name, agreementRevision.text, agreementRevision.dataUrl)}><Download className="size-4" />Download</Button></div>
              </section>
              <UpcomingMilestonesCard
                className="rounded-md border-border"
                items={milestones.map(milestone => ({ id: `${milestone.label}-${milestone.date}`, date: milestone.date, title: milestone.label, description: dateLabel(milestone.date) })) satisfies UpcomingMilestone[]}
              />
              <section className="rounded-md border bg-card p-4 sm:p-5" aria-labelledby="overview-next-reminders-heading">
                <header className="flex items-center justify-between gap-3"><h2 id="overview-next-reminders-heading" className="text-sm font-semibold">Next reminders</h2>{reminderEligible && <Button type="button" size="sm" variant="link" className="h-auto px-0 text-xs" onClick={() => setTab("obligations")}>See obligations</Button>}</header>
                {upcomingReminders.length ? <ul className="mt-3 divide-y">{upcomingReminders.slice(0, 3).map(item => <li key={item.id} className="flex items-baseline justify-between gap-3 py-2 first:pt-0 last:pb-0"><span className="min-w-0 truncate text-sm font-medium">{item.title}<span className="ml-1.5 text-xs font-normal text-muted-foreground">· {item.detail}</span></span><time dateTime={item.date} className="shrink-0 text-xs tabular-nums text-muted-foreground">{dateLabel(item.date)}</time></li>)}</ul> : <div className="mt-3 rounded-sm border border-dashed px-3 py-4 text-center"><p className="text-sm font-medium">No reminders scheduled</p><p className="mt-1 text-xs text-muted-foreground">Create reminders from the Obligations tab.</p>{reminderEligible && <Button type="button" size="sm" variant="tertiary" className="mt-2" onClick={() => setTab("obligations")}>Open obligations</Button>}</div>}
              </section>
            </div>
          </div> : <dl className="grid gap-x-10 gap-y-4 text-sm md:grid-cols-2 xl:grid-cols-3">{terms.map(([label, value]) => <div key={label} className="min-w-0 border-b pb-3"><dt className="text-xs text-muted-foreground">{label}</dt><dd className="mt-1 break-words font-medium">{value}</dd></div>)}</dl>}
        </TabsContent>
        <TabsContent value="outline"><ContractOutlineAgreements contractId={row.id} value={row.value} /></TabsContent>
        <TabsContent value="documents">
          <section className="max-w-4xl">
            <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
              <div>
                <h2 className="font-semibold">Supporting documents</h2>
                <p className="mt-1 text-sm text-muted-foreground">Documents that provide context for this agreement.</p>
              </div>
              <div className="flex items-center gap-2">
                <label className="sr-only" htmlFor="supporting-document-category">Document category</label>
                <NativeSelect
                  id="supporting-document-category"
                  className="h-9 rounded-md border bg-background px-3 text-sm"
                  value={supportingCategory}
                  onChange={(event) => setSupportingCategory(event.target.value as typeof supportingCategory)}
                >
                  <option>Negotiation deck</option>
                  <option>Supplier emails</option>
                  <option>Legal emails</option>
                  <option>Email approvals</option>
                  <option>Other</option>
                </NativeSelect>
                <input
                  ref={supportingDocumentInput}
                  type="file"
                  multiple
                  className="sr-only"
                  aria-label="Choose supporting documents"
                  onChange={(event) => {
                    addSupportingDocuments(event.currentTarget.files);
                    event.currentTarget.value = "";
                  }}
                />
                <Button type="button" disabled={state.archived} onClick={() => supportingDocumentInput.current?.click()}>
                  <Upload className="size-4" />Add supporting document
                </Button>
              </div>
            </div>
            {supportingDocuments.length ? (
              <ul className="divide-y rounded-sm border">
                {supportingDocuments.map((file) => (
                  <li key={file.id} className="flex min-w-0 items-center gap-3 p-3">
                    <span className="grid size-9 shrink-0 place-items-center rounded-sm bg-primary-soft text-primary"><FileText className="size-4" /></span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-medium">{file.name}</span>
                      <span className="text-xs text-muted-foreground">{file.category} · {(file.size / 1024 / 1024).toFixed(1)} MB</span>
                    </span>
                    {file.file ? (
                      <Button type="button" size="sm" variant="outline" onClick={() => {
                        const url = URL.createObjectURL(file.file!);
                        const anchor = window.document.createElement("a");
                        anchor.href = url;
                        anchor.download = file.name;
                        anchor.click();
                        window.setTimeout(() => URL.revokeObjectURL(url), 1000);
                      }}><Download className="size-4" />Download</Button>
                    ) : <Pill>Attached</Pill>}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="rounded-sm border border-dashed p-6 text-sm text-muted-foreground">No supporting documents have been added to this contract yet.</p>
            )}
          </section>
        </TabsContent>        <TabsContent value="amendments">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <div><h2 className="font-semibold">Linked contracts</h2><p className="mt-1 text-sm text-muted-foreground">SOWs, amendments and other agreements created from this contract.</p></div>
            {canAmend && <DropdownMenu modal={false}><DropdownMenuTrigger asChild><Button variant="outline" disabled={state.archived}><FilePlus2 className="size-4" />Create linked contract</Button></DropdownMenuTrigger><DropdownMenuContent align="end"><DropdownMenuItem onSelect={() => createLinkedContract("SOW")}>Statement of Work (SOW)</DropdownMenuItem><DropdownMenuItem onSelect={() => createLinkedContract("Order Form")}>Order Form</DropdownMenuItem><DropdownMenuItem onSelect={() => createLinkedContract("Amendment")}>Amendment</DropdownMenuItem><DropdownMenuItem onSelect={() => createLinkedContract("MSA")}>Master Services Agreement (MSA)</DropdownMenuItem><DropdownMenuItem onSelect={() => createLinkedContract("DPA")}>Data Processing Agreement (DPA)</DropdownMenuItem><DropdownMenuItem onSelect={() => createLinkedContract("NDA")}>NDA</DropdownMenuItem><DropdownMenuItem onSelect={() => createLinkedContract("POC")}>Proof of Concept (POC)</DropdownMenuItem><DropdownMenuItem onSelect={() => createLinkedContract("Short Form")}>Short Form agreement</DropdownMenuItem></DropdownMenuContent></DropdownMenu>}
          </div>
          {relatedDrafts.map(draft => <article key={draft.id} className="mb-3 flex flex-wrap items-center justify-between gap-3 rounded-sm border p-3"><div className="min-w-0"><p className="truncate text-sm font-medium">{draft.title}</p><p className="mt-1 text-xs text-muted-foreground">{draft.id} · {TEMPLATES.find(template => template.id === draft.templateId)?.type ?? "Linked contract"} · Draft</p></div><Button asChild size="sm" variant="outline"><Link to="/contract-creation" search={{ contractId: draft.id, step: "authoring" }}>Open draft</Link></Button></article>)}
          {amendmentRecordCount === 0 && relatedDrafts.length === 0 && <div className="grid justify-items-center rounded-sm border border-dashed px-6 py-12 text-center"><span className="mb-4 grid size-11 place-items-center rounded-full bg-muted text-muted-foreground"><FilePlus2 className="size-5" /></span><h3 className="font-semibold">No linked contracts yet</h3><p className="mt-1 max-w-sm text-sm text-muted-foreground">New SOWs, amendments and related agreements will be listed here.</p></div>}
          {(state.changes ?? []).map(change => <article key={change.id} className="mb-4 border-b pb-4"><div className="flex flex-wrap items-center justify-between gap-2"><h3 className="font-medium">{change.title}</h3><Pill tone={change.status==='Applied'?'favorable':'primary'}>{change.status}</Pill></div><p className="mt-2 text-sm">{change.reason}</p><p className="mt-1 text-xs text-muted-foreground">{change.id} · {change.kind} · effective {change.effectiveDate} · base v{change.baseVersion}</p></article>)}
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
        {!lifecycleRecord && <TabsContent value="overview">
          <h2 className="mb-3 font-semibold">Agreement hierarchy</h2>
          {!linked.length && !relatedDrafts.length && (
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
          {relatedDrafts.map((draft) => (
            <div key={draft.id} className="flex flex-wrap items-center justify-between gap-2 border-b py-3">
              <Button variant="link" asChild><Link to="/contract-creation" search={{ contractId: draft.id, step: "authoring" }}>{draft.title}</Link></Button>
              <Pill>Child agreement · Draft</Pill>
            </div>
          ))}
        </TabsContent>}
        {!lifecycleRecord && <TabsContent value="overview">
          <h2 className="mb-2 mt-6 font-semibold">Recommended actions</h2>
          <ul className="list-disc space-y-1 pl-5 text-sm">
            {c && ['Active','Renewal'].includes(row.stage) && renewalNotice(c).days <= 90 && renewalNotice(c).days >= 0 && <li>Decide renewal before notice date {renewalNotice(c).date}.</li>}
            {c && c.gdpr && !c.dpa && <li>Attach a data processing agreement.</li>}
            {c && c.invoiced > c.value && c.value > 0 && <li>Invoiced spend exceeds contract value by {fmtMoney(c.invoiced - c.value)} — review leakage.</li>}
            <li>Review contract activity records.</li>
          </ul>
        </TabsContent>}
        <TabsContent value="workflow">
          <div className="grid gap-4 md:grid-cols-2 text-sm">
            <div className="rounded-sm border bg-card p-4"><h3 className="mb-1 font-semibold">Approval</h3><p className="text-muted-foreground">{approval ? `${approval.events.length} decision event(s) recorded` : "No approval round in this session"}</p></div>
            <div className="rounded-sm border bg-card p-4"><h3 className="mb-1 font-semibold">Signature</h3><p className="text-muted-foreground">{packet ? `Executed ${packet.executionDate ?? ""}` : (c?.executionDate ? `Executed ${c.executionDate}` : "Not executed")}</p></div>
            <div className="rounded-sm border bg-card p-4"><h3 className="mb-1 font-semibold">Supplier review</h3><p className="text-muted-foreground">{negotiation?.supplierReview ? "Supplier review is available" : "No supplier review activity yet"}</p></div>
          </div>
        </TabsContent>
        <TabsContent value="activity">
          <ContractAuditWorkspace row={row} state={state} />
        </TabsContent>
      </Tabs>
      <Sheet open={profileOpen} onOpenChange={setProfileOpen}>
        <SheetContent side="right" className="w-full overflow-y-auto sm:max-w-xl">
          <div className="space-y-5 pt-4">
            <SheetTitle className="flex items-center gap-3"><IdentityAvatar name={row.supplier} size="large" showName={false} />{row.supplier}</SheetTitle>
            <SheetDescription>Supplier profile</SheetDescription>
            {supplier && <dl className="grid grid-cols-2 gap-3 text-sm">{[["Category",supplier.category],["Headquarters",supplier.headquarters],["Contact",supplier.contact],["Relationship owner",supplier.owner]].map(([label,value])=><div key={label} className="min-w-0 border-b pb-2"><dt className="text-xs text-muted-foreground">{label}</dt><dd className="mt-1 break-words font-medium">{value}</dd></div>)}</dl>}
            <section><h3 className="mb-2 text-sm font-semibold">Contracts with this supplier</h3><div className="divide-y rounded-sm border"><div className="p-3"><p className="text-sm font-medium">{row.title}</p><p className="mt-1 text-xs text-muted-foreground">{row.id} · {row.stage} · {fmtMoney(row.value)}</p></div></div></section>
          </div>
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
                      <NativeSelect
                        aria-label="Business unit"
                        className="mt-1 w-full rounded-sm border bg-background p-2"
                        value={edit[key]}
                        onChange={(e) => setEdit({ ...edit, [key]: e.target.value })}
                      >
                        {[...new Set([edit.businessUnit, ...BUSINESS_UNITS])].map((v) => (
                          <option key={v}>{v}</option>
                        ))}
                      </NativeSelect>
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
                <NativeSelect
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
                </NativeSelect>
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
      <Dialog open={archive} onOpenChange={setArchive}>
        <DialogContent>
          <DialogTitle>{state.archived ? "Restore record" : "Archive record"}</DialogTitle>
          <DialogDescription>
            {state.archived
              ? "Return this record to the current repository."
              : "Archiving does not terminate the agreement or remove its files."}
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
    </>
  );
}

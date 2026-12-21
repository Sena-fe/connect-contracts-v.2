import { NativeSelect } from "@/components/ui/select";
import { usePersona } from "@/components/connect/PersonaContext";
import { rowsForPersona, supplierSharedContracts, SUPPLIER_ORG } from "@/lib/personas";
import { Link } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { toast } from "sonner";
import { Archive, ArrowUpDown, Building2, Check, CalendarDays, CalendarRange, ChevronDown, ChevronLeft, ChevronRight, Circle, CircleCheck, CircleDashed, Copy, Download, Ellipsis, FilePenLine, FilePlus2, FileText, Filter, Kanban, LayoutGrid, ListFilter, MessageCircle, RotateCcw, Table2, Trash2, Undo2, X } from "lucide-react";
import { PageHeader, Pill } from "@/components/connect/primitives";
import { DataTable, type TableViewMode } from "@/components/connect/DataTable";
import { Button, IconButton } from "@/components/ui/button";
import { PillFilterGroup } from "@/components/ui/pill-filter-group";
import { TertiaryToggleButton } from "@/components/ui/tertiary-toggle-button";
import { Input } from "@/components/ui/input";
import { InputSearch } from "@/components/ui/input-search";
import { Tag, type TagTone } from "@/components/ui/tag";
import { IdentityAvatar } from "@/components/ui/avatar";
import {
  fmtMoney,
  DEMO_AS_OF,
  CONTRACT_TYPES,
  repositoryRows,
  newRepositoryState,
  daysUntil,
  type ApprovalRecord,
  type AuthoringDraft,
  type ObligationRecord,
  type RepositoryRow,
  type SignaturePacket,
  type ContractType,
  SUPPLIER_PROFILES,
  newAuthoringDraft,
  draftTemplateClauses,
  TEMPLATES,
  archiveRepository,
} from "@/data/contracts";
import { canAct } from "@/lib/personas";
import { useRequests } from "@/components/connect/RequestContext";
import { waitingForRow } from "@/components/connect/WaitingOn";
import { RepositoryPreview } from "@/components/connect/workspaces/RepositoryPreview";
import { RepositoryWorkflowPreview } from "@/components/connect/workspaces/RepositoryWorkflowPreview";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { HoverCard, HoverCardContent, HoverCardTrigger } from "@/components/ui/hover-card";
import { TreeMultiSelect } from "@/components/connect/TreeMultiSelect";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { useConfirm } from "@/components/connect/workspaces/ExecutionKit";
import { CreateContractMenu } from "@/components/connect/CreateContractMenu";
import { UpcomingMilestonesCard } from "@/components/connect/UpcomingMilestonesCard";
import { consumedPct, released, oaStatus } from "@/lib/outline-agreements";
import { COMPLIANCE_QUESTIONS, RISK_MANAGEMENT_QUESTIONS } from "@/data/dag-reference-data";
import { DEFAULT_LEGAL_TEMPLATE, readLegalTemplate } from "@/data/legal-templates";
import { newRelatedContractDraft } from "@/lib/contract-creation-start";
import { CreateOaWorkflow } from "@/components/connect/OutlineAgreementAuthoring";
import { LinkOaDialog, OaPaymentTermsMatch } from "@/components/connect/OutlineAgreements";
import { CONTRACT_CATEGORY_GROUPS, CONTRACT_ZONE_GROUPS, matchesContractCategorySelection, matchesContractZoneSelection } from "@/data/contract-setup-options";
const CONTRACT_TYPE_FILTER_GROUPS = [{ id: "contract-types", label: "Contract type", items: CONTRACT_TYPES.map(type => ({ id: type, label: type })) }];
const columns = [
  "type",
  "duration",
  "upcomingEvents",
  "creationDate",
  "start",
  "end",
  "actualPaymentTerm",
  "value",
  "legalEntity",
  "businessUnit",
  "version",
  "tags",
  "auctioned",
  "savings",
  "savingsBU",
  "savingsLBB",
  "inConterms",
  "termType",
  "paymentTermImprovement",
  "paymentRun",
  "volumeCommitment",
  "awardJustification",
  "comments",
  "parentSupplier", "category", "subcategory", "zone", "country", "parentAgreement", "requiredSignatureDate", "sourceEvent", "paper", "businessNeed", "costCenter",
] as const;
type Column = (typeof columns)[number];
const labels: Record<Column, string> = {
  type: "Contract Type",
  duration: "Duration",
  upcomingEvents: "Upcoming contractual events",
  creationDate: "Creation date",
  start: "Start Date",
  end: "End Date",
  actualPaymentTerm: "Actual Payment Term",
  value: "Contract Spend",
  legalEntity: "Contract Entity",
  businessUnit: "Business unit",
  version: "Version",
  tags: "Tags",
  auctioned: "Auctioned",
  savings: "Savings",
  savingsBU: "Savings vs. BU",
  savingsLBB: "Savings vs. LBB",
  inConterms: "In Conterms",
  termType: "Term Type",
  paymentTermImprovement: "Payment Term Improvement",
  paymentRun: "Payment Run",
  volumeCommitment: "Volume Commitment",
  awardJustification: "Award Justification",
  comments: "Comments",
  parentSupplier: "Parent Supplier / Group", category: "Category", subcategory: "Subcategory", zone: "Zone", country: "Country", parentAgreement: "Parent Agreement", requiredSignatureDate: "Required Signature Date", sourceEvent: "Source Event Reference", paper: "Document Source", businessNeed: "Business Need", costCenter: "Cost Center",
};
const defaults: Column[] = ["duration", "upcomingEvents", "actualPaymentTerm", "value"];
const VIEWED_KEY = "connect-contracts:repository:last-viewed:v1";
type Ordering = "viewed" | "changed" | "expiring" | "value" | "supplier";
type RepositoryView = "table" | "board" | "timeline" | "calendar" | "gallery" | "matrix";
type BoardGrouping = "progress" | "owner" | "supplier" | "type";
type DateScale = "months" | "weeks";
type DateProperty = "end" | "start";
type WorkflowStatus = "On Draft" | "Redlining" | "On DAG" | "On Signature" | "Active" | "Expired" | "Archived";
type ContractTimelineFilter = { startFrom: string; startTo: string; endFrom: string; endTo: string; minMonths: string; maxMonths: string; endingWithin: string };
const EMPTY_TIMELINE_FILTER: ContractTimelineFilter = { startFrom: "", startTo: "", endFrom: "", endTo: "", minMonths: "", maxMonths: "", endingWithin: "" };
type ContractualEvent = { id: string; date: string; title: string; description: string; href?: string };
function upcomingContractualEvents(row: Pick<RepositoryRow, "id" | "end" | "contract" | "draft">, obligations: ObligationRecord[] = [], asOf = DEMO_AS_OF): ContractualEvent[] {
  const termType = row.draft?.termType ?? row.contract?.termType;
  const events: ContractualEvent[] = obligations.filter(item => item.contract.id === row.id && !item.completed && !item.pausedAt && !item.cancelledAt && item.due >= asOf).map(item => ({ id: `obligation-${item.id}`, date: item.due, title: item.type, description: item.detail, href: `/repository/${encodeURIComponent(row.id)}?tab=obligations&obligationId=${encodeURIComponent(item.id)}` }));
  if (termType === "Perpetual" || !row.end) return events.sort((a, b) => a.date.localeCompare(b.date));
  const noticeRaw = row.draft?.terminationNoticeDays ?? row.contract?.terminationNoticeDays ?? row.contract?.noticeDays;
  const noticeDays = noticeRaw == null || noticeRaw === "" ? 0 : Number(noticeRaw);
  if (Number.isFinite(noticeDays) && noticeDays > 0) {
    const noticeDate = new Date(`${row.end}T00:00:00Z`);
    noticeDate.setUTCDate(noticeDate.getUTCDate() - noticeDays);
    const date = noticeDate.toISOString().slice(0, 10);
    if (date >= asOf) events.push({ id: `${row.id}-notice`, date, title: "Termination notice deadline", description: `${noticeDays} days before the current term ends.` });
  }
  if (row.end >= asOf) {
    if (termType === "Automatic Renewal" || row.contract?.autoRenew) {
      const renewalMonths = row.draft?.renewalTermMonths ?? row.contract?.renewalTermMonths;
      events.push({ id: `${row.id}-renewal`, date: row.end, title: "Automatic renewal", description: `Current term ends and renews${renewalMonths ? ` for ${renewalMonths} months` : ""}, unless notice is given.` });
    } else {
      events.push({ id: `${row.id}-expiration`, date: row.end, title: "Contract expiration", description: "The current contract term ends." });
    }
  }
  return events.sort((a, b) => a.date.localeCompare(b.date));
}
function eventDateLabel(date: string, year = false) {
  return new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", ...(year ? { year: "numeric" as const } : {}), timeZone: "UTC" }).format(new Date(`${date}T00:00:00Z`));
}
function UpcomingContractEventsCell({ events }: { events: ContractualEvent[] }) {
  if (!events.length) return <span className="text-xs text-muted-foreground">No upcoming events</span>;
  return <div className="min-w-48 max-w-60 space-y-1">
    <ul className="space-y-1">
      {events.slice(0, 3).map(event => <li key={event.id} className="flex min-w-0 items-center gap-1.5 text-[11px] leading-4" title={`${event.title} · ${eventDateLabel(event.date, true)}`}>
        <CalendarDays className="size-3 shrink-0 text-muted-foreground" aria-hidden="true" />
        <time dateTime={event.date} className="shrink-0 font-medium tabular-nums">{eventDateLabel(event.date)}</time>
        <span className="min-w-0 truncate text-muted-foreground">{event.title}</span>
      </li>)}
    </ul>
    <Popover><PopoverTrigger asChild><Button type="button" variant="ghost" size="xSmall" className="h-5 px-0 text-[11px] text-primary hover:bg-transparent" onClick={event => event.stopPropagation()}>See all ({events.length})</Button></PopoverTrigger><PopoverContent align="start" className="w-[min(22rem,calc(100vw-2rem))] p-2"><div className="mb-1 flex items-center gap-2 px-2 pt-1"><CalendarDays className="size-4 text-muted-foreground"/><p className="text-sm font-semibold">Upcoming contractual events</p></div><UpcomingMilestonesCard showTitle={false} compact className="border-0 shadow-none" items={events.map(event => ({ id: event.id, date: event.date, title: event.title, description: event.description, ...(event.href ? { href: event.href } : {}) }))}/></PopoverContent></Popover>
  </div>;
}
const BOARD_STATUSES: WorkflowStatus[] = ["On Draft", "Redlining", "On DAG", "On Signature", "Active", "Expired", "Archived"];
const REPOSITORY_QUICK_FILTERS = [
  { value: "All", label: "All contracts" },
  { value: "Copilot", label: "Created with Copilot" },
  { value: "Owned", label: "Owned by me" },
  { value: "Approval", label: "In DAG" },
  { value: "Signature", label: "In signature" },
  { value: "Expired", label: "Expired" },
  { value: "Archived", label: "Archived" },
] as const;
function workflowStatusFor(row: Pick<RepositoryRow, "stage" | "end"> & { archived?: boolean }): WorkflowStatus {
  if (row.archived) return "Archived";
  const today = new Date(); today.setHours(0, 0, 0, 0);
  const end = row.end ? new Date(`${row.end}T00:00:00`) : null;
  if (row.stage === "Expired" || row.stage === "Terminated" || row.stage === "Closed" || Boolean(end && end < today)) return "Expired";
  if (row.stage === "Negotiation") return "Redlining";
  if (row.stage === "Approval") return "On DAG";
  if (row.stage === "Signature") return "On Signature";
  if (row.stage === "Active" || row.stage === "Renewal") return "Active";
  return "On Draft";
}

function progressTags(status: WorkflowStatus, draft?: AuthoringDraft): string[] {
  if (status === "Redlining") return ["Redlining"];
  if (status === "On Draft") return [draft?.status === "Negotiation" ? "Redlining" : "Drafting"];
  if (status === "On DAG") return ["In DAG"];
  if (status === "On Signature") return ["Redlining", "In Signature"];
  return [status];
}

function RepositoryProgressCell({ row, draft, approval, packet, supplierReviewComplete }: {
  row: RepositoryRow;
  draft: AuthoringDraft | undefined;
  approval: ApprovalRecord | undefined;
  packet: SignaturePacket | undefined;
  supplierReviewComplete: boolean;
}) {
  const actualStatus = workflowStatusFor(row);
  if (row.stage === "Terminated") return <StatusLabel status="Terminated" />;
  if (row.stage === "Closed") return <StatusLabel status="Closed" />;
  let steps: { name: string; detail: string; complete: boolean; returned?: boolean }[] = [];
  if (actualStatus === "On Draft" && draft?.status !== "Negotiation") {
    const terms = draft ?? row.contract;
    const basicsComplete = Boolean((draft?.title ?? row.title).trim() && (draft?.supplier ?? row.supplier).trim() && (draft?.entity ?? row.legalEntity).trim() && (draft?.templateId ?? row.type).trim());
    const commercialComplete = Boolean(terms?.start && terms.end && (draft ? Number(draft.value) >= 0 : row.value >= 0) && (draft ? draft.law.trim() && draft.paymentDays.trim() : row.contract?.law && row.contract.paymentTerms));
    const clausesComplete = draft ? Boolean(draft.scope.trim() && draft.clauses.length && draft.clauses.every((clause) => clause.text.trim())) : Boolean(row.contract);
    const preReviewComplete = Boolean(draft?.legal?.status === "Validated" && draft.legal.version === draft.versions.length || supplierReviewComplete || draft?.legalPreReviewNotRequired || draft?.legalPreReviewSkipped || draft?.supplierReviewSkipped);
    const preReviewDetail = draft?.legalPreReviewNotRequired ? "Legal pre-review not required; approved template and clause wording are unchanged." : draft?.legal?.status === "Changes proposed" ? `Legal requested changes: ${draft.legal.note || "review the comments before DAG."}` : draft?.legal?.status === "In review" ? "Legal is reviewing this draft." : draft?.legalPreReviewSkipped ? "Legal pre-review was skipped; Legal may still assess this contract during DAG." : draft?.supplierReviewSkipped ? "Supplier pre-review was skipped; confirm alignment before proceeding." : preReviewComplete ? "A Legal or supplier pre-review is recorded." : "Request a Legal or supplier pre-review, or confirm alignment before proceeding.";
    const supportingDocs = draft?.supportingDocuments ?? [];
    const requiredDocs = ["Negotiation deck", "Supplier emails"] as const;
    const missingSupportingDocs = requiredDocs.filter(category => !supportingDocs.some(file => file.category === category));
    const supportingComplete = missingSupportingDocs.length === 0;
    steps = [
      { name: "Basic information", detail: basicsComplete ? "Contract, supplier and entity are set." : "Add the contract name, supplier and legal entity.", complete: basicsComplete },
      { name: "Commercial terms", detail: commercialComplete ? "Value, dates and payment terms are set." : "Complete the value, term dates and payment terms.", complete: commercialComplete },
      { name: "Clauses & scope", detail: clausesComplete ? "Scope and contract clauses are ready." : "Add the scope and complete the clauses.", complete: clausesComplete },
      { name: "Pre-review", detail: preReviewDetail, complete: preReviewComplete },
      { name: "Supporting documents", detail: supportingComplete ? `${supportingDocs.length} files added; required deck and supplier emails are attached.` : `Required before DAG: ${missingSupportingDocs.join(" and ")}.`, complete: supportingComplete },
    ];
  } else if (actualStatus === "On DAG") {
    const reviewers = approval?.reviewers ?? [];
    if (reviewers.length) {
      steps = [...reviewers].sort((a,b) => Number(a.role === "Legal") - Number(b.role === "Legal")).map((reviewer) => {
        const returnedEvent = approval?.status === "Changes requested" ? approval.events.find((event) => event.action === "Changes requested" && event.who === reviewer.who) : undefined;
        const state = reviewer.status === "Approved" ? "Approved" : returnedEvent ? "Changes requested" : "Pending";
        return { name: `${reviewer.role} · ${reviewer.who}`, detail: returnedEvent ? `Changes requested · ${returnedEvent.note}` : reviewer.note || state, complete: state === "Approved", returned: state === "Changes requested" };
      });
    }
  } else if (actualStatus === "On Signature") {
    const reviewers = approval?.reviewers ?? [];
    steps = reviewers.map(reviewer => ({ name: `${reviewer.role} · ${reviewer.who}`, detail: reviewer.status === "Approved" ? "Approved" : reviewer.status === "Changes requested" ? `Changes requested${reviewer.note ? ` · ${reviewer.note}` : ""}` : "Awaiting decision", complete: reviewer.status === "Approved", returned: reviewer.status === "Changes requested" }));
    const signers = packet?.signers ?? approval?.signers.map((signer) => ({ ...signer, status: "Pending" as const, signedAt: null })) ?? [];
    steps = [...steps, ...signers.map((signer) => ({ name: `${signer.side} signer · ${signer.name}`, detail: signer.status === "Signed" ? `Signed${signer.signedAt ? ` on ${signer.signedAt}` : ""}` : signer.status === "Declined" ? "Signature declined." : signer.status === "Viewed" ? "Document viewed; signature pending." : "Signature pending.", complete: signer.status === "Signed", returned: signer.status === "Declined" }))];
  }
  const firstIncomplete = steps.findIndex((step) => !step.complete && !step.returned);
  const labels = progressTags(actualStatus, draft);
  return <TooltipProvider delayDuration={180}><div className="flex min-w-28 flex-col items-start gap-1">
    <div className="flex flex-wrap items-center gap-x-2 gap-y-1">{labels.map(label=><StatusLabel key={label} status={label} />)}</div>
    {steps.length > 0 && (actualStatus === "On DAG" || actualStatus === "On Signature") && <div className="flex -ml-1 items-center" aria-label={`${steps.filter((step) => step.complete).length} of ${steps.length} steps complete`}>
      {steps.map((step, index) => {
        const state = step.complete ? "done" : step.returned ? "returned" : firstIncomplete === index ? "current" : "future";
        return <Tooltip key={`${step.name}-${index}`}>
          <TooltipTrigger asChild><button type="button" aria-label={`${step.name}: ${step.detail}`} className="grid size-5 shrink-0 place-items-center rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"><span aria-hidden className={`size-2.5 rounded-full ${state === "done" ? "bg-favorable" : state === "current" ? "bg-primary" : state === "returned" ? "bg-destructive" : "bg-muted-foreground/35"}`} /></button></TooltipTrigger>
          <TooltipContent side="bottom" align="start" className="w-72 border bg-popover p-3 text-popover-foreground shadow-md">
            <p className="mb-2 text-xs font-semibold">{actualStatus === "On Signature" ? "Approval & signature sequence" : "Approval sequence"}</p>
            <ol className="space-y-2">{steps.map((item, stepIndex) => <li key={`${item.name}-${stepIndex}`} className="flex items-start gap-2 text-xs">
              <span className={`mt-0.5 grid size-4 shrink-0 place-items-center rounded-full ${item.complete ? "text-emerald-700" : item.returned ? "text-destructive" : stepIndex === firstIncomplete ? "text-amber-700" : "text-muted-foreground"}`}>{item.complete ? <Check className="size-3.5" /> : item.returned ? <X className="size-3.5" /> : <span className="size-1.5 rounded-full bg-current" />}</span>
              <span className="min-w-0"><span className="block font-medium">{item.name}</span><span className="block text-muted-foreground">{item.detail}</span></span>
            </li>)}</ol>
          </TooltipContent>
        </Tooltip>;
      })}
    </div>}
  </div></TooltipProvider>;
}

function StatusLabel({ status }: { status: string }) {
  const styles: Record<string, { icon: typeof Circle; tone: TagTone }> = {
    Drafting: { icon: CircleDashed, tone: "neutral" },
    Redlining: { icon: MessageCircle, tone: "info" },
    "In DAG": { icon: CircleDashed, tone: "neutral" },
    "In Signature": { icon: FilePenLine, tone: "neutral" },
    Active: { icon: CircleCheck, tone: "positive" },
    Expired: { icon: CalendarDays, tone: "danger" },
    Archived: { icon: Archive, tone: "neutral" },
    Terminated: { icon: Circle, tone: "neutral" },
    Closed: { icon: CircleCheck, tone: "neutral" },
  };
  const item = styles[status] ?? styles["Drafting"]!;
  const Icon = item.icon;
  return <Tag appearance="outline" tone={item.tone} icon={<Icon aria-hidden="true" />} size="small">{status}</Tag>;
}

function outlineStatusTone(status: string): TagTone {
  if (status === "Active") return "positive";
  if (["Expired", "Amendment needed", "Amendment update needed", "Consumed"].includes(status)) return "danger";
  if (status === "High consumption") return "warning";
  if (status === "Redlining") return "info";
  return "neutral";
}

function DurationCell({ start, end, noticeDays }: { start: string; end: string; noticeDays: number | null }) {
  if (!start || !end) return <span className="text-xs text-muted-foreground">Term not set</span>;
  const startTime = new Date(`${start}T00:00:00`).getTime();
  const endTime = new Date(`${end}T00:00:00`).getTime();
  const totalDays = Math.max(0, Math.round((endTime - startTime) / 86400000));
  if (!Number.isFinite(startTime) || !Number.isFinite(endTime) || totalDays <= 0) return <span className="text-xs text-muted-foreground">Term not set</span>;
  const today = new Date(); today.setHours(0, 0, 0, 0);
  const elapsed = Math.max(0, Math.min(100, ((today.getTime() - startTime) / (endTime - startTime)) * 100));
  const noticePosition = noticeDays == null ? null : Math.max(0, Math.min(100, ((endTime - noticeDays * 86400000 - startTime) / (endTime - startTime)) * 100));
  const years = Math.floor(totalDays / 365);
  const months = Math.floor((totalDays % 365) / 30);
  const termLabel = years ? `${years}y ${months}m` : `${Math.max(1, Math.round(totalDays / 30))} mo`;
  const dateLabel = (value: string) => new Date(`${value}T00:00:00`).toLocaleDateString("en-US", { month: "short", year: "numeric" });
  const noticeDate = noticeDays == null ? null : new Date(endTime - noticeDays * 86400000).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
  return <TooltipProvider delayDuration={180}><Tooltip>
    <TooltipTrigger asChild><div className="w-40 min-w-36 cursor-help" aria-label={`${termLabel} contract duration; ${Math.round(elapsed)} percent elapsed${noticeDate ? `; notice period starts ${noticeDate}` : ""}`}>
      <div className="mb-1 flex items-baseline justify-between gap-2 text-[11px]"><span className="font-medium tabular-nums">{termLabel}</span><span className="text-muted-foreground tabular-nums">{Math.round(elapsed)}%</span></div>
      <div className="relative h-1.5 rounded-full bg-muted" role="progressbar" aria-label="Contract term elapsed" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(elapsed)}>
        <div className="h-full rounded-full bg-emerald-700/75 dark:bg-emerald-300/75" style={{ width: `${elapsed}%` }} />
        {noticePosition !== null && <span aria-hidden className="absolute -top-1 -bottom-1 border-l-2 border-dashed border-amber-700 dark:border-amber-300" style={{ left: `${noticePosition}%` }} />}
      </div>
      <div className="mt-1 flex justify-between gap-2 text-[10px] text-muted-foreground tabular-nums"><span>{dateLabel(start)}</span><span>{dateLabel(end)}</span></div>
    </div></TooltipTrigger>
      <TooltipContent side="top" className="border bg-popover text-popover-foreground shadow-md"><p>{dateLabel(start)} – {dateLabel(end)} · {totalDays.toLocaleString()} days</p>{noticeDate && <p className="mt-1 flex items-center gap-2 text-muted-foreground"><span aria-hidden className="relative inline-block h-3 w-3 shrink-0"><span className="absolute inset-y-0 left-1.5 border-l-2 border-dashed border-amber-700 dark:border-amber-300"/></span><span>Notice period: {noticeDate} ({noticeDays} days before)</span></p>}</TooltipContent>
  </Tooltip></TooltipProvider>;
}

function ContractTimelineFilterFields({ value, onChange }: { value: ContractTimelineFilter; onChange: (value: ContractTimelineFilter) => void }) {
  return <div className="space-y-3">
    <div><p className="mb-1.5 text-xs font-medium">Start date</p><div className="grid grid-cols-2 gap-2"><label className="space-y-1 text-[11px]"><span>From</span><Input aria-label="Start date from" type="date" value={value.startFrom} onChange={event => onChange({ ...value, startFrom: event.target.value })}/></label><label className="space-y-1 text-[11px]"><span>To</span><Input aria-label="Start date to" type="date" value={value.startTo} onChange={event => onChange({ ...value, startTo: event.target.value })}/></label></div></div>
    <div><p className="mb-1.5 text-xs font-medium">End date</p><div className="grid grid-cols-2 gap-2"><label className="space-y-1 text-[11px]"><span>From</span><Input aria-label="End date from" type="date" value={value.endFrom} onChange={event => onChange({ ...value, endFrom: event.target.value })}/></label><label className="space-y-1 text-[11px]"><span>To</span><Input aria-label="End date to" type="date" value={value.endTo} onChange={event => onChange({ ...value, endTo: event.target.value })}/></label></div></div>
    <div><p className="mb-1.5 text-xs font-medium">Duration</p><div className="grid grid-cols-2 gap-2"><label className="space-y-1 text-[11px]"><span>Minimum · months</span><Input aria-label="Minimum duration in months" type="number" min="0" step="1" placeholder="Any" value={value.minMonths} onChange={event => onChange({ ...value, minMonths: event.target.value })}/></label><label className="space-y-1 text-[11px]"><span>Maximum · months</span><Input aria-label="Maximum duration in months" type="number" min="0" step="1" placeholder="Any" value={value.maxMonths} onChange={event => onChange({ ...value, maxMonths: event.target.value })}/></label></div></div>
    <label className="block space-y-1 text-[11px]"><span>Ending within</span><NativeSelect aria-label="Ending within" className="h-9 w-full rounded-sm border bg-background px-2 text-sm" value={value.endingWithin} onChange={event => onChange({ ...value, endingWithin: event.target.value })}><option value="">Any time</option><option value="30">Next 30 days</option><option value="90">Next 90 days</option><option value="180">Next 6 months</option><option value="365">Next 12 months</option></NativeSelect></label>
  </div>;
}
const ZONES = ["SAZ", "NAZ", "MAZ", "APAC", "AFR", "EUR"] as const;
const ZONE_BY_COUNTRY: Record<string, (typeof ZONES)[number]> = {
  Brazil: "SAZ",
  "United States": "NAZ",
  Germany: "EUR",
  Belgium: "EUR",
  Switzerland: "EUR",
};
const CLAUSE_COLUMNS=["Rebate","Payment Terms","Limitation of Liability","Data Protection","Termination","Confidentiality"] as const;
const xml = (value: unknown) => String(value ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&apos;");
function excelFile(files: { name: string; content: string }[]) {
  const encoder = new TextEncoder();
  const crc32 = (bytes: Uint8Array) => { let crc = -1; for (const byte of bytes) { crc ^= byte; for (let i = 0; i < 8; i++) crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0); } return (crc ^ -1) >>> 0; };
  const chunks: Uint8Array[] = []; const central: Uint8Array[] = []; let offset = 0;
  const u16 = (n: number) => [n & 255, (n >>> 8) & 255]; const u32 = (n: number) => [...u16(n), ...u16(n >>> 16)];
  for (const file of files) {
    const name = encoder.encode(file.name), data = encoder.encode(file.content), crc = crc32(data);
    const local = new Uint8Array([...u32(0x04034b50), ...u16(20), ...u16(0), ...u16(0), ...u16(0), ...u16(0), ...u32(crc), ...u32(data.length), ...u32(data.length), ...u16(name.length), ...u16(0), ...name, ...data]);
    const directory = new Uint8Array([...u32(0x02014b50), ...u16(20), ...u16(20), ...u16(0), ...u16(0), ...u16(0), ...u16(0), ...u32(crc), ...u32(data.length), ...u32(data.length), ...u16(name.length), ...u16(0), ...u16(0), ...u16(0), ...u16(0), ...u32(0), ...u32(offset), ...name]);
    chunks.push(local); central.push(directory); offset += local.length;
  }
  const directorySize = central.reduce((sum, item) => sum + item.length, 0);
  const end = new Uint8Array([...u32(0x06054b50), ...u16(0), ...u16(0), ...u16(files.length), ...u16(files.length), ...u32(directorySize), ...u32(offset), ...u16(0)]);
  return new Blob([...chunks, ...central, end].map(chunk => chunk.slice().buffer as ArrayBuffer), { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
}
export function RepositoryWorkspace() {
  const ctx = useRequests(); const { drafts, approvals, signaturePackets, negotiations, repositoryRecords, outlineAgreements } = ctx;
  const navigate = useNavigate();
  const [confirm, ask] = useConfirm();
  const [actionMenuId, setActionMenuId] = useState<string | null>(null);
  const [relatedMenuId, setRelatedMenuId] = useState<string | null>(null);
  const [quick, setQuick] = useState<"All" | "Copilot" | "Owned" | "Expired" | "Approval" | "Signature" | "Archived">("All"); const { persona } = usePersona();
  const [previewId, setPreviewId] = useState<string | null>(null);
  const [profileTarget, setProfileTarget] = useState<{ type: "supplier" | "owner"; name: string } | null>(null);
  const [repositoryView, setRepositoryView] = useState<RepositoryView>("table");
  const [clauseMatrixGroup, setClauseMatrixGroup] = useState<"zone" | "supplier">("zone");
  const [visibleColumnIds,setVisibleColumnIds]=useState<string[]>(defaults);
  const [filtersOpen,setFiltersOpen]=useState(false);
  const [timelineFilter, setTimelineFilter] = useState<ContractTimelineFilter>(EMPTY_TIMELINE_FILTER);
  const [timelineFilterDraft, setTimelineFilterDraft] = useState<ContractTimelineFilter>(EMPTY_TIMELINE_FILTER);
  const [showOutlineAgreements, setShowOutlineAgreements] = useState(true);
  const [showSubAgreements, setShowSubAgreements] = useState(true);
  const [boardGrouping, setBoardGrouping] = useState<BoardGrouping>("progress");
  const [dateScale, setDateScale] = useState<DateScale>("months");
  const [dateProperty, setDateProperty] = useState<DateProperty>("end");
  const [calendarCursor, setCalendarCursor] = useState(() => new Date());
  const timelineViewportRef = useRef<HTMLDivElement>(null);
  const timelineCurrentMonthRef = useRef<HTMLElement>(null);
  const timelineFirstMonthRef = useRef<HTMLElement>(null);
  const [ordering, setOrdering] = useState<Ordering>("viewed");
  const [viewedIds, setViewedIds] = useState<string[]>(() => {
    try { const saved = localStorage.getItem(VIEWED_KEY); return saved ? JSON.parse(saved) as string[] : []; } catch { return []; }
  });
  const [query, setQuery] = useState("");
  const [categorySelection, setCategorySelection] = useState<string[]>([]);
  const [zoneSelection, setZoneSelection] = useState<string[]>([]);
  const [contractTypeFilter, setContractTypeFilter] = useState<ContractType | "All">("All");
  const [filterResetKey, setFilterResetKey] = useState(0);
  const allRows = repositoryRows(drafts, approvals, signaturePackets, negotiations, repositoryRecords);
  const rows = (persona === "Supplier" ? supplierSharedContracts(allRows) : rowsForPersona(persona, allRows)).map((row) => {
    const record = repositoryRecords.find((r) => r.id === row.id) ?? newRepositoryState(row);
    const upcomingEvents = upcomingContractualEvents(row, ctx.obligations);
    const entityCountry = row.legalEntity.split(" · ")[0]?.trim() ?? "";
    const country = row.draft?.country || (entityCountry === "USA" ? "United States" : entityCountry);
    return {
      ...row,
      actualPaymentTerm: row.draft ? Number(row.draft.paymentDays) || null : row.contract?.paymentTerms ?? null,
      upcomingEvents: upcomingEvents.map(event => `${eventDateLabel(event.date, true)} ${event.title}`).join(" · ") || "No upcoming events",
      creationDate: row.draft?.createdAt ?? row.contract?.createdAt ?? "",
      category: row.draft?.category ?? row.contract?.category ?? "",
      subcategory: row.draft?.subcategory ?? row.contract?.subcategory ?? "",
      parentSupplier: row.draft?.parentSupplier ?? "",
      parentAgreement: row.draft?.parentId ?? row.contract?.parentId ?? "",
      requiredSignatureDate: row.draft?.requiredSignatureDate ?? "",
      sourceEvent: row.draft?.sourcingEvent ?? row.contract?.sourcingEvent ?? "",
      paper: row.draft?.origin ?? row.contract?.documentOrigin ?? "Not set",
      businessNeed: row.draft?.businessNeed ?? row.contract?.businessNeed ?? "",
      costCenter: row.draft?.costCenter ?? row.contract?.costCenter ?? "",
      auctioned: "Not set",
      savings: null as number | null,
      savingsBU: null as number | null,
      savingsLBB: null as number | null,
      inConterms: "Not set",
      termType: row.draft?.termType ?? row.contract?.termType ?? "Not set",
      paymentTermImprovement: null as number | null,
      paymentRun: "Not set",
      volumeCommitment: "Not set",
      awardJustification: "Not set",
      comments: record.notes || "Not set",
      workflowStatus: workflowStatusFor({ ...row, archived: record.archived }),
      duration: row.start && row.end ? Math.max(0, Math.round((new Date(`${row.end}T00:00:00`).getTime() - new Date(`${row.start}T00:00:00`).getTime()) / 86400000)) : null,
      country,
      zone: row.draft?.zone || ZONE_BY_COUNTRY[country] || "",
      owner: record.owner,
      businessUnit: row.draft?.businessUnit || record.businessUnit,
      tags: record.tags,
      archived: record.archived,
      workflowWithdrawal: record.workflowWithdrawal,
      withdrawalReview: record.withdrawalReview,
      notes: record.notes,
      waiting: waitingForRow(row, ctx),
      fileNames: record.files.flatMap((f) => f.revisions.map((v) => v.name)).join(" "),
    };
  });
  const linkedOutlineAgreementCount = outlineAgreements.filter((agreement) => rows.some((row) => row.id === agreement.contractId)).length;
  const linkedSubAgreementCount = rows.filter((row) => row.parentAgreement && rows.some((parent) => parent.id === row.parentAgreement)).length;
  const filtered = rows
    .filter(
      (c) =>
        (quick === "Archived" ? c.archived : !c.archived && (quick === "All" || (quick === "Copilot" ? Boolean(c.draft?.createdWithCopilot) : quick === "Approval" ? c.workflowStatus === "On DAG" : quick === "Signature" ? c.workflowStatus === "On Signature" : quick === "Owned" ? c.owner === "L. Coelho" : quick === "Expired" ? c.workflowStatus === "Expired" : true))) &&
        matchesContractCategorySelection(categorySelection, c.category, c.subcategory) &&
        matchesContractZoneSelection(zoneSelection, c.zone, c.country) &&
        (contractTypeFilter === "All" || c.type === contractTypeFilter) &&
        `${c.id} ${c.title} ${c.supplier} ${c.legalEntity} ${c.contract?.purchaseOrder ?? ""} ${c.contract?.sourcingEvent ?? ""} ${c.tags} ${c.notes} ${c.fileNames} ${c.draft?.clauses.map((v) => v.text).join(" ") ?? ""} ${c.contract?.law ?? ""} ${c.contract?.liabilityCap ?? ""}`
          .toLowerCase()
          .includes(query.toLowerCase()),
    )
    .filter((c) => {
      const start = c.start || ""; const end = c.end || "";
      if (timelineFilter.startFrom && (!start || start < timelineFilter.startFrom)) return false;
      if (timelineFilter.startTo && (!start || start > timelineFilter.startTo)) return false;
      if (timelineFilter.endFrom && (!end || end < timelineFilter.endFrom)) return false;
      if (timelineFilter.endTo && (!end || end > timelineFilter.endTo)) return false;
      const months = start && end ? Math.max(0, (new Date(`${end}T00:00:00`).getTime() - new Date(`${start}T00:00:00`).getTime()) / 86400000 / 30.4375) : null;
      if (timelineFilter.minMonths && (months == null || months < Number(timelineFilter.minMonths))) return false;
      if (timelineFilter.maxMonths && (months == null || months > Number(timelineFilter.maxMonths))) return false;
      if (timelineFilter.endingWithin) {
        if (!end) return false;
        const today = new Date(); today.setHours(0, 0, 0, 0);
        const endDate = new Date(`${end}T00:00:00`);
        const days = Math.ceil((endDate.getTime() - today.getTime()) / 86400000);
        if (days < 0 || days > Number(timelineFilter.endingWithin)) return false;
      }
      return true;
    });
  const orderedFiltered = [...filtered].sort((a, b) => {
    if (ordering === "viewed") {
      const aIndex = viewedIds.indexOf(a.id); const bIndex = viewedIds.indexOf(b.id);
      return aIndex >= 0 && bIndex >= 0 ? aIndex - bIndex : aIndex >= 0 ? -1 : bIndex >= 0 ? 1 : 0;
    }
    if (ordering === "changed") return b.version - a.version;
    if (ordering === "expiring") return (a.end || "9999").localeCompare(b.end || "9999");
    if (ordering === "value") return b.value - a.value;
    return a.supplier.localeCompare(b.supplier, undefined, { numeric: true });
  });
  const timelineFilterCount = Object.values(timelineFilter).filter(Boolean).length;
  const hasRepositoryFilters = Boolean(query.trim() || categorySelection.length || zoneSelection.length || contractTypeFilter !== "All" || quick !== "All" || timelineFilterCount);
  const filterCount = categorySelection.length + zoneSelection.length + Number(contractTypeFilter !== "All") + Number(timelineFilterCount > 0);
  const resetRepositoryFilters = () => { setQuery(""); setCategorySelection([]); setZoneSelection([]); setContractTypeFilter("All"); setQuick("All"); setTimelineFilter(EMPTY_TIMELINE_FILTER); setTimelineFilterDraft(EMPTY_TIMELINE_FILTER); setFilterResetKey((key) => key + 1); };
  const applyTimelineFilters = (closeDrawer = true) => {
    if (timelineFilterDraft.startFrom && timelineFilterDraft.startTo && timelineFilterDraft.startFrom > timelineFilterDraft.startTo) { toast.error("Start date range is invalid", { description: "Choose an end date on or after the start date." }); return; }
    if (timelineFilterDraft.endFrom && timelineFilterDraft.endTo && timelineFilterDraft.endFrom > timelineFilterDraft.endTo) { toast.error("End date range is invalid", { description: "Choose an end date on or after the start date." }); return; }
    if (timelineFilterDraft.minMonths && timelineFilterDraft.maxMonths && Number(timelineFilterDraft.minMonths) > Number(timelineFilterDraft.maxMonths)) { toast.error("Duration range is invalid", { description: "Maximum duration must be greater than or equal to minimum duration." }); return; }
    setTimelineFilter(timelineFilterDraft); if (closeDrawer) setFiltersOpen(false);
  };
  const repositoryEmpty = rows.length === 0
    ? <div className="mx-auto max-w-md py-12 text-center"><h3 className="font-semibold">Your contract workspace starts here</h3><p className="mt-2 text-sm text-muted-foreground">Create your first contract to track drafts, approvals, signatures and renewals in one place.</p><div className="mt-4 flex justify-center"><CreateContractMenu /></div></div>
    : query.trim()
      ? <div className="mx-auto max-w-md py-10 text-center"><h3 className="font-semibold">No contracts found for “{query.trim()}”</h3><p className="mt-2 text-sm text-muted-foreground">Check the spelling or try a broader search.</p></div>
      : hasRepositoryFilters
        ? <div className="mx-auto max-w-md py-10 text-center"><h3 className="font-semibold">No contracts match these filters</h3><p className="mt-2 text-sm text-muted-foreground">Clear a filter or choose a wider category or zone to see more contracts.</p><Button type="button" variant="secondary" size="small" className="mt-4" onClick={resetRepositoryFilters}><RotateCcw />Clear filters</Button></div>
        : <div className="mx-auto max-w-md py-10 text-center"><h3 className="font-semibold">Nothing in this view yet</h3><p className="mt-2 text-sm text-muted-foreground">Try another status or date range to see contracts here.</p></div>;
  const openPreview = (id: string) => {
    setPreviewId(id);
    setViewedIds(previous => {
      const next = [id, ...previous.filter(value => value !== id)].slice(0, 100);
      try { localStorage.setItem(VIEWED_KEY, JSON.stringify(next)); } catch { /* Keep this visit in memory if browser storage is unavailable. */ }
      return next;
    });
  };
  type Row = (typeof rows)[number];
  const legalQuestionColumns = Array.from(new Map<string, { id: string; label: string }>([
    ...DEFAULT_LEGAL_TEMPLATE.questions.filter((question) => question.type === "Yes / no").map((question) => [question.id, { id: question.id, label: question.label }] as const),
    ...rows.flatMap((row) => readLegalTemplate(row.type, row.draft?.category ?? row.category, row.draft?.subcategory ?? row.subcategory, row.draft?.zone ?? row.zone, row.draft?.country ?? row.country, row.draft?.collaborationModel ?? "", row.draft?.legalEntities ?? [row.draft?.entity ?? row.legalEntity ?? ""].filter(Boolean)).questions.filter((question) => question.type === "Yes / no").map((question) => [question.id, { id: question.id, label: question.label }] as const)),
  ]).values());
  const complianceValue = (row: Row, id: string) => {
    const draft = row.draft;
    const saved = draft?.complianceAnswers?.[id];
    if (saved) return saved;
    const question = COMPLIANCE_QUESTIONS.find((item) => item.id === id);
    if (question?.auto === "rebate" && (draft?.rebateTerms || draft?.clauses.some((clause) => /rebate/i.test(`${clause.name} ${clause.text}`)))) return "Yes";
    const clauseText = draft?.clauses.map((clause) => `${clause.name} ${clause.text}`).join("\n") ?? "";
    const complianceRules: Record<string, RegExp> = {
      "volume-commitment": /volume commitment|minimum volume/i,
      "sign-on-bonus": /sign[ -]on bonus/i,
      "asset-disposal": /asset transfer or disposal|asset disposal|sale, transfer, or disposal/i,
      "government-interaction": /government interaction|government entities or officials/i,
      "tariffs-customs": /tariffs and customs|tariffs, customs duties|customs duties/i,
    };
    if (complianceRules[id]?.test(clauseText)) return "Yes";
    if (id === "generative-ai") {
      const answer = draft?.templateQuestionAnswers?.["ai-use"];
      if (answer) return answer;
    }
    return "Not answered";
  };
  const riskValue = (row: Row, index: number) => {
    const key = `risk-${index + 1}`;
    const saved = row.draft?.riskAnswers?.[key];
    if (saved === "1") return "Yes";
    if (saved === "0.5") return "Partly";
    if (saved === "0") return "No";
    const clauseText = row.draft?.clauses.map((clause) => `${clause.name} ${clause.text}`).join("\n").toLowerCase() ?? "";
    if (index === 8 && /no supplier volume tolerance/.test(clauseText) && /abi volume tolerance.{0,40}maximi[sz]ed/.test(clauseText)) return "Yes";
    if (index === 9 && /no\s+ppi|excludes?\s+ppi|cpi\s+(?:is\s+)?favou?red\s+(?:over|above)\s+ppi/.test(clauseText)) return "Yes";
    if (index === 9 && /ppi\s+(?:is\s+)?included|prices?\s+(?:are\s+)?linked\s+to\s+ppi/.test(clauseText)) return "No";
    return "Not answered";
  };
  const legalValue = (row: Row, id: string) => {
    if (id === "personal-data") return (row.draft?.personalData ?? row.contract?.gdpr) ? "Yes" : "No";
    return row.draft?.templateQuestionAnswers?.[id] || "Not answered";
  };
  const viewModes: TableViewMode[] = [
    { id: "table", label: "Table", icon: <Table2 /> },
    { id: "board", label: "Board", icon: <Kanban /> },
    { id: "timeline", label: "Timeline", icon: <CalendarRange /> },
    { id: "calendar", label: "Calendar", icon: <CalendarDays /> },
    { id: "gallery", label: "Gallery", icon: <LayoutGrid /> },
    { id: "matrix", label: "Clause matrix", icon: <Table2 /> },
  ];
  const viewSettings = repositoryView === "board" ? <div>
    <p className="mb-2 text-sm font-semibold">Board settings</p>
    <label className="mb-1 block text-xs text-muted-foreground" htmlFor="board-grouping">Group cards by</label>
    <NativeSelect id="board-grouping" className="h-9 w-full rounded-sm border bg-background px-2 text-sm" value={boardGrouping} onChange={(event) => setBoardGrouping(event.target.value as BoardGrouping)}>
      <option value="progress">Progress</option><option value="owner">Owner</option><option value="supplier">Supplier</option><option value="type">Contract type</option>
    </NativeSelect>
  </div> : repositoryView === "matrix" ? <div className="space-y-3"><p className="text-sm font-semibold">Clause matrix</p><label className="block text-xs text-muted-foreground" htmlFor="matrix-grouping">Rows</label><NativeSelect id="matrix-grouping" className="h-9 w-full rounded-sm border bg-background px-2 text-sm" value={clauseMatrixGroup} onChange={event=>setClauseMatrixGroup(event.target.value as "zone"|"supplier")}><option value="zone">Zone</option><option value="supplier">Supplier</option></NativeSelect><p className="text-xs text-muted-foreground">Compare which agreements contain each selected clause.</p></div> : repositoryView === "timeline" || repositoryView === "calendar" ? <div className="space-y-3">
    <p className="text-sm font-semibold">{repositoryView === "calendar" ? "Calendar settings" : "Timeline settings"}</p>
    <label className="block text-xs text-muted-foreground" htmlFor="view-date-property">Date property</label>
    <NativeSelect id="view-date-property" className="-mt-2 h-9 w-full rounded-sm border bg-background px-2 text-sm" value={dateProperty} onChange={(event) => setDateProperty(event.target.value as DateProperty)}>
      <option value="end">Expiring date</option><option value="start">Start date</option>
    </NativeSelect>
    {repositoryView === "calendar" && <><label className="block text-xs text-muted-foreground" htmlFor="view-date-scale">Time scale</label>
    <NativeSelect id="view-date-scale" className="-mt-2 h-9 w-full rounded-sm border bg-background px-2 text-sm" value={dateScale} onChange={(event) => setDateScale(event.target.value as DateScale)}>
      <option value="months">Months</option><option value="weeks">Weeks</option>
    </NativeSelect></>}
  </div> : undefined;
  const getDate = (row: Row) => {
    const value = row[dateProperty];
    return value ? new Date(`${value}T00:00:00`) : null;
  };
  useEffect(() => {
    if (repositoryView === "timeline") timelineCurrentMonthRef.current?.scrollIntoView({ block: "nearest", inline: "start" });
  }, [repositoryView]);
  const moveTimeline = (direction: -1 | 1) => {
    const monthWidth = timelineFirstMonthRef.current?.getBoundingClientRect().width ?? 928;
    timelineViewportRef.current?.scrollBy({ left: direction * (monthWidth + 12), behavior: "smooth" });
  };
  const formatShortDate = (value: string) => value ? new Date(`${value}T00:00:00`).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }) : "No date set";
  const openRecord = (row: Row) => openPreview(row.id);
  const editDraft = (id: string, requestedStep?: "authoring" | "supplier-review") => {
    const draft=drafts.find(item=>item.id===id);
    const step=requestedStep??(draft?.demoTask==='supporting'?'supporting':draft?.demoTask==='clauses'?'clauses':draft?.demoTask==='review'?'review':draft?.demoTask==='approvals'?'approvals':draft?.status==='Negotiation'?'supplier-review':'authoring');
    navigate({ to: "/contract-creation", search: { contractId: id, step } });
  };
  const startRelatedContract = (row: Row, contractType: ContractType, renewal = false) => {
    const draft = newRelatedContractDraft(row.id, contractType, ctx.library, renewal);
    if (!draft) { toast.error("This contract can’t be used as the source for a linked draft."); return; }
    ctx.saveDraft(draft);
    navigate({ to: "/contract-creation", search: { contractId: draft.id, step: "authoring" } });
  };
  const duplicateContract = (row: Row) => {
    const id = `D-${Date.now().toString(36).toUpperCase()}`;
    const base = newAuthoringDraft(id);
    const templateId = TEMPLATES.find((template) => template.type === row.type)?.id ?? base.templateId;
    const sourcePacket = signaturePackets.filter((packet) => packet.contractId === row.id && packet.status !== "Voided").at(-1);
    const clauses = row.draft?.clauses ?? (sourcePacket?.document.length ? sourcePacket.document.map((clause) => ({ id: clause.id, name: clause.name, text: clause.text, position: "Custom" as const, comments: [] })) : draftTemplateClauses(row.type, ctx.library));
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
    ctx.saveDraft(copied);
    toast.success("New draft created with commercial terms and clauses copied");
    editDraft(id);
  };
  const archiveDraft = (row: Row) => {
    const state = repositoryRecords.find((record) => record.id === row.id) ?? newRepositoryState(row);
    ctx.saveRepositoryRecord(archiveRepository(state, "Archived from Contracts by Buyer"));
    toast.success("Record archived · restore it from the Archived filter");
  };
  const permanentlyDeleteDraft = (row: Row) => {
    if (!ctx.permanentlyDeleteArchivedDraft(row.id)) toast.error("Only an archived draft can be permanently deleted.");
    else toast.success("Archived draft permanently deleted from this demo session");
  };
  const withdrawWorkflow = (row: Row) => {
    const result = ctx.withdrawContractWorkflow(row.id, "Withdrawn by Buyer from Contracts");
    if (result === "signed") toast.error("A signer has already signed. Direct withdrawal is blocked; route this to Legal and Procurement.");
    else if (result === "withdrawn") toast.success("Workflow withdrawn · approval and signature history retained");
    else toast.error("This contract can no longer be withdrawn from its current stage.");
  };
  const requestSignedWithdrawalReview = (row: Row) => {
    if (ctx.requestSignedWithdrawalReview(row.id, "Direct withdrawal blocked after a signer signed; Legal and Procurement review requested")) toast.success("Legal and Procurement review flagged · signatures remain unchanged");
    else toast.error("Could not request review for this signature packet.");
  };
  const repositoryActions = (row: Row) => {
    const isDraft = ["On Draft"].includes(row.workflowStatus);
    const inReview = ["On DAG", "On Signature"].includes(row.workflowStatus);
    const hasSigned = signaturePackets.some((packet) => packet.contractId === row.id && packet.signers.some((signer) => signer.status === "Signed"));
    const action = (label: string, icon: React.ReactNode, run: () => void, disabled = false) => <Tooltip key={label}><TooltipTrigger asChild><span><IconButton icon={icon} label={label} title={label} disabled={disabled} onClick={run} className="size-8 shadow-none" /></span></TooltipTrigger><TooltipContent>{label}</TooltipContent></Tooltip>;
    const menuAction = (label: string, icon: React.ReactNode, run: () => void, destructive = false) => <button key={label} type="button" onClick={() => { setActionMenuId(null); run(); }} className={`flex w-full items-center gap-2 rounded-sm px-2 py-1.5 text-left text-sm hover:bg-muted ${destructive ? "text-destructive" : ""}`}>{icon}<span>{label}</span></button>;
    const canTerminate = !row.archived && row.workflowStatus !== "Expired" && ["Active", "Renewal"].includes(row.stage);
    const canArchive = !row.archived && (!inReview || Boolean(row.workflowWithdrawal));
    return <TooltipProvider delayDuration={350}><div className="flex items-center justify-end gap-0.5" onClick={(event) => event.stopPropagation()}>
      {isDraft ? <>
        {!row.archived && action("Duplicate as a new draft", <Copy className="size-4"/>, () => duplicateContract(row))}
        {!row.archived && action("Continue editing", <FilePenLine className="size-4"/>, () => editDraft(row.id, row.draft?.status === "Negotiation" ? "supplier-review" : "authoring"))}
      </> : <>
        {!row.archived && action("Duplicate as a new draft", <Copy className="size-4"/>, () => duplicateContract(row))}
        {!row.archived && ["Active", "Renewal"].includes(row.workflowStatus) && <Popover open={relatedMenuId === row.id} onOpenChange={open => setRelatedMenuId(open ? row.id : null)}><PopoverTrigger asChild><IconButton icon={<FilePlus2 className="size-4"/>} label="Create linked contract" title="Create linked contract" className="size-8 shadow-none"/></PopoverTrigger><PopoverContent align="end" className="w-72 rounded-md border bg-popover p-2 shadow-md"><div className="px-2 pb-2 pt-1"><p className="text-sm font-semibold">Create linked contract</p><p className="mt-0.5 text-xs text-muted-foreground">Choose a type. We’ll carry over the agreement details.</p></div><div className="space-y-0.5">{(["SOW", "Order Form", "Amendment", "MSA", "DPA", "NDA", "POC", "Short Form"] as ContractType[]).map(type => <button key={type} type="button" onClick={() => { setRelatedMenuId(null); startRelatedContract(row, type); }} className="flex w-full items-center gap-3 rounded-sm px-2 py-2 text-left hover:bg-muted"><span className="grid size-8 shrink-0 place-items-center rounded-sm bg-muted text-muted-foreground"><FilePlus2 className="size-4"/></span><span className="min-w-0"><span className="block text-sm font-medium">{type}</span><span className="block text-xs text-muted-foreground">New draft linked to {row.id}</span></span></button>)}</div></PopoverContent></Popover>}
        {!row.archived && row.workflowStatus === "Expired" && !["Terminated", "Closed"].includes(row.stage) && action("Create renewal amendment", <RotateCcw className="size-4"/>, () => startRelatedContract(row, "Amendment", true))}
      </>}
      <Popover open={actionMenuId === row.id} onOpenChange={(open) => setActionMenuId(open ? row.id : null)}>
        <PopoverTrigger asChild><IconButton icon={<Ellipsis className="size-4" />} label="More contract actions" title="More contract actions" className="size-8 shadow-none" /></PopoverTrigger>
        <PopoverContent align="end" className="w-56 p-1">
          {!row.archived && ["Active", "Renewal"].includes(row.workflowStatus) && <CreateOaWorkflow contractId={row.id} directFromContract trigger={<button type="button" onClick={() => setActionMenuId(null)} className="flex w-full items-center gap-2 rounded-sm px-2 py-1.5 text-left text-sm hover:bg-muted"><FilePlus2 className="size-4"/><span>Create outline agreement from this contract</span></button>} />}
          {inReview && !hasSigned && menuAction("Withdraw from workflow", <Undo2 className="size-4"/>, () => ask({ title: "Withdraw this contract from workflow?", description: "The workflow will stop and remain in history. No notice or email will be sent. You can archive the record after withdrawal.", confirm: "Withdraw from workflow", destructive: true, run: () => withdrawWorkflow(row) }), true)}
          {inReview && hasSigned && !row.withdrawalReview && menuAction("Request Legal and Procurement review", <Undo2 className="size-4"/>, () => ask({ title: "Route for Legal and Procurement review?", description: "A signer has already signed, so direct withdrawal is blocked. This records a review request in the contract activity; signatures stay unchanged and no message is sent.", confirm: "Request review", run: () => requestSignedWithdrawalReview(row) }), false)}
          {canTerminate && menuAction("Create termination amendment", <FileText className="size-4"/>, () => startRelatedContract(row, "Amendment"), true)}
          {canArchive && menuAction(row.workflowWithdrawal ? "Archive withdrawn contract" : "Archive", <Archive className="size-4"/>, () => ask({ title: row.workflowWithdrawal ? "Archive this withdrawn contract?" : "Archive this record?", description: "The record will leave the active repository view and can be restored from Archived. Permanent deletion is limited to archived drafts.", confirm: "Archive record", run: () => archiveDraft(row) }))}
          {row.archived && <>
            {menuAction("Restore archived record", <RotateCcw className="size-4"/>, () => { const state = repositoryRecords.find((record) => record.id === row.id); if (state) { ctx.saveRepositoryRecord(archiveRepository(state, "")); toast.success("Record restored to the Contracts repository"); } })}
            {row.draft?.status === "Draft" && menuAction("Permanently delete draft", <Trash2 className="size-4"/>, () => ask({ title: "Permanently delete this draft?", description: "This removes the archived draft and its session data. This action cannot be undone.", confirm: "Delete permanently", destructive: true, run: () => permanentlyDeleteDraft(row) }), true)}
          </>}
          {inReview && hasSigned && <p className="px-2 py-1.5 text-xs text-muted-foreground">{row.withdrawalReview ? "Legal and Procurement review is requested." : "A signed packet cannot be withdrawn directly."}</p>}
        </PopoverContent>
      </Popover>
    </div></TooltipProvider>;
  };
  const recordCard = (row: Row) => <button key={row.id} type="button" onClick={() => openRecord(row)} className="w-full rounded-sm border bg-card p-3 text-left transition-colors hover:bg-muted/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
    <span className="block text-[10px] font-semibold tracking-wide text-muted-foreground">{row.id}</span>
    <span className="block truncate text-sm font-medium">{row.title}</span>
    <span className="mt-1 block truncate text-xs text-muted-foreground">{row.supplier}</span>
  <span className="mt-3 flex items-center justify-between gap-2"><span className="flex flex-wrap items-center gap-x-2 gap-y-1">{progressTags(row.workflowStatus,row.draft ?? undefined).map(label=><StatusLabel key={label} status={label}/>)}</span><span className="text-xs tabular-nums text-muted-foreground">{fmtMoney(row.value)}</span></span>
    <span className="mt-2 block text-xs text-muted-foreground">Expires {formatShortDate(row.end)}</span>
    {extraCardProperties(row)}
  </button>;
  const extraCardProperties=(row:Row)=><dl className="mt-3 grid grid-cols-2 gap-x-3 gap-y-1 border-t pt-2 text-[11px]">{columns.filter(key=>visibleColumnIds.includes(key)&&!['start','end','value','owner'].includes(key)).slice(0,8).map(key=><div key={key} className="min-w-0"><dt className="truncate text-muted-foreground">{labels[key]}</dt><dd className="truncate font-medium">{String(row[key]??'Not set')}</dd></div>)}{CLAUSE_COLUMNS.filter(clause=>visibleColumnIds.includes(`clause-${clause.toLowerCase().replace(/[^a-z0-9]+/g,'-')}`)).map(clause=>{const text=row.draft?.clauses.find(item=>item.name.toLowerCase().includes(clause.toLowerCase()))?.text;const value=clause==='Rebate'&&row.draft?.rebateTerms?`${row.draft.rebateTerms.rate||'Rate not set'}% · ${row.draft.rebateTerms.frequency}`:text??'No clause recorded';return <div key={clause} className="min-w-0"><dt className="truncate text-muted-foreground">{clause}</dt><dd className="truncate font-medium" title={value}>{value}</dd></div>})}</dl>;
  const boardKey = (row: Row) => ({ progress: row.workflowStatus, owner: row.owner || "Unassigned", supplier: row.supplier || "Unknown supplier", type: row.type || "Other" })[boardGrouping];
  const boardColor = (group: string) => group === "Active" ? "border-favorable/30 bg-favorable-soft/40" : group === "Expired" ? "border-destructive/25 bg-destructive/5" : group === "On Signature" ? "border-accent-foreground/15 bg-accent/60" : group === "On DAG" ? "border-primary/35 bg-primary-soft/45" : group === "On Draft" ? "border-primary/20 bg-primary-soft/25" : "border-border bg-muted/40";
  const customBody = repositoryView === "table" ? undefined : repositoryView === "board" ? <div className="overflow-x-auto pb-2">
    {orderedFiltered.length ? <div className="grid min-w-max auto-cols-[minmax(15rem,18rem)] grid-flow-col gap-3">
      {[...new Set(orderedFiltered.map(boardKey))].sort((a, b) => boardGrouping === "progress" ? BOARD_STATUSES.indexOf(a as WorkflowStatus) - BOARD_STATUSES.indexOf(b as WorkflowStatus) : a.localeCompare(b)).map((group) => {
        const items = orderedFiltered.filter((row) => boardKey(row) === group);
        return <section key={group} className={`min-w-0 rounded-sm border p-2.5 ${boardColor(group)}`}>
          <div className="mb-2 flex items-center justify-between gap-2 px-1"><h3 className="truncate text-sm font-semibold">{group}</h3><span className="rounded-full bg-background/80 px-2 py-0.5 text-xs tabular-nums text-foreground">{items.length}</span></div>
          <div className="space-y-2">{items.map(recordCard)}</div>
        </section>;
      })}
    </div> : <div className="rounded-sm border bg-card px-4">{repositoryEmpty}</div>}
  </div> : repositoryView === "timeline" ? (() => {
    const today = new Date();
    const currentMonthIndex = 36;
    const monthGroups = Array.from({ length: 73 }, (_, index) => {
      const month = new Date(today.getFullYear(), today.getMonth() + index - currentMonthIndex, 1);
      const monthEnd = new Date(month.getFullYear(), month.getMonth() + 1, 1);
      const firstWeek = new Date(month); firstWeek.setDate(firstWeek.getDate() - ((firstWeek.getDay() + 6) % 7)); firstWeek.setHours(0, 0, 0, 0);
      const weeks: { from: Date; to: Date; rows: Row[] }[] = [];
      for (let from = firstWeek; from < monthEnd; from = new Date(from.getFullYear(), from.getMonth(), from.getDate() + 7)) {
        const to = new Date(from); to.setDate(to.getDate() + 7);
        weeks.push({ from, to, rows: orderedFiltered.filter((row) => { const date = getDate(row); return date && date >= from && date < to && date >= month && date < monthEnd; }) });
      }
      return { month, weeks };
    });
    return <TooltipProvider><div className="space-y-3">
      <div className="flex items-center justify-between gap-3"><p className="text-xs text-muted-foreground">Scroll horizontally to move through months. Weeks show when each contract starts or expires.</p><div className="flex gap-1"><IconButton icon={<ChevronLeft />} label="Previous month" onClick={() => moveTimeline(-1)} /><IconButton icon={<ChevronRight />} label="Next month" onClick={() => moveTimeline(1)} /></div></div>
      <div ref={timelineViewportRef} className="overflow-x-auto overflow-y-hidden pb-2 scroll-smooth snap-x snap-mandatory"><div className="flex w-max items-start gap-3">{monthGroups.map(({ month, weeks }, index) => <section key={month.toISOString()} ref={index === currentMonthIndex ? timelineCurrentMonthRef : index === 0 ? timelineFirstMonthRef : undefined} className="w-[min(72rem,calc(100vw-6rem))] min-w-[58rem] shrink-0 snap-start overflow-hidden rounded-sm border bg-card">
        <h3 className="border-b bg-muted/40 px-3 py-2 text-sm font-semibold">{month.toLocaleDateString("en-US", { month: "long", year: "numeric" })}</h3>
        <div className="grid min-w-[58rem] w-full" style={{ gridTemplateColumns: `repeat(${weeks.length}, minmax(9rem, 1fr))` }}>{weeks.map((week, index) => <div key={week.from.toISOString()} className="min-h-32 border-r last:border-r-0">
          <div className="border-b bg-muted/20 px-2 py-1.5 text-[11px] font-medium text-muted-foreground">Week {index + 1}<span className="ml-1 font-normal">{week.from.toLocaleDateString("en-US", { month: "short", day: "numeric" })}–{new Date(week.to.getTime() - 86400000).toLocaleDateString("en-US", { month: "short", day: "numeric" })}</span></div>
          <div className="space-y-1.5 p-1.5">{week.rows.map((row) => { const date = getDate(row)!; const tone = row.workflowStatus === "Active" ? "border-l-favorable bg-favorable-soft/60" : row.workflowStatus === "Expired" ? "border-l-destructive bg-destructive/5" : "border-l-primary bg-primary-soft/50"; return <Tooltip key={row.id}><TooltipTrigger asChild><button type="button" onClick={() => openRecord(row)} className={`block w-full truncate rounded-r-sm border-l-2 px-2 py-1.5 text-left text-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${tone}`}><span className="block truncate font-medium">{row.title}</span><span className="mt-0.5 block truncate text-[10px] text-muted-foreground">{row.supplier} · {fmtMoney(row.value)}</span></button></TooltipTrigger><TooltipContent side="top" className="max-w-72"><p className="font-semibold">{row.title}</p><p>{row.supplier} · {fmtMoney(row.value)}</p><p>{dateProperty === "end" ? "Expires" : "Starts"} {formatShortDate(row[dateProperty])} · {row.workflowStatus}</p></TooltipContent></Tooltip>; })}</div>
        </div>)}</div>
      </section>)}</div></div>
      {!orderedFiltered.length && <div className="rounded-sm border bg-card px-4">{repositoryEmpty}</div>}</div>
    </TooltipProvider>;
  })() : repositoryView === "calendar" ? (() => {
    const weekStart = (date: Date) => { const value = new Date(date); value.setDate(value.getDate() - ((value.getDay() + 6) % 7)); value.setHours(0, 0, 0, 0); return value; };
    const firstDay = dateScale === "weeks" ? weekStart(calendarCursor) : weekStart(new Date(calendarCursor.getFullYear(), calendarCursor.getMonth(), 1));
    const days = dateScale === "weeks" ? 7 : 42;
    const cells = Array.from({ length: days }, (_, index) => { const date = new Date(firstDay); date.setDate(date.getDate() + index); return date; });
    const title = dateScale === "months" ? calendarCursor.toLocaleDateString("en-US", { month: "long", year: "numeric" }) : `${cells[0]!.toLocaleDateString("en-US", { month: "short", day: "numeric" })} – ${cells[6]!.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}`;
    if (!orderedFiltered.length) return <div className="rounded-sm border bg-card px-4">{repositoryEmpty}</div>;
    return <div className="overflow-x-auto rounded-sm border bg-card p-3">
      <div className="mb-3 flex items-center justify-between gap-2"><h3 className="text-sm font-semibold">{title}</h3><div className="flex gap-1"><IconButton icon={<ChevronLeft />} label="Previous period" onClick={() => setCalendarCursor((previous) => { const next = new Date(previous); if (dateScale === "months") { next.setDate(1); next.setMonth(next.getMonth() - 1); } else next.setDate(next.getDate() - 7); return next; })} /><IconButton icon={<ChevronRight />} label="Next period" onClick={() => setCalendarCursor((previous) => { const next = new Date(previous); if (dateScale === "months") { next.setDate(1); next.setMonth(next.getMonth() + 1); } else next.setDate(next.getDate() + 7); return next; })} /></div></div>
      <div className="grid min-w-[42rem] grid-cols-7 border-l border-t">{["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((day) => <div key={day} className="border-b border-r bg-muted/40 px-2 py-1.5 text-xs font-medium text-muted-foreground">{day}</div>)}
        {cells.map((date) => { const isCurrentMonth = date.getMonth() === calendarCursor.getMonth(); const items = orderedFiltered.filter((row) => { const value = getDate(row); return value && value.toDateString() === date.toDateString(); }); return <div key={date.toISOString()} className={`min-h-24 border-b border-r p-1.5 ${dateScale === "months" && !isCurrentMonth ? "bg-muted/20 text-muted-foreground" : ""}`}><span className="text-xs tabular-nums">{date.getDate()}</span><div className="mt-1 space-y-1">{items.map((row) => <button key={row.id} type="button" onClick={() => openRecord(row)} className={`block w-full truncate rounded-sm px-1.5 py-1 text-left text-[11px] text-foreground hover:opacity-80 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring ${row.workflowStatus === "Active" ? "bg-favorable-soft" : row.workflowStatus === "Expired" ? "bg-destructive/10" : "bg-primary-soft"}`} title={`${row.id} · ${row.title} · ${row.workflowStatus}`}>{row.title}</button>)}</div></div>; })}
      </div>
    </div>;
  })() : repositoryView === "matrix" ? (()=>{
      const clauses=["Rebate","Payment Terms","Limitation of Liability","Data Protection","Termination","Confidentiality"];
      const groupKey=(row:Row)=>clauseMatrixGroup==="zone"?(row.draft?.zone||"Unassigned zone"):(row.supplier||"Unassigned supplier");
      const groups=[...new Set(orderedFiltered.map(groupKey))].sort();
      const hasClause=(row:Row,clause:string)=>clause==="Rebate"?Boolean(row.draft?.rebateTerms):(row.draft?.clauses??[]).some(item=>item.name.toLowerCase().includes(clause.toLowerCase()));
      return <section className="overflow-hidden rounded-md border bg-card">
        <header className="flex flex-wrap items-center justify-between gap-4 border-b bg-muted/20 px-4 py-3">
          <div><h3 className="text-sm font-semibold">Clause coverage</h3><p className="mt-1 text-xs text-muted-foreground">How often each clause appears in the filtered contracts.</p></div>
          <div className="flex flex-wrap items-center gap-3 text-xs" aria-label="Heatmap legend">
            <span className="inline-flex items-center gap-1.5"><span className="size-2.5 rounded-full bg-unfavorable"/>None</span>
            <span className="inline-flex items-center gap-1.5"><span className="size-2.5 rounded-full bg-primary"/>Some</span>
            <span className="inline-flex items-center gap-1.5"><span className="size-2.5 rounded-full bg-favorable"/>Most</span>
          </div>
        </header>
        <div className="overflow-x-auto"><table className="w-full min-w-[64rem] border-collapse text-sm">
          <caption className="sr-only">Clause coverage by {clauseMatrixGroup === "zone" ? "zone" : "supplier"}. Cell colors show how common each clause is in its group.</caption>
          <thead><tr className="border-b bg-muted/30"><th scope="col" className="sticky left-0 z-10 min-w-44 bg-muted/30 px-4 py-3 text-left text-xs font-medium uppercase tracking-wide text-muted-foreground">{clauseMatrixGroup==="zone"?"Zone":"Supplier"}</th>{clauses.map(clause=><th scope="col" key={clause} className="min-w-36 px-3 py-3 text-center text-xs font-medium leading-4 text-muted-foreground">{clause}</th>)}</tr></thead>
          <tbody>{groups.map(group=>{const rows=orderedFiltered.filter(row=>groupKey(row)===group);return <tr key={group} className="border-b last:border-0 hover:bg-muted/15"><th scope="row" className="sticky left-0 z-[1] bg-card px-4 py-3 text-left"><span className="block max-w-48 truncate text-sm font-medium">{group}</span><span className="mt-0.5 block text-[11px] font-normal text-muted-foreground">{rows.length} contract{rows.length===1?"":"s"}</span></th>{clauses.map(clause=>{const present=rows.filter(row=>hasClause(row,clause)).length;const total=rows.length;const ratio=total?present/total:0;const Icon=ratio===0?X:Check;const tone=ratio===0?"bg-unfavorable-soft text-unfavorable":ratio<0.67?"bg-primary-soft text-primary":"bg-favorable-soft text-favorable";return <td key={clause} className="px-3 py-2 text-center align-middle"><div className={`mx-auto flex min-h-12 w-28 flex-col items-center justify-center gap-0.5 rounded-md px-2 py-1.5 ${tone}`} title={`${present} of ${total} contracts include ${clause}`} aria-label={`${clause}: ${present} of ${total} contracts`}><span className="inline-flex items-center gap-1.5"><Icon aria-hidden="true" className="size-3.5"/><strong className="text-sm tabular-nums">{Math.round(ratio*100)}%</strong></span><span className="text-[10px] leading-3 opacity-80">{present} of {total}</span></div></td>})}</tr>})}</tbody>
        </table></div>
        {!groups.length&&<p className="px-4 py-8 text-center text-sm text-muted-foreground">No contracts match the current filters.</p>}
      </section>;
    })() : <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">{orderedFiltered.length ? orderedFiltered.map((row) => <button key={row.id} type="button" onClick={() => openRecord(row)} className="group overflow-hidden rounded-md border bg-card text-left transition-colors hover:border-primary/30 hover:bg-primary-soft/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
    <div className="flex items-center justify-between gap-3 border-b bg-muted/30 px-4 py-3">
      <div className="flex min-w-0 items-center gap-2.5"><span className="grid size-9 shrink-0 place-items-center rounded-sm bg-primary-soft text-primary"><FileText className="size-4" /></span><span className="truncate text-xs font-medium text-muted-foreground">{row.category || row.type} <span className="px-1 text-border">/</span> {row.subcategory || row.type}</span></div>
      <span className="flex flex-wrap items-center justify-end gap-x-2 gap-y-1">{progressTags(row.workflowStatus,row.draft ?? undefined).map(label=><StatusLabel key={label} status={label}/>)}</span>
    </div>
    <div className="p-4">
      <div className="flex items-start justify-between gap-3"><div className="min-w-0"><span className="text-[11px] font-semibold tracking-wide text-muted-foreground">CW NUMBER · {row.id}</span><h3 className="mt-1 line-clamp-2 min-h-10 text-base font-semibold leading-5">{row.title}</h3></div><span className="mt-1 shrink-0 text-xs font-semibold tabular-nums">{fmtMoney(row.value)}</span></div>
      <div className="mt-4 flex min-w-0 items-center gap-2 border-t pt-3"><Building2 className="size-4 shrink-0 text-muted-foreground" /><span className="truncate text-sm">{row.supplier}</span></div>
      <div className="mt-3 flex items-center justify-between gap-3 text-xs text-muted-foreground"><span>{row.owner || "Unassigned"}</span><span className="tabular-nums">Expires {formatShortDate(row.end)}</span></div>
      {extraCardProperties(row)}
    </div>
  </button>) : <div className="rounded-sm border bg-card px-4 sm:col-span-2 xl:col-span-3">{repositoryEmpty}</div>}</div>;
  const selected = defaults;
  function exportExcel() {
    const data = [["CW Number", "Contract Name", "Supplier", ...selected.map((c) => labels[c])], ...filtered.map((r) => [r.id, r.title, r.supplier, ...selected.map((c) => r[c] ?? "")])];
    const sheet = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData>${data.map((row, ri) => `<row r="${ri + 1}">${row.map((value, ci) => { const ref = `${String.fromCharCode(65 + ci)}${ri + 1}`; return typeof value === "number" ? `<c r="${ref}"><v>${value}</v></c>` : `<c r="${ref}" t="inlineStr"><is><t xml:space="preserve">${xml(value)}</t></is></c>`; }).join("")}</row>`).join("")}</sheetData></worksheet>`;
    const file = excelFile([
      { name: "[Content_Types].xml", content: `<?xml version="1.0" encoding="UTF-8"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/></Types>` },
      { name: "_rels/.rels", content: `<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>` },
      { name: "xl/workbook.xml", content: `<?xml version="1.0" encoding="UTF-8"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="Contracts" sheetId="1" r:id="rId1"/></sheets></workbook>` },
      { name: "xl/_rels/workbook.xml.rels", content: `<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/></Relationships>` },
      { name: "xl/worksheets/sheet1.xml", content: sheet },
    ]);
    const url = URL.createObjectURL(file); const a = document.createElement("a"); a.href = url; a.download = "connect-contracts.xlsx"; a.click(); URL.revokeObjectURL(url);
  }
  return (
    <>
      <PageHeader
        eyebrow={persona === "Supplier" ? `Contracts · ${SUPPLIER_ORG}` : undefined}
        title={persona === "Supplier" ? "My contracts" : "Contracts"}
        description="All your contracts, together in one place."
        right={
          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" size="small" onClick={exportExcel}>
              <Download className="size-4" />
              Export Excel
            </Button>
            {canAct(persona, "draft.edit") && <CreateContractMenu variant="primary" size="small" />}
          </div>
        }
      />
      <div className={previewId ? "grid min-w-0 items-start gap-3 grid-cols-[minmax(0,1fr)_minmax(320px,43%)] max-[680px]:grid-cols-1" : "min-w-0"}>
      <DataTable tableId="repository-procurement-columns-v3" rows={orderedFiltered} rowKey={(c) => c.id} pageSize={15} enableHeaderFilters hideTableMeta empty={repositoryEmpty} filterResetKey={filterResetKey} viewModes={viewModes} activeViewMode={repositoryView} onViewModeChange={(mode) => setRepositoryView(mode as RepositoryView)} viewSettings={viewSettings} customBody={customBody} onVisibleColumnIdsChange={ids=>setVisibleColumnIds(previous=>previous.join('|')===ids?previous:ids)} excludedFilterChipIds={["category", "zone"]} renderExpandedRows={(contractRow, visibleColumns) => repositoryView === "table" && (showOutlineAgreements || showSubAgreements) ? <>{showSubAgreements && rows.filter((child) => child.parentAgreement === contractRow.id).map((child) => { const amendment = repositoryRecords.find(record => record.id === contractRow.id)?.changes?.find(change => change.id === child.id && change.kind === 'Amendment' && change.status === 'Applied'); const spendDelta = amendment ? amendment.terms.value - amendment.before.value : 0; const endChanged = Boolean(amendment && amendment.terms.end !== amendment.before.end); const childOlas = outlineAgreements.filter(agreement => agreement.contractId === child.id); return <tr key={`sub-${child.id}`} role="link" tabIndex={0} aria-label={`Open linked contract ${child.id}`} onClick={event => { if ((event.target as HTMLElement).closest("a,button,input,select,textarea,[role=button]")) return; navigate({ to: "/repository/$id", params: { id: child.id } }); }} onKeyDown={event => { if (event.target === event.currentTarget && (event.key === "Enter" || event.key === " ")) { event.preventDefault(); navigate({ to: "/repository/$id", params: { id: child.id } }); } }} className="cursor-pointer bg-muted/10 hover:bg-muted/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary"><td colSpan={visibleColumns.length} className="border-t px-4 py-2.5"><div className="ml-5 flex min-w-0 flex-wrap items-center gap-x-5 gap-y-2 border-l pl-4 text-xs"><span className="min-w-52 flex-1"><span className="block text-[10px] uppercase tracking-wide text-muted-foreground">Linked contract · {child.type}</span><Link to="/repository/$id" params={{ id: child.id }} className="font-medium hover:text-primary hover:underline">{child.id} · {child.title}</Link></span><span className="min-w-32"><span className="block text-[10px] uppercase tracking-wide text-muted-foreground">Supplier</span>{child.supplier}</span><span className="min-w-28"><span className="block text-[10px] uppercase tracking-wide text-muted-foreground">Status</span>{child.workflowStatus}</span><span className="min-w-28"><span className="block text-[10px] uppercase tracking-wide text-muted-foreground">End date</span>{formatShortDate(child.end)}</span>{amendment && <span className="min-w-40"><span className="block text-[10px] uppercase tracking-wide text-muted-foreground">Amendment impact</span><span className="font-medium">{spendDelta >= 0 ? '+' : ''}{fmtMoney(spendDelta)} spend</span>{endChanged && <span className="block text-muted-foreground">End date {formatShortDate(amendment.before.end)} → {formatShortDate(amendment.terms.end)}</span>}</span>}{showOutlineAgreements && childOlas.length > 0 && <span className="min-w-48"><span className="block text-[10px] uppercase tracking-wide text-muted-foreground">OLAs linked to this sub-agreement</span>{childOlas.map(agreement => <Link key={agreement.id} to="/outline-agreements/$id" params={{ id: agreement.id }} className="mt-0.5 block font-medium hover:text-primary hover:underline">OLA {agreement.id} · {fmtMoney(released(agreement))} / {fmtMoney(agreement.targetValue)}</Link>)}</span>}</div></td></tr>; })}{showOutlineAgreements && outlineAgreements.filter((agreement) => agreement.contractId === contractRow.id).map((agreement) => {
        const status = oaStatus(agreement);
        const used = released(agreement); const pct = consumedPct(agreement);
        const contractPaymentDays = contractRow.draft?.paymentDays ?? contractRow.contract?.paymentTerms;
        const contractPaymentBasis = contractRow.draft?.paymentTermMethod ?? contractRow.contract?.paymentTermMethod;
        const openAgreement = () => navigate({ to: "/outline-agreements/$id", params: { id: agreement.id } });
        return <tr key={agreement.id} role="link" tabIndex={0} aria-label={`Open outline agreement ${agreement.id}`} onClick={event => { if ((event.target as HTMLElement).closest("a,button,input,select,textarea,[role=button]")) return; openAgreement(); }} onKeyDown={event => { if (event.target === event.currentTarget && (event.key === "Enter" || event.key === " ")) { event.preventDefault(); openAgreement(); } }} className="cursor-pointer bg-muted/20 hover:bg-muted/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary"><td colSpan={visibleColumns.length} className="border-t px-4 py-2.5"><div className="ml-5 flex min-w-0 flex-wrap items-center gap-x-5 gap-y-2 border-l pl-4 text-xs">
          <span className="min-w-52 flex-1"><span className="block text-[10px] uppercase tracking-wide text-muted-foreground">Outline agreement</span><Link to="/outline-agreements/$id" params={{ id: agreement.id }} className="font-medium hover:text-primary hover:underline">{agreement.id} · {agreement.description}</Link></span>
          <span className="min-w-32"><span className="block text-[10px] uppercase tracking-wide text-muted-foreground">Supplier</span>{agreement.supplier}</span>
          <span className="min-w-40"><span className="block text-[10px] uppercase tracking-wide text-muted-foreground">Consumption</span><span className="tabular-nums">{fmtMoney(used)} / {fmtMoney(agreement.targetValue)}</span><span className="mt-1 block h-1 w-full overflow-hidden rounded-full bg-muted"><span className={`block h-full rounded-full ${pct >= 100 ? "bg-destructive" : pct >= 90 ? "bg-primary" : "bg-favorable"}`} style={{ width: `${Math.min(100, pct)}%` }} /></span></span>
          <span className="min-w-28"><span className="block text-[10px] uppercase tracking-wide text-muted-foreground">Validity</span>{formatShortDate(agreement.start)} – {formatShortDate(agreement.end)}</span>
          <span className="min-w-40"><span className="block text-[10px] uppercase tracking-wide text-muted-foreground">Payment terms</span><span className="mb-1 block max-w-48 truncate" title={agreement.paymentTerms ?? "Not set"}>{agreement.paymentTerms ?? "Not set"}</span><OaPaymentTermsMatch agreementTerms={agreement.paymentTerms} contractDays={contractPaymentDays} contractBasis={contractPaymentBasis} showContractDetail /></span>
          <span className={`whitespace-nowrap font-medium ${status === "Expired" ? "text-destructive" : status === "Consumed" ? "text-primary" : "text-favorable"}`}>{status}</span>
        </div></td></tr>;
      })}</> : null} toolbar={(columnCustomizer, activeFilterChips) => <div className="w-full space-y-2">
        <div className="flex min-w-0 flex-wrap items-center justify-between gap-2">
          <PillFilterGroup size="medium" ariaLabel="Filter contracts by status and ownership" value={quick} onValueChange={setQuick} options={REPOSITORY_QUICK_FILTERS} />
          <div className="flex shrink-0 items-center gap-2"><span className="text-xs text-muted-foreground">View settings</span>{columnCustomizer}</div>
        </div>
        {(timelineFilterCount > 0 || activeFilterChips || categorySelection.length > 0 || zoneSelection.length > 0 || contractTypeFilter !== "All") && <div className="flex min-w-0 flex-wrap items-center gap-1.5">
          {categorySelection.length > 0 && <span className="inline-flex items-center gap-1 rounded-sm border bg-background px-2 py-1 text-xs">Category · {categorySelection.length}<button type="button" aria-label="Clear category filter" onClick={() => setCategorySelection([])} className="text-muted-foreground hover:text-foreground"><X className="size-3.5"/></button></span>}
          {zoneSelection.length > 0 && <span className="inline-flex items-center gap-1 rounded-sm border bg-background px-2 py-1 text-xs">Zone · {zoneSelection.length}<button type="button" aria-label="Clear zone filter" onClick={() => setZoneSelection([])} className="text-muted-foreground hover:text-foreground"><X className="size-3.5"/></button></span>}
          {contractTypeFilter !== "All" && <span className="inline-flex items-center gap-1 rounded-sm border bg-background px-2 py-1 text-xs">Type · {contractTypeFilter}<button type="button" aria-label="Clear contract type filter" onClick={() => setContractTypeFilter("All")} className="text-muted-foreground hover:text-foreground"><X className="size-3.5"/></button></span>}
          {timelineFilterCount > 0 && <span className="inline-flex items-center gap-1 rounded-sm border bg-background px-2 py-1 text-xs"><span>Dates & duration · {timelineFilterCount} {timelineFilterCount === 1 ? "filter" : "filters"}</span><button type="button" aria-label="Clear date and duration filters" className="text-muted-foreground hover:text-foreground" onClick={() => setTimelineFilter(EMPTY_TIMELINE_FILTER)}><X className="size-3.5" /></button></span>}{activeFilterChips}</div>}
        <div className="flex min-w-0 flex-wrap items-center gap-2"><div className="min-w-[8rem] flex-1"><InputSearch size="compact" aria-label="Search repository" placeholder="Search contracts, terms or files" value={query} onChange={event => setQuery(event.target.value)} onClear={() => setQuery('')} /></div>
          <div className="w-48 shrink-0"><TreeMultiSelect label="Category & subcategory" emptyLabel="All categories" fieldSize="small" triggerClassName="h-9" showLabelInTrigger={false} groups={CONTRACT_CATEGORY_GROUPS} value={categorySelection} onApply={setCategorySelection}/></div>
          <div className="w-36 shrink-0"><TreeMultiSelect label="Zone & country" emptyLabel="All zones" fieldSize="small" triggerClassName="h-9" showLabelInTrigger={false} groups={CONTRACT_ZONE_GROUPS} value={zoneSelection} onApply={setZoneSelection}/></div>
          <div className="w-36 shrink-0"><TreeMultiSelect label="Contract type" emptyLabel="All contract types" fieldSize="small" triggerClassName="h-9" showLabelInTrigger={false} groups={CONTRACT_TYPE_FILTER_GROUPS} value={contractTypeFilter === "All" ? [] : [`item:contract-types:${contractTypeFilter}`]} onApply={selection => setContractTypeFilter((selection[0]?.replace("item:contract-types:", "") as ContractType | undefined) ?? "All")} singleItemSelection allowGroupSelection={false} showGroupLabels={false}/></div>
          {repositoryView === "table" && <TertiaryToggleButton label="Show Outline Agreements" checked={showOutlineAgreements} onCheckedChange={setShowOutlineAgreements} trailing={linkedOutlineAgreementCount > 0 ? linkedOutlineAgreementCount : undefined} className="h-9 whitespace-nowrap" />}
          {repositoryView === "table" && <TertiaryToggleButton label="Show Sub Agreements" checked={showSubAgreements} onCheckedChange={setShowSubAgreements} trailing={linkedSubAgreementCount > 0 ? linkedSubAgreementCount : undefined} className="h-9 whitespace-nowrap" />}
          <Button type="button" variant="tertiary" size="xSmall" className="h-9" onClick={() => { setTimelineFilterDraft(timelineFilter); setFiltersOpen(true); }}><Filter className="size-4"/>Filters{filterCount > 0 && <span className="ml-0.5 rounded-full bg-muted px-1.5 py-0.5 text-[10px] tabular-nums">{filterCount}</span>}</Button>
          <Popover><PopoverTrigger asChild><Button type="button" variant="tertiary" size="xSmall" className="h-9"><ArrowUpDown className="size-4"/>Sort<ChevronDown className="size-4"/></Button></PopoverTrigger><PopoverContent align="end" className="w-56 p-1"><p className="px-2 py-1.5 text-xs font-medium text-muted-foreground">Order contracts by</p>{([["viewed", "Recently viewed"], ["changed", "Recently changed · version"], ["expiring", "Expiring soon"], ["value", "Highest value"], ["supplier", "Supplier A–Z"]] as const).map(([key, label]) => <button key={key} type="button" aria-pressed={ordering === key} onClick={() => setOrdering(key)} className={`block w-full rounded-sm px-2 py-1.5 text-left text-sm hover:bg-muted ${ordering === key ? "bg-muted font-medium" : ""}`}>{label}</button>)}</PopoverContent></Popover>
          {(query || filterCount > 0 || quick !== "All") && <Button type="button" variant="ghost" size="xSmall" className="h-9 px-2" onClick={resetRepositoryFilters}><RotateCcw className="size-4"/>Clear</Button>}
        </div>
      </div>} sortResetKey={ordering} onRowClick={(c) => openPreview(c.id)} onRowOpen={(c) => openPreview(c.id)} rowClassName={(c) => previewId === c.id ? "bg-accent/40" : "hover:bg-muted/40"} columns={[
        { id: "cwNumber", header: "CW Number", locked: true, className: "whitespace-nowrap font-medium tabular-nums", sort: (c) => c.id, filterKind: "text", filterValue: (c) => c.id, cell: (c) => <span>{c.id}</span> },
        { id: "title", header: "Contract Name", locked: true, sort: (c) => c.title, filterKind: "text", filterValue: (c) => c.title, cell: (c) => <><span className="inline-block min-w-40 whitespace-normal font-medium text-foreground">{c.title}</span><div className="flex items-center gap-1.5 text-xs text-muted-foreground">{c.archived ? "Archived" : c.draft ? "Authored draft" : `v${c.version}`}{c.draft?.createdWithCopilot && <span className="rounded-sm bg-primary-soft px-1.5 py-0.5 font-medium text-primary">Copilot</span>}</div></> },
        { id: "supplier", header: "Supplier", locked: true, sort: (c) => c.supplier, filterKind: "text", filterValue: (c) => c.supplier, cell: (c) => <IdentityAvatar name={c.supplier} size="small" ariaLabel={`Open ${c.supplier} supplier profile`} onClick={(event) => { event.stopPropagation(); setProfileTarget({ type: "supplier", name: c.supplier }); }} className="max-w-56" /> },
        { id: "progress", header: "Progress", sort: (c: Row) => BOARD_STATUSES.indexOf(c.workflowStatus), filterKind: "text", filterValue: (c: Row) => progressTags(c.workflowStatus, c.draft ?? undefined).join(" "), cell: (c: Row) => <RepositoryProgressCell row={c} draft={drafts.find((draft) => draft.id === c.id) ?? undefined} approval={approvals.find((approval) => approval.id === c.id)} packet={signaturePackets.filter((packet) => packet.contractId === c.id && packet.status !== "Voided").at(-1)} supplierReviewComplete={negotiations.find((negotiation) => negotiation.id === c.id)?.status === "Agreed"} /> },
        { id: "waiting", header: "Waiting on", hidden: true, className: "whitespace-nowrap", sort: (c: Row) => c.waiting.party, filterKind: "text", filterValue: (c: Row) => c.waiting.party, cell: (c: Row) => c.waiting.party === "Nobody" ? <span className="text-xs text-muted-foreground">On track</span> : <><span className="text-sm font-medium">{c.waiting.party}</span><div className="text-xs text-muted-foreground">{c.waiting.reason}</div></> },
        ...columns.map((key) => ({
          id: key,
          header: labels[key],
          className: "whitespace-nowrap",
          hidden: !defaults.includes(key),
          ...(key === "duration" ? { headerMenu: false } : {}),
          ...(key === "duration" ? { filterAction: <Popover onOpenChange={open => { if (open) setTimelineFilterDraft(timelineFilter); }}><PopoverTrigger asChild><Button type="button" variant="ghost" size="icon" className="ml-1 size-6" aria-label="Filter dates and duration" title="Filter dates and duration"><ListFilter className={`size-3.5 ${timelineFilterCount ? "text-primary" : "text-muted-foreground"}`} /></Button></PopoverTrigger><PopoverContent align="start" className="max-h-[80vh] w-[min(22rem,calc(100vw-2rem))] overflow-y-auto p-3"><div className="mb-3 flex items-center gap-2"><CalendarRange className="size-4 text-muted-foreground"/><p className="text-sm font-semibold">Filter dates and duration</p></div><ContractTimelineFilterFields value={timelineFilterDraft} onChange={setTimelineFilterDraft}/><div className="mt-3 flex justify-between border-t pt-3"><Button type="button" variant="ghost" size="sm" onClick={() => { setTimelineFilter(EMPTY_TIMELINE_FILTER); setTimelineFilterDraft(EMPTY_TIMELINE_FILTER); }}>Reset</Button><Button type="button" size="sm" onClick={() => applyTimelineFilters(false)}>Apply filters</Button></div></PopoverContent></Popover> } : {}),
          filterKind: (["duration", "value", "actualPaymentTerm", "savings", "savingsBU", "savingsLBB", "paymentTermImprovement"].includes(key) ? "number" : ["start", "end", "requiredSignatureDate", "creationDate"].includes(key) ? "date" : "text") as "number" | "date" | "text",
          filterValue: (c: Row) => c[key] as string | number,
          sort: (c: Row) => c[key] as string | number,
          cell: (c: Row) => {
            const value = c[key];
            if (key === "upcomingEvents") return <UpcomingContractEventsCell events={upcomingContractualEvents(c, ctx.obligations)} />;
            if (key === "value") {
              if (value == null) return "Not set";
              const currency = String(c.currency || "USD").trim().toUpperCase();
              const amount = new Intl.NumberFormat("en-US", { style: "currency", currency, maximumFractionDigits: 2 }).format(Number(value));
              return <span className="inline-flex flex-col"><span className="font-medium tabular-nums">{amount}</span><span className="text-xs font-normal text-muted-foreground">{currency}</span></span>;
            }
            if (key === "savings" || key === "savingsBU" || key === "savingsLBB") return value == null ? "Not set" : fmtMoney(Number(value));
            if (key === "duration") {
              const noticeValue = c.draft?.terminationNoticeDays ?? (c.contract?.noticeDays == null ? null : String(c.contract.noticeDays));
              const noticeDays = noticeValue == null || noticeValue === "" ? null : Number(noticeValue);
              return <DurationCell start={c.start} end={c.end} noticeDays={noticeDays != null && Number.isFinite(noticeDays) ? noticeDays : null} />;
            }
            if (key === "actualPaymentTerm" || key === "paymentTermImprovement") return value == null ? "Not set" : `${value} days`;
            if (key === "start" || key === "end") return value ? <>{formatShortDate(String(value))}{key === "end" && <div className="text-xs text-muted-foreground">{daysUntil(String(value))} days</div>}</> : "Not set";
            return String(value ?? "Not set");
          },
        })),
        ...COMPLIANCE_QUESTIONS.map((question) => ({ id: `compliance-${question.id}`, header: question.label, section: 'compliance' as const, hidden: true, className: 'min-w-36 whitespace-nowrap', filterKind: 'text' as const, filterValue: (row: Row) => complianceValue(row, question.id), sort: (row: Row) => complianceValue(row, question.id), cell: (row: Row) => complianceValue(row, question.id) })),
        ...RISK_MANAGEMENT_QUESTIONS.map((question, index) => ({ id: `risk-${index + 1}`, header: question, section: 'risk' as const, hidden: true, className: 'min-w-36 whitespace-nowrap', filterKind: 'text' as const, filterValue: (row: Row) => riskValue(row, index), sort: (row: Row) => riskValue(row, index), cell: (row: Row) => riskValue(row, index) })),
        ...legalQuestionColumns.map((question) => ({ id: `legal-question-${question.id}`, header: question.label, section: 'legal' as const, hidden: true, className: 'min-w-36 whitespace-nowrap', filterKind: 'text' as const, filterValue: (row: Row) => legalValue(row, question.id), sort: (row: Row) => legalValue(row, question.id), cell: (row: Row) => legalValue(row, question.id) })),
        ...CLAUSE_COLUMNS.map((clause)=>({id:`clause-${clause.toLowerCase().replace(/[^a-z0-9]+/g,'-')}`,header:clause,section:'clauses' as const,hidden:true,className:'min-w-48 max-w-72 whitespace-normal',filterKind:'text' as const,filterValue:(row:Row)=>{const text=row.draft?.clauses.find(item=>item.name.toLowerCase().includes(clause.toLowerCase()))?.text;return clause==='Rebate'&&row.draft?.rebateTerms?`${row.draft.rebateTerms.rate}% · ${row.draft.rebateTerms.frequency}`:text??'No clause recorded';},sort:(row:Row)=>row.draft?.clauses.find(item=>item.name.toLowerCase().includes(clause.toLowerCase()))?.text??'',cell:(row:Row)=>{const text=row.draft?.clauses.find(item=>item.name.toLowerCase().includes(clause.toLowerCase()))?.text;return clause==='Rebate'&&row.draft?.rebateTerms?`${row.draft.rebateTerms.rate||'Rate not set'}% · ${row.draft.rebateTerms.frequency}`:text??'No clause recorded';}})),
        { id: "linked", header: "OLA Linked", locked: true, fixedRight: true, className: "min-w-56", sort: (c: Row) => outlineAgreements.filter(agreement => agreement.contractId === c.id).length, filterKind: "text", filterValue: (c: Row) => outlineAgreements.filter(agreement => agreement.contractId === c.id).map(agreement => oaStatus(agreement)).join(", ") || "No linked outline agreement", cell: (c: Row) => { const linked = outlineAgreements.filter(agreement => agreement.contractId === c.id); if (!linked.length) return <HoverCard openDelay={250}><HoverCardTrigger asChild><button type="button" onClick={event => event.stopPropagation()} className="rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"><Tag appearance="outline" tone="primary" size="small">No Outline Agreement</Tag></button></HoverCardTrigger><HoverCardContent align="end" className="w-72 space-y-2 p-3"><div><p className="text-sm font-semibold">No OLA linked</p><p className="mt-0.5 text-xs text-muted-foreground">Create one from this contract or link an existing outline agreement.</p></div><div className="grid gap-2"><CreateOaWorkflow contractId={c.id} trigger={<Button size="sm" onClick={event => event.stopPropagation()}>Create from this contract</Button>} /><LinkOaDialog contractId={c.id} trigger={<Button variant="outline" size="sm" onClick={event => event.stopPropagation()}>Link existing OLA</Button>} /></div></HoverCardContent></HoverCard>; const target = linked.reduce((sum, agreement) => sum + agreement.targetValue, 0); const valueReleased = linked.reduce((sum, agreement) => sum + released(agreement), 0); const pct = target ? Math.round(valueReleased / target * 100) : 0; const status = linked.some(agreement => agreement.amendmentSync === "Required") ? "Amendment update needed" : linked.some(agreement => oaStatus(agreement) === "Draft") ? "Draft" : linked.some(agreement => oaStatus(agreement) === "Consumed") ? "Amendment needed" : linked.some(agreement => oaStatus(agreement) === "Expired") ? "Expired" : linked.some(agreement => consumedPct(agreement) >= 90) ? "High consumption" : "Active"; return <HoverCard openDelay={250}><HoverCardTrigger asChild><button type="button" aria-label={`Show ${linked.length} linked outline agreement${linked.length === 1 ? "" : "s"}`} onClick={event => event.stopPropagation()} className="block min-w-48 rounded-sm text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"><span className="flex items-center justify-between gap-2 text-xs"><span className="font-medium">{linked.length} agreement{linked.length === 1 ? "" : "s"}</span><Tag appearance="outline" size="small" tone={outlineStatusTone(status)}>{status}</Tag></span><span className="mt-1 block text-[11px] tabular-nums text-muted-foreground">{fmtMoney(valueReleased)} released of {fmtMoney(target)}</span><span className="mt-1 block h-1 overflow-hidden rounded-full bg-muted"><span className={`block h-full rounded-full ${pct >= 100 ? "bg-destructive" : pct >= 90 ? "bg-primary" : "bg-favorable"}`} style={{ width: `${Math.min(100, pct)}%` }}/></span></button></HoverCardTrigger><HoverCardContent align="end" className="w-80 p-2"><p className="px-2 py-1 text-xs font-semibold">Linked outline agreements</p><div className="divide-y">{linked.map(agreement => <Link key={agreement.id} to="/outline-agreements/$id" params={{ id: agreement.id }} className="block rounded-sm px-2 py-2 hover:bg-muted/60"><span className="flex items-center justify-between gap-3 text-xs"><span className="font-medium">{agreement.id}</span><Tag appearance="outline" size="small" tone={outlineStatusTone(oaStatus(agreement))}>{oaStatus(agreement)}</Tag></span><span className="mt-0.5 block truncate text-xs text-muted-foreground">{agreement.description}</span><span className="mt-1 block text-[11px] tabular-nums">{fmtMoney(released(agreement))} released / {fmtMoney(agreement.targetValue)}</span></Link>)}</div></HoverCardContent></HoverCard>; } },
        { id: "actions", header: "Actions", locked: true, fixedRight: true, headerMenu: false, className: "w-40 min-w-40", cell: (c: Row) => repositoryActions(c) },
      ]} />
      <Sheet open={filtersOpen} onOpenChange={(open) => { if (open) setTimelineFilterDraft(timelineFilter); setFiltersOpen(open); }}><SheetContent side="right" className="w-full overflow-y-auto sm:max-w-md"><SheetHeader className="pr-8"><SheetTitle>Filters</SheetTitle><SheetDescription>Filter contracts by category, zone and agreement term.</SheetDescription></SheetHeader><div className="mt-6 space-y-5"><TreeMultiSelect label="Category & subcategory" emptyLabel="All categories" groups={CONTRACT_CATEGORY_GROUPS} value={categorySelection} onApply={setCategorySelection}/><TreeMultiSelect label="Zone & country" emptyLabel="All zones" groups={CONTRACT_ZONE_GROUPS} value={zoneSelection} onApply={setZoneSelection}/>
        <fieldset className="space-y-3 border-t pt-4"><legend className="mb-1 text-sm font-medium">Contract dates and duration</legend><p className="text-xs text-muted-foreground">Combine start and end date ranges with the overall contract term.</p><ContractTimelineFilterFields value={timelineFilterDraft} onChange={setTimelineFilterDraft}/><p className="text-xs text-muted-foreground">Use date ranges for known dates, or choose an upcoming expiry window to plan renewals and notice periods.</p></fieldset>
        <label className="grid gap-1.5 text-sm font-medium">Contract type<NativeSelect aria-label="Filter by contract type" value={contractTypeFilter} onChange={event => setContractTypeFilter(event.target.value as ContractType | "All")}><option value="All">All contract types</option>{CONTRACT_TYPES.map(type => <option key={type} value={type}>{type}</option>)}</NativeSelect></label>
        <div className="flex items-center justify-between gap-3 border-t pt-4"><Button type="button" variant="ghost" onClick={()=>{setQuery('');setCategorySelection([]);setZoneSelection([]);setContractTypeFilter('All');setQuick('All');setTimelineFilter(EMPTY_TIMELINE_FILTER);setTimelineFilterDraft(EMPTY_TIMELINE_FILTER);setFilterResetKey(key=>key+1);}}>Reset filters</Button><Button type="button" onClick={()=>applyTimelineFilters()}>Apply filters</Button></div></div></SheetContent></Sheet>
      <Sheet open={previewId !== null} onOpenChange={(open) => { if (!open) setPreviewId(null); }}>
        <SheetContent side="right" className="w-full gap-0 overflow-y-auto p-0 sm:max-w-2xl">
          {previewId && (() => {
            const row = rows.find((item) => item.id === previewId);
            if (!row) return null;
            const status = workflowStatusFor(row);
            const hasWorkflowPreview = status === "On DAG" || status === "On Signature" || status === "On Draft" && Boolean(row.draft);
            return hasWorkflowPreview
              ? <RepositoryWorkflowPreview key={row.id} row={row} status={status as "On Draft" | "On DAG" | "On Signature"} />
              : <RepositoryPreview key={row.id} row={row} expired={status === "Expired"} canRenew={canAct(persona, "draft.edit")} />;
          })()}
        </SheetContent>
      </Sheet>
      <Sheet open={profileTarget !== null} onOpenChange={(open) => { if (!open) setProfileTarget(null); }}>
        <SheetContent side="right" className="w-full overflow-y-auto sm:max-w-xl">
          {profileTarget?.type === "supplier" && (() => {
            const supplierProfileName = profileTarget.name;
            const supplierContracts = rows.filter((row) => row.supplier === supplierProfileName);
            const activeContracts = supplierContracts.filter((row) => ["Active", "Renewal"].includes(row.stage));
            const profile = SUPPLIER_PROFILES.find((item) => item.name === supplierProfileName);
            const relationship = ctx.supplierRelationships.find((item) => item.id === profile?.id);
            const categories = [...new Set(supplierContracts.map((row) => row.category).filter(Boolean))];
            return <div className="space-y-6 pt-4">
              <SheetHeader className="p-0 pr-8"><div className="flex items-center gap-3"><IdentityAvatar name={supplierProfileName} size="large" showName={false} /><div className="min-w-0"><SheetTitle className="truncate text-left">{supplierProfileName}</SheetTitle><SheetDescription className="mt-1 text-left">Supplier profile</SheetDescription></div></div></SheetHeader>
              <div><span className={`inline-flex items-center gap-2 rounded-full border px-2.5 py-1 text-xs font-medium ${relationship?.status === "Under review" ? "border-primary/25 bg-primary-soft text-primary" : relationship?.status === "On hold" ? "border-destructive/25 bg-destructive/5 text-destructive" : "border-favorable/25 bg-favorable-soft text-favorable"}`}><span className="size-1.5 rounded-full bg-current" />{relationship?.status ?? "Active"}</span></div>
              <div className="grid grid-cols-2 gap-3"><div className="rounded-sm border bg-muted/20 p-3"><p className="text-xs text-muted-foreground">Contracts</p><p className="mt-1 text-xl font-semibold tabular-nums">{supplierContracts.length}</p></div><div className="rounded-sm border bg-muted/20 p-3"><p className="text-xs text-muted-foreground">Active commitment</p><p className="mt-1 text-xl font-semibold tabular-nums">{fmtMoney(activeContracts.reduce((sum, row) => sum + row.value, 0))}</p></div></div>
              <section><h3 className="mb-2 text-sm font-semibold">Contract categories</h3><div className="flex flex-wrap gap-2">{categories.length ? categories.map((category) => <Pill key={category}>{category}</Pill>) : <p className="text-sm text-muted-foreground">No category data recorded.</p>}</div></section>
               <section><div className="mb-2 flex items-center justify-between gap-2"><h3 className="text-sm font-semibold">Contracts with this supplier</h3><span className="text-xs text-muted-foreground">{supplierContracts.length}</span></div><div className="divide-y rounded-sm border">{supplierContracts.length ? supplierContracts.map((contract) => <button key={contract.id} type="button" onClick={() => { setProfileTarget(null); openPreview(contract.id); }} className="flex w-full items-center justify-between gap-3 p-3 text-left transition-colors hover:bg-muted/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"><span className="min-w-0"><span className="block truncate text-sm font-medium">{contract.title}</span><span className="mt-1 block text-xs text-muted-foreground">{contract.id} · {contract.category || contract.type}</span></span><span className="shrink-0 text-right"><span className="block text-xs font-medium">{fmtMoney(contract.value)}</span><span className="mt-1 block text-[11px] text-muted-foreground">{contract.workflowStatus}</span></span></button>) : <p className="p-4 text-sm text-muted-foreground">No contracts found.</p>}</div></section>
              {profile && <p className="text-xs text-muted-foreground">Supplier ID {profile.id}{relationship?.owner ? ` · Relationship owner ${relationship.owner}` : ""}</p>}
            </div>;
          })()}
          {profileTarget?.type === "owner" && (() => {
            const ownerName = profileTarget.name;
            const ownerContracts = rows.filter((row) => row.owner === ownerName);
            const ownerContractIds = new Set(ownerContracts.map((row) => row.id));
            const pendingApprovals = approvals.flatMap((approval) => {
              const reviewer = approval.reviewers.find((item) => item.who === ownerName && item.status === "Pending");
              return reviewer ? [{ approval, reviewer }] : [];
            });
            const ownerPackets = signaturePackets.filter((packet) => ownerContractIds.has(packet.contractId) && packet.status !== "Voided");
            const role = ownerName === "S. Kim" ? "Legal counsel" : "Contract owner";
            const email = `${ownerName.toLowerCase().replace(/\./g, "").trim().replace(/\s+/g, ".")}@connect.example`;
            return <div className="space-y-6 pt-4">
              <SheetHeader className="p-0 pr-8"><div className="flex items-center gap-3"><IdentityAvatar name={ownerName} size="large" showName={false} /><div className="min-w-0"><SheetTitle className="truncate text-left">{ownerName}</SheetTitle><SheetDescription className="mt-1 text-left">Owner profile · demo contact</SheetDescription></div></div></SheetHeader>
              <section className="grid gap-3 sm:grid-cols-2"><div className="rounded-sm border bg-muted/20 p-3"><p className="text-xs text-muted-foreground">Role</p><p className="mt-1 text-sm font-medium">{role}</p></div><div className="min-w-0 rounded-sm border bg-muted/20 p-3"><p className="text-xs text-muted-foreground">Email · demo</p><a className="mt-1 block truncate text-sm font-medium text-primary hover:underline" href={`mailto:${email}`}>{email}</a></div></section>
              <div className="grid grid-cols-3 gap-2"><div className="rounded-sm border bg-muted/20 p-3"><p className="text-xs text-muted-foreground">Contracts</p><p className="mt-1 text-xl font-semibold tabular-nums">{ownerContracts.length}</p></div><div className="rounded-sm border bg-muted/20 p-3"><p className="text-xs text-muted-foreground">Pending approvals</p><p className="mt-1 text-xl font-semibold tabular-nums">{pendingApprovals.length}</p></div><div className="rounded-sm border bg-muted/20 p-3"><p className="text-xs text-muted-foreground">Signature packets</p><p className="mt-1 text-xl font-semibold tabular-nums">{ownerPackets.length}</p></div></div>
              <section><div className="mb-2 flex items-center justify-between gap-2"><h3 className="text-sm font-semibold">Contracts owned</h3><span className="text-xs text-muted-foreground">{ownerContracts.length}</span></div><div className="divide-y rounded-sm border">{ownerContracts.length ? ownerContracts.map((contract) => <button key={contract.id} type="button" onClick={() => { setProfileTarget(null); openPreview(contract.id); }} className="flex w-full items-center justify-between gap-3 p-3 text-left transition-colors hover:bg-muted/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"><span className="min-w-0"><span className="block truncate text-sm font-medium">{contract.title}</span><span className="mt-1 block text-xs text-muted-foreground">{contract.id} · {contract.supplier}</span></span><span className="shrink-0 text-right text-xs text-muted-foreground">{contract.workflowStatus}</span></button>) : <p className="p-4 text-sm text-muted-foreground">No owned contracts found.</p>}</div></section>
              <section><h3 className="mb-2 text-sm font-semibold">Pending approvals</h3><div className="divide-y rounded-sm border">{pendingApprovals.length ? pendingApprovals.map(({ approval, reviewer }) => <button key={`${approval.id}-${reviewer.role}`} type="button" onClick={() => { setProfileTarget(null); openPreview(approval.id); }} className="flex w-full items-center justify-between gap-3 p-3 text-left transition-colors hover:bg-muted/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"><span className="min-w-0"><span className="block truncate text-sm font-medium">{approval.title}</span><span className="mt-1 block text-xs text-muted-foreground">{approval.id} · {reviewer.role}</span></span><span className="shrink-0 text-xs text-muted-foreground">Pending</span></button>) : <p className="p-4 text-sm text-muted-foreground">No pending approvals assigned.</p>}</div></section>
              <section><div className="mb-2 flex items-center justify-between gap-2"><h3 className="text-sm font-semibold">Signatures</h3><span className="text-xs text-muted-foreground">{ownerPackets.length}</span></div><div className="divide-y rounded-sm border">{ownerPackets.length ? ownerPackets.map((packet) => <button key={packet.id} type="button" onClick={() => { setProfileTarget(null); openPreview(packet.contractId); }} className="flex w-full items-center justify-between gap-3 p-3 text-left transition-colors hover:bg-muted/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"><span className="min-w-0"><span className="block truncate text-sm font-medium">{packet.title}</span><span className="mt-1 block truncate text-xs text-muted-foreground">{packet.id} · {packet.signers.filter((signer) => signer.status === "Signed").length}/{packet.signers.length} signed</span><span className="mt-1 block text-xs text-muted-foreground">{packet.signers.map((signer) => `${signer.side}: ${signer.name} · ${signer.status}`).join(" · ")}</span></span><span className="shrink-0 text-xs text-muted-foreground">{packet.status}</span></button>) : <p className="p-4 text-sm text-muted-foreground">No signature packets for owned contracts.</p>}</div></section>
              <p className="text-xs text-muted-foreground">Profile details are illustrative demo data. Signature and approval statuses reflect the current session.</p>
            </div>;
          })()}
        </SheetContent>
      </Sheet>
      {confirm}
      </div>
    </>
  );
}

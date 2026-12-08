// Contracts Process Center items are derived from provider session state.
import {
  BUYER_POLICY, CONTRACTS, isExecuted, renewalNotice,
  type ApprovalRecord, type DemoRequest, type LibraryClause, type SignaturePacket,
} from "@/data/contracts";
import type { PriceSheetEdition } from "@/lib/price-sheets";
import type { SpendTask } from "@/lib/spend-risk";
import { canAct, type Persona } from "@/lib/personas";
import type { RouteTarget } from "@/lib/notifications";

export const PROCESS_MODULES = ["Contracts"] as const;
export type ProcessModule = "Contracts";

export interface ProcessAction { id: string; label: string; variant: "primary" | "secondary" | "destructive"; needsReason?: boolean }
export type ProcessLink = { target: RouteTarget; contractId?: string | undefined } | { to: string };

export interface ProcessItem {
  id: string;
  module: ProcessModule;
  kind: string;
  title: string;
  body: string;
  at: string;
  tone: "unfavorable" | "primary" | "neutral";
  /** Buttons the current viewer may press; empty means someone else must act. */
  actions: ProcessAction[];
  waitingOn?: string | undefined;
  link: ProcessLink;
}

export interface ProcessOutcome { label: string; at: string }
export type ProcessLog = Record<string, ProcessOutcome>;

const A = {
  approve: { id: "approve", label: "Approve", variant: "primary" },
  sendBack: { id: "return", label: "Send back", variant: "secondary", needsReason: true },
  reject: { id: "reject", label: "Reject", variant: "destructive", needsReason: true },
  snooze: { id: "snooze", label: "Snooze 7 days", variant: "secondary" },
  dismiss: { id: "dismiss", label: "Dismiss", variant: "secondary" },
} satisfies Record<string, ProcessAction>;

const when = (allowed: boolean, ...actions: ProcessAction[]) => (allowed ? actions : []);

export interface ContractsState {
  approvals: ApprovalRecord[];
  signaturePackets: SignaturePacket[];
  obligations: import("@/data/contracts").ObligationRecord[];
  requests: DemoRequest[];
  library: LibraryClause[];
  editions: PriceSheetEdition[];
  spendTasks: SpendTask[];
}

/** Reviewer role a persona answers for on an approval (Buyer may act for any pending step in this demo). */
export function approvalRoleFor(persona: Persona, record: ApprovalRecord): string | undefined {
  const pending = record.reviewers.filter((r) => r.status === "Pending");
  if (persona === "Buyer") return pending[0]?.role;
  if (persona === "Legal") return pending.find((r) => /legal/i.test(r.role))?.role;
  return undefined;
}

export function contractProcessItems(s: ContractsState, persona: Persona, asOf: string): ProcessItem[] {
  const out: ProcessItem[] = [];
  const at = `${asOf}T08:00:00Z`;

  for (const a of s.approvals.filter((x) => x.status === "In review")) {
    const role = approvalRoleFor(persona, a);
    const pending = a.reviewers.filter((r) => r.status === "Pending").map((r) => r.role);
    out.push({
      id: `C-APR-${a.id}`, module: "Contracts", kind: "Approval", tone: "primary", at,
      title: `Approval waiting · ${a.title}`,
      body: `${pending.join(" · ") || "All steps"} pending · version ${a.version} · ${a.supplier}`,
      actions: when(!!role && canAct(persona, "approval.decide"), { ...A.approve, label: role ? `Approve as ${role}` : "Approve" }, A.sendBack),
      waitingOn: pending[0], link: { target: "execution", contractId: a.id },
    });
  }

  for (const p of s.signaturePackets.filter((x) => x.status === "Awaiting signatures")) {
    const pending = p.signers.filter((x) => x.status !== "Signed");
    out.push({
      id: `C-SIG-${p.id}`, module: "Contracts", kind: "Signature", tone: "primary", at,
      title: `Signature pending · ${p.title}`,
      body: `${pending.map((x) => `${x.name} (${x.side})`).join(" · ") || "Signers"} still to sign`,
      actions: when(canAct(persona, "signature.manage") && pending.length > 0, { id: "remind", label: "Remind signers", variant: "primary" }),
      waitingOn: pending[0]?.name, link: { target: "execution", contractId: p.contractId },
    });
  }

  for (const c of CONTRACTS.filter((x) => x.autoRenew && isExecuted(x) && renewalNotice(x).days >= 0 && renewalNotice(x).days <= BUYER_POLICY.renewalAlertDays)) {
    out.push({
      id: `C-REN-${c.id}`, module: "Contracts", kind: "Renewal", tone: "unfavorable", at,
      title: `Notice deadline · ${c.title}`,
      body: `${renewalNotice(c).days} days left · notice by ${renewalNotice(c).date} · auto-renewal on`,
      actions: when(canAct(persona, "renewal.decide"), A.snooze),
      waitingOn: "Buyer", link: { target: "renewals", contractId: c.id },
    });
  }

  for (const r of s.requests.filter((x) => x.status === "New" || x.status === "Triage")) {
    const canDecide = canAct(persona, "request.decide");
    out.push({
      id: `C-REQ-${r.id}`, module: "Contracts", kind: "Request", tone: "primary", at,
      title: `${r.status === "New" ? "Intake to triage" : "Intake in triage"} · ${r.title}`,
      body: `${r.requester} · ${r.supplier} · USD ${Number(r.value || 0).toLocaleString("en-US")}`,
      actions: r.status === "New" ? when(canDecide, { id: "triage", label: "Start triage", variant: "primary" }) : when(canDecide, A.reject),
      waitingOn: "Buyer", link: { target: "requests" },
    });
  }

  for (const c of s.library.filter((x) => x.status === "Proposed")) {
    out.push({
      id: `C-CLA-${c.id}`, module: "Contracts", kind: "Clause proposal", tone: "primary", at,
      title: `Clause proposed · ${c.name}`,
      body: `By ${c.owner} for the shared library`,
      actions: when(canAct(persona, "clause.approve"), { ...A.approve, label: "Approve for everyone" }, A.reject),
      waitingOn: "Legal", link: { target: "clauses" },
    });
  }

  for (const e of s.editions.filter((x) => x.status === "Submitted")) {
    out.push({
      id: `C-PSE-${e.id}`, module: "Contracts", kind: "Price sheet", tone: "primary", at: e.submittedAt ? `${e.submittedAt.slice(0, 10)}T08:00:00Z` : at,
      title: `Price Sheet edition v${e.version} submitted`,
      body: `${e.contractId} · ${e.lines.length} lines · by ${e.author}`,
      actions: when(canAct(persona, "priceSheet.approve"), { ...A.approve, label: "Approve and apply" }, A.reject),
      waitingOn: "Buyer", link: { target: "prices", contractId: e.contractId },
    });
  }

  for (const t of s.spendTasks.filter((x) => x.status === "Open")) {
    out.push({
      id: `C-SPD-${t.id}`, module: "Contracts", kind: "Uncovered spend", tone: "unfavorable", at,
      title: `Spend without contract · ${t.supplier}`,
      body: `USD ${Math.round(t.amount).toLocaleString("en-US")} with no current commercial contract`,
      actions: when(persona === "Buyer", { id: "spend-request", label: "Create contract request", variant: "primary" }, A.dismiss),
      waitingOn: "Buyer", link: { target: "requests" },
    });
  }
  return out;
}

/* ---------- Grouping ---------- */
export type ProcessGroup = "Needs action" | "Waiting on others" | "Done";
export function groupOf(item: ProcessItem, log: ProcessLog): ProcessGroup {
  if (log[item.id]) return "Done";
  return item.actions.length ? "Needs action" : "Waiting on others";
}
export interface ProcessFilter { module: ProcessModule | "All"; group: ProcessGroup | "All"; query: string }
export function filterProcess(items: ProcessItem[], log: ProcessLog, f: ProcessFilter): ProcessItem[] {
  const q = f.query.trim().toLowerCase();
  return items.filter((i) => (f.module === "All" || i.module === f.module) && (f.group === "All" || groupOf(i, log) === f.group) && (!q || `${i.title} ${i.body}`.toLowerCase().includes(q)))
    .sort((a, b) => Date.parse(b.at) - Date.parse(a.at));
}
export const needsActionCount = (items: ProcessItem[], log: ProcessLog) => items.filter((i) => groupOf(i, log) === "Needs action").length;

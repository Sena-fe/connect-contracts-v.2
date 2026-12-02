import type { NotificationKind } from "@/lib/notifications";
import { NAV_GROUPS, OBLIGATION_TABS, entryMatches, type NavGroup } from "@/lib/navigation";
import { Home, FileText, BookOpen, ListChecks, Tags, PenTool, CheckSquare, ScrollText } from "lucide-react";

export const PERSONAS = ["Buyer", "Legal", "Ops", "Supplier"] as const;
export type Persona = (typeof PERSONAS)[number];

type Spec = { description: string; home: string; allowed: string[]; notifications: NotificationKind[] | "all" };

/** Demo-only views: which pages each persona can open. Not real permissions. */
export const PERSONA_SPECS: Record<Persona, Spec> = {
  Buyer: { description: "Full procurement view of the contract journey", home: "Requests, drafts, approvals and portfolio", allowed: ["*"], notifications: "all" },
  Legal: {
    description: "Propose changes, return to Procurement and validate contracts",
    home: "Contracts sent to Legal, redlines and approvals waiting on you",
    allowed: ["/", "/contract-creation", "/authoring", "/clauses", "/templates", "/negotiation", "/approvals-signature", "/approvals", "/signature", "/my-contracts", "/manage", "/repository", "/outline-agreements", "/close-out", "/amendments", "/governance", "/playbooks", "/notifications", "/help"],
    notifications: ["Approval", "Signature", "System"],
  },
  Ops: {
    description: "Upload price sheets, track obligations and supplier performance",
    home: "Obligations due, renewal notices and price sheet due dates",
    allowed: ["/", "/requests", "/obligations", "/renewals", "/price-sheet", "/outline-agreements", "/consumption", "/compliance", "/suppliers", "/supplier-performance", "/repository", "/close-out", "/notifications", "/help"],
    notifications: ["Obligation", "Renewal", "Price sheet", "Outline agreement", "Request", "System"],
  },
  Supplier: {
    description: "External supplier view: contract reviews, signatures and obligations",
    home: "Your contract reviews, signature requests and obligations to evidence",
    allowed: ["/", "/supplier-review", "/negotiation", "/signature", "/my-contracts", "/manage", "/repository", "/close-out", "/price-sheet", "/outline-agreements", "/obligations", "/consumption", "/notifications", "/help"],
    notifications: ["Signature", "Obligation", "Price sheet"],
  },
};

export function canSee(persona: Persona, path: string) {
  const a = PERSONA_SPECS[persona].allowed;
  return a.includes("*") || a.some((to) => entryMatches(path, to));
}

const g = (label: string, description: string, icon: NavGroup["icon"], to: string): NavGroup => ({ label, description, icon, entries: [{ label, description, to: to as never }] });

/** Each non-Buyer persona gets a short menu named by its own jobs. */
const PERSONA_NAV: Record<Exclude<Persona, "Buyer">, NavGroup[]> = {
  Legal: [g("My work", "Contracts waiting on Legal", Home, "/"), g("Contracts", "All contracts", FileText, "/repository"), g("Templates", "Configure contract templates", BookOpen, "/templates"), g("Clause library", "Approve clause wording", BookOpen, "/clauses")],
  Ops: [g("My work", "Deadlines waiting on you", Home, "/"), { ...g("Obligations & consumption", "Evidence, due dates and consumption", ListChecks, "/obligations"), tabs: OBLIGATION_TABS }, g("Price sheets", "Upload and maintain prices", Tags, "/price-sheet"), g("Outline agreements", "OLAs, releases and consumption", ScrollText, "/outline-agreements")],
  Supplier: [g("My work", "Waiting on your organisation", Home, "/"), g("Supplier reviews", "Review shared contracts and comment", FileText, "/supplier-review/C-1001"), g("Signatures", "Your signature requests", CheckSquare, "/signature"), g("My contracts", "Agreements and obligations", FileText, "/my-contracts"), g("Outline agreements", "Your agreements and purchase orders", Tags, "/outline-agreements")],
};

/** Menu for the persona: Buyer gets the full journey, others a job-named menu. */
export function navForPersona(persona: Persona): NavGroup[] {
  if (persona !== "Buyer") return PERSONA_NAV[persona];
  return NAV_GROUPS;
}

/** Page each notification target opens, so alerts never lead outside the persona's view. */
export const TARGET_PATH: Record<string, string> = { contract: "/repository", repository: "/repository", requests: "/requests", creation: "/contract-creation", execution: "/approvals-signature", manage: "/manage", obligations: "/obligations", renewals: "/renewals", prices: "/price-sheet", suppliers: "/suppliers", governance: "/governance", clauses: "/clauses", outline: "/outline-agreements", notifications: "/notifications", help: "/help" };
export function notificationsForPersona<T extends { kind: NotificationKind; target?: string; taskId?: string }>(persona: Persona, list: T[]) {
  const k = PERSONA_SPECS[persona].notifications;
  const opens = (n: T) => {
    if (!n.target) return true;
    if (n.target === "execution") return canSee(persona, "/approvals-signature") || canSee(persona, "/signature");
    return canSee(persona, TARGET_PATH[n.target] ?? "/");
  };
  return list.filter((n) => (!n.taskId || persona === 'Buyer') && (k === "all" || k.includes(n.kind)) && opens(n));
}

/** Demo supplier organisation the Supplier persona represents. */
export const DEFAULT_SUPPLIER_ORG = "Wayne Packaging";
/** Live binding: the supplier company the Supplier persona currently acts as (demo only). */
export let SUPPLIER_ORG = DEFAULT_SUPPLIER_ORG;
export function setSupplierOrgValue(name: string) { SUPPLIER_ORG = name || DEFAULT_SUPPLIER_ORG; }

export type PersonaAction =
  | "request.create" | "request.decide" | "draft.edit" | "draft.sendLegal" | "draft.validateLegal" | "draft.sendSupplier"
  | "approval.decide" | "approval.resubmit" | "signature.manage" | "signature.signCompany" | "signature.signSupplier"
  | "supplier.edit" | "supplier.create" | "draft.returnProcurement" | "priceSheet.upload"
  | "priceSheet.edit" | "priceSheet.submit" | "priceSheet.approve" | "obligation.complete" | "obligation.submitEvidence" | "renewal.decide" | "amendment.activate" | "amendment.approve" | "clause.edit" | "clause.approve" | "oa.manage" | "oa.release";

const ACTIONS: Record<Persona, PersonaAction[] | "all"> = {
  Buyer: "all",
  Legal: ["draft.edit", "draft.validateLegal", "draft.returnProcurement", "approval.decide", "signature.signCompany", "clause.edit", "clause.approve", "amendment.approve"],
  Ops: ["oa.release", "request.create", "supplier.edit", "priceSheet.upload", "priceSheet.submit", "obligation.complete", "obligation.submitEvidence"],
  Supplier: ["signature.signSupplier", "obligation.submitEvidence", "priceSheet.submit"],
};

/** Demo-only: which buttons a persona sees. Not a security permission. */
export function canAct(persona: Persona, action: PersonaAction) {
  const a = ACTIONS[persona];
  return a === "all" || a.includes(action);
}

/** Only rows relevant to the persona's perspective (Supplier sees its own organisation). */
export function rowsForPersona<T extends { supplier: string }>(persona: Persona, rows: T[]) {
  return persona === "Supplier" ? rows.filter((r) => r.supplier === SUPPLIER_ORG) : rows;
}

/** Supplier sees shared agreements, never internal authoring or approval queues. */
export function supplierSharedContracts<T extends { supplier: string; stage: string }>(rows: T[]) {
  return rowsForPersona('Supplier', rows).filter(r => !['Authoring', 'Approval'].includes(r.stage));
}

const perspectives = (): Record<Exclude<Persona, "Buyer">, [string, string][]> => ({
  Legal: [["/contract-creation", "Propose changes, return to Procurement or validate the submitted version."], ["/authoring", "Propose changes, return to Procurement or validate the submitted version."], ["/approvals", "Record the Legal review decision; signature setup stays with the Buyer."], ["/signature", "Sign as the company signatory when the packet reaches you."], ["/approvals-signature", "Record Legal decisions and company signatures."], ["/", "Contracts waiting on Legal."]],
  Ops: [["/requests", "Raise new requests; triage and approvals stay with the Buyer."], ["/suppliers", "Keep supplier details current and follow performance."], ["/obligations", "Track obligations, evidence and due dates."], ["/renewals", "Watch notice dates and flag renewals."], ["/price-sheet", "Upload price sheets and follow validity and due dates."], ["/", "Operational deadlines across the portfolio."]],
  Supplier: [["/supplier-review", `Review shared contracts as ${SUPPLIER_ORG}.`], ["/signature", `Sign as ${SUPPLIER_ORG} — company-side actions are hidden.`], ["/", `Your work as ${SUPPLIER_ORG}.`], ["", `You only see ${SUPPLIER_ORG} contracts and records.`]],
});

export function perspectiveFor(persona: Persona, path: string) {
  if (persona === "Buyer") return null;
  const list = perspectives()[persona];
  return (list.find(([to]) => to && (to === "/" ? path === "/" : path.startsWith(to))) ?? list.find(([to]) => to === "") ?? [null, `Read-only ${persona} view: actions outside your role are hidden.`])[1];
}

/** Home focus per persona: which alert and deadline kinds appear, and whether portfolio views show. */
export const HOME_FOCUS: Record<Persona, { alerts: string[] | "all"; deadlines: string[] | "all"; portfolio: boolean }> = {
  Buyer: { alerts: "all", deadlines: "all", portfolio: true },
  Legal: { alerts: ["Negotiation", "Approval", "Signature", "Privacy"], deadlines: [], portfolio: false },
  Ops: { alerts: ["Obligation", "Renewal", "Material price", "Intake"], deadlines: ["Obligation", "Renewal", "Request"], portfolio: true },
  Supplier: { alerts: ["Negotiation", "Signature", "Obligation"], deadlines: ["Obligation"], portfolio: false },
};
export function homeForPersona<A extends { kind: string; supplier: string; contractId: string }, D extends { kind: string; contractId: string }>(persona: Persona, alerts: A[], deadlines: D[], supplierOf: (contractId: string) => string | undefined) {
  const f = HOME_FOCUS[persona];
  const own = (id: string) => persona !== "Supplier" || supplierOf(id) === SUPPLIER_ORG;
  return {
    alerts: alerts.filter((a) => (f.alerts === "all" || f.alerts.includes(a.kind)) && (persona !== "Supplier" || a.supplier === SUPPLIER_ORG)),
    deadlines: deadlines.filter((d) => (f.deadlines === "all" || f.deadlines.includes(d.kind)) && own(d.contractId)),
  };
}

import { CONTRACTS, SUPPLIERS, daysUntil, fmtMoney, isCommercial, type Contract } from "@/data/contracts";

export type ModuleRow = { id: string; status: string; contractId?: string; cells: Record<string, string>; log?: string[] };
export type ModuleDef = {
  path: string;
  group: string;
  title: string;
  description: string;
  columns: { key: string; label: string }[];
  actions: string[];
  rows: () => ModuleRow[];
  mode?: "search" | "import";
};

const ME = "L. Coelho";
const pct = (n: number) => `${Math.round(n)}%`;
const cols = (...l: string[]) => l.map((label) => ({ key: label, label }));
const commercial = CONTRACTS.filter((c) => isCommercial(c.type));
const active = (c: Contract) => c.stage === "Active" || c.stage === "Renewal";

/** Realized spend versus contracted value. */
export function consumption(c: Pick<Contract, "value" | "invoiced">) {
  const utilization = c.value ? (c.invoiced / c.value) * 100 : 0;
  const status = utilization > 100 ? "Over-consumed" : utilization >= 80 ? "On track" : "Under-consumed";
  return { utilization, remaining: c.value - c.invoiced, leakage: Math.max(0, c.invoiced - c.value), status };
}

export type Adjustment = { id: string; contractId: string; current: number; percent: number; status: "Pending" | "Approved" | "Rejected"; newValue: number | null };

/** Approving applies the indexation to the value; rejecting keeps it. Only pending requests change. */
export function decideAdjustment(a: Adjustment, decision: "Approved" | "Rejected"): Adjustment {
  if (a.status !== "Pending") return a;
  return { ...a, status: decision, newValue: decision === "Approved" ? Math.round(a.current * (1 + a.percent / 100)) : a.current };
}

const basic = (c: Contract): Record<string, string> => ({ Contract: c.title, Supplier: c.supplier, Value: fmtMoney(c.value) });

export const MODULES: Record<string, ModuleDef> = {
  "my-tasks": { path: "/my-tasks", group: "Home", title: "My Tasks", description: "Actions assigned to me across the lifecycle.", columns: cols("Task", "Contract", "Due"), actions: ["Done", "Snooze"],
    rows: () => CONTRACTS.filter((c) => c.owner === ME && !["Active", "Expired"].includes(c.stage)).map((c) => ({ id: `T-${c.id}`, contractId: c.id, status: "Open", cells: { Task: `Advance ${c.stage.toLowerCase()} step`, Contract: c.title, Due: c.end } })) },
  "my-requests": { path: "/my-requests", group: "Home", title: "My Requests", description: "Contract requests I've initiated and their current stage.", columns: cols("Contract", "Supplier", "Stage", "Value"), actions: ["Withdraw"],
    rows: () => CONTRACTS.filter((c) => c.requester === ME).map((c) => ({ id: `R-${c.id}`, contractId: c.id, status: c.stage, cells: { ...basic(c), Stage: c.stage } })) },
  "my-drafts": { path: "/my-drafts", group: "My Contracts", title: "My Drafts & In Progress", description: "Contracts under development that I own.", columns: cols("Contract", "Supplier", "Stage", "Value"), actions: [],
    rows: () => CONTRACTS.filter((c) => ["Authoring", "Negotiation", "Approval", "Signature"].includes(c.stage)).map((c) => ({ id: c.id, contractId: c.id, status: c.stage, cells: { ...basic(c), Stage: c.stage } })) },
  expiring: { path: "/expiring", group: "My Contracts", title: "Expiring & Renewing", description: "Agreements ending within 180 days and their renewal decision.", columns: cols("Contract", "Supplier", "Ends", "Days left", "Auto-renew"), actions: ["Renew", "Renegotiate", "Exit"],
    rows: () => CONTRACTS.filter((c) => active(c) && daysUntil(c.end) <= 180).map((c) => ({ id: c.id, contractId: c.id, status: "Decision needed", cells: { ...basic(c), Ends: c.end, "Days left": String(daysUntil(c.end)), "Auto-renew": c.autoRenew ? "Yes" : "No" } })) },
  archived: { path: "/archived", group: "My Contracts", title: "Archived Contracts", description: "Expired and terminated agreements kept for reference.", columns: cols("Contract", "Supplier", "Ended", "Value"), actions: ["Restore"],
    rows: () => CONTRACTS.filter((c) => c.stage === "Expired").map((c) => ({ id: c.id, contractId: c.id, status: "Archived", cells: { ...basic(c), Ended: c.end } })) },
  search: { path: "/search", group: "Contract Repository", title: "Advanced Search & AI", description: "Search terms and clauses across every contract. Answers are simulated.", mode: "search", columns: cols("Contract", "Supplier", "Liability cap", "Governing law", "Payment"), actions: [],
    rows: () => CONTRACTS.map((c) => ({ id: c.id, contractId: c.id, status: c.stage, cells: { Contract: c.title, Supplier: c.supplier, "Liability cap": c.liabilityCap, "Governing law": c.law, Payment: `${c.paymentTerms} days` } })) },
  families: { path: "/families", group: "Contract Repository", title: "Contract Families", description: "Master agreements with their amendments, SOWs and appendices.", columns: cols("Family", "Agreement", "Type", "Relation"), actions: [],
    rows: () => CONTRACTS.filter((c) => c.parentId || CONTRACTS.some((x) => x.parentId === c.id)).map((c) => ({ id: c.id, contractId: c.id, status: c.stage, cells: { Family: c.parentId ?? c.id, Agreement: c.title, Type: c.type, Relation: c.parentId ? "Child" : "Master" } })) },
  import: { path: "/import", group: "Contract Repository", title: "Import & Digitize", description: "Upload legacy contracts; Connect extracts key terms (simulated).", mode: "import", columns: cols("File", "Supplier", "Extracted terms"), actions: ["Confirm", "Reject"],
    rows: () => [
      { id: "IMP-1", status: "Extracted", cells: { File: "Legacy_Logistics_2019.pdf", Supplier: "Not matched", "Extracted terms": "Term 36m · Net 60 · NY law" } },
      { id: "IMP-2", status: "Extracted", cells: { File: "Facilities_Service_2020.pdf", Supplier: at(SUPPLIERS, 3), "Extracted terms": "Term 24m · Net 45 · Cap 1x fees" } },
    ] },
  amendments: { path: "/amendments", group: "Contract Operations", title: "Amendments & Termination", description: "Changes and termination requests on active agreements.", columns: cols("Contract", "Supplier", "Change", "Value"), actions: ["Approve", "Reject"],
    rows: () => CONTRACTS.filter((c) => active(c) && c.amendments > 0).map((c, i) => ({ id: `A-${c.id}`, contractId: c.id, status: "Pending", cells: { ...basic(c), Change: i % 4 === 3 ? "Termination for convenience" : `Amendment #${c.amendments}` } })) },
  compliance: { path: "/compliance", group: "Contract Operations", title: "Compliance & Risk", description: "Deviations from policy, exceptions and exposure.", columns: cols("Contract", "Supplier", "Deviation", "Compliance"), actions: ["Accept exception", "Remediate"],
    rows: () => CONTRACTS.filter((c) => active(c) && (c.compliance < 80 || c.liabilityCap === "Uncapped" || (c.gdpr && !c.dpa))).map((c) => ({ id: `D-${c.id}`, contractId: c.id, status: "Open", cells: { ...basic(c), Deviation: c.liabilityCap === "Uncapped" ? "Uncapped liability" : c.gdpr && !c.dpa ? "Missing DPA" : "Low compliance", Compliance: pct(c.compliance) } })) },
  performance: { path: "/performance", group: "Contract Operations", title: "Performance & SLA", description: "Contracted service levels versus actual delivery.", columns: cols("Contract", "Supplier", "SLA target", "Actual"), actions: ["Raise claim"],
    rows: () => CONTRACTS.filter(active).map((c) => { const actual = 90 + c.compliance / 10; return { id: `S-${c.id}`, contractId: c.id, status: actual >= 98 ? "Met" : "Breached", cells: { ...basic(c), "SLA target": "98%", Actual: `${actual.toFixed(1)}%` } }; }) },
  "price-adjustments": { path: "/price-adjustments", group: "Commercial Management", title: "Price Adjustments", description: "Indexation and increase requests awaiting approval.", columns: cols("Contract", "Supplier", "Current", "Index", "New value"), actions: ["Approved", "Rejected"],
    rows: () => commercial.filter(active).slice(0, 10).map((c, i) => { const p = [2.5, 4, 6.8, 3.2][i % 4] ?? 3; return { id: `PA-${c.id}`, contractId: c.id, status: "Pending", cells: { Contract: c.title, Supplier: c.supplier, Current: fmtMoney(c.value), Index: `${i % 2 ? "CPI" : "PPI"} +${p}%`, "New value": fmtMoney(Math.round(c.value * (1 + p / 100))) } }; }) },
  commitments: { path: "/commitments", group: "Commercial Management", title: "Volume & Spend Commitments", description: "Minimum volumes, rebate tiers and discounts.", columns: cols("Contract", "Supplier", "Minimum", "Realized", "Rebate"), actions: [],
    rows: () => commercial.filter(active).map((c) => { const min = Math.round(c.value * 0.8); return { id: `V-${c.id}`, contractId: c.id, status: c.invoiced >= min ? "Met" : "At risk", cells: { Contract: c.title, Supplier: c.supplier, Minimum: fmtMoney(min), Realized: fmtMoney(c.invoiced), Rebate: c.invoiced >= c.value ? "2% tier reached" : "Not reached" } }; }) },
  consumption: { path: "/consumption", group: "Commercial Management", title: "Contract Consumption", description: "Realized spend versus contracted value.", columns: cols("Contract", "Supplier", "Contracted", "Invoiced", "Utilization"), actions: [],
    rows: () => commercial.filter(active).map((c) => { const k = consumption(c); return { id: `CS-${c.id}`, contractId: c.id, status: k.status, cells: { Contract: c.title, Supplier: c.supplier, Contracted: fmtMoney(c.value), Invoiced: fmtMoney(c.invoiced), Utilization: pct(k.utilization) } }; }) },
  opportunities: { path: "/opportunities", group: "Commercial Management", title: "Commercial Opportunities", description: "Leakage, savings and consolidation opportunities from contract data.", columns: cols("Opportunity", "Supplier", "Contract", "Amount"), actions: ["Pursue", "Dismiss"],
    rows: () => commercial.filter(active).flatMap((c) => { const k = consumption(c); if (k.leakage > 0) return [{ id: `OP-L-${c.id}`, contractId: c.id, status: "New", cells: { Opportunity: "Value leakage (invoiced above contract)", Supplier: c.supplier, Contract: c.title, Amount: fmtMoney(k.leakage) } }]; if (k.utilization < 80) return [{ id: `OP-U-${c.id}`, contractId: c.id, status: "New", cells: { Opportunity: "Under-utilized commitment", Supplier: c.supplier, Contract: c.title, Amount: fmtMoney(k.remaining) } }]; return []; }) },
  "supplier-collaboration": { path: "/supplier-collaboration", group: "Suppliers", title: "Supplier Collaboration", description: "Secure external review workspaces shared with suppliers.", columns: cols("Contract", "Supplier", "Shared with", "Round"), actions: ["Invite", "Close"],
    rows: () => CONTRACTS.filter((c) => c.stage === "Negotiation").map((c, i) => ({ id: `W-${c.id}`, contractId: c.id, status: "Open", cells: { Contract: c.title, Supplier: c.supplier, "Shared with": `legal@${c.supplier.toLowerCase().replace(/[^a-z]/g, "")}.com`, Round: String(1 + (i % 3)) } })) },
  "supplier-risk": { path: "/supplier-risk", group: "Suppliers", title: "Supplier Risk & Compliance", description: "Required documents and risk status per supplier.", columns: cols("Supplier", "Document", "Expires"), actions: ["Request update"],
    rows: () => SUPPLIERS.flatMap((s, i) => ["Insurance certificate", "ISO 9001", "Data protection (DPA)"].map((d, j) => ({ id: `SR-${i}-${j}`, status: (i + j) % 5 === 0 ? "Missing" : (i + j) % 3 === 0 ? "Expiring" : "Valid", cells: { Supplier: s, Document: d, Expires: (i + j) % 5 === 0 ? "—" : `2027-0${1 + ((i + j) % 9)}-15` } }))) },
  "supplier-performance": { path: "/supplier-performance", group: "Suppliers", title: "Supplier Performance", description: "KPIs, claims and issues by supplier.", columns: cols("Supplier", "Contracts", "Avg compliance", "Claims"), actions: ["Open issue"],
    rows: () => SUPPLIERS.map((s, i) => { const cs = CONTRACTS.filter((c) => c.supplier === s); const avg = cs.length ? cs.reduce((a, c) => a + c.compliance, 0) / cs.length : 0; return { id: `SP-${i}`, status: avg >= 80 ? "Good" : "Watch", cells: { Supplier: s, Contracts: String(cs.length), "Avg compliance": pct(avg), Claims: String(cs.filter((c) => c.compliance < 70).length) } }; }) },
  analytics: { path: "/analytics", group: "Insights & Administration", title: "Analytics & Reports", description: "Cycle time, compliance, coverage and value by contract type.", columns: cols("Type", "Contracts", "Value", "Avg compliance", "Active share"), actions: [],
    rows: () => [...new Set(CONTRACTS.map((c) => c.type))].map((t) => { const cs = CONTRACTS.filter((c) => c.type === t); return { id: `AN-${t}`, status: "Report", cells: { Type: t, Contracts: String(cs.length), Value: fmtMoney(cs.reduce((a, c) => a + c.value, 0)), "Avg compliance": pct(cs.reduce((a, c) => a + c.compliance, 0) / cs.length), "Active share": pct((cs.filter(active).length / cs.length) * 100) } }; }) },
  playbooks: { path: "/playbooks", group: "Insights & Administration", title: "Legal Playbooks", description: "Review policies and negotiation boundaries.", columns: cols("Topic", "Standard", "Fallback", "Never accept"), actions: ["Active", "Inactive"],
    rows: () => [["Liability cap", "1x annual fees", "2x annual fees", "Uncapped"], ["Payment terms", "Net 60", "Net 45", "Under Net 30"], ["Governing law", "Buyer jurisdiction", "Neutral jurisdiction", "Supplier-only jurisdiction"], ["Auto-renewal", "None", "12 months, 90 days notice", "Evergreen without notice"]].map(([a, b, c, d], i) => ({ id: `PB-${i}`, status: "Active", cells: { Topic: a ?? "", Standard: b ?? "", Fallback: c ?? "", "Never accept": d ?? "" } })) },
  "approval-matrix": { path: "/approval-matrix", group: "Insights & Administration", title: "Approval Matrix / DAG", description: "DAG roles are resolved from the selected reference rule and request inputs.", columns: cols("Rule", "Approvers", "Delegate"), actions: ["Active", "Inactive"],
    rows: () => [{ id: "AM-DAG", status: "Reference", cells: { Rule: "Category, spend, zone/country, Collaboration Model, payment terms and applicable answers", Approvers: "Resolved for each contract in Create", Delegate: "Not configured" } }] },
  "workflow-config": { path: "/workflow-config", group: "Insights & Administration", title: "Workflow Configuration", description: "Routing by contract type, zone and risk.", columns: cols("Contract type", "Zone", "Route"), actions: ["Active", "Inactive"],
    rows: () => [{ id: "WF-DAG", status: "Reference", cells: { "Contract type": "All contract types", Zone: "Selected in Contract Creation", Route: "DAG roles resolved from category, spend, zone/country, Collaboration Model and applicable conditions" } }] },
  access: { path: "/access", group: "Insights & Administration", title: "Access & Permissions", description: "Roles, data security and audit (display only).", columns: cols("Role", "Can", "Members"), actions: [],
    rows: () => [["Contract manager", "Create, edit, submit", "12"], ["Legal reviewer", "Review, approve clauses", "5"], ["DAG approver", "Review assigned rule-selected role", "Configured per user"], ["Viewer", "Read repository", "48"]].map(([a, b, c], i) => ({ id: `AC-${i}`, status: "Configured", cells: { Role: a ?? "", Can: b ?? "", Members: c ?? "" } })) },
  "ai-config": { path: "/ai-config", group: "Insights & Administration", title: "AI Configuration", description: "AI policies, evaluation and controls.", columns: cols("Capability", "Policy"), actions: ["Enabled", "Disabled"],
    rows: () => [["Clause risk scoring", "Human review required"], ["Term extraction on import", "Confidence ≥ 85% auto-fill"], ["Redline suggestions", "Playbook positions only"], ["Lifecycle review", "On explicit request"]].map(([a, b], i) => ({ id: `AI-${i}`, status: "Enabled", cells: { Capability: a ?? "", Policy: b ?? "" } })) },
  integrations: { path: "/integrations", group: "Insights & Administration", title: "Integrations & Master Data", description: "SAP, sourcing, supplier and signing connections (simulated).", columns: cols("System", "Purpose", "Last sync"), actions: ["Sync now"],
    rows: () => [["SAP S/4HANA", "Purchase orders & price conditions", "2 min ago"], ["SAP Ariba Sourcing", "Sourcing awards → requests", "1 h ago"], ["Supplier master", "Supplier IDs & risk", "15 min ago"], ["E-signature", "Signature packets", "5 min ago"]].map(([a, b, c], i) => ({ id: `IN-${i}`, status: "Connected", cells: { System: a ?? "", Purpose: b ?? "", "Last sync": c ?? "" } })) },
};

function at<T>(l: readonly T[], i: number): T { return l[i % l.length] as T; }

// Shared rules for tiered payment terms, per-step SLAs, richer price lines and personal clauses. Session-only demo helpers.
import type { LibraryClause, MaterialPrice, MaterialPriceRevision } from "@/data/contracts";
import type { JourneyKey } from "@/lib/contract-journey";

/* ---------- Tiered payment terms ---------- */
export type PaymentTierMode = "installments" | "early-payment";
export interface PaymentTier { label: string; percent: number; days: number }
export interface PaymentTiers { mode: PaymentTierMode; tiers: PaymentTier[] }

export const DEFAULT_TIERS: Record<PaymentTierMode, PaymentTier[]> = {
  installments: [{ label: "At signature", percent: 30, days: 0 }, { label: "At delivery", percent: 40, days: 30 }, { label: "After acceptance", percent: 30, days: 60 }],
  "early-payment": [{ label: "Early payment discount", percent: 2, days: 10 }, { label: "Standard terms", percent: 0, days: 60 }],
};

export function paymentTierErrors(p: PaymentTiers): string[] {
  const e: string[] = [];
  if (p.tiers.length < 2) e.push("Add at least two tiers.");
  if (p.tiers.some(t => !t.label.trim())) e.push("Name every tier.");
  if (p.tiers.some(t => !Number.isFinite(t.days) || t.days < 0)) e.push("Days must be zero or more.");
  if (p.mode === "installments") {
    const total = p.tiers.reduce((s, t) => s + t.percent, 0);
    if (p.tiers.some(t => t.percent <= 0)) e.push("Each instalment needs a share above 0%.");
    if (Math.round(total * 100) !== 10000) e.push(`Instalments must add up to 100% (now ${total}%).`);
    if (p.tiers.some((t, i) => i > 0 && t.days < p.tiers[i - 1]!.days)) e.push("Instalment days must not go backwards.");
  } else {
    if (p.tiers.some(t => t.percent < 0 || t.percent >= 100)) e.push("Discounts must be between 0% and 100%.");
    if (p.tiers.some((t, i) => i > 0 && t.days <= p.tiers[i - 1]!.days)) e.push("Each tier must allow more days than the one before.");
  }
  return e;
}

export function paymentTiersText(p: PaymentTiers): string {
  if (p.mode === "installments") return p.tiers.map(t => `${t.percent}% ${t.label.toLowerCase()}${t.days ? ` (net ${t.days} days)` : ""}`).join("; ");
  return p.tiers.map(t => t.percent > 0 ? `${t.percent}% discount if paid within ${t.days} days` : `otherwise net ${t.days} days`).join("; ");
}

/* ---------- SLA per process step ---------- */
export type SlaStep = Exclude<JourneyKey, "obligations" | "closed">;
export const SLA_STEPS: { key: SlaStep; label: string }[] = [
  { key: "request", label: "Request triage" }, { key: "draft", label: "Drafting" }, { key: "legal", label: "Legal review" },
  { key: "negotiation", label: "Supplier negotiation" }, { key: "approval", label: "Approval" }, { key: "signature", label: "Signature" },
];
export const DEFAULT_SLA: Record<SlaStep, number> = { request: 2, draft: 5, legal: 3, negotiation: 10, approval: 3, signature: 5 };
export type SlaState = "On track" | "At risk" | "Breached";

export function slaState(elapsedDays: number, targetDays: number): SlaState {
  if (elapsedDays > targetDays) return "Breached";
  if (elapsedDays >= targetDays * 0.8) return "At risk";
  return "On track";
}
export function daysBetween(from: string, to: string) {
  return Math.max(0, Math.floor((new Date(to.slice(0, 10)).getTime() - new Date(from.slice(0, 10)).getTime()) / 864e5));
}
export function slaTargetErrors(t: Record<SlaStep, number>): string[] {
  return SLA_STEPS.filter(s => !Number.isInteger(t[s.key]) || t[s.key] < 1 || t[s.key] > 90).map(s => `${s.label} target must be 1–90 days.`);
}

/* ---------- Price lines ---------- */
export interface PriceBreak { minQty: number; price: number }
export function priceForQty(base: number, breaks: PriceBreak[] = [], qty: number): number {
  return [...breaks].sort((a, b) => a.minQty - b.minQty).reduce((p, b) => (qty >= b.minQty ? b.price : p), base);
}
export function priceBreakErrors(base: number, breaks: PriceBreak[]): string[] {
  const e: string[] = [];
  const sorted = [...breaks].sort((a, b) => a.minQty - b.minQty);
  if (sorted.some(b => !(b.minQty > 0) || !(b.price > 0))) e.push("Breaks need a quantity and price above zero.");
  if (new Set(sorted.map(b => b.minQty)).size !== sorted.length) e.push("Each break quantity must be unique.");
  if (sorted.some((b, i) => b.price > (i ? sorted[i - 1]!.price : base))) e.push("Larger quantities cannot cost more per unit.");
  return e;
}
export type PriceWarning = "No valid price" | "Expires soon" | null;
export function priceWarning(current: MaterialPriceRevision | undefined, asOf: string, scheduled = false): PriceWarning {
  if (!current) return scheduled ? null : "No valid price";
  return daysBetween(asOf, current.effectiveTo) <= 30 ? "Expires soon" : null;
}
export function newMaterialLine(agreementId: string, n: number, start: string, end: string, actor: string): MaterialPrice {
  return { id: `${agreementId}-N${n}`, agreementId, material: "", description: "", uom: "EA", priceUnit: 1, currency: "USD", moq: 1, incoterm: "FCA", leadDays: 14, breaks: [], revisions: [{ price: 0, effectiveFrom: start, effectiveTo: end, reason: "New material line", actor }] };
}
export function materialLineErrors(m: MaterialPrice): string[] {
  const e: string[] = [];
  if (!m.material.trim() || !m.description.trim()) e.push("Enter material code and description.");
  if (!((m.revisions[0]?.price ?? 0) > 0)) e.push("Price must be greater than zero.");
  if (!((m.moq ?? 1) > 0) || !((m.leadDays ?? 0) >= 0)) e.push("Minimum order and lead time must be positive.");
  return [...e, ...priceBreakErrors(m.revisions.at(-1)?.price ?? 0, m.breaks ?? [])];
}

/* ---------- Personal clauses and Legal proposals ---------- */
export const PERSONA_OWNER: Record<string, string> = { Buyer: "L. Coelho", Legal: "Legal team", Ops: "Ops team", Supplier: "Supplier" };

export function personalClause(id: string, owner: string, name: string, text: string, type: string, options: { family?: string; categoryScope?: NonNullable<LibraryClause['categoryScope']> } = {}): LibraryClause {
  return { id, name, family: options.family ?? "Commercial", risk: "medium", owner, createdByTeam: "Procurement", categoryScope: options.categoryScope ?? [], standard: text, fallbacks: [], neverAccept: "Escalate to Legal before changing.", usage: 0, deviationRate: 0, contractTypes: [type], jurisdiction: "England and Wales", guidance: "Buyer-created clause · not reviewed by Legal.", status: "Personal", versions: [], activity: [`Saved to my clauses by ${owner}`], reviewNote: "" };
}
export function proposeClause(c: LibraryClause, note: string): LibraryClause {
  if (c.status !== "Personal" && c.status !== "Rejected") return c;
  return { ...c, status: "Proposed", reviewNote: note, activity: [`Proposed for the shared library by ${c.owner}${note ? `: ${note}` : ""}`, ...c.activity] };
}
export function decideProposal(c: LibraryClause, decision: "approve" | "reject", note: string, reviewer: string, set: { family?: string; risk?: LibraryClause["risk"] } = {}): LibraryClause {
  if (c.status !== "Proposed") return c;
  if (decision === "reject") {
    if (!note.trim()) return c;
    return { ...c, status: "Rejected", reviewNote: note, activity: [`Rejected by ${reviewer}: ${note}`, ...c.activity] };
  }
  const content = { ...c, family: set.family ?? (c.family === "Personal" ? "Commercial" : c.family), risk: set.risk ?? c.risk, guidance: `${note.trim() || "Approved from a user proposal."} Proposed by ${c.owner}.` };
  const { status: _s, versions: _v, activity: _a, reviewNote: _r, ...plain } = content;
  return { ...content, status: "Approved", reviewNote: note, versions: [...c.versions, { version: c.versions.length + 1, note: note || "Approved proposal", content: plain }], activity: [`Approved for everyone by ${reviewer}${note ? `: ${note}` : ""}`, ...c.activity] };
}
/** Clauses a persona can see: everything shared plus only their own personal/proposed/rejected ones. */
export function visibleClauses(library: LibraryClause[], owner: string, isLegal: boolean) {
  return library.filter(c => !["Personal", "Rejected"].includes(c.status) && (c.status !== "Proposed" || isLegal || c.owner === owner) || c.owner === owner);
}

/* ---------- SLA breaches from recorded start dates only ---------- */
export interface SlaItem { id: string; step: SlaStep; label: string; title: string; since: string; days: number; target: number; state: SlaState; contractId?: string }
const TRIAGE = ["New", "Triage", "Needs information", "In review"];
export function slaItems(
  requests: { id: string; title: string; status: string; submitted: string }[],
  packets: { id: string; contractId: string; title?: string; status: string; sentAt: string | null }[],
  targets: Record<SlaStep, number>, asOf: string,
): SlaItem[] {
  const out: SlaItem[] = [];
  for (const r of requests) if (TRIAGE.includes(r.status)) { const days = daysBetween(r.submitted, asOf); out.push({ id: r.id, step: "request", label: "Request triage", title: r.title, since: r.submitted, days, target: targets.request, state: slaState(days, targets.request) }); }
  for (const p of packets) if (p.status === "Awaiting signatures" && p.sentAt) { const days = daysBetween(p.sentAt, asOf); out.push({ id: p.id, contractId: p.contractId, step: "signature", label: "Signature", title: p.title ?? p.contractId, since: p.sentAt.slice(0, 10), days, target: targets.signature, state: slaState(days, targets.signature) }); }
  return out.sort((a, b) => b.days - b.target - (a.days - a.target));
}

/** Closest approved library clause to compare a proposal against: same family first, then most shared words. */
export function closestStandard(c: LibraryClause, library: LibraryClause[]): LibraryClause | undefined {
  const words = (t: string) => new Set(t.toLowerCase().match(/[a-z]{4,}/g) ?? []);
  const mine = words(`${c.name} ${c.standard}`);
  const score = (o: LibraryClause) => [...words(`${o.name} ${o.standard}`)].filter(w => mine.has(w)).length + (o.family === c.family ? 1000 : 0);
  return library.filter(o => o.id !== c.id && o.status === "Approved").sort((a, b) => score(b) - score(a))[0];
}

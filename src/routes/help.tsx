import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { Link } from "@tanstack/react-router";
import { ArrowRight, BookOpen, LifeBuoy, MessageCircle, Search, Sparkles } from "lucide-react";
import { PageHeader, Panel, Pill } from "@/components/connect/primitives";
import { Input } from "@/components/ui/input";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { pageHead } from "@/lib/meta";
import { BUYER_POLICY, CONTRACTS } from "@/data/contracts";
import { DEMO_USER } from "@/lib/notifications";
import { usePersona } from "@/components/connect/PersonaContext";

export const Route = createFileRoute("/help")({
  head: pageHead("Help center", "Guides, frequently asked questions and interface tips for the Connect Contracts demo."),
  component: HelpCenter,
});

const JOURNEY = [
  { step: "1", title: "Requests", note: "A requester submits a new demand, or the buyer raises a recurring need from the Sourcing Plan.", to: "/requests", label: "Open Requests" },
  { step: "2", title: "Drafts", note: "Draft the agreement, apply clause standards, then redline and negotiate with the supplier.", to: "/contract-creation", label: "Open Drafts" },
  { step: "3", title: "Approve & Sign", note: "Reviewers decide on the locked version, then the packet is prepared and signed.", to: "/approvals-signature", label: "Open Approve & Sign" },
  { step: "4", title: "Contracts", note: "Store the executed record, then track obligations, renewals and agreement prices.", to: "/manage", label: "Open Contracts" },
] as const;

const ROLE_JOURNEY = {
  Legal: [
    { step: "1", title: "My work", note: "See every draft, round and approval waiting on Legal.", to: "/", label: "Open My work" },
    { step: "2", title: "Reviews", note: "Propose wording changes or validate the version the Buyer sent.", to: "/contract-creation", label: "Open Reviews" },
    { step: "3", title: "Return to Buyer", note: "Send it back with a note; editing later invalidates your clearance.", to: "/contract-creation", label: "Open Reviews" },
    { step: "4", title: "Clause library", note: "Approve standard and fallback wording.", to: "/clauses", label: "Open Clause library" },
  ],
  Ops: [
    { step: "1", title: "My work", note: "Obligations and price sheet dates due soon.", to: "/", label: "Open My work" },
    { step: "2", title: "Obligations", note: "Add evidence and mark commitments done.", to: "/obligations", label: "Open Obligations" },
    { step: "3", title: "Price sheets", note: "Upload a CSV; every row is checked before prices change.", to: "/price-sheet", label: "Open Price sheets" },
    { step: "4", title: "Requests", note: "Raise a new need for the Buyer.", to: "/requests", label: "Open Requests" },
  ],
  Supplier: [
    { step: "1", title: "My work", note: "Everything waiting on your organisation.", to: "/", label: "Open My work" },
    { step: "2", title: "Supplier reviews", note: "Review the shared contract, add comments and propose wording for the Buyer.", to: "/negotiation", label: "Open supplier review" },
    { step: "3", title: "Signatures", note: "Sign your side once the packet arrives.", to: "/signature", label: "Open Signatures" },
    { step: "4", title: "My contracts", note: "Signed agreements, obligations and prices.", to: "/my-contracts", label: "Open My contracts" },
  ],
} as const;

const TOPICS = [
  { title: "Requests & intake", note: "Submit, triage, clarify and hand a demand to drafting.", to: "/requests" },
  { title: "Drafting & clauses", note: "Templates, clause library, fallbacks and version saving.", to: "/contract-creation" },
  { title: "Redline & negotiation", note: "Tracked counters, discussion rounds and approval handoff.", to: "/contract-creation" },
  { title: "Approval & signature", note: "Reviewer decisions, signature packets and executed copies.", to: "/approvals-signature" },
  { title: "Repository & audit", note: "Files, versions, amendments and the contract audit timeline.", to: "/repository" },
  { title: "Obligations", note: "Owners, due dates, evidence revisions and completion review.", to: "/obligations" },
  { title: "Renewals", note: `Notice deadlines inside ${BUYER_POLICY.renewalAlertDays} days, renew or exit decisions.`, to: "/renewals" },
  { title: "Price Sheets", note: "Materials priced per agreement with applicability and validity.", to: "/price-sheet" },
  { title: "Suppliers", note: "Directory, profiles, lifecycle portfolio and peer comparison.", to: "/suppliers" },
  { title: "Governance", note: "Review responsibilities, buyer policy and templates.", to: "/governance" },
] as const;

const FAQ = [
  { q: "Is any of this real data?", a: "No. Contracts, suppliers, clauses, prices and people are illustrative demo records. Every change you make stays in this browser session and disappears on refresh — nothing is written to a database and no document is executed." },
  { q: "How does a contract start?", a: "Two origins: a requester submits a new demand in Requests, or the buyer raises a recurring need from the Sourcing Plan to keep supply running. Both route into the same Create workspace once approved." },
  { q: "What decides who reviews a contract?", a: `The approval route is built from buyer policy: committed value above USD ${BUYER_POLICY.financeThresholdUSD.toLocaleString("en-US")} adds Finance, personal-data processing adds Privacy and Information Security, supplier paper or a playbook deviation adds Legal exception review.` },
  { q: "When can a packet go to signature?", a: "Only when every mandatory reviewer has approved the current version, the document is locked, and one buyer and one supplier signatory are named. Anything else keeps the record in approval." },
  { q: "How are renewal alerts calculated?", a: `Auto-renewal agreements raise a notice deadline ${BUYER_POLICY.renewalAlertDays} calendar days before the contractual notice date, which itself sits ${BUYER_POLICY.renewalNoticeDays} days before the term end.` },
  { q: "What is a Price Sheet?", a: "A sheet is linked to one agreement and holds many materials, each with applicability and a validity end date. Prices are revised per material; the sheet header keeps name, applicability and due date." },
  { q: "Where do I see everything that happened on a contract?", a: "Open the contract in the Repository and use the Audit timeline tab — it joins drafts, redlines, approvals, signature events and repository edits into one chronological view." },
  { q: "Who is the signed-in user?", a: `This demo opens as ${DEMO_USER.name}, ${DEMO_USER.role} at ${DEMO_USER.entity}. It is a display identity only — there is no account, password or session token behind it.` },
] as const;

const TIPS = [
  "Hover the icon rail on the left to expand labels; it collapses again when the pointer leaves.",
  "In the Repository, clicking a contract title opens details and the document in a panel beside the list.",
  "Top-bar bell shows unread lifecycle events; the account menu reaches My contracts, preferences and this page.",
  "Ask Connect, the round button in the bottom-right corner, answers questions about the seeded portfolio.",
  "Tabs inside a page, such as the Contracts workspace strip, switch module without leaving the layout.",
] as const;

function HelpCenter() {
  const { persona } = usePersona();
  const journey = persona === "Buyer" ? JOURNEY : ROLE_JOURNEY[persona];
  const [query, setQuery] = useState("");
  const q = query.trim().toLowerCase();
  const topics = useMemo(() => (q ? TOPICS.filter((t) => `${t.title} ${t.note}`.toLowerCase().includes(q)) : [...TOPICS]), [q]);
  const faqs = useMemo(() => (q ? FAQ.filter((f) => `${f.q} ${f.a}`.toLowerCase().includes(q)) : [...FAQ]), [q]);

  return (
    <>
      <PageHeader eyebrow="Support" title="Help center" description="How the Connect Contracts demo works, what each module does, and where to find an answer." />

      <div className="relative mb-6">
        <Search className="absolute left-3 top-3 size-4 text-muted-foreground" />
        <Input aria-label="Search help" placeholder="Search guides and answers — try 'renewal', 'signature', 'price'" className="pl-9" value={query} onChange={(e) => setQuery(e.target.value)} />
      </div>

      <Panel title="The contract journey" description="Four grouped workspaces cover demand to renewal.">
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {journey.map((j) => (
            <div key={j.step} className="flex flex-col rounded-sm border bg-card p-4">
              <span className="text-[11px] font-semibold uppercase tracking-widest text-muted-foreground">Step {j.step}</span>
              <h3 className="mt-1 text-sm font-semibold">{j.title}</h3>
              <p className="mt-1 flex-1 text-xs text-muted-foreground">{j.note}</p>
              <Link to={j.to} className="mt-3 inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline">
                {j.label} <ArrowRight className="size-3.5" />
              </Link>
            </div>
          ))}
        </div>
      </Panel>

      <Panel title="Browse by topic" description={q ? `${topics.length} topic${topics.length === 1 ? "" : "s"} match "${query}"` : "Open any module to read its guide."} padded={false}>
        <div className="grid gap-px bg-border sm:grid-cols-2 xl:grid-cols-3">
          {topics.map((t) => (
            <Link key={t.title} to={t.to} className="flex items-start gap-3 bg-card p-4 hover:bg-muted">
              <BookOpen className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
              <span>
                <span className="block text-sm font-medium">{t.title}</span>
                <span className="mt-0.5 block text-xs text-muted-foreground">{t.note}</span>
              </span>
            </Link>
          ))}
          {!topics.length && <p className="bg-card p-6 text-sm text-muted-foreground">No topic matches that search.</p>}
        </div>
      </Panel>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
        <Panel title="Frequently asked questions" padded={false}>
          {faqs.length ? (
            <Accordion type="single" collapsible className="px-4">
              {faqs.map((f, i) => (
                <AccordionItem key={f.q} value={`faq-${i}`}>
                  <AccordionTrigger className="text-left text-sm">{f.q}</AccordionTrigger>
                  <AccordionContent className="text-sm text-muted-foreground">{f.a}</AccordionContent>
                </AccordionItem>
              ))}
            </Accordion>
          ) : (
            <p className="p-6 text-sm text-muted-foreground">No answer matches that search — try a shorter word such as “renew”, “sign” or “price”.</p>
          )}
        </Panel>

        <div className="space-y-6">
          <Panel title="Interface tips">
            <ul className="space-y-2 text-sm">
              {TIPS.map((t) => (
                <li key={t} className="flex gap-2">
                  <Sparkles className="mt-0.5 size-3.5 shrink-0 text-primary" />
                  <span className="text-xs leading-relaxed text-muted-foreground">{t}</span>
                </li>
              ))}
            </ul>
          </Panel>

          <Panel title="Still need help?">
            <div className="space-y-3 text-sm">
              <p className="flex items-start gap-2 text-xs text-muted-foreground">
                <MessageCircle className="mt-0.5 size-3.5 shrink-0" />
                Ask Connect answers questions about the {CONTRACTS.length} seeded agreements, clause standards and open deadlines.
              </p>
              <p className="flex items-start gap-2 text-xs text-muted-foreground">
                <LifeBuoy className="mt-0.5 size-3.5 shrink-0" />
                Governance shows the illustrative review policy behind every approval route on this site.
              </p>
              <Pill tone="neutral">Demo · no support inbox is configured</Pill>
            </div>
          </Panel>
        </div>
      </div>
    </>
  );
}

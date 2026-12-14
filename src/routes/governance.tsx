import { createFileRoute } from "@tanstack/react-router";
import { PageHeader, Panel, Pill, td, th } from "@/components/connect/primitives";
import { BUYER_POLICY, TEMPLATES } from "@/data/contracts";
import { pageHead } from "@/lib/meta";

export const Route = createFileRoute("/governance")({
  head: pageHead("Governance", "Roles, playbook rules and template administration."),
  component: Governance,
});

const ROLES = [
  { role: "Requester", can: "Submit requests, view own contracts" },
  { role: "Category manager", can: "Own sourcing and commercial review; approval by delegated authority" },
  { role: "Legal", can: "Own clause playbooks and legal exception review" },
  { role: "Admin", can: "Manage templates, rules and users" },
];
const RULES = [
  "DAG roles are selected by the configured category and spend rules, including zone, Collaboration Model, payment term and applicable answers",
  "Complete the required category, subcategory, spend, zone, country and Collaboration Model before starting DAG",
  "The buyer assigns a platform user to every role returned by the selected DAG rules",
  `Auto-renewal alert ${BUYER_POLICY.renewalAlertDays} calendar days before contractual notice deadline`,
  `Approval escalation after ${BUYER_POLICY.escalationBusinessDays} business days without response`,
];

function Governance() {
  return (
    <>
      <PageHeader eyebrow="Settings" title="Governance" description="Illustrative buyer review policy, delegated authority and template ownership." />
      <div className="grid gap-6 lg:grid-cols-2">
        <Panel title="Review responsibilities" padded={false}>
          <table className="w-full"><thead><tr><th className={th}>Role</th><th className={th}>Permissions</th></tr></thead>
            <tbody>{ROLES.map((r) => <tr key={r.role}><td className={td}>{r.role}</td><td className={td}>{r.can}</td></tr>)}</tbody></table>
        </Panel>
        <Panel title="Buyer policy · illustrative">
          <ul className="space-y-2 text-sm">{RULES.map((r) => <li key={r} className="flex flex-wrap items-center justify-between gap-2 rounded-sm bg-muted px-3 py-2">{r}<Pill>Demo policy</Pill></li>)}</ul>
        </Panel>
      </div>
      <Panel title="Templates" padded={false}>
        <table className="w-full"><thead><tr>{["Template", "Type", "Clauses", "Uses", "Last updated"].map((h) => <th key={h} className={th}>{h}</th>)}</tr></thead>
          <tbody>{TEMPLATES.map((t) => <tr key={t.id}><td className={td}>{t.name}</td><td className={td}>{t.type}</td><td className={td}>{t.clauses}</td><td className={td}>{t.uses}</td><td className={td}>{t.updated}</td></tr>)}</tbody></table>
      </Panel>
    </>
  );
}

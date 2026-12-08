import { Check, X } from "lucide-react";
import { Link } from '@tanstack/react-router';
import { Button } from "@/components/ui/button";
import { type RepositoryRow } from "@/data/contracts";
import { closeOutChecks } from "@/lib/lifecycle-gaps";

/** Entry into the settlement workspace for ended and closed contracts. */
export function CloseOutCard({ row }: { row: RepositoryRow }) {
  const checks = closeOutChecks(row, []);
  if (!checks[0]?.ok && row.stage !== 'Closed') return null;
  const closed = row.stage === 'Closed';
  return <section aria-label="Close-out" className="rounded-lg border bg-card p-4">
    <div className="mb-3 flex items-center justify-between"><h2 className="font-semibold">Close-out</h2>{closed && <span className="text-xs font-medium text-favorable">Closed</span>}</div>
    <ul className="space-y-1.5 text-sm">{checks.map(c => <li key={c.label} className="flex items-center gap-2">{c.ok ? <Check className="size-4 text-favorable" /> : <X className="size-4 text-unfavorable" />}<span className="font-medium">{c.label}</span><span className="text-xs text-muted-foreground">· {c.detail}</span></li>)}</ul>
    <Button className="mt-3" size="sm" asChild><Link to="/close-out/$id" params={{ id: row.id }}>{closed ? 'View close-out statement' : 'Open close-out'}</Link></Button>
    {!closed && <p className="mt-2 text-xs text-muted-foreground">Reconcile invoices and settle the final payment balance before closing.</p>}
  </section>;
}

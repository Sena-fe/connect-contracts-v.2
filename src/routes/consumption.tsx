import { createFileRoute, Link } from '@tanstack/react-router';
import { useState } from 'react';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { PageHeader, SummaryStrip, Pill } from '@/components/connect/primitives';
import { DataTable, type Column } from '@/components/connect/DataTable';
import { OaTable } from '@/components/connect/OutlineAgreements';
import { useRequests } from '@/components/connect/RequestContext';
import { usePersona } from '@/components/connect/PersonaContext';
import { rowsForPersona } from '@/lib/personas';
import { fmtMoney, repositoryRows } from '@/data/contracts';
import { consumptionRows, type ConsumptionRow } from '@/lib/consumption';
import { consumedPct, oaStatus, released } from '@/lib/outline-agreements';
import { pageHead } from '@/lib/meta';

export const Route = createFileRoute('/consumption')({
  validateSearch: (s: Record<string, unknown>): { contractId?: string } => typeof s['contractId'] === 'string' ? { contractId: s['contractId'] } : {},
  head: pageHead('Consumption', 'Contract value consumed against commitments and outline agreement releases in Connect Contracts.'),
  component: ConsumptionPage,
});

const tone = (s: ConsumptionRow['status']) => s === 'On track' ? 'favorable' : s === 'Running fast' ? 'primary' : 'unfavorable';

function ConsumptionPage() {
  const ctx = useRequests();
  const { persona } = usePersona();
  const { contractId } = Route.useSearch();
  const [q, setQ] = useState(contractId ?? '');
  const [f, setF] = useState<'all' | 'near' | 'over' | 'standalone'>('all');
  const rows = consumptionRows(rowsForPersona(persona, repositoryRows(ctx.drafts, ctx.approvals, ctx.signaturePackets, ctx.negotiations, ctx.repositoryRecords)), ctx.outlineAgreements);
  const standalone = rowsForPersona(persona, ctx.outlineAgreements).filter(a => !a.contractId && oaStatus(a) !== 'Expired');
  const match = (t: string) => t.toLowerCase().includes(q.toLowerCase());
  const shown = rows.filter(r => (f === 'all' || (f === 'near' && r.status === 'Near limit') || (f === 'over' && r.status === 'Over committed')) && match(`${r.id} ${r.title} ${r.supplier}`));
  const cols: Column<ConsumptionRow>[] = [
    { id: 'title', header: 'Contract', locked: true, sort: r => r.title, cell: r => <Link to="/repository/$id" params={{ id: r.id }} className="font-medium text-primary hover:underline">{r.title}</Link> },
    { id: 'supplier', header: 'Supplier', sort: r => r.supplier, cell: r => r.supplier },
    { id: 'value', header: 'Committed', sort: r => r.value, cell: r => fmtMoney(r.value) },
    { id: 'invoiced', header: 'Invoiced', sort: r => r.invoiced, cell: r => fmtMoney(r.invoiced) },
    { id: 'pct', header: 'Consumed', sort: r => r.pct, cell: r => <span className="tabular-nums">{r.pct}% <span className="text-xs text-muted-foreground">· term {r.termPct}%</span></span> },
    { id: 'oa', header: 'Outline agreements', sort: r => r.oaTarget, cell: r => r.oaCount ? `${r.oaCount} · ${fmtMoney(r.oaReleased)} of ${fmtMoney(r.oaTarget)}` : '—' },
    { id: 'days', header: 'Days left', sort: r => r.daysLeft, cell: r => r.daysLeft },
    { id: 'status', header: 'Status', sort: r => r.status, cell: r => <Pill tone={tone(r.status)}>{r.status}</Pill> },
  ];
  const oaTarget = ctx.outlineAgreements.reduce((s, a) => s + a.targetValue, 0);
  return <>
    <PageHeader eyebrow="Commercial tracking" title="Consumption" description="How much of each contract and outline agreement has been used." />
    <SummaryStrip label="Consumption" items={[
      { label: 'Committed', value: fmtMoney(rows.reduce((s, r) => s + r.value, 0)) },
      { label: 'Invoiced', value: fmtMoney(rows.reduce((s, r) => s + r.invoiced, 0)) },
      { label: 'OA targets', value: fmtMoney(oaTarget) },
      { label: 'OA released', value: fmtMoney(ctx.outlineAgreements.reduce((s, a) => s + released(a), 0)) },
      { label: 'Over 90%', value: rows.filter(r => r.pct >= 90).length + ctx.outlineAgreements.filter(a => consumedPct(a) >= 90).length, tone: 'unfavorable' },
    ]} />
    <div className="my-4 flex flex-wrap items-center gap-2">
      <Input aria-label="Search consumption" placeholder="Search contract or supplier…" value={q} onChange={e => setQ(e.target.value)} className="max-w-xs" />
      {([['all', 'All'], ['near', 'Near limit'], ['over', 'Over'], ['standalone', 'No contract']] as const).map(([k, l]) => <Button key={k} size="sm" variant={f === k ? 'default' : 'outline'} onClick={() => setF(k)}>{l}</Button>)}
    </div>
    {f !== 'standalone' && <DataTable tableId="consumption" rows={shown} columns={cols} rowKey={r => r.id} empty="No contracts match." />}
    {(f === 'all' || f === 'standalone') && <section className="mt-8 space-y-3"><h2 className="font-semibold">No contract · outline agreements</h2><OaTable rows={standalone.filter(a => match(`${a.id} ${a.supplier} ${a.description}`))} tableId="consumption-oa" hideContract /></section>}
  </>;
}

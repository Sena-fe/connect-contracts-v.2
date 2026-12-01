import { Link } from '@tanstack/react-router';
import { Button } from '@/components/ui/button';
import { Pill, RiskPill } from '@/components/connect/primitives';
import { DataTable, type Column } from '@/components/connect/DataTable';
import { fmtMoney, type Contract, type RepositoryRow } from '@/data/contracts';

type Row = Contract | RepositoryRow;
export function SupplierContractTable({ contracts, negotiation = false, tableId = 'supplier-contracts' }: { contracts: Row[]; negotiation?: boolean; tableId?: string }) {
  const columns: Column<Row>[] = [
    { id: 'contract', header: 'Contract', locked: true, sort: c => c.title, cell: c => <><Button asChild variant="link" className="h-auto justify-start whitespace-normal p-0 text-left"><Link to="/repository/$id" params={{ id: c.id }}>{c.title}</Link></Button><div className="text-xs text-muted-foreground">{c.id} · {c.type}</div></> },
    { id: 'type', header: 'Type', hidden: true, sort: c => c.type, cell: c => c.type },
    { id: 'stage', header: 'Status', sort: c => c.stage, cell: c => <Pill tone={c.stage === 'Active' ? 'favorable' : 'neutral'}>{c.stage}</Pill> },
    { id: 'value', header: 'Committed value · USD', sort: c => c.value, className: 'whitespace-nowrap tabular-nums', cell: c => fmtMoney(c.value) },
    { id: 'start', header: 'Effective', sort: c => c.start, className: 'whitespace-nowrap', cell: c => c.start },
    { id: 'end', header: 'End date', sort: c => c.end, className: 'whitespace-nowrap', cell: c => c.end },
    { id: 'owner', header: 'Owner', sort: c => c.owner, className: 'whitespace-nowrap', cell: c => c.owner },
    { id: 'risk', header: 'Risk', sort: c => ({ high: 3, medium: 2, low: 1 } as Record<string, number>)[c.risk ?? ''] ?? 0, cell: c => <RiskPill risk={c.risk} /> },
    ...(negotiation ? [{ id: 'action', header: '', cell: (c: Row) => <Button asChild variant="outline" size="sm"><Link to="/contract-creation" search={{ step: 'supplier-review', contractId: c.id }}>Open supplier review</Link></Button> }] : []),
  ];
  return <DataTable tableId={negotiation ? `${tableId}-negotiation` : tableId} rows={contracts} columns={columns} rowKey={c => c.id} empty="No contracts in this section." />;
}

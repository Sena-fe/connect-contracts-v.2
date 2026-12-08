import { useState } from 'react';
import { Link } from '@tanstack/react-router';
import { CheckCircle2, CreditCard, LockKeyhole, Save } from 'lucide-react';
import { toast } from 'sonner';
import { useRequests } from '@/components/connect/RequestContext';
import { usePersona } from '@/components/connect/PersonaContext';
import { PageHeader, Pill, EmptyState } from '@/components/connect/primitives';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Checkbox } from '@/components/ui/checkbox';
import { Dialog, DialogContent, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { DocumentPreview } from './DocumentPreview';
import { repositoryRows } from '@/data/contracts';
import { closeOutState, newCloseOut, closureErrors, settlementBalance, settlementErrors, recordCloseOutPayment } from '@/lib/close-out';
import { SUPPLIER_ORG } from '@/lib/personas';

export function CloseOutWorkspace({ id }: { id: string }) {
  const ctx = useRequests();
  const { persona } = usePersona();
  const row = repositoryRows(ctx.drafts, ctx.approvals, ctx.signaturePackets, ctx.negotiations, ctx.repositoryRecords).find(r => r.id === id);
  const [payment, setPayment] = useState('');
  const [reference, setReference] = useState('');
  const [confirm, setConfirm] = useState(false);
  if (!row || persona === 'Supplier' && row.supplier !== SUPPLIER_ORG) return <EmptyState title="Contract not found" actions={<Button asChild variant="outline"><Link to="/my-contracts">Back to contracts</Link></Button>} />;
  const state = closeOutState(row, ctx.repositoryRecords);
  const record = state.closeOut ?? newCloseOut(row);
  const closed = row.stage === 'Closed';
  const editable = !closed && ['Buyer', 'Ops'].includes(persona);
  const balance = settlementBalance(record);
  const errors = closureErrors(row, [], record);
  const money = (value: number) => new Intl.NumberFormat('en-US', { style: 'currency', currency: row.currency }).format(value);
  const update = (patch: Partial<typeof record>) => ctx.saveRepositoryRecord({ ...state, closeOut: { ...record, ...patch, reconciled: patch.reconciled ?? false } });
  const pay = () => {
    const next = recordCloseOutPayment(record, Number(payment), reference, persona);
    if (!next) { toast.error('Enter a payment within the outstanding balance and a reference.'); return; }
    ctx.saveRepositoryRecord({ ...state, closeOut: next, activity: [`Payment settlement recorded · ${persona} · ${money(Number(payment))} · ${reference}`, ...state.activity] });
    setPayment(''); setReference(''); toast.success('Payment settlement recorded');
  };
  return <>
    <PageHeader eyebrow="Contracts" title="Close-out" description={`${row.id} · ${row.title} · ${row.supplier}`} back={<Link to="/repository/$id" params={{ id }}>Back to contract</Link>} badges={<Pill tone={closed ? 'favorable' : 'primary'}>{closed ? 'Closed' : 'Final reconciliation'}</Pill>} />
    <div className="grid min-w-0 gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
      <div className="min-w-0 space-y-6">
        {closed ? <section className="border-y py-5"><CheckCircle2 className="mb-2 size-7 text-favorable" /><h2 className="font-semibold">Contract closed</h2><p className="mt-1 text-sm text-muted-foreground">Closed {record.closedAt ?? 'previously'} by {record.closedBy ?? 'contract owner'}. No further items appear in My work.</p><Button className="mt-4" asChild variant="outline"><Link to="/">Back to My work</Link></Button></section> : <>
          <section className="space-y-3 border-b pb-5"><h2 className="font-semibold">Delivery & invoicing</h2>
            <label className="flex items-start gap-2 text-sm"><Checkbox aria-label="Delivery confirmed" disabled={!editable} checked={record.deliveryConfirmed === true} onCheckedChange={v => update({ deliveryConfirmed: v === true })} /><span>All goods and services delivered and accepted</span></label>
            <label className="flex items-start gap-2 text-sm"><Checkbox aria-label="Final invoicing confirmed" disabled={!editable} checked={record.invoicingConfirmed === true} onCheckedChange={v => update({ invoicingConfirmed: v === true })} /><span>All final invoices and credit notes received</span></label>
          </section>
          <section className="border-b pb-5"><h2 className="mb-3 font-semibold">1. Final account</h2><div className="grid gap-3 sm:grid-cols-3">{([['finalInvoice', 'Final invoice total'], ['previouslyPaid', 'Already paid'], ['credits', 'Credits / deductions']] as const).map(([key, label]) => <label key={key} className="text-xs font-medium">{label} · {row.currency}<Input aria-label={label} type="number" min="0" step="0.01" className="mt-1" disabled={!editable || record.payments.length > 0} value={record[key]} onChange={e => update({ [key]: Number(e.target.value) })} /></label>)}</div><div className="mt-3 flex items-center justify-between bg-muted px-3 py-3"><span className="text-sm">Outstanding balance</span><strong className={balance ? 'text-unfavorable' : 'text-favorable'}>{money(balance)}</strong></div>{settlementErrors(record).map(e => <p key={e} className="mt-2 text-xs text-unfavorable">{e}</p>)}</section>
          <section className="border-b pb-5"><h2 className="mb-3 font-semibold">2. Settle payments</h2><div className="grid gap-3 sm:grid-cols-[1fr_2fr]"><label className="text-xs font-medium">Payment amount<Input aria-label="Payment amount" type="number" min="0.01" step="0.01" disabled={!editable || balance <= 0} value={payment} onChange={e => setPayment(e.target.value)} /></label><label className="text-xs font-medium">Payment reference<Input aria-label="Payment reference" disabled={!editable || balance <= 0} value={reference} onChange={e => setReference(e.target.value)} placeholder="Invoice / payment confirmation" /></label></div><Button className="mt-3" variant="outline" disabled={!editable || balance <= 0 || !payment || !reference.trim()} onClick={pay}><CreditCard />Record payment settlement</Button><p className="mt-2 text-xs text-muted-foreground">Session-only settlement record. No money is transferred.</p>{record.payments.length > 0 && <ul className="mt-3 divide-y border-y">{record.payments.map(p => <li key={p.id} className="flex flex-wrap justify-between gap-2 py-2 text-xs"><span>{p.reference} · {p.date} · {p.actor}</span><strong>{money(p.amount)}</strong></li>)}</ul>}</section>
          <section><h2 className="mb-3 font-semibold">3. Reconcile & close</h2><label className="block text-xs font-medium">Reconciliation reference<Input aria-label="Reconciliation reference" className="mt-1" disabled={!editable} value={record.reference} onChange={e => update({ reference: e.target.value })} /></label><label className="mt-3 block text-xs font-medium">Close-out note<Textarea aria-label="Close-out note" className="mt-1" disabled={!editable} value={record.note} onChange={e => update({ note: e.target.value })} /></label><label className="mt-3 flex items-start gap-2 text-sm"><Checkbox aria-label="Final invoices and payments reconciled" disabled={!editable} checked={record.reconciled} onCheckedChange={v => update({ reconciled: v === true })} /><span>Final invoices, credits and payments are reconciled</span></label><div className="mt-4 flex flex-wrap gap-2"><Button variant="outline" disabled={!editable} onClick={() => { ctx.saveRepositoryRecord({ ...state, closeOut: record }); toast.success('Close-out draft saved for this session'); }}><Save />Save draft</Button><Button disabled={persona !== 'Buyer' || errors.length > 0} onClick={() => setConfirm(true)}><LockKeyhole />Close contract</Button></div>{persona !== 'Buyer' && <p className="mt-2 text-xs text-muted-foreground">Buyer completes the final contract closure.</p>}</section>
        </>}
      </div>
      <DocumentPreview title="Close-out statement" status={closed ? 'Closed' : 'Draft'}>
        <div className="mb-5 grid gap-2 border-b pb-4 text-sm"><p className={record.deliveryConfirmed ? 'text-favorable' : 'text-muted-foreground'}>Delivery · {record.deliveryConfirmed ? 'Delivered and accepted' : 'Confirmation pending'}</p><p className={record.invoicingConfirmed ? 'text-favorable' : 'text-muted-foreground'}>Final invoicing · {record.invoicingConfirmed ? 'All invoices received' : 'Confirmation pending'}</p></div>
        <p className="text-xs font-semibold text-muted-foreground">CONNECT CONTRACTS · {row.id}</p><h2 className="mt-3 text-xl font-semibold">{row.title}</h2><p className="mt-1 text-muted-foreground">{row.supplier}</p><dl className="mt-6 space-y-3">{[['Contract status', row.stage], ['Term ends', row.end || 'Not recorded'], ['Committed value', money(row.value)], ['Final invoice', money(record.finalInvoice)], ['Already paid', money(record.previouslyPaid)], ['Credits', money(record.credits)], ['Payments recorded', money(record.payments.reduce((s, p) => s + p.amount, 0))], ['Outstanding balance', money(balance)], ['Reconciliation', record.reference || 'Pending']].map(([label, value]) => <div key={label} className="flex flex-wrap justify-between gap-2 border-b pb-2"><dt className="text-muted-foreground">{label}</dt><dd className="font-medium">{value}</dd></div>)}</dl>
        {!closed && errors.length > 0 && <div className="mt-6 border-t pt-4"><h3 className="mb-2 font-semibold">Before closing</h3><ul className="list-disc space-y-2 pl-4 text-xs text-muted-foreground">{errors.map(e => <li key={e}>{e}</li>)}</ul>{!['Expired', 'Terminated'].includes(row.stage) && <Button className="mt-3" variant="link" asChild><Link to="/amendments" search={{ contractId: id }}>Amendments & termination</Link></Button>}</div>}{record.note && <p className="mt-6 whitespace-pre-wrap border-t pt-4">{record.note}</p>}
      </DocumentPreview>
    </div>
    <Dialog open={confirm} onOpenChange={setConfirm}><DialogContent><DialogTitle>Close {row.id}?</DialogTitle><DialogDescription>Delivery, final invoicing and payment reconciliation are confirmed. The contract will be marked Closed and removed from My work; its documents and history remain available.</DialogDescription><div className="mt-3 flex justify-end gap-2"><Button variant="outline" onClick={() => setConfirm(false)}>Cancel</Button><Button onClick={() => { if (persona !== 'Buyer' || !ctx.closeContract(id, persona)) { toast.error('Close-out checks changed. Review the statement.'); return; } setConfirm(false); toast.success(`${id} closed · removed from My work`); }}>Confirm close contract</Button></div></DialogContent></Dialog>
  </>;
}

import { Input } from "@/components/ui/input";
import { useState } from 'react';
import { Check, FilePlus2, Plus, Save, Send, Trash2, Undo2, X } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Pill } from '@/components/connect/primitives';
import { useRequests } from '@/components/connect/RequestContext';
import { usePersona } from '@/components/connect/PersonaContext';
import { DocumentPreview } from './DocumentPreview';
import { PriceSheetUpload } from './PriceSheetUpload';
import { repositoryRows, DEMO_AS_OF, type MaterialPrice } from '@/data/contracts';
import { canAct } from '@/lib/personas';
import { PERSONA_OWNER } from '@/lib/contract-extras';
import { BIG_CHANGE, breaksText, changePct, editionChanges, editionErrors, lineChanged, newEdition, parseBreaks, staleLines, submitEdition, type EditionLine, type PriceSheetEdition, type PriceSheetRecord } from '@/lib/price-sheets';

const DISCARDED = 'Discarded by author';
const cell = 'w-full min-w-0 rounded-sm border bg-background px-2 py-1 text-xs';
const pct = (l: EditionLine) => { const c = changePct(l); return c === null ? '' : `${c > 0 ? '+' : ''}${(c * 100).toFixed(1)}%`; };
const tone = (s: PriceSheetEdition['status']) => s === 'Approved' ? 'favorable' : s === 'Rejected' ? 'unfavorable' : s === 'Submitted' ? 'primary' : 'neutral';

/** Status word for a sheet, from its latest edition. */
export function sheetEditionStatus(editions: PriceSheetEdition[], sheetId: string) {
  const e = editions.filter(x => x.sheetId === sheetId).sort((a, b) => b.version - a.version)[0];
  return !e || e.status === 'Approved' || e.decisionNote === DISCARDED ? 'Current' : e.status === 'Draft' ? 'Draft edition' : e.status === 'Submitted' ? 'Awaiting approval' : 'Rejected';
}

/** Read-only sheet copy with changes highlighted, used for live preview and the locked review copy. */
function SheetPreview({ edition, lines, status }: { edition: PriceSheetEdition; lines: EditionLine[]; status: string }) {
  const ch = editionChanges({ ...edition, lines });
  return <DocumentPreview title={`${edition.contractId} · Price sheet v${edition.version}`} status={status}>
    <p className="mb-3 text-xs text-muted-foreground">{ch.changed} changed · {ch.added} new · {ch.ended} ended{ch.big ? ` · ${ch.big} over 10%` : ''}</p>
    <table className="w-full text-xs"><thead><tr className="border-b text-left"><th className="py-1">Material</th><th>Was</th><th>New</th><th>Change</th><th>Valid</th></tr></thead>
      <tbody>{lines.map(l => { const changed = lineChanged(l); const big = Math.abs(changePct(l) ?? 0) > BIG_CHANGE;
        return <tr key={l.priceId} className={`border-b ${changed ? 'bg-primary-soft' : ''}`}><td className="py-1 pr-2"><span className="font-medium">{l.material || 'New'}</span><span className="block text-muted-foreground">{l.description} · {l.uom}</span></td>
          <td>{l.basePrice ?? '—'}</td><td className={l.end ? 'line-through' : 'font-semibold'}>{l.end ? 'Ends' : l.price}</td>
          <td className={big ? 'font-semibold text-unfavorable' : ''}>{l.isNew ? 'New' : l.end ? '—' : pct(l)}</td><td className="whitespace-nowrap">{l.effectiveFrom} → {l.effectiveTo}</td></tr>; })}</tbody></table>
  </DocumentPreview>;
}

export function PriceSheetEditions({ sheet }: { sheet: PriceSheetRecord }) {
  const context = useRequests();
  const { prices, editions, saveEdition, decidePriceEdition } = context;
  const { persona } = usePersona();
  const me = PERSONA_OWNER[persona] ?? persona;
  const contract = repositoryRows(context.drafts, context.approvals, context.signaturePackets, context.negotiations, context.repositoryRecords).find(c => c.id === sheet.contractId) ?? { start: DEMO_AS_OF, end: DEMO_AS_OF };
  const mine = editions.filter(e => e.sheetId === sheet.id).sort((a, b) => b.version - a.version);
  const open = mine.find(e => e.status === 'Draft' || e.status === 'Submitted' || e.status === 'Rejected' && e.decisionNote !== DISCARDED);
  const [note, setNote] = useState('');
  const [msg, setMsg] = useState<string[]>([]);
  const canSubmit = canAct(persona, 'priceSheet.submit');
  const canApprove = canAct(persona, 'priceSheet.approve');

  const start = () => { saveEdition(newEdition(sheet, prices, editions, me, contract)); setMsg([]); };
  const update = (e: PriceSheetEdition, i: number, patch: Partial<EditionLine>) => saveEdition({ ...e, status: e.status === 'Rejected' ? 'Draft' : e.status, lines: e.lines.map((l, j) => j === i ? { ...l, ...patch } : l) });
  const fill = (e: PriceSheetEdition, updates: MaterialPrice[]) => {
    saveEdition({ ...e, lines: e.lines.map(l => { const u = updates.find(x => x.id === l.priceId); const r = u?.revisions.at(-1); return r ? { ...l, price: r.price, effectiveFrom: r.effectiveFrom, effectiveTo: r.effectiveTo, reason: r.reason } : l; }) });
    toast.success(`${updates.length} lines filled from CSV · review and submit`);
  };

  const header = <div className="mb-3 flex flex-wrap items-center gap-2"><h3 className="mr-auto font-semibold">Price sheet editions</h3>
    {canSubmit && !open && <Button size="sm" onClick={start}><FilePlus2 className="size-4" />New edition</Button>}</div>;

  const history = mine.length > 0 && <ul className="mt-4 divide-y border-y text-xs" aria-label="Edition history">{mine.map(e => <li key={e.id} className="flex flex-wrap items-center gap-2 py-2"><span className="font-medium">v{e.version}</span><Pill tone={tone(e.status)}>{e.status}</Pill><span className="text-muted-foreground">{e.history[0]}</span></li>)}</ul>;

  if (!open) return <section aria-label="Price sheet editions" className="mb-6 rounded-md border bg-card p-4">{header}<p className="text-sm text-muted-foreground">{canSubmit ? 'Start a new edition to enter a full set of prices for approval.' : 'No edition in progress.'}</p>{history}</section>;

  const errs = editionErrors(open, prices);
  const stale = staleLines(open, prices);
  const author = open.author === me;

  if (open.status === 'Submitted') return <section aria-label="Price sheet editions" className="mb-6 rounded-md border bg-card p-4">{header}
    <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)]">
      <div className="space-y-3 text-sm"><p><Pill tone="primary">Awaiting approval</Pill> <span className="text-muted-foreground">v{open.version} · {open.author} · {open.submittedAt}</span></p>
        {stale.length > 0 && <p role="alert" className="text-unfavorable">Prices changed since this edition was drafted ({stale.join(', ')}). Reject so the author can redo it.</p>}
        {canApprove ? <>
          <label className="grid gap-1">Decision note<textarea className="w-full rounded-sm border bg-background px-3 py-2 text-sm" value={note} onChange={e => setNote(e.target.value)} placeholder="Required to reject" /></label>
          <div className="flex flex-wrap gap-2"><Button disabled={stale.length > 0} onClick={() => { if (decidePriceEdition(open.id, 'approve', note, me)) { setNote(''); toast.success(`Approved · ${editionChanges(open).changed} prices applied`); } else setMsg(['This edition can no longer be applied. Reject it so it can be redone.']); }}><Check className="size-4" />Approve and apply</Button>
            <Button variant="outline" onClick={() => { if (decidePriceEdition(open.id, 'reject', note, me)) { setNote(''); setMsg([]); toast.success('Rejected · author notified'); } else setMsg(['Enter a reason to reject.']); }}><X className="size-4" />Reject</Button></div>
        </> : <p className="text-muted-foreground">Waiting on Procurement to approve. Prices change only after approval.</p>}
        {msg.length > 0 && <ul role="alert" className="text-unfavorable">{msg.map(m => <li key={m}>{m}</li>)}</ul>}
      </div>
      <SheetPreview edition={open} lines={open.locked ?? open.lines} status="Locked copy" />
    </div>{history}</section>;

  // Draft or Rejected: author edits in a split screen.
  const lines = open.lines;
  return <section aria-label="Price sheet editions" className="mb-6 rounded-md border bg-card p-4">{header}
    {open.status === 'Rejected' && <p role="note" className="mb-3 border-l-2 border-unfavorable pl-3 text-sm"><span className="font-semibold">Rejected by {open.decidedBy}:</span> {open.decisionNote}. Edit and submit again.</p>}
    {!author || !canSubmit ? <><p className="mb-3 text-sm text-muted-foreground">{open.author} is preparing v{open.version}.</p><SheetPreview edition={open} lines={lines} status={open.status} /></> : <div className="grid gap-4 xl:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
      <div className="min-w-0 space-y-3">
        <div className="flex flex-wrap gap-2"><PriceSheetUpload contractId={sheet.contractId} onFill={u => fill(open, u)} />
          <Button variant="outline" size="sm" onClick={() => saveEdition({ ...open, lines: [...lines, { priceId: `${sheet.contractId}-N${Date.now()}`, material: '', description: '', uom: 'EA', isNew: true, end: false, price: 0, effectiveFrom: DEMO_AS_OF > contract.start ? DEMO_AS_OF : contract.start, effectiveTo: contract.end, reason: 'New material', breaks: [] }] })}><Plus className="size-4" />Add material</Button></div>
        <div className="overflow-x-auto"><table className="w-full min-w-[860px] text-xs" aria-label="Edition lines"><thead><tr className="border-b text-left">{['Material', 'Price', 'From', 'To', 'MOQ', 'Incoterm', 'Lead d', 'Breaks qty:price', 'Reason', ''].map(h => <th key={h} className="px-1 py-1">{h}</th>)}</tr></thead>
          <tbody>{lines.map((l, i) => <tr key={l.priceId} className={`border-b align-top ${l.end ? 'opacity-60' : ''}`}>
            <td className="w-40 px-1 py-1">{l.isNew ? <div className="grid gap-1"><Input aria-label="Material code" className={cell} placeholder="Code" value={l.material} onChange={e => update(open, i, { material: e.target.value })} /><Input aria-label="Description" className={cell} placeholder="Description" value={l.description} onChange={e => update(open, i, { description: e.target.value })} /><Input aria-label="Unit" className={cell} value={l.uom} onChange={e => update(open, i, { uom: e.target.value })} /></div> : <><span className="font-medium">{l.material}</span><span className="block text-muted-foreground">{l.description}</span></>}</td>
            <td className="w-24 px-1 py-1"><Input aria-label={`New price ${l.material}`} type="number" step="0.01" className={cell} disabled={l.end} value={l.price} onChange={e => update(open, i, { price: Number(e.target.value) })} /><span className={`text-[10px] ${Math.abs(changePct(l) ?? 0) > BIG_CHANGE ? 'font-semibold text-unfavorable' : 'text-muted-foreground'}`}>{pct(l)}</span></td>
            <td className="w-32 px-1 py-1"><Input aria-label={`Valid from ${l.material}`} type="date" className={cell} value={l.effectiveFrom} onChange={e => update(open, i, { effectiveFrom: e.target.value })} /></td>
            <td className="w-32 px-1 py-1"><Input aria-label={`Valid to ${l.material}`} type="date" className={cell} disabled={l.end} value={l.effectiveTo} onChange={e => update(open, i, { effectiveTo: e.target.value })} /></td>
            <td className="w-16 px-1 py-1"><Input aria-label="MOQ" type="number" className={cell} value={l.moq ?? ''} onChange={e => update(open, i, { moq: e.target.value === '' ? undefined : Number(e.target.value) })} /></td>
            <td className="w-16 px-1 py-1"><Input aria-label="Incoterm" className={cell} value={l.incoterm ?? ''} onChange={e => update(open, i, { incoterm: e.target.value || undefined })} /></td>
            <td className="w-14 px-1 py-1"><Input aria-label="Lead time days" type="number" className={cell} value={l.leadDays ?? ''} onChange={e => update(open, i, { leadDays: e.target.value === '' ? undefined : Number(e.target.value) })} /></td>
            <td className="w-32 px-1 py-1"><Input aria-label="Volume breaks" className={cell} placeholder="5000:23.5; 20000:22" defaultValue={breaksText(l.breaks)} onBlur={e => update(open, i, { breaks: parseBreaks(e.target.value) })} /></td>
            <td className="w-32 px-1 py-1"><Input aria-label={`Reason ${l.material}`} className={cell} value={l.reason} onChange={e => update(open, i, { reason: e.target.value })} /></td>
            <td className="px-1 py-1">{l.isNew ? <Button size="icon" variant="ghost" aria-label="Remove line" onClick={() => saveEdition({ ...open, lines: lines.filter((_, j) => j !== i) })}><Trash2 className="size-4" /></Button> : <Button size="icon" variant="ghost" aria-label={l.end ? 'Keep line' : 'End line'} title={l.end ? 'Keep line' : 'End this line from the From date'} onClick={() => update(open, i, { end: !l.end })}>{l.end ? <Undo2 className="size-4" /> : <X className="size-4" />}</Button>}</td>
          </tr>)}</tbody></table></div>
        {errs.length > 0 && <ul role="alert" className="max-h-32 overflow-auto text-xs text-unfavorable">{errs.map(e => <li key={e}>{e}</li>)}</ul>}
        <div className="flex flex-wrap gap-2"><Button variant="outline" onClick={() => { toast.success('Draft saved · session only'); }}><Save className="size-4" />Save draft</Button>
          <Button disabled={errs.length > 0} onClick={() => { const s = submitEdition({ ...open, status: 'Draft' }, prices, DEMO_AS_OF); if (s.status === 'Submitted') { saveEdition(s); toast.success(`v${open.version} sent for approval`); } }}><Send className="size-4" />Submit for approval</Button>
          {open.status === 'Draft' && <Button variant="ghost" onClick={() => saveEdition({ ...open, status: 'Rejected', decisionNote: DISCARDED, decidedBy: open.author, history: ['Discarded by author', ...open.history] })}>Discard</Button>}</div>
      </div>
      <SheetPreview edition={open} lines={lines} status={open.status === 'Rejected' ? 'Rejected · editing' : 'Draft'} />
    </div>}{history}</section>;
}

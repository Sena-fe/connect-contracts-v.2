import { contractCopyText } from '@/lib/contract-copy';
import { paymentTiersText } from '@/lib/contract-extras';
import { Download, FileText, PenLine, ShieldCheck } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Pill } from '@/components/connect/primitives';
import { useRequests } from '@/components/connect/RequestContext';
import { draftTemplateClauses, fmtMoney, currentMaterialPrice, type RepositoryRow } from '@/data/contracts';

type DocClause = { name: string; text: string; tag?: string };

/** Full contract document: parties, key terms, clauses, price schedule and signature block, from the best available source. */
export function ContractDocument({ row }: { row: RepositoryRow }) {
  const { signaturePackets, library, prices } = useRequests();
  const c = row.contract;
  const packets = signaturePackets.filter(p => p.contractId === row.id && p.status !== 'Voided');
  const executed = packets.find(p => p.status === 'Executed');
  const packet = executed ?? packets.at(-1);
  const approved = library.filter(l => l.status === 'Approved' && l.contractTypes.includes(row.type));
  const [clauses, source]: [DocClause[], string] = packet
    ? [packet.document.map(d => ({ name: d.name, text: d.text })), executed ? `Executed copy · approved v${packet.version}` : `Locked approval copy v${packet.version}`]
    : row.draft?.clauses.length
      ? [row.draft.clauses.map(d => ({ name: d.name, text: d.text || '[Wording to be agreed]', tag: d.position === 'Standard' ? undefined : d.position })), `Working draft · v${row.draft.versions.length}`]
      : [draftTemplateClauses(row.type, approved).map(d => ({ name: d.name, text: d.text })), 'Standard terms from the clause library'];
  const copy = packet?.content;
  const lines = copy?.prices ?? prices.filter(p => p.agreementId === row.id);
  const entity = packet?.entity ?? c?.legalEntity ?? row.draft?.entity ?? 'Buyer legal entity';
  const law = copy?.law ?? c?.law ?? row.draft?.law ?? 'England and Wales';
  const payment = copy?.paymentDays ?? c?.paymentTerms ?? row.draft?.paymentDays;
  const paymentTiers = copy?.paymentTiers ?? row.draft?.paymentTiers;
  const tiers = paymentTiers ? paymentTiersText(paymentTiers) : '';
  const scope = copy?.scope ?? row.draft?.scope;
  const value = new Intl.NumberFormat('en-US', {style:'currency',currency:copy?.currency ?? row.currency}).format(packet?.value ?? row.value);
  const status = executed ? 'Executed' : packet ? 'Out for signature' : row.stage;
  const signers = packet?.signers ?? [
    { side: 'Buyer', name: c?.procurementOwner ?? row.owner, email: '', status: 'Not sent', signedAt: null },
    { side: 'Supplier', name: `Authorised signatory, ${row.supplier}`, email: '', status: 'Not sent', signedAt: null },
  ];

  const text = () => [
    `${row.title.toUpperCase()}`, `${row.id} · ${status} · ${source}`, '',
    ...(clauses.some(clause => clause.name.toLowerCase() === 'identification') ? [] : [`Between ${entity} ("Buyer") and ${row.supplier} ("Supplier").`]),
    `Term: ${row.start || '—'} to ${row.end || '—'} · Value: ${value} · Payment: ${tiers || (payment ? `${payment} days` : 'not set')} · Law: ${law}`, '',
    ...clauses.map((cl, i) => `${i + 1}. ${cl.name}\n${cl.text}\n`),
    copy ? contractCopyText(copy) : lines.length ? `SCHEDULE 1 · PRICES\n${lines.map(l => `${l.material} ${l.description} · ${(currentMaterialPrice(l) ?? l.revisions.at(-1))?.price} USD / ${l.priceUnit} ${l.uom}`).join('\n')}\n` : '',
    'SIGNATURES', ...signers.map(s => `${s.side}: ${s.name} · ${s.status}${s.signedAt ? ` · ${s.signedAt}` : ''}`),
    '', 'Connect Contracts demo copy · not legally binding.',
  ].join('\n');
  function download() { const url = URL.createObjectURL(new Blob([text()], { type: 'text/plain' })); const a = document.createElement('a'); a.href = url; a.download = `${row.id}-contract.txt`; a.click(); URL.revokeObjectURL(url); }

  return <div className="min-w-0">
    <div className="mb-3 flex items-center justify-between gap-3 rounded-sm border bg-card px-3 py-2"><div className="flex min-w-0 items-center gap-2 text-sm"><FileText className="size-4 shrink-0 text-muted-foreground"/><span className="truncate font-medium">{row.id} · {row.type} agreement</span><Pill tone={executed ? 'favorable' : 'neutral'}>{status}</Pill></div><Button variant="outline" size="sm" onClick={download}><Download className="size-4" />Download</Button></div>

    <article aria-label="Contract document" className="mx-auto w-full max-w-[820px] rounded-sm border bg-card px-6 py-10 font-serif text-[15px] leading-relaxed sm:px-12">
      <p className="text-center font-sans text-[11px] uppercase tracking-[0.25em] text-muted-foreground">{row.stage === 'Closed' ? 'Closed contract' : executed ? 'Executed agreement' : 'Not executed'} · {row.id}</p>
      <h2 className="mt-3 text-center text-2xl font-semibold">{row.title}</h2>
      <p className="mt-1 text-center text-sm text-muted-foreground">{row.type} agreement</p>

      {!clauses.some(clause => clause.name.toLowerCase() === 'identification') && <p className="mt-8">This agreement is made between <strong>{entity}</strong> (“Buyer”) and <strong>{row.supplier}</strong> (“Supplier”), each a “party”.</p>}

      <section id="doc-terms" className="mt-6 scroll-mt-4 rounded-sm border bg-muted/30 p-4 font-sans text-sm">
        <h3 className="mb-3 text-xs font-semibold uppercase tracking-wider text-muted-foreground">Agreement terms</h3>
        <dl className="grid gap-x-6 gap-y-2 sm:grid-cols-2">
          {[
            ['Effective date', row.start || 'Not set'], ['End date', row.end || (c?.termType==='Perpetual'?'No expiry · perpetual':'Not set')],
            ['Committed value', value], ['Payment terms', tiers || (payment ? `${payment} days` : 'Not set')],
            ['Governing law', law], ['Term', c ? c.termType==='Perpetual'?'Perpetual · termination under contract conditions':c.termType==='Automatic Renewal'?`Auto-renews every ${c.renewalTermMonths} months · ${c.noticeDays} days notice${c.renewalLimit===null?'':` · ${c.renewalLimit} renewals`}`:`Fixed term · ${row.end||'end date not set'}` : 'Per contract clause'],
            ...(c ? [['Liability cap', c.liabilityCap], ['Termination notice', `${c.terminationNoticeDays} days`]] : []),
          ].map(([k, v]) => <div key={k} className="flex justify-between gap-3 border-b border-dashed pb-1"><dt className="text-muted-foreground">{k}</dt><dd className="text-right font-medium">{v}</dd></div>)}
        </dl>
      </section>

      {scope && <section className="mt-8"><h3 className="text-sm font-semibold uppercase tracking-wider">Scope</h3><p className="mt-2">{scope}</p></section>}

      {clauses.map((cl, i) => <section key={i} id={`doc-clause-${i}`} className="mt-7 scroll-mt-4">
        <h3 className="flex items-center gap-2 font-semibold">{i + 1}. {cl.name}{cl.tag && <span className="rounded-sm bg-primary-soft px-1.5 py-0.5 font-sans text-[10px] font-medium">{cl.tag}</span>}</h3>
        <p className="mt-2 text-justify">{cl.text}</p>
      </section>)}
      {clauses.length === 0 && <p className="mt-8 font-sans text-sm text-muted-foreground">No clause wording is recorded for this contract yet.</p>}

      {lines.length > 0 && <section id="doc-prices" className="mt-10 scroll-mt-4">
        <h3 className="font-semibold">Schedule 1 · Prices</h3>
        <table className="mt-3 w-full font-sans text-sm"><thead><tr className="border-b text-left text-xs text-muted-foreground"><th className="py-1.5">Material</th><th>Description</th><th className="text-right">Price</th><th className="text-right">Per</th></tr></thead>
          <tbody>{lines.map(l => { const r = currentMaterialPrice(l) ?? l.revisions.at(-1); const next = l.revisions.find(x => r && x.effectiveFrom > r.effectiveFrom); return <tr key={l.id} className="border-b"><td className="py-1.5 font-medium">{l.material}</td><td>{l.description}</td><td className="text-right tabular-nums">{r?.price.toFixed(2)} {l.currency}{r && <div className="text-[11px] text-muted-foreground">from {r.effectiveFrom}</div>}{next && <div className="text-[11px] text-primary">{next.price.toFixed(2)} from {next.effectiveFrom}</div>}</td><td className="text-right">{l.priceUnit} {l.uom}</td></tr>; })}</tbody></table>
      </section>}

      <section id="doc-signatures" className="mt-12 scroll-mt-4">
        <h3 className="font-semibold">Signatures</h3>
        <p className="mt-1 font-sans text-xs text-muted-foreground">Signed by the authorised representatives of each party.</p>
        <div className="mt-4 grid gap-6 sm:grid-cols-2">{signers.map(s => {
          const signed = s.status === 'Signed';
          return <div key={s.side} className="font-sans text-sm">
            <p className="text-xs uppercase tracking-wider text-muted-foreground">For {s.side === 'Buyer' ? entity : row.supplier}</p>
            <div className={`mt-2 flex h-14 items-end border-b-2 pb-1 ${signed ? 'border-foreground' : 'border-dashed'}`}>
              {signed ? <span className="flex items-center gap-2 font-serif text-xl italic"><PenLine className="size-4 text-favorable" />{s.name}</span> : <span className="text-xs text-muted-foreground">{s.status === 'Not sent' ? 'Awaiting signature packet' : `Awaiting signature · ${s.status}`}</span>}
            </div>
            <p className="mt-1 font-medium">{s.name}</p>
            <p className="text-xs text-muted-foreground">{signed ? <span className="inline-flex items-center gap-1 text-favorable"><ShieldCheck className="size-3" />Signed {s.signedAt}</span> : s.side + ' signatory'}</p>
          </div>;
        })}</div>
      </section>
      <p className="mt-10 border-t pt-3 text-center font-sans text-[11px] text-muted-foreground">Contract preview assembled from recorded contract terms. Use Files to open the uploaded executed document.</p>
    </article>
  </div>;
}

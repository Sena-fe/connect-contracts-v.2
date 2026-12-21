import { contractCopyText } from '@/lib/contract-copy';
import { paymentTiersText } from '@/lib/contract-extras';
import abinbevLogo from '@/assets/abinbev-logo.png';
import { Download, FileText, PenLine, ShieldCheck } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Pill } from '@/components/connect/primitives';
import { useRequests } from '@/components/connect/RequestContext';
import { CONTRACTS, draftTemplateClauses, fmtMoney, currentMaterialPrice, type RepositoryRow } from '@/data/contracts';

type DocClause = { name: string; text: string; tag?: string };

/** Full contract document: parties, key terms, clauses, price schedule and signature block, from the best available source. */
export function ContractDocument({ row }: { row: RepositoryRow }) {
  const { signaturePackets, library, prices } = useRequests();
  const c = row.contract;
  const parentContract = c?.parentId ? CONTRACTS.find(contract => contract.id === c.parentId) : undefined;
  const isAmendment = row.type === 'Amendment' && Boolean(parentContract);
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
  const entity = packet?.entity ?? (isAmendment ? parentContract?.legalEntity : c?.legalEntity ?? row.draft?.entity) ?? 'Buyer legal entity';
  const supplier = isAmendment ? parentContract?.supplier ?? row.supplier : row.supplier;
  const law = copy?.law ?? c?.law ?? row.draft?.law ?? 'England and Wales';
  const payment = copy?.paymentDays ?? c?.paymentTerms ?? row.draft?.paymentDays;
  const paymentTiers = copy?.paymentTiers ?? row.draft?.paymentTiers;
  const tiers = paymentTiers ? paymentTiersText(paymentTiers) : '';
  const scope = copy?.scope ?? row.draft?.scope;
  const includeSow = row.type === 'MSA' && Boolean(row.draft?.includeInitialSow);
  const value = new Intl.NumberFormat('en-US', {style:'currency',currency:copy?.currency ?? row.currency}).format(packet?.value ?? row.value);
  const status = executed ? 'Executed' : packet ? 'Out for signature' : row.stage;
  const signers = packet?.signers ?? [
    { side: 'Buyer', name: c?.procurementOwner ?? row.owner, email: '', status: 'Not sent', signedAt: null },
    { side: 'Supplier', name: `Authorised signatory, ${row.supplier}`, email: '', status: 'Not sent', signedAt: null },
  ];
  const amendmentChanges: { label: string; before: string; after: string }[] = [];
  if (isAmendment && parentContract) {
    if (row.end !== parentContract.end) amendmentChanges.push({ label: 'Agreement end date', before: parentContract.end, after: row.end });
    if (row.value !== parentContract.value) amendmentChanges.push({ label: 'Committed value', before: fmtMoney(parentContract.value), after: value });
    const amendmentPayment = Number(row.draft?.paymentDays ?? row.contract?.paymentTerms);
    if (Number.isFinite(amendmentPayment) && amendmentPayment !== parentContract.paymentTerms) amendmentChanges.push({ label: 'Payment terms', before: `${parentContract.paymentTerms} days`, after: `${amendmentPayment} days` });
    if (law !== (parentContract.law ?? law)) amendmentChanges.push({ label: 'Governing law', before: parentContract.law ?? 'Not recorded', after: law });
  }

  const text = () => isAmendment && parentContract ? [
    'CONTRACT AMENDMENT', `${row.id} · ${status}`, '',
    `This Amendment modifies ${parentContract.id} · ${parentContract.title}, between ${parentContract.legalEntity} ("Buyer") and ${parentContract.supplier} ("Supplier").`,
    'Amendment effective date: Date of last signature', '',
    'AMENDMENTS',
    ...(amendmentChanges.length ? amendmentChanges.map(change => `${change.label}: ${change.before} → ${change.after}`) : ['See the amendment provisions below for the agreed changes.']),
    '', ...clauses.map(clause => `${clause.name}\n${clause.text}\n`),
    'Except for the changes expressly stated in this Amendment, the underlying agreement and any previous amendments remain unchanged and in full force.',
    '', 'SIGNATURES', ...signers.map(s => `${s.side}: ${s.name} · ${s.status}${s.signedAt ? ` · ${s.signedAt}` : ''}`),
    '', 'Connect Contracts demo copy · not legally binding.',
  ].join('\n') : [
    `${row.title.toUpperCase()}`, `${row.id} · ${status} · ${source}`, '',
    ...(clauses.some(clause => clause.name.toLowerCase() === 'identification') ? [] : [`Between ${entity} ("Buyer") and ${row.supplier} ("Supplier").`]),
    `Term: ${row.start || '—'} to ${row.end || '—'} · Value: ${value} · Payment: ${tiers || (payment ? `${payment} days` : 'not set')} · Law: ${law}`, '',
    ...clauses.map((cl, i) => `${i + 1}. ${cl.name}\n${cl.text}\n`),
    ...(includeSow ? ['STATEMENT OF WORK · INCORPORATED INTO THIS MASTER AGREEMENT', '', '1. SERVICES AND DELIVERABLES', scope || 'Scope and deliverables to be defined.', '', `SOW period: ${row.start || '—'} to ${row.end || '—'}`, `SOW value: ${value}`, 'This Statement of Work forms part of the Master Agreement and is subject to its terms.'] : []),
    copy ? contractCopyText(copy) : lines.length ? `SCHEDULE 1 · PRICES\n${lines.map(l => `${l.material} ${l.description} · ${(currentMaterialPrice(l) ?? l.revisions.at(-1))?.price} USD / ${l.priceUnit} ${l.uom}`).join('\n')}\n` : '',
    'SIGNATURES', ...signers.map(s => `${s.side}: ${s.name} · ${s.status}${s.signedAt ? ` · ${s.signedAt}` : ''}`),
    '', 'Connect Contracts demo copy · not legally binding.',
  ].join('\n');
  function download() { const url = URL.createObjectURL(new Blob([text()], { type: 'text/plain' })); const a = document.createElement('a'); a.href = url; a.download = `${row.id}-contract.txt`; a.click(); URL.revokeObjectURL(url); }

  return <div className="min-w-0">
    <div className="mb-3 flex items-center justify-between gap-3 rounded-sm border bg-card px-3 py-2"><div className="flex min-w-0 items-center gap-2 text-sm"><FileText className="size-4 shrink-0 text-muted-foreground"/><span className="truncate font-medium">{row.id} · {row.type} agreement</span><Pill tone={executed ? 'favorable' : 'neutral'}>{status}</Pill></div><Button variant="outline" size="sm" onClick={download}><Download className="size-4" />Download</Button></div>

    <article aria-label="Contract document" className="mx-auto w-full max-w-[820px] border border-[#c9cdd2] bg-white px-6 py-10 font-sans text-[14px] leading-relaxed text-[#20242b] sm:px-12">
      <div className="mb-5 flex items-start justify-between gap-4"><img src={abinbevLogo} alt="AB InBev" className="h-7 max-w-36 object-contain object-left"/><p className="pt-1 text-right text-[11px] font-medium tracking-wide text-[#424852]">Agreement Reference No. {row.id}</p></div>
      <p className="mt-5 text-center text-[11px] font-semibold uppercase tracking-[0.18em] text-[#424852]">{isAmendment ? 'Amendment instrument' : row.stage === 'Closed' ? 'Closed contract' : executed ? 'Executed agreement' : 'Draft agreement'}</p>
      <h2 className="mt-2 text-center text-xl font-bold uppercase tracking-wide">{isAmendment ? `Amendment to ${parentContract?.title}` : row.type === 'MSA' ? 'Master Agreement (Services)' : row.title}</h2>
      <p className="mt-1 text-center text-xs uppercase tracking-[0.14em] text-[#424852]">{isAmendment ? `Amends agreement ${parentContract?.id}` : `${row.type} agreement`}</p>

      {isAmendment && parentContract && <section className="mt-8 rounded-sm border bg-muted/30 p-4 font-sans text-sm"><h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Underlying agreement</h3><dl className="mt-3 grid gap-x-6 gap-y-2 sm:grid-cols-2">{[['Agreement', `${parentContract.id} · ${parentContract.title}`], ['Parties', `${parentContract.legalEntity} and ${parentContract.supplier}`], ['Original term', `${parentContract.start} to ${parentContract.end}`]].map(([label, content]) => <div key={label} className="border-b border-dashed pb-1"><dt className="text-muted-foreground">{label}</dt><dd className="mt-0.5 font-medium">{content}</dd></div>)}</dl><p className="mt-3">This amendment takes effect on <strong>the date of last signature</strong>.</p></section>}

      {isAmendment && <section className="mt-8"><h3 className="text-sm font-semibold uppercase tracking-wider">Changes made by this amendment</h3>{amendmentChanges.length ? <dl className="mt-3 space-y-3">{amendmentChanges.map(change => <div key={change.label} className="rounded-sm border p-3"><dt className="font-sans text-xs font-semibold text-muted-foreground">{change.label}</dt><dd className="mt-1"><span className="text-muted-foreground line-through">{change.before}</span><span className="mx-2 text-muted-foreground">→</span><strong>{change.after}</strong></dd></div>)}</dl> : <p className="mt-2 text-sm">The agreed changes are set out in the amendment provisions below.</p>}</section>}

      {!isAmendment && !clauses.some(clause => clause.name.toLowerCase() === 'identification') && <><p className="mt-6 text-center text-xs font-bold uppercase tracking-[0.16em]">Between</p><ol className="mt-2 list-decimal space-y-1 pl-6"><li><strong>{entity}</strong> (the “Buyer”)</li><li><strong>{row.supplier}</strong> (the “Supplier”)</li></ol><p className="mt-5 text-center text-xs font-bold uppercase tracking-[0.16em]">It is agreed as follows</p></>}

      {!isAmendment && <section id="doc-terms" className="mt-6 scroll-mt-4 font-sans text-sm">
        <h3 className="mb-3 border-b border-[#424852] pb-1 text-xs font-bold uppercase tracking-wider">Schedule 1 · Commercial Terms</h3>
        <dl className="grid gap-x-6 gap-y-0 sm:grid-cols-2">
          {[
            ['Effective date', row.start || 'Not set'], ['End date', row.end || (c?.termType==='Perpetual'?'No expiry · perpetual':'Not set')],
            ['Committed value', value], ['Payment terms', tiers || (payment ? `${payment} days` : 'Not set')],
            ['Governing law', law], ['Term', c ? c.termType==='Perpetual'?'Perpetual · termination under contract conditions':c.termType==='Automatic Renewal'?`Auto-renews every ${c.renewalTermMonths} months · ${c.noticeDays} days notice${c.renewalLimit===null?'':` · ${c.renewalLimit} renewals`}`:`Fixed term · ${row.end||'end date not set'}` : 'Per contract clause'],
            ...(c ? [['Liability cap', c.liabilityCap], ['Termination notice', `${c.terminationNoticeDays} days`]] : []),
          ].map(([k, v]) => <div key={k} className="flex justify-between gap-3 border-b border-[#c9cdd2] py-1.5"><dt>{k}</dt><dd className="text-right font-medium">{v}</dd></div>)}
        </dl>
      </section>}

      {!isAmendment && scope && <section className="mt-8"><h3 className="text-xs font-bold uppercase tracking-wider">1. Scope and Deliverables</h3><p className="mt-2 text-justify">{scope}</p></section>}

      {clauses.map((cl, i) => <section key={i} id={`doc-clause-${i}`} className="mt-7 scroll-mt-4">
        <h3 className="flex items-center gap-2 text-xs font-bold uppercase tracking-wide">{i + 2}. {cl.name}{cl.tag && <span className="border border-[#aeb4bc] px-1.5 py-0.5 font-sans text-[10px] font-medium normal-case">{cl.tag}</span>}</h3>
        <p className="mt-2 text-justify">{cl.text}</p>
      </section>)}
      {clauses.length === 0 && <p className="mt-8 font-sans text-sm text-muted-foreground">No clause wording is recorded for this contract yet.</p>}

      {!isAmendment && includeSow && <section className="mt-10 border-t-2 border-[#424852] pt-5"><p className="text-center text-[10px] font-semibold uppercase tracking-wide text-[#424852]">Statement of Work · incorporated into this MSA</p><h3 className="mt-2 text-center text-base font-bold uppercase tracking-wide">Statement of Work</h3><p className="mt-4 text-justify">This Statement of Work describes the project-specific services and deliverables provided under this Master Agreement. It forms part of this agreement and is subject to its terms.</p><h4 className="mt-5 text-xs font-bold uppercase tracking-wide">1. Services and deliverables</h4><p className="mt-2 text-justify">{scope || 'Scope and deliverables to be defined.'}</p><dl className="mt-5 grid grid-cols-2 gap-x-6 border-y border-[#c9cdd2] py-3 text-xs"><div className="border-b py-2"><dt className="font-semibold uppercase tracking-wide">SOW period</dt><dd className="mt-1">{row.start||'—'} to {row.end||'—'}</dd></div><div className="border-b py-2"><dt className="font-semibold uppercase tracking-wide">SOW value</dt><dd className="mt-1">{value}</dd></div></dl></section>}

      {!isAmendment && lines.length > 0 && <section id="doc-prices" className="mt-10 scroll-mt-4">
        <h3 className="font-semibold">Schedule 1 · Prices</h3>
        <table className="mt-3 w-full font-sans text-sm"><thead><tr className="border-b text-left text-xs text-muted-foreground"><th className="py-1.5">Material</th><th>Description</th><th className="text-right">Price</th><th className="text-right">Per</th></tr></thead>
          <tbody>{lines.map(l => { const r = currentMaterialPrice(l) ?? l.revisions.at(-1); const next = l.revisions.find(x => r && x.effectiveFrom > r.effectiveFrom); return <tr key={l.id} className="border-b"><td className="py-1.5 font-medium">{l.material}</td><td>{l.description}</td><td className="text-right tabular-nums">{r?.price.toFixed(2)} {l.currency}{r && <div className="text-[11px] text-muted-foreground">from {r.effectiveFrom}</div>}{next && <div className="text-[11px] text-primary">{next.price.toFixed(2)} from {next.effectiveFrom}</div>}</td><td className="text-right">{l.priceUnit} {l.uom}</td></tr>; })}</tbody></table>
      </section>}

      <section id="doc-signatures" className="mt-12 scroll-mt-4">
        <h3 className="text-xs font-bold uppercase tracking-wide">Signatures</h3>
        <p className="mt-1 font-sans text-xs text-muted-foreground">Signed by the authorised representatives of each party.</p>
        <div className="mt-4 grid gap-6 sm:grid-cols-2">{signers.map(s => {
          const signed = s.status === 'Signed';
          return <div key={s.side} className="border border-[#c9cdd2] p-3 font-sans text-sm">
            <p className="text-xs uppercase tracking-wider text-muted-foreground">For {s.side === 'Buyer' ? entity : supplier}</p>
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

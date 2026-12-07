import { useEffect, useState } from 'react';
import { Link } from '@tanstack/react-router';
import { ArrowUpRight, Download, FileText } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';
import { useRequests } from '@/components/connect/RequestContext';
import { PdfReader } from './PdfReader';
import { newRepositoryState, fmtMoney, type RepositoryRow } from '@/data/contracts';
import { SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { ContractDocument } from '@/components/connect/ContractDocument';
import { ContractOutlineAgreements } from '@/components/connect/OutlineAgreements';

export function RepositoryPreview({ row, expired = false, canRenew = false }: { row: RepositoryRow; expired?: boolean; canRenew?: boolean }) {
  const context = useRequests();
  const record = context.repositoryRecords.find(r => r.id === row.id) ?? newRepositoryState(row);
  const revisions = record.files.flatMap(f => [...f.revisions].reverse().map(v => ({ ...v, key: `${f.id}:${v.version}` })));
  const [fileKey, setFileKey] = useState(() => revisions.find(v => v.mime === 'application/pdf')?.key ?? revisions[0]?.key ?? '');
  const file = revisions.find(v => v.key === fileKey) ?? revisions[0];
  const [pdfUrl, setPdfUrl] = useState('');
  useEffect(() => {
    if (!file?.dataUrl || file.mime !== 'application/pdf') { setPdfUrl(''); return; }
    const encoded = file.dataUrl.split(',')[1];
    if (!encoded) return;
    const bytes = Uint8Array.from(atob(encoded), c => c.charCodeAt(0));
    const url = URL.createObjectURL(new Blob([bytes], { type: 'application/pdf' }));
    setPdfUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [file?.dataUrl, file?.mime]);
  const details = [
    ['Supplier', row.supplier], ['Status', row.stage], ['Contract type', row.type],
    ['Committed value', fmtMoney(row.value)], ['Start', row.start || 'Not set'], ['End', row.end || 'Not set'],
    ['Owner', record.owner], ['Legal entity', row.legalEntity], ['Business unit', record.businessUnit],
    ['Version', String(row.version)], ['Cost center', record.costCenter || 'Unassigned'],
    ['Governing law', row.contract?.law ?? row.draft?.law ?? 'Not set'],
    ['Payment terms', `${row.contract?.paymentTerms ?? row.draft?.paymentDays ?? 'Not set'} days`],
    ['Confidentiality', record.confidentiality], ['Tags', record.tags || 'None'], ['Notes', record.notes || 'None'],
    ...(row.contract ? [
      ['Category', row.contract.category], ['Subcategory', row.contract.subcategory],
      ['Requester', row.contract.requester], ['Procurement owner', row.contract.procurementOwner],
      ['Legal owner', row.contract.legalOwner], ['Business unit', row.contract.businessUnit],
      ['Sourcing event', row.contract.sourcingEvent || 'Not recorded'], ['Purchase order', row.contract.purchaseOrder || 'Not recorded'],
      ['Parent agreement', row.contract.parentId || 'Standalone'], ['Renewal', row.contract.autoRenew ? `${row.contract.renewalTermMonths} months · ${row.contract.noticeDays} days notice` : 'No automatic renewal'],
      ['Termination notice', `${row.contract.terminationNoticeDays} days`], ['Liability cap', row.contract.liabilityCap],
      ['Personal data', row.contract.gdpr ? 'Processed' : 'Not processed'], ['DPA', row.contract.dpa ? 'Recorded' : 'Not recorded'],
      ['Document origin', row.contract.documentOrigin], ['Value basis', row.contract.valueBasis],
    ] : row.draft ? [
      ['Category', row.draft.category || 'Not set'], ['Subcategory', row.draft.subcategory || 'Not set'],
      ['Requester', 'Not recorded'],
      ['Business need', row.draft.businessNeed || 'Not recorded'], ['Scope', row.draft.scope || 'Not recorded'],
      ['Source document', row.draft.sourceName || 'Not recorded'], ['Document origin', row.draft.origin],
      ['Country / zone', [row.draft.country, row.draft.zone].filter(Boolean).join(' · ') || 'Not set'],
      ['Sourcing event', row.draft.sourcingEvent || 'Not recorded'], ['Parent agreement', row.draft.parentId || 'Standalone'],
      ['Payment terms', `${row.draft.paymentDays || 'Not set'} days`], ['Governing law', row.draft.law || 'Not set'],
      ['Personal data', row.draft.personalData ? 'Processed' : 'Not processed'],
    ] : []),
  ];
  const seededPreview = file?.note === 'Illustrative source copy';
  const periodStart = row.start ? new Date(`${row.start}T00:00:00`).getTime() : NaN;
  const periodEnd = row.end ? new Date(`${row.end}T00:00:00`).getTime() : NaN;
  const today = new Date(); today.setHours(0,0,0,0);
  const validityProgress = Number.isFinite(periodStart) && Number.isFinite(periodEnd) && periodEnd > periodStart ? Math.max(0,Math.min(1,(today.getTime()-periodStart)/(periodEnd-periodStart))) : 0;
  const daysRemaining = Number.isFinite(periodEnd) ? Math.ceil((periodEnd-today.getTime())/86400000) : null;
  return <div aria-label="Contract preview" className="min-w-0">
    <SheetHeader className="border-b p-5 pr-14 text-left">
      <SheetDescription>{row.id} · {row.stage} · Version {row.version}</SheetDescription>
      <SheetTitle className="break-words text-base">{row.title}</SheetTitle>
      {expired ? <div className="mt-2 grid grid-cols-2 gap-2">
        {canRenew && <Button asChild size="lg" className="bg-[#f4c542] text-[#20242b] hover:bg-[#e7b934]"><Link to="/renewals" search={{contractId: row.id}}>Renew</Link></Button>}
        <Button asChild variant="outline" size="lg" className={canRenew ? '' : 'col-span-2'}><Link to="/repository/$id" params={{id: row.id}}>Open full contract<ArrowUpRight className="size-4"/></Link></Button>
      </div> : <Button asChild size="lg" className="mt-2 w-full bg-[#f4c542] text-[#20242b] hover:bg-[#e7b934]"><Link to="/repository/$id" params={{id: row.id}}>Open full contract<ArrowUpRight className="size-4"/></Link></Button>}
    </SheetHeader>
    <Tabs defaultValue="details" className="gap-0">
      <div className="border-b px-4"><TabsList className="h-auto gap-4 rounded-none bg-transparent p-0"><TabsTrigger value="details" className="rounded-none border-b-2 border-transparent px-1 py-3 data-[state=active]:border-primary data-[state=active]:bg-transparent data-[state=active]:shadow-none">Overview</TabsTrigger><TabsTrigger value="document" className="rounded-none border-b-2 border-transparent px-1 py-3 data-[state=active]:border-primary data-[state=active]:bg-transparent data-[state=active]:shadow-none"><FileText className="mr-1.5 size-4"/>Document</TabsTrigger><TabsTrigger value="outline" className="rounded-none border-b-2 border-transparent px-1 py-3 data-[state=active]:border-primary data-[state=active]:bg-transparent data-[state=active]:shadow-none">Outline Agreements</TabsTrigger></TabsList></div>
      <TabsContent value="details" className="max-h-[70vh] space-y-5 overflow-y-auto px-5 pb-5 pt-4">
        <section><h3 className="mb-3 text-sm font-semibold">Agreement period</h3><dl className="grid grid-cols-2 gap-4"><div><dt className="text-xs text-muted-foreground">Effective date</dt><dd className="mt-1 text-sm font-medium">{row.start||'Not set'}</dd></div><div><dt className="text-xs text-muted-foreground">Expiration date</dt><dd className="mt-1 text-sm font-medium">{row.end||'Not set'}</dd></div></dl><div className="mt-4 h-1.5 rounded-full bg-muted"><div className="h-full rounded-full bg-primary transition-[width]" style={{width:`${validityProgress*100}%`}}/></div><div className="mt-2 flex justify-between text-[11px] text-muted-foreground"><span>Contract validity</span><span>{daysRemaining===null?'End date not set':daysRemaining<0?'Expired':`Expires in ${daysRemaining} days`}</span></div></section>
        <section className="border-t pt-4"><h3 className="mb-3 text-sm font-semibold">Commercial terms</h3><dl className="grid grid-cols-2 gap-4"><div><dt className="text-xs text-muted-foreground">Committed value</dt><dd className="mt-1 text-lg font-semibold">{fmtMoney(row.value)}</dd></div><div><dt className="text-xs text-muted-foreground">Payment terms</dt><dd className="mt-1 text-sm font-semibold">{row.contract?.paymentTerms??row.draft?.paymentDays??'Not set'} days</dd></div></dl></section>
        <section className="border-t pt-4"><h3 className="mb-3 text-sm font-semibold">Contracting parties</h3><dl className="grid grid-cols-2 gap-4"><div><dt className="text-xs text-muted-foreground">Supplier</dt><dd className="mt-1 text-sm font-medium">{row.supplier}</dd></div><div><dt className="text-xs text-muted-foreground">Legal entity</dt><dd className="mt-1 text-sm font-medium">{row.legalEntity}</dd></div></dl></section>
        <section className="border-t pt-4"><h3 className="mb-3 text-sm font-semibold">Contract ownership</h3><dl className="grid grid-cols-2 gap-4"><div><dt className="text-xs text-muted-foreground">Contract owner</dt><dd className="mt-1 text-sm font-medium">{record.owner}</dd></div><div><dt className="text-xs text-muted-foreground">Procurement owner</dt><dd className="mt-1 text-sm font-medium">{row.contract?.procurementOwner||record.owner}</dd></div><div><dt className="text-xs text-muted-foreground">Legal owner</dt><dd className="mt-1 text-sm font-medium">{row.contract?.legalOwner||'Not assigned'}</dd></div></dl></section>
        <section className="border-t pt-4"><h3 className="mb-3 text-sm font-semibold">Classification</h3><dl className="grid grid-cols-2 gap-4">{details.filter(([label])=>Boolean(label)&&['Category','Subcategory','Business unit','Cost center'].includes(label!)).map(([label,value])=><div key={label}><dt className="text-xs text-muted-foreground">{label}</dt><dd className="mt-1 text-sm font-medium">{value??'Not set'}</dd></div>)}</dl></section>
        <details className="border-t pt-4"><summary className="cursor-pointer text-sm font-medium">Additional details</summary><dl className="mt-3 grid grid-cols-2 gap-3">{details.filter(([label])=>Boolean(label)&&!['Supplier','Status','Contract type','Committed value','Start','End','Owner','Legal entity','Business unit','Category','Subcategory','Cost center','Payment terms'].includes(label!)).map(([label,value])=><div key={label} className="border-b pb-2"><dt className="text-xs text-muted-foreground">{label}</dt><dd className="mt-1 text-sm">{value??'Not set'}</dd></div>)}</dl></details>
      </TabsContent>
      <TabsContent value="outline" className="max-h-[70vh] overflow-y-auto px-5 pb-5 pt-4"><ContractOutlineAgreements contractId={row.id} value={row.value}/></TabsContent>
      <TabsContent value="document" className="min-w-0">
        {!seededPreview && <div className="flex items-center gap-2 border-y p-3"><select aria-label="Document version" value={file?.key ?? ''} onChange={e=>setFileKey(e.target.value)} className="min-w-0 flex-1 rounded-sm border bg-background p-2 text-xs">{revisions.map(v=><option key={v.key} value={v.key}>{v.name} · v{v.version}</option>)}</select>{file&&<Button variant="ghost" size="icon" aria-label="Download document" title="Download document" onClick={()=>{const url=file.dataUrl||URL.createObjectURL(new Blob([file.text],{type:file.mime}));const a=document.createElement('a');a.href=url;a.download=file.name;a.click();if(!file.dataUrl)URL.revokeObjectURL(url);}}><Download className="size-4"/></Button>}</div>}
        {file?.mime === 'application/pdf' && !seededPreview ? (pdfUrl ? <PdfReader key={pdfUrl} url={pdfUrl}/> : <p className="p-4 text-sm text-muted-foreground">Loading PDF…</p>) : seededPreview ? <><p className="border-b bg-muted/30 px-4 py-2 text-xs text-muted-foreground">Preview assembled from the contract record · the uploaded executed file remains in Files</p><ContractDocument row={row}/></> : file?.text ? <pre className="h-[65vh] min-h-80 overflow-y-auto whitespace-pre-wrap break-words p-4 font-sans text-sm leading-relaxed">{file.text}</pre> : <div className="p-4 text-sm text-muted-foreground"><p>No readable PDF is attached.</p><Button asChild variant="link" className="px-0"><Link to="/repository/$id" params={{id:row.id}}>Manage contract files <ArrowUpRight className="size-4"/></Link></Button></div>}
      </TabsContent>
    </Tabs>
  </div>;
}

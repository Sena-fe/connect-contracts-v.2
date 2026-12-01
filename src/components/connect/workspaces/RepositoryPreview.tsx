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

export function RepositoryPreview({ row }: { row: RepositoryRow }) {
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
  return <div aria-label="Contract preview" className="min-w-0">
    <SheetHeader className="border-b p-5 pr-14 text-left">
      <SheetDescription>{row.id} · {row.draft ? 'Contract draft' : 'Contract'}</SheetDescription>
      <SheetTitle className="break-words text-base">{row.title}</SheetTitle>
      <Button asChild variant="outline" size="sm" className="mt-2 w-fit"><Link to="/repository/$id" params={{id: row.id}}>Open full contract<ArrowUpRight className="size-4"/></Link></Button>
    </SheetHeader>
    <Tabs defaultValue="details" className="gap-0">
      <div className="border-b px-4"><TabsList className="h-auto gap-4 rounded-none bg-transparent p-0"><TabsTrigger value="details" className="rounded-none border-b-2 border-transparent px-1 py-3 data-[state=active]:border-primary data-[state=active]:bg-transparent data-[state=active]:shadow-none">Details</TabsTrigger><TabsTrigger value="document" className="rounded-none border-b-2 border-transparent px-1 py-3 data-[state=active]:border-primary data-[state=active]:bg-transparent data-[state=active]:shadow-none"><FileText className="mr-1.5 size-4"/>Document</TabsTrigger></TabsList></div>
      <TabsContent value="details" className="max-h-[70vh] overflow-y-auto px-4 pb-5"><dl className="grid grid-cols-2 gap-x-4 gap-y-3 text-sm">{details.map(([label,value])=><div key={label} className="min-w-0 border-b pb-2"><dt className="text-xs text-muted-foreground">{label}</dt><dd className="mt-1 break-words">{value}</dd></div>)}</dl></TabsContent>
      <TabsContent value="document" className="min-w-0">
        {!seededPreview && <div className="flex items-center gap-2 border-y p-3"><select aria-label="Document version" value={file?.key ?? ''} onChange={e=>setFileKey(e.target.value)} className="min-w-0 flex-1 rounded-sm border bg-background p-2 text-xs">{revisions.map(v=><option key={v.key} value={v.key}>{v.name} · v{v.version}</option>)}</select>{file&&<Button variant="ghost" size="icon" aria-label="Download document" title="Download document" onClick={()=>{const url=file.dataUrl||URL.createObjectURL(new Blob([file.text],{type:file.mime}));const a=document.createElement('a');a.href=url;a.download=file.name;a.click();if(!file.dataUrl)URL.revokeObjectURL(url);}}><Download className="size-4"/></Button>}</div>}
        {file?.mime === 'application/pdf' && !seededPreview ? (pdfUrl ? <PdfReader key={pdfUrl} url={pdfUrl}/> : <p className="p-4 text-sm text-muted-foreground">Loading PDF…</p>) : seededPreview ? <><p className="border-b bg-muted/30 px-4 py-2 text-xs text-muted-foreground">Preview assembled from the contract record · the uploaded executed file remains in Files</p><ContractDocument row={row}/></> : file?.text ? <pre className="h-[65vh] min-h-80 overflow-y-auto whitespace-pre-wrap break-words p-4 font-sans text-sm leading-relaxed">{file.text}</pre> : <div className="p-4 text-sm text-muted-foreground"><p>No readable PDF is attached.</p><Button asChild variant="link" className="px-0"><Link to="/repository/$id" params={{id:row.id}}>Manage contract files <ArrowUpRight className="size-4"/></Link></Button></div>}
      </TabsContent>
    </Tabs>
  </div>;
}

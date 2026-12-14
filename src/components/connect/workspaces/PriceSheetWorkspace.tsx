import { Input } from "@/components/ui/input";
import { useState } from 'react';
import { ArrowLeft, Pencil, Save, Search } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { PageHeader, SummaryStrip } from '@/components/connect/primitives';
import { DataTable } from '@/components/connect/DataTable';
import { useRequests } from '@/components/connect/RequestContext';
import { contractRecords } from '@/lib/contract-records';
import { DEMO_AS_OF, currentMaterialPrice } from '@/data/contracts';
import { priceWarning } from '@/lib/contract-extras';
import { priceSheetErrors, type PriceSheetRecord } from '@/lib/price-sheets';
import { MaterialPricesWorkspace } from './MaterialPricesWorkspace';
import { PriceSheetUpload } from './PriceSheetUpload';
import { PriceSheetEditions, sheetEditionStatus } from './PriceSheetEditions';
import { Pill } from '@/components/connect/primitives';
import { usePersona } from '@/components/connect/PersonaContext';
import { canAct, rowsForPersona } from '@/lib/personas';
const field='w-full rounded-sm border bg-background px-3 py-2 text-sm';
export function PriceSheetWorkspace({contractId}: {contractId?: string | undefined}) {
 const context=useRequests(); const {priceSheets,savePriceSheet,prices,editions}=context; const contracts=contractRecords(context).contracts;
 const {persona}=usePersona(); const own=rowsForPersona(persona,priceSheets.map(s=>({...s,supplier:contracts.find(c=>c.id===s.contractId)?.supplier??''}))); const ownIds=new Set(own.map(s=>s.id));
 const [selected,setSelected]=useState<string|null>(null); const [query,setQuery]=useState(''); const [editing,setEditing]=useState<PriceSheetRecord|null>(null); const [errors,setErrors]=useState<string[]>([]);
 const sheet=priceSheets.filter(s=>ownIds.has(s.id)).find(s=>contractId?s.contractId===contractId:s.id===selected);
 const visible=priceSheets.filter(s=>ownIds.has(s.id)).filter(s=>`${s.title} ${s.contractId} ${contracts.find(c=>c.id===s.contractId)?.supplier} ${s.applicability}`.toLowerCase().includes(query.toLowerCase()));
 const nextChange=(id:string)=>prices.filter(p=>p.agreementId===id).flatMap(p=>p.revisions.filter(r=>r.effectiveFrom>DEMO_AS_OF&&r.effectiveTo>=r.effectiveFrom).map(r=>({...r,material:p.material}))).sort((a,b)=>a.effectiveFrom.localeCompare(b.effectiveFrom))[0];
 const attention=(id:string)=>prices.filter(p=>p.agreementId===id&&priceWarning(currentMaterialPrice(p),DEMO_AS_OF,(p.revisions.at(-1)?.effectiveFrom??'')>DEMO_AS_OF)).length;
 return <>
 {!contractId&&<PageHeader eyebrow="Contracts" title="Price sheets"/>}
 {sheet?<>
 <div className="mb-4 flex flex-wrap items-center gap-3">{!contractId&&<Button variant="ghost" size="icon" aria-label="Back to sheets" onClick={()=>setSelected(null)}><ArrowLeft className="h-4 w-4"/></Button>}<div className="min-w-0 flex-1"><h2 className="break-words text-lg font-semibold">{sheet.title}</h2><span className="text-xs text-muted-foreground">{sheet.id}</span></div>{canAct(persona,'priceSheet.edit')&&<Button variant="outline" onClick={()=>{setEditing({...sheet});setErrors([]);}}><Pencil className="h-4 w-4"/>Edit sheet</Button>}</div>
 <dl className="mb-5 grid gap-4 border-y py-4 text-sm sm:grid-cols-3"><div><dt className="text-muted-foreground">Contract</dt><dd>{sheet.contractId}</dd></div><div><dt className="text-muted-foreground">Applicability</dt><dd className="break-words">{sheet.applicability}</dd></div><div><dt className="text-muted-foreground">Due date</dt><dd>{sheet.dueDate}</dd></div></dl>
  <PriceSheetEditions sheet={sheet}/>
  <div className="mb-4"><PriceSheetUpload contractId={sheet.contractId}/></div>
  <MaterialPricesWorkspace key={sheet.contractId} contractId={sheet.contractId}/>
 </>:contractId?<p className="py-8 text-muted-foreground">No price sheet linked to this contract.</p>:<>
 <SummaryStrip label="Price sheet summary" items={[{label:'Price sheets',value:priceSheets.length,tone:'primary'},{label:'Material lines',value:prices.length,tone:'primary'},{label:'Awaiting approval',value:priceSheets.filter(x=>ownIds.has(x.id)&&sheetEditionStatus(editions,x.id)==='Awaiting approval').length,tone:'primary'},{label:'Due in 30 days',value:priceSheets.filter(s=>{const d=(new Date(s.dueDate).getTime()-Date.now())/864e5;return d>=0&&d<=30;}).length,tone:'unfavorable'}]}/>
 <div className="mb-4 flex flex-wrap gap-3"><div className="relative min-w-48 flex-1"><Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground"/><Input className={`${field} pl-9`} aria-label="Search price sheets" placeholder="Search sheet, contract or supplier" value={query} onChange={e=>setQuery(e.target.value)}/></div></div>
 <DataTable tableId="price-sheets" rows={visible} rowKey={s=>s.id} empty="No price sheets match your search." columns={[
  {id:'sheet',header:'Price Sheet',locked:true,sort:s=>s.title,cell:s=><><Button variant="link" className="h-auto whitespace-normal p-0 text-left" onClick={()=>setSelected(s.id)}>{s.title}</Button><div className="text-xs text-muted-foreground">{s.id}</div></>},
  {id:'contract',header:'Contract',sort:s=>s.contractId,cell:s=>s.contractId},
  {id:'supplier',header:'Supplier',sort:s=>contracts.find(c=>c.id===s.contractId)?.supplier??'',cell:s=>contracts.find(c=>c.id===s.contractId)?.supplier},
  {id:'materials',header:'Materials',sort:s=>prices.filter(p=>p.agreementId===s.contractId).length,cell:s=>prices.filter(p=>p.agreementId===s.contractId).length},
  {id:'applicability',header:'Applicability',sort:s=>s.applicability,cell:s=>s.applicability},
  {id:'next',header:'Next price change',sort:s=>nextChange(s.contractId)?.effectiveFrom??'',cell:s=>{const n=nextChange(s.contractId);return n?<span className="whitespace-nowrap text-xs">{n.material} · {n.effectiveFrom}</span>:<span className="text-xs text-muted-foreground">—</span>;}},
  {id:'attention',header:'Needs attention',sort:s=>attention(s.contractId),cell:s=>attention(s.contractId)?<span className="text-unfavorable">{attention(s.contractId)} lines</span>:<span className="text-xs text-muted-foreground">None</span>},
  {id:'edition',header:'Status',sort:s=>sheetEditionStatus(editions,s.id),cell:s=>{const st=sheetEditionStatus(editions,s.id);return <Pill tone={st==='Awaiting approval'?'primary':st==='Rejected'?'unfavorable':st==='Current'?'favorable':'neutral'}>{st}</Pill>;}},
  {id:'due',header:'Due date',sort:s=>s.dueDate,className:'whitespace-nowrap',cell:s=>s.dueDate},
 ]}/>
 </>}
 <Dialog open={Boolean(editing)} onOpenChange={open=>{if(!open)setEditing(null);}}><DialogContent><DialogTitle>Edit price sheet</DialogTitle><DialogDescription>{editing?.contractId}</DialogDescription>{editing&&<form className="grid gap-4" onSubmit={e=>{e.preventDefault();const issues=priceSheetErrors(editing);setErrors(issues);if(issues.length)return;savePriceSheet(editing);setEditing(null);}}><label className="grid gap-1 text-sm">Sheet name<Input className={field} value={editing.title} onChange={e=>setEditing({...editing,title:e.target.value})}/></label><label className="grid gap-1 text-sm">Applicability<textarea className={field} value={editing.applicability} onChange={e=>setEditing({...editing,applicability:e.target.value})}/></label><label className="grid gap-1 text-sm">Due date<Input className={field} type="date" value={editing.dueDate} onChange={e=>setEditing({...editing,dueDate:e.target.value})}/></label>{errors.length>0&&<ul role="alert" className="text-sm text-unfavorable">{errors.map(error=><li key={error}>{error}</li>)}</ul>}<Button type="submit"><Save className="h-4 w-4"/>Save sheet</Button></form>}</DialogContent></Dialog>
 </>;
}

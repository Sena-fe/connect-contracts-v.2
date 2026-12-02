import { usePersona } from "@/components/connect/PersonaContext";
import { canAct, rowsForPersona } from "@/lib/personas";
import { createFileRoute, Link } from '@tanstack/react-router';
import { useState } from 'react';
import { Download, Plus, Search } from 'lucide-react';
import { useNavigate } from '@tanstack/react-router';
import { useSuppliers } from '@/lib/suppliers-db';
import { SupplierFormDialog } from '@/components/connect/SupplierFormDialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { PageHeader, Pill, SummaryStrip } from '@/components/connect/primitives';
import { DataTable, type Column } from '@/components/connect/DataTable';
import { supplierWorkspace, newSupplierRelationship, fmtMoney } from '@/data/contracts';
import { pageHead } from '@/lib/meta';
import { useRequests } from '@/components/connect/RequestContext';

export const Route = createFileRoute('/suppliers/')({ head: pageHead('Suppliers', 'Supplier directory with configurable columns and linked contract portfolios.'), component: Suppliers });
const columns = [
  {id:'status',label:'Relationship'}, {id:'criticality',label:'Criticality'}, {id:'category',label:'Category'}, {id:'owner',label:'Owner'}, {id:'active',label:'Active contracts'}, {id:'followups',label:'Open follow-ups'}, {id:'value',label:'Active commitments · USD'},
  {id:'overdue',label:'Overdue obligations'}, {id:'negotiations',label:'Supplier reviews'}, {id:'past',label:'Past contracts'}, {id:'headquarters',label:'Headquarters'},
  {id:'invoiced',label:'Invoiced to date · USD'}, {id:'risk',label:'Avg contract risk · sample'}, {id:'financialHealth',label:'Financial health · sample'}, {id:'cyberExposure',label:'Cyber exposure · sample'}, {id:'esgRating',label:'ESG rating · sample'},
] as const;
type ColumnId = typeof columns[number]['id'];
const defaults: ColumnId[] = ['category','owner','status','active','value','overdue'];
function Suppliers() { const { persona } = usePersona();
  const context=useRequests(); const {suppliers}=useSuppliers(); const navigate=useNavigate();
  const [query,setQuery] = useState(''); const [category,setCategory] = useState('All categories'); 
  const rows = suppliers.map(s => { const p=supplierWorkspace(s.name,context); const relationship=context.supplierRelationships.find(r=>r.id===s.id)??newSupplierRelationship(s); return {...s,...relationship,followups:relationship.actions.filter(a=>a.status==='Open').length,active:p.active.length,past:p.past.length,negotiations:p.negotiations.length,value:p.activeValue,invoiced:p.invoiced,overdue:p.overdue,risk:p.contracts.filter(r=>r.contract).length?Math.round(p.contracts.reduce((sum,r)=>sum+(r.contract?.riskScore??0),0)/p.contracts.filter(r=>r.contract).length):0}; });
  type Row = typeof rows[number];
  function value(row:Row,key:string):string|number { const result=row[key as keyof Row]; return typeof result==='string'||typeof result==='number'?result:''; }
  const filtered=rows.filter(s => (category === 'All categories' || s.category===category) && `${s.id} ${s.name} ${s.category} ${s.owner}`.toLowerCase().includes(query.toLowerCase()));
  const selected=columns.filter(c=>defaults.includes(c.id));
  const tableColumns:Column<Row>[]=[{id:'name',header:'Supplier',locked:true,sort:s=>s.name,cell:s=><><Button variant="link" asChild className="h-auto justify-start whitespace-nowrap p-0"><Link to="/suppliers/$id" params={{id:s.id}}>{s.name}</Link></Button><div className="text-xs text-muted-foreground">{s.id}</div></>},...columns.map((c):Column<Row>=>({id:c.id,header:c.label,hidden:!defaults.includes(c.id),className:'whitespace-nowrap',sort:s=>value(s,c.id),cell:s=>['value','invoiced'].includes(c.id)?fmtMoney(Number(value(s,c.id))):c.id==='overdue'?<span className={s.overdue?'font-medium text-unfavorable':''}>{s.overdue}</span>:c.id==='status'?<Pill tone={String(s.status)==='Active'?'favorable':'neutral'}>{String(s.status)}</Pill>:String(value(s,c.id))}))];
  function exportList() { const data=[['Supplier','ID',...selected.map(c=>c.label)],...filtered.map(s=>[s.name,s.id,...selected.map(c=>value(s,c.id))])];const url=URL.createObjectURL(new Blob([data.map(r=>r.map(v=>`"${String(v).replace(/"/g,'""')}"`).join(',')).join('\r\n')],{type:'text/csv;charset=utf-8'}));const a=document.createElement('a');a.href=url;a.download='suppliers.csv';a.click();URL.revokeObjectURL(url); }
  return <><PageHeader eyebrow="Suppliers" title="Suppliers" description="Supplier master data, contract portfolio and performance." right={<div className="flex gap-2">{canAct(persona,'supplier.create')&&<SupplierFormDialog trigger={<Button><Plus className="size-4"/>Add supplier</Button>} onSaved={id=>navigate({to:'/suppliers/$id',params:{id}})}/>}<Button variant="outline" onClick={exportList}><Download className="size-4"/>Export list</Button></div>} />
    <SummaryStrip label="Supplier summary" items={[{label:'Suppliers',value:rows.length,tone:'primary'},{label:'With active contracts',value:rows.filter(r=>r.active>0).length,tone:'favorable'},{label:'Active commitments · USD',value:fmtMoney(rows.reduce((a,r)=>a+r.value,0)),tone:'favorable'},{label:'Open follow-ups',value:rows.reduce((a,r)=>a+r.followups,0),tone:'primary'},{label:'Overdue obligations',value:rows.reduce((a,r)=>a+r.overdue,0),tone:'unfavorable'}]}/>
    <div className="mb-4 flex flex-wrap items-center gap-3"><div className="relative min-w-48 flex-1"><Search className="absolute left-3 top-2.5 size-4 text-muted-foreground"/><Input aria-label="Search suppliers" placeholder="Search supplier, ID or owner" className="pl-9" value={query} onChange={e=>setQuery(e.target.value)}/></div><select aria-label="Supplier category" className="rounded-sm border bg-background p-2 text-sm" value={category} onChange={e=>setCategory(e.target.value)}><option>All categories</option>{[...new Set(rows.map(s=>s.category))].map(c=><option key={c}>{c}</option>)}</select></div>
    <DataTable tableId="suppliers" rows={filtered} columns={tableColumns} rowKey={s=>s.id} empty="No suppliers match your filters."/>
  </>;
}

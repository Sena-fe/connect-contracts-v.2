import { NativeSelect } from "@/components/ui/select";
import { createFileRoute, Link } from '@tanstack/react-router';
import { useState } from 'react';
import { ArrowLeft, Download, Search, CalendarDays, List } from 'lucide-react';
import { AgentStrip, PageHeader, Pill, SummaryStrip } from '@/components/connect/primitives';
import { DataTable, type Column } from '@/components/connect/DataTable';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useRequests } from '@/components/connect/RequestContext';
import { RenewalDetailWorkspace } from '@/components/connect/workspaces/RenewalDetailWorkspace';
import { BUYER_POLICY, DEMO_AS_OF, daysUntil, renewalNotice, fmtMoney, newRenewal } from '@/data/contracts';
import { pageHead } from '@/lib/meta';
import { contractRecords } from '@/lib/contract-records';

export const Route = createFileRoute('/renewals')({
  validateSearch:(search:Record<string,unknown>):{contractId?:string}=>(typeof search['contractId']==='string'?{contractId:search['contractId']}:{}),
  head:pageHead('Renewals','Decide renew, renegotiate or exit, review new contract terms and track confirmed renewal lifecycle updates in Connect Contracts.'),
  component:Renewals,
});
const field='rounded-sm border bg-background px-3 py-2 text-sm';
function Renewals() {
  const context=useRequests();const {renewals}=context;const search=Route.useSearch();const navigate=Route.useNavigate();
  const [query,setQuery]=useState('');const [status,setStatus]=useState('All');const [decision,setDecision]=useState('All');const [owner,setOwner]=useState('All');const [deadline,setDeadline]=useState('All');const [calendar,setCalendar]=useState(false);
  const list=contractRecords(context).contracts.flatMap(row=>row.contract&&['Active','Renewal'].includes(row.stage)?[{...row.contract,stage:row.stage}]:[]).map(c=>({c,r:renewals.find(r=>r.contractId===c.id)??newRenewal(c),notice:renewalNotice(c)})).sort((a,b)=>a.notice.days-b.notice.days);
  const visible=list.filter(({c,r,notice})=>(status==='All'||r.status===status)&&(decision==='All'||r.assessment.decision===decision)&&(owner==='All'||r.assessment.owner===owner)&&(deadline==='All'||deadline==='Overdue'&&notice.days<0||deadline==='Next 30 days'&&notice.days>=0&&notice.days<=30||deadline==='Next 90 days'&&notice.days>=0&&notice.days<=90)&&`${c.id} ${c.title} ${c.supplier} ${r.assessment.sourcingPlan}`.toLowerCase().includes(query.toLowerCase()));
  const selected=list.find(v=>v.c.id===search.contractId);
  const open=(contractId?:string)=>navigate({search:contractId?{contractId}:{},replace:true});
  function exportCsv(){const rows=[['Contract','Supplier','Owner','Term end','Notice / review','Automatic renewal','Decision','Status','Proposed value USD','Request ID'],...visible.map(({c,r,notice})=>[c.id,c.supplier,r.assessment.owner,c.end,notice.date,c.autoRenew,r.assessment.decision,r.status,r.assessment.proposedValue,r.requestId??''])];const url=URL.createObjectURL(new Blob([rows.map(row=>row.map(v=>`"${String(v).replace(/"/g,'""')}"`).join(',')).join('\r\n')],{type:'text/csv'}));const a=document.createElement('a');a.href=url;a.download='renewal-pipeline.csv';a.click();URL.revokeObjectURL(url);}
  const months=[...new Set(visible.map(v=>v.notice.date.slice(0,7)))].sort();
  type Row=(typeof list)[number];
  const columns:Column<Row>[]=[
    {id:'contract',header:'Contract',locked:true,sort:v=>v.c.title,cell:({c})=><><Button variant="link" className="h-auto whitespace-normal p-0 text-left" onClick={()=>open(c.id)}>{c.title}</Button><div className="mt-1 text-xs text-muted-foreground">{c.id} · {c.supplier}</div></>},
    {id:'supplier',header:'Supplier',hidden:true,sort:v=>v.c.supplier,cell:v=>v.c.supplier},
    {id:'owner',header:'Owner',sort:v=>v.r.assessment.owner,cell:v=>v.r.assessment.owner},
    {id:'value',header:'Committed value',sort:v=>v.c.value,className:'tabular-nums',cell:v=>fmtMoney(v.c.value)},
    {id:'end',header:'Term end',sort:v=>v.c.end,className:'whitespace-nowrap',cell:({c})=><>{c.end}<div className="text-xs text-muted-foreground">{daysUntil(c.end)} days</div></>},
    {id:'notice',header:'Notice / review',sort:v=>v.notice.days,className:'whitespace-nowrap',cell:({c,notice})=><><span className={notice.days<0?'text-unfavorable':notice.days<=30?'font-semibold':''}>{notice.date}</span><div className="text-xs text-muted-foreground">{notice.days<0?'Overdue':`${notice.days} days`} · {c.autoRenew?'contractual notice':'internal review'}</div></>},
    {id:'terms',header:'Renewal terms',sort:v=>v.c.autoRenew?1:0,cell:({c})=><Pill>{c.autoRenew?`Auto · ${c.renewalTermMonths} months`:'Manual'}</Pill>},
    {id:'decision',header:'Decision',sort:v=>v.r.assessment.decision,cell:v=>v.r.assessment.decision||'Pending assessment'},
    {id:'status',header:'Status',sort:v=>v.r.status,cell:({r})=><Pill tone={r.status==='Closed'||r.status==='Approved'?'favorable':r.status==='Changes requested'?'unfavorable':'neutral'}>{r.status}</Pill>},
    {id:'action',header:'',cell:({c,r})=><Button variant="outline" size="sm" onClick={()=>open(c.id)}>{r.status==='Not started'?'Start':'Open'}</Button>},
  ];
  if(selected)return <><Button variant="ghost" size="sm" className="mb-3" onClick={()=>open()}><ArrowLeft className="size-4"/>Renewal pipeline</Button><RenewalDetailWorkspace key={selected.c.id} record={selected.r} contract={selected.c}/></>;
  return <><PageHeader eyebrow="Contracts" title="Renewals" description={`Portfolio decisions · ${DEMO_AS_OF}`} right={<Button variant="outline" onClick={exportCsv}><Download className="size-4"/>Export pipeline</Button>}/>
    <SummaryStrip label="Renewals summary" items={[{label:'Notice deadlines · 30 days',value:list.filter(v=>v.c.autoRenew&&v.notice.days>=0&&v.notice.days<=30).length,tone:'primary'},{label:'Overdue notice / review',value:list.filter(v=>v.notice.days<0&&v.r.status!=='Closed').length,tone:'unfavorable'},{label:'Awaiting review',value:list.filter(v=>v.r.status==='In review').length,tone:'primary'},{label:'Renewal / exit in progress',value:list.filter(v=>['Renewal initiated','Exit in progress'].includes(v.r.status)).length,tone:'favorable'}]}/>
    <AgentStrip title="Connect noticed">{list.filter(v=>v.c.autoRenew&&v.notice.days>=0&&v.notice.days<=BUYER_POLICY.renewalAlertDays).length} automatic renewals require a notice decision in the next 30 days. {list.filter(v=>v.r.status==='Not started').length} agreements await owner assessment.</AgentStrip>
    <div className="mb-4 flex flex-wrap items-center gap-3"><div className="relative min-w-48 flex-1"><Search className="absolute left-3 top-2.5 size-4 text-muted-foreground"/><Input aria-label="Search renewals" placeholder="Search contracts, suppliers or Sourcing Plan" value={query} onChange={e=>setQuery(e.target.value)} className="pl-9"/></div><NativeSelect aria-label="Status filter" className={field} value={status} onChange={e=>setStatus(e.target.value)}><option value="All">All statuses</option>{['Not started','Assessment','In review','Changes requested','Approved','Renewal initiated','Exit in progress','Closed'].map(s=><option key={s}>{s}</option>)}</NativeSelect><NativeSelect aria-label="Decision filter" className={field} value={decision} onChange={e=>setDecision(e.target.value)}><option value="All">All decisions</option>{['Renew','Renegotiate','Exit'].map(d=><option key={d}>{d}</option>)}</NativeSelect><NativeSelect aria-label="Owner filter" className={field} value={owner} onChange={e=>setOwner(e.target.value)}><option value="All">All owners</option>{[...new Set(list.map(v=>v.r.assessment.owner))].map(o=><option key={o}>{o}</option>)}</NativeSelect><NativeSelect aria-label="Deadline filter" className={field} value={deadline} onChange={e=>setDeadline(e.target.value)}><option value="All">All deadlines</option>{['Overdue','Next 30 days','Next 90 days'].map(d=><option key={d}>{d}</option>)}</NativeSelect><div className="flex gap-1"><Button size="icon" variant={calendar?'outline':'default'} aria-label="List view" title="List view" onClick={()=>setCalendar(false)}><List className="size-4"/></Button><Button size="icon" variant={calendar?'default':'outline'} aria-label="Calendar view" title="Calendar view" onClick={()=>setCalendar(true)}><CalendarDays className="size-4"/></Button></div></div>
    {calendar?<div className="grid gap-x-6 gap-y-8 md:grid-cols-2 xl:grid-cols-3">{months.map(month=><section key={month}><h2 className="border-b pb-3 font-semibold">{new Date(`${month}-01T12:00:00Z`).toLocaleDateString('en-US',{month:'long',year:'numeric',timeZone:'UTC'})}</h2>{visible.filter(v=>v.notice.date.startsWith(month)).map(({c,r,notice})=><div key={c.id} className="border-b py-4"><div className="mb-2 text-xs text-muted-foreground">{notice.date} · {c.autoRenew?'Notice deadline':'Internal review'}</div><Button variant="link" className="h-auto whitespace-normal p-0 text-left" onClick={()=>open(c.id)}>{c.title}</Button><p className="my-2 text-xs text-muted-foreground">{c.supplier} · {r.assessment.owner}</p><Pill>{r.status}</Pill></div>)}</section>)}</div>:<DataTable tableId="renewals" rows={visible} columns={columns} rowKey={v=>v.c.id} empty="No agreements match these filters."/>}

  </>;
}

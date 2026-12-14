import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/select";
import { SlaFor } from '@/components/connect/SlaChip';
import { usePersona } from "@/components/connect/PersonaContext";
import { canAct, rowsForPersona } from "@/lib/personas";
import { createFileRoute, Link } from '@tanstack/react-router';
import { useState } from 'react';
import { toast } from 'sonner';
import { Plus, Search, ArrowRight, ArrowLeft, FileText, Download, Check, X, Sparkles } from 'lucide-react';
import { AgentStrip, PageHeader, Pill } from '@/components/connect/primitives';
import { Button } from '@/components/ui/button';
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription } from '@/components/ui/sheet';
import { useRequests } from '@/components/connect/RequestContext';
import { RequestFormFields } from '@/components/connect/RequestFormFields';
import { REQUEST_STATUSES, emptyRequest, makeRequest, requestErrors, requestRecommendation, transitionRequest, approveRequestReview, fmtMoney, simulateAI, type DemoRequest, type RequestAction } from '@/data/contracts';
import { pageHead } from '@/lib/meta';
import { DataTable } from '@/components/connect/DataTable';
import { RequestPreview } from '@/components/connect/RequestPreview';

export const Route = createFileRoute('/requests')({
  validateSearch:(search:Record<string,unknown>):{requestId?:string}=>(typeof search['requestId']==='string'?{requestId:search['requestId']}:{}),
  head: pageHead('Requests', 'Contract intake, triage, clarification, review and drafting handoff in Connect Contracts.'),
  component: Requests,
});
const field = 'w-full rounded-sm border bg-background px-3 py-2 text-sm outline-none focus:border-primary';
function Requests() {
  const search=Route.useSearch();
  const { requests, saveRequest } = useRequests(); const { persona } = usePersona();
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState('All');
  const [selected, setSelected] = useState<string | null>(search.requestId??null);
  const [creating, setCreating] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState(emptyRequest);
  const [step, setStep] = useState(0);
  const [errors, setErrors] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState('');
  const [tab, setTab] = useState('Overview');
  const request = requests.find(r => r.id === selected);
  const recommendation = requestRecommendation(form);
  const visible = requests.filter(r => (filter === 'All' || r.status === filter) && `${r.id} ${r.title} ${r.supplier} ${r.requester}`.toLowerCase().includes(query.toLowerCase()));
  const openForm = (r?: DemoRequest) => { setForm(r ?? emptyRequest()); setEditingId(r?.id ?? null); setStep(0); setErrors([]); setSelected(null); setCreating(true); };
  const submit = async (draft = false) => {
    const issues = draft ? (form.title.trim() ? [] : ['Enter a request title to save a draft.']) : requestErrors(form);
    setErrors(issues); if (issues.length) { setStep(0); return; }
    setBusy(true);
    if (!draft) await simulateAI(true);
    const previous = requests.find(r => r.id === editingId);
    const id = editingId ?? `R-${Math.max(309, ...requests.map(r => Number(r.id.slice(2)))) + 1}`;
    const record = makeRequest(form, id, draft);
    saveRequest({ ...record, activity: [...record.activity, ...(previous?.activity ?? [])] });
    setBusy(false); setCreating(false); setSelected(id); setTab('Overview'); setFilter('All'); setQuery('');
    toast.success(draft ? 'Draft saved for this demo session' : `${id} submitted to triage`);
  };
  const act = (action: RequestAction) => {
    if (!request) return;
    const changed = transitionRequest(request, action, note);
    if (changed === request) { toast.error(['clarify', 'reject', 'resubmit'].includes(action) && !note.trim() ? 'Add a reason or clarification first' : requestErrors(request)[0] ?? 'Assign a triage owner before review'); return; }
    saveRequest(changed); setNote(''); toast.success(`Request is now ${changed.status.toLowerCase()}`);
  };
  const exportQueue = () => {
    const rows = [['ID', 'Title', 'Supplier', 'Requester', 'Value USD', 'Status', 'Owner'], ...visible.map(r => [r.id, r.title, r.supplier, r.requester, r.value, r.status, r.owner])];
    const url = URL.createObjectURL(new Blob([rows.map(row => row.map(v => `"${String(v).replaceAll('"', '""')}"`).join(',')).join('\n')], { type: 'text/csv' }));
    const a = document.createElement('a'); a.href = url; a.download = 'contract-requests.csv'; a.click(); URL.revokeObjectURL(url);
  };
  return <>
    <PageHeader eyebrow="Work" title="Requests" description="New contract demands from requesters and the sourcing plan." right={<div className="flex gap-2"><Pill>Demo session</Pill>{canAct(persona, 'request.create') && <Button onClick={() => openForm()}><Plus className="h-4 w-4" />New request</Button>}</div>} />
    <div className="mb-3 flex flex-wrap gap-x-6 gap-y-2 border-y py-2 text-xs" aria-label="Request summary">{[{label:'Open intake',value:String(requests.filter(r => ['New', 'Triage', 'Needs information', 'In review'].includes(r.status)).length),tone:'primary'},{label:'Awaiting information',value:String(requests.filter(r => r.status === 'Needs information').length),tone:'unfavorable'},{label:'Ready to draft',value:String(requests.filter(r => r.status === 'Approved').length),tone:'favorable'},{label:'In authoring',value:String(requests.filter(r => r.status === 'In authoring').length),tone:'primary'}].map(s=><div key={s.label} className="flex items-baseline gap-2"><span className="text-muted-foreground">{s.label}</span><strong className={`text-base tabular-nums ${s.tone==='unfavorable'?'text-unfavorable':s.tone==='favorable'?'text-favorable':'text-primary'}`}>{s.value}</strong></div>)}</div>
    <div className="mb-4 flex flex-wrap items-center gap-3"><div className="relative min-w-48 flex-1"><Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" /><Input aria-label="Search requests" placeholder="Search requests, suppliers or requesters" className={`${field} pl-9`} value={query} onChange={e => setQuery(e.target.value)} /></div><NativeSelect aria-label="Request status" className={`${field} w-auto`} value={filter} onChange={e => setFilter(e.target.value)}><option>All</option>{REQUEST_STATUSES.map(s => <option key={s}>{s}</option>)}</NativeSelect><Button variant="outline" size="icon" title="Export requests" aria-label="Export requests" onClick={exportQueue}><Download className="h-4 w-4" /></Button></div>
    <DataTable tableId="requests" rows={visible} rowKey={r=>r.id} empty="No requests match your filters." columns={[
      {id:'request',header:'Request',locked:true,sort:r=>r.title,cell:r=><><Button variant="link" className="h-auto justify-start p-0 text-left whitespace-normal" onClick={() => { setSelected(r.id); setTab('Overview'); setNote(''); }}>{r.title}</Button><div className="mt-1 text-xs text-muted-foreground">{r.id} · {r.requester} · {r.kind}</div></>},
      {id:'supplier',header:'Supplier',sort:r=>r.supplier,cell:r=><>{r.supplier}<div className="text-xs text-muted-foreground">{r.type}</div></>},
      {id:'kind',header:'Request type',hidden:true,sort:r=>r.kind,cell:r=>r.kind},
      {id:'type',header:'Contract type',hidden:true,sort:r=>r.type,cell:r=>r.type},
      {id:'requester',header:'Requester',hidden:true,sort:r=>r.requester,cell:r=>r.requester},
      {id:'value',header:'Committed value · USD',sort:r=>Number(r.value),className:'whitespace-nowrap tabular-nums',cell:r=>fmtMoney(Number(r.value))},
      {id:'neededBy',header:'Required signature',sort:r=>r.neededBy,className:'whitespace-nowrap',cell:r=>r.neededBy},
      {id:'owner',header:'Owner',sort:r=>r.owner,cell:r=>r.owner},
      {id:'status',header:'Status',sort:r=>r.status,cell:r=><Status status={r.status} />},
      {id:'sla',header:'SLA',cell:r=><SlaFor id={r.id} />},
      {id:'open',header:'',cell:r=><Button variant="ghost" size="icon" aria-label={`Open ${r.id}`} onClick={() => { setSelected(r.id); setTab('Overview'); setNote(''); }}><ArrowRight className="h-4 w-4" /></Button>},
    ]}/>
    <Sheet open={creating} onOpenChange={setCreating}><SheetContent className="flex w-full flex-col gap-0 p-0 sm:max-w-[1180px]"><SheetHeader className="border-b px-5 pt-5 pb-3 sm:px-6"><SheetTitle>{editingId ? `Edit ${editingId}` : 'New contract request'}</SheetTitle><SheetDescription>Contract intake · {step + 1} of 3</SheetDescription>
      <ol className="mt-3 flex items-center gap-2" aria-label="Request steps">{['Need & parties', 'Value & risk', 'Review'].map((label, i) => <li key={label} className="flex flex-1 items-center gap-2"><button type="button" onClick={() => setStep(i)} aria-current={step === i ? 'step' : undefined} className={`flex items-center gap-2 text-xs font-medium ${step === i ? 'text-primary' : step > i ? 'text-foreground' : 'text-muted-foreground'}`}><span className={`flex h-6 w-6 items-center justify-center rounded-full border text-[11px] ${step > i ? 'border-primary bg-primary text-primary-foreground' : step === i ? 'border-primary text-primary' : ''}`}>{step > i ? <Check className="h-3.5 w-3.5" /> : i + 1}</span>{label}</button>{i < 2 && <span className={`h-px flex-1 ${step > i ? 'bg-primary' : 'bg-border'}`} />}</li>)}</ol></SheetHeader>
      <div className="grid min-h-0 flex-1 overflow-y-auto md:grid-cols-2 md:overflow-hidden">
      <div className="min-w-0 px-5 py-5 md:overflow-y-auto sm:px-6">
      {step < 2 ? <RequestFormFields form={form} onChange={setForm} step={step} /> : <><h2 className="text-lg font-semibold">Ready for intake review?</h2><dl className="my-5 space-y-3 border-y py-4 text-sm">{[['Request', form.title], ['Supplier', form.supplier], ['Required signature', form.neededBy]].map(([label,value])=><div key={label}><dt className="text-xs text-muted-foreground">{label}</dt><dd className="mt-1 break-words font-medium">{value || '—'}</dd></div>)}</dl><AgentStrip title="Intake review route"><b>{recommendation.template}</b><p className="mt-2">{recommendation.roles.join(' → ')}</p></AgentStrip></>}

      {step > 0 && form.attachments.length > 0 && <div className="my-4 space-y-2">{form.attachments.map((f, i) => <div key={`${f.name}-${i}`} className="flex items-center gap-2 rounded-md border bg-muted/40 px-3 py-1.5 text-sm"><FileText className="h-4 w-4 shrink-0 text-primary" /><span className="min-w-0 flex-1 break-words">{f.name} · {Math.ceil(f.size / 1024)} KB</span><Button size="icon" variant="ghost" aria-label={`Remove ${f.name}`} onClick={() => setForm({ ...form, attachments: form.attachments.filter((_, n) => i !== n) })}><X className="h-4 w-4" /></Button></div>)}</div>}
      {errors.length > 0 && <ul role="alert" className="my-4 space-y-1 rounded-md border border-unfavorable/40 bg-unfavorable/5 p-3 text-sm text-unfavorable">{errors.map(e => <li key={e}>{e}</li>)}</ul>}
      </div>
      <RequestPreview form={form} className="m-4 mt-0 min-h-96 md:m-5 md:ml-0 md:min-h-0" />
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2 border-t bg-background px-6 py-4"><Button variant="ghost" onClick={() => submit(true)} disabled={busy}>Save draft</Button><div className="flex gap-2">{step > 0 && <Button variant="outline" onClick={() => setStep(step - 1)}><ArrowLeft className="h-4 w-4" />Back</Button>}{step < 2 ? <Button onClick={() => setStep(step + 1)}>Continue<ArrowRight className="h-4 w-4" /></Button> : <Button disabled={busy} onClick={() => submit()}>{busy ? 'Triaging…' : 'Submit request'}<Sparkles className="h-4 w-4" /></Button>}</div></div>
    </SheetContent></Sheet>
    <Sheet open={Boolean(request)} onOpenChange={open => { if (!open) setSelected(null); }}><SheetContent className="w-full overflow-y-auto sm:max-w-2xl">{request && <>
      <SheetHeader><SheetDescription>{request.id} · {request.kind}</SheetDescription><SheetTitle className="pr-5">{request.title}</SheetTitle></SheetHeader><div className="my-4 flex gap-2"><Status status={request.status} /><Pill>{request.type}</Pill></div>
      <div className="mb-5 flex gap-2 border-b pb-3">{['Overview', 'Reviews', 'Activity'].map(t => <Button key={t} variant={tab === t ? 'default' : 'ghost'} onClick={() => setTab(t)}>{t}</Button>)}</div>
      {tab === 'Overview' && <><dl className="grid grid-cols-2 gap-4 text-sm">{[['Supplier', request.supplier], ['Requester', request.requester], ['Buying legal entity', request.entity], ['Business unit', request.unit], ['Cost center', request.costCenter], ['Category', request.category], ['Committed value · USD', fmtMoney(Number(request.value))], ['Required signature date', request.neededBy], ['Sourcing event', request.sourcingEvent], ['Parent agreement', request.parentId], ['Business need', request.purpose], ['Submitted', request.submitted]].map(([label, value]) => <div key={label}><dt className="text-xs text-muted-foreground">{label}</dt><dd className="mt-1 break-words">{value || '—'}</dd></div>)}</dl><div className="my-5 flex flex-wrap gap-2">{request.supplierPaper && <Pill>Supplier paper</Pill>}{request.data && <Pill>Personal data</Pill>}{request.critical && <Pill tone="primary">Business critical</Pill>}</div><AgentStrip title="Connect recommendation">{requestRecommendation(request).template} · {requestRecommendation(request).path}</AgentStrip><h3 className="mb-2 text-sm font-semibold">Documents</h3>{request.attachments.length ? request.attachments.map((f, i) => <div className="mb-2 flex items-center gap-2 text-sm" key={i}><FileText className="h-4 w-4 shrink-0" /><span className="break-words">{f.name} · {Math.ceil(f.size / 1024)} KB</span></div>) : <p className="text-sm text-muted-foreground">No supporting documents</p>}
      {['Triage', 'New'].includes(request.status) && <label className="mt-5 block text-sm">Triage owner<NativeSelect className={`${field} mt-1`} value={request.owner} onChange={e => saveRequest({ ...request, owner: e.target.value, activity: [{ message: `Assigned to ${e.target.value}`, actor: 'L. Coelho', at: '19 Oct 2026' }, ...request.activity] })}>{['Unassigned', 'L. Coelho', 'A. Martins', 'J. Patel', 'M. Rossi', 'S. Kim'].map(o => <option key={o}>{o}</option>)}</NativeSelect></label>}</>}
      {tab === 'Reviews' && <><h3 className="mb-3 text-sm font-semibold">Intake approval route</h3><div className="divide-y">{request.reviews.map(r => <div key={r.role} className="flex items-center justify-between gap-3 py-3 text-sm"><span>{r.role}</span><div className="flex items-center gap-2"><Pill tone={r.status === 'approved' ? 'favorable' : 'neutral'}>{r.status}</Pill>{canAct(persona, 'request.decide') && request.status === 'In review' && r.status === 'pending' && <Button size="sm" variant="outline" aria-label={`Approve ${r.role}`} onClick={() => saveRequest(approveRequestReview(request, r.role))}><Check className="h-4 w-4" />Approve</Button>}</div></div>)}</div><p className="mt-3 text-xs text-muted-foreground">Intake approval · final contract approval follows negotiation</p></>}
      {tab === 'Activity' && <ol className="space-y-5 border-l pl-4">{request.activity.map((a, i) => <li key={i}><div className="text-sm">{a.message}</div><div className="mt-1 text-xs text-muted-foreground">{a.actor} · {a.at}</div></li>)}</ol>}
      {['Triage', 'In review', 'Needs information'].includes(request.status) && <label className="mt-6 block text-sm">{request.status === 'Needs information' ? 'Clarification response' : 'Comment / decision reason'}<textarea rows={3} className={`${field} mt-1`} value={note} onChange={e => setNote(e.target.value)} /></label>}
      <div className="mt-6 flex flex-wrap gap-2 border-t pt-4">
        {request.status === 'Draft' && <Button onClick={() => openForm(request)}>Edit draft</Button>}
        {canAct(persona, 'request.decide') && <>{request.status === 'New' && <Button onClick={() => act('triage')}>Start triage</Button>}
        {request.status === 'Triage' && <Button onClick={() => { act('review'); setTab('Reviews'); }}>Send for intake review</Button>}
        {['Triage', 'In review'].includes(request.status) && <><Button variant="outline" onClick={() => act('clarify')}>Request information</Button><Button variant="outline" onClick={() => act('reject')}>Reject</Button></>}
        </>}{request.status === 'Needs information' && <><Button onClick={() => act('resubmit')}>Submit clarification</Button><Button variant="outline" onClick={() => openForm(request)}>Update request</Button></>}
        {request.status === 'Approved' && <Button asChild><Link to="/contract-creation" search={{ requestId: request.id }} onClick={() => saveRequest(transitionRequest(request, 'author'))}>Create draft<ArrowRight className="h-4 w-4" /></Link></Button>}
        {request.status === 'In authoring' && <Button asChild><Link to="/contract-creation" search={{ requestId: request.id }}>Open draft<ArrowRight className="h-4 w-4" /></Link></Button>}
        {!['In authoring', 'Rejected', 'Withdrawn'].includes(request.status) && <Button variant="ghost" onClick={() => act('withdraw')}>Withdraw</Button>}
      </div>
    </>}</SheetContent></Sheet>
  </>;
}
function Status({ status }: { status: string }) { return <Pill tone={['Approved', 'In authoring'].includes(status) ? 'favorable' : ['Rejected', 'Needs information'].includes(status) ? 'unfavorable' : ['New', 'In review'].includes(status) ? 'primary' : 'neutral'}>{status}</Pill>; }

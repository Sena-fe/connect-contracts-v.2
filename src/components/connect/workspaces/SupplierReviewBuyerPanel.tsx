import { Input } from "@/components/ui/input";
import { useState } from 'react';
import { LockKeyhole, Send } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Pill } from '@/components/connect/primitives';
import type { NegotiationSession } from '@/data/contracts';
import { addInternalReviewNote, supplierReviewCanGoToDag, supplierReviewReadyForDag } from '@/lib/supplier-review';

const field='w-full rounded-sm border bg-background px-3 py-2 text-sm';
export function SupplierReviewBuyerPanel({ session, onSave }: { session: NegotiationSession; onSave: (next: NegotiationSession) => void }) {
  const review=session.supplierReview;
  const [internal,setInternal]=useState('');
  if(!review)return <div className="rounded-md border p-5 text-sm text-muted-foreground">No supplier review activity is available yet.</div>;
  const activeChanges=review.changes.filter(change=>change.round===review.round);
  const saveInternal=()=>{if(!internal.trim())return;onSave(addInternalReviewNote(session,'Buyer',internal.trim()));setInternal('');};
  const ready=supplierReviewCanGoToDag(session);
  return <div className="space-y-5">
    <div className="grid gap-3 sm:grid-cols-2">{review.recipients.map(person=><div key={person.id} className="flex min-w-0 flex-wrap items-center justify-between gap-2 rounded-md border bg-card p-3"><div className="min-w-0 flex-1"><p className="truncate text-sm font-medium">{person.name}</p><p className="truncate text-xs text-muted-foreground">{person.role} · {person.email}</p></div><span className="shrink-0"><Pill tone={person.status==='Submitted'?'favorable':person.status==='Reviewing'?'primary':'neutral'}>{person.status}</Pill></span></div>)}</div>
    {review.phase==='In DAG'&&<p role="status" className="rounded-md border border-favorable bg-favorable-soft p-3 text-sm">Agreed version sent to DAG. Supplier access is now inactive.</p>}
    <section className="space-y-3"><div className="flex flex-wrap items-center justify-between gap-3"><div className="flex items-center gap-2"><h3 className="font-semibold">Supplier proposals</h3><Pill tone={activeChanges.length?'primary':'neutral'}>{activeChanges.length} open</Pill></div>{ready&&<Button size="sm" onClick={()=>onSave(supplierReviewReadyForDag(session))}><Send className="size-4"/>Send agreed version to DAG</Button>}</div>{!activeChanges.length&&<p className="border-y py-5 text-center text-sm text-muted-foreground">Supplier changes will appear inline in the contract as reviewers submit them.</p>}
      {activeChanges.map(change=><article key={change.id} className="rounded-md border bg-card p-4"><div className="flex flex-wrap items-start justify-between gap-3"><div className="min-w-0"><h4 className="font-medium">{change.clauseName}</h4><p className="mt-1 text-xs text-muted-foreground">{change.kind==='Remove'?'Supplier asks to remove this clause':change.kind==='Edit'?'Supplier proposes revised wording':'Supplier proposes a change'} · {change.reviewerName}</p></div><Pill tone={change.status==='Conflict'||change.status==='Legal review'?'unfavorable':change.status==='Accepted'||change.status==='Confirmed'?'favorable':'primary'}>{change.status}</Pill></div>{change.comment&&<p className="mt-3 text-sm text-muted-foreground">Supplier: {change.comment}</p>}{change.buyerReply&&<p className="mt-2 text-xs text-muted-foreground">Latest Buyer response is shown in the clause thread.</p>}</article>)}</section>
    <section className="rounded-md border bg-card p-4"><h3 className="font-semibold">Supplier-visible comments</h3><div className="mt-3 space-y-2">{review.comments.filter(item=>item.round===review.round&&item.audience==='Supplier-visible').map(item=><p key={item.id} className="rounded bg-muted/40 p-2 text-sm"><strong>{item.authorName} · {item.clauseName}:</strong> {item.text}</p>)}{!review.comments.some(item=>item.round===review.round&&item.audience==='Supplier-visible')&&<p className="text-sm text-muted-foreground">Comments and replies appear in each clause thread.</p>}</div></section>
    <section className="rounded-md border bg-card p-4"><h3 className="flex items-center gap-2 font-semibold"><LockKeyhole className="size-4"/>Internal notes · Buyer and Legal only</h3><div className="my-3 space-y-2">{review.comments.filter(item=>item.round===review.round&&item.audience==='Internal').map(item=><p key={item.id} className="rounded bg-muted/40 p-2 text-sm"><strong>{item.authorName}:</strong> {item.text}</p>)}</div><div className="flex flex-wrap gap-2"><Input className={`${field} min-w-[240px] flex-1`} value={internal} onChange={event=>setInternal(event.target.value)} placeholder="Add an internal note"/><Button variant="outline" onClick={saveInternal} disabled={!internal.trim()}>Add note</Button></div></section>
    <p className="text-xs text-muted-foreground">Buyer and Legal can continue reviewing in parallel. Unresolved Legal exceptions or supplier responses keep DAG unavailable.</p>
  </div>;
}

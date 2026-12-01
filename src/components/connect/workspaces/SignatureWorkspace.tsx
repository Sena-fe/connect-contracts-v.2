import { useEffect, useMemo, useState } from 'react';
import { ArrowRight, Ban, Bell, Check, Download, ExternalLink, Pencil, Plus, RotateCcw, Save, Send, Signature, UserRound, X } from 'lucide-react';
import { Link } from '@tanstack/react-router';
import { toast } from 'sonner';
import { usePersona } from '@/components/connect/PersonaContext';
import { Pill } from '@/components/connect/primitives';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Checkbox } from '@/components/ui/checkbox';
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { CONTRACT_OWNERS, SUPPLIER_PROFILES, signatureSendErrors, sendSignaturePacket, simulateSignatureAction, signatureSignerAvailable, voidSignaturePacket, remindSignaturePacket, reissueSignaturePacket, signaturePacketText, fmtMoney, type SignaturePacket, type ApprovalRecord, type SupplierRelationship } from '@/data/contracts';
import { useRequests } from '@/components/connect/RequestContext';
import { canAct } from '@/lib/personas';
import { Stepper, NextAction, useConfirm } from './ExecutionKit';

const field = 'w-full rounded-sm border bg-background px-3 py-2 text-sm';
type SupplierContact = { name: string; role: string; email: string; replacesProfileEmail?: string };

function contactKey(supplier: string) { return `connect-contracts:supplier-contacts:${supplier}`; }
function readSavedContacts(supplier: string): SupplierContact[] {
  if (typeof window === 'undefined') return [];
  try {
    const parsed: unknown = JSON.parse(window.localStorage.getItem(contactKey(supplier)) ?? '[]');
    return Array.isArray(parsed) ? parsed.filter((item): item is SupplierContact => Boolean(item && typeof item.name === 'string' && typeof item.role === 'string' && typeof item.email === 'string')) : [];
  } catch { return []; }
}
function buyerEmail(name: string) { return `${name.toLowerCase().replace(/[^a-z0-9]+/g, '.').replace(/^\.|\.$/g, '')}@connect.example`; }

export function SignatureWorkspace({ contractId }: { contractId?: string | undefined }) {
  const { persona } = usePersona();
  const { signaturePackets, saveSignaturePacket, approvals, supplierRelationships } = useRequests();
  const available = signaturePackets.filter(packet => !signaturePackets.some(other => other.contractId === packet.contractId && other.attempt > packet.attempt));
  const packet = contractId ? available.find(item => item.contractId === contractId) : available.find(item => item.status === 'Ready to send') ?? available[0];
  const approval = approvals.find(item => item.id === packet?.contractId);
  if (!packet) return <p className="rounded-lg border border-dashed p-10 text-center text-sm text-muted-foreground">No signature packet is ready to configure.</p>;
  return <PacketDetail key={packet.id} packet={packet} approval={approval} save={saveSignaturePacket} hasReplacement={signaturePackets.some(item => item.contractId === packet.contractId && item.attempt > packet.attempt)} persona={persona} supplierRelationships={supplierRelationships} />;
}

function PacketDetail({ packet, approval, save, hasReplacement, persona, supplierRelationships }: { packet: SignaturePacket; approval: ApprovalRecord | undefined; save: (packet: SignaturePacket) => void; hasReplacement: boolean; persona: ReturnType<typeof usePersona>['persona']; supplierRelationships: SupplierRelationship[] }) {
  const [confirmDialog, ask] = useConfirm();
  const [setupOpen, setSetupOpen] = useState(packet.status === 'Ready to send');
  const [working, setWorking] = useState<SignaturePacket>(() => ({ ...packet, routing: 'Supplier first' }));
  const [note, setNote] = useState('');
  const [errors, setErrors] = useState<string[]>([]);
  const [buyer, setBuyer] = useState(packet.owner || CONTRACT_OWNERS[0]);
  const buyerChoices = [...new Set([packet.owner, ...CONTRACT_OWNERS].filter(Boolean))];
  const [selectedSupplierEmails, setSelectedSupplierEmails] = useState<string[]>([]);
  const [newContactOpen, setNewContactOpen] = useState(false);
  const [newContact, setNewContact] = useState<SupplierContact>({ name: '', role: '', email: '' });
  const [contactVersion, setContactVersion] = useState(0);
  const [personProfile, setPersonProfile] = useState<{ type: 'supplier'; contact: SupplierContact } | { type: 'buyer'; name: string } | null>(null);
  const [editingContactEmail, setEditingContactEmail] = useState(false);
  const [contactEmailDraft, setContactEmailDraft] = useState('');
  const profile = SUPPLIER_PROFILES.find(item => item.name === packet.supplier);
  const relationship = supplierRelationships.find(item => item.id === profile?.id);
  const contacts = useMemo(() => {
    const base: SupplierContact[] = profile ? [{ name: relationship?.contact ?? profile.contact, role: relationship?.contactRole ?? profile.contactRole, email: relationship?.email ?? profile.email }] : [];
    return [...base, ...readSavedContacts(packet.supplier)].filter((contact, index, all) => all.findIndex(item => item.email.toLowerCase() === contact.email.toLowerCase()) === index);
  }, [packet.supplier, profile, relationship, contactVersion]);
  const initialContact = contacts.find(item => item.name === packet.signers.find(signer => signer.side === 'Supplier')?.name) ?? contacts[0];
  const selectedContacts = contacts.filter(item => selectedSupplierEmails.includes(item.email));

  useEffect(() => {
    if (!selectedSupplierEmails.length && initialContact) setSelectedSupplierEmails([initialContact.email]);
  }, [initialContact, selectedSupplierEmails.length]);
  useEffect(() => setWorking(current => ({ ...current, routing: 'Supplier first' })), [packet.id]);

  function saveNewContact() {
    const next = { name: newContact.name.trim(), role: newContact.role.trim(), email: newContact.email.trim() };
    if (!next.name || !next.role || !/^\S+@\S+\.\S+$/.test(next.email)) { setErrors(['Add a name, role and valid email for the supplier signatory.']); return; }
    if (contacts.some(contact => contact.email.toLowerCase() === next.email.toLowerCase())) { setErrors(['This supplier contact is already saved. Select them from the list.']); return; }
    const stored = readSavedContacts(packet.supplier).filter(item => item.email.toLowerCase() !== next.email.toLowerCase());
    window.localStorage.setItem(contactKey(packet.supplier), JSON.stringify([...stored, next]));
    setContactVersion(version => version + 1);
    setSelectedSupplierEmails(current => [...new Set([...current, next.email])]);
    setNewContactOpen(false);
    setNewContact({ name: '', role: '', email: '' });
    setErrors([]);
    toast.success('Supplier contact saved to the supplier profile · demo');
  }
  function saveContactEmail() {
    if (!personProfile || personProfile.type !== 'supplier') return;
    const old = personProfile.contact;
    const email = contactEmailDraft.trim();
    if (!/^\S+@\S+\.\S+$/.test(email)) { setErrors(['Enter a valid email address for this supplier signatory.']); return; }
    if (contacts.some(item => item.email.toLowerCase() === email.toLowerCase() && item.email !== old.email)) { setErrors(['Another supplier contact already uses this email address.']); return; }
    const stored = readSavedContacts(packet.supplier).filter(item => item.email.toLowerCase() !== old.email.toLowerCase() && item.replacesProfileEmail?.toLowerCase() !== profile?.email.toLowerCase());
    const isProfileContact = old.email.toLowerCase() === profile?.email.toLowerCase() || old.email.toLowerCase() === relationship?.email.toLowerCase();
    const next = { ...old, email, ...(isProfileContact && profile ? { replacesProfileEmail: profile.email } : {}) };
    window.localStorage.setItem(contactKey(packet.supplier), JSON.stringify([...stored, next]));
    setSelectedSupplierEmails(current => current.map(value => value === old.email ? email : value));
    setContactVersion(version => version + 1);
    setPersonProfile({ type: 'supplier', contact: next });
    setEditingContactEmail(false);
    setErrors([]);
    toast.success('Supplier contact email updated · demo');
  }
  function sendEnvelope() {
    if (!selectedContacts.length) { setErrors(['Choose at least one supplier signatory.']); return; }
    const buyerSigner = working.signers.find(signer => signer.side === 'Buyer');
    if (!buyerSigner) { setErrors(['Choose the Buyer who will sign.']); return; }
    const configured: SignaturePacket = { ...working, routing: 'Supplier first', message: working.message.trim(), signers: [...selectedContacts.map(contact => ({ id: `supplier-${contact.email.toLowerCase()}`, side: 'Supplier' as const, name: contact.name, email: contact.email, status: 'Pending' as const, signedAt: null })), { ...buyerSigner, id: 'buyer-signer', name: buyer, email: buyerEmail(buyer) }] };
    const issues = signatureSendErrors(configured, approval);
    setErrors(issues);
    if (issues.length) return;
    ask({ title: 'Send the signing request?', description: `${selectedContacts.map(contact => contact.name).join(', ')} ${selectedContacts.length === 1 ? 'signs' : 'sign'} first. ${buyer} receives the next step after all supplier signers finish. This prototype does not send real email.`, confirm: 'Send for signature', run: () => { const sent = sendSignaturePacket(configured, approval); if (sent === configured) { setErrors(['The approved copy could not be sent. Reopen Approvals and confirm the latest version is approved.']); return; } save(sent); setWorking(sent); setSetupOpen(false); setErrors([]); toast.success('Signing request sent · simulated'); } });
  }
  function download(kind: 'document' | 'certificate') {
    if (packet.status !== 'Executed') return;
    const url = URL.createObjectURL(new Blob([signaturePacketText(packet, kind)], { type: 'text/plain' }));
    const anchor = document.createElement('a'); anchor.href = url; anchor.download = `${packet.contractId}-${kind === 'document' ? 'executed-demo' : 'completion-certificate-demo'}.txt`; anchor.click(); URL.revokeObjectURL(url);
  }

  const sent = Boolean(packet.sentAt);
  const supplierSigners = packet.signers.filter(item => item.side === 'Supplier');
  const supplier = supplierSigners[0];
  const buyerSigner = packet.signers.find(item => item.side === 'Buyer');
  const supplierDone = supplierSigners.length > 0 && supplierSigners.every(item => item.status === 'Signed');
  const buyerDone = buyerSigner?.status === 'Signed';
  const executed = packet.status === 'Executed';
  const stopped = ['Declined', 'Voided'].includes(packet.status);

  return <section aria-label="Signature packet" className="min-w-0">
    {confirmDialog}
    <header className="mb-5 flex flex-wrap items-start justify-between gap-3">
      <div><h2 className="text-lg font-semibold tracking-tight">{packet.title}</h2><p className="mt-1 text-xs text-muted-foreground">{packet.contractId} · {packet.entity} · Owner {packet.owner}</p></div>
      <Pill tone={executed ? 'favorable' : stopped ? 'unfavorable' : 'primary'}>{packet.status}</Pill>
    </header>

    {!sent && !stopped && <div className="grid items-start gap-8 xl:grid-cols-[minmax(0,1.3fr)_minmax(300px,0.8fr)]">
      <section aria-labelledby="signing-setup-heading" className="min-w-0">
        <div className="border-b pb-4"><h3 id="signing-setup-heading" className="font-semibold">Set up the signing request</h3><p className="mt-1 text-sm text-muted-foreground">Choose one or more supplier signatories and the Buyer. Supplier signatories finish before the Buyer.</p></div>
        <dl className="divide-y border-b">
          <div className="flex justify-between gap-4 py-3 text-sm"><dt className="text-muted-foreground">Approved version</dt><dd className="font-medium">v{packet.version}</dd></div>
          <div className="flex justify-between gap-4 py-3 text-sm"><dt className="text-muted-foreground">Contract value</dt><dd className="font-medium">{fmtMoney(packet.value)}</dd></div>
        </dl>
        <div className="mt-5 flex flex-wrap items-center gap-3"><Button size="lg" onClick={() => { setErrors([]); setSetupOpen(true); }}><Signature className="size-4"/>Start signature</Button><p className="text-xs text-muted-foreground">The envelope stays a draft until you send the request.</p></div>
      </section>
      <aside className="min-w-0 border-l pl-6 text-sm text-muted-foreground"><p className="font-medium text-foreground">Signing order</p><ol className="mt-3 space-y-3"><li className="flex items-center gap-3"><span className="grid size-7 place-items-center rounded-full bg-primary-soft text-xs font-semibold text-primary">1</span><span>Supplier signs the approved copy</span></li><li className="flex items-center gap-3"><span className="grid size-7 place-items-center rounded-full bg-muted text-xs font-semibold">2</span><span>You receive the next step by email</span></li></ol><p className="mt-4 border-t pt-3 text-xs">This prototype simulates the request. It does not send email or collect a legally binding signature.</p></aside>
    </div>}

    {sent && <>
      <div className="mb-5"><Stepper label="Signature progress" steps={[{ label: 'Approved', sub: `v${packet.version}`, state: 'done' }, { label: 'Sent', sub: packet.sentAt ?? '', state: 'done' }, { label: 'Supplier signs', sub: supplierDone ? 'Complete' : 'Awaiting supplier', state: supplierDone ? 'done' : stopped ? 'blocked' : 'current' }, { label: 'Buyer signs', sub: buyerDone ? 'Complete' : supplierDone ? 'Next step' : 'After supplier', state: buyerDone ? 'done' : supplierDone ? 'current' : 'todo' }, { label: 'Executed', sub: packet.executionDate ?? '—', state: executed ? 'done' : 'todo' }]} /></div>
      {executed ? <NextAction tone="favorable" title="Your contract is signed" detail={`All selected signers completed the approved copy on ${packet.executionDate ?? 'the recorded date'}. Download the simulated execution files below.`} /> : stopped ? <NextAction tone="unfavorable" title={`Envelope ${packet.status.toLowerCase()}`} detail={hasReplacement ? 'A replacement packet already exists.' : 'Reissue a new envelope from the approved copy to continue.'} /> : <NextAction tone="primary" title={supplierDone ? 'Your signature is next' : 'Waiting for the supplier signatures'} detail={supplierDone ? `The next step is ${buyerSigner?.name ?? 'the selected Buyer'}. A notification would arrive by email.` : `${supplierSigners.filter(item => item.status !== 'Signed').map(item => item.name).join(', ')} ${supplierSigners.length === 1 ? 'signs' : 'sign'} first. The Buyer signs next after all supplier signatories finish.`} />}
      <div className="grid gap-8 xl:grid-cols-[minmax(0,1fr)_320px]">
        <section aria-labelledby="signer-status-heading"><div className="mb-3 flex items-center justify-between gap-3"><h3 id="signer-status-heading" className="font-semibold">Signature status</h3><span className="text-xs text-muted-foreground">Supplier first · Buyer second</span></div><ol className="divide-y border-y">{packet.signers.slice().sort((a, b) => a.side === 'Supplier' ? -1 : b.side === 'Supplier' ? 1 : 0).map((signer, index) => { const isNext = signatureSignerAvailable(packet, signer.side); const signerKey = signer.id ?? signer.side; return <li key={signerKey} className="flex flex-wrap items-start justify-between gap-3 py-4"><div className="flex min-w-0 items-start gap-3"><span className={`mt-0.5 grid size-7 shrink-0 place-items-center rounded-full ${signer.status === 'Signed' ? 'bg-favorable-soft text-favorable' : 'bg-muted text-muted-foreground'}`}>{signer.status === 'Signed' ? <Check className="size-4"/> : <span className="text-xs font-semibold">{index + 1}</span>}</span><div className="min-w-0"><p className="font-medium">{signer.name}</p><p className="mt-0.5 text-xs text-muted-foreground">{signer.side === 'Supplier' ? `${signer.side} · ${profile?.name ?? packet.supplier} · ${signer.email}` : 'Buyer · Contract owner'}</p>{signer.status === 'Signed' && <p className="mt-1 text-xs text-muted-foreground">Signed {signer.signedAt ?? ''}</p>}</div></div><div className="flex flex-wrap items-center gap-2"><Pill tone={signer.status === 'Signed' ? 'favorable' : signer.status === 'Declined' ? 'unfavorable' : isNext ? 'primary' : 'neutral'}>{signer.status === 'Pending' && isNext ? 'Awaiting signature' : signer.status}</Pill>{packet.status === 'Awaiting signatures' && canAct(persona, signer.side === 'Supplier' ? 'signature.signSupplier' : 'signature.signCompany') && <><Button size="sm" variant="outline" disabled={!isNext || signer.status !== 'Pending'} onClick={() => { const next = simulateSignatureAction(packet, signerKey, 'view', '', approval); if (next !== packet) { save(next); toast.success(`${signer.side} opened the approved copy · simulated`); } }}><span className="sr-only">Simulate </span>Open copy</Button><Button size="sm" disabled={!isNext || signer.status !== 'Viewed'} onClick={() => ask({ title: `Record ${signer.side.toLowerCase()} signature?`, description: `${signer.name} signs approved v${packet.version}. Simulated — not legally binding.`, confirm: 'Sign', run: () => { const next = simulateSignatureAction(packet, signerKey, 'sign', '', approval); if (next !== packet) { save(next); toast.success('Signature recorded · demo only'); } } })}><Signature className="size-4"/>Sign</Button></>}</div></li>; })}</ol>
        </section>
        {canAct(persona, 'signature.manage') ? <aside className="min-w-0 border-l pl-6"><h3 className="font-semibold">Envelope actions</h3><p className="mt-1 text-sm text-muted-foreground">{packet.approvalSource} · approved document locked.</p><label className="mt-4 grid gap-1 text-sm">Reason for cancellation<textarea aria-label="Envelope reason" className={`${field} min-h-20`} value={note} onChange={event => setNote(event.target.value)} /></label><div className="mt-3 flex flex-wrap gap-2"><Button size="sm" variant="outline" disabled={packet.status !== 'Awaiting signatures'} onClick={() => { const next = remindSignaturePacket(packet); if (next !== packet) { save(next); toast.success('Reminder recorded · simulated'); } }}><Bell className="size-4"/>Reminder</Button><Button size="sm" variant="outline" disabled={!['Ready to send', 'Awaiting signatures', 'Declined'].includes(packet.status)} onClick={() => { if (!note.trim()) { setErrors(['Add a reason before cancelling the envelope.']); return; } ask({ title: 'Cancel this signing request?', description: 'Signers will no longer be able to sign this packet. The approved copy remains unchanged.', confirm: 'Cancel request', destructive: true, run: () => { const next = voidSignaturePacket(packet, note); if (next !== packet) { save(next); toast.success('Envelope cancelled · simulated'); } } }); }}><Ban className="size-4"/>Cancel request</Button><Button size="sm" variant="outline" disabled={hasReplacement || !['Voided', 'Declined'].includes(packet.status)} onClick={() => { const next = reissueSignaturePacket(packet, approval); if (!next) { setErrors(['Current approval is required to reissue.']); return; } save(next); toast.success('Replacement packet prepared · simulated'); }}><RotateCcw className="size-4"/>Reissue</Button></div></aside> : <aside className="border-l pl-6 text-sm text-muted-foreground">Envelope actions and reminders are handled by the Buyer.</aside>}
      </div>
      {executed && <div className="mt-5 flex flex-wrap items-center gap-3 border-t pt-4"><Button variant="outline" onClick={() => download('document')}><Download className="size-4"/>Executed copy</Button><Button variant="outline" onClick={() => download('certificate')}><Download className="size-4"/>Completion certificate</Button><Button asChild variant="outline"><Link to="/repository/$id" params={{ id: packet.contractId }}><ArrowRight className="size-4"/>Open signed contract</Link></Button><span className="text-xs text-muted-foreground">Demo files only · no legally executed document.</span></div>}
      {errors.length > 0 && <ul role="alert" className="mt-4 border border-unfavorable bg-unfavorable-soft p-3 text-sm text-unfavorable">{errors.map(error => <li key={error}>{error}</li>)}</ul>}
    </>}

    {errors.length > 0 && !sent && <ul role="alert" className="mt-4 border border-unfavorable bg-unfavorable-soft p-3 text-sm text-unfavorable">{errors.map(error => <li key={error}>{error}</li>)}</ul>}

    <Dialog open={setupOpen} onOpenChange={setSetupOpen}><DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-xl"><DialogHeader><DialogTitle>Set up signature</DialogTitle><DialogDescription>Select one or more supplier signatories, then choose the Buyer who will sign after all of them.</DialogDescription></DialogHeader>
      <div className="space-y-5 py-2">
        <div className="rounded-md border bg-muted/20 p-3"><p className="text-xs text-muted-foreground">Approved contract</p><p className="mt-1 font-medium">{packet.title}</p><p className="mt-1 text-xs text-muted-foreground">{packet.contractId} · v{packet.version} · {packet.entity}</p></div>
        <section aria-labelledby="supplier-signers-heading" className="space-y-3"><div className="flex items-center justify-between gap-3"><div><Label id="supplier-signers-heading">Supplier signatories</Label><p className="mt-1 text-xs text-muted-foreground">Choose everyone who must sign for {packet.supplier}. They sign before the Buyer.</p></div><Pill tone="neutral">{selectedContacts.length} selected</Pill></div><ul className="divide-y rounded-md border">{contacts.map((contact,index)=>{const initials=contact.name.trim().split(/\s+/).slice(0,2).map(part=>part[0]).join('').toUpperCase();const checked=selectedSupplierEmails.includes(contact.email);return <li key={`${contact.email}-${index}`} className="flex min-w-0 items-center gap-3 p-3"><Checkbox id={`signature-supplier-${index}`} checked={checked} onCheckedChange={value=>{setSelectedSupplierEmails(current=>value===true?[...new Set([...current,contact.email])]:current.filter(email=>email!==contact.email));setErrors([]);}} aria-label={`Select ${contact.name} as supplier signatory`}/><span aria-hidden="true" className="grid size-9 shrink-0 place-items-center rounded-full bg-primary-soft text-xs font-semibold text-primary">{initials}</span><button type="button" onClick={()=>{setPersonProfile({type:'supplier',contact});setEditingContactEmail(false);setErrors([]);}} className="min-w-0 flex-1 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"><span className="block truncate text-sm font-medium">{contact.name} <span className="font-normal text-muted-foreground">· {contact.role}</span></span><span className="block truncate text-xs text-muted-foreground">{contact.email}</span></button><Button type="button" size="icon" variant="ghost" className="size-8 shrink-0" aria-label={`View ${contact.name}'s profile`} title="View profile" onClick={()=>{setPersonProfile({type:'supplier',contact});setEditingContactEmail(false);}}><UserRound className="size-4"/></Button><Button type="button" size="icon" variant="ghost" className="size-8 shrink-0" aria-label={`Edit ${contact.name}'s email`} title="Edit email" onClick={()=>{setPersonProfile({type:'supplier',contact});setContactEmailDraft(contact.email);setEditingContactEmail(true);}}><Pencil className="size-4"/></Button></li>})}{!contacts.length&&<li className="p-3 text-sm text-muted-foreground">No supplier contacts saved yet. Add a signatory to continue.</li>}</ul><Button type="button" variant="outline" className="w-full justify-center" onClick={()=>{setNewContactOpen(value=>!value);setNewContact({name:'',role:'',email:''});setErrors([]);}}>{newContactOpen?<><X className="size-4"/>Close new contact</>:<><Plus className="size-4"/>Add supplier signatory</>}</Button>
          {newContactOpen&&<div className="space-y-4 rounded-md border bg-muted/20 p-4"><div className="flex items-center justify-between"><h3 className="text-sm font-semibold">Add supplier signatory</h3><Button type="button" size="icon" variant="ghost" className="size-7" aria-label="Cancel adding supplier signatory" onClick={()=>{setNewContactOpen(false);setNewContact({name:'',role:'',email:''});setErrors([]);}}><X className="size-4"/></Button></div><div className="grid gap-3 sm:grid-cols-2"><label className="grid gap-1 text-sm">Full name<Input autoFocus value={newContact.name} onChange={event=>setNewContact(current=>({...current,name:event.target.value}))} placeholder="e.g. Alex Morgan"/></label><label className="grid gap-1 text-sm">Role<select aria-label="Supplier signatory role" className={field} value={newContact.role} onChange={event=>setNewContact(current=>({...current,role:event.target.value}))}><option value="">Select a role</option><option>Account director</option><option>Commercial contact</option><option>Legal representative</option><option>Authorized signatory</option><option>Other</option></select></label><label className="grid gap-1 text-sm sm:col-span-2">Email address<Input type="email" value={newContact.email} onChange={event=>setNewContact(current=>({...current,email:event.target.value}))} placeholder="name@company.com"/></label></div><div className="flex justify-end gap-2 border-t pt-3"><Button type="button" size="sm" variant="outline" onClick={()=>{setNewContactOpen(false);setNewContact({name:'',role:'',email:''});setErrors([]);}}>Cancel</Button><Button type="button" size="sm" onClick={saveNewContact}><Plus className="size-4"/>Add signatory</Button></div></div>}
        </section>
        <div className="space-y-2"><div className="flex items-center justify-between gap-3"><Label htmlFor="buyer-signer">Buyer</Label><Button type="button" size="sm" variant="ghost" onClick={()=>setPersonProfile({type:'buyer',name:buyer})}><UserRound className="size-4"/>View profile</Button></div><select id="buyer-signer" className={field} value={buyer} onChange={event => setBuyer(event.target.value)}>{buyerChoices.map(user => <option key={user} value={user}>{user}{user===packet.owner?' · Contract owner':''}</option>)}</select><p className="text-xs text-muted-foreground">The contract owner is selected by default. Choose another Buyer with platform access if needed.</p></div>
        <div className="space-y-2"><Label htmlFor="envelope-message">Message to signers</Label><Textarea id="envelope-message" className="min-h-20" value={working.message} onChange={event => setWorking(current => ({ ...current, message: event.target.value }))} placeholder="Add a short note for the signers" /></div>
        <div className="flex items-center gap-3 rounded-md border px-3 py-2.5 text-sm"><span className="grid size-7 place-items-center rounded-full bg-primary-soft text-xs font-semibold text-primary">1</span><span className="min-w-0 flex-1"><span className="block truncate font-medium">{selectedContacts.length ? selectedContacts.map(contact=>contact.name).join(', ') : 'Supplier signatories'}</span><span className="block text-xs text-muted-foreground">Supplier signs first</span></span><ArrowRight className="size-4 text-muted-foreground"/><span className="grid size-7 place-items-center rounded-full bg-muted text-xs font-semibold">2</span><span className="font-medium">{buyer}</span></div>
        <p className="text-xs text-muted-foreground">Sending is simulated here. No real email or legally binding signature is created.</p>
        {errors.length > 0 && <ul role="alert" className="border border-unfavorable bg-unfavorable-soft p-3 text-sm text-unfavorable">{errors.map(error => <li key={error}>{error}</li>)}</ul>}
      </div>
      <DialogFooter><Button variant="outline" onClick={() => setSetupOpen(false)}>Cancel</Button><Button disabled={!selectedContacts.length || newContactOpen} onClick={sendEnvelope}><Send className="size-4"/>Send for signature</Button></DialogFooter>
    </DialogContent></Dialog>
    <Sheet open={personProfile!==null} onOpenChange={open=>{if(!open){setPersonProfile(null);setEditingContactEmail(false);setErrors([]);}}}><SheetContent side="right" className="w-full overflow-y-auto sm:max-w-lg">{personProfile?.type==='supplier' ? <div className="space-y-5 pt-4"><SheetHeader className="p-0 pr-8"><div className="flex items-center gap-3"><span className="grid size-12 shrink-0 place-items-center rounded-full bg-primary-soft text-sm font-semibold text-primary">{personProfile.contact.name.trim().split(/\s+/).slice(0,2).map(part=>part[0]).join('').toUpperCase()}</span><div className="min-w-0"><SheetTitle>{personProfile.contact.name}</SheetTitle><SheetDescription className="mt-1">{personProfile.contact.role} · {packet.supplier}</SheetDescription></div></div></SheetHeader><p className="text-sm text-muted-foreground">Supplier signatory profile · shared with the supplier review contact list for future contracts.</p>{editingContactEmail?<><label className="grid gap-1 text-sm font-medium">Email address<Input autoFocus type="email" value={contactEmailDraft} onChange={event=>setContactEmailDraft(event.target.value)}/></label>{errors.length>0&&<p role="alert" className="text-sm text-unfavorable">{errors.join(' ')}</p>}<div className="flex justify-end gap-2 border-t pt-4"><Button type="button" variant="outline" onClick={()=>{setEditingContactEmail(false);setContactEmailDraft(personProfile.contact.email);setErrors([]);}}>Cancel</Button><Button type="button" onClick={saveContactEmail}><Save className="size-4"/>Save email</Button></div></>:<><dl className="divide-y border-y"><div className="py-3"><dt className="text-xs text-muted-foreground">Role</dt><dd className="mt-1 text-sm font-medium">{personProfile.contact.role}</dd></div><div className="py-3"><dt className="text-xs text-muted-foreground">Email address</dt><dd className="mt-1 break-all text-sm font-medium">{personProfile.contact.email}</dd></div><div className="py-3"><dt className="text-xs text-muted-foreground">Supplier</dt><dd className="mt-1 text-sm font-medium">{packet.supplier}</dd></div></dl><div className="flex justify-end border-t pt-4"><Button type="button" onClick={()=>{setContactEmailDraft(personProfile.contact.email);setEditingContactEmail(true);}}><Pencil className="size-4"/>Edit email</Button></div></>}</div>:personProfile?.type==='buyer'?<div className="space-y-5 pt-4"><SheetHeader className="p-0 pr-8"><div className="flex items-center gap-3"><span className="grid size-12 place-items-center rounded-full bg-primary-soft text-sm font-semibold text-primary">{personProfile.name.split(/\s+/).slice(0,2).map(part=>part[0]).join('').toUpperCase()}</span><div className="min-w-0"><SheetTitle>{personProfile.name}</SheetTitle><SheetDescription className="mt-1">Buyer · platform user</SheetDescription></div></div></SheetHeader><dl className="divide-y border-y"><div className="py-3"><dt className="text-xs text-muted-foreground">Contract role</dt><dd className="mt-1 text-sm font-medium">Contract owner / authorised buyer signatory</dd></div><div className="py-3"><dt className="text-xs text-muted-foreground">Platform access</dt><dd className="mt-1 text-sm font-medium">Connect Contracts buyer</dd></div></dl><p className="text-xs text-muted-foreground">Buyer identity is selected from platform users. No email needs to be entered here.</p></div>:<SheetHeader><SheetTitle>Profile</SheetTitle><SheetDescription>Select a signer to view their profile.</SheetDescription></SheetHeader>}</SheetContent></Sheet>
  </section>;
}

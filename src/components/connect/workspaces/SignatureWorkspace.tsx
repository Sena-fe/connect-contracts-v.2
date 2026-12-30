import { NativeSelect } from "@/components/ui/select";
import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowDown, ArrowRight, ArrowUp, Ban, Check, Download, Pencil, Plus, RotateCcw, Save, Send, Signature, UserRound, X } from 'lucide-react';
import { Link } from '@tanstack/react-router';
import { toast } from 'sonner';
import { usePersona } from '@/components/connect/PersonaContext';
import { Button, IconButton } from '@/components/ui/button';
import { Tag } from '@/components/ui/tag';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Checkbox } from '@/components/ui/checkbox';
import { IdentityAvatar } from '@/components/ui/avatar';
import { Card } from '@/components/ui/card';
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { SUPPLIER_PROFILES, signatureSendErrors, sendSignaturePacket, simulateSignatureAction, signatureSignerAvailable, voidSignaturePacket, reissueSignaturePacket, signaturePacketText, fmtMoney, type SignatureFieldPlacement, type SignaturePacket, type SignatureSigner, type ApprovalRecord, type SupplierRelationship } from '@/data/contracts';
import { useRequests } from '@/components/connect/RequestContext';
import { canAct } from '@/lib/personas';
import { Stepper, NextAction, useConfirm } from './ExecutionKit';
import { SignatureFieldEditor } from './SignatureFieldEditor';
import { defaultSignatureFields } from '@/lib/signature-fields';
import { entitySignatories, LEGAL_SIGNATORY, type EntitySignatoryProfile } from '@/data/signature-authority';

type SupplierContact = { name: string; role: string; email: string; replacesProfileEmail?: string };
type SigningSide = 'Supplier' | 'Buyer';
function entitySignerKey(entity: string, email: string) { return `${entity}::${email.toLowerCase()}`; }
function signerId(email: string) { return `entity-signer-${email.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`; }

function contactKey(supplier: string) { return `connect-contracts:supplier-contacts:${supplier}`; }
function demoBuyerEmail(name: string) {
  const demoProfiles: Record<string, string> = {
    'L. Coelho': 'l.coelho@connect.example',
    'A. Martins': 'a.martins@connect.example',
    'J. Patel': 'j.patel@connect.example',
    'M. Rossi': 'm.rossi@connect.example',
  };
  return demoProfiles[name] ?? 'buyer@connect.example';
}
function readSavedContacts(supplier: string): SupplierContact[] {
  if (typeof window === 'undefined') return [];
  try {
    const parsed: unknown = JSON.parse(window.localStorage.getItem(contactKey(supplier)) ?? '[]');
    return Array.isArray(parsed) ? parsed.filter((item): item is SupplierContact => Boolean(item && typeof item.name === 'string' && typeof item.role === 'string' && typeof item.email === 'string')) : [];
  } catch { return []; }
}
export function SignatureWorkspace({ contractId, embedded = false }: { contractId?: string | undefined; embedded?: boolean }) {
  const { persona } = usePersona();
  const { signaturePackets, saveSignaturePacket, approvals, supplierRelationships } = useRequests();
  const available = signaturePackets.filter(packet => !signaturePackets.some(other => other.contractId === packet.contractId && other.attempt > packet.attempt));
  const packet = contractId ? available.find(item => item.contractId === contractId) : available.find(item => item.status === 'Ready to send') ?? available[0];
  const approval = approvals.find(item => item.id === packet?.contractId);
  if (!packet) return <p className="rounded-lg border border-dashed p-10 text-center text-sm text-muted-foreground">No signature packet is ready to configure.</p>;
  return <PacketDetail key={packet.id} packet={packet} approval={approval} save={saveSignaturePacket} hasReplacement={signaturePackets.some(item => item.contractId === packet.contractId && item.attempt > packet.attempt)} persona={persona} supplierRelationships={supplierRelationships} embedded={embedded} />;
}

function PacketDetail({ packet, approval, save, hasReplacement, persona, supplierRelationships, embedded }: { packet: SignaturePacket; approval: ApprovalRecord | undefined; save: (packet: SignaturePacket) => void; hasReplacement: boolean; persona: ReturnType<typeof usePersona>['persona']; supplierRelationships: SupplierRelationship[]; embedded: boolean }) {
  const [confirmDialog, ask] = useConfirm();
  const latestPacket = useRef(packet);
  latestPacket.current = packet;
  const [setupOpen, setSetupOpen] = useState(packet.status === 'Ready to send');
  const [cancelStep, setCancelStep] = useState<'reason'|'confirm'|null>(null);
  const [working, setWorking] = useState<SignaturePacket>(() => ({ ...packet, routing: 'Supplier first' }));
  const [note, setNote] = useState('');
  const [errors, setErrors] = useState<string[]>([]);
  const signingEntities = (packet.content?.legalEntities?.filter(Boolean) ?? []).length
    ? packet.content!.legalEntities!.filter(Boolean)
    : packet.entity ? [packet.entity] : [];
  const dagApproverNames = approval?.reviewers.map(reviewer => reviewer.who) ?? [];
  const entitySignerGroups = signingEntities.map(entity => ({ entity, signatories: entitySignatories(entity, packet.value, packet.content?.type ?? '', dagApproverNames) }));
  const [selectedEntitySignerKeys, setSelectedEntitySignerKeys] = useState<string[]>(() => {
    const savedEmails = packet.signers.filter(signer => signer.side === 'Buyer' && signer.role !== 'Legal').map(signer => signer.email.toLowerCase());
    return entitySignerGroups.flatMap(group => {
      const saved = group.signatories.filter(profile => savedEmails.includes(profile.email.toLowerCase()));
      const defaults = saved.length ? saved : group.signatories.slice(0, 2);
      return defaults.map(profile => entitySignerKey(group.entity, profile.email));
    });
  });
  const [legalSignerIncluded, setLegalSignerIncluded] = useState(() => packet.signers.some(signer => signer.side === 'Buyer' && signer.role === 'Legal'));
  const [manualBuyerSignatories, setManualBuyerSignatories] = useState<Array<EntitySignatoryProfile & { entity: string }>>([]);
  const [manualSignerEntity, setManualSignerEntity] = useState('');
  const [manualSignerName, setManualSignerName] = useState('');
  const [manualSignerEmail, setManualSignerEmail] = useState('');
  const [signingOrder, setSigningOrder] = useState<SigningSide[]>(['Supplier', 'Buyer']);
  const [fieldEditorOpen, setFieldEditorOpen] = useState(false);
  const [fieldPlacements, setFieldPlacements] = useState<SignatureFieldPlacement[]>(packet.fieldPlacements ?? []);
  const signatureTables: SignatureFieldPlacement['table'][] = packet.content?.type === 'MSA' && (packet.content.includeInitialSow ?? true) ? ['Master Agreement', 'SOW'] : ['Master Agreement'];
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
  const supplierDraftSigners: SignatureSigner[] = selectedContacts.map(contact => ({ id: 'supplier-' + contact.email.toLowerCase(), side: 'Supplier', name: contact.name, email: contact.email, status: 'Pending', signedAt: null }));
  const selectedEntitySigners = entitySignerGroups.flatMap(group => group.signatories
    .filter(profile => selectedEntitySignerKeys.includes(entitySignerKey(group.entity, profile.email)))
    .map(profile => ({ ...profile, entity: group.entity })));
  const mergedEntitySigners = new Map<string, { name: string; email: string; entities: string[] }>();
  selectedEntitySigners.forEach(profile => {
    const key = profile.email.toLowerCase();
    const existing = mergedEntitySigners.get(key);
    if (existing) { if (!existing.entities.includes(profile.entity)) existing.entities.push(profile.entity); }
    else mergedEntitySigners.set(key, { name: profile.name, email: profile.email, entities: [profile.entity] });
  });
  const buyerDraftSigners: SignatureSigner[] = [
    ...[...mergedEntitySigners.values()].map(profile => ({ id: signerId(profile.email), side: 'Buyer' as const, name: profile.name, email: profile.email, role: 'Entity signatory' as const, entity: profile.entities.join(' · '), status: 'Pending' as const, signedAt: null })),
    ...manualBuyerSignatories.map(profile => ({ id: signerId(profile.email), side: 'Buyer' as const, name: profile.name, email: profile.email, role: 'Entity signatory' as const, entity: profile.entity, status: 'Pending' as const, signedAt: null })),
    ...(legalSignerIncluded ? [{ id: 'buyer-legal-signer', side: 'Buyer' as const, name: LEGAL_SIGNATORY.name, email: LEGAL_SIGNATORY.email, role: 'Legal' as const, entity: 'AB InBev Legal', status: 'Pending' as const, signedAt: null }] : []),
  ];
  const draftSigners = signingOrder.flatMap(side => side === 'Supplier' ? supplierDraftSigners : buyerDraftSigners);
  const fieldRecipientKey = draftSigners.map(signer => `${signer.id}:${signer.name}`).join('|');
  const previousRecipientKey = useRef(fieldRecipientKey);

  useEffect(() => {
    const rosterChanged = previousRecipientKey.current !== fieldRecipientKey;
    previousRecipientKey.current = fieldRecipientKey;
    const recipientIds = new Set(draftSigners.map(signer => signer.id ?? signer.side));
    setFieldPlacements(current => {
      if (rosterChanged) {
        const defaults = signatureTables.flatMap(table => defaultSignatureFields(draftSigners, table));
        const retainedExtras = current.filter(field => field.type !== 'SignHere' && recipientIds.has(field.recipientId));
        return [...defaults, ...retainedExtras];
      }
      const retained = current.filter(field => recipientIds.has(field.recipientId)).map(field => {
        const recipient = draftSigners.find(signer => (signer.id ?? signer.side) === field.recipientId);
        return recipient ? { ...field, table: field.table ?? 'Master Agreement', recipientName: recipient.name } : field;
      });
      const covered = new Set(retained.filter(field => field.type === 'SignHere').map(field => `${field.recipientId}:${field.table ?? 'Master Agreement'}`));
      const missing = signatureTables.flatMap(table => draftSigners.filter(signer => !covered.has(`${signer.id ?? signer.side}:${table}`)).map(signer => ({ signer, table })));
      return missing.length ? [...retained, ...missing.flatMap(({ signer, table }) => defaultSignatureFields([signer], table))] : retained;
    });
  // The serialized participant list makes this effect respond only when a signer is added, removed or renamed.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fieldRecipientKey, signatureTables.join('|')]);

  function moveSigningSide(side: SigningSide, direction: -1 | 1) {
    setSigningOrder(current => {
      const from = current.indexOf(side);
      const to = from + direction;
      if (from < 0 || to < 0 || to >= current.length) return current;
      const next = [...current];
      const moved = next[from]!;
      next[from] = next[to]!;
      next[to] = moved;
      return next;
    });
  }

  useEffect(() => {
    if (!selectedSupplierEmails.length && initialContact) setSelectedSupplierEmails([initialContact.email]);
  }, [initialContact, selectedSupplierEmails.length]);
  useEffect(() => setWorking(current => ({ ...current, routing: 'Supplier first' })), [packet.id]);
  useEffect(() => {
    if (!embedded || packet.status !== 'Awaiting signatures' || packet.events[0]?.action !== 'Envelope sent · simulated') return;
    const timer = window.setTimeout(() => {
      const signNextNonUserSigner = (current: SignaturePacket) => {
        const signer = current.signers.find(item => item.status !== 'Signed');
        if (!signer) return;
        const belongsToUser = signer.side === 'Buyer' && signer.name.toLowerCase().includes('luca');
        if (belongsToUser || !signatureSignerAvailable(current, signer.id ?? signer.side)) return;
        const viewed = simulateSignatureAction(current, signer.id ?? signer.side, 'view', '', approval);
        if (viewed === current) return;
        save(viewed);
        window.setTimeout(() => {
          const fresh = latestPacket.current;
          const freshSigner = fresh.signers.find(item => item.status !== 'Signed');
          if (!freshSigner || (freshSigner.id ?? freshSigner.side) !== (signer.id ?? signer.side) || freshSigner.status !== 'Viewed') { signNextNonUserSigner(fresh); return; }
          const signed = simulateSignatureAction(fresh, freshSigner.id ?? freshSigner.side, 'sign', '', approval);
          if (signed === fresh) return;
          save(signed);
          toast.success(`${freshSigner.side} signature recorded · prototype`);
          if (signed.status === 'Awaiting signatures') signNextNonUserSigner(signed);
        }, 700);
      };
      signNextNonUserSigner(latestPacket.current);
    }, 2600);
    return () => window.clearTimeout(timer);
  }, [embedded,packet.id,packet.status,packet.sentAt,packet.events[0]?.action,packet.signers.map(signer=>`${signer.id??signer.side}:${signer.status}`).join('|'),approval,save]);
  useEffect(() => { if (packet.status !== 'Ready to send') setSetupOpen(false); }, [packet.id,packet.status]);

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
    if (entitySignerGroups.some(group => group.signatories.length > 0 && group.signatories.filter(profile => selectedEntitySignerKeys.includes(entitySignerKey(group.entity, profile.email))).length < 2)) { setErrors(['Select two authorised AB InBev signatories for each entity. For GPO, include the category Director or VP.']); return; }
    if (!selectedEntitySigners.length && !manualBuyerSignatories.length && !legalSignerIncluded) { setErrors(['No signatories are preselected for this entity. Contact Legal and add the confirmed signers before continuing.']); return; }
    if (entitySignerGroups.some(group => group.signatories.length === 0 && manualBuyerSignatories.filter(profile => profile.entity === group.entity).length + (legalSignerIncluded ? 1 : 0) < 2)) { setErrors(['Worldwide Investments has no preset signatories. Add the names and emails confirmed by Legal; two company signatories are required.']); return; }
    const signers = draftSigners.map(signer => ({ ...signer, status: 'Pending' as const, signedAt: null }));
    const requiredSigners = new Set(signers.map(signer => signer.id ?? signer.side));
    const missingFields = signatureTables.flatMap(table => signers.filter(signer => !fieldPlacements.some(field => field.recipientId === (signer.id ?? signer.side) && (field.table ?? 'Master Agreement') === table && field.type === 'SignHere' && field.required)).map(signer => `${signer.name} · ${table}`));
    if (missingFields.length) { setErrors([`Add a required signature field for ${missingFields.join(', ')}.`]); setFieldEditorOpen(true); return; }
    const activeFields = fieldPlacements.filter(field => requiredSigners.has(field.recipientId));
    const configured: SignaturePacket = { ...working, routing: 'Sequential', message: working.message.trim(), signers, fieldPlacements: activeFields };
    const issues = signatureSendErrors(configured, approval);
    setErrors(issues);
    if (issues.length) return;
    const orderNames = signingOrder.flatMap(side => side === 'Supplier' ? selectedContacts.map(contact => contact.name) : buyerDraftSigners.map(signer => signer.name));
    ask({ title: 'Send the signing request?', description: `Signers will follow this order: ${orderNames.join(' → ')}. The names, verified email addresses and signature field positions will be saved. This prototype does not send real email.`, confirm: 'Send for signature', run: () => { const sent = sendSignaturePacket(configured, approval); if (sent === configured) { setErrors(['The approved copy could not be sent. Reopen Approvals and confirm the latest version is approved.']); return; } save(sent); setWorking(sent); setSetupOpen(false); setErrors([]); toast.success('Signing request sent · simulated'); } });
  }
  function openCancelRequest(){setNote('');setErrors([]);setCancelStep('reason');}
  function continueCancelRequest(){if(!note.trim()){setErrors(['Add a reason before cancelling the signing request.']);return;}setErrors([]);setCancelStep('confirm');}
  function confirmCancelRequest(){const next=voidSignaturePacket(packet,note);if(next===packet){setErrors(['This signing request can no longer be cancelled.']);return;}save(next);setCancelStep(null);setNote('');toast.success('Signing request cancelled · simulated');}
  function reissuePacket(){const next=reissueSignaturePacket(packet,approval);if(!next){setErrors(['Current approval is required to reissue.']);return;}save(next);setErrors([]);toast.success('Replacement packet prepared · simulated');}
  function signCurrentSigner(){
    if(!nextSigner)return;
    const signerKey=nextSigner.id??nextSigner.side;
    ask({title:`Record ${nextSigner.side.toLowerCase()} signature?`,description:`${nextSigner.name} signs approved v${packet.version}. Simulated — not legally binding.`,confirm:'Sign',run:()=>{
      const viewed=nextSigner.status==='Pending'?simulateSignatureAction(packet,signerKey,'view','',approval):packet;
      const signed=simulateSignatureAction(viewed,signerKey,'sign','',approval);
      if(signed!==packet){save(signed);toast.success('Signature recorded · demo only');}
    }});
  }
  function download(kind: 'document' | 'certificate') {
    if (packet.status !== 'Executed') return;
    const url = URL.createObjectURL(new Blob([signaturePacketText(packet, kind)], { type: 'text/plain' }));
    const anchor = document.createElement('a'); anchor.href = url; anchor.download = `${packet.contractId}-${kind === 'document' ? 'executed-demo' : 'completion-certificate-demo'}.txt`; anchor.click(); URL.revokeObjectURL(url);
  }

  const sent = Boolean(packet.sentAt);
  const supplierSigners = packet.signers.filter(item => item.side === 'Supplier');
  const supplier = supplierSigners[0];
  const buyerSigners = packet.signers.filter(item => item.side === 'Buyer');
  const entityBuyerSigners = buyerSigners.filter(item => item.role !== 'Legal');
  const legalSignerInPacket = buyerSigners.some(item => item.role === 'Legal');
  const legalSignerDone = buyerSigners.filter(item => item.role === 'Legal').every(item => item.status === 'Signed');
  const supplierDone = supplierSigners.length > 0 && supplierSigners.every(item => item.status === 'Signed');
  const buyerDone = buyerSigners.length > 0 && buyerSigners.every(item => item.status === 'Signed');
  const entityBuyerDone = entityBuyerSigners.length > 0 && entityBuyerSigners.every(item => item.status === 'Signed');
  const nextSigner = packet.signers.find(item => item.status !== 'Signed');
  const executed = packet.status === 'Executed';
  const stopped = ['Declined', 'Voided'].includes(packet.status);
  const parallelActive = packet.routing === 'Parallel' && packet.status === 'Awaiting signatures';
  const supplierSigningState = supplierDone ? 'done' : stopped ? 'blocked' : parallelActive || nextSigner?.side === 'Supplier' ? 'current' : 'todo';
  const buyerSigningState = buyerDone ? 'done' : stopped ? 'blocked' : parallelActive || nextSigner?.side === 'Buyer' ? 'current' : 'todo';

  return <section aria-label="Signature packet" className={`min-w-0 ${embedded?'pb-24':''}`}>
    {confirmDialog}
    {!embedded&&<header className="mb-5 flex flex-wrap items-start justify-between gap-3">
      <div><h2 className="text-lg font-semibold tracking-tight">{packet.title}</h2><p className="mt-1 text-xs text-muted-foreground">{packet.contractId} · {packet.entity} · Owner {packet.owner}</p></div>
      <Tag appearance="outline" tone={executed ? 'positive' : stopped ? 'danger' : 'primary'}>{packet.status}</Tag>
    </header>}

    {!sent && !stopped && <div className="grid items-start gap-8 xl:grid-cols-[minmax(0,1.3fr)_minmax(300px,0.8fr)]">
      <section aria-labelledby="signing-setup-heading" className="min-w-0">
        <div className="border-b pb-4"><h3 id="signing-setup-heading" className="font-semibold">Set up the signing request</h3><p className="mt-1 text-sm text-muted-foreground">Choose supplier signatories and the authorised signatories for each AB InBev entity. Supplier signatories finish before the company signers.</p></div>
        <dl className="divide-y border-b">
          <div className="flex justify-between gap-4 py-3 text-sm"><dt className="text-muted-foreground">Approved version</dt><dd className="font-medium">v{packet.version}</dd></div>
          <div className="flex justify-between gap-4 py-3 text-sm"><dt className="text-muted-foreground">Contract value</dt><dd className="font-medium">{fmtMoney(packet.value)}</dd></div>
        </dl>
        <div className="mt-5 flex flex-wrap items-center gap-3"><Button type="button" variant="primary" size="medium" onClick={() => { setErrors([]); setSetupOpen(true); }}><Signature className="size-4"/>Start signature</Button><p className="text-xs text-muted-foreground">The envelope stays a draft until you send the request.</p></div>
      </section>
      <aside className="min-w-0 space-y-4 border-l pl-6 text-sm text-muted-foreground"><div><p className="font-medium text-foreground">Signing order</p><ol className="mt-3 space-y-3">{signingOrder.map((side,index)=><li key={side} className="flex items-center gap-3"><span className={`grid size-7 place-items-center rounded-full text-xs font-semibold ${index===0?'bg-primary-soft text-primary':'bg-muted'}`}>{index+1}</span><span>{side==='Supplier'?'Supplier signatories':'AB InBev entity signatories'} sign {index===0?'first':'next'}.</span></li>)}</ol></div><div className="border-t pt-4"><p className="font-medium text-foreground">Signature tables</p><p className="mt-1 text-xs">Signer fields sit in the Master Agreement table and, for an MSA, the SOW table. Edit positions only if needed.</p><div className="mx-auto mt-3 max-w-[360px]"><SignatureFieldEditor readOnly contractTitle={packet.title} contractId={packet.contractId} version={packet.version} supplier={packet.supplier} entity={packet.entity} document={packet.document} content={packet.content} signers={draftSigners} fields={fieldPlacements.filter(item=>draftSigners.some(signer=>(signer.id??signer.side)===item.recipientId))} onChange={setFieldPlacements}/></div><Button type="button" variant="tertiary" size="small" className="mt-3 w-full" onClick={()=>setFieldEditorOpen(true)}><Pencil className="size-4"/>Edit positions</Button></div><p className="border-t pt-3 text-xs">This prototype simulates the request. It does not send email or collect a legally binding signature.</p></aside>
    </div>}

    {sent && <>
      {!embedded&&<div className="mb-5"><Stepper label="Signature progress" steps={[{ label: 'Approved', sub: `v${packet.version}`, state: 'done' }, { label: 'Sent', sub: packet.sentAt ?? '', state: 'done' }, { label: 'Supplier signs', sub: supplierDone ? 'Complete' : parallelActive ? 'Available' : nextSigner?.side === 'Supplier' ? 'Next signer' : 'After Buyer', state: supplierSigningState }, { label: 'Entity signs', sub: entityBuyerDone ? 'Complete' : parallelActive ? 'Available' : nextSigner?.side === 'Buyer' && nextSigner.role !== 'Legal' ? 'Next signer' : 'After suppliers', state: entityBuyerDone ? 'done' : stopped ? 'blocked' : parallelActive || nextSigner?.side === 'Buyer' && nextSigner.role !== 'Legal' ? 'current' : 'todo' }, ...(legalSignerInPacket ? [{ label: 'Legal signs', sub: legalSignerDone ? 'Complete' : parallelActive ? 'Available' : nextSigner?.role === 'Legal' ? 'Next signer' : 'After entity', state: legalSignerDone ? 'done' as const : stopped ? 'blocked' as const : parallelActive || nextSigner?.role === 'Legal' ? 'current' as const : 'todo' as const }] : []), { label: 'Executed', sub: packet.executionDate ?? '—', state: executed ? 'done' : 'todo' }]} /></div>}
      {executed ? <section role="status" aria-live="polite" className="relative isolate mb-6 overflow-hidden rounded-lg border bg-favorable-soft/50 p-5 sm:p-6">
        <div aria-hidden="true" className="confetti pointer-events-none absolute inset-0 z-0 overflow-hidden">{Array.from({length:20},(_,index)=>{const left=(index*47)%100;const shape=index%5===0?'50%':'2px';return <span key={index} style={{left:`${left}%`,backgroundColor:['var(--favorable)','var(--primary)','#7b8fbd','#e68170'][index%4],width:`${6+(index%3)*2}px`,height:`${8+(index%3)*3}px`,borderRadius:shape,animationDelay:`${(index%8)*55}ms`,animationDuration:`${1900+(index%4)*220}ms`}}/>;})}</div>
        <div className="relative z-10 grid gap-5 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center">
          <div className="flex min-w-0 items-center gap-4">
            <div className="grid size-14 shrink-0 place-items-center rounded-full bg-background text-favorable motion-safe:animate-in motion-safe:zoom-in-50 motion-safe:duration-500"><Check className="size-7" /></div>
            <div className="min-w-0"><div className="flex flex-wrap items-center gap-2"><h3 className="text-lg font-semibold">All signatures are complete</h3><Tag appearance="outline" tone="positive">Executed</Tag></div><p className="mt-1 text-sm text-muted-foreground">Everyone signed approved v{packet.version} on {packet.executionDate ?? 'the recorded date'}.</p></div>
          </div>
          <Button asChild variant="tertiary" size="medium" className="w-full sm:w-auto"><Link to="/repository/$id" params={{ id: packet.contractId }}>Open completed contract<ArrowRight className="size-4" /></Link></Button>
        </div>
        <p className="relative z-10 mt-4 border-t border-favorable/20 pt-3 text-xs text-muted-foreground">Signed by {packet.signers.map(item => item.name).join(', ')} · Demo signature only</p>
      </section> : stopped ? <NextAction tone="unfavorable" title={`Envelope ${packet.status.toLowerCase()}`} detail={hasReplacement ? 'A replacement packet already exists.' : 'Reissue a new envelope from the approved copy to continue.'} /> : parallelActive ? <NextAction tone="primary" title="Signatures can proceed in parallel" detail="Supplier and Buyer signers can open and sign the approved copy in either order." /> : <NextAction tone="primary" title={nextSigner?.side === 'Buyer' ? (nextSigner.role === 'Legal' ? 'Waiting for Legal' : 'Waiting for the AB InBev entity') : 'Waiting for supplier signatures'} detail={nextSigner ? `${nextSigner.name} is next to sign. The remaining signers follow the order shown below.` : 'No signer is currently waiting to act.'} />}
      <div className="grid gap-8">
        <section aria-labelledby="signer-status-heading"><div className="mb-3 flex flex-wrap items-center justify-between gap-3"><h3 id="signer-status-heading" className="font-semibold">Signature status</h3><span className="max-w-full break-words text-xs text-muted-foreground">{packet.routing === 'Parallel' ? 'Parallel signing' : `Signing order · ${[...new Set(packet.signers.map(signer => signer.side))].join(' → ')}`}</span></div><ol className="divide-y border-y">{packet.signers.map((signer, index) => { const signerKey = signer.id ?? signer.side; const isNext = signatureSignerAvailable(packet, signerKey); return <li key={signerKey} className="flex flex-wrap items-start justify-between gap-3 py-4"><div className="flex min-w-0 items-start gap-3"><span className={`mt-0.5 grid size-7 shrink-0 place-items-center rounded-full ${signer.status === 'Signed' ? 'bg-favorable-soft text-favorable' : 'bg-muted text-muted-foreground'}`}>{signer.status === 'Signed' ? <Check className="size-4"/> : <span className="text-xs font-semibold">{index + 1}</span>}</span><div className="min-w-0"><p className="font-medium">{signer.name}</p><p className="mt-0.5 text-xs text-muted-foreground">{signer.side === 'Supplier' ? `${signer.side} · ${profile?.name ?? packet.supplier} · ${signer.email}` : signer.role === 'Legal' ? `Legal · ${signer.email}` : `AB InBev · ${signer.entity ?? 'Entity signatory'} · ${signer.email}`}</p>{signer.status === 'Signed' && <p className="mt-1 text-xs text-muted-foreground">Signed {signer.signedAt ?? ''}</p>}</div></div><div className="flex flex-wrap items-center gap-2"><Tag appearance="outline" tone={signer.status === 'Signed' ? 'positive' : signer.status === 'Declined' ? 'danger' : isNext ? 'primary' : 'neutral'}>{signer.status === 'Pending' && isNext ? 'Awaiting signature' : signer.status}</Tag>{!embedded&&packet.status === 'Awaiting signatures' && canAct(persona, signer.side === 'Supplier' ? 'signature.signSupplier' : 'signature.signCompany') && <><Button type="button" size="small" variant="tertiary" disabled={!isNext || signer.status !== 'Pending'} onClick={() => { const next = simulateSignatureAction(packet, signerKey, 'view', '', approval); if (next !== packet) { save(next); toast.success(`${signer.side} opened the approved copy · simulated`); } }}><span className="sr-only">Simulate </span>Open copy</Button><Button type="button" size="small" variant="primary" disabled={!isNext || signer.status !== 'Viewed'} onClick={() => ask({ title: `Record ${signer.side.toLowerCase()} signature?`, description: `${signer.name} signs approved v${packet.version}. Simulated — not legally binding.`, confirm: 'Sign', run: () => { const next = simulateSignatureAction(packet, signerKey, 'sign', '', approval); if (next !== packet) { save(next); toast.success('Signature recorded · demo only'); } } })}><Signature className="size-4"/>Sign</Button></>}</div></li>; })}</ol>
        </section>
      </div>
      {executed && <div className="mt-5 flex flex-wrap items-center gap-3 border-t pt-4"><Button type="button" variant="tertiary" size="small" onClick={() => download('document')}><Download className="size-4"/>Executed copy</Button><Button type="button" variant="tertiary" size="small" onClick={() => download('certificate')}><Download className="size-4"/>Completion certificate</Button><span className="text-xs text-muted-foreground">Demo files only · no legally executed document.</span></div>}
      {errors.length > 0 && <ul role="alert" className="mt-4 border border-unfavorable bg-unfavorable-soft p-3 text-sm text-unfavorable">{errors.map(error => <li key={error}>{error}</li>)}</ul>}
    </>}

    {errors.length > 0 && !sent && <ul role="alert" className="mt-4 border border-unfavorable bg-unfavorable-soft p-3 text-sm text-unfavorable">{errors.map(error => <li key={error}>{error}</li>)}</ul>}
    {embedded&&['Ready to send','Awaiting signatures','Declined','Voided'].includes(packet.status)&&<footer className="fixed inset-x-0 bottom-0 z-50 border-t bg-background/95 px-4 py-3 shadow-[0_-4px_18px_rgba(15,23,42,0.08)] backdrop-blur sm:px-6">
      <div className="mx-auto flex max-w-[1600px] flex-wrap items-center justify-between gap-3">
        <div className="min-w-0"><p className="text-sm font-semibold">{packet.status==='Awaiting signatures'?`Signature · ${nextSigner?.side??'Complete'}`:'Signature request'}</p><p className="truncate text-xs text-muted-foreground">{packet.status==='Awaiting signatures'&&nextSigner?`${nextSigner.name} is next to sign · v${packet.version}`:packet.status==='Ready to send'?'Configure the signers and send the request':`Request ${packet.status.toLowerCase()} · v${packet.version}`}</p></div>
        <div className="flex flex-wrap items-center gap-2">
          {canAct(persona,'signature.manage')&&['Ready to send','Awaiting signatures','Declined'].includes(packet.status)&&<Button type="button" size="medium" variant="tertiary" outlined={false} disabled={packet.signers.some(signer=>signer.status==='Signed')} onClick={openCancelRequest}><Ban className="size-4"/>Cancel request</Button>}
          {sent&&packet.status==='Awaiting signatures'&&nextSigner&&canAct(persona,nextSigner.side==='Supplier'?'signature.signSupplier':'signature.signCompany')&&<Button type="button" size="medium" variant="primary" disabled={!signatureSignerAvailable(packet,nextSigner.id??nextSigner.side)||!['Pending','Viewed'].includes(nextSigner.status)} onClick={signCurrentSigner}><Signature className="size-4"/>Sign</Button>}
          {canAct(persona,'signature.manage')&&['Voided','Declined'].includes(packet.status)&&<Button type="button" size="medium" variant="tertiary" disabled={hasReplacement} onClick={reissuePacket}><RotateCcw className="size-4"/>Reissue</Button>}
        </div>
      </div>
    </footer>}

    <Dialog open={cancelStep!==null} onOpenChange={open=>{if(!open){setCancelStep(null);setErrors([]);}}}><DialogContent className="sm:max-w-lg"><DialogHeader><DialogTitle>{cancelStep==='confirm'?'Confirm request cancellation':'Cancel signing request'}</DialogTitle><DialogDescription>{cancelStep==='confirm'?'The signing request will be cancelled. Signers will no longer be able to act on this packet.':'Add a reason for cancelling this signing request.'}</DialogDescription></DialogHeader>{cancelStep==='reason'?<label className="grid gap-2 text-sm font-medium">Reason for cancellation<Textarea autoFocus className="min-h-24 font-normal" value={note} onChange={event=>{setNote(event.target.value);setErrors([]);}} placeholder="Explain why this signing request is being cancelled"/></label>:<div className="rounded-md border bg-muted/30 p-3 text-sm"><p className="font-medium">Cancellation reason</p><p className="mt-1 whitespace-pre-wrap text-muted-foreground">{note}</p></div>}{errors.length>0&&<p role="alert" className="text-sm text-unfavorable">{errors.join(' ')}</p>}<DialogFooter>{cancelStep==='confirm'&&<Button type="button" variant="tertiary" size="small" onClick={()=>setCancelStep('reason')}>Back</Button>}<Button type="button" variant="tertiary" size="small" onClick={()=>setCancelStep(null)}>Keep request</Button>{cancelStep==='reason'?<Button type="button" variant="primary" size="small" disabled={!note.trim()} onClick={continueCancelRequest}>Continue</Button>:<Button type="button" variant="danger" size="medium" onClick={confirmCancelRequest}><Ban className="size-4"/>Confirm cancellation</Button>}</DialogFooter></DialogContent></Dialog>

    <Dialog open={setupOpen} onOpenChange={setSetupOpen}><DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl"><DialogHeader><DialogTitle>Set up signature</DialogTitle><DialogDescription>Choose supplier signatories and the people signing for the selected AB InBev entity. Add Legal if needed; signature fields are placed automatically.</DialogDescription></DialogHeader>
      <div className="space-y-5 py-2">
        <div className="rounded-md border bg-muted/20 p-3"><p className="text-xs text-muted-foreground">Approved contract</p><p className="mt-1 font-medium">{packet.title}</p><p className="mt-1 text-xs text-muted-foreground">{packet.contractId} · v{packet.version} · {packet.entity}</p></div>
        <section aria-labelledby="supplier-signers-heading" className="space-y-3"><div className="flex items-center justify-between gap-3"><div><Label id="supplier-signers-heading">Supplier signatories</Label><p className="mt-1 text-xs text-muted-foreground">Choose everyone who must sign for {packet.supplier}. Use the signing order below to place their group before or after the Buyer.</p></div><Tag appearance="outline" tone="neutral">{selectedContacts.length} selected</Tag></div><div className="grid gap-2">{contacts.map((contact,index)=>{const checked=selectedSupplierEmails.includes(contact.email);return <Card key={`${contact.email}-${index}`} orientation="horizontal" selected={checked} className="items-center gap-3 p-3"><Checkbox id={`signature-supplier-${index}`} checked={checked} onCheckedChange={value=>{setSelectedSupplierEmails(current=>value===true?[...new Set([...current,contact.email])]:current.filter(email=>email!==contact.email));setErrors([]);}} aria-label={`Select ${contact.name} as supplier signatory`}/><IdentityAvatar name={contact.name} size="medium" showName={false} /><button type="button" onClick={()=>{setPersonProfile({type:'supplier',contact});setEditingContactEmail(false);setErrors([]);}} className="min-w-0 flex-1 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"><span className="block truncate text-sm font-medium">{contact.name} <span className="font-normal text-muted-foreground">· {contact.role}</span></span><span className="block truncate text-xs text-muted-foreground">{contact.email}</span></button><IconButton type="button" label={`View ${contact.name}'s profile`} title="View profile" size="small" icon={<UserRound className="size-4"/>} onClick={()=>{setPersonProfile({type:'supplier',contact});setEditingContactEmail(false);}}/><IconButton type="button" label={`Edit ${contact.name}'s email`} title="Edit email" size="small" icon={<Pencil className="size-4"/>} onClick={()=>{setPersonProfile({type:'supplier',contact});setContactEmailDraft(contact.email);setEditingContactEmail(true);}}/></Card>})}{!contacts.length&&<p className="rounded-md border p-3 text-sm text-muted-foreground">No supplier contacts saved yet. Add a signatory to continue.</p>}</div><Button type="button" variant="tertiary" size="medium" className="w-full justify-center" onClick={()=>{setNewContactOpen(value=>!value);setNewContact({name:'',role:'',email:''});setErrors([]);}}>{newContactOpen?<><X className="size-4"/>Close new contact</>:<><Plus className="size-4"/>Add supplier signatory</>}</Button>
          {newContactOpen&&<div className="space-y-4 rounded-md border bg-muted/20 p-4"><div className="flex items-center justify-between"><h3 className="text-sm font-semibold">Add supplier signatory</h3><IconButton label="Cancel adding supplier signatory" icon={<X className="size-4"/>} size="xSmall" onClick={()=>{setNewContactOpen(false);setNewContact({name:'',role:'',email:''});setErrors([]);}}/></div><div className="grid gap-3 sm:grid-cols-2"><label className="grid gap-1 text-sm">Full name<Input autoFocus value={newContact.name} onChange={event=>setNewContact(current=>({...current,name:event.target.value}))} placeholder="e.g. Alex Morgan"/></label><label className="grid gap-1 text-sm">Role<NativeSelect aria-label="Supplier signatory role" fieldSize="medium" className="w-full" value={newContact.role} onChange={event=>setNewContact(current=>({...current,role:event.target.value}))}><option value="">Select a role</option><option>Account director</option><option>Commercial contact</option><option>Legal representative</option><option>Authorized signatory</option><option>Other</option></NativeSelect></label><label className="grid gap-1 text-sm sm:col-span-2">Email address<Input type="email" value={newContact.email} onChange={event=>setNewContact(current=>({...current,email:event.target.value}))} placeholder="name@company.com"/></label></div><div className="flex justify-end gap-2 border-t pt-3"><Button type="button" size="small" variant="tertiary" onClick={()=>{setNewContactOpen(false);setNewContact({name:'',role:'',email:''});setErrors([]);}}>Cancel</Button><Button type="button" size="small" variant="primary" onClick={saveNewContact}><Plus className="size-4"/>Add signatory</Button></div></div>}
        </section>
        <section aria-labelledby="entity-signers-heading" className="space-y-4 rounded-md border p-4">
          <div className="flex flex-wrap items-start justify-between gap-3"><div><Label id="entity-signers-heading">AB InBev entity signatories</Label><p className="mt-1 max-w-2xl text-xs text-muted-foreground">Select two authorised signatories for each entity. Include the category Director or VP for GPO agreements (the category-to-person mapping is still pending). GHQ and US eligibility follows the workbook rules.</p></div><Tag appearance="outline" tone="neutral">{buyerDraftSigners.length} selected</Tag></div>
          {entitySignerGroups.map(group => <div key={group.entity} className="space-y-2"><h4 className="text-sm font-medium">{group.entity}</h4>{group.signatories.map(profile => {const key=entitySignerKey(group.entity,profile.email);const checked=selectedEntitySignerKeys.includes(key);return <Card key={key} orientation="horizontal" selected={checked} className="items-center gap-3 p-3"><Checkbox checked={checked} aria-label={'Select ' + profile.name + ' to sign for ' + group.entity} onCheckedChange={value=>{setSelectedEntitySignerKeys(current=>value===true?[...new Set([...current,key])]:current.filter(item=>item!==key));setErrors([]);}}/><IdentityAvatar name={profile.name} size="medium" showName={false}/><button type="button" onClick={()=>setPersonProfile({type:'buyer',name:profile.name})} className="min-w-0 flex-1 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"><span className="block truncate text-sm font-medium">{profile.name} <span className="font-normal text-muted-foreground">· {profile.tier ?? 'Authorised signatory'}</span></span><span className="block truncate text-xs text-muted-foreground">{profile.email}</span></button></Card>;})}</div>)}
          {legalSignerIncluded ? <Card orientation="horizontal" selected className="items-center gap-3 p-3"><Checkbox checked aria-label="Include Legal as an AB InBev signatory" onCheckedChange={value=>{setLegalSignerIncluded(value===true);setErrors([]);}}/><IdentityAvatar name={LEGAL_SIGNATORY.name} size="medium" showName={false}/><div className="min-w-0 flex-1"><p className="truncate text-sm font-medium">{LEGAL_SIGNATORY.name} <span className="font-normal text-muted-foreground">· Legal</span></p><p className="truncate text-xs text-muted-foreground">{LEGAL_SIGNATORY.email}</p></div><Button type="button" size="small" variant="tertiary" onClick={()=>{setLegalSignerIncluded(false);setErrors([]);}}>Remove</Button></Card> : <Button type="button" size="small" variant="tertiary" onClick={()=>{setLegalSignerIncluded(true);setErrors([]);}}><Plus className="size-4"/>Add Legal as signatory</Button>}
          {entitySignerGroups.some(group => group.signatories.length === 0) && <p className="rounded-md border border-primary/30 bg-primary-soft/30 p-3 text-xs leading-5">No signatory is preselected for Worldwide Investments. Contact Legal or GPO Marketing to confirm authorised signatories.</p>}
          {entitySignerGroups.filter(group=>group.signatories.length===0).map(group=><div key={`${group.entity}-manual`} className="space-y-3 rounded-md border border-dashed p-3"><p className="text-sm font-medium">Add the signatories confirmed by Legal</p><div className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto]"><Input aria-label="Authorised signatory name" value={manualSignerEntity===group.entity?manualSignerName:''} onFocus={()=>setManualSignerEntity(group.entity)} onChange={event=>{setManualSignerEntity(group.entity);setManualSignerName(event.target.value);}} placeholder="Full name"/><Input aria-label="Authorised signatory email" type="email" value={manualSignerEntity===group.entity?manualSignerEmail:''} onFocus={()=>setManualSignerEntity(group.entity)} onChange={event=>{setManualSignerEntity(group.entity);setManualSignerEmail(event.target.value);}} placeholder="Email address"/><Button type="button" size="small" variant="tertiary" disabled={manualSignerEntity!==group.entity||!manualSignerName.trim()||!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(manualSignerEmail.trim())} onClick={()=>{setManualBuyerSignatories(current=>[...current.filter(item=>item.entity!==group.entity||item.email.toLowerCase()!==manualSignerEmail.trim().toLowerCase()),{name:manualSignerName.trim(),email:manualSignerEmail.trim(),entity:group.entity}]);setManualSignerName('');setManualSignerEmail('');setErrors([]);}}>Add signer</Button></div>{manualBuyerSignatories.filter(profile=>profile.entity===group.entity).map(profile=><div key={profile.email} className="flex items-center justify-between gap-3 text-xs"><span>{profile.name} · {profile.email}</span><Button type="button" size="xSmall" variant="ghost" onClick={()=>setManualBuyerSignatories(current=>current.filter(item=>item.email!==profile.email||item.entity!==group.entity))}>Remove</Button></div>)}</div>)}
          <p className="text-xs text-muted-foreground">The workbook does not include names or emails for the category Director and VP mapping. Verify those two roles before sending the signature request.</p>
        </section>
        <div className="space-y-2"><Label htmlFor="envelope-message">Message to signers</Label><Textarea id="envelope-message" className="min-h-20" value={working.message} onChange={event => setWorking(current => ({ ...current, message: event.target.value }))} placeholder="Add a short note for the signers" /></div>
        <section aria-labelledby="signing-order-heading" className="space-y-2"><div><Label id="signing-order-heading">Signing order</Label><p className="mt-1 text-xs text-muted-foreground">Move a group to choose who signs first. Everyone in a group signs in sequence.</p></div><ol className="divide-y rounded-md border">{signingOrder.map((side,index)=><li key={side} className="flex min-w-0 items-center gap-3 p-3"><span className="grid size-7 shrink-0 place-items-center rounded-full bg-muted text-xs font-semibold">{index+1}</span><div className="min-w-0 flex-1"><p className="truncate text-sm font-medium">{side==='Supplier'?'Supplier signatories':'AB InBev signatories'}</p><p className="truncate text-xs text-muted-foreground">{side==='Supplier'?(selectedContacts.length?selectedContacts.map(contact=>contact.name).join(', '):'Choose at least one supplier signatory'):(buyerDraftSigners.length?buyerDraftSigners.map(signer=>signer.name).join(', '):'Select entity signatories')}</p></div><div className="flex shrink-0 items-center"><IconButton label={`Move ${side.toLowerCase()} group earlier`} icon={<ArrowUp className="size-4"/>} size="small" disabled={index===0} onClick={()=>moveSigningSide(side,-1)}/><IconButton label={`Move ${side.toLowerCase()} group later`} icon={<ArrowDown className="size-4"/>} size="small" disabled={index===signingOrder.length-1} onClick={()=>moveSigningSide(side,1)}/></div></li>)}</ol></section>
        <section aria-labelledby="signature-fields-heading" className="space-y-3 border-t pt-4"><div><h3 id="signature-fields-heading" className="text-sm font-semibold">Signature fields</h3><p className="mt-1 text-xs text-muted-foreground">Fields are generated for every selected signer and shown in the preview.</p></div><div className="flex flex-wrap items-center justify-between gap-3 rounded-md border bg-muted/20 p-3"><p className="text-sm">{fieldPlacements.filter(item => draftSigners.some(signer => (signer.id ?? signer.side) === item.recipientId)).length} fields · {draftSigners.length} signers</p><Button type="button" variant="tertiary" size="small" onClick={() => setFieldEditorOpen(true)}><Pencil className="size-4"/>Edit positions</Button></div></section>
        <p className="text-xs text-muted-foreground">Sending is simulated here. No real email or legally binding signature is created.</p>
        {errors.length > 0 && <ul role="alert" className="border border-unfavorable bg-unfavorable-soft p-3 text-sm text-unfavorable">{errors.map(error => <li key={error}>{error}</li>)}</ul>}
      </div>
      <DialogFooter><Button variant="tertiary" size="small" onClick={() => setSetupOpen(false)}>Cancel</Button><Button variant="primary" size="medium" disabled={!selectedContacts.length || entitySignerGroups.some(group=>group.signatories.length>0&&group.signatories.filter(profile=>selectedEntitySignerKeys.includes(entitySignerKey(group.entity,profile.email))).length<2) || !entitySignerGroups.length&&!legalSignerIncluded || newContactOpen} onClick={sendEnvelope}><Send className="size-4"/>Send for signature</Button></DialogFooter>
    </DialogContent></Dialog>
    <Dialog open={fieldEditorOpen} onOpenChange={setFieldEditorOpen}><DialogContent className="grid h-[100dvh] max-h-[100dvh] w-screen max-w-none grid-rows-[auto_minmax(0,1fr)] gap-3 overflow-hidden rounded-none p-3 sm:h-[94dvh] sm:max-h-[94dvh] sm:w-[96vw] sm:max-w-[1400px] sm:rounded-lg sm:p-6"><DialogHeader className="flex-row items-start justify-between gap-4 border-b pb-3 pr-8"><div><DialogTitle>Edit signature field positions</DialogTitle><DialogDescription>Adjust the automatic layout if needed. Changes return to the signing setup.</DialogDescription></div><Button type="button" variant="tertiary" size="small" onClick={() => setFieldEditorOpen(false)}><ArrowRight className="size-4 rotate-180"/>Back to setup</Button></DialogHeader><div className="min-h-0 overflow-y-auto py-2"><SignatureFieldEditor contractTitle={packet.title} contractId={packet.contractId} version={packet.version} supplier={packet.supplier} entity={packet.entity} document={packet.document} content={packet.content} signers={draftSigners} fields={fieldPlacements.filter(item => draftSigners.some(signer => (signer.id ?? signer.side) === item.recipientId))} onChange={setFieldPlacements}/></div></DialogContent></Dialog>
    <Sheet open={personProfile!==null} onOpenChange={open=>{if(!open){setPersonProfile(null);setEditingContactEmail(false);setErrors([]);}}}><SheetContent side="right" className="w-full overflow-y-auto sm:max-w-lg">{personProfile?.type==='supplier' ? <div className="space-y-5 pt-4"><SheetHeader className="p-0 pr-8"><div className="flex items-center gap-3"><IdentityAvatar name={personProfile.contact.name} size="large" showName={false} /><div className="min-w-0"><SheetTitle>{personProfile.contact.name}</SheetTitle><SheetDescription className="mt-1">{personProfile.contact.role} · {packet.supplier}</SheetDescription></div></div></SheetHeader><p className="text-sm text-muted-foreground">Supplier signatory profile · shared with the supplier review contact list for future contracts.</p>{editingContactEmail?<><label className="grid gap-1 text-sm font-medium">Email address<Input autoFocus type="email" value={contactEmailDraft} onChange={event=>setContactEmailDraft(event.target.value)}/></label>{errors.length>0&&<p role="alert" className="text-sm text-unfavorable">{errors.join(' ')}</p>}<div className="flex justify-end gap-2 border-t pt-4"><Button type="button" variant="tertiary" size="small" onClick={()=>{setEditingContactEmail(false);setContactEmailDraft(personProfile.contact.email);setErrors([]);}}>Cancel</Button><Button type="button" variant="primary" size="small" onClick={saveContactEmail}><Save className="size-4"/>Save email</Button></div></>:<><dl className="divide-y border-y"><div className="py-3"><dt className="text-xs text-muted-foreground">Role</dt><dd className="mt-1 text-sm font-medium">{personProfile.contact.role}</dd></div><div className="py-3"><dt className="text-xs text-muted-foreground">Email address</dt><dd className="mt-1 break-all text-sm font-medium">{personProfile.contact.email}</dd></div><div className="py-3"><dt className="text-xs text-muted-foreground">Supplier</dt><dd className="mt-1 text-sm font-medium">{packet.supplier}</dd></div></dl><div className="flex justify-end border-t pt-4"><Button type="button" variant="tertiary" outlined={false} size="small" onClick={()=>{setContactEmailDraft(personProfile.contact.email);setEditingContactEmail(true);}}><Pencil className="size-4"/>Edit email</Button></div></>}</div>:personProfile?.type==='buyer'?<div className="space-y-5 pt-4"><SheetHeader className="p-0 pr-8"><div className="flex items-center gap-3"><IdentityAvatar name={personProfile.name} size="large" showName={false} /><div className="min-w-0"><SheetTitle>{personProfile.name}</SheetTitle><SheetDescription className="mt-1">AB InBev entity signatory</SheetDescription></div></div></SheetHeader><dl className="divide-y border-y"><div className="py-3"><dt className="text-xs text-muted-foreground">Contract role</dt><dd className="mt-1 text-sm font-medium">Authorised signatory for the selected AB InBev entity</dd></div><div className="py-3"><dt className="text-xs text-muted-foreground">Platform access</dt><dd className="mt-1 text-sm font-medium">Connect Contracts buyer</dd></div></dl><p className="text-xs text-muted-foreground">Demo profile email: {demoBuyerEmail(personProfile.name)}. The live app uses the signed-in user profile in production.</p></div>:<SheetHeader><SheetTitle>Profile</SheetTitle><SheetDescription>Select a signer to view their profile.</SheetDescription></SheetHeader>}</SheetContent></Sheet>
  </section>;
}

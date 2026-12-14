import { useRef, useState } from 'react';
import { Upload } from 'lucide-react';
import { BUSINESS_UNITS, CATEGORIES, CONTRACTS, CONTRACT_TYPES, LEGAL_ENTITIES, SUPPLIERS, isCommercial, type RequestForm } from '@/data/contracts';
import { SearchSelect } from '@/components/connect/SearchSelect';
import { InputField, Input } from '@/components/ui/input';

const field = 'mt-1 w-full rounded-md border bg-background px-3 py-2 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/20 disabled:opacity-50';
const REQUESTERS = ['L. Coelho', 'A. Martins', 'J. Patel', 'M. Rossi', 'S. Kim', 'R. Silva', 'T. Nguyen'];

function Section({ n, title, hint, children }: { n: number; title: string; hint: string; children: React.ReactNode }) {
  return <section className="border-b pb-5 last:border-b-0">
    <div className="mb-3 flex items-start gap-3"><span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-primary text-xs font-semibold text-primary-foreground">{n}</span><div><h3 className="text-sm font-semibold">{title}</h3><p className="text-xs text-muted-foreground">{hint}</p></div></div>
    <div className="grid gap-4 sm:grid-cols-2">{children}</div>
  </section>;
}
function Segmented({ value, options, onChange, label }: { value: string; options: readonly string[]; onChange: (v: string) => void; label: string }) {
  return <div role="radiogroup" aria-label={label} className="mt-1 flex flex-wrap gap-1 rounded-md border bg-muted/40 p-1">{options.map(o => <button key={o} type="button" role="radio" aria-checked={value === o} onClick={() => onChange(o)} className={`flex-1 rounded px-3 py-1.5 text-sm transition-colors ${value === o ? 'bg-background font-medium text-primary shadow-sm' : 'text-muted-foreground hover:text-foreground'}`}>{o}</button>)}</div>;
}

export function RequestFormFields({ form, onChange, step }: { form: RequestForm; onChange: (form: RequestForm) => void; step: number }) {
  const update = (patch: Partial<RequestForm>) => onChange({ ...form, ...patch });
  const fileRef = useRef<HTMLInputElement>(null);
  const [over, setOver] = useState(false);
  const addFiles = (files: FileList | null) => update({ attachments: [...form.attachments, ...Array.from(files ?? []).map(f => ({ name: f.name, size: f.size }))] });
  const parents = CONTRACTS.filter(c => c.supplier === form.supplier && ['Active', 'Renewal'].includes(c.stage) && (!['SOW', 'DPA'].includes(form.type) || c.type === 'MSA')).map(c => ({ value: c.id, label: `${c.id} · ${c.title}` }));
  const needsParent = form.kind !== 'New contract' || ['SOW', 'DPA'].includes(form.type);
  const label = 'block text-sm font-medium';

  if (step === 0) return <div className="space-y-4">
    <Section n={1} title="What do you need?" hint="Describe the need in plain words">
      <InputField label="Request title" className="sm:col-span-2" fieldSize="medium" placeholder="e.g. Warehouse management software" value={form.title} onChange={e => update({ title: e.target.value })} />
      <label className={`${label} sm:col-span-2`}>Business need<textarea className={field} rows={3} placeholder="Why is this contract needed and what should it cover?" value={form.purpose} onChange={e => update({ purpose: e.target.value })} /></label>
      <div className={`${label} sm:col-span-2`}>Request type<Segmented label="Request type" value={form.kind} options={['New contract', 'Renewal', 'Amendment']} onChange={v => update({ kind: v as RequestForm['kind'] })} /></div>
      <div className={`${label} sm:col-span-2`}>Contract type<Segmented label="Contract type" value={form.type} options={CONTRACT_TYPES} onChange={v => update({ type: v as RequestForm['type'], parentId: '' })} /></div>
    </Section>
    <Section n={2} title="Who is involved?" hint="Parties and ownership">
      <div className={label}>Supplier<SearchSelect ariaLabel="Supplier" placeholder="Search suppliers…" className={field} value={form.supplier} options={SUPPLIERS} onChange={v => update({ supplier: v, parentId: '' })} /></div>
      <div className={label}>Requester<SearchSelect ariaLabel="Requester" placeholder="Search people…" className={field} value={form.requester} options={REQUESTERS.includes(form.requester) || !form.requester ? REQUESTERS : [form.requester, ...REQUESTERS]} onChange={v => update({ requester: v })} /></div>
      <div className={label}>Category<SearchSelect ariaLabel="Category" placeholder="Search categories…" className={field} value={form.category} options={CATEGORIES} onChange={v => update({ category: v })} /></div>
      <div className={label}>Buying legal entity<SearchSelect ariaLabel="Buying legal entity" placeholder="Search legal entities…" className={field} value={form.entity} options={LEGAL_ENTITIES} onChange={v => update({ entity: v })} /></div>
      <div className={label}>Business unit<SearchSelect ariaLabel="Business unit" placeholder="Search business units…" className={field} value={form.unit} options={BUSINESS_UNITS} onChange={v => update({ unit: v })} /></div>
      <InputField label="Cost center" fieldSize="medium" placeholder="CC-0000" value={form.costCenter} onChange={e => update({ costCenter: e.target.value })} />
    </Section>
  </div>;

  if (step === 1) return <Section n={3} title="Value, timing & risk" hint="Helps Connect route the right reviewers">
    <label className={label}>Estimated committed value (USD)<Input className={field} type="number" min="0" disabled={!isCommercial(form.type)} value={isCommercial(form.type) ? form.value : '0'} onChange={e => update({ value: e.target.value })} />{!isCommercial(form.type) && <span className="mt-1 block text-xs font-normal text-muted-foreground">{form.type} has no committed value</span>}</label>
    <label className={label}>Required signature date<Input className={field} type="date" value={form.neededBy} onChange={e => update({ neededBy: e.target.value })} /></label>
    {needsParent && <div className={`${label} sm:col-span-2`}>Parent / existing agreement<SearchSelect ariaLabel="Parent agreement" placeholder="Search agreements…" className={field} emptyLabel={parents.length ? 'Select agreement' : 'No active agreement for this supplier'} value={form.parentId} options={parents} onChange={v => update({ parentId: v })} /></div>}
    <label className={`${label} sm:col-span-2`}>Sourcing event reference <span className="font-normal text-muted-foreground">(optional)</span><Input className={field} placeholder="e.g. SE-2026-014" value={form.sourcingEvent} onChange={e => update({ sourcingEvent: e.target.value })} /></label>
    <div className="sm:col-span-2"><div className="mb-1 text-sm font-medium">Risk flags</div><div className="flex flex-wrap gap-2">{([['supplierPaper', 'Supplier paper'], ['data', 'Personal data'], ['critical', 'Business critical']] as const).map(([key, text]) => <button key={key} type="button" aria-pressed={form[key]} onClick={() => update({ [key]: !form[key] })} className={`rounded-full border px-3 py-1.5 text-sm transition-colors ${form[key] ? 'border-primary bg-primary/10 font-medium text-primary' : 'text-muted-foreground hover:border-primary/60'}`}>{form[key] ? '✓ ' : '+ '}{text}</button>)}</div></div>
    <div className="sm:col-span-2"><div className="mb-1 text-sm font-medium">Supporting documents</div>
      <div role="button" tabIndex={0} aria-label="Upload supporting documents" onClick={() => fileRef.current?.click()} onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') fileRef.current?.click(); }} onDragOver={e => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)} onDrop={e => { e.preventDefault(); setOver(false); addFiles(e.dataTransfer.files); }} className={`flex cursor-pointer flex-col items-center gap-1 rounded-md border-2 border-dashed px-4 py-5 text-center text-sm transition-colors ${over ? 'border-primary bg-primary/5' : 'hover:border-primary/60 hover:bg-muted/40'}`}>
        <Upload className="h-5 w-5 text-muted-foreground" /><span><b className="text-primary">Choose files</b> or drag and drop</span><span className="text-xs text-muted-foreground">Quotes, scope documents, supplier paper</span>
        <input ref={fileRef} type="file" multiple hidden onChange={e => { addFiles(e.target.files); e.target.value = ''; }} />
      </div>
    </div>
  </Section>;
  return null;
}

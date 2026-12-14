import { NativeSelect } from "@/components/ui/select";
import { useState, type ReactNode } from 'react';
import { toast } from 'sonner';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { CATEGORIES } from '@/data/contracts';
import { nextSupplierId, supplierInputErrors, useSaveSupplier, useSuppliers, type SupplierInput, type SupplierProfile } from '@/lib/suppliers-db';

const empty: SupplierInput = { name: '', category: '', headquarters: '', owner: 'L. Coelho', contact: '', contactRole: '', email: '' };

export function SupplierFormDialog({ supplier, trigger, onSaved }: { supplier?: SupplierProfile; trigger: ReactNode; onSaved?: (id: string) => void }) {
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState<SupplierInput>(empty);
  const [errors, setErrors] = useState<string[]>([]);
  const { suppliers } = useSuppliers();
  const save = useSaveSupplier();
  const categories = [...new Set([...CATEGORIES, ...suppliers.map(s => s.category)])];
  function openChange(next: boolean) {
    setOpen(next); setErrors([]);
    if (next) setForm(supplier ? { name: supplier.name, category: supplier.category, headquarters: supplier.headquarters, owner: supplier.owner, contact: supplier.contact, contactRole: supplier.contactRole, email: supplier.email } : empty);
  }
  async function submit() {
    const found = supplierInputErrors(form, suppliers, supplier?.id);
    setErrors(found); if (found.length) return;
    const id = supplier?.id ?? nextSupplierId(suppliers);
    try { await save.mutateAsync({ id, input: form, isNew: !supplier }); toast.success(supplier ? 'Supplier details saved' : `${form.name.trim()} added`); setOpen(false); onSaved?.(id); }
    catch (e) { setErrors([e instanceof Error ? e.message : 'Could not save the supplier.']); }
  }
  const field = (key: keyof SupplierInput, label: string, extra?: { type?: string; placeholder?: string; disabled?: boolean }) => (
    <label className="grid gap-1.5 text-sm font-medium">{label}<Input type={extra?.type} placeholder={extra?.placeholder} disabled={extra?.disabled} value={form[key]} onChange={e => setForm({ ...form, [key]: e.target.value })} /></label>
  );
  return <Dialog open={open} onOpenChange={openChange}>
    <DialogTrigger asChild>{trigger}</DialogTrigger>
    <DialogContent className="sm:max-w-lg">
      <DialogHeader><DialogTitle>{supplier ? 'Edit supplier details' : 'Add supplier'}</DialogTitle><DialogDescription>Saved for everyone using this app.{supplier ? '' : ' New suppliers start without contracts.'}</DialogDescription></DialogHeader>
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="sm:col-span-2">{field('name', 'Supplier name', { placeholder: 'e.g. Northwind Traders', disabled: !!supplier })}</div>
        <label className="grid gap-1.5 text-sm font-medium">Category<NativeSelect className="h-9 rounded-md border bg-background px-2 text-sm" value={form.category} onChange={e => setForm({ ...form, category: e.target.value })}><option value="">Choose…</option>{categories.map(c => <option key={c}>{c}</option>)}</NativeSelect></label>
        {field('headquarters', 'Headquarters', { placeholder: 'City, Country' })}
        {field('owner', 'Relationship owner')}
        {field('contact', 'Supplier contact')}
        {field('contactRole', 'Contact role')}
        {field('email', 'Contact email', { type: 'email' })}
      </div>
      {supplier && <p className="text-xs text-muted-foreground">Name can't change because contracts are linked to it.</p>}
      {errors.length > 0 && <ul role="alert" className="list-disc pl-5 text-sm text-unfavorable">{errors.map(e => <li key={e}>{e}</li>)}</ul>}
      <DialogFooter><Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button><Button onClick={submit} disabled={save.isPending}>{save.isPending ? 'Saving…' : supplier ? 'Save details' : 'Add supplier'}</Button></DialogFooter>
    </DialogContent>
  </Dialog>;
}

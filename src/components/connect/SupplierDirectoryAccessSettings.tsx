import { useEffect, useState } from 'react';
import { Building2, ShieldCheck } from 'lucide-react';
import { Checkbox } from '@/components/ui/checkbox';
import { supplierDirectoryPermissions, saveSupplierDirectoryPermissions, type SupplierDirectoryPermissions } from '@/lib/supplier-directory';

export function SupplierDirectoryAccessSettings() {
  const [permissions, setPermissions] = useState<SupplierDirectoryPermissions>(() => supplierDirectoryPermissions());
  useEffect(() => {
    const sync = () => setPermissions(supplierDirectoryPermissions());
    window.addEventListener('connect-supplier-directory-updated', sync);
    return () => window.removeEventListener('connect-supplier-directory-updated', sync);
  }, []);
  const update = (patch: Partial<SupplierDirectoryPermissions>) => {
    const next = { ...permissions, ...patch };
    setPermissions(next);
    saveSupplierDirectoryPermissions(next);
  };
  return <section className="mt-8 border-t pt-6" aria-labelledby="supplier-directory-access-title">
    <div className="flex items-start gap-3"><span className="grid size-9 shrink-0 place-items-center rounded-md bg-primary-soft text-primary"><Building2 className="size-4"/></span><div><h2 id="supplier-directory-access-title" className="text-lg font-semibold">Supplier master data access</h2><p className="mt-1 max-w-2xl text-sm text-muted-foreground">Choose who can create supplier and parent profiles from Contract Setup. New records stay local to this prototype.</p></div></div>
    <div className="mt-4 divide-y rounded-md border bg-card">
      <label className="flex cursor-pointer items-start gap-3 p-4"><Checkbox checked={permissions.createSupplier} onCheckedChange={value=>update({createSupplier:value===true})}/><span className="min-w-0"><span className="block text-sm font-medium">Allow this user to create supplier profiles</span><span className="mt-1 block text-xs text-muted-foreground">Supplier creation asks for profile details, a reason and a duplicate check.</span></span></label>
      <label className="flex cursor-pointer items-start gap-3 p-4"><Checkbox checked={permissions.createParent} onCheckedChange={value=>update({createParent:value===true})}/><span className="min-w-0"><span className="block text-sm font-medium">Allow this user to create parent supplier groups</span><span className="mt-1 block text-xs text-muted-foreground">Parent creation asks for a reason and checks for similar existing groups.</span></span></label>
    </div>
    <p className="mt-3 flex items-start gap-2 text-xs text-muted-foreground"><ShieldCheck className="mt-0.5 size-3.5 shrink-0"/>Permission changes are saved in this browser and affect the create actions in Contract Setup.</p>
  </section>;
}

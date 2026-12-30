import type { AuthoringDraft, Contract, MaterialPrice } from '@/data/contracts';
import type { PaymentTiers } from '@/lib/contract-extras';

/** Commercial content belongs to the reviewed version, never to live repository prices. */
export interface ContractCopy {
  type: string; start: string; end: string; currency: string; law: string;
  paymentDays: string; scope: string; parentId: string; paymentTiers?: PaymentTiers; extensionOption?: boolean; extensionDurationDefined?: boolean; extensionMonths?: number | null;
  prices: MaterialPrice[]; legalEntities?: string[]; includeInitialSow?: boolean;
}
export function copyContractContent(copy: ContractCopy): ContractCopy {
  return structuredClone(copy);
}
export function contractCopy(source: Contract | AuthoringDraft, prices: MaterialPrice[], type: string): ContractCopy {
  const draft = 'clauses' in source;
  return copyContractContent({ type, start: source.start, end: source.end, currency: source.currency ?? 'USD',
    law: source.law, paymentDays: draft ? source.paymentDays : String(source.paymentTerms),
    scope: draft ? source.scope : '', parentId: source.parentId ?? '',
    ...(draft && source.paymentTiers ? { paymentTiers: source.paymentTiers } : {}),
    ...(draft ? { extensionOption: source.extensionOption ?? false, extensionDurationDefined: source.extensionDurationDefined ?? false, extensionMonths: source.extensionMonths ?? null } : {}),
    ...(draft ? { includeInitialSow: source.includeInitialSow ?? true } : {}),
    prices: prices.filter(p => p.agreementId === source.id),
    legalEntities: draft
      ? ((source as AuthoringDraft).legalEntities ?? ((source as AuthoringDraft).entity ? [(source as AuthoringDraft).entity] : []))
      : [(source as Contract).legalEntity],
  });
}
export function contractCopyText(copy?: ContractCopy): string {
  if (!copy) return '';
  return [`KEY TERMS`, `Term: ${copy.start} to ${copy.end}`, `Currency: ${copy.currency}`, `Payment: ${copy.paymentDays} days`,
    ...(copy.paymentTiers ? copy.paymentTiers.tiers.map(t => JSON.stringify(t)) : []),
    `Governing law: ${copy.law}`, `Scope: ${copy.scope}`, `Parent agreement: ${copy.parentId || 'None'}`,
    'SCHEDULE 1 · PRICES', ...copy.prices.flatMap(p => [`${p.material} · ${p.description} · per ${p.priceUnit} ${p.uom}`,
      ...p.revisions.map(r => `${r.price} ${p.currency} · ${r.effectiveFrom} to ${r.effectiveTo}`),
      `MOQ: ${p.moq ?? 'Not set'} · Incoterm: ${p.incoterm ?? 'Not set'} · Lead days: ${p.leadDays ?? 'Not set'}`,
      ...(p.breaks ?? []).map(b => `${b.minQty}+ units: ${b.price} ${p.currency}`)])].join('\n');
}

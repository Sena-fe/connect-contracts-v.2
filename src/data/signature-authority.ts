/** Demo authority directory for signature setup. Replace with the entity authority service in the live integration. */
export interface EntitySignatoryProfile { name: string; email: string }

const ENTITY_SIGNATORIES: Record<string, EntitySignatoryProfile[]> = {
  'United States · Anheuser-Busch Companies, LLC': [
    { name: 'J. Patel', email: 'j.patel@connect.example' },
    { name: 'A. Martins', email: 'a.martins@connect.example' },
  ],
  'United States · US operating entity (prototype)': [
    { name: 'J. Patel', email: 'j.patel@connect.example' },
    { name: 'A. Martins', email: 'a.martins@connect.example' },
  ],
  'Switzerland · GCC (prototype)': [
    { name: 'M. Rossi', email: 'm.rossi@connect.example' },
    { name: 'L. Coelho', email: 'l.coelho@connect.example' },
  ],
  'Belgium · Anheuser-Busch InBev SA/NV': [
    { name: 'M. Rossi', email: 'm.rossi@connect.example' },
    { name: 'L. Coelho', email: 'l.coelho@connect.example' },
  ],
  'Brazil · Ambev S.A.': [
    { name: 'A. Martins', email: 'a.martins@connect.example' },
    { name: 'L. Coelho', email: 'l.coelho@connect.example' },
  ],
  'Brazil · BEES operating entity (prototype)': [
    { name: 'A. Martins', email: 'a.martins@connect.example' },
    { name: 'J. Patel', email: 'j.patel@connect.example' },
  ],
};

const REGION_SIGNATORIES: Record<string, EntitySignatoryProfile[]> = {
  'United States': ENTITY_SIGNATORIES['United States · Anheuser-Busch Companies, LLC']!,
  Switzerland: ENTITY_SIGNATORIES['Switzerland · GCC (prototype)']!,
  Belgium: ENTITY_SIGNATORIES['Belgium · Anheuser-Busch InBev SA/NV']!,
  Brazil: ENTITY_SIGNATORIES['Brazil · Ambev S.A.']!,
};

export function entitySignatories(entity: string): EntitySignatoryProfile[] {
  const exact = ENTITY_SIGNATORIES[entity];
  if (exact) return exact.map(profile => ({ ...profile }));
  const country = entity.split(' · ')[0]?.trim() ?? '';
  return (REGION_SIGNATORIES[country] ?? []).map(profile => ({ ...profile }));
}

export const LEGAL_SIGNATORY: EntitySignatoryProfile = {
  name: 'S. Kim',
  email: 's.kim@connect.example',
};

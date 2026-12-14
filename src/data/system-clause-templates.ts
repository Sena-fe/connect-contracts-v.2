export const SYSTEM_CLAUSE_TEMPLATES: Record<string, { name: string; text: string }> = {
  'price-formula': { name: 'Price Formula', text: 'The unit price will be calculated using [base index or reference] plus or minus [adjustment]. The parties will confirm the source, observation date, calculation frequency, and supporting evidence for each price adjustment.' },
  'volume-commitment': { name: 'Volume commitment', text: 'The Buyer commits to purchase a minimum volume of [quantity] [unit] during [period]. The parties will confirm the forecast, measurement method, and any tolerance in writing.' },
  'success-fee': { name: 'Success fee', text: 'The Buyer will pay a success fee of [amount] [currency] when [success criteria] are met. The fee calculation, evidence, and payment timing must be agreed by the parties.' },
  'sign-on-bonus': { name: 'Sign-on bonus', text: 'The Buyer will pay a sign-on bonus of [amount] [currency] after [eligibility condition]. The parties will document the payment date and any repayment conditions.' },
  'asset-disposal': { name: 'AB InBev asset transfer or disposal', text: 'The Supplier may take ownership of or dispose of the following AB InBev-owned assets or equipment: [identify assets and handling terms]. No other assets may be transferred or disposed of without prior written approval.' },
  'government-interaction': { name: 'Government interaction', text: 'The Supplier may interact with government entities or officials on the Buyer’s behalf only for [approved purpose]. The Supplier must obtain prior written approval, keep complete records, and promptly report any request for payment or benefit.' },
  'tariffs-customs': { name: 'Tariffs and customs duties', text: 'For goods subject to tariffs, customs duties, or quotas, [party] will manage and pay the applicable import charges. The responsible party will provide supporting documentation and notify the other party of material changes.' },
};

export const SYSTEM_CLAUSE_IMPORT_FIELDS = [
  { key: 'Rebate', header: 'Include Rebate', kind: 'text' as const },
  { key: 'Pricing Table', header: 'Include Pricing Table', kind: 'structured' as const },
  ...Object.entries(SYSTEM_CLAUSE_TEMPLATES).map(([key, clause]) => ({ key, header: `Include ${clause.name}`, kind: 'text' as const })),
];

export const REBATE_DEFAULT_TEXT = 'The Supplier will provide a [rebate percentage]% rebate on eligible purchases above [spend threshold] during each [quarterly, annual, or contract-term] period.';

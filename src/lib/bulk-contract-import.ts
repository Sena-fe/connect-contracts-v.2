import ExcelJS from 'exceljs';
import dagCategoryMapping from '@/data/dag-category-mapping.json';
import templateVersion from '@/data/bulk-template-version.json';
import { TEMPLATES, CURRENCIES, LEGAL_ENTITIES, resolvePlatformUserEmail, draftTemplateClauses, newAuthoringDraft, OBLIGATION_TYPES, OBLIGATION_FREQUENCIES, type AuthoringDraft, type DraftObligationSuggestion } from '@/data/contracts';
import { COMPLIANCE_QUESTIONS, DAG_COUNTRIES_BY_ZONE, COLLABORATION_MODELS, RISK_MANAGEMENT_QUESTIONS, isRiskAssessmentApplicable, normalizeDagSpendToUsd } from '@/data/dag-reference-data';
import { SYSTEM_CLAUSE_IMPORT_FIELDS, SYSTEM_CLAUSE_TEMPLATES, REBATE_DEFAULT_TEXT } from '@/data/system-clause-templates';

export const BULK_IMPORT_SHEET = 'Contract Creation';
export const BULK_IMPORT_CORE_HEADERS = [
  'Contract Type', 'Document Source', 'NDA Direction', 'Contract Language', 'Parent Agreement CWID', 'Category', 'Subcategory', 'Zone', 'Country', 'Agreement Coverage', 'Collaboration Model',
  'Buyer Legal Entity 1', 'Buyer Legal Entity 2', 'Buyer Legal Entity 3', 'Business Owner Email', 'Business Need', 'Scope & Deliverables', 'Scope & Deliverables (Portuguese)', 'Scope & Deliverables (Spanish)',
  'Effective Date', 'Duration (months)', 'End Date', 'Notice Deadline', 'Required Signature Date', 'Extension Option', 'Extension Duration (months)', 'Spend Amount', 'Currency', 'Spend Basis', 'No Committed Value',
  'Payment Term (days)', 'Payment Due Date Basis', 'Payment Run Frequency', 'Payment Terms Clause Text (Portuguese)', 'Payment Terms Clause Text (Spanish)',
  ...COMPLIANCE_QUESTIONS.map((question, index) => `C${String(index + 1).padStart(2, '0')}`),
  ...RISK_MANAGEMENT_QUESTIONS.map((_, index) => `R${String(index + 1).padStart(2, '0')}`),
] as const;
export const DIRECT_ASSESSMENT_HEADERS = ['Volume Contract Type', 'Volume Tolerance', 'Take-or-Pay / Minimum Volume', 'Price Structure', 'Clear Price Breakdown', 'Additional Brokens', 'Currency / FX Exposure', 'Incoterm', 'Conversion Price', 'Commodity / Index / M', 'Index Transparency', 'PAF Application', 'PAF Index aligned to FX', 'Progressive Discount', 'Rebate Assessment', 'MFN Assessment', 'Meet Competition Assessment', 'Continuous Improvement Assessment', 'Tolling Rights Assessment', 'Sustainability Assessment'] as const;
export const BULK_IMPORT_HEADERS = [
  ...BULK_IMPORT_CORE_HEADERS,
  ...DIRECT_ASSESSMENT_HEADERS,
  ...SYSTEM_CLAUSE_IMPORT_FIELDS.map(field => field.header),
  'Rebate Clause Text',
  ...Object.entries(SYSTEM_CLAUSE_TEMPLATES).map(([, clause]) => `${clause.name} Clause Text`),
  'Rebate Clause Text (Portuguese)', 'Rebate Clause Text (Spanish)',
  ...Object.entries(SYSTEM_CLAUSE_TEMPLATES).filter(([key]) => !['pricing-table'].includes(key)).flatMap(([, clause]) => [`${clause.name} Clause Text (Portuguese)`, `${clause.name} Clause Text (Spanish)`]),
  'Custom Clause 1 Text (Portuguese)', 'Custom Clause 1 Text (Spanish)', 'Custom Clause 2 Text (Portuguese)', 'Custom Clause 2 Text (Spanish)',
] as const;
const OBLIGATION_FIELDS = ['Type', 'Commitment', 'Source Clause', 'Responsible Party', 'Accountable Owner', 'Frequency', 'Start Date', 'Due Date', 'Second Due Date', 'Priority'] as const;
const PRICING_TABLE_HEADERS = ['Contract Creation Row', 'Line Item', 'Description', 'Unit', 'Currency', 'Unit Price', 'Volume', 'Notes'] as const;
const PRICING_TABLE_COLUMNS = PRICING_TABLE_HEADERS.slice(1).map((label, index) => ({ id: ['item', 'description', 'unit', 'currency', 'price', 'volume', 'notes'][index]!, label }));
function nextObligationDate(anchor:string,frequency:string):string {
  const date=new Date(`${anchor}T00:00:00Z`);
  const days=frequency==='Weekly'?7:frequency==='Fortnightly'?14:0;
  if(days){date.setUTCDate(date.getUTCDate()+days);return date.toISOString().slice(0,10);}
  const months=frequency==='Monthly'?1:frequency==='Quarterly'?3:0;
  if(months){const day=date.getUTCDate();date.setUTCDate(1);date.setUTCMonth(date.getUTCMonth()+months);date.setUTCDate(Math.min(day,new Date(Date.UTC(date.getUTCFullYear(),date.getUTCMonth()+1,0)).getUTCDate()));}
  return date.toISOString().slice(0,10);
}

export type BulkImportIssue = { row: number; column: string; message: string; severity?: 'error' | 'warning'; sheet?: string };
export type BulkImportPreview = { drafts: AuthoringDraft[]; issues: BulkImportIssue[]; sourceRows: number[] };

const normalized = (value: unknown): string => {
  if (value && typeof value === 'object') {
    if ('result' in value) return normalized(value.result);
    if ('text' in value) return normalized(value.text);
    if ('richText' in value && Array.isArray(value.richText)) return value.richText.map(part => normalized(part.text)).join('').trim();
  }
  return String(value ?? '').trim();
};
const excelDate = (value: unknown): string => {
  if (value instanceof Date && !Number.isNaN(value.getTime())) return value.toISOString().slice(0, 10);
  if (typeof value === 'number' && Number.isFinite(value)) {
    const date = new Date(Date.UTC(1899, 11, 30) + value * 86400000);
    return date.toISOString().slice(0, 10);
  }
  const raw = normalized(value);
  if (!raw) return '';
  if (/^\d{4}-\d{2}-\d{2}$/.test(raw)) return raw;
  const dmy = raw.match(/^(\d{1,2})[/.\-](\d{1,2})[/.\-](\d{4})$/);
  if (dmy) return `${dmy[3] ?? ''}-${(dmy[2] ?? '').padStart(2, '0')}-${(dmy[1] ?? '').padStart(2, '0')}`;
  return '';
};
const validDate = (value: string) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
};
function addMonthsClamped(value: string, months: number) {
  const start = new Date(`${value}T00:00:00Z`);
  const target = new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth() + months, 1));
  const lastDay = new Date(Date.UTC(target.getUTCFullYear(), target.getUTCMonth() + 1, 0)).getUTCDate();
  target.setUTCDate(Math.min(start.getUTCDate(), lastDay));
  return target.toISOString().slice(0, 10);
}
const packageNames = [...new Set(dagCategoryMapping.map(item => item.category))];
const resolveImportedUser = (email: string) => resolvePlatformUserEmail(email);
const countriesForZone = (zone: string) => DAG_COUNTRIES_BY_ZONE[zone as keyof typeof DAG_COUNTRIES_BY_ZONE] ?? [];
const getList = (row: ExcelJS.Row, columnMap: Map<string, number>, key: string) => {
  const index = columnMap.get(key);
  return index ? row.getCell(index).value : undefined;
};

export async function parseBulkContractWorkbook(file: File, options: { canCreateCustomClauses?: boolean; createdWithCopilot?: boolean; existingDraft?: AuthoringDraft; allowClauseUpdates?: boolean } = {}): Promise<BulkImportPreview> {
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.load(await file.arrayBuffer());
  const instructionsSheet = workbook.getWorksheet('AI Instructions');
  const versionMarker = normalized(instructionsSheet?.getCell('B3').value);
  if (!instructionsSheet || versionMarker !== templateVersion.version) return { drafts: [], issues: [{ row: 3, column: 'AI Instructions · Template version', message: `This workbook is version ${versionMarker || 'unknown'}; Connect requires version ${templateVersion.version}. Download the latest template before importing.` }], sourceRows: [] };
  const sheet = workbook.getWorksheet(BULK_IMPORT_SHEET);
  if (!sheet) return { drafts: [], issues: [{ row: 1, column: BULK_IMPORT_SHEET, message: `Required worksheet “${BULK_IMPORT_SHEET}” was not found.` }], sourceRows: [] };
  const pricingSheet = workbook.getWorksheet('Pricing Table');
  if (!pricingSheet) return { drafts: [], issues: [{ row: 1, column: 'Pricing Table', message: 'This workbook is missing the Pricing Table worksheet. Download the latest template before importing.' }], sourceRows: [] };

  const headerRow = sheet.getRow(3);
  const columnMap = new Map<string, number>();
  headerRow.eachCell((cell, index) => columnMap.set(normalized(cell.value), index));
  const missingHeaders = BULK_IMPORT_CORE_HEADERS.filter(header => !columnMap.has(header));
  if (missingHeaders.length) return { drafts: [], issues: missingHeaders.map(header => ({ row: 3, column: header, message: 'This column is missing. Download a fresh template and copy your data into it.' })), sourceRows: [] };
  const pricingHeaderMap = new Map<string, number>();
  pricingSheet.getRow(3).eachCell((cell, index) => pricingHeaderMap.set(normalized(cell.value), index));
  const missingPricingHeaders = PRICING_TABLE_HEADERS.filter(header => !pricingHeaderMap.has(header));
  if (missingPricingHeaders.length) return { drafts: [], issues: missingPricingHeaders.map(header => ({ row: 3, column: `Pricing Table · ${header}`, message: 'This pricing column is missing. Download a fresh template.' })), sourceRows: [] };
  const pricingRowsByContract = new Map<number, { sourceRow: number; cells: string[] }[]>();
  const pricingIssues: BulkImportIssue[] = [];
  for (let pricingRowNumber = 4; pricingRowNumber <= pricingSheet.rowCount; pricingRowNumber += 1) {
    const pricingRow = pricingSheet.getRow(pricingRowNumber);
    const raw = PRICING_TABLE_HEADERS.map(header => normalized(getList(pricingRow, pricingHeaderMap, header)));
    if (!raw.some(Boolean)) continue;
    const contractRow = Number(raw[0]);
    if (!Number.isInteger(contractRow) || contractRow < 4) {
      pricingIssues.push({ row: pricingRowNumber, column: 'Contract Creation Row', message: 'Enter the physical Contract Creation row number (4 or higher).', sheet: 'Pricing Table' });
      continue;
    }
    if (!raw[1]) pricingIssues.push({ row: contractRow, column: 'Line Item', message: `Pricing Table row ${pricingRowNumber}: enter a line item name.`, sheet: 'Pricing Table' });
    const rowCurrency = raw[4];
    const rowPrice = raw[5];
    const parsedPrice = rowPrice ? Number(rowPrice.replace(/[$€£R\s,]/g, '')) : undefined;
    if (rowPrice && (parsedPrice === undefined || !Number.isFinite(parsedPrice) || parsedPrice < 0)) pricingIssues.push({ row: contractRow, column: 'Unit Price', message: `Pricing Table row ${pricingRowNumber}: enter a non-negative numeric unit price without a currency symbol.`, sheet: 'Pricing Table' });
    if (rowPrice && !rowCurrency) pricingIssues.push({ row: contractRow, column: 'Currency', message: `Pricing Table row ${pricingRowNumber}: choose a currency when a unit price is entered.`, sheet: 'Pricing Table' });
    if (rowCurrency && !CURRENCIES.includes(rowCurrency as typeof CURRENCIES[number])) pricingIssues.push({ row: contractRow, column: 'Currency', message: `Pricing Table row ${pricingRowNumber}: choose a currency from Master Data.`, sheet: 'Pricing Table' });
    const bucket = pricingRowsByContract.get(contractRow) ?? [];
    bucket.push({ sourceRow: pricingRowNumber, cells: raw.slice(1) });
    pricingRowsByContract.set(contractRow, bucket);
  }
  const customClauseIndexes = [...new Set([...columnMap.keys()].flatMap(header => { const match = header.match(/^Custom Clause (\d+) (?:Name|Text)$/); return match ? [Number(match[1])] : []; }))].sort((a, b) => a - b);
  const customClauseHeaders = customClauseIndexes.flatMap(index => [`Custom Clause ${index} Name`, `Custom Clause ${index} Text`]);
  const obligationIndexes = [...new Set([...columnMap.keys()].flatMap(header => { const match = header.match(/^Obligation (\d+) (?:Type|Commitment|Source Clause|Responsible Party|Accountable Owner|Frequency|Start Date|Due Date|Second Due Date|Priority)$/); return match ? [Number(match[1])] : []; }))].sort((a, b) => a - b);
  const obligationHeaders = obligationIndexes.flatMap(index => OBLIGATION_FIELDS.map(field => `Obligation ${index} ${field}`));

  const issues: BulkImportIssue[] = [];
  issues.push(...pricingIssues);
  const drafts: AuthoringDraft[] = [];
  const sourceRows: number[] = [];
  const batchId = `BULK-${Date.now().toString(36).toUpperCase()}`;
  let recordNumber = 0;

  for (let rowNumber = 4; rowNumber <= sheet.rowCount; rowNumber += 1) {
    const row = sheet.getRow(rowNumber);
    const hasInput = [...BULK_IMPORT_HEADERS, ...customClauseHeaders, ...obligationHeaders].some(header => normalized(getList(row, columnMap, header)) !== '');
    if (!hasInput) continue;
    recordNumber += 1;
    const values = Object.fromEntries([...BULK_IMPORT_HEADERS, ...customClauseHeaders, ...obligationHeaders].map(header => [header, getList(row, columnMap, header)])) as Record<string, unknown>;
    const type = normalized(values['Contract Type']);
    const source = normalized(values['Document Source']);
    const nda = normalized(values['NDA Direction']);
    const contractLanguages = normalized(values['Contract Language']);
    const parentAgreementCwid = normalized(values['Parent Agreement CWID']);
    const category = normalized(values['Category']);
    const subcategory = normalized(values['Subcategory']);
    const zone = normalized(values['Zone']);
    const country = normalized(values['Country']);
    const currency = normalized(values['Currency']);
    const dueBasis = normalized(values['Payment Due Date Basis']);
    const run = normalized(values['Payment Run Frequency']);
    const spendBasis = normalized(values['Spend Basis']);
    const collab = normalized(values['Collaboration Model']);
    const agreementCoverage = normalized(values['Agreement Coverage']);
    const dateStart = excelDate(values['Effective Date']);
    const dateEnd = excelDate(values['End Date']);
    const noticeDeadline = excelDate(values['Notice Deadline']);
    const requiredSignatureDate = excelDate(values['Required Signature Date']);
    const entityValues = [1, 2, 3].map(index => normalized(values[`Buyer Legal Entity ${index}`])).filter(Boolean);
    const businessOwnerEmail = normalized(values['Business Owner Email']);
    const businessNeed = normalized(values['Business Need']);
    const extensionOption = normalized(values['Extension Option']);
    const extensionDuration = Number(values['Extension Duration (months)']);
    const duration = Number(values['Duration (months)']);
    const computedEndForValidation = !dateEnd && dateStart && Number.isInteger(duration) && duration > 0 ? addMonthsClamped(dateStart, duration) : dateEnd;
    const contractType = TEMPLATES.find(template => template.type === type)?.type;
    const addError = (column: string, message: string) => issues.push({ row: rowNumber, column, message });

    if (!contractType) addError('Contract Type', 'Choose a contract type from the dropdown.');
    if (!['Buyer template', 'Supplier paper'].includes(source)) addError('Document Source', 'Choose Buyer template or Supplier paper.');
    if (type === 'NDA' && !['One-way', 'Two-way'].includes(nda)) addError('NDA Direction', 'Choose One-way or Two-way for an NDA.');
    if (type !== 'NDA' && nda) addError('NDA Direction', 'This field only applies to NDA agreements.');
    if (!['English', 'Portuguese', 'Spanish'].includes(contractLanguages)) addError('Contract Language', 'Choose English, Portuguese or Spanish.');
    if (parentAgreementCwid.length > 80) addError('Parent Agreement CWID', 'Enter a valid CWID of up to 80 characters.');
    if (!category) addError('Category', 'Choose a procurement category.');
    if (category && !packageNames.includes(category)) addError('Category', 'Choose a category from the dropdown.');
    if (!subcategory) addError('Subcategory', 'Choose a subcategory that belongs to the selected category.');
    if (subcategory && !dagCategoryMapping.some(item => item.category === category && item.subcategory === subcategory)) addError('Subcategory', 'This subcategory does not belong to the selected category. Check the exact Category + Subcategory pair in Master Data.');
    if (!zone) addError('Zone', 'Choose a zone.');
    if (zone && !(zone in DAG_COUNTRIES_BY_ZONE)) addError('Zone', 'Choose a zone from the dropdown.');
    if (country && (!zone || !countriesForZone(zone).includes(country))) addError('Country', 'Choose a country that belongs to the selected zone.');
    if (collab && !COLLABORATION_MODELS.includes(collab as typeof COLLABORATION_MODELS[number])) addError('Collaboration Model', 'Choose a collaboration model from the dropdown.');
    if (!['Framework', 'Direct Buying'].includes(agreementCoverage)) addError('Agreement Coverage', 'Choose Framework or Direct Buying.');
    if (!collab) addError('Collaboration Model', 'Choose a Collaboration Model before importing this draft.');
    if (extensionOption !== 'Yes' && extensionOption !== 'No') addError('Extension Option', 'Choose Yes or No to confirm whether an extension option exists.');
    if (entityValues.some(entity => !LEGAL_ENTITIES.includes(entity as typeof LEGAL_ENTITIES[number]))) addError('Buyer Legal Entity', 'Choose legal entities from the Master Data dropdown.');
    if (!businessOwnerEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(businessOwnerEmail)) addError('Business Owner Email', 'Enter a valid Business Owner email address.');
    if (!businessNeed) addError('Business Need', 'Explain why the business needs this agreement.');
    if (extensionOption && !['Yes', 'No'].includes(extensionOption)) addError('Extension Option', 'Choose Yes or No.');
    if (extensionOption === 'Yes' && (!normalized(values['Extension Duration (months)']) || !Number.isInteger(extensionDuration) || extensionDuration < 1 || extensionDuration > 600)) addError('Extension Duration (months)', 'Enter a whole number from 1 to 600.');
    if (normalized(values['Effective Date']) && (!dateStart || !validDate(dateStart))) addError('Effective Date', 'Enter a valid date in YYYY-MM-DD or DD/MM/YYYY format.');
    if (normalized(values['End Date']) && (!dateEnd || !validDate(dateEnd))) addError('End Date', 'Enter a valid date in YYYY-MM-DD or DD/MM/YYYY format.');
    if (normalized(values['Notice Deadline']) && (!noticeDeadline || !validDate(noticeDeadline))) addError('Notice Deadline', 'Enter a valid date in YYYY-MM-DD or DD/MM/YYYY format.');
    if (normalized(values['Required Signature Date']) && (!requiredSignatureDate || !validDate(requiredSignatureDate))) addError('Required Signature Date', 'Enter a valid date in YYYY-MM-DD or DD/MM/YYYY format.');
    if (noticeDeadline && dateStart && noticeDeadline < dateStart) addError('Notice Deadline', 'Notice deadline cannot be before the contract starts.');
    if (noticeDeadline && computedEndForValidation && noticeDeadline > computedEndForValidation) addError('Notice Deadline', 'Notice deadline cannot be after the contract ends.');
    if (noticeDeadline && !dateEnd && !normalized(values['Duration (months)'])) addError('Notice Deadline', 'Enter an End Date or Duration so Connect can calculate the notice period.');
    if (requiredSignatureDate && dateStart && requiredSignatureDate > dateStart) addError('Required Signature Date', 'Required Signature Date must be on or before the Effective Date.');
    if (values['Duration (months)'] !== undefined && normalized(values['Duration (months)']) && (!Number.isInteger(duration) || duration < 1 || duration > 600)) addError('Duration (months)', 'Enter a whole number from 1 to 600.');
    if (dateStart && dateEnd && validDate(dateStart) && validDate(dateEnd) && dateEnd <= dateStart) addError('End Date', 'End date must be after the effective date.');
    const amountRaw = normalized(values['Spend Amount']);
    const amount = amountRaw ? Number(amountRaw.replace(/[$€£R\s,]/g, '')) : undefined;
    if (amountRaw && (amount === undefined || !Number.isFinite(amount) || amount < 0)) addError('Spend Amount', 'Enter a non-negative number.');
    if (currency && !CURRENCIES.includes(currency as typeof CURRENCIES[number])) addError('Currency', 'Choose a currency from the dropdown.');
    if (spendBasis && !['Annual value', 'Total value'].includes(spendBasis)) addError('Spend Basis', 'Choose Annual value or Total value.');
    if (amount !== undefined && !currency) addError('Currency', 'Choose a currency when entering a spend amount.');
    if (amount !== undefined && !spendBasis) addError('Spend Basis', 'Choose Annual value or Total value when entering a spend amount.');
    const noSpend = ['yes', 'true', '1'].includes(normalized(values['No Committed Value']).toLocaleLowerCase());
    if (amount !== undefined && noSpend) addError('No Committed Value', 'Enter a spend amount or mark No Committed Value, not both.');
    const paymentDays = normalized(values['Payment Term (days)']);
    if (paymentDays && (!/^\d+$/.test(paymentDays) || Number(paymentDays) < 0 || Number(paymentDays) > 3650)) addError('Payment Term (days)', 'Enter a whole number from 0 to 3650.');
    if (dueBasis && !['Net', 'End of month'].includes(dueBasis)) addError('Payment Due Date Basis', 'Choose Net or End of month.');
    if (run && !['1x month', '2x month', '3x month', '4x month'].includes(run)) addError('Payment Run Frequency', 'Choose a payment run frequency from the dropdown.');

    const complianceAnswers: Record<string, string> = {};
    COMPLIANCE_QUESTIONS.forEach((question, index) => {
      const answer = normalized(values[`C${String(index + 1).padStart(2, '0')}`]);
      if (answer && !['Yes', 'No'].includes(answer)) addError(`C${String(index + 1).padStart(2, '0')}`, 'Choose Yes or No.');
      if (answer) complianceAnswers[question.id] = answer;
    });
    const riskAnswers: Record<string, string> = {};
    const spendUsdForRisk = amount === undefined ? 0 : normalizeDagSpendToUsd(amount, currency || 'USD', spendBasis === 'Annual value' || spendBasis === 'Total value' ? spendBasis : undefined, dateStart, dateEnd);
    const appliesRisk = isRiskAssessmentApplicable({subcategory, collaborationModel:collab, valueUsd:spendUsdForRisk});
    RISK_MANAGEMENT_QUESTIONS.forEach((_, index) => {
      const key = `R${String(index + 1).padStart(2, '0')}`;
      const answer = normalized(values[key]);
      if (answer && !['No', 'Partly', 'Yes'].includes(answer)) addError(key, 'Choose No, Partly or Yes.');
      if (answer && appliesRisk) riskAnswers[`risk-${index + 1}`] = answer === 'No' ? '0' : answer === 'Partly' ? '0.5' : '1';
      if (answer && !appliesRisk) issues.push({ row: rowNumber, column: key, message: 'Risk answers apply only when the selected commodity, USD spend and collaboration model meet the Risk Management rule; they were not imported for this row.', severity: 'warning' });
    });

    const directValue = (header: typeof DIRECT_ASSESSMENT_HEADERS[number]) => normalized(values[header]);
    const directBoolean = (header: typeof DIRECT_ASSESSMENT_HEADERS[number]) => directValue(header) === 'Yes' ? true : directValue(header) === 'No' ? false : undefined;
    const directAssessment = {
      ...(directValue('Volume Contract Type') ? { volumeContractType: directValue('Volume Contract Type') as NonNullable<NonNullable<AuthoringDraft['directAssessment']>['volumeContractType']> } : {}),
      ...(directValue('Volume Tolerance') ? { volumeTolerance: directValue('Volume Tolerance') as NonNullable<NonNullable<AuthoringDraft['directAssessment']>['volumeTolerance']> } : {}),
      ...(directValue('Take-or-Pay / Minimum Volume') ? { takeOrPay: directValue('Take-or-Pay / Minimum Volume') as NonNullable<NonNullable<AuthoringDraft['directAssessment']>['takeOrPay']> } : {}),
      ...(directValue('Price Structure') ? { priceStructure: directValue('Price Structure') } : {}),
      ...(directValue('Clear Price Breakdown') ? { priceBreakdownClear: directBoolean('Clear Price Breakdown') } : {}),
      ...(directValue('Additional Brokens') ? { additionalBrokens: directValue('Additional Brokens') } : {}),
      ...(directValue('Currency / FX Exposure') ? { currencyFxExposure: directValue('Currency / FX Exposure') as NonNullable<NonNullable<AuthoringDraft['directAssessment']>['currencyFxExposure']> } : {}),
      ...(directValue('Incoterm') ? { incoterm: directValue('Incoterm') } : {}),
      ...(directValue('Conversion Price') ? { conversionPrice: directValue('Conversion Price') } : {}),
      ...(directValue('Commodity / Index / M') ? { commodityIndex: directValue('Commodity / Index / M') } : {}),
      ...(directValue('Index Transparency') ? { commodityIndexAssessment: directValue('Index Transparency') as NonNullable<NonNullable<AuthoringDraft['directAssessment']>['commodityIndexAssessment']> } : {}),
      ...(directValue('PAF Application') ? { pafApplication: directValue('PAF Application') as NonNullable<NonNullable<AuthoringDraft['directAssessment']>['pafApplication']> } : {}),
      ...(directValue('PAF Index aligned to FX') ? { pafFxAligned: directValue('PAF Index aligned to FX') as NonNullable<NonNullable<AuthoringDraft['directAssessment']>['pafFxAligned']> } : {}),
      ...(directValue('Progressive Discount') ? { progressiveDiscount: directBoolean('Progressive Discount') } : {}),
      ...(directValue('Rebate Assessment') ? { rebateAssessment: directValue('Rebate Assessment') as NonNullable<NonNullable<AuthoringDraft['directAssessment']>['rebateAssessment']> } : {}),
      ...(directValue('MFN Assessment') ? { mfn: directValue('MFN Assessment') as NonNullable<NonNullable<AuthoringDraft['directAssessment']>['mfn']> } : {}),
      ...(directValue('Meet Competition Assessment') ? { meetCompetition: directValue('Meet Competition Assessment') as NonNullable<NonNullable<AuthoringDraft['directAssessment']>['meetCompetition']> } : {}),
      ...(directValue('Continuous Improvement Assessment') ? { continuousImprovement: directValue('Continuous Improvement Assessment') as NonNullable<NonNullable<AuthoringDraft['directAssessment']>['continuousImprovement']> } : {}),
      ...(directValue('Tolling Rights Assessment') ? { tollingRights: directValue('Tolling Rights Assessment') as NonNullable<NonNullable<AuthoringDraft['directAssessment']>['tollingRights']> } : {}),
      ...(directValue('Sustainability Assessment') ? { sustainability: directValue('Sustainability Assessment') as NonNullable<NonNullable<AuthoringDraft['directAssessment']>['sustainability']> } : {}),
    };
    const directChoiceRules: Partial<Record<typeof DIRECT_ASSESSMENT_HEADERS[number], string[]>> = {
      'Volume Contract Type': ['Requirements based · no volume commitment', 'Volume based · flexibility up/down', 'Fixed volume · no tolerance/no out'],
      'Volume Tolerance': ['Better than ±10%', 'Between ±5% and ±10% / downside flexibility', 'Worse than ±5%'],
      'Take-or-Pay / Minimum Volume': ['Do not include', 'Include'],
      'Clear Price Breakdown': ['Yes', 'No'],
      'Currency / FX Exposure': ['100% local currency', '>50% local currency', '<50% local currency'],
      Incoterm: ['EXW', 'FCA', 'CPT', 'CIP', 'DAP', 'DPU', 'DDP', 'FAS', 'FOB', 'CFR', 'CIF'],
      'Index Transparency': ['Clear and traceable index', 'Partial transparency', 'No traceable index'],
      'PAF Application': ['Flat or price reduction', 'Maximum 50% of CPI/PPI', 'Above 50% of CPI/PPI'],
      'PAF Index aligned to FX': ['Aligned', 'Not aligned'],
      'Progressive Discount': ['Yes', 'No'],
      'Rebate Assessment': ['Included for growth', 'Not included', 'Not applicable'],
      'MFN Assessment': ['Included', 'Not included'],
      'Meet Competition Assessment': ['Included', 'Not included', 'Not desired / not applicable'],
      'Continuous Improvement Assessment': ['Specific category commitment', 'Generic commitment', 'Not included'],
      'Tolling Rights Assessment': ['Included or not relevant', 'Partly included', 'Not included and relevant'],
      'Sustainability Assessment': ['Eclipse Advanced', 'Eclipse', 'Minimal or none'],
    };
    for (const [header, options] of Object.entries(directChoiceRules)) {
      const answer = normalized(values[header]);
      if (answer && !options?.includes(answer)) addError(header, `Choose a value from the Master Data list for ${header}.`);
    }

    const customClauses: { name: string; text: string }[] = [];
    const standardClauseNames = new Set(['Rebate', 'Pricing Table', ...Object.values(SYSTEM_CLAUSE_TEMPLATES).map(clause => clause.name)].map(name => name.trim().toLocaleLowerCase()));
    for (const index of customClauseIndexes) {
      const nameHeader = `Custom Clause ${index} Name`;
      const textHeader = `Custom Clause ${index} Text`;
      const name = normalized(values[nameHeader]);
      const text = normalized(values[textHeader]);
      if (!name && !text) continue;
      if (!name) addError(nameHeader, 'Enter a name when adding a custom clause.');
      if (!text) addError(textHeader, 'Enter clause wording when adding a custom clause.');
      if (name.length > 120) addError(nameHeader, 'Clause names can contain up to 120 characters.');
      if (text.length > 12000) addError(textHeader, 'Clause wording can contain up to 12,000 characters.');
      if (name && standardClauseNames.has(name.trim().toLocaleLowerCase()) && !options.allowClauseUpdates) addError(nameHeader, `“${name}” is already a standard platform clause. Select its Include … field and adapt the standard wording instead of adding a duplicate custom clause.`);
      if (name && text) customClauses.push({ name, text });
    }
    const obligationSuggestions: DraftObligationSuggestion[] = [];
    for (const index of obligationIndexes) {
      const getObligationValue = (field: typeof OBLIGATION_FIELDS[number]) => normalized(values[`Obligation ${index} ${field}`]);
      const raw = Object.fromEntries(OBLIGATION_FIELDS.map(field => [field, getObligationValue(field)])) as Record<typeof OBLIGATION_FIELDS[number], string>;
      if (!OBLIGATION_FIELDS.some(field => raw[field])) continue;
      const date = excelDate(values[`Obligation ${index} Due Date`]);
      const startDate = excelDate(values[`Obligation ${index} Start Date`]);
      const secondDueDate = excelDate(values[`Obligation ${index} Second Due Date`]);
      if (!raw.Type || !OBLIGATION_TYPES.includes(raw.Type)) addError(`Obligation ${index} Type`, 'Choose an obligation type from Master Data.');
      if (!raw.Commitment) addError(`Obligation ${index} Commitment`, 'Describe the commitment to add this obligation.');
      if (raw.Commitment.length > 4000) addError(`Obligation ${index} Commitment`, 'Commitment descriptions can contain up to 4,000 characters.');
      if (raw['Source Clause'].length > 120) addError(`Obligation ${index} Source Clause`, 'Clause names can contain up to 120 characters.');
      if (!['Buyer', 'Supplier'].includes(raw['Responsible Party'])) addError(`Obligation ${index} Responsible Party`, 'Choose Buyer or Supplier.');
      if (!raw['Accountable Owner']) addError(`Obligation ${index} Accountable Owner`, 'Ask for the accountable owner’s email address.');
      if (raw['Accountable Owner'].length > 160 || (raw['Accountable Owner'] && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(raw['Accountable Owner']))) addError(`Obligation ${index} Accountable Owner`, 'Enter the accountable owner’s valid platform email address (up to 160 characters).');
      if (!OBLIGATION_FREQUENCIES.includes(raw.Frequency as typeof OBLIGATION_FREQUENCIES[number])) addError(`Obligation ${index} Frequency`, 'Choose a frequency from Master Data.');
      const recurringFromStart = ['Weekly','Fortnightly','Monthly','Quarterly'].includes(raw.Frequency);
      if (recurringFromStart && (!startDate || !validDate(startDate))) addError(`Obligation ${index} Start Date`, 'Enter a valid recurrence start date.');
      if (!recurringFromStart && (!date || !validDate(date))) addError(`Obligation ${index} Due Date`, 'Enter a valid due date.');
      if (raw.Frequency === 'Semi-annual' && (!secondDueDate || !validDate(secondDueDate))) addError(`Obligation ${index} Second Due Date`, 'Enter the second due date for the semi-annual commitment.');
      if (raw.Frequency === 'Semi-annual' && date && secondDueDate && secondDueDate <= date) addError(`Obligation ${index} Second Due Date`, 'The second due date must be after the first due date.');
      if (!['Normal', 'High', 'Critical'].includes(raw.Priority)) addError(`Obligation ${index} Priority`, 'Choose Normal, High or Critical.');
      for (const [field, candidate] of [['Start Date', startDate], ['Due Date', date], ['Second Due Date', secondDueDate]] as const) {
        if (candidate && validDate(candidate) && dateStart && candidate < dateStart) addError(`Obligation ${index} ${field}`, 'The obligation date cannot be before the contract starts.');
        if (candidate && validDate(candidate) && dateEnd && validDate(dateEnd) && candidate > dateEnd) addError(`Obligation ${index} ${field}`, 'The obligation date cannot be after the contract ends.');
      }
      const firstDue = recurringFromStart && startDate && validDate(startDate) ? nextObligationDate(startDate, raw.Frequency) : date;
      if (recurringFromStart && firstDue && dateEnd && validDate(dateEnd) && firstDue > dateEnd) addError(`Obligation ${index} Start Date`, 'The first recurrence falls after the contract ends.');
      if (raw.Type && raw.Commitment && ['Buyer', 'Supplier'].includes(raw['Responsible Party']) && OBLIGATION_FREQUENCIES.includes(raw.Frequency as typeof OBLIGATION_FREQUENCIES[number]) && firstDue && validDate(firstDue) && ['Normal', 'High', 'Critical'].includes(raw.Priority)) {
        const recurrenceAnchor = recurringFromStart ? startDate : raw.Frequency === 'Semi-annual' ? date : undefined;
        obligationSuggestions.push({ type: raw.Type, detail: raw.Commitment, ...(raw['Source Clause'] ? { clauseName: raw['Source Clause'] } : {}), party: raw['Responsible Party'] as DraftObligationSuggestion['party'], ...(raw['Accountable Owner'] ? { ownerEmail: raw['Accountable Owner'].toLocaleLowerCase(), owner: raw['Accountable Owner'].toLocaleLowerCase() } : {}), frequency: raw.Frequency, due: firstDue, ...(recurrenceAnchor ? { startDate: recurrenceAnchor } : {}), ...(secondDueDate ? { secondDueDate } : {}), priority: raw.Priority as DraftObligationSuggestion['priority'] });
      }
    }
    for (const field of SYSTEM_CLAUSE_IMPORT_FIELDS) {
      const choice = normalized(values[field.header]);
      if (choice && !['Yes', 'No'].includes(choice)) addError(field.header, 'Choose Yes or No.');
    }
    const includePricingTable = normalized(values['Include Pricing Table']).toLocaleLowerCase() === 'yes';
    const pricingLines = pricingRowsByContract.get(rowNumber) ?? [];
    if (pricingLines.length && !includePricingTable) addError('Include Pricing Table', 'Pricing lines were entered on the Pricing Table worksheet, but Include Pricing Table is not Yes for this contract row.');
    const pricingLinesValid = pricingLines.filter(line => line.cells[0]);
    if (includePricingTable && !pricingLinesValid.length) issues.push({ row: rowNumber, column: 'Include Pricing Table', message: 'Pricing Table is enabled but has no line items yet. You can add them in Template Generation before downloading Word or starting DAG.', severity: 'warning' });

    const rowHasErrors = issues.some(issue => issue.row === rowNumber && issue.severity !== 'warning' && (issue.sheet !== 'Pricing Table' || issue.column !== 'Contract Creation Row'));
    if (rowHasErrors || !contractType) continue;
    const templateId = TEMPLATES.find(template => template.type === contractType)?.id ?? 'T-MSA';
    const title = `New ${contractType}${category ? ` · ${category}` : ''}`;
    const computedEnd = computedEndForValidation;
    const id = `CW-${new Date().toISOString().slice(2, 10).replaceAll('-', '')}-${recordNumber.toString().padStart(3, '0')}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;
    const { termType: _termType, sapOutlineAgreement: _sapOutlineAgreement, supplierToBeSelected: _supplierToBeSelected, supplierSelectionStatus: _supplierSelectionStatus, ...base } = newAuthoringDraft(id);
    const draft: AuthoringDraft = {
      ...base,
      id,
      requestId: null,
      bulkImportBatchId: batchId,
      ...(options.createdWithCopilot ? { createdWithCopilot: true } : {}),
      createdAt: new Date().toISOString().slice(0, 10),
      title,
      templateId,
      scope: normalized(values['Scope & Deliverables']),
      law: '',
      supplier: '',
      parentId: parentAgreementCwid,
      parentSupplier: '',
      entity: entityValues[0] ?? '',
      legalEntities: entityValues,
      businessUnit: '',
      costCenter: '',
      requiredSignatureDate,
      terminationNoticeDays: computedEnd && noticeDeadline ? String(Math.max(0, Math.round((new Date(`${computedEnd}T00:00:00Z`).getTime() - new Date(`${noticeDeadline}T00:00:00Z`).getTime()) / 86400000))) : '',
      extensionOption: extensionOption === 'Yes',
      extensionDurationDefined: extensionOption === 'Yes' && Number.isInteger(extensionDuration),
      extensionMonths: extensionOption === 'Yes' && Number.isInteger(extensionDuration) ? extensionDuration : null,
      sourcingEvent: '',
      origin: source === 'Supplier paper' ? 'Supplier paper' : 'Buyer template',
      sourceName: '',
      status: 'Draft',
      value: noSpend ? '0' : amount === undefined ? '' : String(amount),
      currency: currency || 'USD',
      noCommittedValue: noSpend,
      spendReviewed: amount !== undefined || noSpend,
      ...(spendBasis === 'Annual value' || spendBasis === 'Total value' ? { valueBasis: spendBasis } : {}),
      start: dateStart,
      end: computedEnd,
      paymentDays,
      ...(dueBasis === 'Net' || dueBasis === 'End of month' ? { paymentTermMethod: dueBasis } : {}),
      ...(run ? { paymentRunFrequency: run } : {}),
      category,
      subcategory,
      zone,
      country,
      ...(collab ? { collaborationModel: collab as NonNullable<AuthoringDraft['collaborationModel']> } : {}),
      sapOutlineAgreement: agreementCoverage === 'Direct Buying',
      ...(nda === 'One-way' || nda === 'Two-way' ? { ndaDirection: nda } : {}),
      complianceAnswers,
      riskAnswers,
      ...(Object.keys(directAssessment).length ? { directAssessment } : {}),
      ...(contractLanguages === 'Portuguese' ? { bilingualLanguage: 'pt-BR' as const } : contractLanguages === 'Spanish' ? { bilingualLanguage: 'es' as const } : {}),
      ...((contractLanguages === 'Portuguese' || contractLanguages === 'Spanish') ? { bilingualTranslations: {
        ...(normalized(values['Scope & Deliverables (Portuguese)']) && contractLanguages === 'Portuguese' ? { scope: normalized(values['Scope & Deliverables (Portuguese)']) } : {}),
        ...(normalized(values['Scope & Deliverables (Spanish)']) && contractLanguages === 'Spanish' ? { scope: normalized(values['Scope & Deliverables (Spanish)']) } : {}),
        ...(normalized(values['Payment Terms Clause Text (Portuguese)']) && contractLanguages === 'Portuguese' ? { 'payment-terms': normalized(values['Payment Terms Clause Text (Portuguese)']) } : {}),
        ...(normalized(values['Payment Terms Clause Text (Spanish)']) && contractLanguages === 'Spanish' ? { 'payment-terms': normalized(values['Payment Terms Clause Text (Spanish)']) } : {}),
        ...(contractLanguages === 'Portuguese' && normalized(values['Rebate Clause Text (Portuguese)']) ? { 'commercial-rebate': normalized(values['Rebate Clause Text (Portuguese)']), 'rebate-terms': normalized(values['Rebate Clause Text (Portuguese)']) } : {}),
        ...(contractLanguages === 'Spanish' && normalized(values['Rebate Clause Text (Spanish)']) ? { 'commercial-rebate': normalized(values['Rebate Clause Text (Spanish)']), 'rebate-terms': normalized(values['Rebate Clause Text (Spanish)']) } : {}),
        ...Object.entries(SYSTEM_CLAUSE_TEMPLATES).flatMap(([key, clause]) => {
          const languageColumn = `${clause.name} Clause Text (${contractLanguages === 'Portuguese' ? 'Portuguese' : 'Spanish'})`;
          const wording = normalized(values[languageColumn]);
          return wording ? [[`compliance-${key}`, wording]] : [];
        }).reduce((result, [key, text]) => ({ ...result, [String(key)]: String(text) }), {}),
        ...(contractLanguages === 'Portuguese' && normalized(values['Custom Clause 1 Text (Portuguese)']) ? { 'excel-custom-1': normalized(values['Custom Clause 1 Text (Portuguese)']) } : {}),
        ...(contractLanguages === 'Spanish' && normalized(values['Custom Clause 1 Text (Spanish)']) ? { 'excel-custom-1': normalized(values['Custom Clause 1 Text (Spanish)']) } : {}),
        ...(contractLanguages === 'Portuguese' && normalized(values['Custom Clause 2 Text (Portuguese)']) ? { 'excel-custom-2': normalized(values['Custom Clause 2 Text (Portuguese)']) } : {}),
        ...(contractLanguages === 'Spanish' && normalized(values['Custom Clause 2 Text (Spanish)']) ? { 'excel-custom-2': normalized(values['Custom Clause 2 Text (Spanish)']) } : {}),
      } } : {}),
      obligationSuggestions,
      businessNeed,
      businessOwnerName: resolveImportedUser(businessOwnerEmail) ?? businessOwnerEmail,
      businessOwnerEmail,
      businessOwners: [{ name: resolveImportedUser(businessOwnerEmail) ?? businessOwnerEmail, email: businessOwnerEmail, reviewSelected: false }],
      clauses: options.existingDraft?.clauses.map(clause => ({ ...clause, comments: [...clause.comments] })) ?? draftTemplateClauses(contractType),
      versions: [],
      activity: [`Created from Excel bulk import · row ${rowNumber}`],
    };
    const include = (header: string) => normalized(values[header]).toLocaleLowerCase() === 'yes';
    const selectedSystemClauses = SYSTEM_CLAUSE_IMPORT_FIELDS.filter(field => field.key !== 'Rebate' && field.key !== 'Pricing Table' && include(field.header));
    const rebateSelected = include('Include Rebate');
    const pricingSelected = include('Include Pricing Table');
    const importedClauses = [...draft.clauses];
    if (rebateSelected) {
      const wording = normalized(values['Rebate Clause Text']) || REBATE_DEFAULT_TEXT;
      const existingRebateIndex = importedClauses.findIndex(clause => clause.id === 'commercial-rebate');
      if (existingRebateIndex >= 0) importedClauses[existingRebateIndex] = { ...importedClauses[existingRebateIndex]!, name: 'Rebate', text: wording };
      else importedClauses.push({ id: 'commercial-rebate', name: 'Rebate', text: wording, position: 'Custom', comments: [], schedule: 3, reviewOwner: 'Buyer' });
      draft.rebateTerms = { rate: '', threshold: '', frequency: 'quarterly' };
      complianceAnswers['rebate'] = 'Yes';
    }
    if (pricingSelected) {
      draft.pricingVolume = { columns: PRICING_TABLE_COLUMNS, rows: pricingLinesValid.length ? pricingLinesValid.map(line => line.cells) : [['', '', '', '', '', '', '']] };
    }
    for (const field of selectedSystemClauses) {
      const clause = SYSTEM_CLAUSE_TEMPLATES[field.key];
      if (!clause) continue;
      const wording = normalized(values[`${clause.name} Clause Text`]) || clause.text;
      const clauseId = `compliance-${field.key}`;
      const existingClauseIndex = importedClauses.findIndex(item => item.id === clauseId);
      if (existingClauseIndex >= 0) importedClauses[existingClauseIndex] = { ...importedClauses[existingClauseIndex]!, name: clause.name, text: wording };
      else importedClauses.push({ id: clauseId, name: clause.name, text: wording, position: 'Custom', comments: [], schedule: 3, reviewOwner: 'Buyer' });
      if (field.key in complianceAnswers || COMPLIANCE_QUESTIONS.some(question => question.id === field.key)) complianceAnswers[field.key] = 'Yes';
    }
    if (options.allowClauseUpdates) {
      for (const field of SYSTEM_CLAUSE_IMPORT_FIELDS) {
        if (include(field.header)) continue;
        const standard = field.key === 'Rebate' || field.key === 'Pricing Table' ? field.key : SYSTEM_CLAUSE_TEMPLATES[field.key]?.name;
        if (!standard) continue;
        const existing = options.existingDraft?.clauses.find(clause => clause.name.trim().toLocaleLowerCase() === standard.toLocaleLowerCase());
        if (!existing) continue;
        for (let index = importedClauses.length - 1; index >= 0; index -= 1) {
          const clause = importedClauses[index];
          if (clause?.id === existing.id || clause?.name.trim().toLocaleLowerCase() === standard.toLocaleLowerCase()) importedClauses.splice(index, 1);
        }
        if (field.key === 'Rebate') draft.rebateTerms = undefined;
        if (field.key === 'Pricing Table') draft.pricingVolume = undefined;
      }
    }
    const pending = options.canCreateCustomClauses === false
      ? customClauses.filter(clause => !options.existingDraft?.clauses.some(item => item.name.trim().toLocaleLowerCase() === clause.name.trim().toLocaleLowerCase()) && clause.text.trim().toLocaleLowerCase() !== 'removed')
      : [];
    const disabledStandardNames = new Set(SYSTEM_CLAUSE_IMPORT_FIELDS.filter(field => !include(field.header)).map(field => (field.key === 'Rebate' || field.key === 'Pricing Table' ? field.key : SYSTEM_CLAUSE_TEMPLATES[field.key]?.name)?.trim().toLocaleLowerCase()).filter((name): name is string => Boolean(name)));
    if (options.canCreateCustomClauses !== false || options.allowClauseUpdates) {
      customClauses.forEach((clause, index) => {
        if (options.allowClauseUpdates && disabledStandardNames.has(clause.name.trim().toLocaleLowerCase()) && clause.text.trim().toLocaleLowerCase() !== 'removed') return;
        const existingIndex = importedClauses.findIndex(item => item.name.trim().toLocaleLowerCase() === clause.name.trim().toLocaleLowerCase());
        if (options.allowClauseUpdates && clause.text.trim().toLocaleLowerCase() === 'removed') {
          if (existingIndex >= 0) importedClauses.splice(existingIndex, 1);
          return;
        }
        if (options.allowClauseUpdates && existingIndex >= 0) {
          const existing = importedClauses[existingIndex]!;
          importedClauses[existingIndex] = { ...existing, text: clause.text, ...(existing.position === 'Standard' || existing.position === 'Fallback' ? { reviewOwner: 'Legal' as const } : {}) };
          return;
        }
        if (options.allowClauseUpdates && clause.text.trim().toLocaleLowerCase() === 'removed') return;
        if (options.canCreateCustomClauses === false) return;
        importedClauses.push({ id: `excel-custom-${index + 1}`, name: clause.name, text: clause.text, position: 'Custom', comments: [], schedule: 3, reviewOwner: 'Buyer' });
      });
    }
    if (pending.length) {
      issues.push({ row: rowNumber, column: 'Custom Clauses', message: `${pending.length} custom ${pending.length === 1 ? 'clause was' : 'clauses were'} held because your current role cannot create custom clauses. The text is retained with this imported draft.`, severity: 'warning' });
      draft.importedPendingClauses = pending;
      draft.activity.unshift(`${pending.length} custom clause(s) retained from Excel; not added because the current role cannot create clauses.`);
    }
    draft.clauses = importedClauses;
    if (['SOW', 'Amendment', 'Order Form'].includes(contractType) && !parentAgreementCwid) issues.push({ row: rowNumber, column: 'Parent Agreement CWID', message: 'No parent CWID was provided. Select the parent agreement in Connect after importing this draft.', severity: 'warning' });
    drafts.push(draft);
    sourceRows.push(rowNumber);
  }
  for (const [contractRowNumber] of pricingRowsByContract) {
    if (contractRowNumber > sheet.rowCount) {
      issues.push({ row: contractRowNumber, column: 'Contract Creation Row', message: 'This contract row does not exist on the Contract Creation worksheet.', sheet: 'Pricing Table' });
      continue;
    }
    const contractRow = sheet.getRow(contractRowNumber);
    const hasContractData = BULK_IMPORT_HEADERS.some(header => normalized(getList(contractRow, columnMap, header)) !== '');
    if (!hasContractData) issues.push({ row: contractRowNumber, column: 'Contract Creation Row', message: 'This row has no contract data. Add the contract on Contract Creation or correct the row number.', sheet: 'Pricing Table' });
  }
  if (!drafts.length && !issues.length) issues.push({ row: 4, column: 'Contract Creation', message: 'Add at least one contract in row 4 or below.' });
  return { drafts, issues, sourceRows };
}

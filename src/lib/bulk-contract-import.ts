import ExcelJS from 'exceljs';
import { TEMPLATES, CURRENCIES, draftTemplateClauses, newAuthoringDraft, type AuthoringDraft } from '@/data/contracts';
import { COMPLIANCE_QUESTIONS, PROCUREMENT_CATEGORY_PACKAGES, DAG_COUNTRIES_BY_ZONE, COLLABORATION_MODELS, RISK_MANAGEMENT_QUESTIONS, isRiskAssessmentApplicable, normalizeDagSpendToUsd } from '@/data/dag-reference-data';
import { SYSTEM_CLAUSE_IMPORT_FIELDS, SYSTEM_CLAUSE_TEMPLATES, REBATE_DEFAULT_TEXT } from '@/data/system-clause-templates';

export const BULK_IMPORT_SHEET = 'Contract Creation';
export const BULK_IMPORT_CORE_HEADERS = [
  'Contract Type', 'Document Source', 'NDA Direction', 'Contract Name', 'Category', 'Subcategory', 'Zone', 'Country', 'Collaboration Model',
  'Effective Date', 'Duration (months)', 'End Date', 'Spend Amount', 'Currency', 'Spend Basis', 'No Committed Value',
  'Payment Term (days)', 'Payment Due Date Basis', 'Payment Run Frequency',
  ...COMPLIANCE_QUESTIONS.map((question, index) => `C${String(index + 1).padStart(2, '0')}`),
  ...RISK_MANAGEMENT_QUESTIONS.map((_, index) => `R${String(index + 1).padStart(2, '0')}`),
] as const;
export const BULK_IMPORT_HEADERS = [
  ...BULK_IMPORT_CORE_HEADERS,
  ...SYSTEM_CLAUSE_IMPORT_FIELDS.map(field => field.header),
  'Rebate Clause Text',
] as const;

export type BulkImportIssue = { row: number; column: string; message: string; severity?: 'error' | 'warning' };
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
  const date = new Date(raw);
  return Number.isNaN(date.getTime()) ? '' : date.toISOString().slice(0, 10);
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
const packageNames = [...new Set(PROCUREMENT_CATEGORY_PACKAGES.map(item => item.package))];
const countriesForZone = (zone: string) => DAG_COUNTRIES_BY_ZONE[zone as keyof typeof DAG_COUNTRIES_BY_ZONE] ?? [];
const getList = (row: ExcelJS.Row, columnMap: Map<string, number>, key: string) => {
  const index = columnMap.get(key);
  return index ? row.getCell(index).value : undefined;
};

export async function parseBulkContractWorkbook(file: File, options: { canCreateCustomClauses?: boolean } = {}): Promise<BulkImportPreview> {
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.load(await file.arrayBuffer());
  const sheet = workbook.getWorksheet(BULK_IMPORT_SHEET);
  if (!sheet) return { drafts: [], issues: [{ row: 1, column: BULK_IMPORT_SHEET, message: `Required worksheet “${BULK_IMPORT_SHEET}” was not found.` }], sourceRows: [] };

  const headerRow = sheet.getRow(3);
  const columnMap = new Map<string, number>();
  headerRow.eachCell((cell, index) => columnMap.set(normalized(cell.value), index));
  const missingHeaders = BULK_IMPORT_CORE_HEADERS.filter(header => !columnMap.has(header));
  if (missingHeaders.length) return { drafts: [], issues: missingHeaders.map(header => ({ row: 3, column: header, message: 'This column is missing. Download a fresh template and copy your data into it.' })), sourceRows: [] };
  const customClauseIndexes = [...new Set([...columnMap.keys()].flatMap(header => { const match = header.match(/^Custom Clause (\d+) (?:Name|Text)$/); return match ? [Number(match[1])] : []; }))].sort((a, b) => a - b);
  const customClauseHeaders = customClauseIndexes.flatMap(index => [`Custom Clause ${index} Name`, `Custom Clause ${index} Text`]);

  const issues: BulkImportIssue[] = [];
  const drafts: AuthoringDraft[] = [];
  const sourceRows: number[] = [];
  const batchId = `BULK-${Date.now().toString(36).toUpperCase()}`;
  let recordNumber = 0;

  for (let rowNumber = 4; rowNumber <= sheet.rowCount; rowNumber += 1) {
    const row = sheet.getRow(rowNumber);
    const hasInput = [...BULK_IMPORT_HEADERS, ...customClauseHeaders].some(header => normalized(getList(row, columnMap, header)) !== '');
    if (!hasInput) continue;
    recordNumber += 1;
    const values = Object.fromEntries([...BULK_IMPORT_HEADERS, ...customClauseHeaders].map(header => [header, getList(row, columnMap, header)])) as Record<string, unknown>;
    const type = normalized(values['Contract Type']);
    const source = normalized(values['Document Source']);
    const nda = normalized(values['NDA Direction']);
    const category = normalized(values['Category']);
    const subcategory = normalized(values['Subcategory']);
    const zone = normalized(values['Zone']);
    const country = normalized(values['Country']);
    const currency = normalized(values['Currency']);
    const dueBasis = normalized(values['Payment Due Date Basis']);
    const run = normalized(values['Payment Run Frequency']);
    const spendBasis = normalized(values['Spend Basis']);
    const collab = normalized(values['Collaboration Model']);
    const dateStart = excelDate(values['Effective Date']);
    const dateEnd = excelDate(values['End Date']);
    const duration = Number(values['Duration (months)']);
    const contractType = TEMPLATES.find(template => template.type === type)?.type;
    const addError = (column: string, message: string) => issues.push({ row: rowNumber, column, message });

    if (!contractType) addError('Contract Type', 'Choose a contract type from the dropdown.');
    if (!['Buyer template', 'Supplier paper'].includes(source)) addError('Document Source', 'Choose Buyer template or Supplier paper.');
    if (type === 'NDA' && !['One-way', 'Two-way'].includes(nda)) addError('NDA Direction', 'Choose One-way or Two-way for an NDA.');
    if (type !== 'NDA' && nda) addError('NDA Direction', 'This field only applies to NDA agreements.');
    if (category && !packageNames.includes(category)) addError('Category', 'Choose a category from the dropdown.');
    if (subcategory && !PROCUREMENT_CATEGORY_PACKAGES.some(item => item.package === category && (item.subcategories as readonly string[]).includes(subcategory))) addError('Subcategory', 'This subcategory does not belong to the selected category.');
    if (zone && !(zone in DAG_COUNTRIES_BY_ZONE)) addError('Zone', 'Choose a zone from the dropdown.');
    if (country && (!zone || !countriesForZone(zone).includes(country))) addError('Country', 'Choose a country that belongs to the selected zone.');
    if (collab && !COLLABORATION_MODELS.includes(collab as typeof COLLABORATION_MODELS[number])) addError('Collaboration Model', 'Choose a collaboration model from the dropdown.');
    if (normalized(values['Effective Date']) && (!dateStart || !validDate(dateStart))) addError('Effective Date', 'Enter a valid date in YYYY-MM-DD or DD/MM/YYYY format.');
    if (normalized(values['End Date']) && (!dateEnd || !validDate(dateEnd))) addError('End Date', 'Enter a valid date in YYYY-MM-DD or DD/MM/YYYY format.');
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

    const customClauses: { name: string; text: string }[] = [];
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
      if (name && text) customClauses.push({ name, text });
    }
    for (const field of SYSTEM_CLAUSE_IMPORT_FIELDS) {
      const choice = normalized(values[field.header]);
      if (choice && !['Yes', 'No'].includes(choice)) addError(field.header, 'Choose Yes or No.');
    }

    const rowHasErrors = issues.some(issue => issue.row === rowNumber && issue.severity !== 'warning');
    if (rowHasErrors || !contractType) continue;
    const templateId = TEMPLATES.find(template => template.type === contractType)?.id ?? 'T-MSA';
    const title = normalized(values['Contract Name']) || `New ${contractType}${category ? ` · ${category}` : ''}`;
    const computedEnd = !dateEnd && dateStart && Number.isInteger(duration) && duration > 0
      ? addMonthsClamped(dateStart, duration)
      : dateEnd;
    const id = `CW-${new Date().toISOString().slice(2, 10).replaceAll('-', '')}-${recordNumber.toString().padStart(3, '0')}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;
    const { termType: _termType, sapOutlineAgreement: _sapOutlineAgreement, supplierToBeSelected: _supplierToBeSelected, supplierSelectionStatus: _supplierSelectionStatus, ...base } = newAuthoringDraft(id);
    const draft: AuthoringDraft = {
      ...base,
      id,
      requestId: null,
      bulkImportBatchId: batchId,
      createdAt: new Date().toISOString().slice(0, 10),
      title,
      templateId,
      scope: '',
      law: '',
      supplier: '',
      parentId: '',
      parentSupplier: '',
      entity: '',
      legalEntities: [],
      businessUnit: '',
      costCenter: '',
      requiredSignatureDate: '',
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
      ...(nda === 'One-way' || nda === 'Two-way' ? { ndaDirection: nda } : {}),
      complianceAnswers,
      riskAnswers,
      businessNeed: '',
      businessOwnerName: '',
      businessOwnerEmail: '',
      clauses: draftTemplateClauses(contractType),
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
      if (!importedClauses.some(clause => clause.id === 'commercial-rebate')) importedClauses.push({ id: 'commercial-rebate', name: 'Rebate', text: wording, position: 'Custom', comments: [], schedule: 3, reviewOwner: 'Buyer' });
      draft.rebateTerms = { rate: '', threshold: '', frequency: 'quarterly' };
      complianceAnswers['rebate'] = 'Yes';
    }
    if (pricingSelected) {
      draft.pricingVolume = { columns: [{ id: 'item', label: 'Item' }, { id: 'price', label: 'Unit price' }, { id: 'volume', label: 'Volume' }], rows: [['', '', '']] };
    }
    for (const field of selectedSystemClauses) {
      const clause = SYSTEM_CLAUSE_TEMPLATES[field.key];
      if (!clause) continue;
      if (!importedClauses.some(item => item.id === `compliance-${field.key}`)) importedClauses.push({ id: `compliance-${field.key}`, name: clause.name, text: clause.text, position: 'Custom', comments: [], schedule: 3, reviewOwner: 'Buyer' });
      if (field.key in complianceAnswers || COMPLIANCE_QUESTIONS.some(question => question.id === field.key)) complianceAnswers[field.key] = 'Yes';
    }
    const pending = options.canCreateCustomClauses === false ? customClauses : [];
    if (options.canCreateCustomClauses !== false) {
      customClauses.forEach((clause, index) => importedClauses.push({ id: `excel-custom-${index + 1}`, name: clause.name, text: clause.text, position: 'Custom', comments: [], schedule: 3, reviewOwner: 'Buyer' }));
    } else if (pending.length) {
      issues.push({ row: rowNumber, column: 'Custom Clauses', message: `${pending.length} custom ${pending.length === 1 ? 'clause was' : 'clauses were'} held because your current role cannot create custom clauses. The text is retained with this imported draft.`, severity: 'warning' });
      draft.importedPendingClauses = pending;
      draft.activity.unshift(`${pending.length} custom clause(s) retained from Excel; not added because the current role cannot create clauses.`);
    }
    draft.clauses = importedClauses;
    drafts.push(draft);
    sourceRows.push(rowNumber);
  }
  if (!drafts.length && !issues.length) issues.push({ row: 4, column: 'Contract Creation', message: 'Add at least one contract in row 4 or below.' });
  return { drafts, issues, sourceRows };
}

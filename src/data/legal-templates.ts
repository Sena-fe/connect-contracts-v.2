import { PROCUREMENT_CATEGORY_PACKAGES } from "@/data/dag-reference-data";
import { CLAUSES, SETUP_AI_CLAUSE, SETUP_PERSONAL_DATA_CLAUSE, TEMPLATE_CLAUSE_NAMES, type DraftClause } from "@/data/contracts";
import { SAAS_MSA_PLAYBOOK_CLAUSES } from "@/data/saas-msa-playbook";
import type { LibraryClause } from "@/data/contracts";

export type QuestionType = "Yes / no" | "Multiple choice" | "Checkboxes" | "Dropdown";
export type ClauseWording = "Standard" | "Option A" | "Option B";
export type ClauseAction = "Include" | "Remove";

export type QuestionVisibility = { questionId: string; answer: string };
export type ClauseEffect = {
  id: string;
  answer: string;
  clauseId: string;
  action: ClauseAction;
  wording: ClauseWording;
  priority: number;
};

export type ExtraQuestion = {
  id: string;
  label: string;
  type: QuestionType;
  required: boolean;
  options: string[];
  showWhen?: QuestionVisibility | undefined;
  effectsEnabled: boolean;
  clauseEffects: ClauseEffect[];
};

export type ApplicabilityCondition = {
  field: "Always" | "Category" | "Zone" | "Question";
  value?: string;
  questionId?: string;
  answer?: string;
};

export type TemplateClauseRule = {
  id: string;
  libraryClauseId: string;
  appliesWhen: ApplicabilityCondition;
  priority: number;
  mandatory?: boolean;
};

export type PublishedLegalTemplate = {
  id?: string | undefined;
  name?: string | undefined;
  version: number;
  configured: boolean;
  categories: string[];
  zones: string[];
  collaborationModels?: string[];
  buyerLegalEntities?: string[];
  agreementCoverages?: Array<"Framework" | "Direct Buying"> | undefined;
  minimumSpendUsd?: number | undefined;
  maximumSpendUsd?: number | undefined;
  questions: ExtraQuestion[];
  clauses: TemplateClauseRule[];
};

const storageKey = (type: string) => `connect-legal-template-demo-v3:${type}`;
const legacyStorageKey = (type: string) => `connect-legal-template-demo-v2:${type}`;
export const LEGAL_TEMPLATES_UPDATED_EVENT = "connect:legal-templates-updated";

const msaQuestions: ExtraQuestion[] = [{
    id: "ai-use",
    label: "Will the supplier use AI to deliver this service?",
    type: "Yes / no",
    required: true,
    options: [],
    effectsEnabled: true,
    clauseEffects: [{ id: "effect-ai-use", answer: "Yes", clauseId: SETUP_AI_CLAUSE.id, action: "Include", wording: "Standard", priority: 10 }],
  }, {
    id: "personal-data",
    label: "Will the supplier process personal data?",
    type: "Yes / no",
    required: true,
    options: [],
    effectsEnabled: true,
    clauseEffects: [{ id: "effect-personal-data", answer: "Yes", clauseId: SETUP_PERSONAL_DATA_CLAUSE.id, action: "Include", wording: "Standard", priority: 10 }],
  }];

function canonicalContractType(type: string) {
  if (["shortterm", "shortform"].includes(type.toLowerCase().replace(/[\s-]/g, ""))) return "Short Form";
  return type;
}

const indirectTemplateTypeScope = new Set(["MSA", "SOW", "Short Form"]);
function defaultIndirectTemplateVariants(type: string): PublishedLegalTemplate[] {
  const canonicalType = canonicalContractType(type);
  if (!indirectTemplateTypeScope.has(canonicalType)) return [];
  const packages = PROCUREMENT_CATEGORY_PACKAGES.filter(item => item.family === "Indirects");
  const pathsFor = (packageName: string, predicate: (subcategory: string) => boolean = () => true) => packages
    .filter(item => item.package === packageName)
    .flatMap(item => item.subcategories.filter(predicate).map(subcategory => `item:${item.family}:${item.package}::${subcategory}`));
  const pathsForAnyPackage = (predicate: (subcategory: string) => boolean) => packages
    .flatMap(item => item.subcategories.filter(predicate).map(subcategory => `item:${item.family}:${item.package}::${subcategory}`));
  const saasPaths = pathsFor("Technology", subcategory => /^(?:Applications Saas |Application Licenses )/i.test(subcategory));
  const marketingPaths = [...new Set([
    ...packages.filter(item => item.package === "Marketing").flatMap(item => item.subcategories.map(subcategory => `item:${item.family}:${item.package}::${subcategory}`)),
    ...pathsForAnyPackage(subcategory => /Agency Fees(?:\s*(?:and|&)\s*Expenses)?|Ad\. Production|Digital Production|Experiential Agency \/ Platform/i.test(subcategory)),
  ])];
  const goodsPaths = packages.flatMap(item => {
    if (["Comm Capex", "IT Capex", "Ind Capex"].includes(item.package)) return item.subcategories.map(subcategory => `item:${item.family}:${item.package}::${subcategory}`);
    return item.package === "Maintenance" ? item.subcategories.filter(subcategory => /material|equipment|production supplies/i.test(subcategory)).map(subcategory => `item:${item.family}:${item.package}::${subcategory}`) : [];
  });
  const specificallyMapped = new Set([...saasPaths, ...marketingPaths, ...goodsPaths]);
  const generalPaths = packages.flatMap(item => item.subcategories.map(subcategory => `item:${item.family}:${item.package}::${subcategory}`)).filter(path => !specificallyMapped.has(path));
  const base = defaultLegalTemplate(canonicalType);
  const variants = [
    { id: "SaaS", name: canonicalType === "MSA" ? "Master Agreement (Software as a Service)" : canonicalType === "SOW" ? "SaaS Software Order" : "SaaS", categories: saasPaths, buyerLegalEntities: [] },
    { id: "General-Services", name: "General Services", categories: generalPaths, buyerLegalEntities: [] },
    { id: "Goods-Associated-Services", name: "Goods and Associated Services", categories: goodsPaths, buyerLegalEntities: [] },
    { id: "Marketing-Agency", name: "Marketing Agency", categories: marketingPaths, buyerLegalEntities: [] },
  ];
  return variants.filter(variant => variant.categories.length).map(variant => {
    const isSaasMsa = canonicalType === "MSA" && variant.id === "SaaS";
    const clauses = isSaasMsa
      ? SAAS_MSA_PLAYBOOK_CLAUSES.map((clause, index) => ({
          id: `template-saas-playbook-${clause.id}`,
          libraryClauseId: `CL-SAAS-${clause.id}`,
          appliesWhen: { field: "Always" as const },
          priority: index + 1,
        }))
      : base.clauses;
    return {
      ...base,
      id: `TPL-${canonicalType.toUpperCase().replace(/[^A-Z0-9]+/g, "-")}-${variant.id.toUpperCase()}`,
      name: variant.name,
      // The standard MSA structure supersedes older locally saved MSA templates while preserving SaaS clause content.
      version: canonicalType === "MSA" ? 20261202 : 1,
      configured: true,
      categories: variant.categories,
      collaborationModels: ["GPO"],
      buyerLegalEntities: variant.buyerLegalEntities,
      clauses,
    };
  });
}

function defaultLegalTemplate(type: string): PublishedLegalTemplate {
  const canonicalType = canonicalContractType(type);
  const defaultClauseNames = TEMPLATE_CLAUSE_NAMES[canonicalType] ?? [];
  const clauses = defaultClauseNames.flatMap((name, index) => {
    const clause = CLAUSES.find(item => item.name === name);
    return clause ? [{ id: `template-${clause.id}`, libraryClauseId: clause.id, appliesWhen: { field: "Always" as const }, priority: index + 1 }] : [];
  });
  const safeId = type.toUpperCase().replace(/[^A-Z0-9]+/g, "-").replace(/^-|-$/g, "");
  return {
    id: `TPL-${safeId}-ALL`,
    name: `${type} · All scopes`,
    version: type === "MSA" ? 3 : 1,
    configured: true,
    categories: [],
    zones: [],
    collaborationModels: [],
    buyerLegalEntities: [],
    agreementCoverages: [],
    questions: type === "MSA" ? msaQuestions : [],
    clauses,
  };
}

export const DEFAULT_LEGAL_TEMPLATE: PublishedLegalTemplate = defaultLegalTemplate("MSA");

const emptyTemplate = (): PublishedLegalTemplate => ({
  version: 1,
  configured: false,
  categories: [],
  zones: [],
  collaborationModels: [],
  buyerLegalEntities: [],
  agreementCoverages: [],
  questions: [],
  clauses: [],
});

export function readLegalTemplates(type: string): PublishedLegalTemplate[] {
  const fallback = defaultLegalTemplate(type);
  const seededIndirect = defaultIndirectTemplateVariants(type);
  const withSeededIndirect = (templates: PublishedLegalTemplate[]) => {
    const seededIds = new Map(seededIndirect.map(template => [template.id, template]));
    const merged = templates.map(template => {
      const seeded = seededIds.get(template.id);
      return seeded && seeded.version > template.version ? seeded : template;
    });
    return [...merged, ...seededIndirect.filter(seed => !templates.some(template => template.id === seed.id))];
  };
  if (typeof window === "undefined") return [fallback, ...seededIndirect];
  try {
    const currentRaw = window.localStorage.getItem(storageKey(type)) ?? window.sessionStorage.getItem(storageKey(type));
    const raw = currentRaw ?? window.localStorage.getItem(legacyStorageKey(type)) ?? window.sessionStorage.getItem(legacyStorageKey(type));
    if (!raw) return [fallback, ...seededIndirect];
    const legacySchema = !currentRaw;
    const value = JSON.parse(raw) as PublishedLegalTemplate | PublishedLegalTemplate[];
    const templates = (Array.isArray(value) ? value : [{ ...value, zones: value.zones.includes("group:GLOBAL") ? [] : value.zones }]).map(template => ({
      ...template,
      questions: (template.questions ?? []).map(question => {
        const savedType = String(question.type ?? "Yes / no");
        const normalizedType: QuestionType = legacySchema && savedType === "Single choice" ? "Multiple choice"
          : legacySchema && savedType === "Multiple choice" ? "Checkboxes"
            : ["Yes / no", "Multiple choice", "Checkboxes", "Dropdown"].includes(savedType) ? savedType as QuestionType : "Yes / no";
        return { ...question, type: normalizedType, required: true, options: normalizedType === "Yes / no" ? [] : question.options ?? [], showWhen: undefined };
      }),
      clauses: template.clauses ?? [],
    })).filter(template => template.id !== 'TPL-MSA-BEES-SAAS' && template.name !== 'BEES SaaS');
    if (!templates.length) return [fallback, ...seededIndirect];
    const isGlobal = (template: PublishedLegalTemplate) => !template.categories.length && !template.zones.length && !template.collaborationModels?.length && !template.buyerLegalEntities?.length && !template.agreementCoverages?.length && template.minimumSpendUsd == null && template.maximumSpendUsd == null;
    const hasGlobal = templates.some(isGlobal);
    if (!hasGlobal) return withSeededIndirect([fallback, ...templates]);
    const global = templates.find(isGlobal)!;
    if (!global.clauses.length && global.version <= fallback.version) {
      return withSeededIndirect(templates.map(template => template === global ? { ...template, clauses: fallback.clauses } : template));
    }
    return withSeededIndirect(templates);
  } catch {
    return [fallback, ...seededIndirect];
  }
}

const questionAnswerSeparator = "\u001f";
export function legalQuestionAnswerValues(value: string | undefined, type: QuestionType) {
  if (!value) return [];
  if (type !== "Checkboxes") return [value];
  return value.includes(questionAnswerSeparator)
    ? value.split(questionAnswerSeparator).filter(Boolean)
    : value.split(", ").filter(Boolean);
}

export function serializeLegalQuestionAnswer(values: string[], type: QuestionType) {
  return type === "Checkboxes" ? values.join(questionAnswerSeparator) : values[0] ?? "";
}

export function legalTemplateDraftClauses(template: PublishedLegalTemplate, library: LibraryClause[]): DraftClause[] {
  const conditionalIds = new Set(template.questions.filter(question => question.effectsEnabled)
    .flatMap(question => question.clauseEffects.map(effect => effect.clauseId)).filter(Boolean));
  return template.clauses.filter(rule => rule.appliesWhen.field === "Always" && (!conditionalIds.has(rule.libraryClauseId) || rule.mandatory))
    .flatMap(rule => {
      const clause = library.find(item => item.id === rule.libraryClauseId);
      return clause ? [{ id: clause.id, name: clause.name, text: clause.standard, position: "Standard" as const, comments: [] }] : [];
    });
}

const categoryScopeScore = (value: string, family: string, category: string, subcategory: string) => {
  if (value === `group:${family}`) return 1;
  if (value === `item:${family}:${category}`) return 2;
  if (value === `item:${family}:${category}::${subcategory}`) return 3;
  return 0;
};

export type AgreementCoverage = "Framework" | "Direct Buying";

function scopeScore(template: PublishedLegalTemplate, family: string, category: string, subcategory: string, zone: string, country: string, model: string, buyerLegalEntities: string[], spendUsd?: number, agreementCoverage?: AgreementCoverage) {
  const categoryScores = template.categories.map(value => categoryScopeScore(value, family, category, subcategory));
  if (template.categories.length && categoryScores.every(score => score === 0)) return -1;
  const zoneScores = template.zones.map(value => value === "group:GLOBAL" || value === `group:${zone}` ? 1 : value === `item:${zone}:${country}` ? 2 : 0);
  if (template.zones.length && zoneScores.every(score => score === 0)) return -1;
  if (template.collaborationModels?.length && !template.collaborationModels.some(value => value.toLocaleLowerCase() === model.toLocaleLowerCase())) return -1;
  if (template.buyerLegalEntities?.length && !template.buyerLegalEntities.some(value => buyerLegalEntities.some(entity => entity.toLocaleLowerCase() === value.toLocaleLowerCase()))) return -1;
  if (template.agreementCoverages?.length && (!agreementCoverage || !template.agreementCoverages.includes(agreementCoverage))) return -1;
  if ((template.minimumSpendUsd != null || template.maximumSpendUsd != null) && spendUsd == null) return -1;
  if (template.minimumSpendUsd != null && (spendUsd ?? -1) < template.minimumSpendUsd) return -1;
  if (template.maximumSpendUsd != null && (spendUsd ?? Number.POSITIVE_INFINITY) > template.maximumSpendUsd) return -1;
  return Math.max(0, ...categoryScores) * 10 + (template.buyerLegalEntities?.length ? 4 : 0) + Math.max(0, ...zoneScores) * 2 + (template.collaborationModels?.length ? 1 : 0) + (template.agreementCoverages?.length ? 3 : 0) + (template.minimumSpendUsd != null || template.maximumSpendUsd != null ? 6 : 0);
}

export function legalTemplateAppliesTo(template: PublishedLegalTemplate, category = "", subcategory = "", zone = "", country = "", model = "", buyerLegalEntities: string[] = [], spendUsd?: number, agreementCoverage?: AgreementCoverage) {
  const family = PROCUREMENT_CATEGORY_PACKAGES.find(item => item.package === category)?.family ?? "";
  return scopeScore(template, family, category, subcategory, zone, country, model, buyerLegalEntities, spendUsd, agreementCoverage) >= 0;
}

export function readLegalTemplate(type: string, category = "", subcategory = "", zone = "", country = "", model = "", buyerLegalEntities: string[] = [], spendUsd?: number, agreementCoverage?: AgreementCoverage): PublishedLegalTemplate {
  const templates = readLegalTemplates(type);
  const isGlobal = (template: PublishedLegalTemplate) => !template.categories.length && !template.zones.length && !template.collaborationModels?.length && !template.buyerLegalEntities?.length && !template.agreementCoverages?.length && template.minimumSpendUsd == null && template.maximumSpendUsd == null;
  if (!category && !zone && !model && !buyerLegalEntities.length && !spendUsd && !agreementCoverage) return templates.find(isGlobal) ?? templates[0]!;
  const family = PROCUREMENT_CATEGORY_PACKAGES.find(item => item.package === category)?.family ?? "";
  const matches = templates.map(template => ({ template, score: scopeScore(template, family, category, subcategory, zone, country, model, buyerLegalEntities, spendUsd, agreementCoverage) }))
    .filter(item => item.score >= 0).sort((left, right) => left.score - right.score);
  if (!matches.length) return templates.find(isGlobal) ?? (type === "MSA" ? DEFAULT_LEGAL_TEMPLATE : emptyTemplate());
  const questions = new Map<string, ExtraQuestion>();
  const clauses = new Map<string, TemplateClauseRule>();
  for (const { template } of matches) {
    template.questions.forEach(question => questions.set(question.id, question));
    template.clauses.forEach(rule => clauses.set(`${rule.libraryClauseId}:${rule.appliesWhen.field}:${rule.appliesWhen.value ?? ""}:${rule.appliesWhen.questionId ?? ""}:${rule.appliesWhen.answer ?? ""}`, rule));
  }
  const specific = matches.at(-1)!.template;
  return { ...specific, version: Math.max(...matches.map(item => item.template.version)), configured: matches.some(item => item.template.configured), questions: [...questions.values()], clauses: [...clauses.values()] };
}

export function findLegalTemplate(type: string, categories: string[], zones: string[], collaborationModels: string[] = [], buyerLegalEntities: string[] = [], agreementCoverages: AgreementCoverage[] = [], minimumSpendUsd?: number, maximumSpendUsd?: number): PublishedLegalTemplate | undefined {
  return readLegalTemplates(type).find(template => [...template.categories].sort().join("|") === [...categories].sort().join("|") && [...template.zones].sort().join("|") === [...zones].sort().join("|") && [...(template.collaborationModels ?? [])].sort().join("|") === [...collaborationModels].sort().join("|") && [...(template.buyerLegalEntities ?? [])].sort().join("|") === [...buyerLegalEntities].sort().join("|") && [...(template.agreementCoverages ?? [])].sort().join("|") === [...agreementCoverages].sort().join("|") && template.minimumSpendUsd === minimumSpendUsd && template.maximumSpendUsd === maximumSpendUsd);
}

export function publishLegalTemplate(type: string, template: PublishedLegalTemplate) {
  if (typeof window === "undefined") return;
  const templates = readLegalTemplates(type);
  const index = templates.findIndex(item => [...item.categories].sort().join("|") === [...template.categories].sort().join("|") && [...item.zones].sort().join("|") === [...template.zones].sort().join("|") && [...(item.collaborationModels ?? [])].sort().join("|") === [...(template.collaborationModels ?? [])].sort().join("|") && [...(item.buyerLegalEntities ?? [])].sort().join("|") === [...(template.buyerLegalEntities ?? [])].sort().join("|") && [...(item.agreementCoverages ?? [])].sort().join("|") === [...(template.agreementCoverages ?? [])].sort().join("|") && item.minimumSpendUsd === template.minimumSpendUsd && item.maximumSpendUsd === template.maximumSpendUsd);
  const next = [...templates];
  if (index < 0) next.push(template);
  else next[index] = template;
  const raw = JSON.stringify(next);
  try { window.localStorage.setItem(storageKey(type), raw); }
  catch { window.sessionStorage.setItem(storageKey(type), raw); }
  window.dispatchEvent(new CustomEvent(LEGAL_TEMPLATES_UPDATED_EVENT, { detail: { type } }));
}

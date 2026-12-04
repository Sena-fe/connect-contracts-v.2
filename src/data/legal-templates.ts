export type QuestionType = "Yes / no" | "Single choice" | "Multiple choice";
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
  version: number;
  configured: boolean;
  categories: string[];
  zones: string[];
  questions: ExtraQuestion[];
  clauses: TemplateClauseRule[];
};

const storageKey = (type: string) => `connect-legal-template-demo-v2:${type}`;

export const DEFAULT_LEGAL_TEMPLATE: PublishedLegalTemplate = {
  version: 3,
  configured: false,
  categories: [],
  zones: [],
  questions: [{
    id: "ai-use",
    label: "Will the supplier use AI to deliver this service?",
    type: "Yes / no",
    required: true,
    options: [],
    effectsEnabled: false,
    clauseEffects: [],
  }, {
    id: "personal-data",
    label: "Will the supplier process personal data?",
    type: "Yes / no",
    required: true,
    options: [],
    effectsEnabled: false,
    clauseEffects: [],
  }],
  clauses: [],
};

const emptyTemplate = (): PublishedLegalTemplate => ({
  version: 1,
  configured: false,
  categories: [],
  zones: [],
  questions: [],
  clauses: [],
});

export function readLegalTemplates(type: string): PublishedLegalTemplate[] {
  const fallback = type === "MSA" ? DEFAULT_LEGAL_TEMPLATE : emptyTemplate();
  if (typeof window === "undefined") return [fallback];
  try {
    const raw = window.sessionStorage.getItem(storageKey(type));
    if (!raw) return [fallback];
    const value = JSON.parse(raw) as PublishedLegalTemplate | PublishedLegalTemplate[];
    const templates = (Array.isArray(value) ? value : [{ ...value, zones: value.zones.includes("group:GLOBAL") ? [] : value.zones }]).map(template => ({
      ...template,
      questions: template.questions.map(question => ["Yes / no", "Single choice", "Multiple choice"].includes(question.type)
        ? question
        : { ...question, type: "Yes / no" as const, options: [], effectsEnabled: false, clauseEffects: [] }),
    }));
    return templates.length ? templates : [fallback];
  } catch {
    return [fallback];
  }
}

const scoreScope = (template: PublishedLegalTemplate, category: string, subcategory: string, zone: string, country: string) => {
  const categoryMatch = !template.categories.length || template.categories.includes(`group:${category}`) || template.categories.includes(`item:${category}:${subcategory}`);
  const zoneMatch = !template.zones.length || template.zones.includes("group:GLOBAL") || template.zones.includes(`group:${zone}`) || template.zones.includes(`item:${zone}:${country}`);
  if (!categoryMatch || !zoneMatch) return -1;
  const zoneSpecific = template.zones.filter(value => value !== "group:GLOBAL");
  return (template.categories.length ? 1 : 0) + (zoneSpecific.length ? 1 : 0) + (template.categories.some(value => value.startsWith("item:")) ? 1 : 0) + (zoneSpecific.some(value => value.startsWith("item:")) ? 1 : 0);
};

export function readLegalTemplate(type: string, category = "", subcategory = "", zone = "", country = ""): PublishedLegalTemplate {
  const templates = readLegalTemplates(type);
  if (!category && !zone) return templates.find(template => !template.categories.length && (!template.zones.length || template.zones.includes("group:GLOBAL"))) ?? templates[0]!;
  return [...templates].sort((left, right) => scoreScope(right, category, subcategory, zone, country) - scoreScope(left, category, subcategory, zone, country))[0] ?? templates[0]!;
}

export function findLegalTemplate(type: string, categories: string[], zones: string[]): PublishedLegalTemplate | undefined {
  return readLegalTemplates(type).find(template => [...template.categories].sort().join("|") === [...categories].sort().join("|") && [...template.zones].sort().join("|") === [...zones].sort().join("|"));
}

export function publishLegalTemplate(type: string, template: PublishedLegalTemplate) {
  if (typeof window === "undefined") return;
  const templates = readLegalTemplates(type);
  const index = templates.findIndex(item => [...item.categories].sort().join("|") === [...template.categories].sort().join("|") && [...item.zones].sort().join("|") === [...template.zones].sort().join("|"));
  const next = [...templates];
  if (index < 0) next.push(template);
  else next[index] = template;
  window.sessionStorage.setItem(storageKey(type), JSON.stringify(next));
}

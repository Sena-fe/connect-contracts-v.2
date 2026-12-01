export type QuestionType = "Yes / no" | "Single choice" | "Multiple choice" | "Text" | "Number" | "Date";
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
  zones: ["group:GLOBAL"],
  questions: [{
    id: "ai-use",
    label: "Will the supplier use AI to deliver this service?",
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
  zones: ["group:GLOBAL"],
  questions: [],
  clauses: [],
});

export function readLegalTemplate(type: string): PublishedLegalTemplate {
  const fallback = type === "MSA" ? DEFAULT_LEGAL_TEMPLATE : emptyTemplate();
  if (typeof window === "undefined") return fallback;
  try {
    const value = window.sessionStorage.getItem(storageKey(type));
    return value ? JSON.parse(value) as PublishedLegalTemplate : fallback;
  } catch {
    return fallback;
  }
}

export function publishLegalTemplate(type: string, template: PublishedLegalTemplate) {
  if (typeof window !== "undefined") window.sessionStorage.setItem(storageKey(type), JSON.stringify(template));
}

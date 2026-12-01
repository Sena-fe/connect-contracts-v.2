export type ExtraQuestion = {
  id: string;
  label: string;
  type: "Yes / no" | "Single choice" | "Multiple choice" | "Text" | "Number" | "Date";
  required: boolean;
  options: string[];
  showWhen?: string;
  effect: string;
};

export type PublishedLegalTemplate = {
  version: number;
  questions: ExtraQuestion[];
  clauses?: TemplateClauseRule[];
};

export type TemplateClauseRule = { id: string; name: string; appliesWhen: string; standard: string; alternate: string; priority: number };

export const DEFAULT_CLAUSES: TemplateClauseRule[] = [
  { id: "confidentiality", name: "Confidentiality", appliesWhen: "Always included", standard: "Standard wording", alternate: "", priority: 10 },
  { id: "data-protection", name: "Data protection", appliesWhen: "Personal data = Yes", standard: "Standard wording", alternate: "Enhanced safeguards wording", priority: 20 },
  { id: "ai-safeguards", name: "AI use and safeguards", appliesWhen: "AI use = Yes", standard: "Approved AI wording", alternate: "Restricted use wording", priority: 30 },
  { id: "governing-law", name: "Governing law", appliesWhen: "Zone or selected law", standard: "Standard jurisdiction wording", alternate: "Fallback jurisdiction wording", priority: 10 },
];

const storageKey = (type: string) => `connect-legal-template-demo-v1:${type}`;

export const DEFAULT_LEGAL_TEMPLATE: PublishedLegalTemplate = {
  version: 3,
  questions: [{
    id: "ai-use",
    label: "Will the supplier use AI to deliver this service?",
    type: "Yes / no",
    required: true,
    options: [],
    effect: "Yes → add AI use and safeguards clauses",
  }],
  clauses: DEFAULT_CLAUSES,
};

const emptyLegalTemplate: PublishedLegalTemplate = { version: 1, questions: [], clauses: DEFAULT_CLAUSES };

export function readLegalTemplate(type: string): PublishedLegalTemplate {
  const fallback = type === "MSA" ? DEFAULT_LEGAL_TEMPLATE : emptyLegalTemplate;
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

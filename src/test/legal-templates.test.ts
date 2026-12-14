import { beforeEach, describe, expect, it } from "vitest";
import { DEFAULT_LEGAL_TEMPLATE, legalQuestionAnswerValues, legalTemplateAppliesTo, legalTemplateDraftClauses, readLegalTemplate, readLegalTemplates, serializeLegalQuestionAnswer, type PublishedLegalTemplate } from "@/data/legal-templates";
import { CLAUSES } from "@/data/contracts";

const question = (id: string) => ({
  id,
  label: `Question ${id}`,
  type: "Yes / no" as const,
  required: true,
  options: [],
  effectsEnabled: false,
  clauseEffects: [],
});

const template = (patch: Partial<PublishedLegalTemplate> = {}): PublishedLegalTemplate => ({
  version: 1,
  configured: true,
  categories: [],
  zones: [],
  collaborationModels: [],
  buyerLegalEntities: [],
  questions: [],
  clauses: [],
  ...patch,
});

describe("Legal template applicability", () => {
  beforeEach(() => {
    const values = new Map<string, string>();
    const storage = {
      getItem: (key: string) => values.get(key) ?? null,
      setItem: (key: string, value: string) => values.set(key, String(value)),
      removeItem: (key: string) => values.delete(key),
      clear: () => values.clear(),
      key: (index: number) => [...values.keys()][index] ?? null,
      get length() { return values.size; },
    };
    Object.defineProperty(window, "localStorage", { configurable: true, value: storage });
    Object.defineProperty(window, "sessionStorage", { configurable: true, value: storage });
    window.localStorage.clear();
  });

  it("uses the ordered legal template clause list for the generated contract baseline", () => {
    const library = CLAUSES.map(clause => ({ ...clause, contractTypes: ["MSA"], jurisdiction: "Global", guidance: "", createdByTeam: "Legal" as const, status: "Approved" as const, versions: [], activity: [], reviewNote: "" }));
    const clauses = legalTemplateDraftClauses(DEFAULT_LEGAL_TEMPLATE, library);

    expect(clauses.map(clause => clause.id)).toEqual(DEFAULT_LEGAL_TEMPLATE.clauses.map(rule => rule.libraryClauseId));
    expect(clauses[0]?.name).toBe("Identification");
  });

  it("keeps one-answer choices distinct from checkboxes and supports safe multi-select values", () => {
    const many = serializeLegalQuestionAnswer(["AI", "Personal data"], "Checkboxes");

    expect(legalQuestionAnswerValues(many, "Checkboxes")).toEqual(["AI", "Personal data"]);
    expect(legalQuestionAnswerValues("Yes", "Multiple choice")).toEqual(["Yes"]);
  });

  it("keeps the global MSA template and adds Directs/Raw materials questions across all zones", () => {
    const direct = template({
      id: "TPL-DIRECTS-RAW",
      categories: ["item:Directs:Raw materials"],
      questions: [question("raw-materials-question")],
    });
    window.localStorage.setItem("connect-legal-template-demo-v2:MSA", JSON.stringify([direct]));

    const resolved = readLegalTemplate("MSA", "Raw materials", "Malt bought from 3rd parties", "AFR", "South Africa", "RPO");

    expect(readLegalTemplates("MSA").map(item => item.id)).toEqual([DEFAULT_LEGAL_TEMPLATE.id, "TPL-DIRECTS-RAW"]);
    expect(resolved.questions.map(item => item.id)).toEqual(expect.arrayContaining(["ai-use", "personal-data", "raw-materials-question"]));
  });

  it("adds broader and narrower matching scopes and deduplicates question IDs by scope specificity", () => {
    const general = template({ questions: [question("same-question"), question("global-question")] });
    const family = template({ categories: ["group:Directs"], questions: [question("directs-question"), { ...question("same-question"), label: "Directs version" }] });
    const rawMaterials = template({ categories: ["item:Directs:Raw materials"], zones: ["group:AFR"], questions: [question("raw-africa-question"), { ...question("same-question"), label: "Raw materials in Africa version" }] });
    window.localStorage.setItem("connect-legal-template-demo-v2:MSA", JSON.stringify([general, family, rawMaterials]));

    const resolved = readLegalTemplate("MSA", "Raw materials", "Malt bought from 3rd parties", "AFR", "South Africa", "GPO");

    expect(resolved.questions.map(item => item.id)).toEqual(expect.arrayContaining(["same-question", "global-question", "directs-question", "raw-africa-question"]));
    expect(resolved.questions.filter(item => item.id === "same-question")).toHaveLength(1);
    expect(resolved.questions.find(item => item.id === "same-question")?.label).toBe("Raw materials in Africa version");
  });

  it("filters zone, country, and collaboration-model templates without leaking out-of-scope questions", () => {
    const europe = template({ zones: ["group:EUR"], questions: [question("europe-only")] });
    const belgium = template({ zones: ["item:EUR:Belgium"], collaborationModels: ["RPO"], questions: [question("belgium-rpo-only")] });
    window.localStorage.setItem("connect-legal-template-demo-v2:MSA", JSON.stringify([europe, belgium]));

    const matched = readLegalTemplate("MSA", "Raw materials", "Malt bought from 3rd parties", "EUR", "Belgium", "RPO");
    const wrongModel = readLegalTemplate("MSA", "Raw materials", "Malt bought from 3rd parties", "EUR", "Belgium", "GPO");
    const wrongZone = readLegalTemplate("MSA", "Raw materials", "Malt bought from 3rd parties", "AFR", "South Africa", "RPO");

    expect(matched.questions.map(item => item.id)).toEqual(expect.arrayContaining(["europe-only", "belgium-rpo-only"]));
    expect(wrongModel.questions.map(item => item.id)).toContain("europe-only");
    expect(wrongModel.questions.map(item => item.id)).not.toContain("belgium-rpo-only");
    expect(wrongZone.questions.map(item => item.id)).toEqual(expect.arrayContaining(["ai-use", "personal-data"]));
    expect(wrongZone.questions.map(item => item.id)).not.toContain("europe-only");
  });

  it("recognizes category and country scopes using the same context as Contract Setup", () => {
    const scoped = template({ categories: ["item:Directs:Raw materials"], zones: ["item:AFR:South Africa"] });

    expect(legalTemplateAppliesTo(scoped, "Raw materials", "Malt bought from 3rd parties", "AFR", "South Africa", "RPO")).toBe(true);
    expect(legalTemplateAppliesTo(scoped, "Raw materials", "Malt bought from 3rd parties", "EUR", "Belgium", "RPO")).toBe(false);
  });

  it("adds buyer-entity templates only for a selected matching legal entity", () => {
    const gcc = "Switzerland · GCC (prototype)";
    const entityTemplate = template({ id: "TPL-GCC", buyerLegalEntities: [gcc], questions: [question("gcc-question")], clauses: [{ id: "gcc-clause-rule", libraryClauseId: "CL-GCC-TERMS", appliesWhen: { field: "Always" }, priority: 1 }] });
    window.localStorage.setItem("connect-legal-template-demo-v2:MSA", JSON.stringify([entityTemplate]));

    const matched = readLegalTemplate("MSA", "", "", "", "", "", [gcc]);
    const notMatched = readLegalTemplate("MSA", "", "", "", "", "", ["Belgium · Anheuser-Busch InBev SA/NV"]);
    const noEntitySelected = readLegalTemplate("MSA");

    expect(matched.questions.map(item => item.id)).toEqual(expect.arrayContaining(["ai-use", "personal-data", "gcc-question"]));
    expect(matched.clauses.at(-1)?.libraryClauseId).toBe("CL-GCC-TERMS");
    expect(notMatched.questions.map(item => item.id)).not.toContain("gcc-question");
    expect(noEntitySelected.questions.map(item => item.id)).not.toContain("gcc-question");
  });

  it("matches an entity-scoped template when any selected buyer entity is in scope", () => {
    const gcc = "Switzerland · GCC (prototype)";
    const entityTemplate = template({ buyerLegalEntities: [gcc], questions: [question("gcc-question")] });

    expect(legalTemplateAppliesTo(entityTemplate, "", "", "", "", "", ["Belgium · Anheuser-Busch InBev SA/NV", gcc])).toBe(true);
    expect(legalTemplateAppliesTo(entityTemplate, "", "", "", "", "", ["Belgium · Anheuser-Busch InBev SA/NV"])).toBe(false);
    expect(legalTemplateAppliesTo(template(), "", "", "", "", "", ["Belgium · Anheuser-Busch InBev SA/NV"])).toBe(true);
  });
});

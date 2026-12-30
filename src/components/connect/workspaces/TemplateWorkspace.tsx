import { NativeSelect } from "@/components/ui/select";
import { useEffect, useMemo, useRef, useState } from "react";
import { Download, ExternalLink, Eye, FileSpreadsheet, Plus, Save, Trash2, Upload } from "lucide-react";
import ExcelJS from "exceljs";
import { Link } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { AiProviderIcon } from "@/components/connect/AiProviderIcon";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { PageHeader, Pill } from "@/components/connect/primitives";
import { TreeMultiSelect, type TreeSelectGroup, type TreeSelectItem } from "@/components/connect/TreeMultiSelect";
import { LibraryClausePicker } from "@/components/connect/LibraryClausePicker";
import { useRequests } from "@/components/connect/RequestContext";
import { LEGAL_ENTITIES, TEMPLATES, TEMPLATE_CLAUSE_NAMES, clauseContent, newLibraryClause, type DraftClause, type LibraryClause } from "@/data/contracts";
import { CONTRACT_CATEGORY_GROUPS, CONTRACT_ZONE_GROUPS } from "@/data/contract-setup-options";
import { COLLABORATION_MODELS } from "@/data/dag-reference-data";
import { DEFAULT_LEGAL_TEMPLATE, findLegalTemplate, legalQuestionAnswerValues, publishLegalTemplate, readLegalTemplate, readLegalTemplates, type ClauseEffect, type ExtraQuestion, type PublishedLegalTemplate, type TemplateClauseRule } from "@/data/legal-templates";
import { createCurrentLegalTemplateWorkbook, legalTemplateWorkbookVersion } from "@/lib/legal-template-workbook";

const input = "h-9 rounded-sm";
const copilotChatUrl = "https://copilot.cloud.microsoft/";
const contractTypes = [...new Set(TEMPLATES.map((template) => template.type))];
const questionTypes = ["Yes / no", "Multiple choice", "Checkboxes", "Dropdown"] as const;
const agreementCoverageOptions: Array<"Framework" | "Direct Buying"> = ["Framework", "Direct Buying"];

const treeLeaves = (items: TreeSelectItem[], path: string[] = []): { id: string; path: string[] }[] => items.flatMap((item) => item.children?.length ? treeLeaves(item.children, [...path, item.label]) : [{ id: item.id, path: [...path, item.label] }]);

function scopeTitle(values: string[], groups: TreeSelectGroup[], all: string) {
  if (!values.length) return all;
  return values.map((value) => {
    const first = value.indexOf(":");
    const second = value.indexOf(":", first + 1);
    const kind = value.slice(0, first);
    const groupId = kind === "group" ? value.slice(first + 1) : value.slice(first + 1, second);
    const itemId = kind === "group" ? "" : value.slice(second + 1);
    const group = groups.find((item) => item.id === groupId);
    if (kind === "group") return group?.label ?? groupId;
    const leaf = group && treeLeaves(group.items).find((item) => item.id === itemId);
    return `${group?.label ?? groupId} · ${leaf?.path.join(" · ") ?? itemId}`;
  }).join(", ");
}

function templateTitle(type: string, template: PublishedLegalTemplate) {
  const spend = template.minimumSpendUsd != null || template.maximumSpendUsd != null ? ` · USD ${template.minimumSpendUsd?.toLocaleString("en-US") ?? "0"}–${template.maximumSpendUsd?.toLocaleString("en-US") ?? "no upper limit"}` : " · All spend";
  return `${template.name ? `${template.name} · ` : ""}${type} · ${scopeTitle(template.categories, CONTRACT_CATEGORY_GROUPS, "All categories")} · ${scopeTitle(template.zones, CONTRACT_ZONE_GROUPS, "All zones")}${template.collaborationModels?.length ? ` · ${template.collaborationModels.join(", ")}` : ""} · ${template.buyerLegalEntities?.length ? template.buyerLegalEntities.join(", ") : "All buyer legal entities"} · ${template.agreementCoverages?.length ? template.agreementCoverages.join(", ") : "Framework and Direct Buying"}${spend}`;
}

const templateKey = (template: PublishedLegalTemplate) => `${[...template.categories].sort().join("|")}::${[...template.zones].sort().join("|")}::${[...(template.collaborationModels ?? [])].sort().join("|")}::${[...(template.buyerLegalEntities ?? [])].sort().join("|")}::${[...(template.agreementCoverages ?? [])].sort().join("|")}::${template.minimumSpendUsd ?? ""}::${template.maximumSpendUsd ?? ""}`;

function answerOptions(question: ExtraQuestion) {
  if (question.type === "Yes / no") return ["Yes", "No"];
  if (["Multiple choice", "Checkboxes", "Dropdown"].includes(question.type)) return question.options.filter(Boolean);
  return ["Any answer"];
}

function initialClauseRules(type: string, library: LibraryClause[]): TemplateClauseRule[] {
  const names = TEMPLATE_CLAUSE_NAMES[type] ?? [];
  return names.flatMap((name, index) => {
    const clause = library.find((item) => item.name === name && item.status === "Approved" && item.contractTypes.includes(type));
    return clause ? [{ id: `template-${clause.id}`, libraryClauseId: clause.id, appliesWhen: { field: "Always" as const }, priority: index + 1 }] : [];
  });
}

function selectedDraftClauses(rules: TemplateClauseRule[], library: LibraryClause[]): DraftClause[] {
  return rules.flatMap((rule) => {
    const clause = library.find((item) => item.id === rule.libraryClauseId);
    return clause ? [{ id: clause.id, name: clause.name, text: clause.standard, position: "Standard" as const, comments: [] }] : [];
  });
}

export function TemplateWorkspace() {
  const { library, saveClause } = useRequests();
  const importInput = useRef<HTMLInputElement>(null);
  const [screen, setScreen] = useState<"library" | "editor">("library");
  const [isNewTemplate, setIsNewTemplate] = useState(false);
  const [type, setType] = useState("MSA");
  const [template, setTemplate] = useState<PublishedLegalTemplate>(DEFAULT_LEGAL_TEMPLATE);
  const [version, setVersion] = useState(DEFAULT_LEGAL_TEMPLATE.version);
  const [questions, setQuestions] = useState<ExtraQuestion[]>(DEFAULT_LEGAL_TEMPLATE.questions);
  const [clauses, setClauses] = useState<TemplateClauseRule[]>([]);
  const [message, setMessage] = useState("");
  const [showLibrary, setShowLibrary] = useState(false);
  const [showAdd, setShowAdd] = useState(false);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [previewAnswers, setPreviewAnswers] = useState<Record<string, string>>({});
  const [previewKey, setPreviewKey] = useState("");
  const [importing, setImporting] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [templateGuideOpen, setTemplateGuideOpen] = useState(false);
  const [templatesHydrated, setTemplatesHydrated] = useState(false);

  const typeLibrary = useMemo(() => library.filter((clause) => clause.status === "Approved" && clause.contractTypes.includes(type)), [library, type]);
  const savedTemplates = useMemo(() => templatesHydrated ? readLegalTemplates(type) : type === "MSA" ? [DEFAULT_LEGAL_TEMPLATE] : [], [type, version, templatesHydrated]);
  const workingTitle = templateTitle(type, template);
  const previewTemplates = [{ template, current: true }, ...savedTemplates.filter(item => templateKey(item) !== templateKey(template)).map(item => ({ template: item, current: false }))];
  const previewTemplate = previewTemplates.find(item => templateKey(item.template) === previewKey)?.template ?? template;
  const matchingPreviewEffects = previewTemplate.questions.flatMap(question => {
    const answer = legalQuestionAnswerValues(previewAnswers[question.id], question.type);
    return question.effectsEnabled ? question.clauseEffects.filter(effect => answer.includes(effect.answer)) : [];
  });
  const activePreviewEffects = [...new Map(matchingPreviewEffects.map(effect => [effect.clauseId, [...matchingPreviewEffects.filter(item => item.clauseId === effect.clauseId)].sort((left, right) => right.priority - left.priority)[0]!])).values()];
  const removedPreviewClauseIds = new Set(activePreviewEffects.filter(effect => effect.action === "Remove").map(effect => effect.clauseId));
  const previewClauses = [
    ...previewTemplate.clauses.filter(rule => !removedPreviewClauseIds.has(rule.libraryClauseId)).flatMap(rule => {
      const clause = typeLibrary.find(item => item.id === rule.libraryClauseId);
      return clause ? [{ id: clause.id, name: clause.name, wording: clause.standard }] : [];
    }),
    ...activePreviewEffects.filter(effect => effect.action === "Include" && !previewTemplate.clauses.some(rule => rule.libraryClauseId === effect.clauseId)).flatMap(effect => {
      const clause = typeLibrary.find(item => item.id === effect.clauseId);
      if (!clause) return [];
      const wording = effect.wording === "Option A" ? clause.fallbacks[0] : effect.wording === "Option B" ? clause.fallbacks[1] : clause.standard;
      return wording ? [{ id: clause.id, name: clause.name, wording }] : [];
    }),
  ];

  useEffect(() => {
    setTemplatesHydrated(true);
    if (new URLSearchParams(window.location.search).get("workbook") === "true") setTemplateGuideOpen(true);
  }, []);
  useEffect(() => { loadTemplate(readLegalTemplate(type), type); }, []);

  function loadTemplate(current: PublishedLegalTemplate, targetType = type, isNew = !current.configured) {
    setType(targetType);
    setIsNewTemplate(isNew);
    setTemplate(current);
    setQuestions(current.questions);
    setClauses(current.configured ? current.clauses : initialClauseRules(targetType, library));
    setVersion(current.version);
    setMessage("");
    setShowLibrary(false);
    setShowAdd(false);
  }

  function setScope(categories: string[], zones: string[], buyerLegalEntities: string[] = template.buyerLegalEntities ?? []) {
    setAdditionalScope({ categories, zones, buyerLegalEntities });
  }

  function setAdditionalScope(patch: Partial<PublishedLegalTemplate>) {
    const next = { ...template, ...patch };
    const existing = findLegalTemplate(type, next.categories, next.zones, next.collaborationModels ?? [], next.buyerLegalEntities ?? [], next.agreementCoverages ?? [], next.minimumSpendUsd, next.maximumSpendUsd);
    if (existing) { loadTemplate(existing, type, false); return; }
    loadTemplate({ ...next, configured: false }, type, true);
  }

  function startNewTemplate() {
    loadTemplate({ ...readLegalTemplate("MSA"), configured: false, categories: [], zones: [], buyerLegalEntities: [], agreementCoverages: [], minimumSpendUsd: undefined, maximumSpendUsd: undefined }, "MSA", true);
    setScreen("editor");
  }

  function openTemplate(templateType: string, item: PublishedLegalTemplate) {
    loadTemplate(item, templateType, false);
    setScreen("editor");
  }

  function copyTemplate(item: PublishedLegalTemplate) {
    loadTemplate({ ...item, configured: false, categories: template.categories, zones: template.zones, buyerLegalEntities: template.buyerLegalEntities ?? [] }, type, true);
    setMessage("Template setup copied. Set its scope, questions and clauses, then publish it as a new template.");
  }

  function selectContractType(contractType: string) {
    const base = readLegalTemplate(contractType);
    loadTemplate(isNewTemplate ? { ...base, configured: false, categories: template.categories, zones: template.zones, collaborationModels: template.collaborationModels ?? [], buyerLegalEntities: template.buyerLegalEntities ?? [], agreementCoverages: template.agreementCoverages ?? [], minimumSpendUsd: template.minimumSpendUsd, maximumSpendUsd: template.maximumSpendUsd } : base, contractType, isNewTemplate);
  }

  function updateQuestion(id: string, patch: Partial<ExtraQuestion>) {
    setQuestions((current) => current.map((question) => question.id === id ? { ...question, ...patch } : question));
    setMessage("");
  }

  function addQuestion(kind: ExtraQuestion["type"]) {
    const id = `q-${Date.now()}`;
    const options = ["Multiple choice", "Checkboxes", "Dropdown"].includes(kind) ? ["Option 1", "Option 2"] : [];
    const question: ExtraQuestion = { id, label: "New question", type: kind, required: false, options, effectsEnabled: false, clauseEffects: [] };
    setQuestions((current) => [...current, question]);
    setShowAdd(false);
  }

  function addLibraryClause(clause: LibraryClause) {
    if (clauses.some((rule) => rule.libraryClauseId === clause.id)) return;
    setClauses((current) => [...current, { id: `template-${clause.id}`, libraryClauseId: clause.id, appliesWhen: { field: "Always" }, priority: current.length + 1 }]);
    setMessage("");
  }

  function updateQuestionEffects(question: ExtraQuestion, enabled: boolean) {
    if (!enabled) { updateQuestion(question.id, { effectsEnabled: false }); return; }
    const oldByAnswer = new Map(question.clauseEffects.map((effect) => [effect.answer, effect]));
    const clauseEffects = answerOptions(question).map((answer, index) => oldByAnswer.get(answer) ?? ({
      id: `effect-${question.id}-${answer.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`,
      answer,
      clauseId: "",
      action: "Include" as const,
      wording: "Standard" as const,
      priority: (index + 1) * 10,
    }));
    updateQuestion(question.id, { effectsEnabled: true, clauseEffects });
  }

  function updateEffect(question: ExtraQuestion, effectId: string, patch: Partial<ClauseEffect>) {
    updateQuestion(question.id, { clauseEffects: question.clauseEffects.map((effect) => effect.id === effectId ? { ...effect, ...patch } : effect) });
  }

  function updateVisibility(question: ExtraQuestion, value: string) {
    if (value === "always") { updateQuestion(question.id, { showWhen: undefined }); return; }
    updateQuestion(question.id, { showWhen: question.showWhen ?? { questionId: "", answer: "" } });
  }

  function publish(): boolean {
    const errors: string[] = [];
    if (template.minimumSpendUsd != null && (!Number.isFinite(template.minimumSpendUsd) || template.minimumSpendUsd < 0)) errors.push("Minimum spend must be a non-negative USD amount.");
    if (template.maximumSpendUsd != null && (!Number.isFinite(template.maximumSpendUsd) || template.maximumSpendUsd < 0)) errors.push("Maximum spend must be a non-negative USD amount.");
    if (template.minimumSpendUsd != null && template.maximumSpendUsd != null && template.minimumSpendUsd > template.maximumSpendUsd) errors.push("Minimum spend cannot be greater than maximum spend.");
    if (isNewTemplate && findLegalTemplate(type, template.categories, template.zones, template.collaborationModels ?? [], template.buyerLegalEntities ?? [], template.agreementCoverages ?? [], template.minimumSpendUsd, template.maximumSpendUsd)?.configured) errors.push("A template already exists for this exact scope. Open its card to edit that template, or choose a different scope.");
    if (questions.some((question) => !question.label.trim())) errors.push("Add a label to every question.");
    if (questions.some((question) => ["Multiple choice", "Checkboxes", "Dropdown"].includes(question.type) && question.options.filter(Boolean).length < 2)) errors.push("Choice questions need at least two answers.");
    if (questions.some((question) => question.effectsEnabled && question.clauseEffects.some((effect) => !effect.clauseId))) errors.push("Choose a clause for each enabled answer effect, or remove that effect.");
    const mandatoryClauseIds = new Set(clauses.filter((rule) => rule.mandatory).map((rule) => rule.libraryClauseId));
    if (questions.some((question) => question.effectsEnabled && question.clauseEffects.some((effect) => effect.action === "Remove" && mandatoryClauseIds.has(effect.clauseId)))) errors.push("A mandatory clause cannot have an answer rule that removes it.");
    const effects = questions.flatMap((question) => question.effectsEnabled ? question.clauseEffects.map((effect) => ({ ...effect, questionId: question.id, questionType: question.type })) : []);
    if (effects.some((effect, index) => effects.some((other, otherIndex) => otherIndex > index && effect.clauseId === other.clauseId && effect.priority === other.priority && (effect.action !== other.action || effect.wording !== other.wording) && (effect.questionId !== other.questionId || effect.questionType === "Multiple choice")))) errors.push("Two matching answers have the same priority for a clause. Change their priority or wording before publishing.");
    if (clauses.some((rule) => !typeLibrary.some((clause) => clause.id === rule.libraryClauseId))) errors.push("A selected clause is no longer approved for this contract type. Remove it or choose an approved library clause.");
    if (errors.length) { setMessage(errors.join(" ")); return false; }

    const nextVersion = version + 1;
    const templateId = isNewTemplate ? `TPL-${type.toUpperCase().replace(/[^A-Z0-9]+/g, "-")}-${crypto.randomUUID().slice(0, 8).toUpperCase()}` : template.id;
    const next: PublishedLegalTemplate = { ...template, id: templateId, version: nextVersion, configured: true, questions, clauses };
    publishLegalTemplate(type, next);
    setTemplate(next);
    setVersion(nextVersion);
    setIsNewTemplate(false);
    setMessage(`Published ${workingTitle} · v${nextVersion}. New matching contracts will use this template.`);
    return true;
  }

  async function importLegalWorkbook(file: File) {
    setImporting(true);
    try {
      const workbook = new ExcelJS.Workbook();
      await workbook.xlsx.load(await file.arrayBuffer());
      const templateSheet = workbook.getWorksheet("Templates");
      const clauseSheet = workbook.getWorksheet("Clause Library");
      if (!templateSheet) throw new Error('The workbook needs a "Templates" sheet.');
      if (String(templateSheet.getCell("N1").text || templateSheet.getCell("N1").value || "").trim() !== legalTemplateWorkbookVersion) {
        throw new Error(`This workbook is outdated or incompatible. Download version ${legalTemplateWorkbookVersion} from Legal Workspace and try again.`);
      }
      const readTable = (sheet: ExcelJS.Worksheet, required: string[]) => {
        let headerRow = 0;
        let columns = new Map<string, number>();
        for (let rowNumber = 1; rowNumber <= sheet.rowCount; rowNumber++) {
          const candidate = new Map<string, number>();
          sheet.getRow(rowNumber).eachCell((cell, column) => candidate.set(String(cell.text ?? cell.value ?? "").trim().toLowerCase(), column));
          if (required.every(name => candidate.has(name.toLowerCase()))) { headerRow = rowNumber; columns = candidate; break; }
        }
        if (!headerRow) throw new Error(`Could not find columns: ${required.join(", ")}.`);
        const rows: Record<string, string>[] = [];
        for (let rowNumber = headerRow + 1; rowNumber <= sheet.rowCount; rowNumber++) {
          const row = sheet.getRow(rowNumber);
          const record = Object.fromEntries([...columns].map(([key, column]) => {
            const value = row.getCell(column).value;
            return [key, value == null ? "" : typeof value === "object" && "text" in value ? String(value.text) : String(value)];
          }));
          if (Object.values(record).some(value => value.trim())) rows.push(record);
        }
        return rows;
      };
      const split = (value: string) => value.split(";").map(item => item.trim()).filter(Boolean);
      const categoryIds = (value: string) => split(value).map(scope => {
        const path = scope.split(/[>/]/).map(item => item.trim());
        const family = CONTRACT_CATEGORY_GROUPS.find(group => group.label.toLowerCase() === path[0]?.toLowerCase() || group.id.toLowerCase() === path[0]?.toLowerCase());
        if (family && path.length === 1) return `group:${family.id}`;
        const categoryMatches = (family ? [family] : CONTRACT_CATEGORY_GROUPS).flatMap(group => group.items
          .filter(item => item.label.toLowerCase() === path[family ? 1 : 0]?.toLowerCase())
          .map(item => ({ group, item })));
        if (!family && path.length === 1 && categoryMatches.length === 1) return `item:${categoryMatches[0]!.group.id}:${categoryMatches[0]!.item.id}`;
        if (!family && path.length === 1 && categoryMatches.length > 1) throw new Error(`Category "${scope}" appears in more than one branch. Use its full hierarchy from Master Data.`);
        if (!family && path.length === 1) {
          const subcategoryMatches = CONTRACT_CATEGORY_GROUPS.flatMap(group => group.items.flatMap(item => (item.children ?? [])
            .filter(leaf => leaf.label.toLowerCase() === path[0]?.toLowerCase())
            .map(leaf => ({ group, item, leaf }))));
          if (subcategoryMatches.length === 1) {
            const match = subcategoryMatches[0]!;
            return `item:${match.group.id}:${match.item.id}::${match.leaf.id.split("::").at(-1)}`;
          }
          if (subcategoryMatches.length > 1) throw new Error(`Subcategory "${scope}" appears in more than one branch. Use its full hierarchy from Master Data.`);
          throw new Error(`Unknown category scope "${scope}". Use exact values from Master Data.`);
        }
        if (!family) throw new Error(`Unknown category hierarchy "${scope}". Use exact values from Master Data.`);
        const category = categoryMatches[0]?.item;
        if (!category) throw new Error(`Unknown category path "${scope}".`);
        if (path.length === 2) return `item:${family.id}:${category.id}`;
        const leaf = category.children?.find(item => item.label.toLowerCase() === path[2]?.toLowerCase());
        if (!leaf) throw new Error(`Unknown category path "${scope}".`);
        return `item:${family.id}:${category.id}::${leaf.id.split("::").at(-1)}`;
      });
      const zoneIds = (value: string) => split(value).map(scope => {
        const path = scope.split(/[>/]/).map(item => item.trim());
        const group = CONTRACT_ZONE_GROUPS.find(item => item.label.toLowerCase() === path[0]?.toLowerCase() || item.id.toLowerCase() === path[0]?.toLowerCase());
        if (!group) throw new Error(`Unknown zone "${scope}". Use a value from Contract Creation, such as GHQ.`);
        if (path.length === 1) return `group:${group.id}`;
        const country = group.items.find(item => item.label.toLowerCase() === path[1]?.toLowerCase() || item.id.toLowerCase() === path[1]?.toLowerCase());
        if (!country) throw new Error(`Unknown country path "${scope}". Use Zone > Country from Master Data.`);
        return `item:${group.id}:${country.id}`;
      });
      const templateRows = readTable(templateSheet, ["Template ID", "Template name", "Contract types", "Categories", "Zones", "Collaboration models", "Buyer Legal Entities", "Agreement coverage", "Minimum spend (USD, inclusive)", "Maximum spend (USD, inclusive)", "Question IDs", "Clause IDs"]);
      const questionSection = templateRows.findIndex(row => row["template id"]?.trim().toLowerCase() === "questions");
      if (questionSection >= 0) templateRows.splice(questionSection);
      const questionRows = readTable(templateSheet, ["Question ID", "Question", "Answer type", "Options"]);
      const questions = new Map<string, Record<string, string>>();
      questionRows.filter(row => row["question id"]?.trim()).forEach(row => {
        const id = row["question id"]!.trim();
        if (questions.has(id)) throw new Error(`Duplicate Question ID ${id} in the Questions table.`);
        questions.set(id, row);
      });
      const ruleRows = readTable(templateSheet, ["Template ID", "Question ID", "Answer", "Clause ID", "Clause wording"]);
      const clauseIds = new Set<string>();
      const clausesByTemplate = new Map<string, TemplateClauseRule[]>();
      for (const row of templateRows) {
        const id = row["template id"]?.trim();
        if (!id) continue;
        const ids = split(row["clause ids"] ?? "");
        if (new Set(ids).size !== ids.length) throw new Error(`Template ${id} repeats a Clause ID. Keep each clause once, in the desired order.`);
        clausesByTemplate.set(id, ids.map((libraryClauseId, index) => {
          clauseIds.add(libraryClauseId);
          return { id: `template-${id}-${libraryClauseId}`, libraryClauseId, appliesWhen: { field: "Always" }, priority: index + 1 };
        }));
      }
      const templatesByType: Array<{ type: string; template: PublishedLegalTemplate; name: string }> = [];
      const knownTemplateIds = new Set<string>();
      const knownQuestionRefs = new Set<string>();
      for (const row of templateRows) {
        if (!row["template id"]?.trim()) continue;
        const templateId = row["template id"].trim();
        if (knownTemplateIds.has(templateId)) throw new Error(`Duplicate Template ID ${templateId}.`);
        knownTemplateIds.add(templateId);
        const cats = categoryIds(row["categories"] ?? "");
        const zones = zoneIds(row["zones"] ?? "");
        const models = split(row["collaboration models"] ?? "");
        const unknownModel = models.find(model => !COLLABORATION_MODELS.some(current => current.toLowerCase() === model.toLowerCase()));
        if (unknownModel) throw new Error(`Unknown Collaboration Model "${unknownModel}". Use a current value from Contract Creation.`);
        const agreementCoverages = split(row["agreement coverage"] ?? "").map(value => {
          const match = agreementCoverageOptions.find(current => current.toLowerCase() === value.toLowerCase());
          if (!match) throw new Error(`Unknown Agreement coverage "${value}". Use Framework or Direct Buying.`);
          return match;
        });
        if (new Set(agreementCoverages).size !== agreementCoverages.length) throw new Error(`Template ${templateId} repeats an Agreement coverage value.`);
        const parseSpendBound = (value: string | undefined, field: string) => {
          const raw = value?.trim() ?? "";
          if (!raw) return undefined;
          const normalized = raw.replace(/[$,]/g, "").trim();
          const amount = Number(normalized);
          if (!Number.isFinite(amount) || amount < 0) throw new Error(`Template ${templateId} has invalid ${field}. Use a non-negative USD number or leave it blank.`);
          return amount;
        };
        const minimumSpendUsd = parseSpendBound(row["minimum spend (usd, inclusive)"], "Minimum spend");
        const maximumSpendUsd = parseSpendBound(row["maximum spend (usd, inclusive)"], "Maximum spend");
        if (minimumSpendUsd != null && maximumSpendUsd != null && minimumSpendUsd > maximumSpendUsd) throw new Error(`Template ${templateId} has a Minimum spend greater than Maximum spend.`);
        const buyerLegalEntities = split(row["buyer legal entities"] ?? "").map(entity => {
          const matched = LEGAL_ENTITIES.find(current => current.toLocaleLowerCase() === entity.toLocaleLowerCase());
          if (!matched) throw new Error(`Unknown Buyer Legal Entity "${entity}". Use an exact value from Master Data.`);
          return matched;
        });
        const templateQuestionIds = split(row["question ids"] ?? "");
        if (new Set(templateQuestionIds).size !== templateQuestionIds.length) throw new Error(`Template ${templateId} repeats a Question ID.`);
        templateQuestionIds.forEach(id => knownQuestionRefs.add(`${templateId}::${id}`));
        const questionList = templateQuestionIds.map((id, questionIndex) => {
          const source = questions.get(id);
          if (!source || !source["question"]?.trim()) throw new Error(`Template ${row["template name"]} references missing or empty question ${id}.`);
          const answerType = source["answer type"]?.trim() || "Yes / no";
          const normalizedType = ["yes/no", "yes / no", "yes or no"].includes(answerType.toLowerCase()) ? "Yes / no" : ["multiple choice", "checkboxes", "dropdown"].find(value => value === answerType.toLowerCase());
          if (!normalizedType) throw new Error(`Question ${id} has unsupported answer type "${answerType}". Use Yes / no, Multiple choice, Checkboxes or Dropdown.`);
          const options = split(source["options"] ?? "");
          if (normalizedType === "Yes / no" && options.length) throw new Error(`Question ${id} is Yes / no and must not have custom options.`);
          if (normalizedType !== "Yes / no" && (options.length < 2 || new Set(options.map(option => option.toLowerCase())).size !== options.length)) throw new Error(`Question ${id} needs at least two unique options separated with semicolons.`);
          const allowedAnswers = normalizedType === "Yes / no" ? ["Yes", "No"] : options;
          const effects = ruleRows.filter(rule => rule["template id"]?.trim() === templateId && rule["question id"]?.trim() === id).map((rule, ruleIndex) => {
            const answer = rule["answer"]?.trim() ?? "";
            const clauseId = rule["clause id"]?.trim() ?? "";
            const wording = ["Standard", "Option A", "Option B"].find(value => value.toLowerCase() === (rule["clause wording"]?.trim() || "Standard").toLowerCase());
            if (!allowedAnswers.includes(answer)) throw new Error(`Rule for ${id} has answer "${answer}" which is not one of its answer options.`);
            if (!clauseId) throw new Error(`Rule for ${id} is missing its Clause ID.`);
            if (!wording) throw new Error(`Rule for ${id} has invalid Clause wording. Use Standard, Option A or Option B.`);
            clauseIds.add(clauseId);
            return { id: `effect-${id}-${questionIndex}-${ruleIndex}`, answer, clauseId, action: "Include" as const, wording: wording as "Standard" | "Option A" | "Option B", priority: ruleIndex + 1 };
          });
          return { id, label: source["question"], type: normalizedType as ExtraQuestion["type"], required: true, options, effectsEnabled: effects.length > 0, clauseEffects: effects } satisfies ExtraQuestion;
        });
        for (const contractType of split(row["contract types"] ?? "")) {
          if (!contractTypes.includes(contractType)) throw new Error(`Unknown contract type "${contractType}".`);
          templatesByType.push({ type: contractType, name: row["template name"] ?? templateId, template: { id: templateId, name: row["template name"] || templateId, version: 1, configured: true, categories: cats, zones, collaborationModels: models, buyerLegalEntities, agreementCoverages, minimumSpendUsd, maximumSpendUsd, questions: questionList, clauses: clausesByTemplate.get(templateId) ?? [] } });
        }
      }
      for (const rule of ruleRows) {
        const templateId = rule["template id"]?.trim() ?? "";
        const questionId = rule["question id"]?.trim() ?? "";
        if (!knownTemplateIds.has(templateId)) throw new Error(`Question Clause Rules references unknown Template ID ${templateId || "(blank)"}.`);
        if (!knownQuestionRefs.has(`${templateId}::${questionId}`)) throw new Error(`Question Clause Rules references question ${questionId || "(blank)"}, which is not assigned to template ${templateId}.`);
      }
      if (!templatesByType.length) throw new Error("No template rows found. Fill in at least one row below the Templates headers.");
      const importedClauses: LibraryClause[] = [];
      let skippedApprovedClauses = 0;
      const clauseTypes = new Map<string, Set<string>>();
      templatesByType.forEach(({ type, template }) => {
        [...template.clauses.map(rule => rule.libraryClauseId), ...template.questions.flatMap(question => question.clauseEffects.map(effect => effect.clauseId))].filter(Boolean).forEach(id => {
          const types = clauseTypes.get(id) ?? new Set<string>();
          types.add(type);
          clauseTypes.set(id, types);
        });
      });
      if (clauseSheet) {
        const clauseRows = readTable(clauseSheet, ["Clause ID", "Clause Name", "Clause Section", "Standard Wording"]);
        const seen = new Set<string>();
        const importedWordings = new Map<string, { standard: string; optionA: string; optionB: string; portuguese: string; spanish: string; translationStatus: 'Draft' | 'Legal approved' }>();
        for (const row of clauseRows) {
          const id = row["clause id"]?.trim();
          if (!id) continue;
          if (seen.has(id)) throw new Error(`Duplicate Clause ID ${id} in Clause Library.`);
          seen.add(id);
          if (!row["clause name"]?.trim() || !row["standard wording"]?.trim()) throw new Error(`Clause ${id} needs a Clause name and Standard wording before import.`);
          const placement = row["clause section"]?.trim();
          if (!["Commercial Terms", "SOW", "General Standard Terms"].includes(placement ?? "")) throw new Error(`Clause ${id} needs a valid Clause Section: Commercial Terms, SOW, or General Standard Terms.`);
          importedWordings.set(id, { standard: row["standard wording"], optionA: row["option a"] ?? "", optionB: row["option b"] ?? "", portuguese: row["standard wording (portuguese)"] ?? "", spanish: row["standard wording (spanish)"] ?? "", translationStatus: row["translation status"] === "Legal approved" ? "Legal approved" : "Draft" });
          const existing = library.find(item => item.id === id);
          const base = existing ?? newLibraryClause(id);
          const referencedTypes = [...(clauseTypes.get(id) ?? new Set<string>())];
          const importedContent = { ...clauseContent(base), id, name: row["clause name"] ?? "", placement: placement as "Commercial Terms" | "SOW" | "General Standard Terms", standard: row["standard wording"] ?? "", fallbacks: [row["option a"] ?? "", row["option b"] ?? ""].filter((value, index, values) => value || index === 0 && values[1]), contractTypes: referencedTypes.length ? referencedTypes : existing?.contractTypes ?? contractTypes, translations: { ...(existing?.translations ?? {}), ...(row["standard wording (portuguese)"] !== undefined ? { pt: row["standard wording (portuguese)"] } : {}), ...(row["standard wording (spanish)"] !== undefined ? { es: row["standard wording (spanish)"] } : {}), ...((row["standard wording (portuguese)"] || row["standard wording (spanish)"]) ? { status: row["translation status"] === "Legal approved" ? "Legal approved" as const : "Draft" as const } : {}) } };
          if (existing && !["Approved", "Draft"].includes(existing.status)) { skippedApprovedClauses += 1; continue; }
          const activeContent = clauseContent(existing ?? base);
          if (existing?.status === "Approved" && JSON.stringify(importedContent) === JSON.stringify(activeContent)) { skippedApprovedClauses += 1; continue; }
          const nextVersion = (existing?.versions.at(-1)?.version ?? 0) + 1;
          importedClauses.push({ ...base, ...importedContent, status: "Approved", workingCopy: undefined,
            versions: [...(existing?.versions ?? []), { version: nextVersion, note: `Published from Legal workbook · ${file.name}`, content: importedContent }],
            activity: [`v${nextVersion} published from Legal workbook · ${file.name}`, ...base.activity] });
        }
        const missingClauseRows = [...clauseIds].filter(id => !seen.has(id) && !library.some(item => item.id === id));
        if (missingClauseRows.length) throw new Error(`Missing Clause Library rows for: ${missingClauseRows.join(", ")}.`);
        for (const { template } of templatesByType) for (const question of template.questions) for (const effect of question.clauseEffects) {
          const wording = importedWordings.get(effect.clauseId);
          const existing = library.find(clause => clause.id === effect.clauseId);
          const selectedWording = effect.wording === "Option A" ? wording?.optionA ?? existing?.fallbacks[0] : effect.wording === "Option B" ? wording?.optionB ?? existing?.fallbacks[1] : wording?.standard ?? existing?.standard;
          if (!selectedWording?.trim()) throw new Error(`Question ${question.id} maps to ${effect.clauseId} using ${effect.wording}, but that wording is blank in Clause Library.`);
        }
      } else if (clauseIds.size) throw new Error('Questions reference clauses, but the workbook has no "Clause Library" sheet.');
      for (const entry of templatesByType) publishLegalTemplate(entry.type, entry.template);
      importedClauses.forEach(saveClause);
      setVersion(value => value + 1);
      setMessage(`Imported ${templatesByType.length} template scope${templatesByType.length === 1 ? "" : "s"} from ${file.name}. ${importedClauses.length} clause${importedClauses.length === 1 ? " was" : "s were"} published to the Clause Library and are available in Contract Creation and preview.${skippedApprovedClauses ? ` ${skippedApprovedClauses} unchanged or in-review clause${skippedApprovedClauses === 1 ? " was" : "s were"} left unchanged.` : ""}`);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "The workbook could not be imported.");
    } finally {
      setImporting(false);
      if (importInput.current) importInput.current.value = "";
    }
  }

  async function downloadCurrentWorkbook() {
    setExporting(true);
    try {
      const buffer = await createCurrentLegalTemplateWorkbook(library);
      const blob = new Blob([buffer as BlobPart], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = "Connect_Contracts_Legal_Templates.xlsx";
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      URL.revokeObjectURL(url);
      setMessage("Downloaded the current Legal template workbook.");
    } catch (error) {
      setMessage(error instanceof Error ? `The workbook could not be exported: ${error.message}` : "The workbook could not be exported.");
    } finally {
      setExporting(false);
    }
  }

  const libraryDrafts = selectedDraftClauses(clauses, library);
  const allTemplateCards = contractTypes.flatMap(contractType => (templatesHydrated ? readLegalTemplates(contractType) : contractType === "MSA" ? [DEFAULT_LEGAL_TEMPLATE] : [])
    .filter(item => item.configured || (contractType === "MSA" && !item.categories.length && !item.zones.length && !item.collaborationModels?.length && !item.buyerLegalEntities?.length && !item.agreementCoverages?.length && item.minimumSpendUsd == null && item.maximumSpendUsd == null))
    .map(item => ({ contractType, template: item })));

  if (screen === "library") return <div className="mx-auto max-w-6xl">
    <PageHeader title="Legal workspace" description="Create and maintain templates and the Clause Library." right={<div className="flex flex-wrap items-center gap-2"><Button type="button" variant="outline" disabled={importing || exporting} onClick={() => void downloadCurrentWorkbook()}><Download className="size-4" />{exporting ? "Preparing Excel…" : "Download Excel"}</Button><Button type="button" disabled={importing || exporting} onClick={() => setTemplateGuideOpen(true)}><FileSpreadsheet className="size-4" />Create template or update Clause Library</Button></div>} />
    <nav aria-label="Legal workspace tabs" className="mb-6 flex gap-5 border-b"><Link to="/templates" className="border-b-2 border-primary px-1 py-3 text-sm font-semibold">Templates</Link><Link to="/clauses" className="border-b-2 border-transparent px-1 py-3 text-sm text-muted-foreground hover:text-foreground">Clause library</Link></nav>
    <section aria-labelledby="existing-templates-heading">{message && <p role={message.startsWith("Imported ") || message.startsWith("Downloaded ") ? "status" : "alert"} className={`mb-4 border p-3 text-sm ${message.startsWith("Imported ") || message.startsWith("Downloaded ") ? "border-favorable/30 bg-favorable-soft" : "border-unfavorable/30 bg-unfavorable-soft"}`}>{message}</p>}<div className="mb-4 flex flex-wrap items-end justify-between gap-3"><div><h2 id="existing-templates-heading" className="text-base font-semibold">Existing templates</h2><p className="mt-1 text-sm text-muted-foreground">Question and clause scope can build on broader templates.</p></div><span className="text-xs text-muted-foreground">{allTemplateCards.length} templates</span></div>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">{allTemplateCards.map(({ contractType, template: item }) => {
        const isBasic = !item.categories.length && !item.zones.length && !item.collaborationModels?.length && !item.buyerLegalEntities?.length && !item.agreementCoverages?.length && item.minimumSpendUsd == null && item.maximumSpendUsd == null;
        const clauseCount = new Set([
          ...item.clauses.map(rule => rule.libraryClauseId),
          ...item.questions.flatMap(question => question.effectsEnabled ? question.clauseEffects.map(effect => effect.clauseId).filter(Boolean) : []),
        ]).size;
        return <article key={`${contractType}-${templateKey(item)}`} className="flex min-h-52 flex-col rounded-sm border bg-card p-4">
          <div className="flex items-start justify-between gap-2"><div><h3 className="text-base font-semibold">{item.name || (isBasic ? "Basic template" : "Scoped template")}</h3><p className="mt-1 text-xs text-muted-foreground">Contract type · {contractType}{item.id ? ` · ${item.id}` : ""}</p></div><Pill>{item.configured ? `v${item.version}` : "Base"}</Pill></div>
          <dl className="mt-4 grid gap-2 text-sm">
            <div><dt className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">Categories</dt><dd className="mt-0.5 font-medium">{scopeTitle(item.categories, CONTRACT_CATEGORY_GROUPS, "All categories")}</dd></div>
            <div><dt className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">Zones & countries</dt><dd className="mt-0.5 text-muted-foreground">{scopeTitle(item.zones, CONTRACT_ZONE_GROUPS, "All zones")}</dd></div>
            <div><dt className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">Collaboration models</dt><dd className="mt-0.5 text-muted-foreground">{item.collaborationModels?.length ? item.collaborationModels.join(", ") : "All collaboration models"}</dd></div>
            <div><dt className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">Buyer legal entities</dt><dd className="mt-0.5 text-muted-foreground">{item.buyerLegalEntities?.length ? item.buyerLegalEntities.join(", ") : "All buyer legal entities"}</dd></div>
            <div><dt className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">Agreement coverage</dt><dd className="mt-0.5 text-muted-foreground">{item.agreementCoverages?.length ? item.agreementCoverages.join(", ") : "Framework and Direct Buying"}</dd></div>
            <div><dt className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">Spend (USD)</dt><dd className="mt-0.5 text-muted-foreground">{item.minimumSpendUsd == null && item.maximumSpendUsd == null ? "All spend" : `${item.minimumSpendUsd?.toLocaleString("en-US") ?? "0"}–${item.maximumSpendUsd?.toLocaleString("en-US") ?? "no upper limit"}`}</dd></div>
          </dl>
          <div className="mt-auto flex justify-between gap-3 border-t pt-3 text-xs text-muted-foreground"><span>{item.questions.length} legal question{item.questions.length === 1 ? "" : "s"}</span><span>{clauseCount} linked clause{clauseCount === 1 ? "" : "s"}</span></div>
        </article>;
      })}</div>
      {allTemplateCards.length === 0 && <div className="border border-dashed p-10 text-center"><p className="text-sm font-medium">No templates yet</p><p className="mt-1 text-sm text-muted-foreground">Start with the latest workbook to create templates and add clauses.</p><Button className="mt-4" onClick={() => setTemplateGuideOpen(true)}><FileSpreadsheet className="size-4" />Create template or update Clause Library</Button></div>}
    </section>
    <Dialog open={templateGuideOpen} onOpenChange={setTemplateGuideOpen}>
      <DialogContent className="sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>Create a template or update Clause Library</DialogTitle>
          <DialogDescription>Download, edit and import the latest workbook.</DialogDescription>
        </DialogHeader>
        <div className="space-y-3">
          <section className="grid gap-3 rounded-sm border p-4 sm:grid-cols-[2rem_1fr_auto] sm:items-center" aria-labelledby="legal-template-step-one">
            <span className="grid size-8 place-items-center rounded-full bg-primary-soft text-sm font-semibold text-primary">1</span>
            <div><h3 id="legal-template-step-one" className="text-sm font-semibold">Download the latest Excel</h3><p className="mt-1 text-sm text-muted-foreground">Includes templates, clauses, reference data and the full Copilot instructions.</p></div>
            <Button type="button" variant="outline" disabled={exporting || importing} onClick={() => void downloadCurrentWorkbook()}><Download className="size-4" />{exporting ? "Preparing Excel…" : "Download Excel"}</Button>
          </section>
          <section className="grid gap-3 rounded-sm border p-4 sm:grid-cols-[2rem_1fr]" aria-labelledby="legal-template-step-two">
            <span className="grid size-8 place-items-center rounded-full bg-primary-soft text-sm font-semibold text-primary">2</span>
            <div>
              <h3 id="legal-template-step-two" className="text-sm font-semibold">Edit with Copilot or Excel</h3>
              <p className="mt-1 text-sm text-muted-foreground">Open any Copilot Chat, attach the workbook and ask Copilot to follow the full prompt in AI Instructions. You can also edit the workbook directly in Excel.</p>
              <div className="mt-3 flex flex-wrap gap-2">
                <Button asChild variant="outline"><a href={copilotChatUrl} target="_blank" rel="noopener noreferrer" aria-label="Open Microsoft Copilot Chat in a new tab"><AiProviderIcon className="size-5" />Open Copilot Chat<ExternalLink className="size-3.5" /></a></Button>
              </div>
            </div>
          </section>
          <section className="grid gap-3 rounded-sm border p-4 sm:grid-cols-[2rem_1fr_auto] sm:items-center" aria-labelledby="legal-template-step-three">
            <span className="grid size-8 place-items-center rounded-full bg-primary-soft text-sm font-semibold text-primary">3</span>
            <div><h3 id="legal-template-step-three" className="text-sm font-semibold">Import the updated Excel</h3><p className="mt-1 text-sm text-muted-foreground">Imported templates and clauses become available in Contract Creation and preview.</p></div>
            <Button type="button" disabled={importing || exporting} onClick={() => importInput.current?.click()}><Upload className="size-4" />{importing ? "Importing…" : "Import Excel"}</Button>
          </section>
          {message.startsWith("Downloaded ") && <p role="status" className="border border-favorable/30 bg-favorable-soft p-3 text-sm">{message}</p>}
          <input ref={importInput} type="file" accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" className="hidden" aria-label="Import Legal templates Excel workbook" onChange={event => { const file = event.target.files?.[0]; if (file) { setTemplateGuideOpen(false); void importLegalWorkbook(file); } }} />
        </div>
        <DialogFooter><Button type="button" variant="outline" onClick={() => setTemplateGuideOpen(false)}>Close</Button></DialogFooter>
      </DialogContent>
    </Dialog>
  </div>;

  return <div className="mx-auto max-w-6xl">
    <PageHeader title={isNewTemplate ? "Create contract template" : "Edit contract template"} description="Copy a setup, define the scope and Buyer questions, then preview before publishing." right={<Button variant="outline" onClick={() => setScreen("library")}>Back to templates</Button>} />

    <nav aria-label="Legal workspace tabs" className="mb-6 flex gap-5 border-b"><Link to="/templates" className="border-b-2 border-primary px-1 py-3 text-sm font-semibold">Templates</Link><Link to="/clauses" className="border-b-2 border-transparent px-1 py-3 text-sm text-muted-foreground hover:text-foreground">Clause library</Link></nav>

    <section className="mb-6 border-b pb-5" aria-labelledby="template-type-heading">
      <div className="mb-3 flex flex-wrap items-end justify-between gap-3">
        <div><h2 id="template-type-heading" className="text-sm font-semibold">Contract type</h2><p className="mt-1 text-xs text-muted-foreground">Choose the template you want to configure.</p></div>
        <span className="text-xs text-muted-foreground">Editing <strong className="text-foreground">{scopeTitle(template.categories, CONTRACT_CATEGORY_GROUPS, "All categories")} · {scopeTitle(template.zones, CONTRACT_ZONE_GROUPS, "All zones")} · {template.buyerLegalEntities?.length ? template.buyerLegalEntities.join(", ") : "All buyer legal entities"}</strong></span>
      </div>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">{contractTypes.map((contractType) => <button key={contractType} type="button" aria-pressed={type === contractType} onClick={() => selectContractType(contractType)} className={`min-h-14 rounded-sm border px-3 py-2 text-left transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${type === contractType ? "border-primary bg-primary-soft/60" : "hover:border-foreground/30 hover:bg-muted"}`}><span className="block text-sm font-semibold">{contractType}</span><span className="mt-0.5 block text-[11px] text-muted-foreground">{TEMPLATES.find((item) => item.type === contractType)?.name}</span></button>)}</div>
    </section>

    <section className="mb-6" aria-labelledby="applicability-heading">
      <div className="mb-3 flex flex-wrap items-end justify-between gap-3"><div><h2 id="applicability-heading" className="text-sm font-semibold">Template scope</h2><p className="mt-1 text-xs text-muted-foreground">Matching templates combine by contract type, scope, spend and agreement coverage.</p></div><Pill>Scope inheritance</Pill></div>
      <div className="grid gap-3 border bg-muted/20 p-4 sm:grid-cols-2 lg:grid-cols-3">
        <TreeMultiSelect label="Category & subcategory" emptyLabel="All categories" groups={CONTRACT_CATEGORY_GROUPS} value={template.categories} onApply={(categories) => setScope(categories, template.zones)} />
        <TreeMultiSelect label="Zone & country" emptyLabel="All zones" groups={CONTRACT_ZONE_GROUPS} value={template.zones} onApply={(zones) => setScope(template.categories, zones)} />
        <TreeMultiSelect label="Buyer legal entity" emptyLabel="All buyer legal entities" groups={[{ id: "buyer-legal-entities", label: "Buyer legal entities", items: LEGAL_ENTITIES.map(entity => ({ id: entity, label: entity })) }]} value={(template.buyerLegalEntities ?? []).map(entity => `item:buyer-legal-entities:${entity}`)} onApply={selection => setScope(template.categories, template.zones, selection.filter(item => item.startsWith("item:buyer-legal-entities:")).map(item => item.slice("item:buyer-legal-entities:".length)))} allowGroupSelection={false} />
        <fieldset className="space-y-2 rounded-sm border bg-background p-3"><legend className="px-1 text-xs font-medium">Agreement coverage</legend><p className="text-[11px] text-muted-foreground">Leave both off to apply to Framework and Direct Buying.</p>{agreementCoverageOptions.map(coverage => <label key={coverage} className="flex items-center justify-between gap-3 text-sm"><span>{coverage}</span><Switch aria-label={`Apply to ${coverage}`} checked={(template.agreementCoverages ?? []).includes(coverage)} onCheckedChange={checked => { const values = checked ? [...new Set([...(template.agreementCoverages ?? []), coverage])] : (template.agreementCoverages ?? []).filter(value => value !== coverage); setAdditionalScope({ agreementCoverages: values }); }} /></label>)}</fieldset>
        <div className="space-y-2 rounded-sm border bg-background p-3 sm:col-span-2"><div><h3 className="text-xs font-medium">Contract Spend range</h3><p className="mt-1 text-[11px] text-muted-foreground">Inclusive limits in USD normalized total spend. Blank limits are unbounded.</p></div><div className="grid gap-2 sm:grid-cols-2"><label className="grid gap-1 text-xs font-medium">Minimum spend (USD)<Input type="number" min="0" step="0.01" className={input} value={template.minimumSpendUsd ?? ""} onChange={event => { const value = event.target.value === "" ? undefined : Number(event.target.value); setAdditionalScope({ minimumSpendUsd: value }); }} placeholder="No lower limit" /></label><label className="grid gap-1 text-xs font-medium">Maximum spend (USD)<Input type="number" min="0" step="0.01" className={input} value={template.maximumSpendUsd ?? ""} onChange={event => { const value = event.target.value === "" ? undefined : Number(event.target.value); setAdditionalScope({ maximumSpendUsd: value }); }} placeholder="No upper limit" /></label></div></div>
      </div>
      <div role="status" className="mt-3 flex gap-3 border border-primary/20 bg-primary-soft/30 p-3"><div className="mt-0.5 size-2 shrink-0 rounded-full bg-primary"/><div><p className="text-sm font-medium">{findLegalTemplate(type, template.categories, template.zones, template.collaborationModels ?? [], template.buyerLegalEntities ?? [], template.agreementCoverages ?? [], template.minimumSpendUsd, template.maximumSpendUsd)?.configured ? "Editing existing template" : "You’re creating a template for"}</p><p className="mt-0.5 text-xs text-muted-foreground">{templateTitle(type, template)}{findLegalTemplate(type, template.categories, template.zones, template.collaborationModels ?? [], template.buyerLegalEntities ?? [], template.agreementCoverages ?? [], template.minimumSpendUsd, template.maximumSpendUsd)?.configured ? ` · version ${template.version}` : ""}</p></div></div>
    </section>

    <section className="mb-6" aria-labelledby="copy-template-heading"><div className="mb-3 flex flex-wrap items-center justify-between gap-2"><div><h2 id="copy-template-heading" className="text-sm font-semibold">Copy setup from an existing template</h2><p className="mt-1 text-xs text-muted-foreground">Choose an existing template as a starting point. You’ll create a separate template for the scope above.</p></div></div><div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">{savedTemplates.filter(item => item.configured || (type === "MSA" && !item.categories.length && !item.zones.length && !item.collaborationModels?.length && !item.buyerLegalEntities?.length && !item.agreementCoverages?.length && item.minimumSpendUsd == null && item.maximumSpendUsd == null)).map(item => <button key={templateKey(item)} type="button" onClick={() => copyTemplate(item)} className="rounded-sm border p-3 text-left hover:bg-muted/50"><span className="flex items-center justify-between gap-2"><span className="text-sm font-semibold">{item.categories.length || item.zones.length || item.collaborationModels?.length || item.buyerLegalEntities?.length || item.agreementCoverages?.length || item.minimumSpendUsd != null || item.maximumSpendUsd != null ? "Scoped template" : "Basic template"}</span><Pill>{item.configured ? `v${item.version}` : "Starter"}</Pill></span><span className="mt-2 block text-xs text-muted-foreground">{templateTitle(type, item)}</span><span className="mt-2 block text-xs font-medium text-primary">Copy setup</span></button>)}</div></section>

    <section aria-labelledby="questions-heading">
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3"><div><h2 id="questions-heading" className="text-base font-semibold">Buyer setup questions</h2><p className="mt-1 text-sm text-muted-foreground">These are additional questions for this template. Standard fields stay part of Contract setup.</p></div><Button size="sm" onClick={() => setShowAdd((value) => !value)}><Plus className="size-4" />Add question</Button></div>
      {questions.length === 0 && <div className="border border-dashed p-6 text-center"><p className="text-sm font-medium">No additional questions</p><p className="mt-1 text-xs text-muted-foreground">Add a question when a Buyer answer should change this template.</p><Button className="mt-3" size="sm" variant="outline" onClick={() => setShowAdd(true)}><Plus className="size-4" />Add question</Button></div>}
      <div className="space-y-3">{questions.map((question, index) => <article key={question.id} className="border p-4">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3"><div className="flex items-center gap-2"><span className="grid size-6 place-items-center rounded-full bg-muted text-xs font-semibold tabular-nums">{index + 1}</span><span className="text-sm font-semibold">Question</span></div><Button variant="ghost" size="icon" aria-label="Remove question" onClick={() => setQuestions((current) => current.filter((item) => item.id !== question.id))}><Trash2 className="size-4" /></Button></div>
        <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_190px]">
          <label className="grid gap-1 text-xs font-medium">Question shown to Buyer<Input className={input} value={question.label} onChange={(event) => updateQuestion(question.id, { label: event.target.value })} placeholder="Write a clear, specific question" /></label>
          <label className="grid gap-1 text-xs font-medium">Answer type<NativeSelect className={`${input} border bg-background px-2 text-sm`} value={question.type} onChange={(event) => { const nextType = event.target.value as ExtraQuestion["type"]; updateQuestion(question.id, { type: nextType, required: true, options: ["Multiple choice", "Checkboxes", "Dropdown"].includes(nextType) ? question.options.length ? question.options : ["Option 1", "Option 2"] : [], showWhen: undefined, effectsEnabled: false, clauseEffects: [] }); }}>{questionTypes.map((kind) => <option key={kind}>{kind}</option>)}</NativeSelect></label>
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-x-6 gap-y-3 border-t pt-3">
          <span className="text-xs text-muted-foreground">Always shown · required</span>
        </div>
        {(question.type === "Yes / no") && <p className="mt-3 text-xs text-muted-foreground">Buyer answers: <span className="font-medium text-foreground">Yes</span> or <span className="font-medium text-foreground">No</span></p>}
        {["Multiple choice", "Checkboxes", "Dropdown"].includes(question.type) && <div className="mt-3 space-y-2"><p className="text-xs font-medium">Answer options <span className="font-normal text-muted-foreground">· {question.type === "Checkboxes" ? "select one or more" : "select one"}</span></p>{question.options.map((option, optionIndex) => <div key={`${question.id}-${optionIndex}`} className="flex gap-2"><Input aria-label={`Answer option ${optionIndex + 1}`} className={input} value={option} onChange={(event) => updateQuestion(question.id, { options: question.options.map((current, currentIndex) => currentIndex === optionIndex ? event.target.value : current) })} /><Button type="button" size="icon" variant="ghost" aria-label="Remove answer option" disabled={question.options.length <= 2} onClick={() => updateQuestion(question.id, { options: question.options.filter((_, currentIndex) => currentIndex !== optionIndex) })}><Trash2 className="size-4" /></Button></div>)}<Button type="button" size="sm" variant="outline" onClick={() => updateQuestion(question.id, { options: [...question.options, `Option ${question.options.length + 1}`] })}><Plus className="size-4" />Add answer</Button></div>}
        <div className="mt-4 border-t pt-3">
          <div className="flex flex-wrap items-center justify-between gap-3"><div><h3 className="text-sm font-semibold">Clause effects</h3><p className="mt-0.5 text-xs text-muted-foreground">Select which approved clause changes for each answer.</p></div><Switch checked={question.effectsEnabled} onCheckedChange={(enabled) => updateQuestionEffects(question, enabled)} aria-label={`Enable clause effects for ${question.label}`} /></div>
          {question.effectsEnabled && <div className="mt-3 space-y-2">{question.clauseEffects.length === 0 && <p className="border border-dashed p-3 text-xs text-muted-foreground">Add an answer effect below.</p>}{question.clauseEffects.map((effect) => <div key={effect.id} className="grid gap-2 rounded-sm border bg-background p-3 sm:grid-cols-[130px_minmax(150px,1fr)_110px_auto]">
            <label className="grid gap-1 text-[11px] font-medium">Buyer answers<NativeSelect className="h-9 rounded-sm border bg-background px-2 text-xs" value={effect.answer} onChange={(event) => updateEffect(question, effect.id, { answer: event.target.value })}>{answerOptions(question).map((answer) => <option key={answer}>{answer}</option>)}</NativeSelect></label>
            <label className="grid gap-1 text-[11px] font-medium">Clause<NativeSelect className="h-9 min-w-0 rounded-sm border bg-background px-2 text-xs" value={effect.clauseId} onChange={(event) => updateEffect(question, effect.id, { clauseId: event.target.value })}><option value="">Choose from this template</option>{clauses.map((rule) => { const clause = typeLibrary.find((item) => item.id === rule.libraryClauseId); return clause ? <option key={clause.id} value={clause.id}>{clause.name}</option> : null; })}</NativeSelect></label>
            <label className="grid gap-1 text-[11px] font-medium">Wording<NativeSelect className="h-9 rounded-sm border bg-background px-2 text-xs" value={effect.wording} onChange={(event) => updateEffect(question, effect.id, { wording: event.target.value as ClauseEffect["wording"] })}><option>Standard</option><option>Option A</option><option>Option B</option></NativeSelect></label>
            <Button type="button" size="icon" variant="ghost" className="self-end" aria-label="Remove clause effect" onClick={() => updateQuestion(question.id, { clauseEffects: question.clauseEffects.filter((item) => item.id !== effect.id) })}><Trash2 className="size-4" /></Button>
          </div>)}<Button type="button" size="sm" variant="outline" onClick={() => updateQuestion(question.id, { clauseEffects: [...question.clauseEffects, { id: `effect-${Date.now()}`, answer: answerOptions(question)[0] ?? "Any answer", clauseId: "", action: "Include", wording: "Standard", priority: Math.max(0, ...question.clauseEffects.map((effect) => effect.priority)) + 10 }] })}><Plus className="size-4" />Add answer effect</Button></div>}
        </div>
      </article>)}</div>
      {showAdd && <div className="mt-3 flex flex-wrap items-center gap-2 border bg-muted/30 p-3 text-sm"><span className="mr-auto font-medium">Choose an answer type</span>{questionTypes.map((kind) => <Button key={kind} variant="outline" size="sm" onClick={() => addQuestion(kind)}>{kind}</Button>)}</div>}
    </section>

    <section className="mt-8 border-t pt-6" aria-labelledby="template-clauses-heading">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3"><div><h2 id="template-clauses-heading" className="text-base font-semibold">Clauses in this template</h2><p className="mt-1 text-sm text-muted-foreground">Choose approved clauses from the shared library. Edit wording in Clause library.</p></div><Button type="button" variant="outline" size="sm" onClick={() => setShowLibrary(open => !open)}><Plus className="size-4" />Add clauses</Button></div>
      {showLibrary && <div className="mb-4 max-h-[28rem] overflow-auto border p-3"><LibraryClausePicker library={typeLibrary} clauses={libraryDrafts} onUse={addLibraryClause} title={`Approved clauses for ${type}`} /></div>}
      {clauses.length === 0 ? <div className="border border-dashed p-5 text-sm text-muted-foreground">No clauses selected. Add clauses when this template should include them.</div> : <ul className="divide-y border">{clauses.map(rule => { const clause = typeLibrary.find(item => item.id === rule.libraryClauseId); return clause ? <li key={rule.id} className="flex flex-wrap items-center justify-between gap-3 p-3"><div className="min-w-0"><p className="truncate text-sm font-medium">{clause.name}</p><div className="mt-1 flex flex-wrap items-center gap-1.5"><Pill tone="neutral">{clause.placement ?? "General Standard Terms"}</Pill><span className="text-xs text-muted-foreground">{clause.family} · shared clause library · {clause.contractTypes.join(", ")}</span></div></div><div className="flex items-center gap-4"><label className="flex items-center gap-2 text-xs"><input type="checkbox" checked={Boolean(rule.mandatory)} onChange={event => { const mandatory = event.target.checked; setClauses(current => current.map(item => item.id === rule.id ? { ...item, mandatory } : item)); setMessage(""); }} />Mandatory · Buyer cannot remove</label><Button type="button" size="sm" variant="ghost" onClick={() => { setClauses(current => current.filter(item => item.id !== rule.id)); setQuestions(current => current.map(question => ({ ...question, clauseEffects: question.clauseEffects.filter(effect => effect.clauseId !== clause.id) }))); }}>Remove</Button></div></li> : null; })}</ul>}
    </section>

    {message && <p role="status" className={`mt-4 border px-3 py-2 text-sm ${message.toLowerCase().includes("published") || message.includes("copied") ? "border-favorable/30 bg-favorable-soft" : "border-unfavorable/30 bg-unfavorable-soft"}`}>{message}</p>}
    <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t pt-4"><p className="text-xs text-muted-foreground">Review the template scope, questions and selected clauses before publishing.</p><Button onClick={() => { setMessage(""); setPreviewAnswers({}); setPreviewKey(templateKey(template)); setPreviewOpen(true); }}><Eye className="size-4" />Preview</Button></div>

    <Dialog open={previewOpen} onOpenChange={setPreviewOpen}><DialogContent className="max-h-[90vh] max-w-5xl overflow-y-auto"><DialogTitle>Preview buyer experience</DialogTitle><DialogDescription>Switch between this draft and saved {type} templates, then try the questions as a Buyer would see them.</DialogDescription><div className="grid gap-5 lg:grid-cols-[280px_minmax(0,1fr)]"><section aria-label="Choose a template" className="space-y-2"><h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Templates</h3>{previewTemplates.map(({ template: item, current }) => <button key={`${current ? "current" : "saved"}-${templateKey(item)}`} type="button" aria-pressed={templateKey(item) === templateKey(previewTemplate)} onClick={() => { setPreviewKey(templateKey(item)); setPreviewAnswers({}); }} className={`w-full rounded-sm border p-3 text-left ${templateKey(item) === templateKey(previewTemplate) ? "border-primary bg-primary-soft/30" : "hover:bg-muted/50"}`}><span className="flex items-center justify-between gap-2"><span className="text-xs font-semibold">{current ? "Current edit" : "Saved template"}</span><Pill>{item.configured ? `v${item.version}` : "Draft"}</Pill></span><span className="mt-2 block text-xs text-muted-foreground">{templateTitle(type, item)}</span></button>)}</section><section className="min-w-0 border"><header className="border-b bg-muted/20 p-4"><p className="text-xs font-medium text-muted-foreground">Buyer setup · {type}</p><h3 className="mt-1 text-base font-semibold">{templateTitle(type, previewTemplate)}</h3></header><div className="space-y-5 p-4"><div><p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Additional questions</p>{previewTemplate.questions.filter(question => !question.showWhen || (previewAnswers[question.showWhen.questionId] ?? "").split(", ").includes(question.showWhen.answer)).length === 0 && <p className="mt-2 text-sm text-muted-foreground">No additional questions in this template.</p>}{previewTemplate.questions.filter(question => !question.showWhen || (previewAnswers[question.showWhen.questionId] ?? "").split(", ").includes(question.showWhen.answer)).map(question => <div key={question.id} className="mt-3 border-t pt-3"><p className="text-sm font-medium">{question.label}{question.required && <span className="text-unfavorable"> *</span>}</p><div className="mt-2 flex flex-wrap gap-2">{answerOptions(question).map(answer => { const selected = (previewAnswers[question.id] ?? "").split(", ").includes(answer); return <Button key={answer} type="button" size="sm" variant={selected ? "default" : "outline"} aria-pressed={selected} onClick={() => setPreviewAnswers(current => { const before = (current[question.id] ?? "").split(", ").filter(Boolean); const next = question.type === "Checkboxes" ? (selected ? before.filter(value => value !== answer) : [...before, answer]) : [answer]; return { ...current, [question.id]: next.join(", ") }; })}>{answer}</Button>; })}</div></div>)}</div><div className="border-t pt-4"><p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Clauses</p><ul className="mt-2 space-y-2">{previewClauses.map(clause => { const mandatory = previewTemplate.clauses.some(rule => rule.libraryClauseId === clause.id && rule.mandatory); return <li key={clause.id} className="border-b pb-2"><p className="flex items-center gap-2 text-sm font-medium">{clause.name}{mandatory && <Pill>Mandatory</Pill>}</p><p className="mt-1 line-clamp-3 text-xs leading-5 text-muted-foreground">{clause.wording}</p></li>; })}{previewClauses.length === 0 && <li className="text-sm text-muted-foreground">No clauses selected.</li>}</ul></div></div></section></div><div className="flex flex-wrap items-center justify-between gap-3 border-t pt-3">{message && !message.includes("Published") && <p role="alert" className="text-sm text-unfavorable">{message}</p>}<div className="ml-auto flex gap-2"><Button variant="outline" onClick={() => setPreviewOpen(false)}>Back to setup</Button><Button onClick={() => { if (publish()) setPreviewOpen(false); }}><Save className="size-4" />Publish version {version + 1}</Button></div></div></DialogContent></Dialog>
  </div>;
}

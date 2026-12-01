import { useEffect, useMemo, useState } from "react";
import { Check, CircleAlert, Eye, Plus, Save, ShieldCheck, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { PageHeader, Pill } from "@/components/connect/primitives";
import { TreeMultiSelect } from "@/components/connect/TreeMultiSelect";
import { LibraryClausePicker } from "@/components/connect/LibraryClausePicker";
import { useRequests } from "@/components/connect/RequestContext";
import { clauseContent, TEMPLATES, TEMPLATE_CLAUSE_NAMES, type DraftClause, type LibraryClause } from "@/data/contracts";
import { CONTRACT_CATEGORY_GROUPS, CONTRACT_ZONE_GROUPS } from "@/data/contract-setup-options";
import { DEFAULT_LEGAL_TEMPLATE, publishLegalTemplate, readLegalTemplate, type ApplicabilityCondition, type ClauseEffect, type ExtraQuestion, type PublishedLegalTemplate, type TemplateClauseRule } from "@/data/legal-templates";

type Step = "Setup questions" | "Clauses" | "Preview & publish";
const STEPS: Step[] = ["Setup questions", "Clauses", "Preview & publish"];
const input = "h-9 rounded-sm";
const contractTypes = [...new Set(TEMPLATES.map((template) => template.type))];
const questionTypes = ["Yes / no", "Single choice", "Multiple choice", "Text", "Number", "Date"] as const;

function answerOptions(question: ExtraQuestion) {
  if (question.type === "Yes / no") return ["Yes", "No"];
  if (question.type === "Single choice" || question.type === "Multiple choice") return question.options.filter(Boolean);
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
  const [step, setStep] = useState<Step>("Setup questions");
  const [type, setType] = useState("MSA");
  const [template, setTemplate] = useState<PublishedLegalTemplate>(DEFAULT_LEGAL_TEMPLATE);
  const [version, setVersion] = useState(DEFAULT_LEGAL_TEMPLATE.version);
  const [questions, setQuestions] = useState<ExtraQuestion[]>(DEFAULT_LEGAL_TEMPLATE.questions);
  const [clauses, setClauses] = useState<TemplateClauseRule[]>([]);
  const [wordingDrafts, setWordingDrafts] = useState<Record<string, { standard: string; optionA: string; optionB: string }>>({});
  const [message, setMessage] = useState("");
  const [showLibrary, setShowLibrary] = useState(false);
  const [showAdd, setShowAdd] = useState(false);

  const typeLibrary = useMemo(() => library.filter((clause) => clause.status === "Approved" && clause.contractTypes.includes(type)), [library, type]);

  useEffect(() => {
    const current = readLegalTemplate(type);
    const defaultRules = initialClauseRules(type, library);
    setTemplate(current);
    setQuestions(current.questions);
    setClauses(current.configured ? current.clauses : defaultRules);
    setWordingDrafts({});
    setVersion(current.version);
    setMessage("");
    setShowLibrary(false);
  }, [type, library]);

  function updateQuestion(id: string, patch: Partial<ExtraQuestion>) {
    setQuestions((current) => current.map((question) => question.id === id ? { ...question, ...patch } : question));
    setMessage("");
  }

  function addQuestion(kind: ExtraQuestion["type"]) {
    const id = `q-${Date.now()}`;
    const options = ["Single choice", "Multiple choice"].includes(kind) ? ["Option 1", "Option 2"] : [];
    const question: ExtraQuestion = { id, label: "New question", type: kind, required: false, options, effectsEnabled: false, clauseEffects: [] };
    setQuestions((current) => [...current, question]);
    setShowAdd(false);
  }

  function setRule(id: string, patch: Partial<TemplateClauseRule>) {
    setClauses((current) => current.map((rule) => rule.id === id ? { ...rule, ...patch } : rule));
    setMessage("");
  }

  function addLibraryClause(clause: LibraryClause) {
    if (clauses.some((rule) => rule.libraryClauseId === clause.id)) return;
    setClauses((current) => [...current, { id: `template-${clause.id}`, libraryClauseId: clause.id, appliesWhen: { field: "Always" }, priority: current.length + 1 }]);
    setWordingDrafts((current) => ({ ...current, [clause.id]: { standard: clause.standard, optionA: clause.fallbacks[0] ?? "", optionB: clause.fallbacks[1] ?? "" } }));
    setMessage("");
  }

  function wordingFor(clause: LibraryClause) {
    return wordingDrafts[clause.id] ?? { standard: clause.standard, optionA: clause.fallbacks[0] ?? "", optionB: clause.fallbacks[1] ?? "" };
  }

  function updateWording(clause: LibraryClause, patch: Partial<{ standard: string; optionA: string; optionB: string }>) {
    setWordingDrafts((current) => ({ ...current, [clause.id]: { ...(current[clause.id] ?? { standard: clause.standard, optionA: clause.fallbacks[0] ?? "", optionB: clause.fallbacks[1] ?? "" }), ...patch } }));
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

  function conditionField(rule: TemplateClauseRule, field: ApplicabilityCondition["field"]) {
    setRule(rule.id, { appliesWhen: field === "Always" ? { field } : { field, value: "" } });
  }

  function publish() {
    const errors: string[] = [];
    if (questions.some((question) => !question.label.trim())) errors.push("Add a label to every question.");
    if (questions.some((question) => question.showWhen && (!question.showWhen.questionId || !question.showWhen.answer))) errors.push("Complete each conditional question visibility rule.");
    if (questions.some((question) => ["Single choice", "Multiple choice"].includes(question.type) && question.options.filter(Boolean).length < 2)) errors.push("Choice questions need at least two answers.");
    if (questions.some((question) => question.effectsEnabled && question.clauseEffects.some((effect) => !effect.clauseId))) errors.push("Choose a clause for each enabled answer effect, or remove that effect.");
    const effects = questions.flatMap((question) => question.effectsEnabled ? question.clauseEffects.map((effect) => ({ ...effect, questionId: question.id, questionType: question.type })) : []);
    if (effects.some((effect, index) => effects.some((other, otherIndex) => otherIndex > index && effect.clauseId === other.clauseId && effect.priority === other.priority && (effect.action !== other.action || effect.wording !== other.wording) && (effect.questionId !== other.questionId || effect.questionType === "Multiple choice")))) errors.push("Two matching answers have the same priority for a clause. Change their priority or wording before publishing.");
    if (clauses.some((rule) => !typeLibrary.some((clause) => clause.id === rule.libraryClauseId))) errors.push("A selected clause is no longer approved for this contract type. Remove it or choose an approved library clause.");
    if (clauses.some((rule) => rule.appliesWhen.field !== "Always" && !rule.appliesWhen.value)) errors.push("Complete each clause applicability selection.");
    if (clauses.some((rule) => { const clause = library.find((item) => item.id === rule.libraryClauseId); return clause && !wordingFor(clause).standard.trim(); })) errors.push("Every selected clause needs standard wording.");
    if (Object.values(wordingDrafts).some((wording) => wording.optionB.trim() && !wording.optionA.trim())) errors.push("Add Option A before adding Option B.");
    if (errors.length) { setMessage(errors.join(" ")); return; }

    const nextVersion = version + 1;
    for (const rule of clauses) {
      const clause = library.find((item) => item.id === rule.libraryClauseId);
      if (!clause) continue;
      const wording = wordingFor(clause);
      const fallbacks = [wording.optionA, wording.optionB, ...clause.fallbacks.slice(2)].map((value) => value.trim()).filter(Boolean);
      if (wording.standard === clause.standard && JSON.stringify(fallbacks) === JSON.stringify(clause.fallbacks)) continue;
      const content = clauseContent({ ...clause, standard: wording.standard.trim(), fallbacks });
      const publishedClause: LibraryClause = {
        ...clause,
        ...content,
        status: "Approved",
        versions: [...clause.versions, { version: clause.versions.length + 1, note: `Published from ${type} template v${nextVersion}`, content }],
        activity: [`Wording published from ${type} template v${nextVersion}`, ...clause.activity],
      };
      saveClause(publishedClause);
    }

    const next: PublishedLegalTemplate = { ...template, version: nextVersion, configured: true, questions, clauses };
    publishLegalTemplate(type, next);
    setTemplate(next);
    setVersion(nextVersion);
    setMessage(`Version ${nextVersion} published for new ${type} contracts.`);
  }

  const libraryDrafts = selectedDraftClauses(clauses, library);
  return <div className="mx-auto max-w-6xl">
    <PageHeader title="Contract templates" description="Choose where a template applies, configure Buyer questions, then edit approved clause wording." right={<Button variant="outline" onClick={() => setStep("Preview & publish")}><Eye className="size-4" />Preview</Button>} />

    <section className="mb-6 border-b pb-5" aria-labelledby="template-type-heading">
      <div className="mb-3 flex flex-wrap items-end justify-between gap-3">
        <div><h2 id="template-type-heading" className="text-sm font-semibold">Contract type</h2><p className="mt-1 text-xs text-muted-foreground">Choose the template you want to configure.</p></div>
        <span className="text-xs text-muted-foreground">Published version <strong className="text-foreground">v{version}</strong></span>
      </div>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">{contractTypes.map((contractType) => <button key={contractType} type="button" aria-pressed={type === contractType} onClick={() => setType(contractType)} className={`min-h-14 rounded-sm border px-3 py-2 text-left transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${type === contractType ? "border-primary bg-primary-soft/60" : "hover:border-foreground/30 hover:bg-muted"}`}><span className="block text-sm font-semibold">{contractType}</span><span className="mt-0.5 block text-[11px] text-muted-foreground">{TEMPLATES.find((item) => item.type === contractType)?.name}</span></button>)}</div>
    </section>

    <section className="mb-6" aria-labelledby="applicability-heading">
      <div className="mb-3 flex flex-wrap items-end justify-between gap-3"><div><h2 id="applicability-heading" className="text-sm font-semibold">Where this template applies</h2><p className="mt-1 text-xs text-muted-foreground">Use the same category and zone tree as Contract setup. Leave categories empty to apply across all categories.</p></div><Pill>Most specific scope wins</Pill></div>
      <div className="grid gap-3 border bg-muted/20 p-4 sm:grid-cols-2">
        <TreeMultiSelect label="Category & subcategory" emptyLabel="All categories" groups={CONTRACT_CATEGORY_GROUPS} value={template.categories} onApply={(categories) => setTemplate((current) => ({ ...current, categories }))} />
        <TreeMultiSelect label="Zone & country" emptyLabel="Select zones" groups={CONTRACT_ZONE_GROUPS} value={template.zones} onApply={(zones) => setTemplate((current) => ({ ...current, zones }))} />
      </div>
    </section>

    <nav aria-label="Template editor sections" className="mb-5 flex gap-1 overflow-x-auto border-b">{STEPS.map((item, index) => <button type="button" key={item} onClick={() => setStep(item)} aria-current={step === item ? "step" : undefined} className={`whitespace-nowrap border-b-2 px-4 py-3 text-sm ${step === item ? "border-primary font-semibold text-foreground" : "border-transparent text-muted-foreground hover:text-foreground"}`}><span className="mr-2 text-xs tabular-nums">{index + 1}</span>{item}</button>)}</nav>

    {step === "Setup questions" && <section aria-labelledby="questions-heading">
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3"><div><h2 id="questions-heading" className="text-base font-semibold">Buyer setup questions</h2><p className="mt-1 text-sm text-muted-foreground">These are additional questions for this template. Standard fields stay part of Contract setup.</p></div><Button size="sm" onClick={() => setShowAdd((value) => !value)}><Plus className="size-4" />Add question</Button></div>
      {questions.length === 0 && <div className="border border-dashed p-6 text-center"><p className="text-sm font-medium">No additional questions</p><p className="mt-1 text-xs text-muted-foreground">Add a question when a Buyer answer should change this template.</p><Button className="mt-3" size="sm" variant="outline" onClick={() => setShowAdd(true)}><Plus className="size-4" />Add question</Button></div>}
      <div className="space-y-3">{questions.map((question, index) => <article key={question.id} className="border p-4">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3"><div className="flex items-center gap-2"><span className="grid size-6 place-items-center rounded-full bg-muted text-xs font-semibold tabular-nums">{index + 1}</span><span className="text-sm font-semibold">Question</span></div><Button variant="ghost" size="icon" aria-label="Remove question" onClick={() => setQuestions((current) => current.filter((item) => item.id !== question.id))}><Trash2 className="size-4" /></Button></div>
        <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_190px]">
          <label className="grid gap-1 text-xs font-medium">Question shown to Buyer<Input className={input} value={question.label} onChange={(event) => updateQuestion(question.id, { label: event.target.value })} placeholder="Write a clear, specific question" /></label>
          <label className="grid gap-1 text-xs font-medium">Answer type<select className={`${input} border bg-background px-2 text-sm`} value={question.type} onChange={(event) => { const nextType = event.target.value as ExtraQuestion["type"]; updateQuestion(question.id, { type: nextType, options: ["Single choice", "Multiple choice"].includes(nextType) ? question.options.length ? question.options : ["Option 1", "Option 2"] : [], effectsEnabled: false, clauseEffects: [] }); }}>{questionTypes.map((kind) => <option key={kind}>{kind}</option>)}</select></label>
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-x-6 gap-y-3 border-t pt-3">
          <label className="flex items-center gap-2 text-xs"><input type="checkbox" checked={question.required} onChange={(event) => updateQuestion(question.id, { required: event.target.checked })} />Mandatory</label>
          <label className="flex min-w-72 flex-1 items-center gap-2 text-xs"><span className="shrink-0 font-medium">Show question</span><select className="h-8 min-w-0 flex-1 rounded-sm border bg-background px-2" value={question.showWhen ? "conditional" : "always"} onChange={(event) => updateVisibility(question, event.target.value)}><option value="always">Always</option><option value="conditional" disabled={questions.slice(0, index).filter((item) => answerOptions(item).length > 0).length === 0}>When another answer matches</option></select></label>
        </div>
        {question.showWhen && <div className="mt-3 grid gap-3 rounded-sm bg-muted/30 p-3 sm:grid-cols-2"><label className="grid gap-1 text-xs font-medium">Buyer response<select className="h-9 rounded-sm border bg-background px-2" value={question.showWhen.questionId && question.showWhen.answer ? `${question.showWhen.questionId}::${question.showWhen.answer}` : ""} onChange={(event) => { const [questionId, answer] = event.target.value.split("::"); updateQuestion(question.id, { showWhen: { questionId, answer } }); }}><option value="">Choose a prior question and answer</option>{questions.slice(0, index).filter((item) => answerOptions(item).length > 0).flatMap((item) => answerOptions(item).map((answer) => <option key={`${item.id}::${answer}`} value={`${item.id}::${answer}`}>{item.label} · {answer}</option>))}</select></label><p className="self-end text-xs text-muted-foreground">This question appears only when the selected answer matches.</p></div>}
        {(question.type === "Yes / no") && <p className="mt-3 text-xs text-muted-foreground">Buyer answers: <span className="font-medium text-foreground">Yes</span> or <span className="font-medium text-foreground">No</span></p>}
        {["Single choice", "Multiple choice"].includes(question.type) && <div className="mt-3 space-y-2"><p className="text-xs font-medium">Answer options</p>{question.options.map((option, optionIndex) => <div key={`${question.id}-${optionIndex}`} className="flex gap-2"><Input aria-label={`Answer option ${optionIndex + 1}`} className={input} value={option} onChange={(event) => updateQuestion(question.id, { options: question.options.map((current, currentIndex) => currentIndex === optionIndex ? event.target.value : current) })} /><Button type="button" size="icon" variant="ghost" aria-label="Remove answer option" disabled={question.options.length <= 2} onClick={() => updateQuestion(question.id, { options: question.options.filter((_, currentIndex) => currentIndex !== optionIndex) })}><Trash2 className="size-4" /></Button></div>)}<Button type="button" size="sm" variant="outline" onClick={() => updateQuestion(question.id, { options: [...question.options, `Option ${question.options.length + 1}`] })}><Plus className="size-4" />Add answer</Button></div>}
        <div className="mt-4 border-t pt-3">
          <div className="flex flex-wrap items-center justify-between gap-3"><div><h3 className="text-sm font-semibold">Clause effects</h3><p className="mt-0.5 text-xs text-muted-foreground">Select which approved clause changes for each answer.</p></div><Switch checked={question.effectsEnabled} onCheckedChange={(enabled) => updateQuestionEffects(question, enabled)} aria-label={`Enable clause effects for ${question.label}`} /></div>
          {question.effectsEnabled && <div className="mt-3 space-y-2">{question.clauseEffects.length === 0 && <p className="border border-dashed p-3 text-xs text-muted-foreground">Add an answer effect below.</p>}{question.clauseEffects.map((effect) => <div key={effect.id} className="grid gap-2 rounded-sm border bg-background p-3 sm:grid-cols-[130px_120px_minmax(150px,1fr)_110px_72px_auto]">
            <label className="grid gap-1 text-[11px] font-medium">Buyer answers<select className="h-9 rounded-sm border bg-background px-2 text-xs" value={effect.answer} onChange={(event) => updateEffect(question, effect.id, { answer: event.target.value })}>{answerOptions(question).map((answer) => <option key={answer}>{answer}</option>)}</select></label>
            <label className="grid gap-1 text-[11px] font-medium">Action<select className="h-9 rounded-sm border bg-background px-2 text-xs" value={effect.action} onChange={(event) => updateEffect(question, effect.id, { action: event.target.value as ClauseEffect["action"] })}><option>Include</option><option>Remove</option></select></label>
            <label className="grid gap-1 text-[11px] font-medium">Clause<select className="h-9 min-w-0 rounded-sm border bg-background px-2 text-xs" value={effect.clauseId} onChange={(event) => updateEffect(question, effect.id, { clauseId: event.target.value })}><option value="">Choose from this template</option>{clauses.map((rule) => { const clause = typeLibrary.find((item) => item.id === rule.libraryClauseId); return clause ? <option key={clause.id} value={clause.id}>{clause.name}</option> : null; })}</select></label>
            <label className="grid gap-1 text-[11px] font-medium">Wording<select className="h-9 rounded-sm border bg-background px-2 text-xs" value={effect.wording} onChange={(event) => updateEffect(question, effect.id, { wording: event.target.value as ClauseEffect["wording"] })}><option>Standard</option><option>Option A</option><option>Option B</option></select></label>
            <label className="grid gap-1 text-[11px] font-medium">Priority<input aria-label="Answer effect priority" type="number" min={1} className="h-9 rounded-sm border bg-background px-2 text-xs tabular-nums" value={effect.priority} onChange={(event) => updateEffect(question, effect.id, { priority: Number(event.target.value) })} /></label>
            <Button type="button" size="icon" variant="ghost" className="self-end" aria-label="Remove clause effect" onClick={() => updateQuestion(question.id, { clauseEffects: question.clauseEffects.filter((item) => item.id !== effect.id) })}><Trash2 className="size-4" /></Button>
          </div>)}<Button type="button" size="sm" variant="outline" onClick={() => updateQuestion(question.id, { clauseEffects: [...question.clauseEffects, { id: `effect-${Date.now()}`, answer: answerOptions(question)[0] ?? "Any answer", clauseId: "", action: "Include", wording: "Standard", priority: Math.max(0, ...question.clauseEffects.map((effect) => effect.priority)) + 10 }] })}><Plus className="size-4" />Add answer effect</Button></div>}
        </div>
      </article>)}</div>
      {showAdd && <div className="mt-3 flex flex-wrap items-center gap-2 border bg-muted/30 p-3 text-sm"><span className="mr-auto font-medium">Choose an answer type</span>{questionTypes.map((kind) => <Button key={kind} variant="outline" size="sm" onClick={() => addQuestion(kind)}>{kind}</Button>)}</div>}
    </section>}

    {step === "Clauses" && <section aria-labelledby="clauses-heading">
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3"><div><h2 id="clauses-heading" className="text-base font-semibold">Clauses in this template</h2><p className="mt-1 text-sm text-muted-foreground">Wording is edited in the shared clause library, so approved changes also appear in Contract creation.</p></div><Button size="sm" variant="outline" onClick={() => setShowLibrary((open) => !open)}><Plus className="size-4" />Add from clause library</Button></div>
      {showLibrary && <div className="mb-5 max-h-[34rem] overflow-auto border p-3"><LibraryClausePicker library={typeLibrary} clauses={libraryDrafts} onUse={(clause) => addLibraryClause(clause)} title="Approved clauses for this contract type" /></div>}
      {clauses.length === 0 && <div className="border border-dashed p-6 text-center"><p className="text-sm font-medium">No clauses selected</p><p className="mt-1 text-xs text-muted-foreground">Add approved clauses from the shared library.</p><Button className="mt-3" size="sm" variant="outline" onClick={() => setShowLibrary(true)}><Plus className="size-4" />Browse clause library</Button></div>}
      <div className="space-y-3">{clauses.map((rule) => {
        const clause = typeLibrary.find((item) => item.id === rule.libraryClauseId);
        if (!clause) return null;
        const wording = wordingFor(clause);
        const effectReferences = questions.flatMap((question) => question.effectsEnabled ? question.clauseEffects.filter((effect) => effect.clauseId === clause.id).map((effect) => `${question.label} = ${effect.answer}`) : []);
        return <article key={rule.id} className="border p-4">
          <div className="flex flex-wrap items-start justify-between gap-3"><div><h3 className="text-sm font-semibold">{clause.name}</h3><p className="mt-1 text-xs text-muted-foreground">{clause.family} · {clause.owner} · shared library</p></div><Button type="button" size="icon" variant="ghost" aria-label={`Remove ${clause.name} from this template`} onClick={() => { setClauses((current) => current.filter((item) => item.id !== rule.id)); setQuestions((current) => current.map((question) => ({ ...question, clauseEffects: question.clauseEffects.filter((effect) => effect.clauseId !== clause.id) }))); }}><Trash2 className="size-4" /></Button></div>
          <div className="mt-4 grid gap-3 sm:grid-cols-[minmax(0,1fr)_130px]"><label className="grid gap-1 text-xs font-medium">Applies within<select className="h-9 rounded-sm border bg-background px-2 text-sm" value={rule.appliesWhen.field} onChange={(event) => conditionField(rule, event.target.value as ApplicabilityCondition["field"])}><option>Always</option><option>Category</option><option>Zone</option></select></label>{rule.appliesWhen.field === "Category" ? <label className="grid gap-1 text-xs font-medium">Category<select className="h-9 rounded-sm border bg-background px-2 text-sm" value={rule.appliesWhen.value ?? ""} onChange={(event) => setRule(rule.id, { appliesWhen: { ...rule.appliesWhen, value: event.target.value } })}><option value="">Choose category</option>{CONTRACT_CATEGORY_GROUPS.map((group) => <optgroup key={group.id} label={group.label}><option value={`group:${group.id}`}>All {group.label}</option>{group.items.map((item) => <option key={item.id} value={`item:${group.id}:${item.id}`}>{item.label}</option>)}</optgroup>)}</select></label> : rule.appliesWhen.field === "Zone" ? <label className="grid gap-1 text-xs font-medium">Zone<select className="h-9 rounded-sm border bg-background px-2 text-sm" value={rule.appliesWhen.value ?? ""} onChange={(event) => setRule(rule.id, { appliesWhen: { ...rule.appliesWhen, value: event.target.value } })}><option value="">Choose zone</option>{CONTRACT_ZONE_GROUPS.map((group) => <optgroup key={group.id} label={group.label}><option value={`group:${group.id}`}>{group.label}</option>{group.items.map((item) => <option key={item.id} value={`item:${group.id}:${item.id}`}>{item.label}</option>)}</optgroup>)}</select></label> : <label className="grid gap-1 text-xs font-medium">Priority<input type="number" min={1} className="h-9 rounded-sm border bg-background px-2 text-sm tabular-nums" value={rule.priority} onChange={(event) => setRule(rule.id, { priority: Number(event.target.value) })} /></label>}</div>
          {rule.appliesWhen.field !== "Always" && <label className="mt-3 grid max-w-40 gap-1 text-xs font-medium">Priority<input type="number" min={1} className="h-9 rounded-sm border bg-background px-2 text-sm tabular-nums" value={rule.priority} onChange={(event) => setRule(rule.id, { priority: Number(event.target.value) })} /></label>}
          {effectReferences.length > 0 && <p className="mt-3 flex gap-2 border-t pt-3 text-xs"><Check className="size-4 shrink-0 text-favorable" /><span>Question effects: {effectReferences.join("; ")}</span></p>}
          <div className="mt-4 grid gap-3 border-t pt-4">
            <label className="grid gap-1 text-xs font-medium">Standard wording<textarea className="min-h-28 rounded-sm border bg-background p-3 text-sm leading-6" value={wording.standard} onChange={(event) => updateWording(clause, { standard: event.target.value })} /></label>
            <div className="grid gap-3 md:grid-cols-2"><label className="grid gap-1 text-xs font-medium">Option A<textarea className="min-h-24 rounded-sm border bg-background p-3 text-sm leading-6" value={wording.optionA} onChange={(event) => updateWording(clause, { optionA: event.target.value })} placeholder="Optional approved alternative" /></label><label className="grid gap-1 text-xs font-medium">Option B<textarea className="min-h-24 rounded-sm border bg-background p-3 text-sm leading-6" value={wording.optionB} onChange={(event) => updateWording(clause, { optionB: event.target.value })} placeholder="Optional second approved alternative" /></label></div>
          </div>
        </article>;
      })}</div>
      <div className="mt-4 flex gap-2 border p-3 text-xs"><ShieldCheck className="size-4 shrink-0" /><p><strong>Rule precedence:</strong> the most specific category and zone scope wins. Resolve equal-priority conflicts before publishing.</p></div>
    </section>}

    {step === "Preview & publish" && <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_300px]"><section className="border"><div className="flex flex-wrap items-center justify-between gap-2 border-b bg-muted/30 p-4"><div><h2 className="text-base font-semibold">Buyer setup preview</h2><p className="mt-1 text-xs text-muted-foreground">{type} · Draft version {version + 1}</p></div><Pill>Preview</Pill></div><div className="space-y-5 p-5"><div className="grid gap-4 sm:grid-cols-2">{["Supplier", "Legal entity", "Start date", "End date", "Category", "Zone"].map((field) => <label key={field} className="grid gap-1 text-xs font-medium">{field}<Input className={input} placeholder={`Select ${field.toLowerCase()}`} /></label>)}</div>{questions.map((question) => <div key={question.id} className="border-t pt-4"><label className="text-sm font-medium">{question.label}{question.required && <span className="text-unfavorable"> *</span>}</label><p className="mt-1 text-xs text-muted-foreground">{question.type}</p><div className="mt-3 flex flex-wrap gap-2">{answerOptions(question).map((answer) => <Button key={answer} variant="outline" size="sm">{answer}</Button>)}</div></div>)}<div className="border-t pt-4"><h3 className="text-sm font-semibold">Clauses in this template</h3><ul className="mt-2 space-y-2">{clauses.map((rule) => <li key={rule.id} className="flex flex-wrap justify-between gap-x-4 gap-y-1 border-b pb-2 text-xs"><span className="font-medium">{typeLibrary.find((clause) => clause.id === rule.libraryClauseId)?.name}</span><span className="text-muted-foreground">{rule.appliesWhen.field === "Always" ? "Always included" : `${rule.appliesWhen.field}: ${rule.appliesWhen.value}`} · priority {rule.priority}</span></li>)}</ul></div></div></section><aside className="h-fit border p-4"><h3 className="text-sm font-semibold">Ready to publish?</h3><ul className="mt-3 space-y-2 text-xs"><li className="flex gap-2"><Check className="size-4 text-favorable" />Question labels are present</li><li className="flex gap-2"><Check className="size-4 text-favorable" />Clause wording comes from the shared library</li><li className="flex gap-2"><CircleAlert className="size-4 text-primary" />Review overlapping scopes and priorities</li></ul><Button className="mt-5 w-full" onClick={publish}><Save className="size-4" />Publish version {version + 1}</Button><p className="mt-2 text-center text-[11px] text-muted-foreground">New contracts use this version automatically.</p></aside></div>}

    {message && <p role="status" className={`mt-4 border px-3 py-2 text-sm ${message.includes("published") ? "border-favorable/30 bg-favorable-soft" : "border-unfavorable/30 bg-unfavorable-soft"}`}>{message}</p>}
    <div className="mt-6 flex justify-between border-t pt-4"><Button variant="outline" disabled={STEPS.indexOf(step) === 0} onClick={() => setStep(STEPS[Math.max(0, STEPS.indexOf(step) - 1)])}>Back</Button>{step !== "Preview & publish" && <Button onClick={() => setStep(STEPS[STEPS.indexOf(step) + 1])}>Continue</Button>}</div>
  </div>;
}

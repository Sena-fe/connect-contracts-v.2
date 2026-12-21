import { NativeSelect } from "@/components/ui/select";
import { HandshakeLoader } from '@/components/connect/HandshakeLoader';
import { useState } from "react";
import { Link } from "@tanstack/react-router";
import {
  Bell,
  Upload,
  Check,
  RotateCcw,
  AlertTriangle,
  Download,
  MessageSquare,
  Pencil,
  Sparkles,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { SearchSelect } from "@/components/connect/SearchSelect";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Pill } from "@/components/connect/primitives";
import { useRequests } from "@/components/connect/RequestContext";
import {
  DEMO_AS_OF,
  OBLIGATION_TYPES,
  OBLIGATION_FREQUENCIES,
  obligationReminderOffsets,
  obligationErrors,
  saveObligation,
  obligationEvidenceErrors,
  submitObligationEvidence,
  reviewObligationEvidence,
  obligationAction,
  completeObligation,
  setObligationState,
  simulateAI,
  type ObligationRecord,
} from "@/data/contracts";

import { usePersona } from "@/components/connect/PersonaContext";
import { canAct } from "@/lib/personas";
export function ObligationFields({
  value,
  onChange,
  contracts,
  clauses = [],
  users = [],
  locked = false,
}: {
  value: ObligationRecord;
  onChange: (o: ObligationRecord) => void;
  contracts: ObligationRecord["contract"][];
  clauses?: { id: string; name: string }[];
  users?: string[];
  locked?: boolean;
}) {
  const set = (key: keyof ObligationRecord, v: string) => onChange({ ...value, [key]: v, ...(key === 'due' ? { reminders: (value.reminders ?? []).map(reminder => ({ ...reminder, date: v, offsets: obligationReminderOffsets(value.frequency), enabled: true })) } : {}) });
  const recurring = ['Weekly','Monthly','Quarterly'].includes(value.frequency);
  const semiAnnual = value.frequency === 'Semi-annual';
  const setFrequency = (frequency: string) => {
    const recurringNext = ['Weekly','Monthly','Quarterly'].includes(frequency);
    const semi = frequency === 'Semi-annual';
    const { startDate: _oldStartDate, secondDueDate: _oldSecondDueDate, ...baseValue } = value;
    const nextValue = { ...baseValue, frequency, ...(recurringNext || semi ? { startDate: '' } : {}), ...(semi ? { secondDueDate: '' } : {}), due: recurringNext || semi ? '' : (value.due || value.contract.start) };
    const offsets = obligationReminderOffsets(frequency);
    onChange({ ...nextValue, reminders: (value.reminders ?? []).map(reminder => ({ ...reminder, date: nextValue.due || nextValue.startDate || '', offsets, enabled: true })) });
  };
  const setStartDate = (date: string) => {
    const interval = { Weekly: 7 }[value.frequency as 'Weekly'] ?? 0;
    let due = date;
    if (interval && date) { const d = new Date(`${date}T00:00:00Z`); d.setUTCDate(d.getUTCDate()+interval); due = d.toISOString().slice(0,10); }
    else if (date && ['Monthly','Quarterly'].includes(value.frequency)) { const d = new Date(`${date}T00:00:00Z`); const n = value.frequency === 'Monthly' ? 1 : 3; const day = d.getUTCDate(); d.setUTCDate(1); d.setUTCMonth(d.getUTCMonth()+n); d.setUTCDate(Math.min(day,new Date(Date.UTC(d.getUTCFullYear(),d.getUTCMonth()+1,0)).getUTCDate())); due = d.toISOString().slice(0,10); }
    onChange({ ...value, startDate: date, due, reminders: (value.reminders ?? []).map(reminder => ({ ...reminder, date: due, offsets: obligationReminderOffsets(value.frequency), enabled: true })) });
  };
  const setSourceClause = (name: string) => {
    const clauseName = name.toLowerCase();
    const inheritedType = /rebate/.test(clauseName) ? 'Rebate'
      : /payment|invoice/.test(clauseName) ? 'Payment'
        : /insurance/.test(clauseName) ? 'Insurance certificate'
          : /security|cyber/.test(clauseName) ? 'Security'
            : /data|privacy|dpa/.test(clauseName) ? 'Data'
              : /sla|service level/.test(clauseName) ? 'SLA report'
                : /audit/.test(clauseName) ? 'Audit'
                  : /price/.test(clauseName) ? 'Price review'
                    : /access/.test(clauseName) ? 'Access review'
                      : /quality/.test(clauseName) ? 'Quality'
                        : /confidentiality|nda/.test(clauseName) ? 'Confidentiality'
                          : /deliverable|scope/.test(clauseName) ? 'Deliverable'
                            : '';
    onChange({ ...value, clauseRef: name, ...(inheritedType ? { type: inheritedType } : {}) });
  };
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <label className="text-sm sm:col-span-2">
        Agreement
        <NativeSelect
          aria-label="Agreement"
          className="mt-1 h-10 w-full rounded-sm border bg-background px-3"
          value={value.contract.id}
          disabled={locked}
          onChange={(e) => {
            const contract = contracts.find((c) => c.id === e.target.value);
            if (contract) onChange({ ...value, contract });
          }}
        >
          {contracts.map((c) => (
            <option key={c.id} value={c.id}>
              {c.id} · {c.title}
            </option>
          ))}
        </NativeSelect>
      </label>
      <label className="text-sm sm:col-span-2">
        Commitment description
        <Textarea
          aria-label="Commitment description"
          value={value.detail}
          placeholder="Describe what must happen, what evidence is expected and when it is due."
          onChange={(e) => set("detail", e.target.value)}
        />
      </label>
      {(["type", "frequency", "party", "priority"] as const).map((key) => (
        <label key={key} className="text-sm capitalize">
          {key === "party" ? "Responsible party" : key}
          <NativeSelect
            aria-label={key === "party" ? "Responsible party" : key}
            className="mt-1 h-10 w-full rounded-sm border bg-background px-3"
            value={value[key]}
            onChange={(e) => key === 'frequency' ? setFrequency(e.target.value) : set(key, e.target.value)}
          >
            {(key === "type"
              ? OBLIGATION_TYPES
              : key === "frequency"
                ? OBLIGATION_FREQUENCIES
                : key === "party"
                  ? ["Buyer", "Supplier"]
                  : ["Normal", "High", "Critical"]
            ).map((v) => (
              <option key={v}>{v}</option>
            ))}
          </NativeSelect>
          {key === 'frequency' && <span className="mt-1 block text-xs text-muted-foreground">One-time commitments use a single due date. Milestone is a dated deliverable type, not a repeat schedule.</span>}
        </label>
      ))}
      {(
        [
          ["clauseRef", "Source clause"],
        ] as const
      ).map(([key, label]) => (
        <label className="text-sm" key={key}>
          {label}
          <NativeSelect
            aria-label={label}
            className="mt-1 h-10 w-full rounded-sm border bg-background px-3"
            value={value[key]}
            onChange={(e) => setSourceClause(e.target.value)}
          >
            <option value="">No clause linked</option>
            {value.clauseRef && !clauses.some(clause => clause.name === value.clauseRef) && <option value={value.clauseRef}>{value.clauseRef}</option>}
            {clauses.map(clause => <option key={clause.id} value={clause.name}>{clause.name}</option>)}
          </NativeSelect>
          <span className="mt-1 block text-xs text-muted-foreground">An obligation can be tracked without linking it to a contract clause.</span>
        </label>
      ))}
      <label className="text-sm">
        Accountable owner
        <SearchSelect
          ariaLabel="Accountable owner"
          placeholder="Search users by name"
          emptyLabel="Choose a user"
          value={value.owner}
          options={users}
          onChange={owner => onChange({ ...value, owner, reviewer: owner, ...(value.reminders ? { reminders: value.reminders.map(reminder => ({ ...reminder, recipients: reminder.recipients.length ? reminder.recipients : [owner].filter(Boolean) })) } : {}) })}
          className="mt-1 w-full"
        />
      </label>
      {recurring ? <label className="text-sm">
        Start date
        <Input aria-label="Start date" className="mt-1" type="date" value={value.startDate ?? ''} onChange={(e) => setStartDate(e.target.value)} />
        <span className="mt-1 block text-xs text-muted-foreground">The first due date is one {value.frequency === 'Weekly' ? 'week' : value.frequency === 'Monthly' ? 'month' : 'quarter'} after this date. It repeats until the agreement ends.</span>
      </label> : semiAnnual ? <>
        <label className="text-sm">First due date<Input aria-label="First due date" className="mt-1" type="date" value={value.startDate ?? ''} onChange={(e) => onChange({ ...value, startDate:e.target.value, due:e.target.value, reminders:(value.reminders ?? []).map(reminder => ({...reminder,date:e.target.value,offsets:obligationReminderOffsets(value.frequency),enabled:true})) })} /></label>
        <label className="text-sm">Second due date<Input aria-label="Second due date" className="mt-1" type="date" value={value.secondDueDate ?? ''} onChange={(e) => set('secondDueDate',e.target.value)} /><span className="mt-1 block text-xs text-muted-foreground">These two dates repeat each year until the agreement ends.</span></label>
      </> : <label className="text-sm">
        Due date
        <Input aria-label="Due date" className="mt-1" type="date" value={value.due} onChange={(e) => set("due", e.target.value)} />
      </label>}
    </div>
  );
}
function download(name: string, text: string, dataUrl = "") {
  const url = dataUrl || URL.createObjectURL(new Blob([text], { type: "text/plain" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  if (!dataUrl) URL.revokeObjectURL(url);
}

export function ObligationDetailWorkspace({ id }: { id: string }) {
  const { obligations, saveTrackedObligation, deleteTrackedObligation } = useRequests();
  const o = obligations.find((r) => r.id === id);
  const { persona } = usePersona();
  const manage = canAct(persona, "obligation.complete");
  const canSubmit = canAct(persona, "obligation.submitEvidence");
  const [tab, setTab] = useState("overview");
  const [note, setNote] = useState("");
  const [summary, setSummary] = useState("");
  const [file, setFile] = useState({ name: "", size: 0, dataUrl: "" });
  const [reading, setReading] = useState(false);
  const [edit, setEdit] = useState<ObligationRecord | null>(null);
  const [reason, setReason] = useState("");
  const [errors, setErrors] = useState<string[]>([]);
  const [message, setMessage] = useState("");
  const [analysis, setAnalysis] = useState("");
  const [busy, setBusy] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  if (!o) return <p>Obligation not found.</p>;
  function commit(next: ObligationRecord, success: string) {
    if (next === o) {
      setErrors(["This action is unavailable. Enter a note and check the review status."]);
      return;
    }
    saveTrackedObligation(next);
    setErrors([]);
    setMessage(success);
    setNote("");
  }
  return (
    <>
      <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="text-xs text-muted-foreground">
            {o.id} · {o.type} · {o.priority} priority
          </div>
          <h2 className="mt-1 text-lg font-semibold">{o.detail}</h2>
        </div>
        <Pill
          tone={
            o.status === "Done" ? "favorable" : o.status === "Overdue" ? "unfavorable" : "primary"
          }
        >
          {o.status}
        </Pill>
      </div>
      <div className="mb-5 flex flex-wrap gap-2">
        {manage && <Button
          variant="outline"
          size="sm"
          disabled={!!o.completed || !!o.cancelledAt}
          onClick={() => {
            setEdit(o);
            setReason("");
            setErrors([]);
          }}
        >
          <Pencil className="size-4" />
          Edit tracking
        </Button>}
        {manage && !o.completed && !o.cancelledAt && <Button variant="primary" size="sm" onClick={() => saveTrackedObligation(completeObligation(o))}><Check className="size-4"/>Mark as done</Button>}
        {manage && !o.completed && !o.cancelledAt && <Button variant="outline" size="sm" onClick={() => saveTrackedObligation(setObligationState(o, o.pausedAt ? 'resume' : 'pause', o.pausedAt ? 'Resumed by accountable owner' : 'Paused by accountable owner'))}>{o.pausedAt ? 'Resume' : 'Pause'}</Button>}
        {manage && !o.completed && !o.cancelledAt && <Button variant="outline" size="sm" onClick={() => saveTrackedObligation(setObligationState(o, 'cancel', 'Cancelled by accountable owner'))}>Cancel series</Button>}
        {manage && <Button variant="outline" size="sm" onClick={() => setConfirmDelete(true)}>Delete</Button>}
        <Button
          variant="outline"
          size="sm"
          onClick={() =>
            download(
              `${o.id}-audit.txt`,
              `${o.id} · ${o.detail}\n${o.contract.title}\nDue: ${o.due}\nStatus: ${o.status}\n\n${o.revisions.map((r) => `Evidence v${r.version} · ${r.summary} · ${r.decision} · ${r.reviewNote}`).join("\n")}\n\n${o.events.map((e) => `#${e.sequence} · ${e.at} · ${e.actor} · ${e.action} · ${e.note}`).join("\n")}`,
            )
          }
        >
          <Download className="size-4" />
          Export record
        </Button>
      </div>
      <Tabs value={tab} onValueChange={setTab}>
        <TabsList className="mb-5 flex h-auto flex-wrap justify-start">
          <TabsTrigger value="overview">Commitment</TabsTrigger>
          <TabsTrigger value="evidence">Evidence & review</TabsTrigger>
          <TabsTrigger value="actions">Follow-up</TabsTrigger>
          <TabsTrigger value="history">History ({o.events.length})</TabsTrigger>
        </TabsList>
        <TabsContent value="overview">
          <dl className="grid grid-cols-2 gap-5 text-sm">
            {[
              ["Agreement", o.contract.title],
              ["Supplier", o.contract.supplier],
              ["Source clause", o.clauseRef || "Not linked to a clause"],
              ["Accountable owner", o.owner],
              ["Evidence reviewer", o.reviewer],
              ["Responsible party", o.party],
              ["Frequency", o.frequency],
              ["Start date", o.startDate || "Not set"],
              ["Original due date", o.originalDue],
              ["Current due date", o.due],
              ["Second annual due date", o.secondDueDate || "Not applicable"],
              ["Completed", o.completed ?? "Not completed"],
              ["Evidence status", o.review],
              ["Reporting date", DEMO_AS_OF],
            ].map(([k, v]) => (
              <div key={k}>
                <dt className="text-xs text-muted-foreground">{k}</dt>
                <dd className="mt-1 break-words">{v}</dd>
              </div>
            ))}
          </dl>
          <Button asChild variant="link" className="mt-5 px-0">
            <Link to="/repository/$id" params={{ id: o.contract.id }}>
              Open agreement {o.contract.id}
            </Link>
          </Button>
          <div className="mt-5 border-t pt-4">
            <Button
              variant="outline"
              disabled={busy}
              onClick={async () => {
                setBusy(true);
                try {
                  setAnalysis(
                    await simulateAI(
                      `${o.id}: ${o.detail}, source ${o.clauseRef}. ${o.status}, due ${o.due}, owner ${o.owner}, evidence ${o.review}. ${o.status === "Overdue" ? "Follow up with the accountable owner and review outstanding evidence." : "Monitor the due date and require reviewer acceptance before completion."}`,
                    ),
                  );
                } finally {
                  setBusy(false);
                }
              }}
            >
              {busy?<HandshakeLoader size="sm" />:<Sparkles className="size-4"/>}
              {busy ? "Reviewing…" : "Review with Connect · simulated"}
            </Button>
            {analysis && <p className="mt-3 text-sm">{analysis}</p>}
          </div>
        </TabsContent>
        <TabsContent value="evidence">
          <Pill>{o.review}</Pill>
          {canSubmit && !o.completed && o.review !== "In review" && (
            <div className="mt-4 space-y-4">
              <label className="block text-sm">
                Evidence summary
                <Textarea
                  aria-label="Evidence summary"
                  value={summary}
                  onChange={(e) => setSummary(e.target.value)}
                />
              </label>
              <label className="block text-sm">
                Supporting file
                <Input
                  aria-label="Supporting file"
                  type="file"
                  accept=".pdf,.docx,.xlsx,.txt,.csv"
                  onChange={async (e) => {
                    const f = e.target.files?.[0];
                    if (!f) {
                      setFile({ name: "", size: 0, dataUrl: "" });
                      return;
                    }
                    const issues = obligationEvidenceErrors({
                      summary: "Attachment",
                      name: f.name,
                      size: f.size,
                    });
                    if (issues.length) {
                      setErrors(issues);
                      e.target.value = "";
                      return;
                    }
                    setReading(true);
                    const reader = new FileReader();
                    reader.onload = () => {
                      setFile({
                        name: f.name,
                        size: f.size,
                        dataUrl: typeof reader.result === "string" ? reader.result : "",
                      });
                      setReading(false);
                    };
                    reader.onerror = () => {
                      setErrors(["The file could not be read."]);
                      setReading(false);
                    };
                    reader.readAsDataURL(f);
                  }}
                />
              </label>
              <Button
                disabled={reading}
                onClick={() => {
                  const issues = obligationEvidenceErrors({ summary, ...file });
                  if (issues.length) {
                    setErrors(issues);
                    return;
                  }
                  commit(
                    submitObligationEvidence(o, { summary, ...file }),
                    "Evidence submitted for review.",
                  );
                  setSummary("");
                  setFile({ name: "", size: 0, dataUrl: "" });
                }}
              >
                <Upload className="size-4" />
                Submit evidence
              </Button>
            </div>
          )}
          {o.review === "In review" && !manage && <p className="mt-4 text-sm text-muted-foreground">Evidence sent for review by {o.reviewer}.</p>}
          {o.review === "In review" && manage && (
            <div className="mt-4 space-y-3">
              <p className="text-sm">Reviewer: {o.reviewer}</p>
              <label className="block text-sm">
                Review note
                <Textarea
                  aria-label="Review note"
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                />
              </label>
              <div className="flex flex-wrap gap-2">
                <Button
                  onClick={() =>
                    commit(
                      reviewObligationEvidence(o, "accept", note),
                      "Evidence accepted; obligation completed.",
                    )
                  }
                >
                  <Check className="size-4" />
                  Accept evidence · simulated
                </Button>
                <Button
                  variant="outline"
                  onClick={() =>
                    commit(
                      reviewObligationEvidence(o, "changes", note),
                      "Changes requested from the responsible party.",
                    )
                  }
                >
                  <RotateCcw className="size-4" />
                  Request changes
                </Button>
              </div>
            </div>
          )}
          <h3 className="mb-2 mt-6 font-semibold">Evidence revisions</h3>
          {!o.revisions.length && (
            <p className="text-sm text-muted-foreground">No evidence submitted.</p>
          )}
          {[...o.revisions].reverse().map((r) => (
            <article className="border-t py-4" key={r.version}>
              <div className="flex flex-wrap justify-between gap-2 text-sm">
                <b>
                  v{r.version} · {r.at}
                </b>
                <Pill>{r.decision}</Pill>
              </div>
              <p className="mt-2 text-sm whitespace-pre-wrap">{r.summary}</p>
              {r.reviewNote && (
                <p className="mt-2 text-xs text-muted-foreground">Review: {r.reviewNote}</p>
              )}
              {r.name && (
                <Button
                  variant="link"
                  className="mt-2 px-0"
                  onClick={() => download(r.name, r.summary, r.dataUrl)}
                >
                  <Download className="size-4" />
                  {r.name}
                </Button>
              )}
            </article>
          ))}
        </TabsContent>
        <TabsContent value="actions">
          <label className="block text-sm">
            Follow-up note
            <Textarea
              aria-label="Follow-up note"
              value={note}
              onChange={(e) => setNote(e.target.value)}
            />
          </label>
          <div className="mt-4 flex flex-wrap gap-2">
            {manage && <><Button
              variant="outline"
              disabled={!!o.completed}
              onClick={() =>
                commit(obligationAction(o, "remind", note), "Reminder recorded; no email was sent.")
              }
            >
              <Bell className="size-4" />
              Simulate reminder
            </Button>
            <Button
              variant="outline"
              disabled={!!o.completed}
              onClick={() =>
                commit(
                  obligationAction(o, "escalate", note),
                  "Escalation recorded; no message was sent.",
                )
              }
            >
              <AlertTriangle className="size-4" />
              Simulate escalation
            </Button></>}
            <Button
              variant="outline"
              onClick={() => commit(obligationAction(o, "comment", note), "Comment saved.")}
            >
              <MessageSquare className="size-4" />
              Add comment
            </Button>
            {manage && <Button
              variant="outline"
              disabled={!o.completed}
              onClick={() =>
                commit(
                  obligationAction(o, "reopen", note),
                  "Obligation reopened; evidence history retained.",
                )
              }
            >
              <RotateCcw className="size-4" />
              Reopen
            </Button>}
          </div>
          {manage && o.completed && o.frequency !== 'One-time' && <p className="mt-6 border-t pt-4 text-sm text-muted-foreground">{obligations.find(record => record.parentId === o.id) ? `The next occurrence is scheduled for ${obligations.find(record => record.parentId === o.id)?.due}.` : 'The recurring series has ended with this agreement term.'}</p>}
        </TabsContent>
        <TabsContent value="history">
          {o.events.map((e) => (
            <div className="border-b py-3" key={e.sequence}>
              <div className="text-sm font-medium">
                #{e.sequence} · {e.action}
              </div>
              <div className="text-xs text-muted-foreground">
                {e.at} · {e.actor}
              </div>
              <p className="mt-1 whitespace-pre-wrap text-sm">{e.note}</p>
            </div>
          ))}
        </TabsContent>
      </Tabs>
      {errors.length > 0 && (
        <div role="alert" className="mt-4 text-sm text-unfavorable">
          {errors.join(" ")}
        </div>
      )}
      {message && (
        <p role="status" className="mt-4 text-sm text-favorable">
          {message}
        </p>
      )}
      <Dialog
        open={!!edit}
        onOpenChange={(open) => {
          if (!open) setEdit(null);
        }}
      >
        <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-2xl">
          <DialogTitle>Edit obligation tracking</DialogTitle>
          <DialogDescription>{o.id} · Executed terms remain unchanged.</DialogDescription>
          {edit && (
            <>
              <ObligationFields value={edit} onChange={setEdit} contracts={[o.contract]} locked />
              <label className="text-sm">
                Change reason
                <Textarea
                  aria-label="Change reason"
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                />
              </label>
              {errors.length > 0 && (
                <p role="alert" className="text-sm text-unfavorable">
                  {errors.join(" ")}
                </p>
              )}
              <Button
                onClick={() => {
                  const issues = obligationErrors(edit);
                  const saved = saveObligation(edit, o, reason);
                  if (!saved) {
                    setErrors(
                      issues.length ? issues : ["Enter a reason for changing the due date."],
                    );
                    return;
                  }
                  commit(saved, "Tracking updated.");
                  setEdit(null);
                }}
              >
                Save tracking
              </Button>
            </>
          )}
        </DialogContent>
      </Dialog>
      <Dialog open={confirmDelete} onOpenChange={setConfirmDelete}>
        <DialogContent>
          <DialogTitle>Delete this obligation?</DialogTitle>
          <DialogDescription>This removes the obligation, its history and any future occurrences in its series. It does not change the signed contract.</DialogDescription>
          <div className="mt-4 flex justify-end gap-2"><Button variant="outline" onClick={() => setConfirmDelete(false)}>Keep obligation</Button><Button variant="destructive" onClick={() => { deleteTrackedObligation(o.id); setConfirmDelete(false); }}>Delete obligation</Button></div>
        </DialogContent>
      </Dialog>
    </>
  );
}

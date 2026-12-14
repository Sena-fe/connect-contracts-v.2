import { NativeSelect } from "@/components/ui/select";
import { HandshakeLoader } from '@/components/connect/HandshakeLoader';
import { useRef, useState } from "react";
import { Sparkles, Square, Download } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { lifecycleSchema, type LifecycleInput } from "@/lib/lifecycle-review";

const empty: LifecycleInput = { title: "", status: "Active", startDate: "", endDate: "", renewal: "Unknown", noticeDays: 60, renewalMonths: 12, noticeSent: "Unknown", decision: "Undecided", owner: "", notes: "" };
export function LifecycleReviewWorkspace() {
  const [input, setInput] = useState<LifecycleInput>(empty);
  const [text, setText] = useState("");
  const [reasoning, setReasoning] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [complete, setComplete] = useState(false);
  const [asOf, setAsOf] = useState("");
  const abort = useRef<AbortController | null>(null);
  const update = <K extends keyof LifecycleInput>(key: K, value: LifecycleInput[K]) => { setInput((v) => ({ ...v, [key]: value })); setComplete(false); };
  async function analyze() {
    const valid = lifecycleSchema.safeParse(input);
    if (!valid.success) { setError(valid.error.issues[0]?.message ?? "Check the contract fields."); return; }
    setBusy(true); setError(""); setText(""); setReasoning(""); setComplete(false);
    const controller = new AbortController(); abort.current = controller;
    try {
      const response = await fetch("/api/lifecycle-review", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(valid.data), signal: controller.signal });
      if (!response.ok) { const failure = await response.json() as { message?: string }; throw new Error(failure.message ?? `AI review failed (${response.status}).`); }
      if (!response.body) throw new Error("No review stream received.");
      const reader = response.body.getReader(); const decoder = new TextDecoder(); let buffer = ""; let ended = false;
      const process = (line: string) => {
        if (!line.trim()) return;
        const event = JSON.parse(line) as { type: string; text?: string; message?: string; asOf?: string };
        if (event.type === "text") setText((v) => v + (event.text ?? ""));
        if (event.type === "reasoning") setReasoning((v) => v + (event.text ?? ""));
        if (event.type === "error") throw new Error(event.message ?? "AI review failed.");
        if (event.type === "done") { ended = true; setComplete(true); setAsOf(event.asOf ?? ""); }
      };
      while (true) { const chunk = await reader.read(); buffer += decoder.decode(chunk.value, { stream: !chunk.done }); const lines = buffer.split("\n"); buffer = lines.pop() ?? ""; lines.forEach(process); if (chunk.done) break; }
      process(buffer); if (!ended) throw new Error("Review ended before completion. Partial results are not final.");
    } catch (e) { setError(controller.signal.aborted ? "Review stopped. Partial results are not final." : e instanceof Error ? e.message : "Unable to complete AI review."); }
    finally { setBusy(false); abort.current = null; }
  }
  function download() { const url = URL.createObjectURL(new Blob([`CONNECT CONTRACTS · Lifecycle review\nAs of ${asOf}\n${JSON.stringify(input, null, 2)}\n\n${text}`], { type: "text/plain" })); const a = document.createElement("a"); a.href = url; a.download = "contract-lifecycle-review.txt"; a.click(); URL.revokeObjectURL(url); }
  const options = { status: ["Draft", "In negotiation", "Awaiting approval", "Awaiting signature", "Active", "Expired", "Terminated"], renewal: ["Automatic", "Manual", "None", "Unknown"], noticeSent: ["Not sent", "Sent", "Unknown"], decision: ["Undecided", "Renew", "Renegotiate", "Exit"] };
  const select = (key: keyof typeof options, label: string) => <label className="grid gap-1.5 text-sm">{label}<NativeSelect aria-label={label} disabled={busy} className="h-9 w-full rounded-sm border bg-background px-3 text-sm" value={input[key]} onChange={(e) => update(key, e.target.value as LifecycleInput[typeof key])}>{options[key].map((o) => <option key={o}>{o}</option>)}</NativeSelect></label>;
  return <div className="grid min-w-0 gap-8 xl:grid-cols-2">
    <section className="min-w-0"><h2 className="mb-5 font-semibold">Contract lifecycle review</h2>
      <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); void analyze(); }}>
        <label className="grid gap-1.5 text-sm">Contract name<Input required maxLength={160} disabled={busy} value={input.title} onChange={(e) => update("title", e.target.value)} /></label>
        <div className="grid gap-4 sm:grid-cols-2">
          {select("status", "Contract status")}
          <label className="grid gap-1.5 text-sm">Contract owner<Input disabled={busy} maxLength={120} value={input.owner} onChange={(e) => update("owner", e.target.value)} /></label>
          <label className="grid gap-1.5 text-sm">Start date<Input type="date" required disabled={busy} value={input.startDate} onChange={(e) => update("startDate", e.target.value)} /></label>
          <label className="grid gap-1.5 text-sm">End date<Input type="date" required disabled={busy} value={input.endDate} onChange={(e) => update("endDate", e.target.value)} /></label>
          {select("renewal", "Renewal mechanism")}{select("decision", "Renewal decision")}
          <label className="grid gap-1.5 text-sm">Notice period · calendar days<Input type="number" min={0} max={730} required disabled={busy} value={input.noticeDays} onChange={(e) => update("noticeDays", Number(e.target.value))} /></label>
          <label className="grid gap-1.5 text-sm">Renewal term · months<Input type="number" min={0} max={120} required disabled={busy} value={input.renewalMonths} onChange={(e) => update("renewalMonths", Number(e.target.value))} /></label>
          {select("noticeSent", "Renewal / exit notice")}
        </div>
        <label className="grid gap-1.5 text-sm">Renewal details & continuity concerns<Textarea disabled={busy} rows={4} maxLength={2000} value={input.notes} onChange={(e) => update("notes", e.target.value)} /></label>
        <p className="text-xs text-muted-foreground">AI-powered advisory review · No contract changes or notices · Workspace AI credits apply</p>
        <div className="flex flex-wrap gap-2"><Button type="submit" disabled={busy}>{busy?<HandshakeLoader size="sm" />:<Sparkles className="size-4"/>}{busy ? "Reviewing lifecycle…" : "Analyze lifecycle risks"}</Button>{busy && <Button type="button" variant="outline" onClick={() => abort.current?.abort()}><Square className="size-4" />Stop review</Button>}</div>
      </form>{error && <p role="alert" className="mt-4 break-words text-sm text-unfavorable">{error}</p>}
    </section>
    <section className="min-w-0 border-t pt-5 xl:border-l xl:border-t-0 xl:pl-8 xl:pt-0" aria-label="Lifecycle assessment">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-2"><h2 className="font-semibold">Risks & recommended actions</h2>{complete && <Button size="sm" variant="outline" onClick={download}><Download className="size-4" />Download review</Button>}</div>
      {busy && <p role="status" className="mb-4 text-sm text-muted-foreground">{text ? "Preparing recommendations…" : "Reviewing dates and renewal details…"}</p>}
      {reasoning && <details className="mb-4 text-xs text-muted-foreground"><summary className="cursor-pointer">Review notes</summary><p className="mt-2 whitespace-pre-wrap break-words leading-5">{reasoning}</p></details>}
      {text ? <><p className="whitespace-pre-wrap break-words text-sm leading-7">{text}</p><p className="mt-4 text-xs text-muted-foreground">{complete ? `Completed · As of ${asOf}` : busy ? "In progress" : "Incomplete or inputs changed · Run a fresh review"}</p></> : !busy && <p className="text-sm text-muted-foreground">No lifecycle assessment yet.</p>}
    </section>
  </div>;
}
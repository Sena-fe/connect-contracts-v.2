import { HandshakeLoader } from '@/components/connect/HandshakeLoader';
import { useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";
import { Maximize2, Minimize2, Plus, Send, X } from "lucide-react";
import { ASK_ANSWERS, simulateAI } from "@/data/contracts";
import { cn } from "@/lib/utils";
import { usePersona } from "@/components/connect/PersonaContext";
import { SUPPLIER_ORG, type Persona } from "@/lib/personas";
import chatIconAsset from "@/assets/connect-chat-icon.png.asset.json";
import chatPillAsset from "@/assets/connect-chat-pill.png.asset.json";

/* Demo buyer's first name — the session-only demo has no sign-in to read it from. */
const BUYER_NAME = "Luca";

type Msg = { me: boolean; text: string; title?: string };

const GREETING: Msg = {
  me: false,
  title: `Hi, ${BUYER_NAME}!`,
  text: "I'm Stellar. Your corporate AI teammate. What are we going to do today?",
};

const PERSONA_QUICK: Record<Exclude<Persona, "Buyer">, Record<string, string>> = {
  Legal: {
    "Which drafts are waiting on Legal?": "Open Create → Draft and pick drafts at the Legal validation step. You can propose changes and send them back to Procurement, or validate them.",
    "Which supplier review changes need Legal?": "Open the contract’s Supplier Review and assess any clause wording that falls outside Legal’s approved template or fallbacks.",
    "Which clauses are in review?": "Open Clauses and filter by In review to approve or return library changes.",
  },
  Ops: {
    "Which obligations are overdue?": "Open Contracts → Obligations and filter by Overdue to follow up with owners and review evidence.",
    "Which price sheets expire soon?": "Open Contracts → Price Sheet and sort by due date. Upload a CSV to refresh the prices.",
    "Which renewal notices are close?": "Open Contracts → Renewals and filter by Next 30 days.",
  },
  Supplier: {
    [`What does ${SUPPLIER_ORG} need to sign?`]: "Open Sign to see packets waiting for your signature.",
    "Which redlines are waiting for our response?": "Open Negotiate and pick rounds marked Awaiting supplier.",
    "Which obligations need our evidence?": "Open Obligations and upload evidence for open items; the buyer reviews it.",
  },
};

export function AskConnect() {
  const { persona } = usePersona();
  const answers: Record<string, string> = persona === "Buyer" ? ASK_ANSWERS : PERSONA_QUICK[persona];
  const QUICK = Object.keys(answers);
  const [open, setOpen] = useState(false);
  const [wide, setWide] = useState(false);
  const [msgs, setMsgs] = useState<Msg[]>([GREETING]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const bodyRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const el = bodyRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [msgs, busy, wide]);

  useEffect(() => {
    const show = () => setOpen(true);
    window.addEventListener("open-ask-connect", show);
    return () => window.removeEventListener("open-ask-connect", show);
  }, []);

  useEffect(() => {
    if (!open) return;
    inputRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  const ask = async (q: string) => {
    const text = q.trim();
    if (!text || busy) return;
    setMsgs((m) => [...m, { me: true, text }]);
    setInput("");
    setBusy(true);
    const answer = await simulateAI(
      answers[text] ??
        "Based on 40 contracts in the repository: I found 6 relevant matches. Open the Repository with the filters I applied to review them.",
    );
    setMsgs((m) => [...m, { me: false, text: answer }]);
    setBusy(false);
  };

  const reset = () => {
    setMsgs([GREETING]);
    setInput("");
    setBusy(false);
    inputRef.current?.focus();
  };

  return (
    <>
      <button
        onClick={() => setOpen((v) => !v)}
        aria-label="Chat with stellar"
        aria-expanded={open}
        className={`group fixed bottom-6 right-6 z-50 h-[76px] w-14 outline-none transition-[width] duration-200 ease-out focus-visible:ring-2 focus-visible:ring-ring ${open ? "" : "hover:w-[252px] focus-visible:w-[252px]"}`}
      >
        <span
          className={`absolute bottom-1/2 right-0 flex h-14 w-14 translate-y-1/2 items-center justify-center rounded-full shadow-xl transition-opacity duration-150 ${open ? "bg-stellar-ink" : "group-hover:opacity-0 group-focus-visible:opacity-0"}`}
        >
          {open ? (
            <X className="h-6 w-6 text-stellar-ink-foreground" />
          ) : (
            <img src={chatIconAsset.url} alt="" className="h-full w-full rounded-full" />
          )}
        </span>
        {!open && (
          <img
            src={chatPillAsset.url}
            alt=""
            className="pointer-events-none absolute bottom-0 right-0 h-[76px] w-[252px] opacity-0 transition-opacity duration-150 group-hover:opacity-100 group-focus-visible:opacity-100"
          />
        )}
      </button>

      {open && (
        <section
          aria-label="Chat with stellar"
          className={cn(
            "fixed bottom-[112px] right-6 z-50 flex flex-col rounded-[28px] bg-stellar-ink p-[10px] shadow-[0_36px_90px_-24px_oklch(0.15_0.05_290/0.75)]",
            wide
              ? "h-[calc(100vh-160px)] max-h-[840px] w-[min(760px,calc(100vw-48px))]"
              : "h-[560px] w-[380px]",
          )}
        >
          <div className="stellar-body flex min-h-0 flex-1 flex-col overflow-hidden rounded-[20px]">
            <header className="flex items-center gap-3 px-4 pb-3 pt-4">
              <img src={chatIconAsset.url} alt="" className="h-9 w-9 shrink-0 rounded-full" />
              <h2 className="min-w-0 flex-1 truncate text-[15px] font-bold tracking-tight text-stellar-ink">
                Chat with stellar
              </h2>
              <div className="flex shrink-0 items-center gap-0.5">
                <IconButton label="New chat" onClick={reset}>
                  <Plus className="h-[18px] w-[18px]" />
                </IconButton>
                <IconButton
                  label={wide ? "Shrink chat" : "Expand chat"}
                  onClick={() => setWide((v) => !v)}
                >
                  {wide ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
                </IconButton>
                <IconButton label="Close chat" onClick={() => setOpen(false)}>
                  <X className="h-[18px] w-[18px]" />
                </IconButton>
              </div>
            </header>

            <div ref={bodyRef} className="min-h-0 flex-1 space-y-3 overflow-y-auto px-4 pb-3">
              {msgs.map((m, i) =>
                m.me ? (
                  <div
                    key={i}
                    className="ml-auto max-w-[85%] rounded-[18px] rounded-br-md bg-stellar-ink px-4 py-3 text-sm leading-relaxed text-stellar-ink-foreground"
                  >
                    {m.text}
                  </div>
                ) : (
                  <div
                    key={i}
                    className="max-w-[90%] rounded-[18px] rounded-bl-md bg-card p-4 shadow-[0_10px_26px_-16px_oklch(0.2_0.05_290/0.55)]"
                  >
                    {m.title && (
                      <p className="text-[17px] font-bold tracking-tight text-stellar-ink">{m.title}</p>
                    )}
                    <p className="text-sm leading-relaxed text-foreground/90">{m.text}</p>
                  </div>
                ),
              )}
              {busy && (
                <div className="flex h-[46px] w-16 items-center justify-center gap-1.5 rounded-[18px] rounded-bl-md bg-card shadow-[0_10px_26px_-16px_oklch(0.2_0.05_290/0.55)]">
                  <HandshakeLoader size="sm" label="Stellar is thinking…" />
                </div>
              )}
              {msgs.length === 1 && !busy && (
                <div className="space-y-2 pt-1">
                  {QUICK.map((q) => (
                    <button
                      key={q}
                      type="button"
                      onClick={() => ask(q)}
                      className="flex w-full items-center gap-2.5 rounded-full border border-stellar-ink/10 bg-card/70 px-4 py-2.5 text-left text-xs font-medium text-stellar-ink backdrop-blur-sm transition hover:border-stellar-ink/20 hover:bg-card hover:shadow-sm"
                    >
                      <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-stellar-gold" />
                      <span className="min-w-0 flex-1">{q}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            <form onSubmit={(e) => { e.preventDefault(); ask(input); }} className="px-4 pb-4">
              <div className="flex items-center gap-2 rounded-[22px] bg-card p-2 pl-4 shadow-[0_14px_34px_-18px_oklch(0.2_0.05_290/0.7)]">
                <input
                  ref={inputRef}
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  placeholder="Ask about contracts, clauses, suppliers…"
                  aria-label="Ask stellar"
                  className="min-w-0 flex-1 bg-transparent py-1.5 text-sm text-foreground outline-none placeholder:text-muted-foreground"
                />
                <button
                  type="submit"
                  aria-label="Send message"
                  disabled={busy || !input.trim()}
                  className="grid h-9 w-9 shrink-0 place-items-center rounded-[13px] bg-stellar-gold text-stellar-ink transition hover:bg-stellar-gold-bright disabled:opacity-40"
                >
                  <Send className="h-4 w-4" />
                </button>
              </div>
            </form>
          </div>
          <p className="px-4 py-[11px] text-center text-[11px] text-stellar-ink-foreground/75">
            Stellar can make mistakes. Check important information.
          </p>
        </section>
      )}
    </>
  );
}

function IconButton({ label, onClick, children }: { label: string; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={onClick}
      className="grid h-8 w-8 place-items-center rounded-full text-stellar-ink/65 transition hover:bg-stellar-ink/10 hover:text-stellar-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-stellar-ink/35"
    >
      {children}
    </button>
  );
}

function Dot({ delay }: { delay: string }) {
  return (
    <span
      className="h-1.5 w-1.5 animate-bounce rounded-full bg-stellar-ink/40"
      style={{ animationDelay: delay }}
    />
  );
}

import { NativeSelect } from "@/components/ui/select";
import { useRef, useState, type PointerEvent } from "react";
import { CalendarDays, Grip, Plus, Signature, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import type { ApprovalDocumentClause, SignatureFieldPlacement, SignatureSigner } from "@/data/contracts";
import type { ContractCopy } from "@/lib/contract-copy";
import { defaultSignatureFields } from "@/lib/signature-fields";

type Recipient = Pick<SignatureSigner, "id" | "side" | "name" | "email" | "role" | "entity">;
type DragStart = {
  id: string;
  pointerX: number;
  pointerY: number;
  x: number;
  y: number;
  page: DOMRect;
};
const colors = [
  "border-[#3567a8] bg-[#e9f1fb] text-[#214b7c]",
  "border-[#8a5a9e] bg-[#f3eafa] text-[#633b78]",
  "border-[#25816d] bg-[#e4f4ef] text-[#176653]",
  "border-[#b16c22] bg-[#fff0dc] text-[#805017]",
];
const clamp = (value: number, limit = 100) => Math.min(limit, Math.max(0, value));

export function SignatureFieldEditor({
  contractTitle,
  contractId,
  version,
  supplier,
  entity,
  document,
  content,
  signers,
  fields,
  onChange,
  readOnly = false,
}: {
  contractTitle: string;
  contractId: string;
  version: number;
  supplier: string;
  entity: string;
  document: ApprovalDocumentClause[];
  content?: ContractCopy | undefined;
  signers: Recipient[];
  fields: SignatureFieldPlacement[];
  onChange: (fields: SignatureFieldPlacement[]) => void;
  readOnly?: boolean;
}) {
  const pageRef = useRef<HTMLDivElement>(null);
  const dragStart = useRef<DragStart | null>(null);
  const [activeId, setActiveId] = useState(fields[0]?.id ?? "");
  const [activeTable, setActiveTable] = useState<NonNullable<SignatureFieldPlacement['table']>>('Master Agreement');
  const [activeRecipient, setActiveRecipient] = useState(signers[0]?.id ?? signers[0]?.side ?? "");
  const activeField = fields.find((field) => field.id === activeId) ?? fields[0];
  const recipientId = signers.some((signer) => (signer.id ?? signer.side) === activeRecipient)
    ? activeRecipient
    : (signers[0]?.id ?? signers[0]?.side ?? "");
  const activeSigner = signers.find(
    (signer) => (signer.id ?? signer.side) === (activeField?.recipientId ?? recipientId),
  );
  const hasSowTable = fields.some(field => field.table === 'SOW');
  const tableFields = fields.filter(field => (field.table ?? 'Master Agreement') === activeTable);
  const firstSignatureY = tableFields
    .filter((field) => field.type === "SignHere")
    .reduce((top, field) => Math.min(top, field.y), 80);
  const signatureHeadingY = Math.max(24, firstSignatureY - 14);

  function addField(type: SignatureFieldPlacement["type"] = "SignHere") {
    const signer = signers.find((item) => (item.id ?? item.side) === recipientId);
    if (!signer) return;
    const index = tableFields.filter((field) => field.recipientId === recipientId).length;
    const field: SignatureFieldPlacement = {
      id: `field-${recipientId}-${type.toLowerCase()}-${Date.now()}`,
      recipientId,
      recipientName: signer.name,
      type,
      page: "signature-page",
      table: activeTable,
      x: 12 + (index % 2) * 45,
      y: 76 + Math.floor(index / 2) * 10,
      width: type === "SignHere" ? 36 : 23,
      height: 7,
      required: type === "SignHere",
    };
    onChange([...fields, field]);
    setActiveId(field.id);
  }

  function patchField(id: string, patch: Partial<SignatureFieldPlacement>) {
    onChange(fields.map((field) => (field.id === id ? { ...field, ...patch } : field)));
  }

  function beginDrag(event: PointerEvent<HTMLButtonElement>, field: SignatureFieldPlacement) {
    if (!pageRef.current) return;
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    dragStart.current = {
      id: field.id,
      pointerX: event.clientX,
      pointerY: event.clientY,
      x: field.x,
      y: field.y,
      page: pageRef.current.getBoundingClientRect(),
    };
    setActiveId(field.id);
  }

  function moveField(event: PointerEvent<HTMLButtonElement>) {
    const start = dragStart.current;
    if (!start) return;
    const field = fields.find((item) => item.id === start.id);
    const x = clamp(
      start.x + ((event.clientX - start.pointerX) / start.page.width) * 100,
      100 - (field?.width ?? 0),
    );
    const y = clamp(
      start.y + ((event.clientY - start.pointerY) / start.page.height) * 100,
      100 - (field?.height ?? 0),
    );
    patchField(start.id, { x, y });
  }

  function endDrag() {
    dragStart.current = null;
  }

  function nudge(id: string, dx: number, dy: number) {
    const field = fields.find((item) => item.id === id);
    if (field)
      patchField(id, {
        x: clamp(field.x + dx, 100 - field.width),
        y: clamp(field.y + dy, 100 - field.height),
      });
  }

  return (
    <div className={`grid min-w-0 gap-5 ${readOnly ? 'grid-cols-1' : 'md:grid-cols-[minmax(0,1fr)_220px]'}`}>
      <div className="min-w-0 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-semibold">Signature table preview</h3>
            <p className="text-xs text-muted-foreground">
              {readOnly
                ? "Signer fields are placed in the agreement’s signature table."
                : "Adjust each field inside the matching signature table in the agreement."}
            </p>
          </div>
          <span className="rounded-sm border px-2 py-1 text-xs text-muted-foreground">
            {activeTable}
          </span>
        </div>
        {hasSowTable && <div className="flex gap-2"><Button type="button" size="sm" variant={activeTable === 'Master Agreement' ? 'secondary' : 'tertiary'} onClick={() => { setActiveTable('Master Agreement'); setActiveId(fields.find(field => (field.table ?? 'Master Agreement') === 'Master Agreement')?.id ?? ''); }}>Master Agreement table</Button><Button type="button" size="sm" variant={activeTable === 'SOW' ? 'secondary' : 'tertiary'} onClick={() => { setActiveTable('SOW'); setActiveId(fields.find(field => field.table === 'SOW')?.id ?? ''); }}>SOW table</Button></div>}
        <div className="mx-auto w-full max-w-[520px] space-y-4">
          {!readOnly && <article className="min-h-[1123px] border bg-white px-[7%] py-[8%] text-[#24272d] shadow-sm">
            <header className="border-b border-[#d8dbe0] pb-6 text-center">
              <p className="font-sans text-[10px] font-semibold uppercase tracking-[0.15em] text-[#727782]">Approved agreement · {contractId} · v{version}</p>
              <h4 className="mt-5 font-serif text-2xl font-semibold leading-tight">{contractTitle}</h4>
              <p className="mt-2 font-sans text-sm text-[#626873]">{content?.type ?? 'Contract'} · {entity} · {supplier}</p>
            </header>
            <div className="space-y-6 py-6 font-serif text-sm leading-6">
              <section><h5 className="mb-2 font-sans text-xs font-semibold uppercase tracking-wider text-[#727782]">Parties</h5><p>This agreement is entered into by <strong>{entity}</strong> (Buyer) and <strong>{supplier}</strong> (Supplier), together the parties.</p></section>
              {content && <section><h5 className="mb-2 font-sans text-xs font-semibold uppercase tracking-wider text-[#727782]">Commercial terms · approved copy</h5><dl className="grid gap-x-5 sm:grid-cols-2">{[['Term', `${content.start} → ${content.end}`], ['Currency', content.currency], ['Payment', content.paymentDays ? `${content.paymentDays} days` : 'As stated in the agreement'], ['Governing law', content.law]].map(([label, value]) => <div key={label} className="border-t border-[#d8dbe0] py-2"><dt className="font-sans text-[10px] text-[#727782]">{label}</dt><dd className="break-words">{value}</dd></div>)}</dl>{content.scope && <p className="mt-3 whitespace-pre-wrap">{content.scope}</p>}</section>}
              {document.map((clause, index) => <section key={clause.id} className="border-t border-[#d8dbe0] pt-4"><h5 className="mb-2 font-semibold">{index + 1}. {clause.name}</h5><p className="whitespace-pre-wrap text-justify">{clause.text}</p></section>)}
              {Boolean(content?.prices.length) && <section className="border-t border-[#d8dbe0] pt-4"><h5 className="mb-2 font-semibold">Schedule · prices</h5>{content?.prices.map(price => <p key={price.id} className="mb-2"><strong>{price.material}</strong> · {price.description}</p>)}</section>}
            </div>
            <footer className="border-t border-[#d8dbe0] pt-3 font-sans text-[10px] text-[#727782]">{contractId} · v{version} · Approved copy used to prepare this signature request.</footer>
          </article>}
          <div className="overflow-hidden border bg-muted/30 p-2 sm:p-4">
          <div
            ref={pageRef}
            className="relative aspect-[210/297] w-full overflow-hidden border bg-white p-[7%] text-[#24272d] shadow-sm"
          >
            <div className="border-b border-[#d8dbe0] pb-[6%] text-center">
              <p className="font-sans text-[clamp(7px,1.35vw,10px)] font-semibold uppercase tracking-[0.15em] text-[#727782]">{activeTable} signature table · {contractId} · v{version}</p>
              <h4 className="mt-[3%] line-clamp-2 font-serif text-[clamp(12px,2.5vw,22px)] font-semibold leading-tight">{contractTitle}</h4>
              <p className="mt-[2%] font-sans text-[clamp(8px,1.5vw,12px)] text-[#626873]">{entity} · {supplier}</p>
            </div>
            <div className="absolute inset-x-[7%] border-t border-[#d8dbe0] pt-[2%] font-sans text-[clamp(7px,1.3vw,10px)] text-[#727782]" style={{ top: `${signatureHeadingY}%` }}>
              <p className="font-semibold uppercase tracking-wide">Signed for and on behalf of · {activeTable}</p>
            </div>
            {tableFields.filter(field => field.type === 'SignHere').map(field => { const signer = signers.find(item => (item.id ?? item.side) === field.recipientId); if (!signer) return null; return <div key={`signature-cell-${field.id}`} className="absolute z-0 border border-[#aeb5bf] bg-white px-[2%] pt-[1%] font-sans text-[clamp(7px,1.05vw,9px)] leading-tight text-[#343840]" style={{ left: `${Math.max(5, field.x - 2)}%`, top: `${Math.max(18, field.y - 8)}%`, width: `${Math.min(88 - Math.max(5, field.x - 2), field.width + 4)}%`, height: '15%' }}><p className="truncate font-semibold">Signed for and on behalf of {signer.entity || (signer.side === 'Buyer' ? entity : supplier)}</p><p className="mt-[2%] truncate">Name: {signer.name}</p><p className="truncate text-[#727782]">Title: {signer.role === 'Legal' ? 'Legal signatory' : 'Authorised representative'}</p><p className="truncate text-[#727782]">Date: __________________</p></div>; })}
            {tableFields.map((field, index) => {
              const signer = signers.find((item) => (item.id ?? item.side) === field.recipientId);
              const color =
                colors[
                  Math.max(
                    0,
                    signers.findIndex((item) => (item.id ?? item.side) === field.recipientId),
                  ) % colors.length
                ]!;
              const selected = !readOnly && field.id === (activeField?.id ?? activeId);
              return (
                <button
                  key={field.id}
                  type="button"
                  disabled={readOnly}
                  aria-label={`${field.type === "SignHere" ? "Signature" : field.type === "InitialHere" ? "Initials" : "Date signed"} field for ${signer?.name ?? field.recipientName}. Use arrow keys to reposition.`}
                  aria-pressed={selected}
                  onClick={() => setActiveId(field.id)}
                  onPointerDown={(event) => beginDrag(event, field)}
                  onPointerMove={moveField}
                  onPointerUp={endDrag}
                  onPointerCancel={endDrag}
                  onKeyDown={(event) => {
                    const step = event.shiftKey ? 2 : 0.5;
                    if (event.key === "ArrowLeft") {
                      event.preventDefault();
                      nudge(field.id, -step, 0);
                    }
                    if (event.key === "ArrowRight") {
                      event.preventDefault();
                      nudge(field.id, step, 0);
                    }
                    if (event.key === "ArrowUp") {
                      event.preventDefault();
                      nudge(field.id, 0, -step);
                    }
                    if (event.key === "ArrowDown") {
                      event.preventDefault();
                      nudge(field.id, 0, step);
                    }
                  }}
                  className={`absolute flex touch-none items-center gap-1 overflow-hidden rounded-sm border-2 px-[1.5%] text-left font-sans text-[clamp(7px,1.2vw,10px)] font-semibold leading-tight shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${color} ${selected ? "z-20 ring-2 ring-[#2b4f83]/35" : "z-10 opacity-90"} ${readOnly ? 'cursor-default' : ''}`}
                  style={{
                    left: `${field.x}%`,
                    top: `${field.y}%`,
                    width: `${field.width}%`,
                    height: `${field.height}%`,
                  }}
                >
                  {field.type === "DateSigned" ? (
                    <CalendarDays className="size-3 shrink-0" />
                  ) : (
                    <Signature className="size-3 shrink-0" />
                  )}
                  <span className="min-w-0 truncate">
                    {field.type === "SignHere"
                      ? "Sign here"
                      : field.type === "InitialHere"
                        ? "Initial here"
                        : "Date signed"}{" "}
                    · {signer?.name ?? field.recipientName}
                  </span>
                  <Grip className="ml-auto size-3 shrink-0 opacity-60" />
                  <span className="sr-only">Field {index + 1}</span>
                </button>
              );
            })}
          </div>
        </div>
        {!readOnly && <p className="text-center text-xs text-muted-foreground">
          Select a field and use the arrow keys for precise positioning.
        </p>}
        </div>
      </div>

      {!readOnly && <aside className="space-y-4 border-t pt-4 md:border-l md:border-t-0 md:pl-4 md:pt-0">
        <div className="space-y-2">
          <Label htmlFor="field-recipient">Assign new field to</Label>
          <NativeSelect
            id="field-recipient"
            className="h-9 w-full rounded-sm border bg-background px-3 text-sm"
            value={recipientId}
            onChange={(event) => setActiveRecipient(event.target.value)}
          >
            {signers.map((signer) => (
              <option key={signer.id ?? signer.side} value={signer.id ?? signer.side}>
                {signer.name} · {signer.side}
              </option>
            ))}
          </NativeSelect>
        </div>
        <div className="grid gap-2">
          <Button
            type="button"
            variant="outline"
            className="justify-start"
            onClick={() => addField("SignHere")}
          >
            <Plus className="size-4" />
            Add signature field
          </Button>
          <div className="grid grid-cols-2 gap-2">
            <Button
              type="button"
              variant="ghost"
              className="justify-start px-2"
              onClick={() => addField("InitialHere")}
            >
              <Plus className="size-4" />
              Initials
            </Button>
            <Button
              type="button"
              variant="ghost"
              className="justify-start px-2"
              onClick={() => addField("DateSigned")}
            >
              <Plus className="size-4" />
              Date
            </Button>
          </div>
        </div>

        {activeField && (
          <section aria-labelledby="selected-field-heading" className="space-y-3 border-t pt-4">
            <div className="flex items-center justify-between gap-2">
              <h4 id="selected-field-heading" className="text-sm font-semibold">
                Selected field
              </h4>
              <Button
                type="button"
                size="icon"
                variant="ghost"
                aria-label="Remove selected field"
                onClick={() => {
                  const next = fields.filter((field) => field.id !== activeField.id);
                  onChange(next);
                  setActiveId(next[0]?.id ?? "");
                }}
              >
                <Trash2 className="size-4" />
              </Button>
            </div>
            <div className="space-y-1">
              <Label>Recipient</Label>
              <p className="text-sm">{activeSigner?.name ?? activeField.recipientName}</p>
              <p className="break-all text-xs text-muted-foreground">
                {activeSigner?.email || "Email required"}
              </p>
            </div>
            <div className="space-y-2">
              <Label htmlFor="selected-field-type">Field type</Label>
              <NativeSelect
                id="selected-field-type"
                className="h-9 w-full rounded-sm border bg-background px-3 text-sm"
                value={activeField.type}
                onChange={(event) =>
                  patchField(activeField.id, {
                    type: event.target.value as SignatureFieldPlacement["type"],
                  })
                }
              >
                <option value="SignHere">Signature</option>
                <option value="InitialHere">Initials</option>
                <option value="DateSigned">Date signed</option>
              </NativeSelect>
            </div>
            <label className="flex cursor-pointer items-start gap-2 text-sm">
              <input
                type="checkbox"
                className="mt-0.5 accent-primary"
                checked={activeField.required}
                onChange={(event) => patchField(activeField.id, { required: event.target.checked })}
              />
              <span>Signer must complete this field</span>
            </label>
            <dl className="grid grid-cols-2 gap-x-3 gap-y-1 border-t pt-3 text-xs">
              <dt className="text-muted-foreground">Page</dt>
              <dd className="text-right">{activeTable}</dd>
              <dt className="text-muted-foreground">Position</dt>
              <dd className="text-right">
                {Math.round(activeField.x)}% · {Math.round(activeField.y)}%
              </dd>
            </dl>
          </section>
        )}
        <p className="border-t pt-3 text-xs leading-relaxed text-muted-foreground">
          Positions are stored relative to the selected signature table and linked to each recipient. Master Agreement and SOW tables keep separate field placements.
        </p>
      </aside>}
    </div>
  );
}

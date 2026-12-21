import { Input } from "@/components/ui/input";
import { ChevronDown, Plus, X } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Popover, PopoverAnchor, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { DEFAULT_TIERS, paymentTierErrors, paymentTiersText, type PaymentTiers, type PaymentTierMode } from "@/lib/contract-extras";

const cell = "w-full rounded-sm border bg-background px-2 py-1 text-sm";
const RequiredDot = () => <span role="img" aria-label="Required" title="Required" className="ml-1 inline-block size-1.5 rounded-full bg-unfavorable align-middle" />;

/** Optional tiered payment terms: instalments that add up to 100%, or early-payment discount tiers. */
export function PaymentTiersEditor({ value, onChange, optional = false, modeOpen = false, onModeOpenChange }: { value: PaymentTiers | undefined; onChange: (v: PaymentTiers | undefined) => void; optional?: boolean; modeOpen?: boolean; onModeOpenChange?: (open: boolean) => void }) {
  const [countOpen, setCountOpen] = useState(false);
  const errors = value ? paymentTierErrors(value) : [];
  const set = (i: number, patch: Partial<PaymentTiers["tiers"][number]>) => value && onChange({ ...value, tiers: value.tiers.map((t, n) => n === i ? { ...t, ...patch } : t) });
  const mode = value?.mode ?? "single";
  const selectMode = (next: PaymentTierMode | undefined) => onChange(next ? { mode: next, tiers: DEFAULT_TIERS[next].map(t => ({ ...t })) } : undefined);
  return <div className="text-sm">
    <Popover open={modeOpen} {...(onModeOpenChange ? { onOpenChange: onModeOpenChange } : {})}>
      <PopoverAnchor asChild><div data-payment-structure className="flex flex-wrap items-center gap-2">
        {([{ key: "single", label: "Single term", mode: undefined }, { key: "installments", label: "Installments", mode: "installments" }, { key: "early-payment", label: "Early Payment Discounts", mode: "early-payment" }] as const).map(option => <Button key={option.key} type="button" size="sm" variant={mode === option.key ? "default" : "outline"} aria-pressed={mode === option.key} aria-label={option.label} className="rounded-full" onClick={() => selectMode(option.mode)}>{option.label}{mode === option.key && !optional && <RequiredDot />}</Button>)}
        {value?.mode === "installments" && <Popover open={countOpen} onOpenChange={setCountOpen}><PopoverTrigger asChild><Button type="button" variant="outline" size="sm" className="rounded-full" aria-label="Installment count">{value.tiers.length}×<ChevronDown className="size-3.5"/></Button></PopoverTrigger><PopoverContent align="start" className="w-40 p-1">{[2,4].map(count => <button key={count} type="button" className="w-full rounded px-3 py-2 text-left text-sm hover:bg-muted" onClick={() => { const share = Math.floor(100 / count); onChange({ mode: "installments", tiers: Array.from({ length: count }, (_, i) => ({ label: `Payment ${i + 1}`, percent: i === count - 1 ? 100 - share * (count - 1) : share, days: i * 30 })) }); setCountOpen(false); }}>{count}× installments</button>)}</PopoverContent></Popover>}
      </div></PopoverAnchor>
      <PopoverContent align="start" className="w-64 p-2"><p className="mb-2 text-xs font-medium text-muted-foreground">Payment structure</p><div className="flex flex-wrap gap-2">{([{ key: "single", label: "Single term", mode: undefined }, { key: "installments", label: "Installments", mode: "installments" }, { key: "early-payment", label: "Early Payment Discounts", mode: "early-payment" }] as const).map(option => <Button key={option.key} type="button" size="sm" variant={mode === option.key ? "default" : "outline"} className="rounded-full" onClick={() => { selectMode(option.mode); onModeOpenChange?.(false); }}>{option.label}</Button>)}</div></PopoverContent>
    </Popover>
    {value && <>
      <table className="mt-3 w-full"><thead><tr className="text-left text-xs text-muted-foreground"><th className="pb-1 font-normal">Tier</th><th className="w-24 pb-1 font-normal">{value.mode === "installments" ? "Share %" : "Discount %"}</th><th className="w-24 pb-1 font-normal">Days</th><th className="w-8" /></tr></thead>
        <tbody>{value.tiers.map((t, i) => <tr key={i}>
          <td className="pr-2 py-1"><Input aria-label={`Tier ${i + 1} name`} className={cell} value={t.label} onChange={e => set(i, { label: e.target.value })} /></td>
          <td className="pr-2 py-1"><Input aria-label={`Tier ${i + 1} percent`} type="number" className={`${cell} text-right`} value={t.percent} onChange={e => set(i, { percent: Number(e.target.value) })} /></td>
          <td className="pr-2 py-1"><Input aria-label={`Tier ${i + 1} days`} type="number" className={`${cell} text-right`} value={t.days} onChange={e => set(i, { days: Number(e.target.value) })} /></td>
          <td><Button variant="ghost" size="icon" className="size-7" aria-label={`Remove tier ${i + 1}`} onClick={() => onChange({ ...value, tiers: value.tiers.filter((_, n) => n !== i) })}><X className="size-3.5" /></Button></td>
        </tr>)}</tbody></table>
      <Button variant="outline" size="sm" className="mt-1" onClick={() => onChange({ ...value, tiers: [...value.tiers, { label: "", percent: 0, days: (value.tiers.at(-1)?.days ?? 0) + 30 }] })}><Plus className="size-3" />Add tier</Button>
      {errors.length ? <ul role="alert" className="mt-2 text-xs text-unfavorable">{errors.map(e => <li key={e}>{e}</li>)}</ul> : <p className="mt-2 text-xs text-muted-foreground">{paymentTiersText(value)}</p>}
    </>}
  </div>;
}

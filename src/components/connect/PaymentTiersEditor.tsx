import { Plus, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { DEFAULT_TIERS, paymentTierErrors, paymentTiersText, type PaymentTiers, type PaymentTierMode } from "@/lib/contract-extras";

const cell = "w-full rounded-sm border bg-background px-2 py-1 text-sm";
const RequiredDot = () => <span role="img" aria-label="Required" title="Required" className="ml-1 inline-block size-1.5 rounded-full bg-unfavorable align-middle" />;

/** Optional tiered payment terms: instalments that add up to 100%, or early-payment discount tiers. */
export function PaymentTiersEditor({ value, onChange, optional = false }: { value: PaymentTiers | undefined; onChange: (v: PaymentTiers | undefined) => void; optional?: boolean }) {
  const errors = value ? paymentTierErrors(value) : [];
  const set = (i: number, patch: Partial<PaymentTiers["tiers"][number]>) => value && onChange({ ...value, tiers: value.tiers.map((t, n) => n === i ? { ...t, ...patch } : t) });
  return <div className="text-sm">
    <div className="flex flex-wrap items-center gap-2">
      <span className="font-medium">Structure{!optional&&<RequiredDot />}</span>
      {([undefined, "installments", "early-payment"] as (PaymentTierMode | undefined)[]).map(m => <button key={m ?? "none"} type="button" aria-pressed={value?.mode === m} onClick={() => onChange(m ? { mode: m, tiers: DEFAULT_TIERS[m].map(t => ({ ...t })) } : undefined)} className={`rounded-full border px-3 py-0.5 text-xs ${value?.mode === m ? "border-foreground bg-foreground text-background" : "hover:bg-muted"}`}>{m === "installments" ? "Instalments" : m === "early-payment" ? "Early-payment discount" : "Single term"}</button>)}
    </div>
    {value && <>
      <table className="mt-3 w-full"><thead><tr className="text-left text-xs text-muted-foreground"><th className="pb-1 font-normal">Tier</th><th className="w-24 pb-1 font-normal">{value.mode === "installments" ? "Share %" : "Discount %"}</th><th className="w-24 pb-1 font-normal">Days</th><th className="w-8" /></tr></thead>
        <tbody>{value.tiers.map((t, i) => <tr key={i}>
          <td className="pr-2 py-1"><input aria-label={`Tier ${i + 1} name`} className={cell} value={t.label} onChange={e => set(i, { label: e.target.value })} /></td>
          <td className="pr-2 py-1"><input aria-label={`Tier ${i + 1} percent`} type="number" className={`${cell} text-right`} value={t.percent} onChange={e => set(i, { percent: Number(e.target.value) })} /></td>
          <td className="pr-2 py-1"><input aria-label={`Tier ${i + 1} days`} type="number" className={`${cell} text-right`} value={t.days} onChange={e => set(i, { days: Number(e.target.value) })} /></td>
          <td><Button variant="ghost" size="icon" className="size-7" aria-label={`Remove tier ${i + 1}`} onClick={() => onChange({ ...value, tiers: value.tiers.filter((_, n) => n !== i) })}><X className="size-3.5" /></Button></td>
        </tr>)}</tbody></table>
      <Button variant="outline" size="sm" className="mt-1" onClick={() => onChange({ ...value, tiers: [...value.tiers, { label: "", percent: 0, days: (value.tiers.at(-1)?.days ?? 0) + 30 }] })}><Plus className="size-3" />Add tier</Button>
      {errors.length ? <ul role="alert" className="mt-2 text-xs text-unfavorable">{errors.map(e => <li key={e}>{e}</li>)}</ul> : <p className="mt-2 text-xs text-muted-foreground">{paymentTiersText(value)}</p>}
    </>}
  </div>;
}

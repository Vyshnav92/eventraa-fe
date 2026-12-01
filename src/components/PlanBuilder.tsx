"use client";

import { useState } from "react";
import { AlertTriangle, Check, Paperclip, Plus, Star, Trash2, Wand2 } from "lucide-react";
import { useStore, planTotals } from "@/lib/store";
import { CATEGORIES, EVENT_TYPES, ITEM_KINDS, ITEM_STATUS, PAY_STATUS, categoryIcon } from "@/lib/meta";
import { TEMPLATES } from "@/lib/templates";
import type { EventRec, EventType, ItemKind, PlanItem, PlanOption } from "@/lib/types";
import { fmtDay, fmtTime, fromLocalInput, inr, toLocalInput, uid } from "@/lib/format";
import { Badge, Card, Empty, Field, Modal } from "./ui";

const KIND_TONE = { booking: "ice", offplatform: "amber", internal: "mint", labour: "violet", placeholder: "slate" } as const;

export default function PlanBuilder({ event }: { event: EventRec }) {
  const store = useStore();
  const items = store.items.filter((i) => i.eventId === event.id);
  const [editing, setEditing] = useState<PlanItem | null>(null);
  const [optionFor, setOptionFor] = useState<PlanItem | null>(null);
  const [tplOpen, setTplOpen] = useState(false);
  const [sub, setSub] = useState<string>("all");

  const t = planTotals(items);
  const shown = items.filter((i) => sub === "all" || i.subEventId === sub || (sub === "none" && !i.subEventId));
  const groups = CATEGORIES.map((c) => ({ ...c, items: shown.filter((i) => i.category === c.name) })).filter((g) => g.items.length);
  const subName = (id?: string) => event.subEvents.find((s) => s.id === id)?.name;
  const overBudget = event.budget > 0 && t.vendorCost > event.budget;
  const budgetPct = event.budget ? Math.min(100, (t.clientPrice / event.budget) * 100) : 0;

  const newItem = (category = "Other"): PlanItem => ({
    id: uid(), eventId: event.id, category, kind: "placeholder", title: "", inclusions: "", quantity: 1, vendorCost: 0, clientPrice: 0,
    status: "needed", payment: "unpaid", notes: "", attachments: [], options: [],
  });

  return (
    <div className="space-y-5">
      {/* money strip */}
      <Card i={0} className="!p-5">
        <div className="grid grid-cols-2 gap-5 lg:grid-cols-5 lg:items-center">
          <Money label="Client budget" value={event.budget ? inr(event.budget) : "Not set"} />
          <Money label="Client price" value={inr(t.clientPrice)} />
          <Money label="Vendor cost" value={inr(t.vendorCost)} />
          <Money label="Margin" value={inr(t.margin)} sub={`${t.marginPct.toFixed(1)}%`} accent />
          <div className="col-span-2 lg:col-span-1">
            <div className="flex justify-between text-sm"><span className="text-muted">Budget used</span><span className="tnum">{event.budget ? `${((t.clientPrice / event.budget) * 100).toFixed(0)}%` : "—"}</span></div>
            <div className="mt-2 h-2 rounded-full bg-white/10 overflow-hidden"><div className={`h-full rounded-full transition-all duration-700 ${budgetPct >= 100 ? "bg-coral" : "bg-ice"}`} style={{ width: `${budgetPct}%` }} /></div>
            <p className="mt-1.5 text-xs text-faint">{t.open} placeholder{t.open === 1 ? "" : "s"} still to price</p>
          </div>
        </div>
        {overBudget && (
          <p role="alert" className="mt-4 flex items-center gap-2 rounded-xl border border-coral/30 bg-coral/10 px-3 py-2 text-sm text-coral">
            <AlertTriangle size={16} aria-hidden />Vendor cost is already over the client budget by {inr(t.vendorCost - event.budget)}.
          </p>
        )}
      </Card>

      {/* toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rise" style={{ "--i": 1 } as React.CSSProperties}>
        <div className="flex flex-wrap gap-2" role="group" aria-label="Filter by sub-event">
          {[{ id: "all", name: "All" }, ...event.subEvents, { id: "none", name: "Whole event" }].map((s) => (
            <button key={s.id} onClick={() => setSub(s.id)} aria-pressed={sub === s.id} className={`btn btn-sm ${sub === s.id ? "btn-primary !shadow-none" : "btn-ghost"}`}>{s.name}</button>
          ))}
        </div>
        <div className="flex gap-2">
          <button className="btn btn-ghost" onClick={() => setTplOpen(true)}><Wand2 size={16} aria-hidden />Apply template</button>
          <button className="btn btn-primary" onClick={() => setEditing(newItem())}><Plus size={16} aria-hidden />Add line item</button>
        </div>
      </div>

      {groups.length === 0 ? (
        <Card><Empty title={items.length ? "Nothing for this sub-event" : "This plan is empty"} body="Add line items by hand, or apply a template to get placeholders for every category this kind of event needs."
          action={<button className="btn btn-primary" onClick={() => setTplOpen(true)}><Wand2 size={16} aria-hidden />Apply template</button>} /></Card>
      ) : groups.map((g, gi) => {
        const Icon = g.icon;
        const gt = planTotals(g.items);
        return (
          <Card key={g.name} i={gi + 2} className="!p-0 overflow-hidden">
            <div className="flex items-center justify-between gap-3 border-b border-line px-5 py-3.5">
              <h3 className="flex items-center gap-2.5 font-semibold"><span className="grid size-8 place-items-center rounded-lg bg-white/5 text-ice"><Icon size={16} aria-hidden /></span>{g.name}<span className="text-sm text-faint font-normal">{g.items.length}</span></h3>
              <div className="flex items-center gap-3">
                <span className="text-sm tnum text-muted hidden sm:inline">{inr(gt.clientPrice)}</span>
                <button className="btn btn-ghost btn-sm !px-2.5" aria-label={`Add ${g.name} line item`} onClick={() => setEditing(newItem(g.name))}><Plus size={14} /></button>
              </div>
            </div>
            <ul>
              {g.items.map((i) => (
                <li key={i.id} className="border-b border-line last:border-0">
                  <button onClick={() => setEditing(i)} className="grid w-full cursor-pointer gap-x-5 gap-y-2 px-5 py-3.5 text-left hover:bg-white/[.03] transition-colors md:grid-cols-[2.2fr_1.1fr_.9fr_.9fr_1.2fr] md:items-center">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2"><Badge tone={KIND_TONE[i.kind]}>{ITEM_KINDS[i.kind].label}</Badge>
                        {i.attachments.length > 0 && <span className="inline-flex items-center gap-0.5 text-xs text-faint"><Paperclip size={12} aria-hidden />{i.attachments.length}<span className="sr-only"> attachments</span></span>}
                      </div>
                      <p className="mt-1 font-medium truncate">{i.title || "Untitled"}</p>
                      <p className="text-sm text-muted truncate">{i.vendorName ?? (i.kind === "internal" ? "Our team / stock" : i.kind === "labour" ? "Crew to be assigned" : i.options.length ? `${i.options.length} options to compare` : "Vendor not chosen")}</p>
                    </div>
                    <p className="text-sm">{subName(i.subEventId) ?? <span className="text-faint">Whole event</span>}
                      {i.startsAt && <span className="block text-xs text-muted tnum">{fmtDay(i.startsAt)}, {fmtTime(i.startsAt)}</span>}</p>
                    <p className={`text-sm tnum ${i.quantity > 1 || i.unit ? "" : "hidden md:block text-faint"}`}>{i.quantity > 1 || i.unit ? `${i.quantity} ${i.unit ?? ""}` : "—"}</p>
                    <div className="text-sm tnum md:text-right">
                      <span className="block">{i.clientPrice ? inr(i.clientPrice) : <span className="text-faint">—</span>}</span>
                      {i.vendorCost > 0 && <span className="text-xs text-faint">cost {inr(i.vendorCost)}</span>}
                    </div>
                    <div className="flex flex-wrap gap-1.5 md:justify-end">
                      <Badge tone={ITEM_STATUS[i.status].tone}>{ITEM_STATUS[i.status].label}</Badge>
                      {i.kind !== "placeholder" && <Badge tone={PAY_STATUS[i.payment].tone}>{PAY_STATUS[i.payment].label}</Badge>}
                      {i.booking && <span className="w-full text-[11px] text-faint tnum md:text-right">{i.booking.ref}</span>}
                    </div>
                  </button>

                  {i.kind === "placeholder" && (
                    <div className="px-5 pb-4">
                      {i.options.length > 0 && (
                        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                          {i.options.map((o) => <OptionCard key={o.id} o={o} onChoose={() => { store.chooseOption(i.id, o); store.notify(`${o.vendorName} chosen for ${i.category.toLowerCase()}`); }}
                            onRemove={() => store.saveItem({ ...i, options: i.options.filter((x) => x.id !== o.id), status: i.options.length > 1 ? i.status : "needed" })} />)}
                        </div>
                      )}
                      <button className="btn btn-ghost btn-sm mt-3" onClick={() => setOptionFor(i)}><Plus size={14} aria-hidden />Add option</button>
                    </div>
                  )}
                </li>
              ))}
            </ul>
          </Card>
        );
      })}

      <Modal wide open={!!editing} onClose={() => setEditing(null)} title={editing && items.some((x) => x.id === editing.id) ? "Edit line item" : "New line item"}>
        {editing && <ItemEditor event={event} initial={editing} isNew={!items.some((x) => x.id === editing.id)} onDone={() => setEditing(null)} />}
      </Modal>
      <Modal open={!!optionFor} onClose={() => setOptionFor(null)} title={`Add an option: ${optionFor?.title ?? ""}`}>
        {optionFor && <OptionForm item={optionFor} onDone={() => setOptionFor(null)} />}
      </Modal>
      <Modal open={tplOpen} onClose={() => setTplOpen(false)} title="Apply a template">
        <TemplatePicker event={event} onDone={() => setTplOpen(false)} />
      </Modal>
    </div>
  );
}

function Money({ label, value, sub, accent }: { label: string; value: string; sub?: string; accent?: boolean }) {
  return (
    <div>
      <p className="text-sm text-muted">{label}</p>
      <p className={`tnum text-xl font-bold ${accent ? "text-ice" : ""}`}>{value}{sub && <span className="ml-2 text-sm font-semibold text-ice/80">{sub}</span>}</p>
    </div>
  );
}

function OptionCard({ o, onChoose, onRemove }: { o: PlanOption; onChoose: () => void; onRemove: () => void }) {
  const { vendors } = useStore();
  const v = vendors.find((x) => x.id === o.vendorId);
  const m = o.clientPrice - o.vendorCost;
  return (
    <div className="rounded-2xl border border-line bg-white/[.03] p-4 transition-colors hover:border-ice/30">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="font-semibold truncate">{o.vendorName}</p>
          <p className="text-xs text-muted">{v ? <span className="inline-flex items-center gap-1"><Star size={12} className="fill-amber text-amber" aria-hidden />{v.rating} · {v.reviews} reviews · {v.city}</span> : "Off-platform"}</p>
        </div>
        <button onClick={onRemove} aria-label={`Remove option ${o.vendorName}`} className="grid size-8 shrink-0 place-items-center rounded-full text-faint hover:bg-white/10 hover:text-coral cursor-pointer"><Trash2 size={14} /></button>
      </div>
      {o.note && <p className="mt-2 text-sm text-muted">{o.note}</p>}
      <div className="mt-3 flex items-end justify-between gap-2">
        <div className="tnum"><p className="font-bold">{inr(o.clientPrice)}</p><p className="text-xs text-faint">margin {inr(m)}</p></div>
        <button className="btn btn-primary btn-sm" onClick={onChoose}><Check size={14} aria-hidden />Choose</button>
      </div>
    </div>
  );
}

function ItemEditor({ event, initial, isNew, onDone }: { event: EventRec; initial: PlanItem; isNew: boolean; onDone: () => void }) {
  const { vendors, saveItem, removeItem, notify } = useStore();
  const [it, setIt] = useState<PlanItem>(initial);
  const [err, setErr] = useState<Record<string, string>>({});
  const [confirmDelete, setConfirmDelete] = useState(false);
  const up = (patch: Partial<PlanItem>) => setIt((x) => ({ ...x, ...patch }));
  const catVendors = vendors.filter((v) => v.category === it.category);
  const margin = it.clientPrice - it.vendorCost;

  const setKind = (kind: ItemKind) => up({ kind, ...(kind !== "booking" && { vendorId: undefined }), ...(kind === "booking" && { vendorName: undefined, vendorPhone: undefined }) });

  const save = (e: React.FormEvent) => {
    e.preventDefault();
    const x: Record<string, string> = {};
    if (!it.title.trim()) x.title = "Describe what's needed, e.g. \"Reception DJ\".";
    if (it.kind === "booking" && !it.vendorId) x.vendor = "Pick a marketplace vendor, or switch to off-platform.";
    if (it.kind === "offplatform" && !it.vendorName?.trim()) x.vendorName = "Enter the vendor's name.";
    if (it.vendorCost < 0 || it.clientPrice < 0) x.money = "Amounts can't be negative.";
    setErr(x);
    if (Object.keys(x).length) return;
    const vendorName = it.kind === "booking" ? vendors.find((v) => v.id === it.vendorId)?.name : it.kind === "offplatform" || it.kind === "internal" ? it.vendorName : undefined;
    saveItem({ ...it, title: it.title.trim(), vendorName: vendorName || undefined });
    notify(isNew ? "Line item added" : "Line item saved");
    onDone();
  };

  return (
    <form onSubmit={save} noValidate className="space-y-5">
      <fieldset>
        <legend className="mb-2 text-sm font-medium text-muted">Type</legend>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
          {(Object.keys(ITEM_KINDS) as ItemKind[]).map((k) => (
            <label key={k} className={`cursor-pointer rounded-xl border p-3 text-sm transition-colors ${it.kind === k ? "border-ice/60 bg-ice/10" : "border-line hover:border-white/25"}`}>
              <input type="radio" name="kind" className="sr-only" checked={it.kind === k} onChange={() => setKind(k)} />
              <span className="block font-semibold">{ITEM_KINDS[k].label}</span>
              <span className="block text-xs text-muted mt-0.5">{ITEM_KINDS[k].hint}</span>
            </label>
          ))}
        </div>
      </fieldset>

      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Category" required>
          {(id) => <select id={id} className="field" value={it.category} onChange={(e) => up({ category: e.target.value, vendorId: undefined })}>{CATEGORIES.map((c) => <option key={c.name}>{c.name}</option>)}</select>}
        </Field>
        <Field label="Title" required error={err.title}>
          {(id, d) => <input id={id} aria-describedby={d} aria-invalid={!!err.title} className="field" value={it.title} onChange={(e) => up({ title: e.target.value })} autoFocus={isNew} />}
        </Field>

        {it.kind === "booking" && (
          <Field label="Marketplace vendor" required error={err.vendor} hint={catVendors.length ? undefined : `No ${it.category} vendors on Eventra in this demo. Use off-platform.`} className="sm:col-span-2">
            {(id, d) => (
              <select id={id} aria-describedby={d} aria-invalid={!!err.vendor} className="field" value={it.vendorId ?? ""} onChange={(e) => up({ vendorId: e.target.value || undefined })}>
                <option value="">Select a vendor</option>
                {catVendors.map((v) => <option key={v.id} value={v.id}>{v.name} · ★ {v.rating} · from {inr(v.startingPrice)} {v.priceUnit}</option>)}
              </select>
            )}
          </Field>
        )}
        {it.kind === "offplatform" && <>
          <Field label="Vendor name" required error={err.vendorName}>
            {(id, d) => <input id={id} aria-describedby={d} aria-invalid={!!err.vendorName} className="field" value={it.vendorName ?? ""} onChange={(e) => up({ vendorName: e.target.value })} />}
          </Field>
          <Field label="Vendor phone">
            {(id) => <input id={id} type="tel" className="field" value={it.vendorPhone ?? ""} onChange={(e) => up({ vendorPhone: e.target.value })} placeholder="+91 " />}
          </Field>
        </>}
        {it.kind === "internal" && (
          <Field label="Team member or stock" hint="Optional" className="sm:col-span-2">
            {(id, d) => <input id={id} aria-describedby={d} className="field" value={it.vendorName ?? ""} onChange={(e) => up({ vendorName: e.target.value })} placeholder="e.g. Nila Events store room" />}
          </Field>
        )}

        <Field label="Inclusions" className="sm:col-span-2" hint={it.kind === "labour" ? "Roles and headcount, e.g. 8 helpers, 4 loaders, 1 electrician" : undefined}>
          {(id, d) => <textarea id={id} aria-describedby={d} rows={2} className="field" value={it.inclusions} onChange={(e) => up({ inclusions: e.target.value })} />}
        </Field>

        <Field label="Sub-event">
          {(id) => (
            <select id={id} className="field" value={it.subEventId ?? ""} onChange={(e) => {
              const s = event.subEvents.find((x) => x.id === e.target.value);
              up({ subEventId: s?.id, startsAt: it.startsAt || s?.startsAt });
            }}>
              <option value="">Whole event</option>
              {event.subEvents.map((s) => <option key={s.id} value={s.id}>{s.name} · {fmtDay(s.startsAt)}</option>)}
            </select>
          )}
        </Field>
        <Field label="Date and time" hint="IST">
          {(id, d) => <input id={id} aria-describedby={d} type="datetime-local" className="field" value={toLocalInput(it.startsAt)} onChange={(e) => up({ startsAt: fromLocalInput(e.target.value) || undefined })} />}
        </Field>
        <div className="grid grid-cols-2 gap-4">
          <Field label="Quantity">
            {(id) => <input id={id} type="number" min={1} inputMode="numeric" className="field tnum" value={it.quantity} onChange={(e) => up({ quantity: Math.max(1, +e.target.value || 1) })} />}
          </Field>
          <Field label="Unit">
            {(id) => <input id={id} className="field" value={it.unit ?? ""} onChange={(e) => up({ unit: e.target.value || undefined })} placeholder="plates, cars…" />}
          </Field>
        </div>
        <div className="grid grid-cols-2 gap-4">
          <Field label="Vendor cost (₹)" error={err.money}>
            {(id, d) => <input id={id} aria-describedby={d} type="number" min={0} inputMode="numeric" className="field tnum" value={it.vendorCost || ""} onChange={(e) => up({ vendorCost: +e.target.value || 0 })} />}
          </Field>
          <Field label="Client price (₹)" hint={it.clientPrice || it.vendorCost ? `Margin ${inr(margin)}${it.clientPrice ? ` · ${((margin / it.clientPrice) * 100).toFixed(0)}%` : ""}` : undefined}>
            {(id, d) => <input id={id} aria-describedby={d} type="number" min={0} inputMode="numeric" className="field tnum" value={it.clientPrice || ""} onChange={(e) => up({ clientPrice: +e.target.value || 0 })} />}
          </Field>
        </div>
        <Field label="Status">
          {(id) => <select id={id} className="field" value={it.status} onChange={(e) => up({ status: e.target.value as PlanItem["status"] })}>{Object.entries(ITEM_STATUS).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}</select>}
        </Field>
        <Field label="Payment status">
          {(id) => <select id={id} className="field" value={it.payment} onChange={(e) => up({ payment: e.target.value as PlanItem["payment"] })}>{Object.entries(PAY_STATUS).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}</select>}
        </Field>
        <Field label="Notes" className="sm:col-span-2">
          {(id) => <textarea id={id} rows={2} className="field" value={it.notes} onChange={(e) => up({ notes: e.target.value })} />}
        </Field>
        <div className="sm:col-span-2">
          <p className="mb-1.5 text-sm font-medium text-muted">Attachments</p>
          <div className="flex flex-wrap items-center gap-2">
            {it.attachments.map((a) => (
              <span key={a} className="chip !py-1 !px-3 !text-xs !font-medium"><Paperclip size={12} aria-hidden />{a}
                <button type="button" aria-label={`Remove ${a}`} className="ml-1 text-faint hover:text-coral cursor-pointer" onClick={() => up({ attachments: it.attachments.filter((x) => x !== a) })}>×</button>
              </span>
            ))}
            {/* shortcut: keeps file names only, no upload; S3 upload comes with the backend */}
            <label className="btn btn-ghost btn-sm"><Plus size={14} aria-hidden />Attach file
              <input type="file" multiple className="sr-only" onChange={(e) => up({ attachments: [...it.attachments, ...Array.from(e.target.files ?? []).map((f) => f.name)] })} />
            </label>
          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line pt-4">
        {!isNew ? (
          confirmDelete ? (
            <span className="flex items-center gap-2 text-sm">Delete this line item?
              <button type="button" className="btn btn-danger btn-sm" onClick={() => { removeItem(it.id); notify("Line item deleted"); onDone(); }}>Delete</button>
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => setConfirmDelete(false)}>Keep</button>
            </span>
          ) : <button type="button" className="btn btn-danger" onClick={() => setConfirmDelete(true)}><Trash2 size={15} aria-hidden />Delete</button>
        ) : <span />}
        <div className="flex gap-2">
          <button type="button" className="btn btn-ghost" onClick={onDone}>Cancel</button>
          <button type="submit" className="btn btn-primary">{isNew ? "Add to plan" : "Save"}</button>
        </div>
      </div>
    </form>
  );
}

function OptionForm({ item, onDone }: { item: PlanItem; onDone: () => void }) {
  const { vendors, saveItem, notify } = useStore();
  const catVendors = vendors.filter((v) => v.category === item.category && !item.options.some((o) => o.vendorId === v.id));
  const [mode, setMode] = useState<"market" | "off">(catVendors.length ? "market" : "off");
  const [o, setO] = useState({ vendorId: "", vendorName: "", vendorPhone: "", vendorCost: 0, clientPrice: 0, note: "" });
  const [err, setErr] = useState("");

  const save = (e: React.FormEvent) => {
    e.preventDefault();
    const v = vendors.find((x) => x.id === o.vendorId);
    if (mode === "market" ? !v : !o.vendorName.trim()) return setErr(mode === "market" ? "Pick a vendor." : "Enter the vendor's name.");
    const opt: PlanOption = mode === "market"
      ? { id: uid(), vendorId: v!.id, vendorName: v!.name, vendorCost: o.vendorCost, clientPrice: o.clientPrice, note: o.note || undefined }
      : { id: uid(), vendorName: o.vendorName.trim(), vendorPhone: o.vendorPhone || undefined, vendorCost: o.vendorCost, clientPrice: o.clientPrice, note: o.note || undefined };
    saveItem({ ...item, options: [...item.options, opt], status: "options" });
    notify("Option added");
    onDone();
  };

  return (
    <form onSubmit={save} noValidate className="space-y-4">
      <div role="group" aria-label="Vendor source" className="grid grid-cols-2 gap-2">
        {([["market", "On Eventra"], ["off", "Off-platform"]] as const).map(([k, l]) => (
          <button key={k} type="button" aria-pressed={mode === k} onClick={() => { setMode(k); setErr(""); }} className={`btn ${mode === k ? "btn-primary !shadow-none" : "btn-ghost"}`}>{l}</button>
        ))}
      </div>
      {mode === "market" ? (
        <Field label={`${item.category} vendor`} required error={err} hint={catVendors.length ? undefined : "No more marketplace vendors in this category."}>
          {(id, d) => (
            <select id={id} aria-describedby={d} aria-invalid={!!err} className="field" value={o.vendorId} onChange={(e) => {
              const v = vendors.find((x) => x.id === e.target.value);
              // per-unit vendors: pre-fill cost from starting price × quantity as a starting point
              const est = v ? v.startingPrice * (/plate|guest|per/.test(v.priceUnit) ? item.quantity : 1) : 0;
              setO({ ...o, vendorId: e.target.value, vendorCost: est, clientPrice: Math.round(est * 1.15) });
            }}>
              <option value="">Select a vendor</option>
              {catVendors.map((v) => <option key={v.id} value={v.id}>{v.name} · ★ {v.rating} · from {inr(v.startingPrice)} {v.priceUnit}</option>)}
            </select>
          )}
        </Field>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Vendor name" required error={err}>{(id, d) => <input id={id} aria-describedby={d} aria-invalid={!!err} className="field" value={o.vendorName} onChange={(e) => setO({ ...o, vendorName: e.target.value })} />}</Field>
          <Field label="Phone">{(id) => <input id={id} type="tel" className="field" value={o.vendorPhone} onChange={(e) => setO({ ...o, vendorPhone: e.target.value })} />}</Field>
        </div>
      )}
      <div className="grid grid-cols-2 gap-4">
        <Field label="Vendor cost (₹)">{(id) => <input id={id} type="number" min={0} className="field tnum" value={o.vendorCost || ""} onChange={(e) => setO({ ...o, vendorCost: +e.target.value || 0 })} />}</Field>
        <Field label="Client price (₹)">{(id) => <input id={id} type="number" min={0} className="field tnum" value={o.clientPrice || ""} onChange={(e) => setO({ ...o, clientPrice: +e.target.value || 0 })} />}</Field>
      </div>
      <Field label="What's different about this option">{(id) => <input id={id} className="field" value={o.note} onChange={(e) => setO({ ...o, note: e.target.value })} placeholder="e.g. 26-item sadya, live counter" />}</Field>
      <div className="flex justify-end gap-2 pt-2">
        <button type="button" className="btn btn-ghost" onClick={onDone}>Cancel</button>
        <button type="submit" className="btn btn-primary">Add option</button>
      </div>
    </form>
  );
}

function TemplatePicker({ event, onDone }: { event: EventRec; onDone: () => void }) {
  const { applyTemplate, notify } = useStore();
  const types = Object.keys(TEMPLATES) as EventType[];
  const [type, setType] = useState<EventType>(TEMPLATES[event.type] ? event.type : types[0]);
  const tpl = TEMPLATES[type]!;
  return (
    <div className="space-y-4">
      <Field label="Template">
        {(id) => <select id={id} className="field" value={type} onChange={(e) => setType(e.target.value as EventType)}>{types.map((t) => <option key={t} value={t}>{EVENT_TYPES[t]}</option>)}</select>}
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <p className="eyebrow mb-2">Placeholder line items</p>
          <ul className="space-y-1.5 text-sm">{tpl.items.map((i) => { const I = categoryIcon(i.category); return <li key={i.title} className="flex items-center gap-2"><I size={14} className="text-ice shrink-0" aria-hidden />{i.title}</li>; })}</ul>
        </div>
        <div>
          <p className="eyebrow mb-2">Checklist ({tpl.tasks.length} tasks)</p>
          <ul className="space-y-1.5 text-sm text-muted">{tpl.tasks.slice(0, 7).map((t) => <li key={t.title}>{t.title}</li>)}{tpl.tasks.length > 7 && <li className="text-faint">+{tpl.tasks.length - 7} more</li>}</ul>
        </div>
      </div>
      <p className="text-xs text-faint">Categories already in the plan and tasks already on the checklist are skipped, so nothing is duplicated.</p>
      <div className="flex justify-end gap-2">
        <button className="btn btn-ghost" onClick={onDone}>Cancel</button>
        <button className="btn btn-primary" onClick={() => { const n = applyTemplate(event.id, type); notify(n ? `Added ${n} placeholders and tasks` : "Plan already covers this template"); onDone(); }}><Wand2 size={16} aria-hidden />Apply</button>
      </div>
    </div>
  );
}

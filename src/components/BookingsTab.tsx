"use client";

import { useEffect, useRef, useState } from "react";
import { Check, CreditCard, Landmark, Loader2, MessageSquare, Send, ShieldCheck, Smartphone, Timer, Zap } from "lucide-react";
import { useStore } from "@/lib/store";
import { STALE_DAYS, responseTime } from "@/lib/availability";
import { PAY_STATUS, categoryIcon } from "@/lib/meta";
import type { EventRec, PlanItem, ServiceStatus } from "@/lib/types";
import { fmtDate, fmtTime, inr } from "@/lib/format";
import { Badge, Card, Empty, Field, Modal, useNow } from "./ui";

// EM-31 order
const SERVICE: { key: ServiceStatus; label: string }[] = [
  { key: "requested", label: "Requested" }, { key: "on_hold", label: "On hold" }, { key: "confirmed", label: "Confirmed" },
  { key: "advance_paid", label: "Advance paid" }, { key: "preparing", label: "Preparing" }, { key: "on_site", label: "On site" },
  { key: "delivered", label: "Delivered" }, { key: "completed", label: "Completed" },
];
const MODE = { hold: "Hold", request: "Request to book", instant: "Instant book", manual: "Tracked by you" } as const;

type Pay = { item: PlanItem; pct: number; then: () => void };
const deposit = (i: PlanItem) => Math.round((i.vendorCost * (i.booking?.depositPct ?? 0)) / 100);
const left = (ms: number) => { const h = Math.floor(ms / 36e5), m = Math.floor((ms % 36e5) / 6e4); return ms <= 0 ? "expired" : `${h}h ${String(m).padStart(2, "0")}m left`; };

export default function BookingsTab({ event }: { event: EventRec }) {
  const store = useStore();
  const items = store.items.filter((i) => i.eventId === event.id && i.status !== "cancelled");
  const ready = items.filter((i) => i.kind === "booking" && i.vendorId && !i.booking);
  const untracked = items.filter((i) => (i.kind === "offplatform" || i.kind === "internal") && !i.booking);
  const booked = items.filter((i) => i.booking);
  const [pay, setPay] = useState<Pay | null>(null);
  const [open, setOpen] = useState<string | null>(null);
  const openItem = items.find((i) => i.id === open);

  return (
    <div className="space-y-5">
      {/* EM-30 */}
      <Card i={0} className="!p-0 overflow-hidden">
        <div className="border-b border-line px-5 py-4">
          <h2 className="font-semibold">Ready to book</h2>
          <p className="text-sm text-muted">Marketplace line items with a vendor chosen. Hold for an undecided client, send a request, or book instantly when the vendor allows it.</p>
        </div>
        {ready.length === 0 ? <p className="px-5 py-6 text-sm text-muted">Nothing waiting. Choose vendors in the Plan tab and they&apos;ll show up here.</p> : (
          <ul>
            {ready.map((i) => {
              const v = store.vendors.find((x) => x.id === i.vendorId)!;
              const instantOk = v.bookingMode === "instant" && v.calendarAgeDays <= STALE_DAYS;
              const Icon = categoryIcon(i.category);
              return (
                <li key={i.id} className="flex flex-wrap items-center gap-4 border-b border-line px-5 py-4 last:border-0">
                  <span className="grid size-10 place-items-center rounded-xl bg-white/5 text-ice"><Icon size={18} aria-hidden /></span>
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold truncate">{v.name}</p>
                    <p className="text-sm text-muted truncate">{i.title} · <span className="tnum">{inr(i.vendorCost)}</span> · advance {v.depositPct}% · {v.cancellation} cancellation</p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button className="btn btn-ghost btn-sm" onClick={() => store.book(i.id, "hold")} title={`Vendor holds it for ${v.holdHours}h`}><Timer size={14} aria-hidden />Hold {v.holdHours}h</button>
                    <button className="btn btn-ghost btn-sm" onClick={() => store.book(i.id, "request")}>Request to book</button>
                    <button className="btn btn-primary btn-sm" disabled={!instantOk}
                      title={instantOk ? undefined : v.bookingMode !== "instant" ? "This vendor accepts requests only" : "Instant book is off while the vendor's calendar is stale"}
                      onClick={() => setPay({ item: i, pct: v.depositPct, then: () => store.book(i.id, "instant") })}>
                      <Zap size={14} aria-hidden />Instant book
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
        {untracked.length > 0 && (
          <div className="border-t border-line px-5 py-4">
            <p className="text-sm text-muted mb-2">Off-platform and internal items you can track here too:</p>
            <div className="flex flex-wrap gap-2">
              {untracked.map((i) => <button key={i.id} className="btn btn-ghost btn-sm" onClick={() => { store.trackManual(i.id); store.notify(`Tracking ${i.title}`); }}>+ {i.vendorName ?? i.title}</button>)}
            </div>
          </div>
        )}
      </Card>

      {booked.length === 0 ? <Card><Empty title="No bookings yet" body="Book a line item above and you can track it through to completion here." /></Card>
        : booked.map((i, k) => <BookingCard key={i.id} i={i} k={k} onOpen={() => setOpen(i.id)} onPay={(then) => setPay({ item: i, pct: i.booking!.depositPct, then })} />)}

      <PayModal pay={pay} onClose={() => setPay(null)} />
      <Modal wide open={!!openItem} onClose={() => setOpen(null)} title={openItem ? `${openItem.vendorName ?? openItem.title} · ${openItem.booking?.ref}` : ""}>
        {openItem && <BookingDetail i={openItem} />}
      </Modal>
    </div>
  );
}

function BookingCard({ i, k, onOpen, onPay }: { i: PlanItem; k: number; onOpen: () => void; onPay: (then: () => void) => void }) {
  const store = useStore();
  const now = useNow(30000) ?? Date.now();
  const b = i.booking!;
  const v = store.vendors.find((x) => x.id === i.vendorId);
  const idx = SERVICE.findIndex((s) => s.key === b.service);
  const manual = b.mode === "manual";
  const waiting = b.service === "requested" && !manual;
  const Icon = categoryIcon(i.category);
  const lastMsg = b.messages.at(-1);
  const pendingChange = b.changes.some((c) => c.status === "pending");

  return (
    <Card i={k + 1}>
      <div className="flex flex-wrap items-start gap-4">
        <span className="grid size-11 place-items-center rounded-xl bg-white/5 text-ice"><Icon size={19} aria-hidden /></span>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <p className="font-semibold">{i.vendorName ?? i.title}</p>
            <span className="text-xs text-faint tnum">{b.ref}</span>
          </div>
          <p className="text-sm text-muted">{i.title} · <span className="tnum">{inr(i.vendorCost)}</span></p>
          <div className="mt-2 flex flex-wrap gap-1.5">
            <Badge tone={manual ? "slate" : b.mode === "instant" ? "ice" : b.mode === "hold" ? "violet" : "amber"}>{MODE[b.mode]}</Badge>
            <Badge tone={PAY_STATUS[i.payment].tone}>{PAY_STATUS[i.payment].label}</Badge>
            {b.changes.length > 0 && <Badge tone={pendingChange ? "amber" : "slate"}>{b.changes.length} change{b.changes.length > 1 ? "s" : ""}{pendingChange ? " pending" : ""}</Badge>}
          </div>
        </div>
        <button className="btn btn-ghost btn-sm" onClick={onOpen}><MessageSquare size={14} aria-hidden />Chat & changes{b.messages.length ? <span className="tnum opacity-70">{b.messages.length}</span> : null}</button>
      </div>

      {/* EM-31 stepper */}
      <ol className="mt-5 flex items-start overflow-x-auto pb-1" aria-label="Service status">
        {SERVICE.map((s, n) => {
          const done = n < idx, cur = n === idx;
          const Tag = manual ? "button" : "span";
          return (
            <li key={s.key} className="flex flex-1 min-w-[78px] flex-col items-center gap-1.5 relative">
              {n > 0 && <span aria-hidden className={`absolute top-[9px] right-1/2 w-full h-px ${n <= idx ? "bg-ice/60" : "bg-line"}`} />}
              <Tag {...(manual ? { onClick: () => store.setService(i.id, s.key), type: "button" as const, "aria-label": `Set status to ${s.label}` } : {})}
                aria-current={cur ? "step" : undefined}
                className={`relative z-[1] grid size-[18px] place-items-center rounded-full border ${cur ? "border-ice bg-ice shadow-[0_0_14px_rgba(165,225,251,.8)]" : done ? "border-ice/60 bg-ice/20" : "border-white/20 bg-[#0d1926]"} ${manual ? "cursor-pointer hover:border-ice" : ""}`}>
                {done && <Check size={10} className="text-ice" aria-hidden />}
              </Tag>
              <span className={`text-[11px] text-center leading-tight ${cur ? "text-ice font-semibold" : done ? "text-muted" : "text-faint"}`}>{s.label}</span>
            </li>
          );
        })}
      </ol>
      <p className="mt-1 text-xs text-faint">{manual ? "Off-platform or internal: you update this. Click a step." : `${i.vendorName} updates this from their vendor panel.`}</p>

      {/* next action */}
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-line bg-white/[.02] px-4 py-3">
        {waiting ? (
          <p className="flex items-center gap-2 text-sm"><Loader2 size={15} className="animate-spin text-ice" aria-hidden />Waiting for {i.vendorName}{v ? ` · usually replies in ${responseTime(v.responseMins)}` : ""}</p>
        ) : b.service === "on_hold" && b.holdExpiresAt ? (
          <>
            <p className="flex items-center gap-2 text-sm"><Timer size={15} className={b.holdExpiresAt - now < 12 * 36e5 ? "text-coral" : "text-violet"} aria-hidden />
              Hold <span className="tnum font-semibold">{left(b.holdExpiresAt - now)}</span> · expires {fmtDate(new Date(b.holdExpiresAt).toISOString())}, {fmtTime(new Date(b.holdExpiresAt).toISOString())}</p>
            <div className="flex gap-2">
              {!b.holdExtended && <button className="btn btn-ghost btn-sm" onClick={() => store.extendHold(i.id)}>Request extension</button>}
              <button className="btn btn-primary btn-sm" onClick={() => onPay(() => store.payAdvance(i.id))}>Confirm & pay {inr(deposit(i))}</button>
            </div>
          </>
        ) : b.service === "confirmed" && i.payment === "unpaid" && !manual ? (
          <>
            <p className="text-sm">Vendor confirmed. Pay the {b.depositPct}% advance to lock the date.</p>
            <button className="btn btn-primary btn-sm" onClick={() => onPay(() => store.payAdvance(i.id))}>Pay advance {inr(deposit(i))}</button>
          </>
        ) : (
          <p className="text-sm text-muted truncate">{lastMsg ? <><span className="text-faint">{lastMsg.from === "vendor" ? i.vendorName : lastMsg.from === "em" ? "You" : "Eventra"}:</span> {lastMsg.text}</> : "No messages yet."}</p>
        )}
      </div>
    </Card>
  );
}

// Fake Razorpay checkout. No money moves in the demo.
function PayModal({ pay, onClose }: { pay: Pay | null; onClose: () => void }) {
  const [method, setMethod] = useState("upi");
  const [state, setState] = useState<"idle" | "paying" | "done">("idle");
  useEffect(() => { if (pay) setState("idle"); }, [pay]);
  const amount = pay ? Math.round((pay.item.vendorCost * pay.pct) / 100) : 0;
  const go = () => {
    setState("paying");
    setTimeout(() => { setState("done"); pay?.then(); setTimeout(onClose, 900); }, 1600);
  };
  return (
    <Modal open={!!pay} onClose={state === "paying" ? () => {} : onClose} title="Pay advance">
      {pay && (state === "done" ? (
        <div className="grid place-items-center gap-3 py-8 text-center">
          <span className="pop grid size-14 place-items-center rounded-full bg-mint/15 text-mint"><Check size={28} aria-hidden /></span>
          <p className="font-semibold">Payment successful</p>
          <p className="text-sm text-muted tnum">{inr(amount)} to {pay.item.vendorName}</p>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="rounded-2xl border border-line bg-white/[.03] p-4">
            <p className="text-sm text-muted">{pay.item.vendorName} · {pay.item.title}</p>
            <p className="mt-1 text-3xl font-bold tnum">{inr(amount)}</p>
            <p className="text-xs text-faint">{pay.pct}% advance of {inr(pay.item.vendorCost)}</p>
          </div>
          <fieldset className="grid grid-cols-3 gap-2">
            <legend className="mb-2 text-sm font-medium text-muted">Pay with</legend>
            {([["upi", "UPI", Smartphone], ["card", "Card", CreditCard], ["nb", "Netbanking", Landmark]] as const).map(([k, l, I]) => (
              <label key={k} className={`flex cursor-pointer flex-col items-center gap-1.5 rounded-xl border p-3 text-sm transition-colors ${method === k ? "border-ice/60 bg-ice/10" : "border-line hover:border-white/25"}`}>
                <input type="radio" name="pm" className="sr-only" checked={method === k} onChange={() => setMethod(k)} /><I size={18} aria-hidden />{l}
              </label>
            ))}
          </fieldset>
          <button className="btn btn-primary w-full" onClick={go} disabled={state === "paying"}>
            {state === "paying" ? <><Loader2 size={16} className="animate-spin" aria-hidden />Processing…</> : <>Pay {inr(amount)}</>}
          </button>
          <p className="flex items-center justify-center gap-1.5 text-xs text-faint"><ShieldCheck size={13} aria-hidden />Razorpay test mode · demo only, no money moves</p>
        </div>
      ))}
    </Modal>
  );
}

function BookingDetail({ i }: { i: PlanItem }) {
  const [tab, setTab] = useState<"chat" | "changes" | "details">("chat");
  const b = i.booking!;
  return (
    <div>
      <div role="tablist" className="mb-4 flex gap-1 border-b border-line">
        {([["chat", "Chat"], ["changes", `Changes${b.changes.length ? ` (${b.changes.length})` : ""}`], ["details", "Details"]] as const).map(([k, l]) => (
          <button key={k} role="tab" aria-selected={tab === k} onClick={() => setTab(k)} className={`-mb-px border-b-2 px-3 py-2 text-sm font-semibold cursor-pointer ${tab === k ? "border-ice text-ice" : "border-transparent text-muted hover:text-ink"}`}>{l}</button>
        ))}
      </div>
      {tab === "chat" ? <Chat i={i} /> : tab === "changes" ? <Changes i={i} /> : (
        <dl className="grid gap-x-6 gap-y-3 text-sm sm:grid-cols-2">
          {[["Booking ref", b.ref], ["Mode", MODE[b.mode]], ["Booked on", fmtDate(new Date(b.createdAt).toISOString())], ["Vendor cost", inr(i.vendorCost)],
            ["Advance", b.depositPct ? `${b.depositPct}% · ${inr(deposit(i))}` : "—"], ["Payment", PAY_STATUS[i.payment].label], ["Inclusions", i.inclusions || "—"]].map(([k, v]) => (
            <div key={k}><dt className="text-muted">{k}</dt><dd className="font-medium">{v}</dd></div>
          ))}
        </dl>
      )}
    </div>
  );
}

// EM-34
function Chat({ i }: { i: PlanItem }) {
  const { sendMessage } = useStore();
  const [text, setText] = useState("");
  const end = useRef<HTMLDivElement>(null);
  const msgs = i.booking!.messages;
  useEffect(() => { end.current?.scrollIntoView({ behavior: "smooth", block: "nearest" }); }, [msgs.length]);
  return (
    <div>
      <div className="h-80 space-y-3 overflow-y-auto rounded-2xl border border-line bg-black/20 p-4" aria-live="polite">
        {msgs.length === 0 && <p className="text-center text-sm text-faint">Start the conversation. Everything here is kept as a record of what was agreed.</p>}
        {msgs.map((m) => m.from === "system" ? (
          <p key={m.id} className="mx-auto max-w-[85%] text-center text-xs text-faint">{m.text}</p>
        ) : (
          <div key={m.id} className={`rise flex ${m.from === "em" ? "justify-end" : "justify-start"}`}>
            <div className={`max-w-[78%] rounded-2xl px-3.5 py-2 text-sm ${m.from === "em" ? "rounded-br-md bg-ice/15 border border-ice/25" : "rounded-bl-md bg-white/[.06] border border-white/10"}`}>
              <p>{m.text}</p>
              <p className="mt-1 text-[10px] text-faint">{m.from === "em" ? "You" : i.vendorName} · {fmtTime(new Date(m.at).toISOString())}</p>
            </div>
          </div>
        ))}
        <div ref={end} />
      </div>
      <form className="mt-3 flex gap-2" onSubmit={(e) => { e.preventDefault(); if (text.trim()) { sendMessage(i.id, text.trim()); setText(""); } }}>
        <label className="flex-1"><span className="sr-only">Message</span><input className="field" value={text} onChange={(e) => setText(e.target.value)} placeholder={`Message ${i.vendorName ?? "vendor"}…`} /></label>
        <button className="btn btn-primary" disabled={!text.trim()}><Send size={15} aria-hidden />Send</button>
      </form>
      <p className="mt-2 text-xs text-faint">The vendor also gets a WhatsApp notification for new messages.</p>
    </div>
  );
}

// EM-35
function Changes({ i }: { i: PlanItem }) {
  const { requestChange } = useStore();
  const [kind, setKind] = useState("Quantity");
  const [summary, setSummary] = useState("");
  const [delta, setDelta] = useState("");
  const [err, setErr] = useState("");
  const b = i.booking!;
  return (
    <div className="space-y-4">
      {b.changes.length === 0 ? <p className="text-sm text-muted">No change requests on this booking.</p> : (
        <ul className="space-y-2">
          {[...b.changes].reverse().map((c) => (
            <li key={c.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-line bg-white/[.02] px-3 py-2.5">
              <div><p className="text-sm font-medium">{c.summary}</p><p className="text-xs text-faint">{fmtDate(new Date(c.at).toISOString())} · price difference <span className="tnum">{c.priceDelta >= 0 ? "+" : "−"}{inr(Math.abs(c.priceDelta))}</span></p></div>
              {c.status === "pending" ? <span className="inline-flex items-center gap-1.5 text-xs text-amber"><Loader2 size={12} className="animate-spin" aria-hidden />Waiting for vendor</span>
                : <Badge tone={c.status === "approved" ? "mint" : "coral"}>{c.status === "approved" ? "Approved" : "Rejected"}</Badge>}
            </li>
          ))}
        </ul>
      )}
      {b.service !== "completed" && (
        <form className="grid gap-3 rounded-2xl border border-line p-4 sm:grid-cols-[1fr_2fr_1fr_auto] sm:items-end" noValidate onSubmit={(e) => {
          e.preventDefault();
          if (!summary.trim()) return setErr("Describe the change.");
          setErr("");
          requestChange(i.id, `${kind}: ${summary.trim()}`, +delta || 0);
          setSummary(""); setDelta("");
        }}>
          <Field label="Change">{(id) => <select id={id} className="field" value={kind} onChange={(e) => setKind(e.target.value)}><option>Quantity</option><option>Date / time</option><option>Options</option></select>}</Field>
          <Field label="What's changing" error={err}>{(id, d) => <input id={id} aria-describedby={d} aria-invalid={!!err} className="field" value={summary} onChange={(e) => setSummary(e.target.value)} placeholder="e.g. 400 → 450 plates" />}</Field>
          <Field label="Price difference (₹)">{(id) => <input id={id} type="number" className="field tnum" value={delta} onChange={(e) => setDelta(e.target.value)} placeholder="+25000" />}</Field>
          <button className="btn btn-primary">Send to vendor</button>
        </form>
      )}
    </div>
  );
}

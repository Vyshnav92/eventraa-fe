"use client";

import { useState } from "react";
import { Check, Loader2, MessageCircle, Plus, Star, Users, X, Zap } from "lucide-react";
import { useStore } from "@/lib/store";
import { AVAIL, SLOT_LABEL, baseAvail, cellKey, freshness, parseRes, responseTime, slotOf, STALE_DAYS, workersAvailable } from "@/lib/availability";
import { CATEGORIES, categoryIcon } from "@/lib/meta";
import type { Avail, EventRec, Slot, SubEvent, Vendor } from "@/lib/types";
import { fmtDay, fmtTime, inr, istDayKey, num } from "@/lib/format";
import { Badge, Card, Empty, Field } from "./ui";

type Cell = { res: string; day: string; slot?: Slot; status: Avail | "pending"; yours?: string; at?: number };

function useCells(event: EventRec) {
  const { vendors, items, avail } = useStore();
  return (res: string, se: { id?: string; startsAt: string }, slotOverride?: Slot): Cell => {
    const { vendorId, hallId } = parseRes(res);
    const v = vendors.find((x) => x.id === vendorId)!;
    const day = istDayKey(se.startsAt);
    const slot = hallId ? slotOverride ?? slotOf(se.startsAt) : undefined;
    // the EM's own bookings show as theirs, not as someone else's "Booked"
    const mine = se.id && items.find((i) => i.eventId === event.id && i.vendorId === vendorId && (hallId ? i.hallId === hallId && i.subEventId === se.id : !i.subEventId || i.subEventId === se.id)
      && ["requested", "on_hold", "confirmed"].includes(i.status));
    if (mine) return { res, day, slot, status: mine.status === "confirmed" ? "booked" : "on_hold", yours: mine.status === "confirmed" ? "Yours · booked" : mine.status === "on_hold" ? "Yours · on hold" : "Yours · requested" };
    const o = avail[cellKey(res, day, slot)];
    return { res, day, slot, status: o?.status ?? baseAvail(v, res, day, slot), at: o?.at };
  };
}

export function AvailPill({ cell, onCheck }: { cell: Cell; onCheck?: () => void }) {
  if (cell.yours) return <span className="pop inline-flex"><Badge tone="ice"><Check size={11} aria-hidden />{cell.yours}</Badge></span>;
  if (cell.status === "pending") return <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-ice"><Loader2 size={13} className="animate-spin" aria-hidden />Asked on WhatsApp</span>;
  const a = AVAIL[cell.status];
  return (
    <span key={cell.status} className="pop inline-flex items-center gap-1.5" title={cell.at ? `Replied ${Math.max(1, Math.round((Date.now() - cell.at) / 60000))} min ago on WhatsApp` : undefined}>
      <Badge tone={a.tone}>{a.label}</Badge>
      {cell.at && <MessageCircle size={12} className="text-faint" aria-label="Confirmed on WhatsApp" />}
      {cell.status === "unknown" && onCheck && (
        <button onClick={onCheck} className="rounded-full border border-ice/30 px-2 py-0.5 text-[11px] font-semibold text-ice hover:bg-ice/10 cursor-pointer">Ask</button>
      )}
    </span>
  );
}

export default function AvailabilityTab({ event }: { event: EventRec }) {
  const [view, setView] = useState<"board" | "venues" | "search">("board");
  return (
    <div className="space-y-5">
      <div role="group" aria-label="Availability views" className="glass !rounded-full inline-flex p-1 rise">
        {([["board", "Availability board"], ["venues", "Venue finder"], ["search", "Find vendors"]] as const).map(([k, l]) => (
          <button key={k} onClick={() => setView(k)} aria-pressed={view === k} className={`btn btn-sm !min-h-9 ${view === k ? "bg-white/10 text-ice" : "text-muted"}`}>{l}</button>
        ))}
      </div>
      {view === "board" ? <Board event={event} goFind={() => setView("search")} /> : view === "venues" ? <VenueFinder event={event} /> : <FindVendors event={event} />}
    </div>
  );
}

// EM-21 + EM-23
function Board({ event, goFind }: { event: EventRec; goFind: () => void }) {
  const { vendors, items, shortlists, checkAvailability, toggleShortlist } = useStore();
  const cell = useCells(event);
  const cols = [...event.subEvents].sort((a, b) => a.startsAt.localeCompare(b.startsAt));
  const rows = (shortlists[event.id] ?? []).map((res) => ({ res, ...parseRes(res) }))
    .map((r) => ({ ...r, v: vendors.find((v) => v.id === r.vendorId)! }))
    .sort((a, b) => CATEGORIES.findIndex((c) => c.name === a.v.category) - CATEGORIES.findIndex((c) => c.name === b.v.category));
  const unknown = rows.flatMap((r) => cols.map((c) => cell(r.res, c))).filter((c) => c.status === "unknown" && !c.yours);
  const pending = rows.flatMap((r) => cols.map((c) => cell(r.res, c))).filter((c) => c.status === "pending").length;
  const roles = items.filter((i) => i.eventId === event.id && i.roles?.length).flatMap((i) => i.roles!);

  return (
    <Card i={1} className="!p-0 overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-5 py-4">
        <div>
          <h2 className="font-semibold">Availability board</h2>
          <p className="text-sm text-muted">{rows.length} shortlisted · {cols.length} {cols.length === 1 ? "date" : "functions"} · stale calendars (&gt;{STALE_DAYS} days) show as Unknown, never Available</p>
        </div>
        <div className="flex gap-2">
          <button className="btn btn-ghost" onClick={goFind}><Plus size={16} aria-hidden />Add vendors</button>
          <button className="btn btn-primary" disabled={!unknown.length} onClick={() => checkAvailability(unknown)}>
            {pending ? <Loader2 size={16} className="animate-spin" aria-hidden /> : <MessageCircle size={16} aria-hidden />}
            Check all unknown{unknown.length ? ` (${unknown.length})` : ""}
          </button>
        </div>
      </div>

      {rows.length === 0 ? (
        <Empty title="Nothing on the board yet" body="Shortlist vendors and venue halls from Find vendors or the Venue finder to compare them across your dates." action={<button className="btn btn-primary" onClick={goFind}>Find vendors</button>} />
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[720px] text-sm">
            <thead>
              <tr className="text-left text-xs text-muted">
                <th scope="col" className="sticky left-0 z-10 bg-[#0d1926]/95 px-5 py-3 font-semibold">Vendor / hall</th>
                {cols.map((c) => (
                  <th scope="col" key={c.id} className="px-3 py-3 font-semibold whitespace-nowrap">
                    <span className="block text-ink">{c.name}</span>
                    <span className="font-normal tnum">{fmtDay(c.startsAt)} · {fmtTime(c.startsAt)}</span>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map(({ res, v, hallId }) => {
                const hall = v.halls?.find((h) => h.id === hallId);
                const Icon = categoryIcon(v.category);
                const stale = v.calendarAgeDays > STALE_DAYS;
                return (
                  <tr key={res} className="group border-t border-line hover:bg-white/[.02]">
                    <th scope="row" className="sticky left-0 z-10 bg-[#0d1926]/95 px-5 py-3 text-left font-normal">
                      <div className="flex items-start gap-3">
                        <span className="mt-0.5 grid size-8 shrink-0 place-items-center rounded-lg bg-white/5 text-ice"><Icon size={15} aria-hidden /></span>
                        <div className="min-w-0">
                          <p className="font-semibold truncate max-w-[230px]">{hall ? `${v.name.split(",")[0]} · ${hall.name}` : v.name}</p>
                          <p className="text-xs text-muted">{hall ? `${hall.seated ? `${hall.seated} seated · ` : ""}${hall.floating} floating` : v.category}</p>
                          <p className={`text-[11px] ${stale ? "text-coral" : "text-faint"}`}>{freshness(v)} · replies {responseTime(v.responseMins)}</p>
                        </div>
                        <button onClick={() => toggleShortlist(event.id, res)} aria-label={`Remove ${v.name} from board`} className="ml-auto grid size-7 shrink-0 place-items-center rounded-full text-faint opacity-0 group-hover:opacity-100 focus-visible:opacity-100 hover:bg-white/10 hover:text-coral cursor-pointer"><X size={14} /></button>
                      </div>
                    </th>
                    {cols.map((c) => {
                      const x = cell(res, c);
                      return <td key={c.id} className="px-3 py-3"><AvailPill cell={x} onCheck={() => checkAvailability([x])} /></td>;
                    })}
                  </tr>
                );
              })}
              {roles.length > 0 && (
                <tr className="border-t border-line"><th colSpan={cols.length + 1} scope="colgroup" className="px-5 pt-4 pb-1 text-left eyebrow">Workers available nearby (from the workforce pool)</th></tr>
              )}
              {roles.map((r) => (
                <tr key={r.role} className="border-t border-line/50">
                  <th scope="row" className="sticky left-0 z-10 bg-[#0d1926]/95 px-5 py-2.5 text-left font-normal">
                    <span className="flex items-center gap-3"><span className="grid size-8 place-items-center rounded-lg bg-white/5 text-violet"><Users size={15} aria-hidden /></span>
                      <span><span className="font-semibold">{r.role}</span><span className="block text-xs text-muted">need {r.headcount}</span></span></span>
                  </th>
                  {cols.map((c) => {
                    const n = workersAvailable(r.role, istDayKey(c.startsAt));
                    return <td key={c.id} className="px-3 py-2.5"><Badge tone={n >= r.headcount * 2 ? "mint" : n >= r.headcount ? "amber" : "coral"}><span className="tnum">{n}</span> available</Badge></td>;
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <div className="flex flex-wrap gap-2 border-t border-line px-5 py-3">
        {(["available", "limited", "on_hold", "booked", "unknown"] as const).map((s) => <Badge key={s} tone={AVAIL[s].tone}>{AVAIL[s].label}</Badge>)}
        <span className="text-xs text-faint self-center ml-1">Limited = 20% or less capacity left</span>
      </div>
    </Card>
  );
}

function SubEventSelect({ event, value, onChange }: { event: EventRec; value: string; onChange: (id: string) => void }) {
  return (
    <Field label="Date">
      {(id) => (
        <select id={id} className="field" value={value} onChange={(e) => onChange(e.target.value)}>
          {event.subEvents.map((s) => <option key={s.id} value={s.id}>{s.name} · {fmtDay(s.startsAt)}</option>)}
        </select>
      )}
    </Field>
  );
}

// EM-22
function VenueFinder({ event }: { event: EventRec }) {
  const { vendors, shortlists, toggleShortlist, checkAvailability, addVendorToPlan } = useStore();
  const cell = useCells(event);
  const [seId, setSeId] = useState(event.subEvents[0]?.id ?? "");
  const se = event.subEvents.find((s) => s.id === seId) as SubEvent;
  const [slot, setSlot] = useState<Slot>(se ? slotOf(se.startsAt) : "evening");
  const [guests, setGuests] = useState(event.guestCount);
  const [seating, setSeating] = useState<"seated" | "floating">("seated");
  const [area, setArea] = useState("all");
  const venues = vendors.filter((v) => v.halls?.length);
  const areas = [...new Set(venues.map((v) => v.area!))];
  const board = shortlists[event.id] ?? [];

  const results = !se ? [] : venues.filter((v) => area === "all" || v.area === area).map((v) => {
    const halls = v.halls!.map((h) => {
      const cap = seating === "seated" ? h.seated : h.floating;
      return { h, cap, fits: cap >= guests, c: cell(`${v.id}:${h.id}`, { startsAt: se.startsAt }, slot) };
    }).sort((a, b) => Number(b.fits) - Number(a.fits));
    return { v, halls, best: halls.some((x) => x.fits && (x.c.status === "available")) };
  }).sort((a, b) => Number(b.best) - Number(a.best));

  if (!se) return <Card><Empty title="Add a date first" body="This event has no sub-events with dates yet." /></Card>;
  return (
    <div className="space-y-5">
      <Card i={1} className="!p-4">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <SubEventSelect event={event} value={seId} onChange={(id) => { setSeId(id); const s = event.subEvents.find((x) => x.id === id); if (s) setSlot(slotOf(s.startsAt)); }} />
          <Field label="Slot">{(id) => <select id={id} className="field" value={slot} onChange={(e) => setSlot(e.target.value as Slot)}>{Object.entries(SLOT_LABEL).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>}</Field>
          <Field label="Guests">{(id) => <input id={id} type="number" min={1} className="field tnum" value={guests} onChange={(e) => setGuests(+e.target.value || 0)} />}</Field>
          <Field label="Capacity type">{(id) => <select id={id} className="field" value={seating} onChange={(e) => setSeating(e.target.value as "seated" | "floating")}><option value="seated">Seated</option><option value="floating">Floating</option></select>}</Field>
          <Field label="Area">{(id) => <select id={id} className="field" value={area} onChange={(e) => setArea(e.target.value)}><option value="all">All areas</option>{areas.map((a) => <option key={a}>{a}</option>)}</select>}</Field>
        </div>
      </Card>
      <div className="grid gap-5 lg:grid-cols-2">
        {results.map(({ v, halls }, k) => (
          <Card key={v.id} i={k + 2}>
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="font-semibold">{v.name}</p>
                <p className="text-sm text-muted inline-flex items-center gap-1.5"><Star size={12} className="fill-amber text-amber" aria-hidden />{v.rating} · {v.reviews} reviews · {v.area}</p>
                <p className={`text-xs mt-0.5 ${v.calendarAgeDays > STALE_DAYS ? "text-coral" : "text-faint"}`}>{freshness(v)} · replies {responseTime(v.responseMins)}</p>
              </div>
              {v.bookingMode === "instant" && v.calendarAgeDays <= STALE_DAYS && <Badge tone="ice"><Zap size={11} aria-hidden />Instant book</Badge>}
            </div>
            <ul className="mt-4 space-y-2">
              {halls.map(({ h, cap, fits, c }) => {
                const res = `${v.id}:${h.id}`;
                const onBoard = board.includes(res);
                return (
                  <li key={h.id} className={`rounded-2xl border border-line bg-white/[.02] p-3 ${fits ? "" : "opacity-55"}`}>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <p className="font-medium">{h.name}</p>
                        <p className="text-xs text-muted tnum">{cap ? `${num(cap)} ${seating}` : `No ${seating} layout`} · {inr(h.pricePerSlot)} / slot{!fits && " · too small"}</p>
                      </div>
                      <AvailPill cell={c} onCheck={() => checkAvailability([c])} />
                    </div>
                    <div className="mt-2.5 flex flex-wrap gap-2">
                      <button className={`btn btn-sm ${onBoard ? "btn-ghost text-ice" : "btn-ghost"}`} onClick={() => toggleShortlist(event.id, res)}>{onBoard ? <><Check size={13} aria-hidden />On board</> : <><Plus size={13} aria-hidden />Shortlist</>}</button>
                      <button className="btn btn-primary btn-sm" disabled={!fits || !!c.yours || !["available", "limited"].includes(c.status)}
                        title={c.status === "unknown" ? "Check availability first" : undefined}
                        onClick={() => addVendorToPlan(event.id, v.id, { hallId: h.id, subEventId: se.id, startsAt: se.startsAt, hold: true })}>Request hold</button>
                    </div>
                  </li>
                );
              })}
            </ul>
          </Card>
        ))}
      </div>
    </div>
  );
}

// EM-20
function FindVendors({ event }: { event: EventRec }) {
  const { vendors, shortlists, toggleShortlist, checkAvailability, addVendorToPlan } = useStore();
  const cell = useCells(event);
  const cats = CATEGORIES.filter((c) => vendors.some((v) => v.category === c.name && !v.halls));
  const [cat, setCat] = useState("Catering");
  const [seId, setSeId] = useState(event.subEvents[0]?.id ?? "");
  const se = event.subEvents.find((s) => s.id === seId);
  const board = shortlists[event.id] ?? [];
  const list: { v: Vendor; c: Cell }[] = se ? vendors.filter((v) => v.category === cat).map((v) => ({ v, c: cell(v.id, se) })) : [];

  return (
    <div className="space-y-5">
      <Card i={1} className="!p-4">
        <div className="grid gap-3 sm:grid-cols-[2fr_1fr]">
          <div>
            <p className="mb-1.5 text-sm font-medium text-muted">Category</p>
            <div className="flex flex-wrap gap-2" role="group" aria-label="Category">
              {cats.map((c) => <button key={c.name} onClick={() => setCat(c.name)} aria-pressed={cat === c.name} className={`btn btn-sm ${cat === c.name ? "btn-primary !shadow-none" : "btn-ghost"}`}>{c.name}</button>)}
            </div>
          </div>
          {se && <SubEventSelect event={event} value={seId} onChange={setSeId} />}
        </div>
        <p className="mt-3 text-xs text-faint">Showing vendors that serve {event.location || "this area"}. Booked vendors are listed last; Unknown is never shown as available.</p>
      </Card>
      <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
        {list.sort((a, b) => ["available", "limited", "unknown", "pending", "on_hold", "booked"].indexOf(a.c.status) - ["available", "limited", "unknown", "pending", "on_hold", "booked"].indexOf(b.c.status))
          .map(({ v, c }, k) => {
            const onBoard = board.includes(v.id);
            return (
              <Card key={v.id} i={k + 2}>
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="font-semibold truncate">{v.name}</p>
                    <p className="text-sm text-muted inline-flex items-center gap-1.5"><Star size={12} className="fill-amber text-amber" aria-hidden />{v.rating} · {v.reviews} · {v.city}</p>
                  </div>
                  {v.bookingMode === "instant" && v.calendarAgeDays <= STALE_DAYS && <Badge tone="ice"><Zap size={11} aria-hidden />Instant</Badge>}
                </div>
                <p className="mt-3 text-sm">From <span className="font-semibold tnum">{inr(v.startingPrice)}</span> <span className="text-muted">{v.priceUnit}</span></p>
                <p className={`text-xs mt-1 ${v.calendarAgeDays > STALE_DAYS ? "text-coral" : "text-faint"}`}>{freshness(v)} · replies {responseTime(v.responseMins)}</p>
                <div className="mt-3"><AvailPill cell={c} onCheck={() => checkAvailability([c])} /></div>
                <div className="mt-4 flex flex-wrap gap-2">
                  <button className="btn btn-ghost btn-sm" onClick={() => toggleShortlist(event.id, v.id)}>{onBoard ? <><Check size={13} aria-hidden />On board</> : <><Plus size={13} aria-hidden />Shortlist</>}</button>
                  <button className="btn btn-primary btn-sm" disabled={c.status === "booked" || !!c.yours} onClick={() => addVendorToPlan(event.id, v.id, { subEventId: se?.id, startsAt: se?.startsAt })}>Add to plan</button>
                </div>
              </Card>
            );
          })}
      </div>
    </div>
  );
}

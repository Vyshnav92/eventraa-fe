"use client";

import Link from "next/link";
import { Suspense, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { CalendarDays, ChevronLeft, ChevronRight, List, Plus } from "lucide-react";
import { useStore, eventStart, eventEnd, planTotals } from "@/lib/store";
import { EVENT_STATUS, EVENT_TYPES } from "@/lib/meta";
import type { EventStatus } from "@/lib/types";
import { fmtRange, inr, istDayKey, num } from "@/lib/format";
import { Badge, Card, Empty } from "@/components/ui";

const CAL_TONE = {
  ice: "border-ice/30 bg-ice/10 text-ice", amber: "border-amber/30 bg-amber/10 text-amber", coral: "border-coral/30 text-coral",
  mint: "border-mint/30 bg-mint/10 text-mint", slate: "border-white/15 bg-white/5 text-muted", violet: "border-violet/30 bg-violet/10 text-violet",
};

export default function EventsPage() {
  return <Suspense><Events /></Suspense>;
}

function Events() {
  const { events, clients, items } = useStore();
  const params = useSearchParams();
  const router = useRouter();
  const view = params.get("view") === "calendar" ? "calendar" : "list";
  const [q, setQ] = useState(params.get("q") ?? "");
  const [status, setStatus] = useState<EventStatus | "all">("all");
  const [client, setClient] = useState("all");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");

  const clientName = (id: string) => clients.find((c) => c.id === id)?.name ?? "—";
  const filtered = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return events
      .filter((e) => status === "all" || e.status === status)
      .filter((e) => client === "all" || e.clientId === client)
      .filter((e) => !from || istDayKey(eventEnd(e)) >= from)
      .filter((e) => !to || istDayKey(eventStart(e)) <= to)
      .filter((e) => !needle || [e.name, e.location, clientName(e.clientId), ...e.subEvents.map((s) => s.venue)].join(" ").toLowerCase().includes(needle))
      .sort((a, b) => eventStart(a).localeCompare(eventStart(b)));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [events, clients, q, status, client, from, to]);

  const setView = (v: string) => router.replace(v === "calendar" ? "/events?view=calendar" : "/events");
  const counts = Object.fromEntries(Object.keys(EVENT_STATUS).map((s) => [s, events.filter((e) => e.status === s).length]));

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-4 rise">
        <div>
          <p className="eyebrow">Events</p>
          <h1 className="text-3xl font-bold mt-1">All events</h1>
        </div>
        <div className="flex gap-2">
          <div role="group" aria-label="View" className="glass !rounded-full flex p-1">
            {[["list", List, "List"], ["calendar", CalendarDays, "Calendar"]].map(([v, Icon, label]) => {
              const I = Icon as typeof List;
              return (
                <button key={v as string} onClick={() => setView(v as string)} aria-pressed={view === v}
                  className={`btn btn-sm !min-h-9 ${view === v ? "bg-white/10 text-ice" : "text-muted"}`}><I size={15} aria-hidden />{label as string}</button>
              );
            })}
          </div>
          <Link href="/events/new" className="btn btn-primary"><Plus size={16} aria-hidden />New event</Link>
        </div>
      </div>

      <Card i={1} className="!p-4">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-[1.4fr_1fr_1fr_1fr]">
          <label><span className="sr-only">Search</span><input className="field" placeholder="Search name, client, venue…" value={q} onChange={(e) => setQ(e.target.value)} /></label>
          <label><span className="sr-only">Client</span>
            <select className="field" value={client} onChange={(e) => setClient(e.target.value)}>
              <option value="all">All clients</option>
              {clients.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </label>
          <label className="flex items-center gap-2"><span className="text-sm text-muted shrink-0">From</span><input type="date" className="field" value={from} onChange={(e) => setFrom(e.target.value)} /></label>
          <label className="flex items-center gap-2"><span className="text-sm text-muted shrink-0">To</span><input type="date" className="field" value={to} onChange={(e) => setTo(e.target.value)} /></label>
        </div>
        <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label="Status">
          {(["all", ...Object.keys(EVENT_STATUS)] as const).map((s) => (
            <button key={s} onClick={() => setStatus(s as EventStatus | "all")} aria-pressed={status === s}
              className={`btn btn-sm ${status === s ? "btn-primary !shadow-none" : "btn-ghost"}`}>
              {s === "all" ? "All" : EVENT_STATUS[s as EventStatus].label}
              <span className="tnum opacity-70">{s === "all" ? events.length : counts[s]}</span>
            </button>
          ))}
        </div>
      </Card>

      {view === "list" ? (
        <Card i={2} className="!p-0 overflow-hidden">
          {filtered.length === 0 ? (
            <Empty title="No events match" body="Try clearing a filter, or create a new event." action={<Link href="/events/new" className="btn btn-primary">New event</Link>} />
          ) : (
            <ul>
              {filtered.map((e, k) => {
                const t = planTotals(items.filter((i) => i.eventId === e.id));
                return (
                  <li key={e.id} className="rise border-b border-line last:border-0" style={{ "--i": k } as React.CSSProperties}>
                    <Link href={`/events/${e.id}`} className="grid gap-x-6 gap-y-2 px-5 py-4 hover:bg-white/[.03] transition-colors md:grid-cols-[2fr_1.2fr_1fr_.8fr_1fr_auto] md:items-center">
                      <div className="min-w-0">
                        <p className="font-semibold truncate">{e.name}</p>
                        <p className="text-sm text-muted truncate">{clientName(e.clientId)} · {EVENT_TYPES[e.type]}{e.subEvents.length > 1 ? ` · ${e.subEvents.length} sub-events` : ""}</p>
                      </div>
                      <p className="text-sm tnum">{eventStart(e) ? fmtRange(eventStart(e), eventEnd(e)) : "Date TBC"}<span className="block text-muted">{e.location}</span></p>
                      <p className="text-sm"><span className="tnum">{num(e.guestCount)}</span> <span className="text-muted">guests</span><span className="block text-muted tnum">{inr(e.budget)}</span></p>
                      <div className="text-sm" title={`${t.confirmed} of ${t.total} line items confirmed`}>
                        <div className="h-1.5 w-full rounded-full bg-white/10 overflow-hidden"><div className="h-full bg-ice rounded-full" style={{ width: `${t.total ? (t.confirmed / t.total) * 100 : 0}%` }} /></div>
                        <span className="text-xs text-muted tnum">{t.confirmed}/{t.total} confirmed</span>
                      </div>
                      <div><Badge tone={EVENT_STATUS[e.status].tone}>{EVENT_STATUS[e.status].label}</Badge></div>
                      <ChevronRight size={18} className="hidden md:block text-faint" aria-hidden />
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </Card>
      ) : (
        <CompanyCalendar events={filtered} clientName={clientName} />
      )}
    </div>
  );
}

function CompanyCalendar({ events, clientName }: { events: ReturnType<typeof useStore>["events"]; clientName: (id: string) => string }) {
  const [cursor, setCursor] = useState(() => { const d = new Date(); d.setDate(1); return d; });
  const year = cursor.getFullYear(), month = cursor.getMonth();
  const startPad = (new Date(year, month, 1).getDay() + 6) % 7; // Monday first
  const days = new Date(year, month + 1, 0).getDate();
  const cells = Array.from({ length: Math.ceil((startPad + days) / 7) * 7 }, (_, i) => i - startPad + 1);
  const today = istDayKey(new Date());

  // every sub-event lands on its own day
  const byDay = new Map<string, { id: string; label: string; sub: string; status: EventStatus }[]>();
  for (const e of events) for (const s of e.subEvents) {
    const k = istDayKey(s.startsAt);
    byDay.set(k, [...(byDay.get(k) ?? []), { id: e.id, label: e.name, sub: s.name, status: e.status }]);
  }
  const key = (d: number) => `${year}-${String(month + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
  const shift = (n: number) => setCursor(new Date(year, month + n, 1));

  return (
    <Card i={2}>
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-xl font-bold">{cursor.toLocaleDateString("en-IN", { month: "long", year: "numeric" })}</h2>
        <div className="flex gap-2">
          <button className="btn btn-ghost btn-sm" onClick={() => shift(-1)} aria-label="Previous month"><ChevronLeft size={16} /></button>
          <button className="btn btn-ghost btn-sm" onClick={() => setCursor(() => { const d = new Date(); d.setDate(1); return d; })}>Today</button>
          <button className="btn btn-ghost btn-sm" onClick={() => shift(1)} aria-label="Next month"><ChevronRight size={16} /></button>
        </div>
      </div>
      <div className="grid grid-cols-7 gap-px rounded-xl overflow-hidden border border-line bg-line text-sm">
        {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((d) => <div key={d} className="bg-[#0d1926] px-2 py-2 text-xs font-semibold text-muted">{d}</div>)}
        {cells.map((d, i) => {
          const inMonth = d >= 1 && d <= days;
          const list = inMonth ? byDay.get(key(d)) ?? [] : [];
          return (
            <div key={i} className={`min-h-24 md:min-h-28 p-1.5 ${inMonth ? "bg-[#0b1622]/90" : "bg-[#0b1622]/50"}`}>
              {inMonth && <span className={`inline-grid size-7 place-items-center rounded-full text-xs tnum ${key(d) === today ? "bg-ice text-[#062033] font-bold" : "text-muted"}`}>{d}</span>}
              <div className="mt-1 space-y-1">
                {list.slice(0, 3).map((ev, j) => (
                  <Link key={j} href={`/events/${ev.id}`} title={`${ev.label} · ${ev.sub} · ${clientName(events.find((e) => e.id === ev.id)!.clientId)}`}
                    className={`block truncate rounded-md border px-1.5 py-0.5 text-[11px] font-medium hover:brightness-125 ${CAL_TONE[EVENT_STATUS[ev.status].tone]}${ev.status === "cancelled" ? " line-through opacity-60" : ""}`}>
                    {ev.sub}: {ev.label}
                  </Link>
                ))}
                {list.length > 3 && <span className="text-[11px] text-muted">+{list.length - 3} more</span>}
              </div>
            </div>
          );
        })}
      </div>
      <div className="mt-3 flex flex-wrap gap-2">{(["enquiry", "planning", "confirmed", "completed", "cancelled"] as EventStatus[]).map((s) => <Badge key={s} tone={EVENT_STATUS[s].tone}>{EVENT_STATUS[s].label}</Badge>)}</div>
    </Card>
  );
}

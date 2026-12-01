"use client";

import Link from "next/link";
import { Suspense, useState } from "react";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { ArrowLeft, Check, MapPin, Phone, Users, Wallet, CalendarDays } from "lucide-react";
import { useStore, eventStart, eventEnd, planTotals } from "@/lib/store";
import { EVENT_STATUS, EVENT_TYPES, STATUS_FLOW } from "@/lib/meta";
import { SECTIONS } from "@/lib/templates";
import { fmtDate, fmtRange, fmtTime, inr, num } from "@/lib/format";
import { Badge, Card, Empty } from "@/components/ui";
import PlanBuilder from "@/components/PlanBuilder";
import AvailabilityTab from "@/components/AvailabilityTab";
import BookingsTab from "@/components/BookingsTab";
import RunSheetTab from "@/components/RunSheetTab";

const TABS = ["overview", "plan", "availability", "bookings", "runsheet"] as const;

export default function EventPage() {
  return <Suspense><EventDetail /></Suspense>;
}

function EventDetail() {
  const { id } = useParams<{ id: string }>();
  const params = useSearchParams();
  const router = useRouter();
  const { events, clients, items, updateEvent, toggleTask, notify } = useStore();
  const [confirmCancel, setConfirmCancel] = useState(false);
  const ev = events.find((e) => e.id === id);

  if (!ev) return <Card><Empty title="Event not found" body="This demo resets on reload, so events you created earlier are gone." action={<Link href="/events" className="btn btn-primary">Back to events</Link>} /></Card>;

  const client = clients.find((c) => c.id === ev.clientId);
  const tab = TABS.find((t) => t === params.get("tab")) ?? "overview";
  const setTab = (t: string) => router.replace(`/events/${ev.id}${t === "overview" ? "" : `?tab=${t}`}`, { scroll: false });
  const evItems = items.filter((i) => i.eventId === ev.id);
  const nBooked = evItems.filter((i) => i.booking).length;
  const nReady = evItems.filter((i) => i.kind === "booking" && i.vendorId && !i.booking && i.status !== "cancelled").length;
  const t = planTotals(items.filter((i) => i.eventId === ev.id));
  const stepIdx = STATUS_FLOW.indexOf(ev.status);
  const done = ev.tasks.filter((x) => x.done).length;

  const setStatus = (s: typeof ev.status) => { updateEvent(ev.id, { status: s }); notify(`Status set to ${EVENT_STATUS[s].label}`); };

  return (
    <div className="space-y-5">
      <div className="rise">
        <Link href="/events" className="inline-flex items-center gap-1.5 text-sm text-muted hover:text-ink"><ArrowLeft size={15} aria-hidden />Events</Link>
        <div className="mt-2 flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-3">
              <h1 className="text-3xl font-bold">{ev.name}</h1>
              <Badge tone={EVENT_STATUS[ev.status].tone}>{EVENT_STATUS[ev.status].label}</Badge>
            </div>
            <p className="mt-1.5 flex flex-wrap gap-x-5 gap-y-1 text-sm text-muted">
              <span>{EVENT_TYPES[ev.type]} for <span className="text-ink">{client?.name}</span>{client?.company ? ` · ${client.company}` : ""}</span>
              <span className="inline-flex items-center gap-1.5"><CalendarDays size={14} aria-hidden />{eventStart(ev) ? fmtRange(eventStart(ev), eventEnd(ev)) : "TBC"}</span>
              <span className="inline-flex items-center gap-1.5"><MapPin size={14} aria-hidden />{ev.location || "TBC"}</span>
              <span className="inline-flex items-center gap-1.5"><Users size={14} aria-hidden /><span className="tnum">{num(ev.guestCount)}</span> guests</span>
              <span className="inline-flex items-center gap-1.5"><Wallet size={14} aria-hidden /><span className="tnum">{inr(ev.budget)}</span> budget</span>
            </p>
          </div>
        </div>
      </div>

      {/* EM-03 status pipeline */}
      <Card i={1} className="!p-4">
        <div className="flex flex-wrap items-center gap-3">
          <ol className="flex flex-1 min-w-0 items-center gap-1 overflow-x-auto" aria-label="Event status">
            {STATUS_FLOW.map((s, k) => {
              const reached = ev.status !== "cancelled" && k <= stepIdx;
              return (
                <li key={s} className="flex items-center gap-1 shrink-0">
                  {k > 0 && <span aria-hidden className={`h-px w-4 md:w-8 ${reached ? "bg-ice/60" : "bg-line"}`} />}
                  <button onClick={() => setStatus(s)} aria-current={ev.status === s ? "step" : undefined}
                    className={`btn btn-sm ${ev.status === s ? "btn-primary" : reached ? "btn-ghost text-ice" : "btn-ghost text-muted"}`}>
                    {reached && ev.status !== s && <Check size={13} aria-hidden />}{EVENT_STATUS[s].label}
                  </button>
                </li>
              );
            })}
          </ol>
          {ev.status === "cancelled" ? (
            <button className="btn btn-ghost btn-sm" onClick={() => setStatus("planning")}>Reopen event</button>
          ) : confirmCancel ? (
            <span className="flex items-center gap-2 text-sm">Cancel this event?
              <button className="btn btn-danger btn-sm" onClick={() => { setStatus("cancelled"); setConfirmCancel(false); }}>Yes, cancel</button>
              <button className="btn btn-ghost btn-sm" onClick={() => setConfirmCancel(false)}>No</button>
            </span>
          ) : <button className="btn btn-danger btn-sm" onClick={() => setConfirmCancel(true)}>Cancel event</button>}
        </div>
      </Card>

      <div role="tablist" aria-label="Event sections" className="flex gap-1 overflow-x-auto border-b border-line rise" style={{ "--i": 2 } as React.CSSProperties}>
        {[["overview", "Overview", null], ["plan", "Plan", t.total], ["availability", "Availability", null], ["bookings", "Bookings", nReady ? `${nBooked} · ${nReady} to book` : nBooked], ["runsheet", "Run sheet", null]].map(([k, label, n]) => (
          <button key={k as string} role="tab" aria-selected={tab === k} onClick={() => setTab(k as string)}
            className={`relative -mb-px shrink-0 cursor-pointer whitespace-nowrap px-4 py-3 font-semibold transition-colors ${tab === k ? "text-ice" : "text-muted hover:text-ink"}`}>
            {label as string}{n !== null && <span className="ml-2 rounded-full bg-white/10 px-2 py-0.5 text-xs tnum">{n}</span>}
            {tab === k && <span aria-hidden className="absolute inset-x-2 bottom-0 h-0.5 rounded-full bg-ice shadow-[0_0_12px_rgba(165,225,251,.8)]" />}
          </button>
        ))}
      </div>

      {tab === "plan" ? <PlanBuilder event={ev} />
        : tab === "availability" ? <AvailabilityTab event={ev} />
        : tab === "bookings" ? <BookingsTab event={ev} />
        : tab === "runsheet" ? <RunSheetTab event={ev} /> : (
        <div className="grid gap-5 lg:grid-cols-[1.5fr_1fr]">
          <div className="space-y-5">
            <Card i={3}>
              <p className="eyebrow mb-4">Sub-events</p>
              <ol className="relative space-y-4 border-l border-line pl-6">
                {[...ev.subEvents].sort((a, b) => a.startsAt.localeCompare(b.startsAt)).map((s) => {
                  const n = items.filter((i) => i.subEventId === s.id).length;
                  return (
                    <li key={s.id} className="relative">
                      <span aria-hidden className="absolute -left-[31px] top-1.5 size-3 rounded-full bg-ice shadow-[0_0_12px_rgba(165,225,251,.8)]" />
                      <div className="flex flex-wrap items-baseline justify-between gap-2">
                        <p className="font-semibold">{s.name}</p>
                        <p className="text-sm text-muted tnum">{fmtDate(s.startsAt)} · {fmtTime(s.startsAt)}–{fmtTime(s.endsAt)}</p>
                      </div>
                      <p className="text-sm text-muted">{s.venue || "Venue TBC"} · {n} line item{n === 1 ? "" : "s"}</p>
                    </li>
                  );
                })}
              </ol>
            </Card>

            <Card i={4}>
              <div className="flex items-center justify-between mb-4">
                <p className="eyebrow">Checklist</p>
                {ev.tasks.length > 0 && <span className="text-sm text-muted tnum">{done}/{ev.tasks.length} done</span>}
              </div>
              {ev.tasks.length === 0 ? (
                <Empty title="No checklist yet" body="Apply a template from the Plan tab to get a task checklist for this kind of event."
                  action={<button className="btn btn-primary btn-sm" onClick={() => setTab("plan")}>Go to plan</button>} />
              ) : (
                <div className="space-y-5">
                  {SECTIONS.filter((sec) => ev.tasks.some((x) => x.section === sec)).map((sec) => (
                    <div key={sec}>
                      <p className="text-sm font-semibold text-muted mb-2">{sec}</p>
                      <ul className="space-y-1">
                        {ev.tasks.filter((x) => x.section === sec).map((task) => (
                          <li key={task.id}>
                            <label className="flex min-h-11 cursor-pointer items-center gap-3 rounded-xl px-2 -mx-2 hover:bg-white/[.04]">
                              <input type="checkbox" checked={task.done} onChange={() => toggleTask(ev.id, task.id)} className="size-5 accent-[#a5e1fb]" />
                              <span className={task.done ? "text-faint line-through" : ""}>{task.title}</span>
                            </label>
                          </li>
                        ))}
                      </ul>
                    </div>
                  ))}
                </div>
              )}
            </Card>
          </div>

          <div className="space-y-5">
            <Card i={3}>
              <p className="eyebrow mb-4">Plan at a glance</p>
              <div className="grid grid-cols-2 gap-x-6 gap-y-5">
                <div><p className="text-sm text-muted">Line items</p><p className="text-3xl font-bold tnum">{t.total}</p></div>
                <div><p className="text-sm text-muted">Confirmed</p><p className="text-3xl font-bold tnum text-ice">{t.confirmed}</p></div>
                <div><p className="text-sm text-muted">Client price</p><p className="text-xl font-bold tnum">{inr(t.clientPrice)}</p></div>
                <div><p className="text-sm text-muted">Margin</p><p className="text-xl font-bold tnum">{t.marginPct.toFixed(0)}%</p></div>
              </div>
              <button className="btn btn-primary mt-5 w-full" onClick={() => setTab("plan")}>Open plan builder</button>
            </Card>
            {client && (
              <Card i={4}>
                <p className="eyebrow mb-3">Client</p>
                <p className="font-semibold">{client.name}</p>
                {client.company && <p className="text-sm text-muted">{client.company}</p>}
                <a href={`tel:${client.phone.replace(/\s/g, "")}`} className="mt-3 flex items-center gap-2 text-sm text-muted hover:text-ink"><Phone size={14} aria-hidden />{client.phone}</a>
                {client.notes && <p className="mt-3 text-sm text-faint">{client.notes}</p>}
              </Card>
            )}
            {ev.notes && <Card i={5}><p className="eyebrow mb-3">Notes</p><p className="text-sm text-muted leading-relaxed">{ev.notes}</p></Card>}
          </div>
        </div>
      )}
    </div>
  );
}

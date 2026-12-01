"use client";

import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { useStore, eventStart, planTotals } from "@/lib/store";
import { ACTIVITY, ORG } from "@/lib/seed";
import { ITEM_STATUS } from "@/lib/meta";
import { fmtDate, inrShort, istDayKey, num } from "@/lib/format";
import { Card, useNow } from "@/components/ui";

const ACTIVE = ["enquiry", "planning", "confirmed", "in_progress"];

export default function Overview() {
  const { events, items, clients } = useStore();
  const now = useNow();
  const t = now ?? 0;

  const upcoming = events
    .filter((e) => ACTIVE.includes(e.status) && eventStart(e) && new Date(eventStart(e)).getTime() > t)
    .sort((a, b) => eventStart(a).localeCompare(eventStart(b)));
  const next = upcoming[0];
  const active = events.filter((e) => ACTIVE.includes(e.status));
  const activeItems = items.filter((i) => active.some((e) => e.id === i.eventId));
  const totals = planTotals(activeItems);
  const openPlaceholders = totals.open;

  // readiness: the event with the most open work
  const focus = [...active].sort((a, b) => planTotals(items.filter((i) => i.eventId === b.id)).open - planTotals(items.filter((i) => i.eventId === a.id)).open)[0];
  const focusItems = focus ? items.filter((i) => i.eventId === focus.id && i.status !== "cancelled") : [];
  const ft = planTotals(focusItems);
  const pct = ft.total ? ft.confirmed / ft.total : 0;

  // next 6 months of events
  const months = Array.from({ length: 6 }, (_, k) => {
    const d = new Date(); d.setDate(1); d.setMonth(d.getMonth() + k);
    const key = istDayKey(d).slice(0, 7);
    return { key, label: d.toLocaleDateString("en-IN", { month: "short" }), count: events.filter((e) => e.status !== "cancelled" && eventStart(e).startsWith(key)).length,
      guests: events.filter((e) => e.status !== "cancelled" && eventStart(e).startsWith(key)).reduce((s, e) => s + e.guestCount, 0) };
  });
  const peak = months.reduce((a, b) => (b.guests > a.guests ? b : a), months[0]);
  const maxG = Math.max(1, ...months.map((m) => m.guests));

  const diff = next && now ? new Date(eventStart(next)).getTime() - now : 0;
  const dd = Math.floor(diff / 864e5), hh = Math.floor((diff % 864e5) / 36e5);
  const greeting = now ? (new Date(now).getHours() < 12 ? "Good morning" : new Date(now).getHours() < 17 ? "Good afternoon" : "Good evening") : "Welcome back";

  return (
    <div className="grid gap-5 lg:grid-cols-[1fr_380px]">
      {/* stage area: leave the light visible, float a few live facts in it */}
      <div className="flex flex-col gap-5 min-w-0">
        <div className="relative min-h-[300px] md:min-h-[460px]">
          {next && (
            <Link href={`/events/${next.id}`} className="chip bob absolute left-[4%] top-[18%] hover:border-ice/50" style={{ "--i": 0 } as React.CSSProperties}>
              Next · <span className="text-ice">{next.name}</span>
            </Link>
          )}
          {focus && (
            <Link href={`/events/${focus.id}?tab=plan`} className="chip bob absolute right-[3%] top-[44%] hidden sm:inline-flex hover:border-ice/50" style={{ "--i": 1 } as React.CSSProperties}>
              {focus.name.split(" ")[0]} · <span className="text-ice">{ft.open} open line items</span>
            </Link>
          )}
          <span className="chip bob absolute left-[12%] bottom-[22%] hidden sm:inline-flex" style={{ "--i": 2 } as React.CSSProperties}>
            Guests planned · <span className="tnum">{num(active.reduce((s, e) => s + e.guestCount, 0))}</span>
          </span>
          <div className="absolute bottom-0 left-0 rise">
            <p className="eyebrow">{now ? fmtDate(new Date(now).toISOString()) : " "}</p>
            <h1 className="mt-1 text-3xl md:text-4xl font-bold">{greeting}, {ORG.user.split(" ")[0]}</h1>
            <p className="mt-1 text-muted">{active.length} events in motion for {clients.length} clients.</p>
          </div>
        </div>

        <div className="grid gap-5 md:grid-cols-2">
          <Card i={3}>
            <div className="flex items-start justify-between gap-3">
              <p className="eyebrow">Plan readiness</p>
              {focus && <Link href={`/events/${focus.id}?tab=plan`} className="text-sm text-ice hover:underline inline-flex items-center gap-1">Open plan <ArrowRight size={14} /></Link>}
            </div>
            {focus ? (
              <div className="mt-4 flex items-center gap-6">
                <div className="relative size-28 shrink-0" role="img" aria-label={`${ft.confirmed} of ${ft.total} line items confirmed`}>
                  <svg viewBox="0 0 36 36" className="size-full -rotate-90">
                    <circle cx="18" cy="18" r="15.5" fill="none" stroke="rgb(255 255 255 / .08)" strokeWidth="4" />
                    <circle cx="18" cy="18" r="15.5" fill="none" stroke="var(--color-ice)" strokeWidth="4" strokeLinecap="round"
                      strokeDasharray={`${pct * 97.4} 97.4`} className="transition-[stroke-dasharray] duration-700" />
                  </svg>
                  <span className="absolute inset-0 grid place-items-center text-xl font-bold tnum">{ft.confirmed}/{ft.total}</span>
                </div>
                <div className="min-w-0">
                  <p className="font-semibold truncate">{focus.name}</p>
                  <ul className="mt-2 space-y-1 text-sm">
                    {focusItems.filter((i) => i.status !== "confirmed").slice(0, 4).map((i) => (
                      <li key={i.id} className="truncate">{i.category}{" "}
                        <span className={`font-semibold ${ITEM_STATUS[i.status].tone === "amber" ? "text-amber" : ITEM_STATUS[i.status].tone === "violet" ? "text-violet" : "text-coral"}`}>
                          {i.kind === "placeholder" && i.options.length ? `${i.options.length} options` : ITEM_STATUS[i.status].label.toLowerCase()}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            ) : <p className="mt-4 text-muted">No active events.</p>}
          </Card>

          <Card i={4}>
            <div className="flex items-start justify-between">
              <div>
                <p className="eyebrow">Guests by month</p>
                <p className="text-sm text-muted mt-1">Next 6 months, all events</p>
              </div>
              <p className="text-ice font-bold text-lg glow-text">peak {peak.label}</p>
            </div>
            <div className="mt-4 flex h-32 items-end gap-2" role="img" aria-label={months.map((m) => `${m.label}: ${m.guests} guests`).join(", ")}>
              {months.map((m, k) => (
                <div key={m.key} className="flex flex-1 flex-col items-center gap-1.5 h-full justify-end">
                  <span className="text-[11px] text-faint tnum">{m.guests ? num(m.guests) : ""}</span>
                  <div className={`bar-grow w-full rounded-md ${m.guests >= maxG * 0.6 ? "bg-ice shadow-[0_0_20px_-4px_rgba(165,225,251,.7)]" : "bg-white/15"}`}
                    style={{ height: `${Math.max(4, (m.guests / maxG) * 100)}%`, "--i": k } as React.CSSProperties} />
                  <span className="text-xs text-muted">{m.label}</span>
                </div>
              ))}
            </div>
          </Card>
        </div>
      </div>

      {/* right rail */}
      <div className="flex flex-col gap-5">
        <Card i={0}>
          <p className="eyebrow">Next event in</p>
          {next ? (
            <>
              <p className="mt-2 text-6xl font-bold text-ice glow-text tnum" aria-live="off">
                {now ? <>{dd}<span className="text-3xl">d</span> {String(hh).padStart(2, "0")}<span className="text-3xl">h</span></> : "—"}
              </p>
              <Link href={`/events/${next.id}`} className="mt-3 block text-muted hover:text-ink">
                {next.name} · {next.subEvents[0]?.venue}
              </Link>
            </>
          ) : <p className="mt-2 text-muted">Nothing scheduled.</p>}
        </Card>

        <Card i={1}>
          <div className="flex items-center justify-between">
            <p className="eyebrow">Pipeline</p>
            <Link href="/events" className="text-sm text-ice hover:underline inline-flex items-center gap-1">All events <ArrowRight size={14} /></Link>
          </div>
          <div className="mt-4 grid grid-cols-2 gap-x-6 gap-y-5">
            <div><p className="text-sm text-muted">Active events</p><p className="text-3xl font-bold tnum">{active.length}</p></div>
            <div><p className="text-sm text-muted">Client budgets</p><p className="text-3xl font-bold tnum">{inrShort(active.reduce((s, e) => s + e.budget, 0))}</p></div>
            <div><p className="text-sm text-muted">Planned margin</p><p className="text-3xl font-bold tnum">{totals.marginPct.toFixed(0)}%</p></div>
            <div><p className="text-sm text-muted">Open line items</p><p className={`text-3xl font-bold tnum ${openPlaceholders ? "text-amber" : ""}`}>{openPlaceholders}</p></div>
          </div>
        </Card>

        <Card i={2}>
          <p className="eyebrow">Activity</p>
          <ul className="mt-4 space-y-5">
            {ACTIVITY.map((a) => (
              <li key={a.text} className="flex gap-3">
                <span className="grid size-10 shrink-0 place-items-center rounded-full border border-line bg-white/5 text-xs font-bold">{a.who}</span>
                <div><p className="leading-snug">{a.text}</p><p className="mt-1 text-xs text-faint">{a.meta}</p></div>
              </li>
            ))}
          </ul>
        </Card>
      </div>
    </div>
  );
}

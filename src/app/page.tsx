"use client";

import Link from "next/link";
import { ArrowRight, CalendarDays, Plus } from "lucide-react";
import { useStore, eventStart, planTotals } from "@/lib/store";
import { ACTIVITY, ORG } from "@/lib/seed";
import { EVENT_STATUS, ITEM_STATUS } from "@/lib/meta";
import type { EventRec } from "@/lib/types";
import { fmtDate, fmtDay, inrShort, istDayKey, num } from "@/lib/format";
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
        <div className="relative flex flex-col justify-between gap-8 pt-28 md:pt-2 md:min-h-[470px]">
          <div className="rise max-w-md">
            <p className="eyebrow">{now ? fmtDate(new Date(now).toISOString()) : "\u00a0"}</p>
            <h1 className="mt-1 text-3xl md:text-[2.6rem] md:leading-tight font-bold">{greeting},<br className="hidden md:block" /> {ORG.user.split(" ")[0]}</h1>
            <p className="mt-2 text-muted">{active.length} events in motion for {clients.length} clients.</p>
            <div className="mt-5 flex flex-wrap gap-2">
              <Link href="/events/new" className="btn btn-primary"><Plus size={16} aria-hidden />New event</Link>
              <Link href="/events?view=calendar" className="btn btn-ghost !bg-white/[.04]"><CalendarDays size={16} aria-hidden />Calendar</Link>
            </div>
          </div>

          {next && (
            <Link href={`/events/${next.id}`} className="chip bob absolute right-[4%] top-[6%] hidden md:inline-flex hover:border-ice/50" style={{ "--i": 0 } as React.CSSProperties}>
              <span className="relative flex size-2"><span className="pulse-ring absolute inset-0 rounded-full bg-ice" /><span className="relative size-2 rounded-full bg-ice" /></span>
              Next · <span className="text-ice">{next.name}</span>
            </Link>
          )}
          {focus && (
            <Link href={`/events/${focus.id}?tab=plan`} className="chip bob absolute right-[16%] top-[38%] hidden lg:inline-flex hover:border-ice/50" style={{ "--i": 1 } as React.CSSProperties}>
              {focus.name.split(" ")[0]} · <span className="text-amber">{ft.open} open line items</span>
            </Link>
          )}

          <StageStrip events={events} now={now} />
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

const DAYS = 30;
const DOT = { ice: "bg-ice text-ice", amber: "bg-amber text-amber", mint: "bg-mint text-mint", slate: "bg-[#9db0c2] text-[#9db0c2]", coral: "bg-coral text-coral", violet: "bg-violet text-violet" } as const;

// "Next 30 days" stage: the beam lands on this strip; each event glows at its date
function StageStrip({ events, now }: { events: EventRec[]; now: number | null }) {
  if (!now) return <div className="h-[168px]" />;
  const start = new Date(`${istDayKey(new Date(now))}T00:00:00+05:30`).getTime();
  const span = DAYS * 864e5;
  const marks = events
    .filter((e) => e.status !== "cancelled")
    .map((e) => {
      const s = e.subEvents.map((x) => new Date(x.startsAt).getTime()).filter((ms) => ms >= start && ms < start + span).sort()[0];
      return s ? { e, ms: s, pct: ((s - start) / span) * 100 } : null;
    })
    .filter((m): m is NonNullable<typeof m> => !!m)
    .sort((a, b) => a.ms - b.ms);
  // two label rows; a label (~28% of the strip wide) goes in the first row where it doesn't overlap
  const W = 28;
  const rowEnd = [-100, -100];
  const placed = marks.map((m) => {
    const left = m.pct < 12 ? m.pct : m.pct > 84 ? m.pct - W : m.pct - W / 2;
    const row = left > rowEnd[0] + 1 ? 0 : left > rowEnd[1] + 1 ? 1 : rowEnd[0] < rowEnd[1] ? 0 : 1;
    rowEnd[row] = left + W;
    return { ...m, row };
  });
  const guests = marks.reduce((s, m) => s + m.e.guestCount, 0);
  const ticks = [0, 7, 14, 21, 28];

  return (
    <section aria-label="Next 30 days" className="glass sweep rise relative overflow-hidden px-5 pt-4 pb-3" style={{ "--i": 2 } as React.CSSProperties}>
      <div className="flex items-baseline justify-between gap-3">
        <p className="eyebrow">Next 30 days</p>
        <p className="text-sm text-muted"><span className="text-ink font-semibold tnum">{marks.length}</span> events · <span className="text-ink font-semibold tnum">{num(guests)}</span> guests</p>
      </div>
      <div className="relative mt-2 h-[112px]">
        {/* baseline with day ticks */}
        <div aria-hidden className="absolute inset-x-0 bottom-6 h-px bg-gradient-to-r from-ice/60 via-ice/25 to-transparent" />
        {Array.from({ length: DAYS + 1 }, (_, d) => (
          <span key={d} aria-hidden className={`absolute bottom-6 w-px ${d % 7 === 0 ? "h-2.5 bg-ice/40" : "h-1.5 bg-white/15"}`} style={{ left: `${(d / DAYS) * 100}%` }} />
        ))}
        {ticks.map((d) => (
          <span key={d} className="absolute bottom-0 text-[11px] text-faint tnum -translate-x-1/2 first:translate-x-0" style={{ left: `${(d / DAYS) * 100}%` }}>
            {d === 0 ? "Today" : fmtDay(new Date(start + d * 864e5).toISOString())}
          </span>
        ))}
        {/* now marker */}
        <span aria-hidden className="absolute bottom-[21px] left-0 size-2.5 rounded-full bg-ice shadow-[0_0_14px_3px_rgba(165,225,251,.7)]" />

        {placed.map(({ e, ms, pct, row }, k) => {
          const tone = EVENT_STATUS[e.status].tone;
          const align = pct < 12 ? "translate-x-0" : pct > 84 ? "-translate-x-full" : "-translate-x-1/2";
          return (
            <Link key={e.id} href={`/events/${e.id}`} className="group absolute bottom-6 rise" style={{ left: `${pct}%`, "--i": k + 3 } as React.CSSProperties}
              aria-label={`${e.name}, ${fmtDay(new Date(ms).toISOString())}, ${EVENT_STATUS[e.status].label}`}>
              <span aria-hidden className={`absolute bottom-0 left-0 w-px -translate-x-1/2 bg-gradient-to-t from-white/40 to-transparent ${row ? "h-[66px]" : "h-[30px]"}`} />
              <span aria-hidden className="absolute bottom-0 left-0 -translate-x-1/2 translate-y-1/2">
                <span className={`relative flex size-3 rounded-full ${DOT[tone]} shadow-[0_0_14px_2px_currentColor] ring-4 ring-[#0b1622]/70`}>
                  {k === 0 && <span className={`pulse-ring absolute inset-0 rounded-full ${DOT[tone]}`} />}
                </span>
              </span>
              <span className={`absolute left-0 ${align} ${row ? "bottom-[62px]" : "bottom-[26px]"} hidden sm:flex items-center gap-1.5 whitespace-nowrap rounded-full border border-white/10 bg-white/[.06] px-2.5 py-1 text-xs font-medium backdrop-blur-md transition-colors group-hover:border-ice/50 group-hover:bg-ice/10 group-focus-visible:border-ice/60`}>
                <span className={`size-1.5 rounded-full ${DOT[tone]}`} aria-hidden />
                <span className="max-w-[170px] truncate">{e.name}</span>
                <span className="text-faint tnum">{fmtDay(new Date(ms).toISOString())}</span>
              </span>
            </Link>
          );
        })}
        {placed.length === 0 && <p className="absolute inset-x-0 top-6 text-center text-sm text-muted">Nothing scheduled in the next 30 days.</p>}
      </div>
    </section>
  );
}

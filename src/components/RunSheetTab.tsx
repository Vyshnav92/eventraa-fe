"use client";

import { Link2, Printer, Users } from "lucide-react";
import { useStore } from "@/lib/store";
import { categoryIcon } from "@/lib/meta";
import type { EventRec, PlanItem } from "@/lib/types";
import { fmtDate, fmtTime } from "@/lib/format";
import { Badge, Card, Empty } from "./ui";

// EM-32: event-day run sheet. Times are editable inline; printable and shareable.
export default function RunSheetTab({ event }: { event: EventRec }) {
  const { items, saveItem, notify } = useStore();
  const rows = items.filter((i) => i.eventId === event.id && i.kind !== "placeholder" && i.status !== "cancelled");
  const subs = [...event.subEvents].sort((a, b) => a.startsAt.localeCompare(b.startsAt));
  const groups = [
    ...subs.map((s) => ({ key: s.id, title: s.name, sub: `${fmtDate(s.startsAt)} · ${fmtTime(s.startsAt)}–${fmtTime(s.endsAt)} · ${s.venue || "Venue TBC"}`, items: rows.filter((i) => i.subEventId === s.id) })),
    { key: "all", title: "All functions", sub: "Vendors working across the whole event", items: rows.filter((i) => !i.subEventId) },
  ].filter((g) => g.items.length);
  const byTime = (a: PlanItem, b: PlanItem) => (a.arrival ?? "99").localeCompare(b.arrival ?? "99");
  const set = (i: PlanItem, k: "arrival" | "setup" | "teardown" | "contact", v: string) => saveItem({ ...i, [k]: v || undefined });

  return (
    <div className="space-y-5">
      <div className="no-print flex flex-wrap items-center justify-between gap-3 rise">
        <p className="text-sm text-muted">Arrival, setup and teardown for every vendor and crew, with the on-site contact. Edit any time; it saves as you type.</p>
        <div className="flex gap-2">
          <button className="btn btn-ghost" onClick={() => { navigator.clipboard?.writeText(window.location.href); notify("Run sheet link copied"); }}><Link2 size={16} aria-hidden />Copy link</button>
          <button className="btn btn-primary" onClick={() => window.print()}><Printer size={16} aria-hidden />Print</button>
        </div>
      </div>

      <div className="print-only hidden">
        <h1 className="text-2xl font-bold">{event.name} · Run sheet</h1>
        <p>{event.location} · {event.guestCount} guests</p>
      </div>

      {groups.length === 0 ? <Card><Empty title="Nothing to schedule yet" body="Confirmed line items from the plan appear here so you can set their arrival and setup times." /></Card>
        : groups.map((g, k) => (
          <Card key={g.key} i={k} className="!p-0 overflow-hidden print-card">
            <div className="border-b border-line px-5 py-3.5">
              <h2 className="font-semibold">{g.title}</h2>
              <p className="text-sm text-muted">{g.sub}</p>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[860px] table-fixed text-sm">
                <thead>
                  <tr className="text-left text-xs text-muted">
                    <th scope="col" className="w-[32%] px-5 py-2.5 font-semibold">Vendor / crew</th>
                    <th scope="col" className="w-[150px] px-3 py-2.5 font-semibold">Arrives</th>
                    <th scope="col" className="w-[150px] px-3 py-2.5 font-semibold">Setup ready by</th>
                    <th scope="col" className="w-[150px] px-3 py-2.5 font-semibold">Teardown</th>
                    <th scope="col" className="px-3 py-2.5 font-semibold">On-site contact</th>
                  </tr>
                </thead>
                <tbody>
                  {[...g.items].sort(byTime).map((i) => {
                    const Icon = categoryIcon(i.category);
                    return (
                      <tr key={i.id} className="border-t border-line align-top">
                        <th scope="row" className="px-5 py-3 text-left font-normal">
                          <span className="flex items-start gap-3">
                            <span className="mt-0.5 grid size-8 shrink-0 place-items-center rounded-lg bg-white/5 text-ice">{i.kind === "labour" ? <Users size={15} aria-hidden /> : <Icon size={15} aria-hidden />}</span>
                            <span className="min-w-0">
                              <span className="block font-semibold">{i.vendorName ?? (i.kind === "internal" ? "Our team" : i.title)}</span>
                              <span className="block text-xs text-muted">{i.title}</span>
                              {i.roles && <span className="mt-1 flex flex-wrap gap-1">{i.roles.map((r) => <Badge key={r.role} tone="violet">{r.headcount} × {r.role}</Badge>)}</span>}
                              {i.status !== "confirmed" && <span className="mt-1 block text-[11px] text-amber">Not confirmed yet</span>}
                            </span>
                          </span>
                        </th>
                        {(["arrival", "setup", "teardown"] as const).map((k) => (
                          <td key={k} className="px-3 py-3">
                            <label><span className="sr-only">{k} time for {i.vendorName ?? i.title}</span>
                              <input type="time" className="field !min-h-9 !py-1 !pr-2 w-full tnum" value={i[k] ?? ""} onChange={(e) => set(i, k, e.target.value)} />
                            </label>
                          </td>
                        ))}
                        <td className="px-3 py-3">
                          <label><span className="sr-only">On-site contact for {i.vendorName ?? i.title}</span>
                            <input className="field !min-h-9 !py-1 w-full" value={i.contact ?? ""} onChange={(e) => set(i, "contact", e.target.value)} placeholder="Name · phone" />
                          </label>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </Card>
        ))}
    </div>
  );
}

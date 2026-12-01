"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import type { Avail, Booking, Client, EventRec, EventType, Message, PlanItem, PlanOption, ServiceStatus, Slot } from "./types";
import { seed } from "./seed";
import { TEMPLATES } from "./templates";
import { inr, uid } from "./format";
import { cellKey, parseRes } from "./availability";

// Demo store: in-memory only, resets on reload (as agreed). Swap these actions for API calls later.
function useStoreValue() {
  const [data, setData] = useState(seed);
  const dataRef = useRef(data);
  dataRef.current = data;
  const [toast, setToast] = useState<{ id: number; text: string } | null>(null);
  // results of availability checks; overrides the vendor's calendar (key = cellKey)
  const [avail, setAvail] = useState<Record<string, { status: Avail | "pending"; at: number }>>({});

  const notify = useCallback((text: string) => {
    const id = Date.now();
    setToast({ id, text });
    setTimeout(() => setToast((t) => (t?.id === id ? null : t)), 3500);
  }, []);

  const templateParts = (ev: EventRec, items: PlanItem[], type: EventType) => {
    const tpl = TEMPLATES[type];
    if (!tpl) return { newItems: [], newTasks: [] };
    const haveCats = new Set(items.filter((i) => i.eventId === ev.id).map((i) => i.category));
    const haveTasks = new Set(ev.tasks.map((t) => t.title));
    return {
      newItems: tpl.items.filter((t) => !haveCats.has(t.category)).map<PlanItem>((t) => ({
        id: uid(), eventId: ev.id, category: t.category, kind: "placeholder", title: t.title, inclusions: "", quantity: 1,
        vendorCost: 0, clientPrice: 0, status: "needed", payment: "unpaid", notes: "", attachments: [], options: [],
      })),
      newTasks: tpl.tasks.filter((t) => !haveTasks.has(t.title)).map((t) => ({ id: uid(), ...t, done: false })),
    };
  };

  const actions = useMemo(() => ({
    notify,
    addClient(c: Omit<Client, "id">) {
      const client = { ...c, id: uid() };
      setData((d) => ({ ...d, clients: [...d.clients, client] }));
      return client;
    },
    updateClient(id: string, patch: Partial<Client>) {
      setData((d) => ({ ...d, clients: d.clients.map((c) => (c.id === id ? { ...c, ...patch } : c)) }));
    },
    addEvent(e: Omit<EventRec, "id" | "tasks" | "templateApplied">, applyTemplate: boolean) {
      const ev: EventRec = { ...e, id: uid(), tasks: [] };
      const { newItems, newTasks } = applyTemplate ? templateParts(ev, [], ev.type) : { newItems: [], newTasks: [] };
      const full = applyTemplate ? { ...ev, tasks: newTasks, templateApplied: ev.type } : ev;
      setData((d) => ({ ...d, events: [...d.events, full], items: [...d.items, ...newItems] }));
      return full;
    },
    updateEvent(id: string, patch: Partial<EventRec>) {
      setData((d) => ({ ...d, events: d.events.map((e) => (e.id === id ? { ...e, ...patch } : e)) }));
    },
    applyTemplate(eventId: string, type: EventType) {
      const cur = dataRef.current;
      const { newItems, newTasks } = templateParts(cur.events.find((e) => e.id === eventId)!, cur.items, type);
      setData((d) => ({
        ...d,
        items: [...d.items, ...newItems],
        events: d.events.map((e) => (e.id === eventId ? { ...e, tasks: [...e.tasks, ...newTasks], templateApplied: type } : e)),
      }));
      return newItems.length + newTasks.length;
    },
    toggleTask(eventId: string, taskId: string) {
      setData((d) => ({
        ...d,
        events: d.events.map((e) => (e.id !== eventId ? e : { ...e, tasks: e.tasks.map((t) => (t.id === taskId ? { ...t, done: !t.done } : t)) })),
      }));
    },
    saveItem(item: PlanItem) {
      setData((d) => ({
        ...d,
        items: d.items.some((i) => i.id === item.id) ? d.items.map((i) => (i.id === item.id ? item : i)) : [...d.items, item],
      }));
    },
    removeItem(id: string) {
      setData((d) => ({ ...d, items: d.items.filter((i) => i.id !== id) }));
    },
    // EM-13: picking an option turns the placeholder into a real line item; other options are dropped
    chooseOption(itemId: string, opt: PlanOption) {
      setData((d) => ({
        ...d,
        items: d.items.map((i) => i.id !== itemId ? i : {
          ...i, kind: opt.vendorId ? "booking" : "offplatform", vendorId: opt.vendorId, vendorName: opt.vendorName, vendorPhone: opt.vendorPhone,
          vendorCost: opt.vendorCost, clientPrice: opt.clientPrice, inclusions: i.inclusions || opt.note || "", status: "needed", options: [], // booked from the Bookings tab
        }),
      }));
    },
  }), [notify]);

  // ---- 7.3 / 7.4: the vendor side is simulated with timers (WhatsApp replies, Razorpay, vendor accepts) ----
  const sim = useMemo(() => {
    const later = (ms: number, fn: () => void) => window.setTimeout(fn, ms);
    const jitter = (a: number, b: number) => a + Math.random() * (b - a);
    const patchItem = (id: string, fn: (i: PlanItem) => Partial<PlanItem>) =>
      setData((d) => ({ ...d, items: d.items.map((i) => (i.id === id ? { ...i, ...fn(i) } : i)) }));
    const patchBooking = (id: string, fn: (b: Booking, i: PlanItem) => Partial<Booking>, item: (i: PlanItem) => Partial<PlanItem> = () => ({})) =>
      patchItem(id, (i) => (i.booking ? { ...item(i), booking: { ...i.booking, ...fn(i.booking, i) } } : {}));
    const m = (from: Message["from"], text: string): Message => ({ id: uid(), from, text, at: Date.now() });
    const vendorOf = (i?: PlanItem) => dataRef.current.vendors.find((v) => v.id === i?.vendorId);
    const newRef = () => `EVR-${24200 + Math.floor(Math.random() * 9000)}`;

    // vendor accepts a hold or request-to-book a few seconds later
    const scheduleAccept = (itemId: string, mode: "hold" | "request", vendorName: string, holdHours: number) => later(jitter(3000, 5500), () => {
      if (mode === "hold") {
        const until = Date.now() + holdHours * 36e5;
        patchBooking(itemId, (b) => ({ service: "on_hold", holdExpiresAt: until, messages: [...b.messages, m("vendor", `Holding it for you for ${holdHours} hours. Confirm and pay the advance to lock it in.`)] }), () => ({ status: "on_hold" }));
        notify(`${vendorName} accepted your hold`);
      } else {
        patchBooking(itemId, (b) => ({ service: "confirmed", messages: [...b.messages, m("vendor", "Confirmed from our side. Looking forward to it!")] }), () => ({ status: "confirmed" }));
        notify(`${vendorName} confirmed the booking`);
      }
    });

    const reply = (text: string) =>
      /time|arriv|reach|setup/i.test(text) ? "Our team will reach by the run-sheet time. I'll share the lead's number the day before."
        : /price|cost|discount|rate/i.test(text) ? "Let me check with the owner and send a revised quote here."
        : /\?/.test(text) ? "Yes, that works for us. I've noted it on the booking."
        : "Noted, we'll take care of it.";

    return {
      toggleShortlist(eventId: string, res: string) {
        setData((d) => {
          const list = d.shortlists[eventId] ?? [];
          return { ...d, shortlists: { ...d.shortlists, [eventId]: list.includes(res) ? list.filter((r) => r !== res) : [...list, res] } };
        });
      },
      // AV-22 / EM-21: ask on WhatsApp; replies come back over a few seconds and update the board
      checkAvailability(cells: { res: string; day: string; slot?: Slot }[]) {
        if (!cells.length) return;
        const now = Date.now();
        setAvail((a) => ({ ...a, ...Object.fromEntries(cells.map((c) => [cellKey(c.res, c.day, c.slot), { status: "pending" as const, at: now }])) }));
        let left = cells.length, yes = 0;
        cells.forEach((c) => later(jitter(1500, 6500), () => {
          const isHall = c.res.includes(":");
          const ok = Math.random() < 0.72;
          const status: Avail = ok ? (!isHall && Math.random() < 0.3 ? "limited" : "available") : "booked";
          if (ok) yes++;
          setAvail((a) => ({ ...a, [cellKey(c.res, c.day, c.slot)]: { status, at: Date.now() } }));
          // a reply also marks the vendor's calendar fresh again (Flow C)
          const { vendorId } = parseRes(c.res);
          setData((d) => ({ ...d, vendors: d.vendors.map((v) => (v.id === vendorId ? { ...v, calendarAgeDays: 0 } : v)) }));
          if (--left === 0) notify(`${cells.length} ${cells.length === 1 ? "reply" : "replies"} in · ${yes} available`);
        }));
        notify(`Sent ${cells.length} WhatsApp availability ${cells.length === 1 ? "check" : "checks"}`);
      },
      // EM-20 / EM-22: add a vendor (or hall) to the plan; joins an open placeholder as an option when there is one
      addVendorToPlan(eventId: string, vendorId: string, opts: { subEventId?: string; hallId?: string; startsAt?: string; hold?: boolean } = {}) {
        const cur = dataRef.current;
        const v = cur.vendors.find((x) => x.id === vendorId)!;
        const ev = cur.events.find((e) => e.id === eventId)!;
        const hall = v.halls?.find((h) => h.id === opts.hallId);
        const est = hall ? hall.pricePerSlot : v.startingPrice * (/plate|guest/.test(v.priceUnit) ? ev.guestCount : 1);
        const price = Math.round((est * 1.15) / 1000) * 1000;
        const ph = cur.items.find((i) => i.eventId === eventId && i.kind === "placeholder" && i.category === v.category);
        if (ph && !opts.hold) {
          if (ph.options.some((o) => o.vendorId === vendorId)) return notify(`${v.name} is already an option`);
          patchItem(ph.id, (i) => ({ status: "options", options: [...i.options, { id: uid(), vendorId, vendorName: v.name, vendorCost: est, clientPrice: price, note: hall ? hall.name : undefined }] }));
          return notify(`${v.name} added as an option for ${ph.title}`);
        }
        const id = uid();
        const item: PlanItem = {
          id, eventId, category: v.category, kind: "booking", title: hall ? `${hall.name}${opts.subEventId ? ` · ${ev.subEvents.find((s) => s.id === opts.subEventId)?.name}` : ""}` : v.category,
          vendorId, vendorName: v.name, hallId: opts.hallId, subEventId: opts.subEventId, startsAt: opts.startsAt, inclusions: "", quantity: 1,
          vendorCost: est, clientPrice: price, status: opts.hold ? "requested" : "needed", payment: "unpaid", notes: "", attachments: [], options: [],
          booking: opts.hold ? { ref: newRef(), mode: "hold", service: "requested", depositPct: v.depositPct, createdAt: Date.now(), changes: [],
            messages: [m("system", `Hold requested from ${v.name}. They usually reply in ${v.responseMins < 60 ? `${v.responseMins} min` : `${Math.round(v.responseMins / 60)} h`}.`)] } : undefined,
        };
        setData((d) => ({ ...d, items: [...d.items, item] }));
        if (opts.hold) { scheduleAccept(id, "hold", v.name, v.holdHours); notify(`Hold requested on ${hall?.name ?? v.name}`); }
        else notify(`${v.name} added to the plan`);
      },
      // EM-30: hold, request to book, or instant book (instant goes through the payment step first)
      book(itemId: string, mode: "hold" | "request" | "instant") {
        const it = dataRef.current.items.find((i) => i.id === itemId);
        const v = vendorOf(it);
        if (!it || !v) return;
        const deposit = Math.round((it.vendorCost * v.depositPct) / 100);
        const booking: Booking = {
          ref: newRef(), mode, service: mode === "instant" ? "advance_paid" : "requested", depositPct: v.depositPct, createdAt: Date.now(), changes: [],
          messages: [mode === "instant"
            ? m("system", `Instant booking confirmed. Advance of ${inr(deposit)} paid via Razorpay.`)
            : m("system", `${mode === "hold" ? "Hold" : "Booking"} requested. ${v.name} usually replies in ${v.responseMins < 60 ? `${v.responseMins} min` : `${Math.round(v.responseMins / 60)} h`}.`)],
        };
        patchItem(itemId, () => ({ booking, status: mode === "instant" ? "confirmed" : "requested", payment: mode === "instant" ? "advance" : "unpaid" }));
        if (mode === "instant") notify(`Booked ${v.name} · ${booking.ref}`);
        else { scheduleAccept(itemId, mode, v.name, v.holdHours); notify(mode === "hold" ? "Hold requested" : "Booking request sent"); }
      },
      payAdvance(itemId: string) {
        const it = dataRef.current.items.find((i) => i.id === itemId);
        const deposit = Math.round(((it?.vendorCost ?? 0) * (it?.booking?.depositPct ?? 0)) / 100);
        patchBooking(itemId, (b) => ({ service: "advance_paid", holdExpiresAt: undefined, messages: [...b.messages, m("system", `Advance of ${inr(deposit)} paid via Razorpay. Booking confirmed.`)] }),
          () => ({ status: "confirmed", payment: "advance" }));
        notify("Advance paid · booking confirmed");
      },
      // AV-11: one extension per hold
      extendHold(itemId: string) {
        const it = dataRef.current.items.find((i) => i.id === itemId);
        const v = vendorOf(it);
        patchBooking(itemId, (b) => ({ holdExtended: true, messages: [...b.messages, m("em", "Could we extend the hold? The client needs a little more time.")] }));
        later(jitter(2500, 4000), () => {
          patchBooking(itemId, (b) => ({ holdExpiresAt: (b.holdExpiresAt ?? Date.now()) + 24 * 36e5, messages: [...b.messages, m("vendor", "Sure, extended by 24 hours. That's the only extension we can give.")] }));
          notify(`${v?.name ?? "Vendor"} extended the hold by 24 h`);
        });
      },
      // EM-31: vendors move their own bookings; the EM moves off-platform and internal ones
      setService(itemId: string, service: ServiceStatus) {
        patchBooking(itemId, () => ({ service }), (i) => ({
          status: service === "requested" ? "requested" : service === "on_hold" ? "on_hold" : "confirmed",
          payment: service === "advance_paid" && i.payment === "unpaid" ? "advance" : i.payment,
        }));
      },
      // off-platform / internal items get a booking record so they can be tracked too
      trackManual(itemId: string) {
        patchItem(itemId, () => ({ status: "confirmed", booking: { ref: newRef(), mode: "manual", service: "confirmed", depositPct: 0, createdAt: Date.now(), messages: [], changes: [] } }));
      },
      // EM-34
      sendMessage(itemId: string, text: string) {
        patchBooking(itemId, (b) => ({ messages: [...b.messages, m("em", text)] }));
        later(jitter(1800, 3200), () => patchBooking(itemId, (b) => ({ messages: [...b.messages, m("vendor", reply(text))] })));
      },
      // EM-35: vendor approves or rejects; the price difference is recorded on the booking
      requestChange(itemId: string, summary: string, priceDelta: number) {
        const id = uid();
        patchBooking(itemId, (b) => ({ changes: [...b.changes, { id, summary, priceDelta, status: "pending", at: Date.now() }], messages: [...b.messages, m("system", `Change requested: ${summary}`)] }));
        later(jitter(3000, 5000), () => {
          const ok = Math.random() < 0.8;
          patchBooking(itemId,
            (b) => ({ changes: b.changes.map((c) => (c.id === id ? { ...c, status: ok ? "approved" : "rejected" } : c)),
              messages: [...b.messages, m("vendor", ok ? `Approved: ${summary}.${priceDelta ? ` Price difference ${priceDelta > 0 ? "+" : "−"}${inr(Math.abs(priceDelta))}.` : ""}` : `Sorry, we can't do "${summary}" for this date.`)] }),
            (i) => (ok ? { vendorCost: i.vendorCost + priceDelta } : {}));
          notify(ok ? "Change approved by vendor" : "Change rejected by vendor");
        });
      },
    };
  }, [notify]);

  return { ...data, avail, toast, ...actions, ...sim };
}

type Store = ReturnType<typeof useStoreValue>;
const Ctx = createContext<Store | null>(null);

export function StoreProvider({ children }: { children: ReactNode }) {
  const value = useStoreValue();
  // seed uses today's date and random ids, so render client-only to avoid hydration mismatches
  const [ready, setReady] = useState(false);
  useEffect(() => setReady(true), []);
  return <Ctx.Provider value={value}>{ready ? children : null}</Ctx.Provider>;
}

export function useStore() {
  const s = useContext(Ctx);
  if (!s) throw new Error("useStore outside StoreProvider");
  return s;
}

// Derived helpers
export const eventStart = (e: EventRec) => e.subEvents.map((s) => s.startsAt).sort()[0] ?? "";
export const eventEnd = (e: EventRec) => e.subEvents.map((s) => s.endsAt).sort().at(-1) ?? "";
export const planTotals = (items: PlanItem[]) => {
  const live = items.filter((i) => i.status !== "cancelled");
  const clientPrice = live.reduce((s, i) => s + i.clientPrice, 0);
  const vendorCost = live.reduce((s, i) => s + i.vendorCost, 0);
  return {
    clientPrice, vendorCost, margin: clientPrice - vendorCost,
    marginPct: clientPrice ? ((clientPrice - vendorCost) / clientPrice) * 100 : 0,
    open: live.filter((i) => i.kind === "placeholder").length,
    confirmed: live.filter((i) => i.status === "confirmed").length,
    total: live.length,
  };
};

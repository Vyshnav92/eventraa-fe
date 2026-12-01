"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import type { Client, EventRec, EventType, PlanItem, PlanOption } from "./types";
import { seed, VENDORS } from "./seed";
import { TEMPLATES } from "./templates";
import { uid } from "./format";

// Demo store: in-memory only, resets on reload (as agreed). Swap these actions for API calls later.
function useStoreValue() {
  const [data, setData] = useState(seed);
  const dataRef = useRef(data);
  dataRef.current = data;
  const [toast, setToast] = useState<{ id: number; text: string } | null>(null);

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
          vendorCost: opt.vendorCost, clientPrice: opt.clientPrice, inclusions: i.inclusions || opt.note || "", status: "requested", options: [],
        }),
      }));
    },
  }), [notify]);

  return { ...data, vendors: VENDORS, toast, ...actions };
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

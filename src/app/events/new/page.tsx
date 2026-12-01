"use client";

import Link from "next/link";
import { Suspense, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowLeft, Plus, Trash2, Wand2 } from "lucide-react";
import { useStore } from "@/lib/store";
import { EVENT_TYPES } from "@/lib/meta";
import { TEMPLATES } from "@/lib/templates";
import type { EventType, SubEvent } from "@/lib/types";
import { fromLocalInput, uid } from "@/lib/format";
import { Card, Field, Modal } from "@/components/ui";
import ClientForm from "@/components/ClientForm";

export default function NewEventPage() {
  return <Suspense><NewEvent /></Suspense>;
}

type SubDraft = { id: string; name: string; start: string; end: string; venue: string };
const blankSub = (name = "Main event"): SubDraft => ({ id: uid(), name, start: "", end: "", venue: "" });

function NewEvent() {
  const { clients, addClient, addEvent, notify } = useStore();
  const router = useRouter();
  const params = useSearchParams();
  const [f, setF] = useState({ clientId: params.get("client") ?? "", name: "", type: "wedding" as EventType, location: "", guestCount: "", budget: "", notes: "" });
  const [subs, setSubs] = useState<SubDraft[]>([blankSub()]);
  const [useTemplate, setUseTemplate] = useState(true);
  const [clientOpen, setClientOpen] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const tpl = TEMPLATES[f.type];

  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => setF({ ...f, [k]: e.target.value });
  const setSub = (id: string, k: keyof SubDraft, v: string) => setSubs((s) => s.map((x) => (x.id === id ? { ...x, [k]: v } : x)));

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const err: Record<string, string> = {};
    if (!f.clientId) err.clientId = "Pick a client, or add a new one.";
    if (!f.name.trim()) err.name = "Give the event a name.";
    if (!(+f.guestCount > 0)) err.guestCount = "Enter the expected number of guests.";
    if (f.budget && !(+f.budget >= 0)) err.budget = "Enter the budget in rupees.";
    subs.forEach((s) => {
      if (!s.name.trim()) err[`${s.id}name`] = "Name this sub-event.";
      if (!s.start) err[`${s.id}start`] = "Pick a start time.";
      if (s.end && s.start && s.end <= s.start) err[`${s.id}end`] = "End must be after start.";
    });
    setErrors(err);
    if (Object.keys(err).length) {
      document.querySelector<HTMLElement>("[aria-invalid='true']")?.focus();
      return;
    }
    const subEvents: SubEvent[] = subs.map((s) => ({
      id: s.id, name: s.name.trim(), venue: s.venue.trim(),
      startsAt: fromLocalInput(s.start), endsAt: fromLocalInput(s.end || s.start),
    }));
    const ev = addEvent({
      clientId: f.clientId, name: f.name.trim(), type: f.type, status: "enquiry", location: f.location.trim(),
      guestCount: +f.guestCount, budget: +f.budget || 0, notes: f.notes.trim(), subEvents,
    }, useTemplate && !!tpl);
    notify(useTemplate && tpl ? `Event created with the ${EVENT_TYPES[f.type]} template` : "Event created");
    router.push(`/events/${ev.id}?tab=plan`);
  };

  return (
    <div className="mx-auto max-w-4xl space-y-5">
      <div className="rise">
        <Link href="/events" className="inline-flex items-center gap-1.5 text-sm text-muted hover:text-ink"><ArrowLeft size={15} aria-hidden />Events</Link>
        <h1 className="mt-2 text-3xl font-bold">New event</h1>
      </div>

      <form onSubmit={submit} noValidate className="space-y-5">
        <Card i={1}>
          <h2 className="eyebrow mb-4">Client and basics</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Client" required error={errors.clientId}>
              {(id, d) => (
                <div className="flex gap-2">
                  <select id={id} aria-describedby={d} aria-invalid={!!errors.clientId} className="field" value={f.clientId} onChange={set("clientId")}>
                    <option value="">Select a client</option>
                    {clients.map((c) => <option key={c.id} value={c.id}>{c.name}{c.company ? ` · ${c.company}` : ""}</option>)}
                  </select>
                  <button type="button" className="btn btn-ghost shrink-0" onClick={() => setClientOpen(true)}><Plus size={15} aria-hidden />New</button>
                </div>
              )}
            </Field>
            <Field label="Event type" required>
              {(id) => (
                <select id={id} className="field" value={f.type} onChange={set("type")}>
                  {Object.entries(EVENT_TYPES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                </select>
              )}
            </Field>
            <Field label="Event name" required error={errors.name} className="sm:col-span-2">
              {(id, d) => <input id={id} aria-describedby={d} aria-invalid={!!errors.name} className="field" value={f.name} onChange={set("name")} placeholder="e.g. Anjali & Rohan Wedding" />}
            </Field>
            <Field label="Location" hint="City or area">
              {(id, d) => <input id={id} aria-describedby={d} className="field" value={f.location} onChange={set("location")} placeholder="Kochi" />}
            </Field>
            <div className="grid grid-cols-2 gap-4">
              <Field label="Guests" required error={errors.guestCount}>
                {(id, d) => <input id={id} aria-describedby={d} aria-invalid={!!errors.guestCount} type="number" min={1} inputMode="numeric" className="field tnum" value={f.guestCount} onChange={set("guestCount")} />}
              </Field>
              <Field label="Client budget (₹)" error={errors.budget}>
                {(id, d) => <input id={id} aria-describedby={d} aria-invalid={!!errors.budget} type="number" min={0} inputMode="numeric" className="field tnum" value={f.budget} onChange={set("budget")} />}
              </Field>
            </div>
          </div>
        </Card>

        <Card i={2}>
          <div className="mb-4 flex items-center justify-between gap-3">
            <div>
              <h2 className="eyebrow">Dates and sub-events</h2>
              <p className="mt-1 text-sm text-muted">Each function gets its own date, time and venue, e.g. haldi, sangeet, wedding, reception.</p>
            </div>
            <button type="button" className="btn btn-ghost btn-sm shrink-0" onClick={() => setSubs([...subs, blankSub("")])}><Plus size={14} aria-hidden />Add sub-event</button>
          </div>
          <div className="space-y-3">
            {subs.map((s, k) => (
              <div key={s.id} className="grid gap-3 rounded-2xl border border-line bg-white/[.02] p-3 sm:grid-cols-2 lg:grid-cols-[minmax(170px,1.2fr)_minmax(215px,1.3fr)_minmax(215px,1.3fr)_minmax(120px,1fr)_auto] lg:items-start">
                <Field label="Name" required error={errors[`${s.id}name`]}>
                  {(id, d) => <input id={id} aria-describedby={d} aria-invalid={!!errors[`${s.id}name`]} className="field" value={s.name} onChange={(e) => setSub(s.id, "name", e.target.value)} placeholder={k === 0 ? "Main event" : "Sangeet"} />}
                </Field>
                <Field label="Starts" required error={errors[`${s.id}start`]}>
                  {(id, d) => <input id={id} aria-describedby={d} aria-invalid={!!errors[`${s.id}start`]} type="datetime-local" className="field" value={s.start} onChange={(e) => setSub(s.id, "start", e.target.value)} />}
                </Field>
                <Field label="Ends" error={errors[`${s.id}end`]}>
                  {(id, d) => <input id={id} aria-describedby={d} aria-invalid={!!errors[`${s.id}end`]} type="datetime-local" className="field" value={s.end} onChange={(e) => setSub(s.id, "end", e.target.value)} />}
                </Field>
                <Field label="Venue">
                  {(id) => <input id={id} className="field" value={s.venue} onChange={(e) => setSub(s.id, "venue", e.target.value)} placeholder="TBC" />}
                </Field>
                <button type="button" disabled={subs.length === 1} onClick={() => setSubs(subs.filter((x) => x.id !== s.id))}
                  aria-label={`Remove ${s.name || "sub-event"}`} className="btn btn-ghost !px-3 lg:mt-7 justify-self-start"><Trash2 size={16} /></button>
              </div>
            ))}
          </div>
          <p className="mt-2 text-xs text-faint">Times are in IST.</p>
        </Card>

        <Card i={3}>
          <Field label="Notes">
            {(id) => <textarea id={id} rows={3} className="field" value={f.notes} onChange={set("notes")} placeholder="Anything the team should know" />}
          </Field>
          <label className={`mt-4 flex items-start gap-3 rounded-2xl border p-4 cursor-pointer transition-colors ${tpl ? "border-ice/30 bg-ice/[.06]" : "border-line opacity-60"}`}>
            <input type="checkbox" className="mt-1 size-5 accent-[#a5e1fb]" checked={useTemplate && !!tpl} disabled={!tpl} onChange={(e) => setUseTemplate(e.target.checked)} />
            <span>
              <span className="flex items-center gap-2 font-semibold"><Wand2 size={16} className="text-ice" aria-hidden />Start from the {EVENT_TYPES[f.type]} template</span>
              <span className="block text-sm text-muted mt-0.5">
                {tpl ? `Adds ${tpl.items.length} placeholder line items (${tpl.items.map((i) => i.category).slice(0, 4).join(", ")}…) and a ${tpl.tasks.length}-task checklist.`
                  : "No template for this event type yet. You'll start with a blank plan."}
              </span>
            </span>
          </label>
        </Card>

        <div className="flex justify-end gap-2">
          <Link href="/events" className="btn btn-ghost">Cancel</Link>
          <button type="submit" className="btn btn-primary">Create event</button>
        </div>
      </form>

      <Modal open={clientOpen} onClose={() => setClientOpen(false)} title="New client">
        <ClientForm onCancel={() => setClientOpen(false)} onSave={(c) => {
          const nc = addClient(c);
          setF((x) => ({ ...x, clientId: nc.id }));
          setClientOpen(false);
          notify(`${nc.name} added`);
        }} />
      </Modal>
    </div>
  );
}

"use client";

import Link from "next/link";
import { useState } from "react";
import { Mail, Pencil, Phone, Plus } from "lucide-react";
import { useStore, eventStart } from "@/lib/store";
import { EVENT_STATUS } from "@/lib/meta";
import type { Client } from "@/lib/types";
import { fmtDate, initials, inrShort } from "@/lib/format";
import { Badge, Card, Empty, Modal } from "@/components/ui";
import ClientForm from "@/components/ClientForm";

export default function ClientsPage() {
  const { clients, events, addClient, updateClient, notify } = useStore();
  const [q, setQ] = useState("");
  const [editing, setEditing] = useState<Client | "new" | null>(null);

  const list = clients.filter((c) => [c.name, c.company, c.phone, c.email].join(" ").toLowerCase().includes(q.trim().toLowerCase()));

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-4 rise">
        <div>
          <p className="eyebrow">Clients</p>
          <h1 className="mt-1 text-3xl font-bold">{clients.length} clients</h1>
        </div>
        <div className="flex gap-2">
          <label><span className="sr-only">Search clients</span><input className="field !rounded-full w-56" placeholder="Search clients…" value={q} onChange={(e) => setQ(e.target.value)} /></label>
          <button className="btn btn-primary" onClick={() => setEditing("new")}><Plus size={16} aria-hidden />Add client</button>
        </div>
      </div>

      {list.length === 0 ? (
        <Card><Empty title="No clients found" body="Clients don't need an Eventra account. Add their name and phone to start planning." action={<button className="btn btn-primary" onClick={() => setEditing("new")}>Add client</button>} /></Card>
      ) : (
        <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
          {list.map((c, k) => {
            const evs = events.filter((e) => e.clientId === c.id).sort((a, b) => eventStart(b).localeCompare(eventStart(a)));
            const lifetime = evs.filter((e) => e.status !== "cancelled").reduce((s, e) => s + e.budget, 0);
            return (
              <Card key={c.id} i={k}>
                <div className="flex items-start gap-3">
                  <span className="grid size-12 shrink-0 place-items-center rounded-full border border-line bg-white/5 font-bold">{initials(c.name)}</span>
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold truncate">{c.name}</p>
                    <p className="text-sm text-muted truncate">{c.company ?? "Individual"}</p>
                  </div>
                  <button className="btn btn-ghost btn-sm !px-2.5" onClick={() => setEditing(c)} aria-label={`Edit ${c.name}`}><Pencil size={14} /></button>
                </div>
                <div className="mt-4 space-y-1.5 text-sm">
                  <a href={`tel:${c.phone.replace(/\s/g, "")}`} className="flex items-center gap-2 text-muted hover:text-ink"><Phone size={14} aria-hidden />{c.phone}</a>
                  {c.email && <a href={`mailto:${c.email}`} className="flex items-center gap-2 text-muted hover:text-ink truncate"><Mail size={14} aria-hidden />{c.email}</a>}
                </div>
                {c.notes && <p className="mt-3 text-sm text-faint line-clamp-2">{c.notes}</p>}
                <div className="mt-4 border-t border-line pt-3">
                  <div className="flex items-center justify-between text-xs text-muted mb-2">
                    <span>{evs.length} event{evs.length === 1 ? "" : "s"}</span><span className="tnum">{inrShort(lifetime)} total budget</span>
                  </div>
                  <ul className="space-y-1.5">
                    {evs.slice(0, 3).map((e) => (
                      <li key={e.id}>
                        <Link href={`/events/${e.id}`} className="flex items-center justify-between gap-2 rounded-lg px-2 py-1.5 -mx-2 hover:bg-white/5">
                          <span className="min-w-0"><span className="block truncate text-sm font-medium">{e.name}</span><span className="text-xs text-faint">{eventStart(e) ? fmtDate(eventStart(e)) : "TBC"}</span></span>
                          <Badge tone={EVENT_STATUS[e.status].tone}>{EVENT_STATUS[e.status].label}</Badge>
                        </Link>
                      </li>
                    ))}
                  </ul>
                  <Link href={`/events/new?client=${c.id}`} className="btn btn-ghost btn-sm mt-3 w-full"><Plus size={14} aria-hidden />New event for {c.name.split(" ")[0]}</Link>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      <Modal open={editing !== null} onClose={() => setEditing(null)} title={editing === "new" ? "New client" : "Edit client"}>
        {editing !== null && (
          <ClientForm initial={editing === "new" ? undefined : editing} onCancel={() => setEditing(null)} onSave={(c) => {
            if (editing === "new") { addClient(c); notify(`${c.name} added`); }
            else { updateClient(editing.id, c); notify("Client saved"); }
            setEditing(null);
          }} />
        )}
      </Modal>
    </div>
  );
}

"use client";

import { useState } from "react";
import type { Client } from "@/lib/types";
import { Field } from "./ui";

// EM-01: clients don't need an Eventra account
export default function ClientForm({ initial, onSave, onCancel }: { initial?: Client; onSave: (c: Omit<Client, "id">) => void; onCancel: () => void }) {
  const [f, setF] = useState({ name: initial?.name ?? "", phone: initial?.phone ?? "", email: initial?.email ?? "", company: initial?.company ?? "", notes: initial?.notes ?? "" });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setF({ ...f, [k]: e.target.value });

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const err: Record<string, string> = {};
    if (!f.name.trim()) err.name = "Enter the client's name.";
    if (!/^\+?[\d\s-]{10,15}$/.test(f.phone.trim())) err.phone = "Enter a 10-digit mobile number, e.g. +91 98470 12345.";
    if (f.email && !/^\S+@\S+\.\S+$/.test(f.email)) err.email = "Enter a valid email, or leave it blank.";
    setErrors(err);
    if (Object.keys(err).length) return;
    onSave({ name: f.name.trim(), phone: f.phone.trim(), email: f.email.trim(), company: f.company.trim() || undefined, notes: f.notes.trim() || undefined });
  };

  return (
    <form onSubmit={submit} noValidate className="grid gap-4 sm:grid-cols-2">
      <Field label="Name" required error={errors.name} className="sm:col-span-2">
        {(id, d) => <input id={id} aria-describedby={d} aria-invalid={!!errors.name} className="field" value={f.name} onChange={set("name")} autoComplete="name" autoFocus />}
      </Field>
      <Field label="Phone" required error={errors.phone}>
        {(id, d) => <input id={id} aria-describedby={d} aria-invalid={!!errors.phone} type="tel" className="field" value={f.phone} onChange={set("phone")} autoComplete="tel" placeholder="+91 " />}
      </Field>
      <Field label="Email" error={errors.email}>
        {(id, d) => <input id={id} aria-describedby={d} aria-invalid={!!errors.email} type="email" className="field" value={f.email} onChange={set("email")} autoComplete="email" />}
      </Field>
      <Field label="Company" hint="For corporate or college clients" className="sm:col-span-2">
        {(id, d) => <input id={id} aria-describedby={d} className="field" value={f.company} onChange={set("company")} autoComplete="organization" />}
      </Field>
      <Field label="Notes" className="sm:col-span-2">
        {(id) => <textarea id={id} rows={3} className="field" value={f.notes} onChange={set("notes")} placeholder="Who approves payments, preferences…" />}
      </Field>
      <div className="sm:col-span-2 flex justify-end gap-2 pt-2">
        <button type="button" className="btn btn-ghost" onClick={onCancel}>Cancel</button>
        <button type="submit" className="btn btn-primary">{initial ? "Save client" : "Add client"}</button>
      </div>
    </form>
  );
}

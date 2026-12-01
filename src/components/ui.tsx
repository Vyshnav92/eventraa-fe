"use client";

import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { X } from "lucide-react";
import type { Tone } from "@/lib/meta";

const TONES: Record<Tone, string> = {
  ice: "text-ice bg-ice/10 border-ice/30",
  amber: "text-amber bg-amber/10 border-amber/30",
  coral: "text-coral bg-coral/10 border-coral/30",
  mint: "text-mint bg-mint/10 border-mint/30",
  slate: "text-muted bg-white/5 border-white/15",
  violet: "text-violet bg-violet/10 border-violet/30",
};

export function Badge({ tone, children }: { tone: Tone; children: ReactNode }) {
  return (
    <span className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 py-0.5 text-xs font-semibold ${TONES[tone]}`}>
      <span aria-hidden className="size-1.5 rounded-full bg-current" />{children}
    </span>
  );
}

export function Card({ children, className = "", i = 0 }: { children: ReactNode; className?: string; i?: number }) {
  return <section className={`glass spot rise p-5 md:p-6 ${className}`} style={{ "--i": i } as React.CSSProperties}>{children}</section>;
}

// Native <dialog> gives focus trapping and Esc-to-close for free.
export function Modal({ open, onClose, title, children, wide }: { open: boolean; onClose: () => void; title: string; children: ReactNode; wide?: boolean }) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);
  return (
    <dialog ref={ref} aria-labelledby={titleId} onClose={onClose}
      onClick={(e) => { if (e.target === ref.current) onClose(); }}
      className={`glass glass-solid m-auto w-[calc(100%-2rem)] ${wide ? "max-w-3xl" : "max-w-lg"} max-h-[90dvh] p-0`}>
      {open && (
        <div className="flex max-h-[90dvh] flex-col">
          <div className="flex items-center justify-between gap-4 border-b border-line px-6 py-4">
            <h2 id={titleId} className="text-lg font-bold">{title}</h2>
            <button type="button" onClick={onClose} aria-label="Close" className="grid size-10 place-items-center rounded-full hover:bg-white/10 cursor-pointer"><X size={18} /></button>
          </div>
          <div className="overflow-y-auto px-6 py-5">{children}</div>
        </div>
      )}
    </dialog>
  );
}

export function Field({ label, error, hint, required, children, className = "" }: {
  label: string; error?: string; hint?: string; required?: boolean; children: (id: string, describedBy?: string) => ReactNode; className?: string;
}) {
  const id = useId();
  const desc = error ? `${id}-err` : hint ? `${id}-hint` : undefined;
  return (
    <div className={className}>
      <label htmlFor={id} className="mb-1.5 block text-sm font-medium text-muted">
        {label}{required && <span className="text-coral" aria-hidden> *</span>}
      </label>
      {children(id, desc)}
      {error ? <p id={desc} role="alert" className="mt-1 text-xs text-coral">{error}</p>
        : hint ? <p id={desc} className="mt-1 text-xs text-faint">{hint}</p> : null}
    </div>
  );
}

export function Empty({ title, body, action }: { title: string; body: string; action?: ReactNode }) {
  return (
    <div className="grid place-items-center gap-2 py-14 text-center">
      <p className="font-semibold">{title}</p>
      <p className="max-w-sm text-sm text-muted">{body}</p>
      {action && <div className="mt-3">{action}</div>}
    </div>
  );
}

export function Stat({ label, value, sub, accent }: { label: string; value: ReactNode; sub?: ReactNode; accent?: boolean }) {
  return (
    <div>
      <p className="text-sm text-muted">{label}</p>
      <p className={`tnum text-2xl font-bold ${accent ? "text-ice" : ""}`}>{value}</p>
      {sub && <p className="text-xs text-faint mt-0.5">{sub}</p>}
    </div>
  );
}

export function useNow(intervalMs = 30000) {
  // null on the server/first paint so relative times never cause hydration mismatches
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    setNow(Date.now());
    const t = setInterval(() => setNow(Date.now()), intervalMs);
    return () => clearInterval(t);
  }, [intervalMs, setNow]);
  return now;
}

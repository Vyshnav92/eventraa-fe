"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { LayoutGrid, CalendarDays, Users, Search, ListChecks } from "lucide-react";
import { Suspense, useState, type ReactNode } from "react";
import { useStore } from "@/lib/store";
import { ORG } from "@/lib/seed";
import { initials } from "@/lib/format";

const NAV = [
  { href: "/", label: "Overview", icon: LayoutGrid },
  { href: "/events", label: "Events", icon: ListChecks },
  { href: "/events?view=calendar", label: "Calendar", icon: CalendarDays },
  { href: "/clients", label: "Clients", icon: Users },
];

export default function Shell({ children }: { children: ReactNode }) {
  const router = useRouter();
  const { toast, events } = useStore();
  const [q, setQ] = useState("");
  const live = events.filter((e) => !["completed", "closed", "cancelled"].includes(e.status)).length;

  return (
    <div className="min-h-dvh md:pl-[112px] pb-24 md:pb-6">
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 btn btn-primary z-50">Skip to content</a>

      {/* desktop rail */}
      <nav aria-label="Main" className="glass hidden md:flex fixed left-4 top-4 w-[80px] flex-col items-center gap-3 py-5 z-30">
        <Link href="/" aria-label="Eventra home" className="mb-3 grid place-items-center size-11 rounded-2xl bg-ice shadow-[0_0_30px_-4px_rgba(165,225,251,.8)]">
          <span className="text-[#062033] font-black text-lg">E</span>
        </Link>
        <Suspense><NavLinks variant="rail" /></Suspense>
      </nav>

      {/* mobile bottom bar */}
      <nav aria-label="Main" className="glass md:hidden fixed bottom-3 inset-x-3 z-30 flex justify-around py-1.5">
        <Suspense><NavLinks variant="bar" /></Suspense>
      </nav>

      <div className="px-4 md:pr-4 md:pl-0 pt-4">
        <header className="glass flex items-center gap-3 md:gap-5 px-4 md:px-6 py-3 mb-5">
          <div className="flex items-baseline gap-3 shrink-0">
            <span className="font-bold text-lg">Eventra</span>
            <span className="hidden sm:inline text-muted text-sm border-l border-line pl-3">{ORG.name} · {ORG.city}</span>
          </div>
          <form role="search" className="flex-1 min-w-0" onSubmit={(e) => { e.preventDefault(); router.push(`/events?q=${encodeURIComponent(q)}`); }}>
            <label className="relative block">
              <span className="sr-only">Search events and clients</span>
              <Search size={16} className="absolute left-4 top-1/2 -translate-y-1/2 text-faint" aria-hidden />
              <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search events, clients, venues…"
                className="field !rounded-full !pl-10 !bg-white/5" />
            </label>
          </form>
          <span className="chip hidden lg:inline-flex text-ice shrink-0">{live} live events</span>
          <span title={`${ORG.user} · ${ORG.role}`} className="grid place-items-center size-11 rounded-full border border-line bg-white/5 text-sm font-bold shrink-0">{initials(ORG.user)}</span>
        </header>

        <main id="main" tabIndex={-1} className="outline-none">{children}</main>
      </div>

      <div aria-live="polite" className="fixed bottom-24 md:bottom-6 left-1/2 -translate-x-1/2 z-50">
        {toast && <div key={toast.id} className="chip rise !bg-[#0e1926]/95 !border-ice/40 text-ink shadow-xl">{toast.text}</div>}
      </div>
    </div>
  );
}

function NavLinks({ variant }: { variant: "rail" | "bar" }) {
  const path = usePathname();
  const calendar = useSearchParams().get("view") === "calendar";
  const active = (href: string) =>
    href.includes("calendar") ? path === "/events" && calendar
      : href === "/" ? path === "/"
      : href === "/events" ? path.startsWith("/events") && !calendar
      : path.startsWith(href);
  return NAV.map(({ href, label, icon: Icon }) => variant === "rail" ? (
    <Link key={href} href={href} aria-label={label} aria-current={active(href) ? "page" : undefined}
      className={`group relative grid place-items-center size-12 rounded-2xl transition-colors ${active(href) ? "bg-white/10 border border-line text-ice" : "text-muted hover:text-ink hover:bg-white/5"}`}>
      <Icon size={20} strokeWidth={1.75} aria-hidden />
      <span className="pointer-events-none absolute left-[60px] whitespace-nowrap rounded-lg glass glass-solid px-3 py-1.5 text-xs font-semibold opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100 transition-opacity">{label}</span>
    </Link>
  ) : (
    <Link key={href} href={href} aria-current={active(href) ? "page" : undefined}
      className={`flex flex-col items-center gap-0.5 min-w-16 py-1.5 rounded-xl text-[11px] font-semibold ${active(href) ? "text-ice" : "text-muted"}`}>
      <Icon size={20} strokeWidth={1.75} aria-hidden />{label}
    </Link>
  ));
}

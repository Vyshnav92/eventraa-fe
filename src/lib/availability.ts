import type { Avail, Slot, Vendor } from "./types";
import type { Tone } from "./meta";
import { istDayKey } from "./format";

export const STALE_DAYS = 14; // AV-21 default; an admin setting in the real app

export const AVAIL: Record<Avail | "pending", { label: string; tone: Tone }> = {
  available: { label: "Available", tone: "mint" },
  limited: { label: "Limited", tone: "amber" },
  on_hold: { label: "On hold", tone: "violet" },
  booked: { label: "Booked", tone: "coral" },
  unknown: { label: "Unknown", tone: "slate" },
  pending: { label: "Asked on WhatsApp", tone: "ice" },
};

export const SLOT_LABEL: Record<Slot, string> = { morning: "Morning", evening: "Evening", full_day: "Full day" };

export const slotOf = (iso: string): Slot => {
  const h = +new Date(iso).toLocaleString("en-GB", { hour: "2-digit", hour12: false, timeZone: "Asia/Kolkata" });
  return h < 15 ? "morning" : "evening";
};

// resource id: "v3" = a vendor's service capacity, "v1:h1" = one hall of a venue
export const parseRes = (res: string) => {
  const [vendorId, hallId] = res.split(":");
  return { vendorId, hallId: hallId as string | undefined };
};
export const cellKey = (res: string, day: string, slot?: Slot) => `${res}|${day}${slot ? `|${slot}` : ""}`;

// FNV-1a → [0,1): stable fake calendar data per resource and date
const rand = (s: string) => {
  let x = 2166136261;
  for (let i = 0; i < s.length; i++) { x ^= s.charCodeAt(i); x = Math.imul(x, 16777619); }
  return (x >>> 0) / 4294967296;
};

const RANK: Avail[] = ["booked", "on_hold", "unknown", "limited", "available"]; // worst first

export function baseAvail(vendor: Vendor, res: string, day: string, slot?: Slot): Avail {
  if (vendor.calendarAgeDays > STALE_DAYS) return "unknown"; // never a false "Available"
  if (slot === "full_day") {
    const a = baseAvail(vendor, res, day, "morning"), b = baseAvail(vendor, res, day, "evening");
    return RANK.indexOf(a) < RANK.indexOf(b) ? a : b;
  }
  // keyed on days-from-today (not the calendar date) so the demo tells the same story whenever it's shown
  const off = Math.round((Date.parse(`${day}T00:00:00+05:30`) - Date.parse(`${istDayKey(new Date())}T00:00:00+05:30`)) / 864e5);
  const r = rand(`${res}|${off}${slot ? `|${slot}` : ""}|60`);
  if (r < 0.12) return "booked";
  if (r < 0.2) return "on_hold";
  if (!res.includes(":") && r < 0.38) return "limited"; // halls are all-or-nothing
  return "available";
}

// EM-23: counts only, never names
export const workersAvailable = (role: string, day: string) => 6 + Math.floor(rand(`${role}|${day}`) * 40);

export const freshness = (v: Vendor) =>
  v.calendarAgeDays > STALE_DAYS ? `Calendar stale · ${v.calendarAgeDays}d` : v.calendarAgeDays === 0 ? "Confirmed today" : `Confirmed ${v.calendarAgeDays}d ago`;

export const responseTime = (mins: number) => (mins < 60 ? `~${mins} min` : `~${+(mins / 60).toFixed(1)} h`);

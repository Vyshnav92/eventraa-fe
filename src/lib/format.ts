const TZ = "Asia/Kolkata";

const inrFmt = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 });
export const inr = (n: number) => inrFmt.format(n);
export const inrShort = (n: number) =>
  n >= 1e7 ? `₹${+(n / 1e7).toFixed(2)} Cr` : n >= 1e5 ? `₹${+(n / 1e5).toFixed(2)} L` : inr(n);
export const num = (n: number) => n.toLocaleString("en-IN");

export const fmtDate = (iso: string) =>
  new Date(iso).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric", timeZone: TZ });
export const fmtDay = (iso: string) =>
  new Date(iso).toLocaleDateString("en-IN", { day: "2-digit", month: "short", timeZone: TZ });
export const fmtTime = (iso: string) =>
  new Date(iso).toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit", hour12: true, timeZone: TZ });

// YYYY-MM-DD of an instant in IST, used for calendar bucketing
export const istDayKey = (d: Date | string) =>
  new Date(d).toLocaleDateString("en-CA", { timeZone: TZ });

export const fmtRange = (a: string, b: string) => {
  const s = fmtDate(a), e = fmtDate(b);
  return s === e ? s : `${fmtDay(a)} – ${e}`;
};

// <input type="datetime-local"> value <-> ISO in IST
export const toLocalInput = (iso?: string) => (iso ? iso.slice(0, 16) : "");
export const fromLocalInput = (v: string) => (v ? `${v}:00+05:30` : "");

export const initials = (name: string) =>
  name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]!.toUpperCase()).join("");

export const uid = () => Math.random().toString(36).slice(2, 10);

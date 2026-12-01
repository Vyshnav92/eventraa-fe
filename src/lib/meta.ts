import {
  Building2, UtensilsCrossed, Sparkles, Camera, Brush, Disc3, Music, Speaker, Tent, Flower2,
  Car, Shirt, ShieldCheck, Printer, HardHat, Package, type LucideIcon,
} from "lucide-react";
import type { EventStatus, EventType, ItemKind, ItemStatus, PayStatus } from "./types";

// Categories are admin data in the real app (§4); hard-coded here for the demo.
export const CATEGORIES: { name: string; icon: LucideIcon }[] = [
  { name: "Venue", icon: Building2 },
  { name: "Catering", icon: UtensilsCrossed },
  { name: "Decoration", icon: Sparkles },
  { name: "Photography & video", icon: Camera },
  { name: "Make-up", icon: Brush },
  { name: "DJ", icon: Disc3 },
  { name: "Band", icon: Music },
  { name: "Sound & light", icon: Speaker },
  { name: "Stage & tent", icon: Tent },
  { name: "Florists", icon: Flower2 },
  { name: "Car rental", icon: Car },
  { name: "Suit & dress rental", icon: Shirt },
  { name: "Event security", icon: ShieldCheck },
  { name: "Printing & branding", icon: Printer },
  { name: "Labour", icon: HardHat },
  { name: "Other", icon: Package },
];
export const categoryIcon = (name: string) => CATEGORIES.find((c) => c.name === name)?.icon ?? Package;

export const EVENT_TYPES: Record<EventType, string> = {
  wedding: "Wedding", reception: "Reception", engagement: "Engagement", corporate: "Corporate",
  college_fest: "College fest", workshop: "Workshop", seminar: "Seminar", concert: "Concert",
  dj_night: "DJ night", birthday: "Birthday", other: "Other",
};

// EM-03 order; cancelled sits outside the flow
export const STATUS_FLOW: EventStatus[] = ["enquiry", "planning", "confirmed", "in_progress", "completed", "closed"];
export const EVENT_STATUS: Record<EventStatus, { label: string; tone: Tone }> = {
  enquiry: { label: "Enquiry", tone: "slate" },
  planning: { label: "Planning", tone: "amber" },
  confirmed: { label: "Confirmed", tone: "ice" },
  in_progress: { label: "In progress", tone: "mint" },
  completed: { label: "Completed", tone: "mint" },
  closed: { label: "Closed", tone: "slate" },
  cancelled: { label: "Cancelled", tone: "coral" },
};

export const ITEM_KINDS: Record<ItemKind, { label: string; hint: string }> = {
  booking: { label: "Marketplace", hint: "A vendor on Eventra" },
  offplatform: { label: "Off-platform", hint: "Vendor not on Eventra, entered by hand" },
  internal: { label: "Internal", hint: "Your own team or stock" },
  labour: { label: "Labour", hint: "Helpers, loaders, crews" },
  placeholder: { label: "Placeholder", hint: "Needed, not chosen yet" },
};

export const ITEM_STATUS: Record<ItemStatus, { label: string; tone: Tone }> = {
  needed: { label: "Needed", tone: "slate" },
  options: { label: "Options ready", tone: "violet" },
  requested: { label: "Requested", tone: "amber" },
  on_hold: { label: "On hold", tone: "amber" },
  confirmed: { label: "Confirmed", tone: "ice" },
  cancelled: { label: "Cancelled", tone: "coral" },
};

export const PAY_STATUS: Record<PayStatus, { label: string; tone: Tone }> = {
  unpaid: { label: "Unpaid", tone: "slate" },
  advance: { label: "Advance paid", tone: "amber" },
  paid: { label: "Paid", tone: "mint" },
};

export type Tone = "ice" | "amber" | "coral" | "mint" | "slate" | "violet";

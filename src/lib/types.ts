export type EventType =
  | "wedding" | "reception" | "engagement" | "corporate" | "college_fest" | "workshop"
  | "seminar" | "concert" | "dj_night" | "birthday" | "other";

export type EventStatus = "enquiry" | "planning" | "confirmed" | "in_progress" | "completed" | "closed" | "cancelled";

export interface Client {
  id: string;
  name: string;
  phone: string;
  email: string;
  company?: string;
  notes?: string;
}

export interface SubEvent {
  id: string;
  name: string;
  startsAt: string; // ISO with +05:30
  endsAt: string;
  venue: string;
}

export interface Task {
  id: string;
  section: string;
  title: string;
  done: boolean;
}

export interface EventRec {
  id: string;
  clientId: string;
  name: string;
  type: EventType;
  status: EventStatus;
  location: string;
  guestCount: number;
  budget: number; // rupees; shortcut: backend will send paise (§14), convert at the API layer
  notes: string;
  subEvents: SubEvent[];
  tasks: Task[];
  templateApplied?: EventType;
}

export type ItemKind = "booking" | "offplatform" | "internal" | "labour" | "placeholder";
export type ItemStatus = "needed" | "options" | "requested" | "on_hold" | "confirmed" | "cancelled";
export type PayStatus = "unpaid" | "advance" | "paid";

export interface PlanOption {
  id: string;
  vendorId?: string;     // set for marketplace vendors
  vendorName: string;
  vendorPhone?: string;  // off-platform options
  vendorCost: number;
  clientPrice: number;
  note?: string;
}

export interface PlanItem {
  id: string;
  eventId: string;
  category: string;
  kind: ItemKind;
  title: string;
  vendorId?: string;
  vendorName?: string;
  vendorPhone?: string;
  inclusions: string;
  subEventId?: string;
  startsAt?: string;
  quantity: number;
  unit?: string;
  vendorCost: number;
  clientPrice: number;
  status: ItemStatus;
  payment: PayStatus;
  notes: string;
  attachments: string[];
  options: PlanOption[];
}

export interface Vendor {
  id: string;
  name: string;
  category: string;
  city: string;
  rating: number;
  reviews: number;
  startingPrice: number;
  priceUnit: string;
}

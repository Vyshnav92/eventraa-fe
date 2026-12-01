import type { Booking, Client, EventRec, Message, PlanItem, PlanOption, SubEvent, Task, Vendor } from "./types";
import { TEMPLATES } from "./templates";
import { istDayKey, uid } from "./format";

// Demo data for a made-up Kochi event company. Dates are relative to today so the demo never goes stale.
export const ORG = { name: "Nila Events", city: "Kochi", user: "Meera Krishnan", role: "Owner" };

const at = (days: number, hm: string) => {
  const d = new Date(Date.now() + days * 864e5);
  return `${istDayKey(d)}T${hm}:00+05:30`;
};

type V = Omit<Vendor, "bookingMode" | "depositPct" | "holdHours" | "calendarAgeDays" | "responseMins" | "cancellation">;
const v = (base: V, bookingMode: Vendor["bookingMode"], calendarAgeDays: number, responseMins: number, extra: Partial<Vendor> = {}): Vendor =>
  ({ depositPct: 25, holdHours: 48, cancellation: "Moderate", ...base, bookingMode, calendarAgeDays, responseMins, ...extra });

// calendarAgeDays > 14 means a stale calendar: shown as Unknown, never Available (AV-21)
export const VENDORS: Vendor[] = [
  v({ id: "v1", name: "Grand Kerala Convention Centre", category: "Venue", city: "Kochi", rating: 4.7, reviews: 212, startingPrice: 225000, priceUnit: "per slot" }, "instant", 2, 45,
    { area: "Kaloor", halls: [{ id: "h1", name: "Grand Hall A", seated: 800, floating: 1200, pricePerSlot: 225000 }, { id: "h2", name: "Hall B", seated: 300, floating: 450, pricePerSlot: 90000 }, { id: "h3", name: "Garden Lawn", seated: 0, floating: 1500, pricePerSlot: 150000 }] }),
  v({ id: "v2", name: "Lakeside Hall, Marine Drive", category: "Venue", city: "Kochi", rating: 4.5, reviews: 98, startingPrice: 90000, priceUnit: "per slot" }, "request", 5, 120,
    { area: "Marine Drive", depositPct: 30, cancellation: "Flexible", halls: [{ id: "h1", name: "Lakeview Hall", seated: 350, floating: 500, pricePerSlot: 90000 }, { id: "h2", name: "Terrace", seated: 120, floating: 200, pricePerSlot: 45000 }] }),
  v({ id: "v17", name: "Kayal Convention Centre", category: "Venue", city: "Kochi", rating: 4.4, reviews: 76, startingPrice: 160000, priceUnit: "per slot" }, "request", 21, 240,
    { area: "Kakkanad", holdHours: 72, cancellation: "Strict", halls: [{ id: "h1", name: "Kayal Hall", seated: 600, floating: 900, pricePerSlot: 160000 }, { id: "h2", name: "Mini Hall", seated: 150, floating: 220, pricePerSlot: 50000 }] }),
  v({ id: "v18", name: "Harbour Rooftop", category: "Venue", city: "Kochi", rating: 4.6, reviews: 133, startingPrice: 120000, priceUnit: "per slot" }, "instant", 1, 30,
    { area: "Fort Kochi", depositPct: 50, holdHours: 24, cancellation: "Strict", halls: [{ id: "h1", name: "Rooftop deck", seated: 0, floating: 700, pricePerSlot: 120000 }] }),
  v({ id: "v19", name: "Periyar Riverside Resort", category: "Venue", city: "Aluva", rating: 4.5, reviews: 88, startingPrice: 110000, priceUnit: "per slot" }, "request", 9, 180,
    { area: "Aluva", depositPct: 30, halls: [{ id: "h1", name: "Riverside Lawn", seated: 0, floating: 1000, pricePerSlot: 140000 }, { id: "h2", name: "Banquet", seated: 450, floating: 600, pricePerSlot: 110000 }] }),
  v({ id: "v3", name: "Malabar Feast Caterers", category: "Catering", city: "Kochi", rating: 4.8, reviews: 341, startingPrice: 650, priceUnit: "per plate" }, "request", 3, 60),
  v({ id: "v4", name: "Spice Route Catering", category: "Catering", city: "Kochi", rating: 4.6, reviews: 187, startingPrice: 580, priceUnit: "per plate" }, "instant", 1, 20),
  v({ id: "v5", name: "Thalassery Kitchen", category: "Catering", city: "Kozhikode", rating: 4.9, reviews: 126, startingPrice: 720, priceUnit: "per plate" }, "request", 18, 300),
  v({ id: "v6", name: "Petal & Brass Decor", category: "Decoration", city: "Kochi", rating: 4.7, reviews: 154, startingPrice: 180000, priceUnit: "package" }, "request", 4, 90, { depositPct: 40 }),
  v({ id: "v7", name: "Kochi Lens Studio", category: "Photography & video", city: "Kochi", rating: 4.8, reviews: 276, startingPrice: 95000, priceUnit: "package" }, "instant", 2, 30, { depositPct: 30 }),
  v({ id: "v8", name: "Glow by Reshma", category: "Make-up", city: "Kochi", rating: 4.9, reviews: 88, startingPrice: 35000, priceUnit: "bride" }, "request", 25, 180, { cancellation: "Strict" }),
  v({ id: "v9", name: "BassLine DJs", category: "DJ", city: "Kochi", rating: 4.6, reviews: 73, startingPrice: 40000, priceUnit: "night" }, "instant", 6, 40),
  v({ id: "v20", name: "DJ Arjun Live", category: "DJ", city: "Kochi", rating: 4.7, reviews: 51, startingPrice: 35000, priceUnit: "night" }, "request", 19, 150),
  v({ id: "v10", name: "Echo Sound & Light", category: "Sound & light", city: "Kochi", rating: 4.5, reviews: 119, startingPrice: 45000, priceUnit: "day" }, "request", 3, 75),
  v({ id: "v11", name: "Royal Wheels Car Rental", category: "Car rental", city: "Kochi", rating: 4.4, reviews: 201, startingPrice: 3500, priceUnit: "car / day" }, "instant", 1, 15, { cancellation: "Flexible" }),
  v({ id: "v21", name: "Kerala Cabs & Classics", category: "Car rental", city: "Kochi", rating: 4.6, reviews: 64, startingPrice: 4200, priceUnit: "car / day" }, "request", 16, 120),
  v({ id: "v12", name: "Bloom Florists", category: "Florists", city: "Kochi", rating: 4.7, reviews: 64, startingPrice: 25000, priceUnit: "package" }, "request", 16, 200),
  v({ id: "v13", name: "Canopy Stage & Tent", category: "Stage & tent", city: "Thrissur", rating: 4.5, reviews: 57, startingPrice: 120000, priceUnit: "package" }, "request", 8, 140),
  v({ id: "v14", name: "Shield Event Security", category: "Event security", city: "Kochi", rating: 4.3, reviews: 41, startingPrice: 1800, priceUnit: "guard / shift" }, "request", 2, 60),
  v({ id: "v15", name: "Sherwani House", category: "Suit & dress rental", city: "Kochi", rating: 4.6, reviews: 92, startingPrice: 4500, priceUnit: "outfit / day" }, "instant", 4, 35),
  v({ id: "v16", name: "Sruthi Live Band", category: "Band", city: "Kochi", rating: 4.8, reviews: 49, startingPrice: 85000, priceUnit: "show" }, "request", 30, 240),
];
const vname = (id: string) => VENDORS.find((v) => v.id === id)!.name;

export function seed() {
  const clients: Client[] = [
    { id: "c1", name: "Anjali Menon", phone: "+91 98470 12345", email: "anjali.menon@example.com", notes: "Bride. Prefers WhatsApp. Father (Suresh Menon) approves payments." },
    { id: "c2", name: "Thomas Kurian", phone: "+91 94460 55821", email: "thomas@kurianspices.example", company: "Kurian Spices Pvt Ltd", notes: "Annual dealer meet. Needs GST invoice." },
    { id: "c3", name: "Prof. Lakshmi Nair", phone: "+91 90370 44210", email: "fest@vembanadcollege.example", company: "Vembanad College of Arts & Science", notes: "Student union fest. Budget released in two parts." },
    { id: "c4", name: "Farhan Ali", phone: "+91 97450 88112", email: "farhan.ali@example.com", notes: "Daughter Zara's 1st birthday. Jungle theme." },
    { id: "c5", name: "Sanjay Varghese", phone: "+91 95390 20761", email: "sanjay@technest.example", company: "TechNest Kochi", notes: "Runs workshops every quarter." },
    { id: "c6", name: "Joel Mathew", phone: "+91 98950 67340", email: "joel@backwaterbeats.example", company: "Backwater Beats", notes: "Promoter. Repeat client." },
  ];

  const sub = (name: string, d: number, from: string, to: string, venue: string, dTo = d): SubEvent =>
    ({ id: uid(), name, startsAt: at(d, from), endsAt: at(dTo, to), venue });

  const tasksFrom = (type: keyof typeof TEMPLATES, doneCount = 0): Task[] =>
    (TEMPLATES[type]?.tasks ?? []).map((t, i) => ({ id: uid(), ...t, done: i < doneCount }));

  const wedSubs = [
    sub("Haldi", 39, "08:00", "11:00", "Menon residence, Kakkanad"),
    sub("Sangeet", 39, "18:30", "22:30", "Lakeside Hall, Marine Drive"),
    sub("Wedding", 40, "10:00", "13:30", "Grand Kerala Convention Centre"),
    sub("Reception", 40, "19:00", "22:30", "Grand Kerala Convention Centre"),
  ];
  const corpSubs = [sub("Dealer meet", 12, "09:30", "17:30", "Grand Kerala Convention Centre"), sub("Awards dinner", 12, "19:00", "22:00", "Grand Kerala Convention Centre")];

  const events: EventRec[] = [
    { id: "e1", clientId: "c1", name: "Anjali & Rohan Wedding", type: "wedding", status: "planning", location: "Kochi", guestCount: 400, budget: 1500000,
      notes: "Traditional Hindu wedding with a modern reception. Groom's side travelling from Bengaluru.", subEvents: wedSubs, tasks: tasksFrom("wedding", 3), templateApplied: "wedding" },
    { id: "e2", clientId: "c2", name: "Kurian Spices Dealer Meet 2026", type: "corporate", status: "confirmed", location: "Kochi", guestCount: 250, budget: 850000,
      notes: "Product launch slot at 11:00. CEO keynote.", subEvents: corpSubs, tasks: tasksFrom("corporate", 5), templateApplied: "corporate" },
    { id: "e3", clientId: "c5", name: "TechNest AI for SMEs Workshop", type: "workshop", status: "confirmed", location: "Infopark, Kochi", guestCount: 60, budget: 180000,
      notes: "", subEvents: [sub("Workshop", 6, "09:30", "16:30", "TechNest Training Centre, Infopark")], tasks: tasksFrom("workshop", 4), templateApplied: "workshop" },
    { id: "e4", clientId: "c4", name: "Zara's 1st Birthday", type: "birthday", status: "planning", location: "Edappally, Kochi", guestCount: 120, budget: 250000,
      notes: "Jungle theme. Lots of kids under 6.", subEvents: [sub("Party", 19, "17:00", "21:00", "Lakeside Hall, Marine Drive")], tasks: tasksFrom("birthday", 1), templateApplied: "birthday" },
    { id: "e5", clientId: "c6", name: "Backwater Beats: Year-End DJ Night", type: "dj_night", status: "confirmed", location: "Fort Kochi", guestCount: 700, budget: 600000,
      notes: "Two DJs, 21+ only.", subEvents: [sub("DJ night", 29, "20:00", "23:59", "Harbour Rooftop, Fort Kochi")], tasks: tasksFrom("dj_night", 2), templateApplied: "dj_night" },
    { id: "e6", clientId: "c3", name: "Tharang '27 College Fest", type: "college_fest", status: "enquiry", location: "Vaikom", guestCount: 3000, budget: 1200000,
      notes: "2-day fest, pro-show on day 2.", subEvents: [sub("Day 1: competitions", 67, "09:00", "18:00", "College grounds"), sub("Day 2: pro-show", 68, "16:00", "22:30", "College grounds")], tasks: [] },
    { id: "e7", clientId: "c5", name: "TechNest Founders Seminar", type: "seminar", status: "completed", location: "Kochi", guestCount: 150, budget: 220000,
      notes: "", subEvents: [sub("Seminar", -9, "10:00", "15:00", "Lakeside Hall, Marine Drive")], tasks: tasksFrom("seminar", 9), templateApplied: "seminar" },
    { id: "e8", clientId: "c2", name: "Kurian Spices Onam Celebration", type: "corporate", status: "closed", location: "Kochi", guestCount: 180, budget: 400000,
      notes: "", subEvents: [sub("Onam sadya", -78, "11:00", "15:00", "Kurian Spices HQ, Kalamassery")], tasks: [] },
    { id: "e9", clientId: "c6", name: "Monsoon Unplugged Concert", type: "concert", status: "cancelled", location: "Kochi", guestCount: 1200, budget: 900000,
      notes: "Artist cancelled due to illness.", subEvents: [sub("Concert", 24, "18:00", "22:00", "Marine Drive Grounds")], tasks: [] },
  ];

  const items: PlanItem[] = [];
  const add = (eventId: string, p: Partial<PlanItem> & Pick<PlanItem, "category" | "kind" | "title">) => {
    const v = p.vendorId ? VENDORS.find((x) => x.id === p.vendorId) : undefined;
    items.push({
      id: uid(), eventId, inclusions: "", quantity: 1, vendorCost: 0, clientPrice: 0, status: "needed",
      payment: "unpaid", notes: "", attachments: [], options: [], vendorName: v?.name, ...p,
    });
  };
  const opt = (vendorId: string, vendorCost: number, clientPrice: number, note: string): PlanOption =>
    ({ id: uid(), vendorId, vendorName: vname(vendorId), vendorCost, clientPrice, note });

  // e1 wedding: the Flow A story
  const [haldi, sangeet, wedding, reception] = wedSubs;
  add("e1", { category: "Venue", kind: "booking", title: "Main hall, wedding + reception", vendorId: "v1", subEventId: wedding.id, startsAt: wedding.startsAt,
    inclusions: "Hall A full day, AC, 150-car parking, bridal room", vendorCost: 420000, clientPrice: 465000, status: "confirmed", payment: "advance", attachments: ["GKCC-booking-confirmation.pdf"] });
  add("e1", { category: "Venue", kind: "booking", title: "Sangeet hall", vendorId: "v2", subEventId: sangeet.id, startsAt: sangeet.startsAt,
    inclusions: "Evening slot, lawn + hall", vendorCost: 85000, clientPrice: 98000, status: "on_hold" });
  add("e1", { category: "Catering", kind: "placeholder", title: "Wedding sadya + reception dinner", subEventId: wedding.id, startsAt: wedding.startsAt, quantity: 400, unit: "plates",
    status: "options", notes: "Client wants to taste all three before choosing.",
    options: [opt("v3", 290000, 340000, "26-item sadya, payasam ×2"), opt("v4", 248000, 300000, "24-item sadya, live appam counter"), opt("v5", 312000, 360000, "Malabar biriyani at reception")] });
  add("e1", { category: "Decoration", kind: "booking", title: "Mandapam, stage and entrance", vendorId: "v6", subEventId: wedding.id, startsAt: wedding.startsAt,
    inclusions: "Brass-and-jasmine mandapam, entrance arch, stage backdrop", vendorCost: 210000, clientPrice: 255000, status: "requested", attachments: ["decor-moodboard.jpg"] });
  add("e1", { category: "Florists", kind: "offplatform", title: "Garlands and jasmine", vendorName: "Murugan Flower Stall, Ernakulam Market", vendorPhone: "+91 94470 33110",
    subEventId: wedding.id, startsAt: wedding.startsAt, inclusions: "2 wedding garlands, 40 jasmine strings", vendorCost: 18000, clientPrice: 24000, status: "confirmed", payment: "paid", notes: "Cash on delivery. Not on Eventra." });
  add("e1", { category: "Photography & video", kind: "booking", title: "Photo + cinematic film, all 4 functions", vendorId: "v7",
    inclusions: "2 photographers, 2 videographers, drone, 60-page album, teaser in 7 days", vendorCost: 165000, clientPrice: 195000, status: "confirmed", payment: "advance" });
  add("e1", { category: "Make-up", kind: "booking", title: "Bridal make-up (wedding + reception)", vendorId: "v8", subEventId: wedding.id, startsAt: at(40, "06:30"),
    vendorCost: 55000, clientPrice: 65000, status: "confirmed" });
  add("e1", { category: "Sound & light", kind: "internal", title: "Haldi sound + fairy lights", subEventId: haldi.id, startsAt: haldi.startsAt,
    inclusions: "Our own 2 speakers, 30 m fairy lights", vendorCost: 6000, clientPrice: 15000, status: "confirmed", notes: "From Nila Events store room." });
  add("e1", { category: "Car rental", kind: "placeholder", title: "Guest cars (Innova ×6, decorated car ×1)", quantity: 7, unit: "cars", status: "needed" });
  add("e1", { category: "Labour", kind: "labour", title: "Setup helpers, loaders, electrician", subEventId: wedding.id, startsAt: at(39, "06:00"),
    inclusions: "8 helpers, 4 loaders, 1 electrician for setup day", quantity: 13, unit: "people", vendorCost: 11700, clientPrice: 16000, status: "requested" });
  add("e1", { category: "DJ", kind: "placeholder", title: "Reception DJ", subEventId: reception.id, startsAt: reception.startsAt, status: "needed" });

  // e2 corporate
  add("e2", { category: "Venue", kind: "booking", title: "Hall B + dinner lawn", vendorId: "v1", vendorCost: 240000, clientPrice: 270000, status: "confirmed", payment: "paid" });
  add("e2", { category: "Catering", kind: "booking", title: "Lunch, 2 tea breaks, awards dinner", vendorId: "v3", quantity: 250, unit: "guests", vendorCost: 187500, clientPrice: 225000, status: "confirmed", payment: "advance" });
  add("e2", { category: "Sound & light", kind: "booking", title: "LED wall 16×9, 6 mics, projector", vendorId: "v10", vendorCost: 72000, clientPrice: 92000, status: "confirmed", payment: "advance" });
  add("e2", { category: "Stage & tent", kind: "booking", title: "Stage and branded backdrop", vendorId: "v13", vendorCost: 68000, clientPrice: 85000, status: "confirmed" });
  add("e2", { category: "Printing & branding", kind: "offplatform", title: "Standees, badges, backdrop flex", vendorName: "Print Point, Kaloor", vendorPhone: "+91 98460 77120", vendorCost: 24000, clientPrice: 34000, status: "confirmed", payment: "paid" });
  add("e2", { category: "Photography & video", kind: "booking", title: "Event photography + highlight reel", vendorId: "v7", vendorCost: 45000, clientPrice: 58000, status: "confirmed" });

  // e3 workshop
  add("e3", { category: "Catering", kind: "booking", title: "Tea ×2 and lunch", vendorId: "v4", quantity: 60, unit: "guests", vendorCost: 33000, clientPrice: 42000, status: "confirmed" });
  add("e3", { category: "Sound & light", kind: "internal", title: "Projector + 2 mics", vendorCost: 2000, clientPrice: 9000, status: "confirmed" });
  add("e3", { category: "Printing & branding", kind: "placeholder", title: "Participant kits", quantity: 60, unit: "kits", status: "needed" });

  // e4 birthday
  add("e4", { category: "Venue", kind: "booking", title: "Party hall (evening)", vendorId: "v2", vendorCost: 70000, clientPrice: 82000, status: "on_hold" });
  add("e4", { category: "Decoration", kind: "placeholder", title: "Jungle theme decor + balloons", status: "options",
    options: [opt("v6", 52000, 65000, "Full jungle set, photo booth"), { id: uid(), vendorName: "Balloon Bae (Instagram)", vendorPhone: "+91 90610 41188", vendorCost: 28000, clientPrice: 38000, note: "Balloon-only, off-platform" }] });
  add("e4", { category: "Catering", kind: "placeholder", title: "Snacks, dinner and cake", quantity: 120, unit: "guests", status: "needed" });

  // e5 DJ night
  add("e5", { category: "DJ", kind: "booking", title: "Headline + opening DJ", vendorId: "v9", vendorCost: 120000, clientPrice: 150000, status: "confirmed", payment: "advance" });
  add("e5", { category: "Sound & light", kind: "booking", title: "Club rig, lasers, haze machines", vendorId: "v10", vendorCost: 95000, clientPrice: 125000, status: "confirmed" });
  add("e5", { category: "Event security", kind: "booking", title: "Door + floor security", vendorId: "v14", quantity: 18, unit: "guards", vendorCost: 32400, clientPrice: 45000, status: "requested" });

  // e7 completed seminar
  add("e7", { category: "Venue", kind: "booking", title: "Seminar hall", vendorId: "v2", vendorCost: 60000, clientPrice: 72000, status: "confirmed", payment: "paid" });
  add("e7", { category: "Catering", kind: "booking", title: "Tea + lunch", vendorId: "v4", quantity: 150, unit: "guests", vendorCost: 66000, clientPrice: 84000, status: "confirmed", payment: "paid" });

  // Turn committed line items into bookings (7.4). Labour is §8 and stays a plain line item.
  const now = Date.now();
  let refNo = 24117;
  for (const i of items) {
    if (i.kind === "placeholder" || i.kind === "labour" || !["requested", "on_hold", "confirmed"].includes(i.status)) continue;
    const ev = events.find((e) => e.id === i.eventId)!;
    const vendor = VENDORS.find((x) => x.id === i.vendorId);
    const done = ev.status === "completed" || ev.status === "closed";
    const service: Booking["service"] =
      done ? "completed"
      : i.status === "requested" ? "requested"
      : i.status === "on_hold" ? "on_hold"
      : i.payment !== "unpaid" ? (ev.id === "e2" ? "preparing" : "advance_paid")
      : "confirmed";
    i.booking = {
      ref: `EVR-${refNo++}`, mode: i.kind !== "booking" ? "manual" : i.status === "on_hold" ? "hold" : vendor!.bookingMode,
      service, depositPct: vendor?.depositPct ?? 0, createdAt: now - 6 * 864e5, messages: [], changes: [],
      holdExpiresAt: i.status === "on_hold" ? now + 30 * 36e5 : undefined,
    };
  }
  const byTitle = (title: string) => items.find((i) => i.title === title)!;
  const msg = (from: Message["from"], text: string, hoursAgo: number): Message => ({ id: uid(), from, text, at: now - hoursAgo * 36e5 });

  Object.assign(byTitle("Main hall, wedding + reception"), { hallId: "h1", arrival: "06:00", setup: "08:30", teardown: "23:30", contact: "Rajesh (GKCC ops) · +91 98470 22110" });
  byTitle("Main hall, wedding + reception").booking!.messages = [
    msg("vendor", "Hall A is blocked for both slots. Bridal room keys will be handed over at 7 AM.", 50),
    msg("em", "Great. Can we get parking attendants from 9 AM?", 49),
    msg("vendor", "Yes, 4 attendants from 9 AM. Added to the booking.", 47),
  ];
  Object.assign(byTitle("Sangeet hall"), { hallId: "h1", arrival: "16:30", setup: "18:00", teardown: "23:00", contact: "Front desk · +91 98950 11402" });
  byTitle("Sangeet hall").booking!.messages = [msg("system", "Hold accepted by Lakeside Hall. Confirm and pay the advance before it expires.", 18)];
  Object.assign(byTitle("Mandapam, stage and entrance"), { arrival: "05:00", setup: "08:00", teardown: "23:00", contact: "Shibu (decor lead) · +91 97440 55018" });
  byTitle("Mandapam, stage and entrance").booking!.messages = [msg("system", "Request to book sent. Petal & Brass usually replies within 1.5 hours.", 1)];
  Object.assign(byTitle("Photo + cinematic film, all 4 functions"), { arrival: "07:00", teardown: "22:45", contact: "Akhil · +91 90480 66213" });
  byTitle("Photo + cinematic film, all 4 functions").booking!.changes = [{ id: uid(), summary: "Add drone coverage for the reception", priceDelta: 15000, status: "approved", at: now - 3 * 864e5 }];
  Object.assign(byTitle("Bridal make-up (wedding + reception)"), { arrival: "06:30", setup: "09:00", contact: "Reshma · +91 95260 31177" });
  Object.assign(byTitle("Garlands and jasmine"), { arrival: "07:30", setup: "08:30", contact: "Murugan · +91 94470 33110" });
  Object.assign(byTitle("Haldi sound + fairy lights"), { arrival: "07:00", setup: "07:45", teardown: "11:30", contact: "Vinod (our team)" });
  Object.assign(byTitle("Setup helpers, loaders, electrician"), {
    roles: [{ role: "Helper", headcount: 8 }, { role: "Loader", headcount: 4 }, { role: "Electrician", headcount: 1 }],
    arrival: "06:00", setup: "08:00", teardown: "23:30", contact: "Crew lead Biju · +91 98461 70045",
  });
  byTitle("Hall B + dinner lawn").hallId = "h2";
  byTitle("Party hall (evening)").hallId = "h2";
  byTitle("Seminar hall").hallId = "h1";

  // EM-21 board rows: vendors and venue halls the EM is weighing up
  const shortlists: Record<string, string[]> = {
    e1: ["v1:h1", "v2:h1", "v17:h1", "v19:h2", "v3", "v4", "v5", "v6", "v7", "v8", "v11", "v21", "v9", "v20"],
  };
  for (const e of events) if (!shortlists[e.id])
    shortlists[e.id] = [...new Set(items.filter((i) => i.eventId === e.id && i.vendorId).map((i) => (i.hallId ? `${i.vendorId}:${i.hallId}` : i.vendorId!)))];

  return { clients, events, items, shortlists, vendors: VENDORS };
}

export const ACTIVITY = [
  { who: "MK", text: "Thalassery Kitchen sent a revised sadya quote for Anjali & Rohan.", meta: "Catering · 12 min ago" },
  { who: "AJ", text: "Lakeside Hall put the sangeet slot on hold for 48 hours.", meta: "Venue · 1 h ago" },
  { who: "TK", text: "Thomas Kurian approved the dealer meet branding artwork.", meta: "Client · 3 h ago" },
];

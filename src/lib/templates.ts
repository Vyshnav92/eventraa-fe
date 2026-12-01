import type { EventType } from "./types";

// EM-11. Section names come from the Event Arrangements Checklist.
export const SECTIONS = [
  "Pre-event planning", "Venue & logistics", "Entry management", "Guest/performer management", "Marketing",
  "Catering", "Safety & security", "Staff", "Day-of operations", "Post-event",
] as const;

export interface Template {
  items: { category: string; title: string }[];
  tasks: { section: (typeof SECTIONS)[number]; title: string }[];
}

const common = {
  post: [
    { section: "Post-event", title: "Settle all vendor balances" },
    { section: "Post-event", title: "Collect client feedback and photos" },
  ],
  dayOf: [
    { section: "Day-of operations", title: "Share run sheet with vendors and crew" },
    { section: "Day-of operations", title: "On-site coordinator check-in 3 hours before start" },
  ],
} as const;

export const TEMPLATES: Partial<Record<EventType, Template>> = {
  wedding: {
    items: [
      { category: "Venue", title: "Wedding hall" },
      { category: "Catering", title: "Sadya / wedding lunch" },
      { category: "Decoration", title: "Mandapam and stage decor" },
      { category: "Florists", title: "Garlands and floral arrangements" },
      { category: "Photography & video", title: "Photo + cinematic video team" },
      { category: "Make-up", title: "Bridal make-up and hair" },
      { category: "Sound & light", title: "Sound, lighting and nadaswaram setup" },
      { category: "Car rental", title: "Guest and family cars" },
      { category: "Labour", title: "Setup helpers and serving staff" },
    ],
    tasks: [
      { section: "Pre-event planning", title: "Finalise guest list with client" },
      { section: "Pre-event planning", title: "Lock muhurtham time with family" },
      { section: "Venue & logistics", title: "Venue site visit with decorator" },
      { section: "Guest/performer management", title: "Outstation guest accommodation" },
      { section: "Catering", title: "Menu tasting with client" },
      { section: "Catering", title: "Confirm final headcount with caterer" },
      ...common.dayOf, ...common.post,
    ],
  },
  reception: {
    items: [
      { category: "Venue", title: "Reception hall" },
      { category: "Catering", title: "Dinner buffet" },
      { category: "Decoration", title: "Stage and entrance decor" },
      { category: "Photography & video", title: "Photo + video" },
      { category: "DJ", title: "DJ / live music" },
      { category: "Sound & light", title: "Sound and lighting" },
    ],
    tasks: [
      { section: "Pre-event planning", title: "Confirm guest count" },
      { section: "Catering", title: "Finalise dinner menu" },
      { section: "Guest/performer management", title: "Couple entry sequence" },
      ...common.dayOf, ...common.post,
    ],
  },
  corporate: {
    items: [
      { category: "Venue", title: "Conference hall" },
      { category: "Catering", title: "Lunch and tea breaks" },
      { category: "Sound & light", title: "AV: projector, mics, LED wall" },
      { category: "Stage & tent", title: "Stage and backdrop" },
      { category: "Printing & branding", title: "Standees, badges, backdrop print" },
      { category: "Photography & video", title: "Event photography" },
    ],
    tasks: [
      { section: "Pre-event planning", title: "Agenda sign-off with client" },
      { section: "Entry management", title: "Registration desk and badges" },
      { section: "Guest/performer management", title: "Speaker travel and green room" },
      { section: "Marketing", title: "Branding artwork approval" },
      ...common.dayOf, ...common.post,
    ],
  },
  college_fest: {
    items: [
      { category: "Stage & tent", title: "Main stage and tents" },
      { category: "Sound & light", title: "Concert-grade sound and lights" },
      { category: "DJ", title: "Pro-show DJ" },
      { category: "Catering", title: "Food stalls" },
      { category: "Event security", title: "Crowd security" },
      { category: "Printing & branding", title: "Posters, banners, wristbands" },
      { category: "Labour", title: "Volunteers and loaders" },
    ],
    tasks: [
      { section: "Pre-event planning", title: "Permissions from college and police" },
      { section: "Pre-event planning", title: "Sponsorship deck and follow-ups" },
      { section: "Entry management", title: "Registration and wristband entry" },
      { section: "Guest/performer management", title: "Performer riders and hospitality" },
      { section: "Marketing", title: "Social media campaign" },
      { section: "Safety & security", title: "First-aid desk and fire safety" },
      { section: "Staff", title: "Volunteer briefing" },
      ...common.dayOf, ...common.post,
    ],
  },
  workshop: {
    items: [
      { category: "Venue", title: "Training room" },
      { category: "Catering", title: "Tea and lunch" },
      { category: "Sound & light", title: "Projector and mics" },
      { category: "Printing & branding", title: "Participant kits" },
    ],
    tasks: [
      { section: "Pre-event planning", title: "Confirm trainer and session plan" },
      { section: "Entry management", title: "Participant registration list" },
      { section: "Venue & logistics", title: "Wi-Fi and power points check" },
      ...common.dayOf, ...common.post,
    ],
  },
  seminar: {
    items: [
      { category: "Venue", title: "Auditorium" },
      { category: "Sound & light", title: "Stage AV" },
      { category: "Catering", title: "Tea break" },
      { category: "Photography & video", title: "Recording" },
    ],
    tasks: [
      { section: "Guest/performer management", title: "Speaker confirmations" },
      { section: "Marketing", title: "Invites and RSVPs" },
      { section: "Entry management", title: "Seating plan" },
      ...common.dayOf, ...common.post,
    ],
  },
  concert: {
    items: [
      { category: "Venue", title: "Open ground / arena" },
      { category: "Stage & tent", title: "Stage, truss and roof" },
      { category: "Sound & light", title: "Line array and moving heads" },
      { category: "Event security", title: "Bouncers and barricades" },
      { category: "Catering", title: "F&B counters" },
      { category: "Labour", title: "Stage crew and loaders" },
    ],
    tasks: [
      { section: "Pre-event planning", title: "Police and fire NOC" },
      { section: "Guest/performer management", title: "Artist tech rider sign-off" },
      { section: "Entry management", title: "Gates, ticket scanning and queues" },
      { section: "Safety & security", title: "Crowd management plan" },
      { section: "Marketing", title: "Artist announcement and ticket push" },
      ...common.dayOf, ...common.post,
    ],
  },
  dj_night: {
    items: [
      { category: "Venue", title: "Club / rooftop" },
      { category: "DJ", title: "Headline DJ" },
      { category: "Sound & light", title: "Club sound, lasers, haze" },
      { category: "Event security", title: "Door security" },
    ],
    tasks: [
      { section: "Pre-event planning", title: "Excise and late-night permissions" },
      { section: "Entry management", title: "Guest list and door policy" },
      { section: "Marketing", title: "Instagram teaser and promoter push" },
      ...common.dayOf, ...common.post,
    ],
  },
  birthday: {
    items: [
      { category: "Venue", title: "Party hall" },
      { category: "Catering", title: "Snacks, dinner and cake" },
      { category: "Decoration", title: "Theme decor and balloons" },
      { category: "Photography & video", title: "Photographer" },
    ],
    tasks: [
      { section: "Pre-event planning", title: "Pick theme with client" },
      { section: "Guest/performer management", title: "Kids' entertainer or games host" },
      ...common.dayOf,
    ],
  },
};

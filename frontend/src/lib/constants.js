import { t } from "../i18n";
import {
  Wrench, Zap, Sparkles, ChefHat, GraduationCap, Car, Sprout, Paintbrush,
  Hammer, Baby, Truck, ShieldCheck, Music, MoreHorizontal, Laptop, Scissors,
} from "lucide-react";

// `id` is what gets stored on jobs (job.service) and on worker profiles (user.skills).
// The ids match the professions used by earlier versions of Saarthi so old data keeps matching.
export const SERVICES = [
  { id: "Plumber", label: "Plumbing", icon: Wrench, hue: "#2f7bd6", tasks: [["Leak or drip fix", 300], ["Tap / fitting install", 400], ["Pipe repair", 500], ["Blocked drain", 450], ["Bathroom setup", 2000]] },
  { id: "Electrician", label: "Electrical", icon: Zap, hue: "#d9a21b", tasks: [["Fan install", 300], ["Light fitting", 200], ["Switch / socket repair", 250], ["Wiring fault", 600], ["Inverter setup", 800]] },
  { id: "Cleaner", label: "Cleaning", icon: Sparkles, hue: "#16a37a", tasks: [["Home cleaning", 400], ["Deep cleaning", 1200], ["Kitchen cleaning", 600], ["Bathroom cleaning", 400], ["Sofa / carpet", 700]] },
  { id: "Carpenter", label: "Carpentry", icon: Hammer, hue: "#a2652e", tasks: [["Furniture repair", 400], ["Door / window fix", 300], ["Furniture assembly", 500], ["Custom shelf", 1500]] },
  { id: "Painter", label: "Painting", icon: Paintbrush, hue: "#c4508a", tasks: [["Room painting", 2500], ["Wall touch-up", 800], ["Exterior painting", 4000], ["Furniture polish", 800]] },
  { id: "Mechanic", label: "Vehicle repair", icon: Car, hue: "#5a6470", tasks: [["Bike service", 400], ["Car service", 1500], ["Battery / jump start", 250], ["Tyre puncture", 150]] },
  { id: "Chef", label: "Cooking", icon: ChefHat, hue: "#e0622c", tasks: [["Daily meals", 300], ["Party cooking", 1500], ["Special dinner", 800]] },
  { id: "Tutor", label: "Tutoring", icon: GraduationCap, hue: "#6b5bd6", tasks: [["School tutoring", 300], ["Exam prep", 450], ["Language lessons", 350], ["Music lessons", 400]] },
  { id: "Gardener", label: "Gardening", icon: Sprout, hue: "#4a9a2f", tasks: [["Garden upkeep", 500], ["Lawn mowing", 300], ["Planting", 250]] },
  { id: "Driver", label: "Driving", icon: Truck, hue: "#2a8a9c", tasks: [["Driver for the day", 900], ["Airport drop", 700], ["Outstation trip", 2000]] },
  { id: "Mover", label: "Moving help", icon: Truck, hue: "#7a5a3a", tasks: [["Shift furniture", 600], ["Loading / unloading", 500], ["House move helper", 1200]] },
  { id: "Babysitter", label: "Babysitting", icon: Baby, hue: "#d65b7a", tasks: [["A few hours", 250], ["Full day", 1000], ["Evening / night", 800]] },
  { id: "Beautician", label: "Salon at home", icon: Scissors, hue: "#b04fc0", tasks: [["Haircut", 300], ["Facial / cleanup", 600], ["Bridal / event", 3000]] },
  { id: "Tech", label: "Tech help", icon: Laptop, hue: "#3b6fe0", tasks: [["Laptop / PC fix", 500], ["Wi-Fi setup", 300], ["Phone help", 250]] },
  { id: "Security Guard", label: "Security", icon: ShieldCheck, hue: "#38464f", tasks: [["Event security", 1000], ["Night watch", 800]] },
  { id: "DJ", label: "DJ & events", icon: Music, hue: "#8c3fd1", tasks: [["House party", 3000], ["Wedding", 6000]] },
  { id: "Other", label: "Something else", icon: MoreHorizontal, hue: "#6c7175", tasks: [] },
];

const BY_ID = Object.fromEntries(SERVICES.map((s) => [s.id.toLowerCase(), s]));
const BY_LABEL = Object.fromEntries(SERVICES.map((s) => [s.label.toLowerCase(), s]));

export function getService(id) {
  if (!id) return SERVICES[SERVICES.length - 1];
  const key = String(id).toLowerCase();
  return BY_ID[key] || BY_LABEL[key] || SERVICES[SERVICES.length - 1];
}

/** Where people reach Saarthi for help, privacy and deletion requests. */
export const SUPPORT_EMAIL = "support@saarthi.works";

export const CITIES = ["Mumbai", "Delhi", "Bengaluru", "Hyderabad", "Chennai", "Kolkata", "Pune", "Ahmedabad", "Jaipur", "Surat", "Lucknow", "Indore"];

export const URGENCY = {
  urgent: { label: "Today", hint: "As soon as possible" },
  soon: { label: "This week", hint: "In the next few days" },
  flexible: { label: "Flexible", hint: "Whenever works" },
};

export const PAY_TYPES = {
  fixed: { label: "Fixed price", suffix: "" },
  hourly: { label: "Per hour", suffix: "/hr" },
  daily: { label: "Per day", suffix: "/day" },
};

// Lifecycle: open → accepted → submitted → completed   (or → cancelled)
export const STATUS = {
  open: { label: "Looking for a worker", tone: "info" },
  accepted: { label: "In progress", tone: "good" },
  submitted: { label: "Waiting for confirmation", tone: "accent" },
  completed: { label: "Done", tone: "neutral" },
  cancelled: { label: "Cancelled", tone: "bad" },
};

export const ACTIVE_STATUSES = ["accepted", "submitted"];

export const JOB_TTL_DAYS = 7;

export function urgencyLabel(u) {
  if (!u) return t(URGENCY.flexible.label);
  const key = String(u).toLowerCase();
  if (key === "normal") return t(URGENCY.soon.label);
  return URGENCY[key] ? t(URGENCY[key].label) : String(u).replace(/\b\w/g, (c) => c.toUpperCase());
}

/** Translated name of a type of work. */
export const serviceLabel = (id) => t(getService(id).label);

// Rough guess of the service from free text ("kitchen tap is leaking" → Plumber).
const KEYWORDS = {
  Plumber: ["plumb", "leak", "tap", "pipe", "drain", "flush", "toilet", "sink", "geyser", "bathroom fitting"],
  Electrician: ["electric", "fan", "light", "switch", "socket", "wiring", "inverter", "mcb", "power"],
  Cleaner: ["clean", "dust", "mop", "sweep", "maid"],
  Carpenter: ["carpent", "furniture", "door", "wardrobe", "shelf", "bed", "cupboard", "wood"],
  Painter: ["paint", "polish", "wall"],
  Mechanic: ["bike", "car ", "scooter", "tyre", "puncture", "battery", "mechanic"],
  Chef: ["cook", "chef", "meal", "food", "catering"],
  Tutor: ["tutor", "teach", "lesson", "class", "homework", "exam", "maths", "math", "english"],
  Gardener: ["garden", "lawn", "plant", "hedge"],
  Driver: ["driver", "drive", "airport", "trip"],
  Mover: ["move", "moving", "shift", "packing", "loading"],
  Babysitter: ["baby", "child", "kid", "nanny"],
  Beautician: ["hair", "facial", "makeup", "salon", "waxing", "mehendi"],
  Tech: ["laptop", "computer", "wifi", "wi-fi", "printer", "phone", "router"],
  "Security Guard": ["security", "guard", "watchman"],
  DJ: ["dj", "music", "sound system"],
};
export function guessService(text) {
  const t = ` ${String(text || "").toLowerCase()} `;
  return Object.entries(KEYWORDS).find(([, words]) => words.some((w) => t.includes(w)))?.[0] || null;
}

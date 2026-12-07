// Demo mode for the live demo on GitHub Pages, where the Express + MongoDB
// backend is not running. It answers the same API calls the backend does
// (see backend/controllers) from the browser's localStorage, so the inquiry
// form and the admin dashboard both work. Running on localhost, the real
// backend is used as before.

export const IS_DEMO = !["localhost", "127.0.0.1"].includes(window.location.hostname);
export const DEMO_LOGIN = { email: "admin@cynbit.demo", password: "demo1234" };

// App routes relative to where the app is served (/ locally, /fullstack/ on Pages)
const BASE = import.meta.env.BASE_URL.replace(/\/$/, "");
export const appPath = () => window.location.pathname.slice(BASE.length).replace(/\/$/, "") || "/";
export const toApp = (route) => BASE + route;

const KEY = "cynbitDemoLeads";
const STATUSES = ["New", "Contacted", "Qualified", "Converted", "Rejected"];

function seed() {
  const day = 86400000, now = Date.now();
  const sample = [
    ["Aarav Mehta", "aarav@example.com", "Web Development", "₹60,000", "1 month", "Need a fast business website with a contact form and blog.", "New", 1],
    ["Sneha Kapoor", "sneha@example.com", "AI Solutions", "₹1,20,000", "2 months", "Looking for a chatbot that answers customer questions on WhatsApp.", "Contacted", 2],
    ["Rohan Das", "rohan@example.com", "UI/UX Design", "₹35,000", "3 weeks", "Redesign of our mobile app onboarding screens.", "Qualified", 4],
    ["Neha Joshi", "neha@example.com", "Digital Solutions", "₹80,000", "6 weeks", "Inventory dashboard for our three retail stores.", "Converted", 7],
    ["Vikram Rawat", "vikram@example.com", "Web Development", "Not specified", "Not specified", "Want a booking website for a homestay.", "New", 9],
  ];
  return sample.map(([name, email, service, budget, timeline, message, status, ago], i) => {
    const t = new Date(now - ago * day).toISOString();
    return { _id: "demo" + (i + 1), name, email, service, budget, timeline, message, status, createdAt: t, updatedAt: t };
  });
}

function load() {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY));
    if (Array.isArray(saved)) return saved;
  } catch { /* fall through to sample data */ }
  const leads = seed();
  save(leads);
  return leads;
}
function save(leads) {
  try { localStorage.setItem(KEY, JSON.stringify(leads)); } catch { /* storage unavailable */ }
}

const reply = (status, body) =>
  new Promise((resolve) =>
    setTimeout(() => resolve(new Response(JSON.stringify(body), {
      status, headers: { "Content-Type": "application/json" },
    })), 350));

function authed(init) {
  const h = init?.headers || {};
  return (h.Authorization || h.authorization || "").startsWith("Bearer demo-token");
}

function handle(path, init = {}) {
  const method = (init.method || "GET").toUpperCase();
  const body = init.body ? JSON.parse(init.body) : {};

  if (path === "/api/auth/login" && method === "POST") {
    const ok = (body.email || "").trim().toLowerCase() === DEMO_LOGIN.email && body.password === DEMO_LOGIN.password;
    return ok
      ? reply(200, { success: true, message: "Login successful", token: "demo-token-" + Date.now() })
      : reply(401, { success: false, message: "Invalid email or password" });
  }

  if (path === "/api/leads" && method === "POST") {
    const { name, email, service, budget, timeline, message } = body;
    if (!name || !email || !service) {
      return reply(400, { success: false, message: "Name, email and service are required" });
    }
    const t = new Date().toISOString();
    const lead = {
      _id: "demo" + Date.now(), name: name.trim(), email: email.trim().toLowerCase(), service,
      budget: budget || "Not specified", timeline: timeline || "Not specified",
      message: message || "", status: "New", createdAt: t, updatedAt: t,
    };
    save([lead, ...load()]);
    return reply(201, { success: true, message: "Inquiry submitted successfully", data: lead });
  }

  if (!authed(init)) return reply(401, { success: false, message: "Not authorized" });

  if (path === "/api/leads" && method === "GET") {
    const leads = load().sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    return reply(200, { success: true, count: leads.length, data: leads });
  }

  const m = path.match(/^\/api\/leads\/([^/]+)$/);
  if (m) {
    const leads = load();
    const lead = leads.find((l) => l._id === m[1]);
    if (!lead) return reply(404, { success: false, message: "Lead not found" });
    if (method === "PATCH") {
      if (!STATUSES.includes(body.status)) return reply(400, { success: false, message: "Invalid status" });
      lead.status = body.status;
      lead.updatedAt = new Date().toISOString();
      save(leads);
      return reply(200, { success: true, message: "Inquiry updated successfully", data: lead });
    }
    if (method === "DELETE") {
      save(leads.filter((l) => l._id !== m[1]));
      return reply(200, { success: true, message: "Inquiry deleted successfully" });
    }
  }

  return reply(404, { success: false, message: "Route not found" });
}

if (IS_DEMO) {
  const realFetch = window.fetch.bind(window);
  window.fetch = (input, init) => {
    const url = typeof input === "string" ? input : input.url;
    if (url.startsWith("http://localhost:5000/")) return handle(new URL(url).pathname, init);
    return realFetch(input, init);
  };
}

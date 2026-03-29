import { useState, useEffect, useRef } from "react";

// ─── Mock Data ────────────────────────────────────────────────────────────────
const MOCK_ALERTS = [
  { id: 1, type: "flood", severity: "HIGH", title: "Flash Flood Warning", location: "Mumbai, Maharashtra", time: "2 min ago", details: "Heavy rainfall expected. Water levels rising near Mithi River. Evacuate low-lying areas immediately.", verified: true },
  { id: 2, type: "cyclone", severity: "CRITICAL", title: "Cyclone Alert - Bay of Bengal", location: "Coastal Odisha", time: "15 min ago", details: "Category 4 cyclone approaching. Wind speed 180 km/h. Coastal areas must evacuate.", verified: true },
  { id: 3, type: "earthquake", severity: "MEDIUM", title: "Earthquake 5.2 Magnitude", location: "Uttarakhand", time: "1 hr ago", details: "Tremors felt in Chamoli district. Aftershocks possible. Stay away from damaged structures.", verified: true },
  { id: 4, type: "fire", severity: "HIGH", title: "Forest Fire Alert", location: "Uttarakhand Hills", time: "3 hr ago", details: "Wildfire spreading rapidly. 3 villages under evacuation order. Do not use mountain roads.", verified: false },
];

const SAFETY_TIPS = {
  flood: ["Move to higher ground immediately", "Do not walk through moving water", "Disconnect electrical appliances", "Keep emergency kit ready", "Follow official evacuation routes", "Store drinking water in clean containers"],
  earthquake: ["Drop, Cover, Hold On", "Stay away from windows", "If outdoors, move away from buildings", "Do not use elevators", "Check for gas leaks after shaking stops", "Use text messages to save network"],
  cyclone: ["Board up windows and doors", "Stock 72-hour emergency supplies", "Identify nearest shelter", "Charge all devices now", "Stay indoors during landfall", "Avoid flooded roads after storm"],
  fire: ["Evacuate immediately if ordered", "Close all doors to slow fire spread", "Stay low to avoid smoke inhalation", "Call 101 for fire emergency", "Do not use lifts", "Meet at pre-decided family point"],
};

const SHELTERS = [
  { id: 1, name: "Government School, Bandra", type: "shelter", distance: "1.2 km", capacity: 500, available: true },
  { id: 2, name: "Lilavati Hospital", type: "hospital", distance: "2.1 km", capacity: 200, available: true },
  { id: 3, name: "NDRF Relief Camp, Kurla", type: "relief", distance: "4.5 km", capacity: 1000, available: true },
  { id: 4, name: "Municipal Hall, Andheri", type: "shelter", distance: "6.3 km", capacity: 800, available: false },
];

const RESOURCES = [
  { id: 1, user: "Ravi Kumar", type: "offer", category: "food", item: "500 packed meals available", location: "Dharavi", time: "10 min ago", urgent: false },
  { id: 2, user: "Sunita Devi", type: "request", category: "medical", item: "Insulin needed urgently", location: "Sion", time: "5 min ago", urgent: true },
  { id: 3, user: "ASHA Workers Group", type: "offer", category: "water", item: "Clean water tanker, 5000L", location: "Kurla West", time: "30 min ago", urgent: false },
  { id: 4, user: "Rehman Ali", type: "request", category: "food", item: "Food for family of 6, 2 days stranded", location: "Mankhurd", time: "1 hr ago", urgent: true },
];

const FAMILY = [
  { id: 1, name: "Priya (Wife)", status: "safe", location: "Home, Bandra", battery: 72, lastSeen: "5 min ago" },
  { id: 2, name: "Arjun (Son)", status: "unknown", location: "Last: School, Andheri", battery: 34, lastSeen: "2 hr ago" },
  { id: 3, name: "Meena (Mother)", status: "safe", location: "Shelter Camp, Kurla", battery: 88, lastSeen: "20 min ago" },
];

const NEWS_FEED = [
  { id: 1, source: "NDMA India", title: "NDRF teams deployed in 12 districts across Maharashtra", time: "20 min ago", official: true },
  { id: 2, source: "IMD Alert", title: "Red alert issued for Konkan coast — heavy rainfall next 48 hours", time: "1 hr ago", official: true },
  { id: 3, source: "Mumbai Police", title: "Helpline 100 & 1916 active. Do not spread unverified messages.", time: "2 hr ago", official: true },
  { id: 4, source: "Health Dept.", title: "Mobile medical units deployed. Call 108 for medical emergencies.", time: "3 hr ago", official: true },
];

const PREP_GUIDES = [
  { id: 1, title: "Emergency Kit Checklist", icon: "🎒", items: ["Water (3L/person/day)", "Non-perishable food (72hrs)", "Flashlight & batteries", "First aid kit", "Whistle to signal for help", "Dust mask", "Plastic sheeting & duct tape", "Moist towelettes", "Wrench to shut off utilities", "Manual can opener", "Local maps", "Cell phone with chargers"] },
  { id: 2, title: "First Aid Basics", icon: "🩺", items: ["CPR: 30 compressions, 2 breaths", "For bleeding: Apply firm pressure", "Fracture: Immobilize, don't straighten", "Burns: Cool with water, not ice", "Shock: Lay flat, elevate legs", "Choking: 5 back blows, 5 abdominal thrusts"] },
  { id: 3, title: "Evacuation Plan", icon: "🗺️", items: ["Identify 2 exit routes from home", "Choose meeting point outside home", "Choose meeting point outside neighborhood", "Keep copies of documents in waterproof bag", "Know location of nearest shelter", "Practice drill every 6 months"] },
];

const DISASTER_ICONS = { flood: "🌊", earthquake: "🏚️", cyclone: "🌀", fire: "🔥" };
const SEVERITY_COLORS = { CRITICAL: "#ef4444", HIGH: "#f97316", MEDIUM: "#eab308", LOW: "#22c55e" };
const SEVERITY_BG = { CRITICAL: "#ef444418", HIGH: "#f9731618", MEDIUM: "#eab30818", LOW: "#22c55e18" };

function SOSModal({ onClose }) {
  const [countdown, setCountdown] = useState(5);
  const [sent, setSent] = useState(false);
  useEffect(() => {
    if (countdown > 0 && !sent) { const t = setTimeout(() => setCountdown(c => c - 1), 1000); return () => clearTimeout(t); }
    else if (countdown === 0 && !sent) setSent(true);
  }, [countdown, sent]);
  return (
    <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.8)", zIndex: 9999, display: "flex", alignItems: "center", justifyContent: "center" }}>
      <div style={{ background: "#161616", border: "2px solid #ef4444", borderRadius: 20, padding: 48, width: 460, textAlign: "center", boxShadow: "0 0 60px #ef444433" }}>
        {!sent ? (
          <>
            <div style={{ fontSize: 72, marginBottom: 12 }}>🆘</div>
            <h2 style={{ color: "#ef4444", fontFamily: "'Bebas Neue', sans-serif", fontSize: 36, letterSpacing: 3, marginBottom: 8 }}>SOS SENDING IN {countdown}s</h2>
            <p style={{ color: "#999", fontSize: 14, marginBottom: 20, lineHeight: 1.6 }}>Your location and emergency message will be broadcast to nearby users, family contacts, and NDRF emergency line.</p>
            <div style={{ background: "#ef444418", border: "1px solid #ef444433", borderRadius: 10, padding: 14, marginBottom: 24, fontSize: 13, color: "#fca5a5", lineHeight: 1.8 }}>
              📍 Mumbai, 19.054°N 72.842°E<br />🔋 Battery: 68% &nbsp;|&nbsp; 📡 GPS: Active
            </div>
            <button onClick={onClose} style={{ background: "#2a2a2a", color: "#fff", border: "none", borderRadius: 10, padding: "12px 32px", cursor: "pointer", fontSize: 14 }}>Cancel</button>
          </>
        ) : (
          <>
            <div style={{ fontSize: 72 }}>✅</div>
            <h2 style={{ color: "#22c55e", fontFamily: "'Bebas Neue', sans-serif", fontSize: 36, letterSpacing: 3, marginBottom: 8 }}>SOS SENT!</h2>
            <p style={{ color: "#999", fontSize: 14, marginBottom: 24 }}>Alert sent to 3 nearby users, 2 family contacts, and NDRF emergency line.</p>
            <button onClick={onClose} style={{ background: "#22c55e", color: "#fff", border: "none", borderRadius: 10, padding: "12px 32px", cursor: "pointer", fontSize: 14 }}>Close</button>
          </>
        )}
      </div>
    </div>
  );
}

function DashboardScreen({ location, setLocation }) {
  const [editing, setEditing] = useState(false);
  const [locVal, setLocVal] = useState(location);
  return (
    <div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 16, marginBottom: 24 }}>
        {[
          { label: "Active Alerts", value: "4", icon: "🚨", color: "#ef4444" },
          { label: "Nearby Shelters", value: "3", icon: "🏫", color: "#3b82f6" },
          { label: "Family Safe", value: "2/3", icon: "👨‍👩‍👧", color: "#22c55e" },
          { label: "Mesh Devices", value: "3", icon: "📡", color: "#8b5cf6" },
        ].map(s => (
          <div key={s.label} style={{ background: "#161616", border: "1px solid #222", borderRadius: 14, padding: 20 }}>
            <div style={{ fontSize: 28, marginBottom: 8 }}>{s.icon}</div>
            <div style={{ color: s.color, fontFamily: "'Bebas Neue', sans-serif", fontSize: 32, letterSpacing: 1 }}>{s.value}</div>
            <div style={{ color: "#555", fontSize: 12, marginTop: 2 }}>{s.label}</div>
          </div>
        ))}
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16 }}>
        <div style={{ background: "#161616", border: "1px solid #222", borderRadius: 14, padding: 20 }}>
          <div style={{ fontFamily: "'Bebas Neue', sans-serif", color: "#ef4444", letterSpacing: 2, fontSize: 15, marginBottom: 14 }}>🚨 ACTIVE ALERTS</div>
          {MOCK_ALERTS.map(a => (
            <div key={a.id} style={{ borderLeft: `3px solid ${SEVERITY_COLORS[a.severity]}`, background: SEVERITY_BG[a.severity], borderRadius: "0 8px 8px 0", padding: "10px 14px", marginBottom: 10 }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
                  <span>{DISASTER_ICONS[a.type]}</span>
                  <div>
                    <div style={{ color: "#fff", fontSize: 13, fontWeight: 600 }}>{a.title}</div>
                    <div style={{ color: "#555", fontSize: 11 }}>📍 {a.location} · {a.time}</div>
                  </div>
                </div>
                <span style={{ background: SEVERITY_COLORS[a.severity] + "33", color: SEVERITY_COLORS[a.severity], fontSize: 10, padding: "2px 8px", borderRadius: 99, fontWeight: 700 }}>{a.severity}</span>
              </div>
            </div>
          ))}
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          <div style={{ background: "#161616", border: "1px solid #222", borderRadius: 14, padding: 16, display: "flex", alignItems: "center", gap: 10 }}>
            <span style={{ fontSize: 18 }}>📍</span>
            {editing ? (
              <>
                <input value={locVal} onChange={e => setLocVal(e.target.value)} style={{ flex: 1, background: "transparent", border: "none", color: "#fff", fontSize: 14, outline: "none" }} />
                <button onClick={() => { setLocation(locVal); setEditing(false); }} style={{ background: "#ef4444", color: "#fff", border: "none", borderRadius: 6, padding: "4px 12px", cursor: "pointer", fontSize: 12 }}>Set</button>
              </>
            ) : (
              <>
                <span style={{ flex: 1, color: "#ccc", fontSize: 14 }}>{location}</span>
                <button onClick={() => setEditing(true)} style={{ background: "#2a2a2a", color: "#888", border: "none", borderRadius: 6, padding: "4px 12px", cursor: "pointer", fontSize: 12 }}>Change</button>
              </>
            )}
          </div>
          <div style={{ background: "#161616", border: "1px solid #222", borderRadius: 14, padding: 20 }}>
            <div style={{ fontFamily: "'Bebas Neue', sans-serif", color: "#22c55e", letterSpacing: 2, fontSize: 15, marginBottom: 14 }}>👨‍👩‍👧 FAMILY STATUS</div>
            {FAMILY.map(f => {
              const sc = { safe: "#22c55e", unknown: "#f59e0b", danger: "#ef4444" };
              return (
                <div key={f.id} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "8px 0", borderBottom: "1px solid #1e1e1e" }}>
                  <div>
                    <div style={{ color: "#fff", fontSize: 13 }}>{f.name}</div>
                    <div style={{ color: "#555", fontSize: 11 }}>📍 {f.location}</div>
                  </div>
                  <div style={{ textAlign: "right" }}>
                    <div style={{ color: sc[f.status], fontSize: 12, fontWeight: 700 }}>{f.status.toUpperCase()}</div>
                    <div style={{ color: "#444", fontSize: 11 }}>🔋 {f.battery}%</div>
                  </div>
                </div>
              );
            })}
          </div>
          <div style={{ background: "#161616", border: "1px solid #222", borderRadius: 14, padding: 20 }}>
            <div style={{ fontFamily: "'Bebas Neue', sans-serif", color: "#3b82f6", letterSpacing: 2, fontSize: 15, marginBottom: 14 }}>📰 LATEST UPDATES</div>
            {NEWS_FEED.slice(0, 3).map(n => (
              <div key={n.id} style={{ padding: "8px 0", borderBottom: "1px solid #1e1e1e" }}>
                <div style={{ color: "#ef4444", fontSize: 11, fontWeight: 700, marginBottom: 2 }}>{n.source}</div>
                <div style={{ color: "#ccc", fontSize: 13 }}>{n.title}</div>
                <div style={{ color: "#444", fontSize: 11, marginTop: 2 }}>{n.time}</div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

function AlertsScreen() {
  const [filter, setFilter] = useState("all");
  const [expanded, setExpanded] = useState(null);
  const types = ["all", "flood", "earthquake", "cyclone", "fire"];
  const filtered = filter === "all" ? MOCK_ALERTS : MOCK_ALERTS.filter(a => a.type === filter);
  return (
    <div>
      <div style={{ display: "flex", gap: 8, marginBottom: 20 }}>
        {types.map(t => (
          <button key={t} onClick={() => setFilter(t)} style={{ background: filter === t ? "#ef4444" : "#161616", color: filter === t ? "#fff" : "#666", border: "1px solid " + (filter === t ? "#ef4444" : "#222"), borderRadius: 99, padding: "6px 18px", cursor: "pointer", fontSize: 13, fontFamily: "'Bebas Neue', sans-serif", letterSpacing: 1.5 }}>
            {t === "all" ? "ALL" : DISASTER_ICONS[t] + " " + t.toUpperCase()}
          </button>
        ))}
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 14 }}>
        {filtered.map(a => (
          <div key={a.id} onClick={() => setExpanded(expanded === a.id ? null : a.id)} style={{ background: "#161616", border: `1px solid ${SEVERITY_COLORS[a.severity]}33`, borderLeft: `4px solid ${SEVERITY_COLORS[a.severity]}`, borderRadius: 14, padding: 20, cursor: "pointer" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 10 }}>
              <span style={{ fontSize: 32 }}>{DISASTER_ICONS[a.type]}</span>
              <div style={{ display: "flex", gap: 6, flexDirection: "column", alignItems: "flex-end" }}>
                <span style={{ background: SEVERITY_COLORS[a.severity] + "22", color: SEVERITY_COLORS[a.severity], fontSize: 11, padding: "3px 10px", borderRadius: 99, fontWeight: 700 }}>{a.severity}</span>
                {a.verified && <span style={{ background: "#22c55e22", color: "#22c55e", fontSize: 10, padding: "2px 8px", borderRadius: 99 }}>✓ VERIFIED</span>}
              </div>
            </div>
            <div style={{ color: "#fff", fontWeight: 600, fontSize: 15, marginBottom: 4 }}>{a.title}</div>
            <div style={{ color: "#555", fontSize: 12, marginBottom: expanded === a.id ? 14 : 0 }}>📍 {a.location} · {a.time}</div>
            {expanded === a.id && (
              <>
                <p style={{ color: "#aaa", fontSize: 13, lineHeight: 1.6, marginBottom: 12 }}>{a.details}</p>
                <div style={{ fontFamily: "'Bebas Neue', sans-serif", color: "#ef4444", letterSpacing: 1, fontSize: 12, marginBottom: 8 }}>SAFETY TIPS</div>
                {SAFETY_TIPS[a.type]?.map((tip, i) => (
                  <div key={i} style={{ color: "#888", fontSize: 12, padding: "4px 0", borderBottom: "1px solid #1e1e1e" }}>⚡ {tip}</div>
                ))}
              </>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

function SheltersScreen() {
  const typeColors = { shelter: "#3b82f6", hospital: "#22c55e", relief: "#f59e0b" };
  const typeIcons = { shelter: "🏫", hospital: "🏥", relief: "⛺" };
  return (
    <div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(2, 1fr)", gap: 16 }}>
        {SHELTERS.map(s => (
          <div key={s.id} style={{ background: "#161616", border: `1px solid ${typeColors[s.type]}33`, borderRadius: 14, padding: 24, opacity: s.available ? 1 : 0.5 }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 14 }}>
              <span style={{ fontSize: 36 }}>{typeIcons[s.type]}</span>
              <span style={{ background: s.available ? "#22c55e22" : "#ef444422", color: s.available ? "#22c55e" : "#ef4444", fontSize: 11, padding: "3px 10px", borderRadius: 99, fontWeight: 700 }}>{s.available ? "OPEN" : "FULL"}</span>
            </div>
            <div style={{ color: "#fff", fontWeight: 600, fontSize: 15, marginBottom: 4 }}>{s.name}</div>
            <div style={{ color: "#555", fontSize: 13, marginBottom: 4 }}>📍 {s.distance} away</div>
            <div style={{ color: "#555", fontSize: 13, marginBottom: 16 }}>👥 Capacity: {s.capacity}</div>
            {s.available && (
              <button style={{ width: "100%", background: typeColors[s.type] + "22", color: typeColors[s.type], border: `1px solid ${typeColors[s.type]}33`, borderRadius: 8, padding: "10px 0", cursor: "pointer", fontSize: 13, fontFamily: "'Bebas Neue', sans-serif", letterSpacing: 1.5 }}>
                🧭 GET DIRECTIONS
              </button>
            )}
          </div>
        ))}
      </div>
      <div style={{ background: "#161616", border: "1px dashed #ef444433", borderRadius: 14, padding: 18, textAlign: "center", color: "#ef4444", fontSize: 13, marginTop: 16 }}>
        📴 Offline maps cached · Last updated 2 hours ago
      </div>
    </div>
  );
}

function ResourcesScreen() {
  const [tab, setTab] = useState("all");
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({ type: "offer", category: "food", item: "", location: "" });
  const [resources, setResources] = useState(RESOURCES);
  const catIcons = { food: "🍱", water: "💧", medical: "🩺" };
  const filtered = tab === "all" ? resources : resources.filter(r => r.type === tab);
  const submit = () => {
    if (!form.item || !form.location) return;
    setResources(prev => [{ id: Date.now(), user: "You", ...form, time: "Just now", urgent: false }, ...prev]);
    setShowForm(false);
    setForm({ type: "offer", category: "food", item: "", location: "" });
  };
  return (
    <div>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 20 }}>
        <div style={{ display: "flex", gap: 8 }}>
          {["all", "offer", "request"].map(t => (
            <button key={t} onClick={() => setTab(t)} style={{ background: tab === t ? "#ef4444" : "#161616", color: tab === t ? "#fff" : "#666", border: "1px solid " + (tab === t ? "#ef4444" : "#222"), borderRadius: 99, padding: "6px 18px", cursor: "pointer", fontSize: 13, fontFamily: "'Bebas Neue', sans-serif", letterSpacing: 1.5 }}>{t.toUpperCase()}</button>
          ))}
        </div>
        <button onClick={() => setShowForm(!showForm)} style={{ background: "#22c55e", color: "#fff", border: "none", borderRadius: 10, padding: "8px 20px", cursor: "pointer", fontFamily: "'Bebas Neue', sans-serif", letterSpacing: 1.5, fontSize: 13 }}>+ POST RESOURCE</button>
      </div>
      {showForm && (
        <div style={{ background: "#161616", border: "1px solid #222", borderRadius: 14, padding: 24, marginBottom: 20, display: "grid", gridTemplateColumns: "1fr 1fr 1fr 1fr auto", gap: 12, alignItems: "end" }}>
          <div>
            <div style={{ color: "#555", fontSize: 11, marginBottom: 6 }}>TYPE</div>
            <select value={form.type} onChange={e => setForm(f => ({ ...f, type: e.target.value }))} style={{ width: "100%", background: "#222", color: "#fff", border: "1px solid #333", borderRadius: 8, padding: "9px 10px", fontSize: 13 }}>
              <option value="offer">Offer</option><option value="request">Request</option>
            </select>
          </div>
          <div>
            <div style={{ color: "#555", fontSize: 11, marginBottom: 6 }}>CATEGORY</div>
            <select value={form.category} onChange={e => setForm(f => ({ ...f, category: e.target.value }))} style={{ width: "100%", background: "#222", color: "#fff", border: "1px solid #333", borderRadius: 8, padding: "9px 10px", fontSize: 13 }}>
              <option value="food">🍱 Food</option><option value="water">💧 Water</option><option value="medical">🩺 Medical</option>
            </select>
          </div>
          <div>
            <div style={{ color: "#555", fontSize: 11, marginBottom: 6 }}>ITEM / NEED</div>
            <input placeholder="Describe..." value={form.item} onChange={e => setForm(f => ({ ...f, item: e.target.value }))} style={{ width: "100%", background: "#222", color: "#fff", border: "1px solid #333", borderRadius: 8, padding: "9px 10px", fontSize: 13, boxSizing: "border-box" }} />
          </div>
          <div>
            <div style={{ color: "#555", fontSize: 11, marginBottom: 6 }}>LOCATION</div>
            <input placeholder="Your area..." value={form.location} onChange={e => setForm(f => ({ ...f, location: e.target.value }))} style={{ width: "100%", background: "#222", color: "#fff", border: "1px solid #333", borderRadius: 8, padding: "9px 10px", fontSize: 13, boxSizing: "border-box" }} />
          </div>
          <button onClick={submit} style={{ background: "#ef4444", color: "#fff", border: "none", borderRadius: 8, padding: "10px 20px", cursor: "pointer", fontFamily: "'Bebas Neue', sans-serif", letterSpacing: 1, fontSize: 13 }}>POST</button>
        </div>
      )}
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 14 }}>
        {filtered.map(r => (
          <div key={r.id} style={{ background: "#161616", border: "1px solid #222", borderLeft: `4px solid ${r.type === "offer" ? "#22c55e" : "#f59e0b"}`, borderRadius: 14, padding: 20 }}>
            <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 10 }}>
              <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
                <span style={{ fontSize: 24 }}>{catIcons[r.category]}</span>
                <div>
                  <div style={{ color: "#fff", fontSize: 14, fontWeight: 600 }}>{r.item}</div>
                  <div style={{ color: "#555", fontSize: 12 }}>👤 {r.user} · 📍 {r.location}</div>
                </div>
              </div>
              <div style={{ display: "flex", flexDirection: "column", gap: 4, alignItems: "flex-end" }}>
                <span style={{ background: r.type === "offer" ? "#22c55e22" : "#f59e0b22", color: r.type === "offer" ? "#22c55e" : "#f59e0b", fontSize: 10, padding: "2px 8px", borderRadius: 99, fontWeight: 700 }}>{r.type.toUpperCase()}</span>
                {r.urgent && <span style={{ background: "#ef444422", color: "#ef4444", fontSize: 10, padding: "2px 8px", borderRadius: 99, fontWeight: 700 }}>URGENT</span>}
              </div>
            </div>
            <div style={{ color: "#444", fontSize: 11, marginBottom: 12 }}>{r.time}</div>
            <button style={{ width: "100%", background: "#1e1e1e", color: "#888", border: "none", borderRadius: 8, padding: "8px 0", cursor: "pointer", fontSize: 12 }}>💬 Respond via Mesh</button>
          </div>
        ))}
      </div>
    </div>
  );
}

function FamilyScreen() {
  const statusColors = { safe: "#22c55e", unknown: "#f59e0b", danger: "#ef4444" };
  const statusIcons = { safe: "✅", unknown: "❓", danger: "🆘" };
  return (
    <div>
      <div style={{ background: "#161616", border: "1px solid #22c55e33", borderRadius: 14, padding: 16, marginBottom: 20, display: "flex", alignItems: "center", gap: 12 }}>
        <span style={{ fontSize: 22 }}>📡</span>
        <div>
          <div style={{ color: "#22c55e", fontFamily: "'Bebas Neue', sans-serif", letterSpacing: 1.5, fontSize: 14 }}>MESH NETWORK ACTIVE</div>
          <div style={{ color: "#555", fontSize: 12 }}>Connected to 3 nearby devices via Bluetooth mesh · Range: ~100m</div>
        </div>
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 16, marginBottom: 16 }}>
        {FAMILY.map(f => (
          <div key={f.id} style={{ background: "#161616", border: `1px solid ${statusColors[f.status]}33`, borderRadius: 14, padding: 24 }}>
            <div style={{ fontSize: 40, textAlign: "center", marginBottom: 12 }}>{statusIcons[f.status]}</div>
            <div style={{ color: "#fff", fontWeight: 600, fontSize: 15, textAlign: "center", marginBottom: 4 }}>{f.name}</div>
            <div style={{ color: "#555", fontSize: 12, textAlign: "center", marginBottom: 8 }}>📍 {f.location}</div>
            <div style={{ display: "flex", justifyContent: "center", gap: 12, marginBottom: 16 }}>
              <span style={{ color: statusColors[f.status], fontSize: 13, fontWeight: 700 }}>{f.status.toUpperCase()}</span>
              <span style={{ color: "#444", fontSize: 13 }}>🔋 {f.battery}%</span>
            </div>
            <div style={{ display: "flex", gap: 8 }}>
              <button style={{ flex: 1, background: "#1e1e1e", color: "#888", border: "none", borderRadius: 8, padding: "8px 0", cursor: "pointer", fontSize: 11 }}>📍 Track</button>
              <button style={{ flex: 1, background: "#1e1e1e", color: "#888", border: "none", borderRadius: 8, padding: "8px 0", cursor: "pointer", fontSize: 11 }}>💬 Message</button>
            </div>
            <div style={{ color: "#333", fontSize: 11, textAlign: "center", marginTop: 8 }}>Last seen: {f.lastSeen}</div>
          </div>
        ))}
      </div>
      <button style={{ width: "100%", background: "#161616", color: "#ef4444", border: "1px dashed #ef444433", borderRadius: 14, padding: 16, cursor: "pointer", fontFamily: "'Bebas Neue', sans-serif", letterSpacing: 2 }}>+ ADD FAMILY MEMBER</button>
    </div>
  );
}

function NewsFeedScreen() {
  return (
    <div>
      <div style={{ background: "#161616", border: "1px solid #ef444433", borderRadius: 14, padding: 14, marginBottom: 20, display: "flex", gap: 10, alignItems: "center" }}>
        <span style={{ fontSize: 20 }}>🛡️</span>
        <div style={{ color: "#fca5a5", fontSize: 13 }}>Only verified official sources shown. Fake news filter is active.</div>
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 14 }}>
        {NEWS_FEED.map(n => (
          <div key={n.id} style={{ background: "#161616", border: "1px solid #222", borderRadius: 14, padding: 20 }}>
            <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 8 }}>
              <div style={{ display: "flex", gap: 6, alignItems: "center" }}>
                {n.official && <span style={{ background: "#22c55e22", color: "#22c55e", fontSize: 10, padding: "2px 8px", borderRadius: 99, fontWeight: 700 }}>✓ OFFICIAL</span>}
                <span style={{ color: "#ef4444", fontSize: 13, fontWeight: 700 }}>{n.source}</span>
              </div>
              <span style={{ color: "#444", fontSize: 12 }}>{n.time}</span>
            </div>
            <p style={{ color: "#ccc", fontSize: 14, lineHeight: 1.5, margin: 0 }}>{n.title}</p>
          </div>
        ))}
      </div>
    </div>
  );
}

function PrepScreen() {
  const [open, setOpen] = useState(null);
  return (
    <div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 16, marginBottom: 20 }}>
        {PREP_GUIDES.map(g => (
          <div key={g.id} style={{ background: "#161616", border: "1px solid #222", borderRadius: 14, overflow: "hidden" }}>
            <button onClick={() => setOpen(open === g.id ? null : g.id)} style={{ width: "100%", background: "none", border: "none", padding: 24, cursor: "pointer", textAlign: "left" }}>
              <div style={{ fontSize: 36, marginBottom: 10 }}>{g.icon}</div>
              <div style={{ color: "#fff", fontWeight: 600, fontSize: 15, marginBottom: 4 }}>{g.title}</div>
              <div style={{ color: "#ef4444", fontSize: 12 }}>{open === g.id ? "▲ Close" : "▼ View Guide"}</div>
            </button>
            {open === g.id && (
              <div style={{ padding: "0 24px 20px" }}>
                {g.items.map((item, i) => (
                  <div key={i} style={{ display: "flex", gap: 8, padding: "6px 0", borderBottom: "1px solid #1e1e1e" }}>
                    <span style={{ color: "#ef4444", fontSize: 12 }}>✓</span>
                    <span style={{ color: "#bbb", fontSize: 13 }}>{item}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        ))}
      </div>
      <div style={{ background: "#161616", border: "1px solid #222", borderRadius: 14, padding: 24 }}>
        <div style={{ color: "#fff", fontFamily: "'Bebas Neue', sans-serif", letterSpacing: 2, fontSize: 16, marginBottom: 16 }}>📞 EMERGENCY NUMBERS — INDIA</div>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 12 }}>
          {[["Police", "100"], ["Fire", "101"], ["Ambulance", "108"], ["NDRF", "011-24363260"], ["Disaster Mgmt", "1078"], ["Women Helpline", "1091"]].map(([name, num]) => (
            <div key={name} style={{ background: "#1e1e1e", borderRadius: 10, padding: "14px 16px", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <span style={{ color: "#888", fontSize: 13 }}>{name}</span>
              <span style={{ color: "#ef4444", fontWeight: 700, fontSize: 15 }}>{num}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export default function CrisisKonnect() {
  const [tab, setTab] = useState("dashboard");
  const [location, setLocation] = useState("Mumbai, Maharashtra");
  const [showSOS, setShowSOS] = useState(false);
  const [sosHold, setSosHold] = useState(false);
  const holdTimer = useRef(null);

  const startHold = () => { setSosHold(true); holdTimer.current = setTimeout(() => setShowSOS(true), 2000); };
  const endHold = () => { setSosHold(false); clearTimeout(holdTimer.current); };

  const navItems = [
    { id: "dashboard", label: "Dashboard", icon: "🏠" },
    { id: "alerts", label: "Alerts", icon: "🚨" },
    { id: "shelters", label: "Shelters", icon: "🏫" },
    { id: "resources", label: "Resources", icon: "📦" },
    { id: "family", label: "Family", icon: "👨‍👩‍👧" },
    { id: "news", label: "News Feed", icon: "📰" },
    { id: "prep", label: "Prep Kit", icon: "🎒" },
  ];

  const screens = {
    dashboard: <DashboardScreen location={location} setLocation={setLocation} />,
    alerts: <AlertsScreen />,
    shelters: <SheltersScreen />,
    resources: <ResourcesScreen />,
    family: <FamilyScreen />,
    news: <NewsFeedScreen />,
    prep: <PrepScreen />,
  };

  useEffect(() => {
    const link = document.createElement("link");
    link.rel = "stylesheet";
    link.href = "https://fonts.googleapis.com/css2?family=Bebas+Neue&family=DM+Sans:wght@300;400;600&display=swap";
    document.head.appendChild(link);
  }, []);

  return (
    <div style={{ display: "flex", height: "100vh", background: "#0d0d0d", fontFamily: "'DM Sans', sans-serif", color: "#fff", overflow: "hidden" }}>
      {/* Sidebar */}
      <div style={{ width: 220, background: "#111", borderRight: "1px solid #1e1e1e", display: "flex", flexDirection: "column", flexShrink: 0 }}>
        <div style={{ padding: "24px 20px 20px", borderBottom: "1px solid #1e1e1e" }}>
          <div style={{ fontFamily: "'Bebas Neue', sans-serif", fontSize: 24, letterSpacing: 3, color: "#ef4444" }}>⚡ CRISIS</div>
          <div style={{ fontFamily: "'Bebas Neue', sans-serif", fontSize: 24, letterSpacing: 3, color: "#fff", marginTop: -6 }}>KONNECT</div>
          <div style={{ color: "#333", fontSize: 10, letterSpacing: 2, marginTop: 2 }}>DISASTER SAFETY PLATFORM</div>
        </div>
        <div style={{ padding: "12px 20px", borderBottom: "1px solid #1e1e1e" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <div style={{ width: 7, height: 7, borderRadius: "50%", background: "#22c55e", boxShadow: "0 0 6px #22c55e" }} />
            <div>
              <div style={{ color: "#22c55e", fontSize: 11, fontWeight: 700 }}>MESH ACTIVE</div>
              <div style={{ color: "#444", fontSize: 10 }}>3 devices nearby</div>
            </div>
          </div>
        </div>
        <nav style={{ flex: 1, padding: "12px 10px", overflowY: "auto" }}>
          {navItems.map(n => (
            <button key={n.id} onClick={() => setTab(n.id)} style={{
              width: "100%", background: tab === n.id ? "#ef444418" : "none",
              color: tab === n.id ? "#ef4444" : "#555",
              border: "none", borderRadius: 10, padding: "11px 14px",
              display: "flex", alignItems: "center", gap: 10,
              cursor: "pointer", fontSize: 14, textAlign: "left",
              borderLeft: tab === n.id ? "3px solid #ef4444" : "3px solid transparent",
              transition: "all 0.15s", marginBottom: 2,
            }}>
              <span style={{ fontSize: 16 }}>{n.icon}</span>{n.label}
            </button>
          ))}
        </nav>
        <div style={{ padding: 16, borderTop: "1px solid #1e1e1e" }}>
          <button
            onMouseDown={startHold} onMouseUp={endHold} onTouchStart={startHold} onTouchEnd={endHold}
            style={{
              width: "100%", background: sosHold ? "#ef4444" : "#ef444422",
              color: "#fff", border: "1px solid #ef444444", borderRadius: 12,
              padding: "14px 0", cursor: "pointer",
              fontFamily: "'Bebas Neue', sans-serif", letterSpacing: 3, fontSize: 18,
              transition: "all 0.15s", boxShadow: sosHold ? "0 0 20px #ef444466" : "none",
            }}>
            🆘 SOS
          </button>
          <div style={{ color: "#333", fontSize: 10, textAlign: "center", marginTop: 6 }}>Hold 2s to activate</div>
        </div>
        <div style={{ padding: "10px 16px 20px", display: "flex", justifyContent: "space-around" }}>
          {[["🔒", "E2E"], ["📴", "Offline"], ["🔋", "Low Power"]].map(([icon, label]) => (
            <div key={label} style={{ textAlign: "center" }}>
              <div style={{ fontSize: 14 }}>{icon}</div>
              <div style={{ color: "#333", fontSize: 9 }}>{label}</div>
            </div>
          ))}
        </div>
      </div>

      {/* Main Content */}
      <div style={{ flex: 1, display: "flex", flexDirection: "column", overflow: "hidden" }}>
        <div style={{ background: "#111", borderBottom: "1px solid #1e1e1e", padding: "14px 28px", display: "flex", justifyContent: "space-between", alignItems: "center", flexShrink: 0 }}>
          <div>
            <div style={{ color: "#fff", fontFamily: "'Bebas Neue', sans-serif", fontSize: 20, letterSpacing: 2 }}>
              {navItems.find(n => n.id === tab)?.icon} {navItems.find(n => n.id === tab)?.label.toUpperCase()}
            </div>
            <div style={{ color: "#444", fontSize: 12 }}>📍 {location}</div>
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
            <div style={{ background: "#ef444418", border: "1px solid #ef444433", borderRadius: 99, padding: "6px 14px", fontSize: 12, color: "#fca5a5" }}>
              🔴 4 active alerts in your area
            </div>
            <div style={{ background: "#22c55e18", border: "1px solid #22c55e33", borderRadius: 99, padding: "6px 14px", fontSize: 12, color: "#86efac" }}>
              ● Online
            </div>
          </div>
        </div>
        <div style={{ flex: 1, overflowY: "auto", padding: 28 }}>
          {screens[tab]}
        </div>
      </div>

      {showSOS && <SOSModal onClose={() => setShowSOS(false)} />}
    </div>
  );
}

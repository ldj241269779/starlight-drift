"use strict";
/* Starlight Drift — Echoes of the Veil
   An original canvas space-exploration game. No external assets, no network.
   Art is drawn in code, sounds are synthesised with WebAudio. */

// ---------- Canvas / DOM ----------
const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");
const mini = document.getElementById("minimap");
const mctx = mini.getContext("2d");
const el = (id) => document.getElementById(id);
const fuelBar = el("fuelBar"), hullBar = el("hullBar");
const fuelText = el("fuelText"), hullText = el("hullText");
const shardText = el("shardText"), scoreText = el("scoreText"), timeText = el("timeText");
const logEl = el("log"), siteListEl = el("siteList"), objectiveEl = el("objective");
const promptEl = el("prompt"), overlayEl = el("overlay");
const overlayTitle = el("overlayTitle"), overlayText = el("overlayText");

// ---------- World constants ----------
const WORLD = { w: 3200, h: 2400 };
const HOME = { x: 1600, y: 1200, r: 54, name: "Lantern Dock" };
const SCAN_RANGE = 120;        // extra reach beyond a site's radius
const DOCK_RANGE = 130;

// Deterministic pseudo-random so the Veil is the same Veil on every run.
let seed = 20261204;
function rnd() { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; }
function rr(a, b) { return a + rnd() * (b - a); }
function dist(ax, ay, bx, by) { const dx = ax - bx, dy = ay - by; return Math.hypot(dx, dy); }
function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }
function fmtTime(s) { s = Math.floor(s); return Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0"); }

// ---------- Sites (all names, lore and looks are original) ----------
const SITES = [
  { id: "garden",  name: "Pell's Garden",       kind: "verdant", x: 420,  y: 420,  r: 74,
    c1: "#3fae6a", c2: "#14532d", ring: false,
    lore: "A greenhouse world that kept growing after its gardeners left. Something in the canopy hums your call-sign back at you.",
    reward: { fuel: 18, text: "+18 fuel siphoned from fruit-tanks" } },
  { id: "miralune", name: "Miralune, the Banded", kind: "giant",  x: 2740, y: 360,  r: 96,
    c1: "#e8b4d8", c2: "#5b2a63", ring: true,
    lore: "A banded giant wearing its storms like sashes. The survey beacon here was still politely broadcasting weather nobody needs.",
    reward: { score: 150, text: "+150 score — weather archive sold to nobody, proudly" } },
  { id: "choir",   name: "The Cinder Choir",     kind: "volcanic", x: 2860, y: 1180, r: 70,
    c1: "#e0653a", c2: "#4a1305", ring: false,
    lore: "Lava vents tuned by accident into a slow, hot chord. Your hull rings faintly in sympathy for an hour afterwards.",
    reward: { hull: 20, text: "+20 hull — volcanic glass patched into the plating" } },
  { id: "cryth",   name: "Cryth, the Sorrowfin", kind: "ice",     x: 2620, y: 2020, r: 78,
    c1: "#bfe6ff", c2: "#1d4e6b", ring: false,
    lore: "An ice world with a warm sea underneath. Under the ice, vast slow shapes move like punctuation in a sentence you cannot read.",
    reward: { fuel: 22, text: "+22 fuel — meltwater electrolysis, topped up" } },
  { id: "anvil",   name: "Anvil of Koro",        kind: "rocky",   x: 1560, y: 2140, r: 68,
    c1: "#c9a86a", c2: "#4d3a17", ring: false,
    lore: "A hammered-flat metal world, ringing once a century. The survey crew left a kettle, a chair, and a note that just says: worth it.",
    reward: { hull: 25, text: "+25 hull — anvil-iron salvaged and bolted on" } },
  { id: "reef",    name: "The Listening Reef",   kind: "crystal", x: 460,  y: 1980, r: 62,
    c1: "#8ef2e2", c2: "#14524a", ring: false,
    lore: "Crystal shards that repeat the last thing said near them, years later. Today they repeated: '— told you the Veil was pretty —'",
    reward: { score: 200, text: "+200 score — a recording of your own voice, dated next week" } },
  { id: "nursery", name: "The Nameless Nursery", kind: "nursery", x: 1580, y: 300,  r: 84,
    c1: "#ffd98a", c2: "#7a4a12", ring: true,
    lore: "A star being born in a cradle of gold dust, far too young to have a name. You log it as: ours to leave alone.",
    reward: { score: 250, text: "+250 score — first (and last) chart of a newborn star" } },
];

// ---------- Sound (WebAudio, synthesised, no files) ----------
let audioCtx = null, muted = false;
function ensureAudio() {
  if (!audioCtx) {
    try { audioCtx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { audioCtx = null; }
  }
  if (audioCtx && audioCtx.state === "suspended") audioCtx.resume();
}
function tone(freq, dur, type, vol, when, slideTo) {
  if (!audioCtx || muted) return;
  const t0 = audioCtx.currentTime + (when || 0);
  const o = audioCtx.createOscillator(), g = audioCtx.createGain();
  o.type = type || "sine"; o.frequency.setValueAtTime(freq, t0);
  if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
  g.gain.setValueAtTime(vol || 0.12, t0);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  o.connect(g); g.connect(audioCtx.destination);
  o.start(t0); o.stop(t0 + dur + 0.02);
}
const sfx = {
  shoot()    { tone(880, 0.08, "square", 0.05, 0, 220); },
  pickup()   { tone(660, 0.09, "sine", 0.12); tone(990, 0.12, "sine", 0.12, 0.08); },
  discover() { [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.16, "triangle", 0.14, i * 0.09)); },
  damage()   { tone(140, 0.22, "sawtooth", 0.16, 0, 60); },
  boom()     { tone(220, 0.3, "sawtooth", 0.14, 0, 40); tone(90, 0.35, "square", 0.1, 0, 30); },
  dock()     { [392, 523, 659].forEach((f, i) => tone(f, 0.18, "sine", 0.13, i * 0.1)); },
  win()      { [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, 0.28, "triangle", 0.15, i * 0.13)); },
  lose()     { [392, 330, 262, 196].forEach((f, i) => tone(f, 0.3, "triangle", 0.14, i * 0.16)); },
  ui()       { tone(520, 0.06, "sine", 0.08); },
  warn()     { tone(1180, 0.09, "square", 0.07); tone(1180, 0.09, "square", 0.07, 0.14); },
};

// ---------- Game state ----------
let state; // "menu" | "playing" | "paused" | "won" | "lost"
let ship, bullets, asteroids, canisters, particles, floaters;
let stars, nebulas, found, score, elapsed, strandedTimer, damageCooldown, fireCooldown, shake;
let keys = {}, mouse = { x: 0, y: 0, down: false };

function resetGame() {
  seed = 20261204;
  // Background stars (parallax layers) — generated after seed reset for a stable sky.
  stars = [];
  for (let i = 0; i < 420; i++) stars.push({ x: rr(0, WORLD.w), y: rr(0, WORLD.h), r: rr(0.6, 2.1), p: rr(0.25, 0.7), tw: rr(0, Math.PI * 2) });

  ship = { x: HOME.x, y: HOME.y + 150, vx: 0, vy: 0, angle: -Math.PI / 2,
           fuel: 100, hull: 100, radius: 13 };
  bullets = []; particles = []; floaters = [];
  found = {}; score = 0; elapsed = 0; strandedTimer = -1; damageCooldown = 0; fireCooldown = 0; shake = 0;

  nebulas = [
    { x: 1000, y: 800,  r: 260, name: "Murmuring Nebula" },
    { x: 2250, y: 1500, r: 300, name: "Murmuring Nebula" },
  ];

  asteroids = [];
  for (let i = 0; i < 46; i++) {
    let x, y, tries = 0;
    do { x = rr(80, WORLD.w - 80); y = rr(80, WORLD.h - 80); tries++; }
    while (tries < 20 && (dist(x, y, HOME.x, HOME.y) < 240 || SITES.some(s => dist(x, y, s.x, s.y) < s.r + 90)));
    const a = rr(0, Math.PI * 2), sp = rr(6, 26);
    asteroids.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp,
                     r: rr(14, 34), hp: 2, rot: rr(0, 6.28), vr: rr(-0.6, 0.6),
                     verts: Array.from({ length: 9 }, () => rr(0.72, 1.15)) });
  }

  canisters = [];
  for (let i = 0; i < 14; i++) {
    let x, y, tries = 0;
    do { x = rr(120, WORLD.w - 120); y = rr(120, WORLD.h - 120); tries++; }
    while (tries < 20 && dist(x, y, HOME.x, HOME.y) < 180);
    canisters.push({ x, y, r: 11, bob: rr(0, 6.28), taken: false });
  }

  SITES.forEach(s => { found[s.id] = false; });
  renderSiteList();
  logEl.innerHTML = "";
  addLog("Log open. The Veil is quiet — for now.", "system");
  addLog("Chart all 7 sites. Fuel is life: thrust, boosting and firing all sip it.", "system");
  updateHUD();
}

// ---------- Log / UI ----------
function addLog(text, cls) {
  const li = document.createElement("li");
  if (cls) li.className = "log-" + cls;
  li.textContent = text;
  logEl.appendChild(li);
  while (logEl.children.length > 60) logEl.removeChild(logEl.firstChild);
  logEl.scrollTop = logEl.scrollHeight;
}
function renderSiteList() {
  siteListEl.innerHTML = "";
  for (const s of SITES) {
    const li = document.createElement("li");
    if (found[s.id]) li.className = "found";
    const dx = Math.round((s.x - HOME.x) / 100), dy = Math.round((s.y - HOME.y) / 100);
    const dir = (dy < 0 ? "north" : dy > 0 ? "south" : "") + (dx !== 0 && dy !== 0 ? "-" : "") + (dx < 0 ? "west" : dx > 0 ? "east" : (dy === 0 ? "here" : ""));
    li.innerHTML = (found[s.id] ? "✔ " : "○ ") + "<b></b>" +
      '<span class="hint">' + (found[s.id] ? "charted" : "uncharted · roughly " + dir + " of the Dock") + "</span>";
    li.querySelector("b").textContent = s.name;
    siteListEl.appendChild(li);
  }
}
function foundCount() { return SITES.filter(s => found[s.id]).length; }
function updateHUD() {
  fuelBar.style.width = clamp(ship.fuel, 0, 100) + "%";
  hullBar.style.width = clamp(ship.hull, 0, 100) + "%";
  fuelBar.className = "fill fuel" + (ship.fuel <= 25 ? " low" : "");
  hullBar.className = "fill hull" + (ship.hull <= 25 ? " low" : "");
  fuelText.textContent = Math.ceil(ship.fuel);
  hullText.textContent = Math.ceil(ship.hull);
  shardText.textContent = foundCount() + " / " + SITES.length;
  scoreText.textContent = score;
  timeText.textContent = fmtTime(elapsed);
  objectiveEl.textContent = foundCount() < SITES.length
    ? "Objective: chart " + foundCount() + " of " + SITES.length + " sites, then return to Lantern Dock."
    : "Objective: all sites charted! Return to Lantern Dock and press E to dock.";
}
function showPrompt(text) {
  if (text) { promptEl.textContent = text; promptEl.classList.remove("hidden"); }
  else promptEl.classList.add("hidden");
}
function addFloater(x, y, text, color) { floaters.push({ x, y, text, color: color || "#ffd166", t: 0 }); }
function burst(x, y, color, n) {
  for (let i = 0; i < (n || 14); i++) {
    const a = Math.random() * Math.PI * 2, sp = 30 + Math.random() * 130;
    particles.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, t: 0, life: 0.5 + Math.random() * 0.5, color, r: 1.5 + Math.random() * 2.5 });
  }
}

// ---------- Input ----------
window.addEventListener("keydown", (e) => {
  if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space"].includes(e.code)) e.preventDefault();
  keys[e.code] = true;
  if (e.code === "KeyM") toggleMute();
  if (e.code === "KeyP" && (state === "playing" || state === "paused")) togglePause();
  if (e.code === "KeyE" && state === "playing") tryInteract();
  if (e.code === "Enter" && state === "paused") togglePause();
  else if (e.code === "Enter" && (state === "menu" || state === "won" || state === "lost")) startGame();
});
window.addEventListener("keyup", (e) => { keys[e.code] = false; });
canvas.addEventListener("mousemove", (e) => {
  const r = canvas.getBoundingClientRect();
  mouse.x = (e.clientX - r.left) * (canvas.width / r.width);
  mouse.y = (e.clientY - r.top) * (canvas.height / r.height);
});
canvas.addEventListener("mousedown", (e) => { ensureAudio(); mouse.down = true; });
window.addEventListener("mouseup", () => { mouse.down = false; });
canvas.addEventListener("contextmenu", (e) => e.preventDefault());
el("startBtn").addEventListener("click", () => { if (state === "paused") togglePause(); else startGame(); });
el("muteBtn").addEventListener("click", () => { ensureAudio(); toggleMute(); });
el("pauseBtn").addEventListener("click", () => { if (state === "playing" || state === "paused") togglePause(); });
function toggleMute() {
  muted = !muted;
  el("muteBtn").textContent = muted ? "🔇 Muted" : "🔊 Sound";
  if (!muted) sfx.ui();
}
function togglePause() {
  if (state === "playing") { state = "paused"; showOverlay("Paused", "The Pale Moth holds position. The Veil waits — it is good at that.", "▶ &nbsp;Resume"); }
  else if (state === "paused") { state = "playing"; overlayEl.classList.add("hidden"); }
}
function showOverlay(title, text, btn) {
  overlayTitle.innerHTML = title;
  overlayText.innerHTML = text;
  el("startBtn").innerHTML = btn;
  overlayEl.classList.remove("hidden");
}
function startGame() {
  ensureAudio(); sfx.ui();
  resetGame();
  state = "playing";
  overlayEl.classList.add("hidden");
  canvas.focus && canvas.focus();
}

// ---------- Interaction: scan a site / dock at home ----------
function nearestSite() {
  for (const s of SITES) if (dist(ship.x, ship.y, s.x, s.y) < s.r + SCAN_RANGE) return s;
  return null;
}
function tryInteract() {
  const s = nearestSite();
  if (s && !found[s.id]) {
    found[s.id] = true;
    score += 100;
    if (s.reward) {
      if (s.reward.fuel) ship.fuel = clamp(ship.fuel + s.reward.fuel, 0, 100);
      if (s.reward.hull) ship.hull = clamp(ship.hull + s.reward.hull, 0, 100);
      if (s.reward.score) score += s.reward.score;
    }
    sfx.discover();
    burst(s.x, s.y, "#6ee7c8", 26);
    addFloater(s.x, s.y - s.r - 16, "Charted: " + s.name, "#6ee7c8");
    addLog("✦ " + s.name + " — " + s.lore, "good");
    if (s.reward) addLog("　" + s.reward.text, "good");
    if (foundCount() === SITES.length) addLog("All 7 sites charted! Now get home to Lantern Dock and press E.", "good");
    renderSiteList(); updateHUD();
    return;
  }
  if (dist(ship.x, ship.y, HOME.x, HOME.y) < HOME.r + DOCK_RANGE) {
    if (foundCount() === SITES.length) { winGame(); }
    else {
      // A friendly top-up at home, once per visit, keeps new pilots alive.
      if (ship.fuel < 95) { ship.fuel = 100; ship.hull = clamp(ship.hull + 15, 0, 100); sfx.dock(); addLog("Lantern Dock: tanks topped up, hull patched +15. Off you go.", "good"); updateHUD(); }
      else addLog("Lantern Dock: " + (SITES.length - foundCount()) + " site(s) still uncharted out there.", "system");
    }
  }
}
function winGame() {
  state = "won";
  const bonus = Math.round(ship.fuel) * 2 + Math.round(ship.hull) * 2 + Math.max(0, 600 - Math.floor(elapsed)) ;
  score += bonus;
  sfx.win(); updateHUD();
  addLog("Docked at Lantern Dock. The Veil is charted. Tea is, somehow, already made.", "good");
  showOverlay("The Veil is charted ✦",
    "All 7 sites found and the Pale Moth home in one piece.<br><b>Final score: " + score + "</b> (incl. " + bonus + " homecoming bonus)<br>Time: " + fmtTime(elapsed) + " · Hull: " + Math.ceil(ship.hull) + "% · Fuel: " + Math.ceil(ship.fuel) + "%",
    "▶ &nbsp;Fly it again");
}
function loseGame(reason) {
  if (state !== "playing") return;
  state = "lost";
  sfx.lose();
  burst(ship.x, ship.y, "#ff6b81", 34);
  addLog(reason, "bad");
  showOverlay("The Pale Moth drifts…",
    reason + "<br><b>Score: " + score + "</b> · Sites charted: " + foundCount() + " / " + SITES.length + " · Time: " + fmtTime(elapsed),
    "▶ &nbsp;Try another expedition");
}

// ---------- Update ----------
function update(dt) {
  elapsed += dt;
  fireCooldown -= dt; damageCooldown -= dt; shake = Math.max(0, shake - dt * 26);

  // Turning
  const turn = 3.1;
  if (keys["KeyA"] || keys["ArrowLeft"]) ship.angle -= turn * dt;
  if (keys["KeyD"] || keys["ArrowRight"]) ship.angle += turn * dt;

  // Thrust / brake / boost
  const boosting = (keys["ShiftLeft"] || keys["ShiftRight"]) && ship.fuel > 0;
  let thrusting = false;
  if ((keys["KeyW"] || keys["ArrowUp"]) && ship.fuel > 0) {
    const power = boosting ? 340 : 190;
    ship.vx += Math.cos(ship.angle) * power * dt;
    ship.vy += Math.sin(ship.angle) * power * dt;
    ship.fuel -= dt * (boosting ? 5.2 : 2.1);
    thrusting = true;
    if (Math.random() < 0.55) particles.push({ x: ship.x - Math.cos(ship.angle) * 14, y: ship.y - Math.sin(ship.angle) * 14,
      vx: -Math.cos(ship.angle) * 60 + rr(-16, 16), vy: -Math.sin(ship.angle) * 60 + rr(-16, 16),
      t: 0, life: 0.32, color: boosting ? "#6ee7c8" : "#ffb347", r: 2.2 });
  }
  if (keys["KeyS"] || keys["ArrowDown"]) { ship.vx *= Math.pow(0.12, dt); ship.vy *= Math.pow(0.12, dt); }
  // Gentle drag so the ship is flyable, not an ice rink forever.
  ship.vx *= Math.pow(0.55, dt); ship.vy *= Math.pow(0.55, dt);
  const spd = Math.hypot(ship.vx, ship.vy), MAXS = boosting ? 330 : 235;
  if (spd > MAXS) { ship.vx = ship.vx / spd * MAXS; ship.vy = ship.vy / spd * MAXS; }
  ship.x = clamp(ship.x + ship.vx * dt, 24, WORLD.w - 24);
  ship.y = clamp(ship.y + ship.vy * dt, 24, WORLD.h - 24);
  ship.fuel = clamp(ship.fuel, 0, 100);

  // Stranded check: no fuel and barely moving, with no canister in reach, is the end.
  if (ship.fuel <= 0) {
    const canReach = canisters.some(c => !c.taken && dist(ship.x, ship.y, c.x, c.y) < 90);
    if (spd < 14 && !canReach) {
      if (strandedTimer < 0) { strandedTimer = 12; sfx.warn(); addLog("Fuel empty and drifting to a stop — rescue beacon lit. 12 seconds…", "bad"); }
      strandedTimer -= dt;
      if (strandedTimer <= 0) { loseGame("Out of fuel, out of drift, out of luck — the Pale Moth went dark with " + foundCount() + " site(s) charted."); return; }
    } else strandedTimer = -1;
  } else strandedTimer = -1;

  // Nebula hull-chewing
  for (const n of nebulas) {
    if (dist(ship.x, ship.y, n.x, n.y) < n.r) {
      ship.hull -= dt * 3.2;
      if (Math.random() < dt * 0.25) addLog("The " + n.name + " is chewing the hull — get out of the purple!", "bad");
      if (ship.hull <= 0) { ship.hull = 0; loseGame("The Murmuring Nebula finished the hull, politely and completely."); return; }
    }
  }

  // Firing (mouse aim, or Space fires along the nose)
  if ((mouse.down || keys["Space"]) && fireCooldown <= 0 && ship.fuel > 0.25) {
    fireCooldown = 0.17; ship.fuel -= 0.25;
    let aim;
    if (mouse.down) {
      const wx = cam.x + mouse.x, wy = cam.y + mouse.y;
      aim = Math.atan2(wy - ship.y, wx - ship.x);
    } else aim = ship.angle;
    bullets.push({ x: ship.x + Math.cos(aim) * 16, y: ship.y + Math.sin(aim) * 16,
                   vx: Math.cos(aim) * 560 + ship.vx * 0.35, vy: Math.sin(aim) * 560 + ship.vy * 0.35, t: 0 });
    sfx.shoot();
  }
  for (const b of bullets) { b.x += b.vx * dt; b.y += b.vy * dt; b.t += dt; }
  bullets = bullets.filter(b => b.t < 1.1 && b.x > 0 && b.x < WORLD.w && b.y > 0 && b.y < WORLD.h);

  // Asteroids: drift, wrap softly at edges, collide with bullets and the ship
  for (const a of asteroids) {
    a.x += a.vx * dt; a.y += a.vy * dt; a.rot += a.vr * dt;
    if (a.x < -40) a.x = WORLD.w + 40; if (a.x > WORLD.w + 40) a.x = -40;
    if (a.y < -40) a.y = WORLD.h + 40; if (a.y > WORLD.h + 40) a.y = -40;
    for (const b of bullets) {
      if (!b.dead && dist(b.x, b.y, a.x, a.y) < a.r) {
        b.dead = true; a.hp -= 1; burst(b.x, b.y, "#cfd6ff", 6);
        if (a.hp <= 0) {
          a.dead = true; score += 25; sfx.boom(); shake = Math.min(9, shake + 4);
          burst(a.x, a.y, "#aab3d6", 22);
          addFloater(a.x, a.y, "+25 salvage", "#cfd6ff");
          if (Math.random() < 0.45) canisters.push({ x: a.x, y: a.y, r: 11, bob: Math.random() * 6.28, taken: false });
        } else sfx.damage();
        break;
      }
    }
    if (!a.dead && damageCooldown <= 0 && dist(ship.x, ship.y, a.x, a.y) < a.r + ship.radius - 3) {
      damageCooldown = 0.9; ship.hull -= 12; shake = Math.min(12, shake + 7); sfx.damage();
      burst(ship.x, ship.y, "#ff6b81", 16);
      const push = Math.atan2(ship.y - a.y, ship.x - a.x);
      ship.vx = Math.cos(push) * 190; ship.vy = Math.sin(push) * 190;
      addLog("Clang! A tumbler clipped the hull (−12).", "bad");
      if (ship.hull <= 0) { ship.hull = 0; updateHUD(); loseGame("A tumbler finished what the nebula started. Hull: zero."); return; }
    }
  }
  bullets = bullets.filter(b => !b.dead);
  asteroids = asteroids.filter(a => !a.dead);

  // Canisters
  for (const c of canisters) {
    c.bob += dt * 2.4;
    if (!c.taken && dist(ship.x, ship.y, c.x, c.y) < c.r + ship.radius + 4) {
      c.taken = true; ship.fuel = clamp(ship.fuel + 16, 0, 100); score += 10;
      sfx.pickup(); addFloater(c.x, c.y - 14, "+16 fuel", "#ffc94d");
      addLog("Sunpetal canister scooped up (+16 fuel).", "good");
    }
  }

  // Particles / floaters
  for (const p of particles) { p.x += p.vx * dt; p.y += p.vy * dt; p.t += dt; }
  particles = particles.filter(p => p.t < p.life);
  for (const f of floaters) { f.y -= 26 * dt; f.t += dt; }
  floaters = floaters.filter(f => f.t < 1.4);

  // Prompt line
  const s = nearestSite();
  if (s && !found[s.id]) showPrompt("Press E to chart — " + s.name);
  else if (s) showPrompt(s.name + " — already charted ✔");
  else if (dist(ship.x, ship.y, HOME.x, HOME.y) < HOME.r + DOCK_RANGE)
    showPrompt(foundCount() === SITES.length ? "Press E to dock — welcome home" : "Press E — Lantern Dock (refuel & patch)");
  else if (strandedTimer >= 0) showPrompt("⚠ Stranded in " + Math.ceil(strandedTimer) + "s — coast to a yellow canister!");
  else showPrompt(null);

  updateHUD();
}

// ---------- Drawing ----------
let cam = { x: 0, y: 0 };
function drawPlanet(s) {
  const g = ctx.createRadialGradient(s.x - s.r * 0.35, s.y - s.r * 0.4, s.r * 0.15, s.x, s.y, s.r);
  g.addColorStop(0, s.c1); g.addColorStop(1, s.c2);
  ctx.save();
  if (s.ring) {
    ctx.strokeStyle = "rgba(232,236,255,0.5)"; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.ellipse(s.x, s.y, s.r * 1.45, s.r * 0.42, -0.35, 0, Math.PI * 2); ctx.stroke();
  }
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2); ctx.fill();
  // Surface character per kind — all simple, original canvas marks.
  ctx.clip();
  ctx.globalAlpha = 0.22; ctx.fillStyle = "#000";
  if (s.kind === "giant" || s.kind === "nursery") {
    for (let i = -2; i <= 2; i++) ctx.fillRect(s.x - s.r, s.y + i * s.r * 0.32 - 5, s.r * 2, 10);
  } else if (s.kind === "volcanic") {
    ctx.globalAlpha = 0.85; ctx.fillStyle = "#ffd166";
    for (let i = 0; i < 5; i++) { const a = i * 1.7 + s.x; ctx.beginPath(); ctx.arc(s.x + Math.cos(a) * s.r * 0.5, s.y + Math.sin(a) * s.r * 0.45, 5 + (i % 3) * 3, 0, Math.PI * 2); ctx.fill(); }
  } else if (s.kind === "crystal") {
    ctx.globalAlpha = 0.8; ctx.strokeStyle = "#eafffa"; ctx.lineWidth = 2.5;
    for (let i = 0; i < 6; i++) { const a = i * 1.05; ctx.beginPath(); ctx.moveTo(s.x, s.y); ctx.lineTo(s.x + Math.cos(a) * s.r * 0.9, s.y + Math.sin(a) * s.r * 0.9); ctx.stroke(); }
  } else {
    for (let i = 0; i < 6; i++) { const a = i * 1.13 + s.y; ctx.beginPath(); ctx.arc(s.x + Math.cos(a) * s.r * 0.48, s.y + Math.sin(a) * s.r * 0.42, s.r * (0.13 + (i % 3) * 0.05), 0, Math.PI * 2); ctx.fill(); }
  }
  ctx.restore();
  if (found[s.id]) {
    ctx.strokeStyle = "#6ee7c8"; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.arc(s.x, s.y, s.r + 9, 0, Math.PI * 2); ctx.stroke();
  } else {
    ctx.strokeStyle = "rgba(255,209,102,0.85)"; ctx.lineWidth = 2; ctx.setLineDash([8, 7]);
    ctx.beginPath(); ctx.arc(s.x, s.y, s.r + SCAN_RANGE, performance.now() / 2400, performance.now() / 2400 + Math.PI * 2); ctx.stroke();
    ctx.setLineDash([]);
  }
  ctx.fillStyle = "#e8ecff"; ctx.font = "600 15px system-ui, sans-serif"; ctx.textAlign = "center";
  ctx.fillText((found[s.id] ? "✔ " : "") + s.name, s.x, s.y + s.r + 24);
  // Direction beacon when off-screen is drawn in draw() from the ship.
}
function draw() {
  cam.x = clamp(ship.x - canvas.width / 2, 0, WORLD.w - canvas.width);
  cam.y = clamp(ship.y - canvas.height / 2, 0, WORLD.h - canvas.height);
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.save();
  if (shake > 0.3) ctx.translate(rr(-shake, shake) * 0.4, rr(-shake, shake) * 0.4);

  // Parallax starfield
  for (const layer of [0.3, 0.55]) {
    ctx.save(); ctx.translate(-cam.x * layer, -cam.y * layer);
    // Draw stars in world space scaled by parallax offset difference.
    ctx.restore();
  }
  // Simple approach: stars are world objects, drawn with the main camera.
  ctx.translate(-cam.x, -cam.y);
  const t = performance.now() / 1000;
  for (const st of stars) {
    ctx.globalAlpha = 0.45 + 0.4 * Math.abs(Math.sin(t * 0.7 + st.tw));
    ctx.fillStyle = "#dfe6ff";
    ctx.beginPath(); ctx.arc(st.x, st.y, st.r, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
  // World border
  ctx.strokeStyle = "#2a3560"; ctx.lineWidth = 4; ctx.strokeRect(2, 2, WORLD.w - 4, WORLD.h - 4);

  // Nebulas
  for (const n of nebulas) {
    const g = ctx.createRadialGradient(n.x, n.y, 20, n.x, n.y, n.r);
    g.addColorStop(0, "rgba(168,85,247,0.34)"); g.addColorStop(1, "rgba(168,85,247,0.02)");
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(n.x, n.y, n.r, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "rgba(230,200,255,0.75)"; ctx.font = "13px system-ui, sans-serif"; ctx.textAlign = "center";
    ctx.fillText("☁ " + n.name + " — hull hazard", n.x, n.y - n.r - 8);
  }

  // Home: Lantern Dock (a little ring station, drawn in code)
  ctx.save(); ctx.translate(HOME.x, HOME.y);
  ctx.strokeStyle = "#7aa2ff"; ctx.lineWidth = 6;
  ctx.beginPath(); ctx.arc(0, 0, HOME.r, t * 0.25, t * 0.25 + Math.PI * 1.55); ctx.stroke();
  ctx.fillStyle = "#16204a"; ctx.beginPath(); ctx.arc(0, 0, 20, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#ffd166"; ctx.beginPath(); ctx.arc(0, 0, 7 + Math.sin(t * 3) * 1.6, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  ctx.fillStyle = "#cfe0ff"; ctx.font = "600 15px system-ui, sans-serif"; ctx.textAlign = "center";
  ctx.fillText("⌂ Lantern Dock", HOME.x, HOME.y + HOME.r + 24);

  for (const s of SITES) drawPlanet(s);

  // Canisters
  for (const c of canisters) {
    if (c.taken) continue;
    const bobY = Math.sin(c.bob) * 4;
    ctx.save(); ctx.translate(c.x, c.y + bobY);
    ctx.fillStyle = "#ffc94d"; ctx.strokeStyle = "#7a4a12"; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.roundRect(-8, -11, 16, 22, 4); ctx.fill(); ctx.stroke();
    ctx.fillStyle = "#7a4a12"; ctx.fillRect(-8, -3, 16, 3);
    ctx.restore();
  }

  // Asteroids ("tumblers")
  for (const a of asteroids) {
    ctx.save(); ctx.translate(a.x, a.y); ctx.rotate(a.rot);
    ctx.fillStyle = "#8d96b8"; ctx.strokeStyle = "#565f7d"; ctx.lineWidth = 2;
    ctx.beginPath();
    a.verts.forEach((v, i) => { const ang = (i / a.verts.length) * Math.PI * 2; const px = Math.cos(ang) * a.r * v, py = Math.sin(ang) * a.r * v; i ? ctx.lineTo(px, py) : ctx.moveTo(px, py); });
    ctx.closePath(); ctx.fill(); ctx.stroke();
    if (a.hp === 1) { ctx.strokeStyle = "rgba(0,0,0,0.5)"; ctx.beginPath(); ctx.moveTo(-a.r * 0.5, -a.r * 0.3); ctx.lineTo(a.r * 0.2, a.r * 0.1); ctx.lineTo(a.r * 0.55, -a.r * 0.4); ctx.stroke(); }
    ctx.restore();
  }

  // Bullets
  ctx.fillStyle = "#ffe9a3";
  for (const b of bullets) { ctx.beginPath(); ctx.arc(b.x, b.y, 3.4, 0, Math.PI * 2); ctx.fill(); }

  // Particles & floaters
  for (const p of particles) { ctx.globalAlpha = 1 - p.t / p.life; ctx.fillStyle = p.color; ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill(); }
  ctx.globalAlpha = 1;
  ctx.font = "700 14px system-ui, sans-serif"; ctx.textAlign = "center";
  for (const f of floaters) { ctx.globalAlpha = 1 - f.t / 1.4; ctx.fillStyle = f.color; ctx.fillText(f.text, f.x, f.y); }
  ctx.globalAlpha = 1;

  // Ship: the Pale Moth (a little moth-shaped survey ship, drawn in code)
  ctx.save(); ctx.translate(ship.x, ship.y); ctx.rotate(ship.angle);
  ctx.fillStyle = "#e8ecff";
  ctx.beginPath(); ctx.moveTo(18, 0); ctx.lineTo(-10, -10); ctx.lineTo(-5, 0); ctx.lineTo(-10, 10); ctx.closePath(); ctx.fill();
  ctx.fillStyle = "#6ee7c8";
  ctx.beginPath(); ctx.ellipse(-6, -11, 10, 4.5, -0.5, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.ellipse(-6, 11, 10, 4.5, 0.5, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#ffd166"; ctx.beginPath(); ctx.arc(5, 0, 3.6, 0, Math.PI * 2); ctx.fill();
  if (damageCooldown > 0.55) { ctx.strokeStyle = "rgba(255,107,129,0.9)"; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(0, 0, 20, 0, Math.PI * 2); ctx.stroke(); }
  ctx.restore();

  // Off-screen direction arrows to uncharted sites + home (when all charted)
  ctx.restore();
  drawEdgeArrows();
  drawMinimap();
}
function drawEdgeArrows() {
  const targets = SITES.filter(s => !found[s.id]).map(s => ({ x: s.x, y: s.y, color: "#ffd166", label: "" }));
  if (foundCount() === SITES.length) targets.push({ x: HOME.x, y: HOME.y, color: "#7aa2ff", label: "HOME" });
  ctx.font = "700 11px system-ui, sans-serif"; ctx.textAlign = "center";
  for (const tg of targets) {
    const sx = tg.x - cam.x, sy = tg.y - cam.y;
    if (sx > -40 && sx < canvas.width + 40 && sy > -40 && sy < canvas.height + 40) continue;
    const cx = canvas.width / 2, cy = canvas.height / 2;
    const ang = Math.atan2(sy - cy, sx - cx);
    const ex = clamp(sx, 26, canvas.width - 26), ey = clamp(sy, 26, canvas.height - 26);
    ctx.save(); ctx.translate(ex, ey); ctx.rotate(ang);
    ctx.fillStyle = tg.color; ctx.beginPath(); ctx.moveTo(11, 0); ctx.lineTo(-7, -7); ctx.lineTo(-7, 7); ctx.closePath(); ctx.fill();
    ctx.restore();
    if (tg.label) { ctx.fillStyle = tg.color; ctx.fillText(tg.label, ex, ey - 13); }
  }
}
function drawMinimap() {
  const W = mini.width, H = mini.height, sx = W / WORLD.w, sy = H / WORLD.h;
  mctx.clearRect(0, 0, W, H);
  mctx.fillStyle = "#04060f"; mctx.fillRect(0, 0, W, H);
  for (const n of nebulas) { mctx.fillStyle = "rgba(168,85,247,0.35)"; mctx.beginPath(); mctx.arc(n.x * sx, n.y * sy, n.r * sx, 0, Math.PI * 2); mctx.fill(); }
  mctx.fillStyle = "#7aa2ff"; mctx.beginPath(); mctx.arc(HOME.x * sx, HOME.y * sy, 4, 0, Math.PI * 2); mctx.fill();
  for (const s of SITES) { mctx.fillStyle = found[s.id] ? "#6ee7c8" : "#ffd166"; mctx.beginPath(); mctx.arc(s.x * sx, s.y * sy, 3.6, 0, Math.PI * 2); mctx.fill(); }
  mctx.fillStyle = "rgba(255,201,77,0.9)";
  for (const c of canisters) if (!c.taken) mctx.fillRect(c.x * sx - 1, c.y * sy - 1, 2, 2);
  // Viewport + ship
  mctx.strokeStyle = "rgba(232,236,255,0.4)"; mctx.strokeRect(cam.x * sx, cam.y * sy, canvas.width * sx, canvas.height * sy);
  mctx.fillStyle = "#fff"; mctx.beginPath(); mctx.arc(ship.x * sx, ship.y * sy, 3.2, 0, Math.PI * 2); mctx.fill();
}

// ---------- Main loop ----------
let lastTs = 0, fpsCount = 0, fpsTime = 0;
function loop(ts) {
  requestAnimationFrame(loop);
  const dt = Math.min(0.033, (ts - lastTs) / 1000 || 0.016);
  lastTs = ts;
  if (state === "playing") update(dt);
  if (state !== "menu") draw();
  fpsCount++; fpsTime += dt;
  if (fpsTime >= 1) { el("fps").textContent = fpsCount + " fps"; fpsCount = 0; fpsTime = 0; }
}

// ---------- Screenshot scenes (shots.json) ----------
// The kit's screenshot list opens the game with ?shot=start|play|end&seed=1. Those URLs are
// how the entry's screenshots are taken, so each one must land on a real, representative
// state of the game itself: the menu, a mid-expedition flight, and the homecoming screen.
// Playing the game normally never passes a shot parameter and is unaffected.
function chartForShot(site) {
  found[site.id] = true;
  score += 100;
  if (site.reward && site.reward.score) score += site.reward.score;
  addLog("✦ " + site.name + " — " + site.lore, "good");
  if (site.reward) addLog("　" + site.reward.text, "good");
}
function setupShotScene(kind) {
  resetGame();
  if (kind === "play") {
    state = "playing";
    overlayEl.classList.add("hidden");
    chartForShot(SITES[0]);
    chartForShot(SITES[1]);
    const target = SITES[2];
    ship.x = target.x - 260; ship.y = target.y + 120;
    ship.angle = Math.atan2(target.y - ship.y, target.x - ship.x);
    ship.fuel = 64; ship.hull = 78; elapsed = 134;
    addLog("En route to " + target.name + ". Asteroid field ahead — cannons warm.", "system");
    addFloater(target.x, target.y - target.r - 16, target.name, "#ffd166");
    renderSiteList(); updateHUD();
  } else if (kind === "end") {
    for (const s of SITES) chartForShot(s);
    ship.x = HOME.x; ship.y = HOME.y + 40;
    ship.fuel = 41; ship.hull = 78; elapsed = 386;
    renderSiteList(); updateHUD();
    winGame();
  } else {
    state = "menu";
    ship.x = HOME.x; ship.y = HOME.y + 150;
  }
  draw();
}

// Boot in menu state with a gentle idle scene behind the panel.
const shotKind = new URLSearchParams(location.search).get("shot");
setupShotScene(shotKind === "play" || shotKind === "end" ? shotKind : "start");
requestAnimationFrame(loop);

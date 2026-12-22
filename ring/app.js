{
const $ = (id) => document.getElementById(id);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const store = (k, v) => { try { return v === undefined ? localStorage.getItem(k) : localStorage.setItem(k, v); } catch (e) { return null; } };
const uid = () => Math.random().toString(36).slice(2, 10);
const calm = matchMedia("(prefers-reduced-motion:reduce)").matches;

/* ---------- seeded random: the same table code gives every phone the same deck and the same alarm times ---------- */
function rng(str) {
  let h = 1779033703 ^ str.length;
  for (const c of str) { h = Math.imul(h ^ c.charCodeAt(0), 3432918353); h = (h << 13) | (h >>> 19); }
  return () => { h |= 0; h = (h + 0x6d2b79f5) | 0; let t = Math.imul(h ^ (h >>> 15), 1 | h); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

/* ---------- me, room, shared state ---------- */
let me; try { me = sessionStorage.ringId || (sessionStorage.ringId = uid()); } catch (e) { me = uid(); }
let name = "", isScreen = false, joined = false, code = "", net = null;
const S = { deck: { id: "0", t: 0, open: {} }, al: { t: 0, on: false, seed: "", start: 0, min: 2, max: 5 } };
const peers = new Map(); // id -> {name, screen, at}

/* room clock: phones measure their distance from one shared clock, so alarms start together */
let offset = 0, ref = "", best = 1e9;
const now = () => Date.now() + offset;
const alarmOn = () => S.al.on && now() - S.al.t < 8 * 3600e3;

function merge(x) {
  if (!x) return;
  const d = x.deck, a = x.al;
  if (d) {
    if (d.id === S.deck.id) {
      for (const i in d.open) if (!S.deck.open[i]) { S.deck.open[i] = d.open[i]; if (joined && now() - d.open[i].t < 6000) reveal(+i); }
    } else if (d.t > S.deck.t) { S.deck = d; deal(); closeCard(); }
  }
  if (a && a.t > S.al.t) { S.al = a; cursor = null; }
  draw();
}
const pushState = () => net && net.send({ k: "state", s: S }, { keep: true });
const beat = () => net && joined && net.send({ k: "hi", id: me, name, screen: isScreen, ref });
const askSync = () => net && net.send({ k: "sync?", id: me, c: Date.now() });

function onMsg(m) {
  if (m.id === me && m.k !== "state") return;
  if (m.k === "state") return merge(m.s);
  if (m.k === "hi") {
    const isNew = !peers.has(m.id);
    peers.set(m.id, { name: m.name, screen: m.screen, at: Date.now() });
    if (ref && m.ref && m.ref < ref) { best = 1e9; askSync(); }
    if (isNew) beat();
    return draw();
  }
  if (m.k === "bye") { peers.delete(m.id); return draw(); }
  if (m.k === "sync?" && ref) return net.send({ k: "sync", id: me, to: m.id, c: m.c, s: now(), ref, st: S });
  if (m.k === "sync" && m.to === me) {
    const rtt = Date.now() - m.c;
    if (!ref || m.ref < ref || (m.ref === ref && rtt < best)) { offset = Math.round(m.s + rtt / 2 - Date.now()); best = rtt; ref = m.ref; cursor = null; }
    return merge(m.st);
  }
  if (m.k === "ring") return void extras.push({ key: m.key, at: m.at });
  if (m.k === "here") { round(m.key).here[m.id] = m.name; return drawRound(); }
  if (m.k === "press") { const r = round(m.key); r.here[m.id] = m.name; r.press[m.id] = m.ms; return drawRound(); }
}

async function connect() {
  net = await openNet(code, onMsg, (n, up) => {
    document.body.dataset.link = n;
    if (up) { for (let i = 0; i < 4; i++) setTimeout(askSync, i * 350); beat(); }
    draw();
  });
  setTimeout(function first() {
    if (ref) return;
    if (document.body.dataset.link > 0) { ref = String(Date.now()).padStart(15, "0") + me; beat(); draw(); } else setTimeout(first, 1500);
  }, 3500);
}
setInterval(beat, 4000);
setInterval(() => { if (ref && joined) { best += 15; askSync(); } draw(); }, 20000);

/* ---------- the ring of cards ---------- */
let order = [];
function deal() {
  const r = rng(code + ":" + S.deck.id); order = [...Array(52).keys()];
  for (let i = 51; i > 0; i--) { const j = (r() * (i + 1)) | 0; [order[i], order[j]] = [order[j], order[i]]; }
}
const ringEl = $("ring");
ringEl.innerHTML = Array.from({ length: 52 }, (_, i) => `<button class="c" data-i="${i}" aria-label="קלף סגור ${i + 1}"></button>`).join("");
const cardEls = [...ringEl.children];
function layout() {
  const W = ringEl.clientWidth, H = ringEl.clientHeight, small = Math.min(W, H);
  const cw = Math.max(44, Math.min(92, small * 0.135)), ch = cw * 1.4, pad = ch / 2 + 9, N = 1440, P = [], e = 2 / 3.4;
  const a = W / 2 - pad, b = H / 2 - pad;
  for (let i = 0; i <= N; i++) {
    const t = (i / N) * 2 * Math.PI, c = Math.cos(t), s = Math.sin(t);
    P.push([W / 2 + a * Math.sign(c) * Math.abs(c) ** e, H / 2 + b * Math.sign(s) * Math.abs(s) ** e]);
  }
  const L = [0]; for (let i = 1; i <= N; i++) L.push(L[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]));
  const jit = rng("jitter"); let k = 0;
  cardEls.forEach((el, i) => {
    const want = (L[N] * i) / 52; while (L[k + 1] < want) k++;
    const p = P[k], q = P[Math.min(N, k + 6)], o = P[Math.max(0, k - 6)];
    const ang = (Math.atan2(q[1] - o[1], q[0] - o[0]) * 180) / Math.PI + (jit() - 0.5) * 7;
    el.style.cssText = `--x:${p[0].toFixed(1)}px;--y:${p[1].toFixed(1)}px;--a:${ang.toFixed(1)}deg;--d:${document.body.classList.contains("pre") ? i * 9 : 0}ms`;
  });
  const st = document.documentElement.style, inset = ch + 18;
  st.setProperty("--cw", cw + "px"); st.setProperty("--ch", ch + "px"); st.setProperty("--inset", inset + "px");
  st.setProperty("--mx", W / 2 + "px"); st.setProperty("--my", H / 2 + "px"); st.setProperty("--mw", Math.min(W - inset * 2, (H - inset * 2) * 0.8) + "px");
}
document.body.classList.add("pre");
addEventListener("resize", layout);

ringEl.addEventListener("click", (e) => {
  const el = e.target.closest(".c"); if (!el || !joined) return;
  const i = +el.dataset.i; if (S.deck.open[i]) return;
  S.deck.open[i] = { n: name, t: now() }; pushState(); reveal(i); draw();
});

let shown = null;
function reveal(i) {
  const c = order[i], rule = RULES[c % 13], s = (c / 13) | 0, by = S.deck.open[i].n, red = SUITS[s][0] === "r" ? " red" : "";
  const pip = (l) => `<span class="pip${red}${l}">${rule.r}${suitSvg(s)}</span>`;
  const src = cardEls[i], from = src.getBoundingClientRect(), a = parseFloat(src.style.getPropertyValue("--a"));
  shown = i;
  $("show").innerHTML = `<div class="card" role="dialog" aria-label="${rule.he}, ${rule.name}"><div class="face">${pip("")}${pip(" l")}${artSvg(rule.r)}<h2 class="name">${rule.name}</h2><p class="txt">${rule.text}</p><p class="pay">${rule.pay}</p></div><div class="c bk"></div></div><p>${by === name ? "שלפת" : "הקלף של " + esc(by) + ":"} ${rule.he}</p><small>נוגעים כדי לסגור</small>`;
  $("show").hidden = false;
  const card = $("show").firstElementChild, to = card.getBoundingClientRect();
  if (calm) return;
  const dx = from.left + from.width / 2 - to.left - to.width / 2, dy = from.top + from.height / 2 - to.top - to.height / 2, k = src.offsetWidth / to.width;
  card.animate([
    { transform: `translate(${dx}px,${dy}px) rotate(${a}deg) scale(${k}) rotateY(180deg)`, easing: "cubic-bezier(.3,0,.2,1)" },
    { transform: `translate(0,-10px) rotate(0deg) scale(.8) rotateY(180deg)`, offset: 0.45, easing: "cubic-bezier(.16,1,.3,1)" },
    { transform: "translate(0,0) rotate(0deg) scale(1) rotateY(0deg)" }], { duration: 950 });
}
function closeCard() { shown = null; $("show").hidden = true; }
$("show").onclick = closeCard;

/* ---------- alarms ---------- */
let cursor = null, live = null; const extras = [], rounds = {};
const round = (key) => rounds[key] || (rounds[key] = { here: {}, press: {} });
function nextAlarm() {
  if (!alarmOn()) return null;
  const A = S.al, gap = (r) => (A.min + r() * (A.max - A.min)) * 60e3;
  if (!cursor || cursor.seed !== A.seed) { const r = rng(A.seed); cursor = { seed: A.seed, r, n: 0, at: A.start + gap(r) }; }
  while (cursor.at < now() - 4000) { cursor.n++; cursor.at += gap(cursor.r); }
  return cursor;
}
function tick() {
  if (!joined || !ref) return;
  if (live) return stepRound();
  const c = nextAlarm();
  if (c && now() >= c.at) { const key = c.seed + c.n; c.n++; c.at += (S.al.min + c.r() * (S.al.max - S.al.min)) * 60e3; return fire(key); }
  const x = extras.findIndex((q) => now() >= q.at);
  if (x >= 0) { const q = extras.splice(x, 1)[0]; if (now() - q.at < 4000) fire(q.key); }
}
setInterval(tick, 40);

function fire(key) {
  live = Object.assign(round(key), { key, t0: performance.now(), done: false, closed: false });
  wakeScreen();
  if (!isScreen) live.here[me] = name;
  net.send(isScreen ? { k: "noop" } : { k: "here", id: me, key, name });
  document.querySelectorAll("dialog[open]").forEach((d) => d.close());
  $("ringing").hidden = false; $("ringing").className = isScreen ? "" : "live"; $("wait").innerHTML = "";
  startSound((rng(key)() * SOUNDS.length) | 0);
  if (navigator.vibrate) navigator.vibrate(Array(30).fill(300));
  drawRound(); if (!isScreen) $("off").focus({ preventScroll: true });
}
const awake = (p) => Date.now() - p.at < 9500;
function stepRound() {
  if (live.done) { if (performance.now() - live.t0 > live.end + 25000) closeRound(); return; }
  const t = performance.now() - live.t0, waiting = new Set(Object.keys(live.here));
  if (t < 3500) for (const [id, p] of peers) if (!p.screen && awake(p)) waiting.add(id);
  const all = waiting.size && [...waiting].every((id) => live.press[id] !== undefined);
  if ((t > 1200 && all) || t > 15000) { live.done = true; live.end = t; stopSound(); drawRound(); }
}
function press() {
  if (!live || live.press[me] !== undefined || live.done) return;
  const ms = Math.round(performance.now() - live.t0); live.press[me] = ms;
  net.send({ k: "press", id: me, key: live.key, name, ms });
  stopSound(); $("ringing").classList.remove("live"); drawRound();
}
$("off").addEventListener("pointerdown", press); $("off").addEventListener("click", press);
const sec = (ms) => (ms / 1000).toFixed(2);
function drawRound() {
  if (!live || $("ringing").classList.contains("live") && !live.done) return;
  const box = $("wait"), rows = Object.entries(live.here).map(([id, n]) => ({ id, n, ms: live.press[id] })).sort((a, b) => (a.ms ?? 1e9) - (b.ms ?? 1e9));
  if (!live.done) {
    const left = rows.filter((r) => r.ms === undefined).map((r) => esc(r.n));
    box.innerHTML = `${isScreen ? "<b>לכבות!</b>" : `<b>${sec(live.press[me])}</b><span>שניות. אפשר לנשום.</span>`}<span>${left.length ? "עוד לא כיבו: " + left.join(", ") : "מחכים לכולם"}</span>`;
    return;
  }
  $("ringing").className = "end";
  const slow = rows.filter((r) => r.ms === undefined), lose = slow.length ? slow : rows.length > 1 ? rows.slice(-1) : [];
  const mine = lose.some((r) => r.id === me), zz = [...peers].filter(([id, p]) => !p.screen && !live.here[id]).map(([, p]) => esc(p.name));
  const head = !lose.length ? "<b>לבד?</b><span>צריך לפחות שניים בשביל שמישהו ישתה.</span>"
    : mine && lose.length === 1 ? "<b>לשתות!</b><span>הכי לאט מכולם.</span>"
    : `<b>${lose.map((r) => esc(r.n)).join(", ")}</b><span>${lose.length > 1 ? "שותים" : "לשתות!"}</span>`;
  box.innerHTML = head + `<ol>${rows.map((r) => `<li><span>${esc(r.n)}</span><span>${r.ms === undefined ? "לא כיבה" : sec(r.ms)}</span></li>`).join("")}</ol>${zz.length ? `<small>לא היו על המסך: ${zz.join(", ")}</small>` : ""}<button class="big" id="cont">להמשיך</button>`;
  $("cont").onclick = closeRound;
}
function closeRound() { live = null; $("ringing").hidden = true; lastTouch = Date.now(); draw(); }

/* ---------- sound: five alarms, all made here ---------- */
let AC = null, bus = null, loop = 0;
function unlock() {
  try { if (navigator.audioSession) navigator.audioSession.type = "playback"; } catch (e) {} // rings on iPhone even in silent mode
  AC = AC || new (window.AudioContext || window.webkitAudioContext)(); AC.resume();
}
function tone(type, f, t, d, v = 0.5, f2) {
  const o = AC.createOscillator(), g = AC.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (f2) o.frequency.linearRampToValueAtTime(f2, t + d);
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + 0.008); g.gain.setValueAtTime(v, t + d - 0.015); g.gain.linearRampToValueAtTime(0, t + d);
  o.connect(g); g.connect(bus); o.start(t); o.stop(t + d + 0.02);
}
const SOUNDS = [
  [0.9, (t) => { for (let i = 0; i < 4; i++) tone("square", 2050, t + i * 0.12, 0.07); }],
  [1.2, (t) => { tone("sawtooth", 520, t, 0.6, 0.5, 1350); tone("sawtooth", 1350, t + 0.6, 0.6, 0.5, 520); }],
  [1.1, (t) => { for (const f of [233, 294, 349, 466]) { tone("sawtooth", f, t, 0.16, 0.25); tone("sawtooth", f, t + 0.22, 0.6, 0.25); } }],
  [1.4, (t) => { for (let i = 0; i < 18; i++) tone("triangle", i % 2 ? 1180 : 940, t + i * 0.05, 0.048, 0.8); }],
  [0.8, (t) => { for (let i = 0; i < 2; i++) { tone("sawtooth", 620, t + i * 0.26, 0.17, 0.6, 330); tone("square", 1240, t + i * 0.26, 0.17, 0.2, 660); } }],
];
function startSound(n) {
  stopSound(); if (!AC) return; AC.resume();
  const cmp = AC.createDynamicsCompressor(); bus = AC.createGain(); bus.gain.value = 0.9; bus.connect(cmp); cmp.connect(AC.destination);
  const [len, play] = SOUNDS[n]; let t = AC.currentTime + 0.03;
  const go = () => { while (t < AC.currentTime + 0.6) { play(t); t += len; } }; go(); loop = setInterval(go, 200);
}
function stopSound() { clearInterval(loop); if (bus) { bus.disconnect(); bus = null; } if (navigator.vibrate) navigator.vibrate(0); }

/* ---------- keep the phone awake, go dark while waiting ---------- */
let lock = null, lastTouch = Date.now();
async function keepAwake() { try { if (!lock || lock.released) lock = await navigator.wakeLock.request("screen"); } catch (e) {} }
function wakeScreen() { lastTouch = Date.now(); $("dim").hidden = true; }
addEventListener("pointerdown", () => { if (AC && AC.state !== "running") AC.resume(); keepAwake(); if ($("dim").hidden) lastTouch = Date.now(); }, true);
$("dim").onclick = wakeScreen;
setInterval(() => { if (joined && !isScreen && alarmOn() && !live && !document.querySelector("dialog[open]") && Date.now() - lastTouch > 30000) { closeCard(); $("dim").hidden = false; } }, 1000);
document.addEventListener("visibilitychange", () => { if (document.hidden || !joined) return; keepAwake(); if (AC) AC.resume(); net && net.wake(); best = 1e9; askSync(); beat(); });
addEventListener("pagehide", () => net && joined && net.send({ k: "bye", id: me }));

/* ---------- the middle of the table ---------- */
let pace = "2-5";
function draw() {
  cardEls.forEach((el, i) => { const g = !!S.deck.open[i]; el.classList.toggle("gone", g); el.disabled = g; });
  const left = 52 - Object.keys(S.deck.open).length, on = alarmOn();
  $("count").textContent = left ? (left === 1 ? "נשאר קלף אחד" : `נשארו ${left} קלפים`) : "החבילה נגמרה";
  for (const [id, p] of peers) if (Date.now() - p.at > 15 * 60e3) peers.delete(id);
  const list = [...peers.values()].filter((p) => !p.screen); if (joined && !isScreen) list.unshift({ name, at: Date.now() });
  $("players").innerHTML = list.map((p) => `<li class="${awake(p) ? "" : "zz"}">${esc(p.name)}</li>`).join("");
  $("table").classList.toggle("on", on);
  const off = joined && !(document.body.dataset.link > 0);
  $("alarmText").textContent = off ? "מתחבר..." : on ? "הצפצוף יגיע מתישהו. האחרון שמכבה שותה." : "צפצוף אקראי אצל כולם. כל כמה דקות?";
  $("pace").hidden = on; $("toggle").textContent = on ? "לעצור צפצופים" : "להפעיל צפצופים"; $("toggle").disabled = $("bTest").disabled = !ref;
  document.querySelectorAll("#pace button").forEach((b) => b.setAttribute("aria-checked", b.dataset.p === pace));
}
$("pace").onclick = (e) => { const p = e.target.dataset.p; if (p) { pace = p; draw(); } };
$("toggle").onclick = () => {
  const [min, max] = pace.split("-").map(Number), on = !alarmOn();
  S.al = { t: now(), on, seed: uid(), start: now(), min, max }; cursor = null; pushState(); draw();
};
$("bTest").onclick = () => { const q = { key: "t" + uid(), at: now() + 1500 }; extras.push(q); net.send({ k: "ring", id: me, ...q }); };
$("bRules").onclick = () => $("dRules").showModal();
$("bShuffle").onclick = () => $("dShuffle").showModal();
$("doShuffle").onclick = () => { S.deck = { id: uid(), t: now(), open: {} }; deal(); pushState(); draw(); $("dShuffle").close(); };
document.querySelectorAll("dialog").forEach((d) => d.addEventListener("click", (e) => { if (e.target === d || e.target.closest(".x")) d.close(); }));
$("rules").innerHTML = RULES.map((r) => `<li><i>${r.r}</i><div><h3>${r.name}</h3><p>${r.text} <strong>${r.pay}</strong></p></div></li>`).join("");

const base = location.origin + location.pathname.replace(/index\.html$/, "");
$("bInvite").onclick = () => {
  const url = base + "#" + code, q = qrcode(0, "M"); q.addData(url); q.make();
  $("qr").innerHTML = q.createSvgTag({ cellSize: 6, margin: 0, scalable: true }).replace(/fill="white"/g, 'fill="#fff3dc"').replace(/fill="black"/g, 'fill="#0a2b31"');
  $("dCode").textContent = code; $("dUrl").textContent = base.replace(/^https?:\/\//, "").replace(/\/$/, ""); $("share").textContent = "לשלוח קישור"; $("dInvite").showModal();
};
$("share").onclick = async () => {
  const url = base + "#" + code;
  try { if (navigator.share && matchMedia("(pointer:coarse)").matches) return await navigator.share({ title: "טבעת האש", url }); await navigator.clipboard.writeText(url); $("share").textContent = "הקישור הועתק"; } catch (e) {}
};

/* ---------- joining ---------- */
const hashCode = () => (/^#(\d{4})$/.exec(location.hash) || [])[1] || "";
$("name").value = store("ringName") || ""; $("code").value = hashCode();
const goText = () => { $("go").textContent = $("code").value ? "להיכנס לשולחן" : "לפתוח שולחן חדש"; $("name").required = !$("screen").checked; }; goText();
$("code").oninput = $("screen").onchange = goText;
addEventListener("hashchange", () => { if (joined && hashCode() !== code) location.reload(); else if (!joined) { $("code").value = hashCode(); goText(); } });
$("join").onsubmit = (e) => {
  e.preventDefault(); if (joined) return;
  isScreen = $("screen").checked; name = $("name").value.trim() || (isScreen ? "המסך" : ""); if (!name) return $("name").focus();
  if (!isScreen) store("ringName", name);
  code = $("code").value || String((Math.random() * 9000 + 1000) | 0);
  joined = true; history.replaceState(null, "", "#" + code);
  unlock(); keepAwake(); deal(); $("join").hidden = true; lastTouch = Date.now();
  draw(); connect();
};
layout(); deal(); draw();
requestAnimationFrame(() => requestAnimationFrame(() => document.body.classList.remove("pre")));
}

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
let me; try { me = sessionStorage.ringId || localStorage.ringId || uid(); sessionStorage.ringId = localStorage.ringId = me; } catch (e) { me = uid(); }
let name = "", isScreen = false, joined = false, code = "", net = null;
const S = { deck: { id: "0", t: 0, open: {} }, al: { t: 0, on: false, seed: "", start: 0, min: 2, max: 5 },
  seats: {}, // name -> time they sat down: this is the turn order
  turn: { t: 0, n: "" },
  fx: {} }; // everything that is on right now, newest wins: link, yn, q, w, law:NAME, h:CARD (a kept card)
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
    } else if (d.t > S.deck.t) { S.deck = d; S.fx = {}; S.seats = { ...x.seats }; owe = ""; deal(); closeCard(); if ($("dPick").open) $("dPick").close(); if (ref) setTimeout(sit); }
  }
  if (a && a.t > S.al.t) { S.al = a; cursor = null; }
  if (d && d.id !== S.deck.id) return draw(); // someone is still on the previous game: ignore their seats and cards
  for (const n in x.seats || {}) if (!S.seats[n] || x.seats[n] < S.seats[n]) S.seats[n] = x.seats[n];
  if (x.turn && x.turn.t > S.turn.t) { const was = S.turn.n; S.turn = x.turn; if (S.turn.n === name && was !== name) myTurn(); }
  for (const k in x.fx || {}) if (!S.fx[k] || x.fx[k].t > S.fx[k].t) { S.fx[k] = x.fx[k]; gotFx(k, S.fx[k]); }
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
    merge(m.st); return sit();
  }
  if (m.k === "note") return showNote(m.text, m.to);
  if (m.k === "here") { round(m.key).here[m.id] = m.name; return drawRound(); }
  if (m.k === "press") { const r = round(m.key); r.here[m.id] = m.name; r.press[m.id] = m.ms; return drawRound(); }
}

function sit() { if (isScreen || !joined || S.seats[name]) return; S.seats[name] = now(); pushState(); draw(); }
async function connect() {
  net = await openNet(code, onMsg, (n, up) => {
    document.body.dataset.link = n;
    if (up) { for (let i = 0; i < 4; i++) setTimeout(askSync, i * 350); beat(); }
    draw();
  });
  setTimeout(function first() {
    if (ref) return;
    if (document.body.dataset.link > 0) { ref = String(Date.now()).padStart(15, "0") + me; sit(); beat(); draw(); } else setTimeout(first, 1500);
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
  const i = +el.dataset.i; if (S.deck.open[i] || !ref) return;
  if (isScreen || turnName() !== name) { $("turn").animate([{ transform: "scale(1)" }, { transform: "scale(1.18)" }, { transform: "scale(1)" }], 350); return; }
  const t = now(), r = RULES[order[i] % 13].r;
  S.deck.open[i] = { n: name, t };
  if (r === "J" || r === "K") S.fx["h:" + i] = { t, n: name, r };
  if (r === "4") S.fx.yn = { t, n: name }; if (r === "Q") S.fx.q = { t, n: name }; if (r === "10") S.fx.w = { t, n: name };
  if (r === "2" || r === "A") owe = r;
  S.turn = { t, n: nextName(name) };
  if (!S.al.t || S.al.fresh) setAlarm(true); // the first card of the night starts the random alarms
  pushState(); reveal(i); draw();
});

let shown = null, closer = 0, owe = "";
function reveal(i) {
  const c = order[i], rule = RULES[c % 13], s = (c / 13) | 0, by = S.deck.open[i].n, red = SUITS[s][0] === "r" ? " red" : "";
  const src = cardEls[i], from = src.getBoundingClientRect(), a = parseFloat(src.style.getPropertyValue("--a"));
  shown = i;
  $("show").innerHTML = `<div class="card" role="dialog" aria-label="${rule.he}, ${rule.name}"><div class="face" style="background-image:url(img/${rule.r}.webp)"><span class="pip${red}">${rule.r}${suitSvg(s)}</span><h2 class="name${(rule.name.length > 10 || rule.r === "5") ? " long" : ""}">${rule.name}</h2><p class="txt">${rule.text}</p><p class="pay">${rule.pay}</p></div><div class="bk"></div></div><p>${by === name ? "שלפת" : "הקלף של " + esc(by) + ":"} ${rule.he}</p><small>${by === name && (rule.r === "J" || rule.r === "K") ? "נשמר אצלך, במסך הראשי" : by === name && owe === rule.r ? "נוגעים כדי לבחור על מי" : "נוגעים כדי לסגור"}</small>`;
  clearTimeout(closer); if (by !== name) closer = setTimeout(closeCard, 20000);
  $("show").style.setProperty("--bg", LOOK[rule.r][0]); $("show").style.setProperty("--fg", LOOK[rule.r][1]); $("show").dataset.r = rule.r;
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
$("show").onclick = () => { closeCard(); if (owe) pickFor(owe); };

/* ---------- alarms ---------- */
let cursor = null, live = null; const rounds = {};
const round = (key) => rounds[key] || (rounds[key] = { here: {}, press: {} });
// two separate random clocks in the same range of minutes: "a" the alarm, "p" picks a random person to drink
function nextOf(kind) {
  if (!alarmOn()) return null;
  const A = S.al, gap = (r) => (A.min + r() * (A.max - A.min)) * 60e3;
  if (!cursor || cursor.seed !== A.seed) cursor = { seed: A.seed };
  if (!cursor[kind]) { const r = rng(A.seed + kind); cursor[kind] = { r, n: 0, at: A.start + gap(r), next() { this.n++; this.at += gap(r); } }; }
  const c = cursor[kind]; while (c.at < now() - 4000) c.next();
  return c;
}
function tick() {
  if (!joined || !ref) return;
  if (live) return stepRound();
  for (const kind of ["a", "p"]) {
    const c = nextOf(kind);
    if (c && now() >= c.at) { const key = kind + S.al.seed + c.n; c.next(); return fire(key, kind); }
  }
}
setInterval(tick, 40);

function fire(key, kind) {
  live = Object.assign(round(key), { key, kind, t0: performance.now(), done: false, closed: false });
  if (!isScreen) live.here[me] = name;
  net.send(isScreen ? { k: "noop" } : { k: "here", id: me, key, name });
  document.querySelectorAll("dialog[open]").forEach((d) => d.close());
  $("ringing").hidden = false; $("ringing").className = kind === "p" ? "end" : isScreen ? "" : "live"; $("wait").innerHTML = "";
  if (kind === "p") return spin();
  startSound(key);
  if (navigator.vibrate) navigator.vibrate(Array(30).fill(300));
  drawRound(); if (!isScreen) $("off").focus({ preventScroll: true });
}
const awake = (p) => Date.now() - p.at < 9500;
function stepRound() {
  if (live.done) { if (performance.now() - live.t0 > live.end + 25000) closeRound(); return; }
  if (live.kind === "p") return;
  const t = performance.now() - live.t0, waiting = new Set(Object.keys(live.here));
  if (t < 3500) for (const [id, p] of peers) if (!p.screen && awake(p)) waiting.add(id);
  const all = waiting.size && [...waiting].every((id) => live.press[id] !== undefined);
  if ((t > 1200 && all) || t > 15000) { live.done = true; live.end = t; stopSound(); drawRound(); }
}
// every phone picks from the same list with the same key, so they all land on the same name
function spin() {
  const r = live, box = $("wait"); box.innerHTML = "<span>מישהו פה שותה</span><b></b>"; const b = box.querySelector("b");
  let k = 0, wait = 55;
  const step = () => {
    if (live !== r) return;
    const names = Object.values(r.here), list = names.length ? names : [name];
    if (wait < 420) { b.textContent = list[k++ % list.length]; click(k); wait *= 1.13; return setTimeout(step, wait); }
    const h = (n) => rng(r.key + n)(), who = [...new Set(list)].sort((x, y) => h(x) - h(y))[0], mate = mateOf(who);
    r.done = true; r.end = performance.now() - r.t0; b.textContent = who; play("fart");
    box.innerHTML = `<b>${esc(who)}</b><span>${who === name && !isScreen ? "יצאת בהגרלה. צ'ייסר!" : "יצא בהגרלה. צ'ייסר!"}</span>` + (mate ? `<span>וגם ${esc(mate)}, כי הם צמודים</span>` : "") + (who === name && !isScreen && kingOf(name) ? `<button class="big" id="kingNow">בדוק לא בא לי</button>` : "") + `<button class="big" id="cont">להמשיך</button>`;
    $("cont").onclick = closeRound; if ($("kingNow")) $("kingNow").onclick = () => { closeRound(); useKing("drink"); };
  };
  step();
}
function press() {
  if (!live || live.kind === "p" || live.press[me] !== undefined || live.done) return;
  const ms = Math.round(performance.now() - live.t0); live.press[me] = ms;
  net.send({ k: "press", id: me, key: live.key, name, ms });
  stopSound(); $("ringing").classList.remove("live"); drawRound();
}
$("off").addEventListener("pointerdown", press); $("off").addEventListener("click", press);
const sec = (ms) => (ms / 1000).toFixed(2);
function drawRound() {
  if (!live || live.kind === "p" || $("ringing").classList.contains("live") && !live.done) return;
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
  const mates = lose.map((r) => mateOf(r.n)).filter((n) => n && !lose.some((r) => r.n === n));
  box.innerHTML = head + (mates.length ? `<span>וגם ${mates.map(esc).join(", ")}, כי הם צמודים</span>` : "") + (mine && kingOf(name) ? `<button class="big" id="kingNow">בדוק לא בא לי</button>` : "") + `<ol>${rows.map((r) => `<li><span>${esc(r.n)}</span><span>${r.ms === undefined ? "לא כיבה" : sec(r.ms)}</span></li>`).join("")}</ol>${zz.length ? `<small>לא היו על המסך: ${zz.join(", ")}</small>` : ""}<button class="big" id="cont">להמשיך</button>`;
  $("cont").onclick = closeRound; if ($("kingNow")) $("kingNow").onclick = () => { closeRound(); useKing("drink"); };
}
function closeRound() { live = null; $("ringing").hidden = true; draw(); }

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
const FILES = ["fart", "chicken", "goat", "kazoo", "boing", "carmit"], clips = {};
function loadClips() { for (const f of FILES) if (!clips[f]) fetch(`snd/${f}.mp3?v=2`).then((r) => r.arrayBuffer()).then((b) => AC.decodeAudioData(b)).then((b) => { clips[f] = b; }).catch(() => {}); }
const SOUNDS = [ // only a fallback if a clip did not load
  [0.8, (t) => { for (let i = 0; i < 2; i++) { tone("sawtooth", 620, t + i * 0.26, 0.17, 0.6, 330); tone("square", 1240, t + i * 0.26, 0.17, 0.2, 660); } }],
];
function startSound(key) {
  const x = rng(key)(), f = FILES[(x * FILES.length) | 0], n = 0;
  stopSound(); if (!AC) return; AC.resume();
  const cmp = AC.createDynamicsCompressor(); bus = AC.createGain(); bus.gain.value = 0.9; bus.connect(cmp); cmp.connect(AC.destination);
  if (clips[f]) { const s = AC.createBufferSource(); s.buffer = clips[f]; s.loop = true; s.connect(bus); s.start(); bus.gain.value = 1.6; return; }
  const [len, play] = SOUNDS[n]; let t = AC.currentTime + 0.03;
  const go = () => { while (t < AC.currentTime + 0.6) { play(t); t += len; } }; go(); loop = setInterval(go, 200);
}
function out() { const g = AC.createGain(), c = AC.createDynamicsCompressor(); g.gain.value = 1.5; g.connect(c); c.connect(AC.destination); return g; }
function play(f) { if (AC && clips[f]) { const s = AC.createBufferSource(); s.buffer = clips[f]; s.connect(out()); s.start(); } }
function click(k) { if (!AC) return; const o = AC.createOscillator(), g = AC.createGain(), t = AC.currentTime; o.type = "square"; o.frequency.value = k % 2 ? 640 : 820; g.gain.setValueAtTime(0.35, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.05); o.connect(g); g.connect(AC.destination); o.start(t); o.stop(t + 0.06); }
function stopSound() { clearInterval(loop); if (bus) { bus.disconnect(); bus = null; } if (navigator.vibrate) navigator.vibrate(0); }

/* ---------- keep the phone awake, go dark while waiting ---------- */
let lock = null;
async function keepAwake() { try { if (!lock || lock.released) lock = await navigator.wakeLock.request("screen"); } catch (e) {} }
addEventListener("pointerdown", () => { if (AC && AC.state !== "running") AC.resume(); keepAwake(); }, true);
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
  $("alarmText").textContent = on ? "הצפצוף פעיל. כל כמה דקות?" : S.al.t && !S.al.fresh ? "הצפצוף כבוי." : "הצפצוף מתחיל לבד עם הקלף הראשון. כל כמה דקות?";
  $("toggle").textContent = on ? "לעצור את הצפצוף" : "להפעיל את הצפצוף"; $("toggle").disabled = !ref;
  drawGame(off, left);
  document.querySelectorAll("#pace button").forEach((b) => b.setAttribute("aria-checked", b.dataset.p === pace));
}
function setAlarm(on) { const [min, max] = pace.split("-").map(Number); S.al = { t: now(), on, seed: uid(), start: now(), min, max }; cursor = null; }
$("pace").onclick = (e) => { const p = e.target.dataset.p; if (p) { pace = p; if (alarmOn()) { setAlarm(true); pushState(); } draw(); } };
$("toggle").onclick = () => { setAlarm(!alarmOn()); pushState(); draw(); };
$("bSet").onclick = () => $("dSet").showModal();

/* ---------- turns, kept cards and everything that is on right now ---------- */
const here = (n) => (n === name && !isScreen) || [...peers.values()].some((p) => p.name === n && !p.screen && awake(p));
const seats = () => Object.keys(S.seats).sort((a, b) => S.seats[a] - S.seats[b] || (a < b ? -1 : 1));
const turnName = () => S.turn.n || seats()[0] || "";
function nextName(n) { const s = seats(), i = s.indexOf(n); for (let k = 1; k <= s.length; k++) { const x = s[(i + k) % s.length]; if (here(x)) return x; } return n; }
const kingOf = (n) => Object.keys(S.fx).find((k) => k.startsWith("h:") && S.fx[k].n === n && S.fx[k].r === "K" && !S.fx[k].used);
const mateOf = (n) => { const l = S.fx.link; return !l || l.end ? "" : l.a === n ? l.b : l.b === n ? l.a : ""; };
function setFx(k, v) { S.fx[k] = { t: now(), ...v }; }
function myTurn() { if (navigator.vibrate) navigator.vibrate([80, 60, 80]); }
let noteT = 0;
function showNote(text, to) {
  const mine = to === name; $("note").innerHTML = `<b>${esc(text)}</b>`; $("note").className = mine ? "me" : ""; $("note").hidden = false;
  clearTimeout(noteT); noteT = setTimeout(() => ($("note").hidden = true), mine ? 12000 : 5000);
}
$("note").onclick = () => ($("note").hidden = true);
const tell = (text, to) => { showNote(text, to); net.send({ k: "note", id: me, text, to }); };
function gotFx(k, v) { // someone put something on me and I hold a king: offer it, nobody has to remember
  if (!joined || now() - v.t > 8000 || v.end || v.by === name || !kingOf(name)) return;
  if (k === "link" && v.b === name) setTimeout(() => useKing("link"), 1500);
  if (k === "law:" + name) setTimeout(() => useKing("law"), 1500);
}
let onPick = null;
function openPick(title, text, law, cb) {
  document.querySelectorAll("dialog[open]").forEach((d) => d.close());
  $("pTitle").textContent = title; $("pText").textContent = text; $("pLaw").hidden = $("pOk").hidden = true; $("lawText").value = "";
  $("pNames").innerHTML = seats().filter((n) => n !== name).map((n) => `<button data-n="${esc(n)}">${esc(n)}</button>`).join("") || "<p>עוד אין פה אף אחד.</p>";
  onPick = (n) => { if (!law) { $("dPick").close(); return cb(n); } document.querySelectorAll("#pNames button").forEach((b) => b.setAttribute("aria-pressed", b.dataset.n === n)); $("pLaw").hidden = $("pOk").hidden = false; $("pOk").onclick = () => { $("dPick").close(); cb(n, $("lawText").value.trim()); }; };
  $("dPick").showModal();
}
$("pNames").onclick = (e) => { const b = e.target.closest("button"); if (b) onPick(b.dataset.n); };
const LAWS = ["אסור להגיד שמות", "אסור להגיד אני", "לדבר רק בלחש", "אסור לצחוק", "רק ביד שמאל", "לדבר על עצמך בגוף שלישי"];
$("pLaws").innerHTML = LAWS.map((l) => `<button>${l}</button>`).join("");
$("pLaws").onclick = (e) => { if (e.target.closest("button")) $("lawText").value = e.target.textContent; };
function pickFor(r) {
  if (r === "2") openPick("למי נצמדים?", "כשאחד שותה, גם השני שותה.", false, (n) => { owe = ""; setFx("link", { a: name, b: n, by: name }); pushState(); draw(); tell(`${name} + ${n} צמודים`, n); });
  else openPick("למי תופרים תיק?", "בוחרים שחקן, ואז חוק.", true, (n, l) => { owe = ""; setFx("law:" + n, { n, l, by: name }); pushState(); draw(); tell(l ? `התיק של ${n}: ${l}` : `ל${n} נתפר תיק`, n); });
}
function useKing(why) {
  const k = kingOf(name); if (!k) return;
  openPick("בדוק לא בא לי", why === "link" ? "רוצים להצמיד אותך. למי מעבירים?" : why === "law" ? "תפרו לך תיק. למי מעבירים?" : "למי מעבירים?", false, (n) => {
    setFx(k, { ...S.fx[k], t: now(), used: 1 });
    if (why === "link") setFx("link", { ...S.fx.link, t: now(), b: n, by: name });
    if (why === "law") { const w = S.fx["law:" + name]; setFx("law:" + n, { n, l: w.l, by: name }); setFx("law:" + name, { end: 1 }); }
    pushState(); draw(); tell(`${name}: בדוק לא בא לי. עובר אל ${n}`, n);
  });
}
$("pending").onclick = () => owe && pickFor(owe);
$("skip").onclick = () => { S.turn = { t: now(), n: nextName(turnName()) }; pushState(); draw(); };
$("fx").onclick = (e) => { const b = e.target.closest("button"); if (b) { setFx(b.dataset.k, { ...S.fx[b.dataset.k], t: now(), end: 1 }); pushState(); draw(); } };
$("hand").onclick = (e) => {
  const b = e.target.closest("button"); if (!b) return; const k = b.dataset.k;
  if (S.fx[k].r === "K") return useKing("drink");
  if (b.dataset.sure) { setFx(k, { ...S.fx[k], t: now(), used: 1 }); pushState(); draw(); showNote("עכשיו. אגודל על הראש, בשקט.", name); }
  else { b.dataset.sure = 1; b.lastElementChild.textContent = "ללחוץ שוב כדי להשתמש"; setTimeout(draw, 4000, true); }
};
let handKey = "";
function drawGame(off, left) {
  const t = turnName(), mine = t === name && !isScreen && joined;
  $("turn").textContent = !joined ? "" : off || !ref ? "מתחבר..." : !left ? "נגמר!" : mine ? "תורך!" : t ? `התור של ${t}` : "";
  document.body.classList.toggle("mine", mine && !!ref);
  const gone = joined && ref && t && !here(t); $("skip").hidden = !gone; $("skip").textContent = `${t} לא על המסך. לדלג`;
  $("again").hidden = !joined || !!left; $("bShuffle").hidden = !left;
  $("pending").hidden = !owe; $("pending").textContent = owe === "2" ? "לבחור למי נצמדים" : "לבחור למי תופרים";
  const F = S.fx, on = (k) => F[k] && !F[k].end, li = [];
  if (on("link")) li.push(["link", `${F.link.a} + ${F.link.b}`, "צמודים"]);
  if (on("yn")) li.push(["yn", "כן לא שחור לבן", "אסור"]);
  if (on("q")) li.push(["q", F.q.n, "לא עונים"]);
  if (on("w")) li.push(["w", F.w.n, "מלצר"]);
  for (const k in F) if (k.startsWith("law:") && on(k)) li.push([k, F[k].n, F[k].l || "יש עליו תיק"]);
  $("fx").innerHTML = li.map(([k, a, b]) => `<li><span><b>${esc(a)}</b> ${esc(b)}</span><button data-k="${esc(k)}" aria-label="נגמר: ${esc(a)}"><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M5 5l10 10M15 5L5 15"/></svg></button></li>`).join("");
  const mineK = Object.keys(F).filter((k) => k.startsWith("h:") && F[k].n === name && !F[k].used), key = mineK.join();
  if (key !== handKey || !$("hand").querySelector("[data-sure]") || arguments[2]) $("hand").innerHTML = mineK.map((k) => `<button data-k="${k}"><i>${F[k].r}</i><span>${F[k].r === "K" ? "יש לך מלך" : "יש לך נסיך"}</span></button>`).join("");
  handKey = key;
}
$("bRules").onclick = () => $("dRules").showModal();
$("bShuffle").onclick = $("again").onclick = () => $("dShuffle").showModal();
$("doShuffle").onclick = () => { 
  const t = now(), first = nextName(turnName());
  S.deck = { id: uid(), t, open: {} }; S.fx = {}; owe = ""; closeCard();
  for (const n in S.seats) if (!here(n)) delete S.seats[n]; // whoever left does not get a turn; coming back sits them down again
  S.turn = { t, n: S.seats[first] ? first : "" };
  S.al = { t, on: false, fresh: true, seed: "", start: 0, min: 2, max: 5 }; cursor = null; // alarms start again with the first card
  deal(); pushState(); draw(); $("dShuffle").close(); tell("משחק חדש!", ""); };
document.querySelectorAll("dialog").forEach((d) => d.addEventListener("click", (e) => { if (e.target === d || e.target.closest(".x")) d.close(); }));
$("rules").innerHTML = RULES.map((r) => `<li><i style="background-image:url(img/${r.r}.webp);color:${LOOK[r.r][1]}">${r.r}</i><div><h3>${r.name}</h3><p>${r.text} <strong>${r.pay}</strong></p></div></li>`).join("");

const base = location.origin + location.pathname.replace(/index\.html$/, "");
$("bInvite").onclick = () => {
  const url = base + "#" + code, q = qrcode(0, "M"); q.addData(url); q.make();
  $("qr").innerHTML = q.createSvgTag({ cellSize: 6, margin: 0, scalable: true }).replace(/fill="white"/g, 'fill="#fff"').replace(/fill="black"/g, 'fill="#0b0b0f"');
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
  if (!isScreen) store("ringName", name); else me += "s";
  code = $("code").value || String((Math.random() * 9000 + 1000) | 0);
  joined = true; history.replaceState(null, "", "#" + code);
  unlock(); loadClips(); keepAwake(); for (const k of [...Object.keys(LOOK), "back-big", "button", "drink"]) new Image().src = `img/${k}.webp`; deal(); $("join").hidden = true;
  draw(); connect();
};
layout(); deal(); draw();
requestAnimationFrame(() => requestAnimationFrame(() => document.body.classList.remove("pre")));
}

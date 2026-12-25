{
const $ = (id) => document.getElementById(id);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const store = (k, v) => { try { return v === undefined ? localStorage.getItem(k) : localStorage.setItem(k, v); } catch (e) { return null; } };
const uid = () => Math.random().toString(36).slice(2, 10);
const calm = matchMedia("(prefers-reduced-motion:reduce)").matches;

/* ---------- language: each phone its own ---------- */
let lang = store("ringLang") || (/^zh/i.test(navigator.language || "") ? "zh" : "he"); if (!TEXT[lang]) lang = "he";
const tr = (k, ...a) => TEXT[lang][k].replace(/\{(\d)\}/g, (_, i) => (lang === "zh" ? `\u2068${a[i]}\u2069` : a[i])); // the marks keep a Hebrew name in place inside a Chinese line
const ruleOf = (i) => (lang === "zh" ? RULES_ZH : RULES)[i];
const pic = (r) => (r === SECRET[lang] ? "KK" : r.r);
const say = (list, key) => { const L = DEAL[list]; return L[(rng(key)() * L.length) | 0][lang === "zh" ? 1 : 0]; }; // the same key gives every phone the same line, each in its own language
const dealt = (r, i) => { // walk a shuffled list, so nothing repeats before the list is used up
  const L = DEAL[r.deal], q = L.map((_, k) => k).sort((a, b) => rng(S.deck.id + code + r.deal + a)() - rng(S.deck.id + code + r.deal + b)()), nth = (order[i] / 13) | 0; return L[q[nth % L.length]][lang === "zh" ? 1 : 0]; };
function setLang(l) {
  lang = l; const d = document.documentElement; d.lang = l === "zh" ? "zh-Hans" : "he"; d.dir = l === "zh" ? "ltr" : "rtl"; document.title = tr("title");
  document.querySelectorAll("[data-t]").forEach((e) => (e.textContent = tr(e.dataset.t)));
  document.querySelectorAll("[data-l]").forEach((e) => e.setAttribute("aria-label", tr(e.dataset.l)));
  document.querySelectorAll("input[data-p]").forEach((e) => (e.placeholder = tr(e.dataset.p)));
  document.querySelectorAll("[data-lang]").forEach((e) => e.setAttribute("aria-checked", e.dataset.lang === l));
  cardEls.forEach((e, i) => e.setAttribute("aria-label", tr("closedCard", i + 1)));
  const row = (r, ink, sub = "") => `<li><i style="background-image:url(img/${pic(r)}.webp);color:${ink}">${r.r}</i><div><h3>${r.name}</h3><p>${sub}${r.text} <strong>${r.pay}</strong></p></div></li>`;
  $("rules").innerHTML = RULES.map((r, i) => row(ruleOf(i), LOOK[r.r][1])).join("") + row(SECRET[l], SECRET_LOOK[1], tr("kingAlso") + " ");
  goText(); handKey = "-"; draw();
}
document.addEventListener("click", (e) => { const b = e.target.closest("[data-lang]"); if (b) { store("ringLang", b.dataset.lang); setLang(b.dataset.lang); } });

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
  fx: {} }; // everything that is on right now, newest wins: link, yn, q, nh:NAME (no hands), h:CARD (a secret kept card). Each screen shows only what concerns its owner
const peers = new Map(); // id -> {name, screen, at}

/* room clock: phones measure their distance from one shared clock, so alarms start together */
let offset = 0, ref = "", best = 1e9;
const now = () => Date.now() + offset;
const alarmOn = () => S.al.on && now() - S.al.t < 8 * 3600e3;
const stopped = () => !!S.al.t && !S.al.on && !S.al.fresh && now() - S.al.t < 8 * 3600e3; // someone turned them off tonight

function merge(x) {
  if (!x) return;
  const d = x.deck, a = x.al;
  if (d) {
    if (d.id === S.deck.id) {
      for (const i in d.open) if (!S.deck.open[i]) { S.deck.open[i] = d.open[i]; if (joined && now() - d.open[i].t < 6000) reveal(+i); }
    } else if (d.t > S.deck.t) { S.deck = d; S.fx = {}; S.seats = { ...x.seats }; owe = ""; later = null; deal(); closeCard(); $("fine").hidden = true; if ($("dPick").open) $("dPick").close(); if (ref) setTimeout(sit); }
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
const askSync = () => net && net.send({ k: "sync?", id: me, c: Date.now(), st: ref ? S : null }); // carries my state too: a card drawn while the line was down reaches everyone when it returns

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
  if (m.k === "sync?" && ref) merge(m.st);
  if (m.k === "sync?" && ref) return net.send({ k: "sync", id: me, to: m.id, c: m.c, s: now(), ref, st: S });
  if (m.k === "sync" && m.to === me) {
    const rtt = Date.now() - m.c;
    if (!ref || m.ref < ref || (m.ref === ref && rtt < best)) { offset = Math.round(m.s + rtt / 2 - Date.now()); best = rtt; ref = m.ref; cursor = null; }
    merge(m.st); return sit();
  }
  if (m.k === "note") return m.only && m.to !== name ? undefined : showNote(TEXT.he[m.key] ? tr(m.key, ...(m.args || [])) : String(m.text || ""), m.to);
  if (m.k === "timer") return shown === m.i ? runTimer(m.sec) : undefined;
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
ringEl.innerHTML = Array.from({ length: 52 }, (_, i) => `<button class="c" data-i="${i}" style="--v:${(i * 7) % 4};--m:${i % 3 ? 1 : -1}"><i></i></button>`).join("");
const cardEls = [...ringEl.children];
function layout() {
  const W = ringEl.clientWidth, H = ringEl.clientHeight, small = Math.min(W, H);
  const cw = Math.max(40, Math.min(66, small * 0.105)), ch = cw * 2.1, pad = ch / 2 + 6, N = 1440, P = [], e = 2 / 2.9;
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
    const ang = (Math.atan2(q[1] - o[1], q[0] - o[0]) * 180) / Math.PI + (jit() - 0.5) * 10;
    el.style.cssText = `--v:${(i * 7) % 4};--m:${i % 3 ? 1 : -1};--x:${p[0].toFixed(1)}px;--y:${p[1].toFixed(1)}px;--a:${ang.toFixed(1)}deg;--d:${document.body.classList.contains("pre") ? i * 9 : 0}ms`;
  });
  const st = document.documentElement.style, inset = ch + 12;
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
  if (r === "4") S.fx.yn = { t, n: name, i }; if (r === "Q") S.fx.q = { t, n: name }; 
  if (S.fx["nh:" + name]) S.fx["nh:" + name] = { t, end: 1 }; // my turn came back: hands are free
  if (r === "10") S.fx["nh:" + name] = { t, n: name };
  if (r === "2") { owe = r; S.fx.link = { t, end: 1 }; } // a new pair frees the old one right away
  S.turn = { t, n: nextName(name) };
  if (!alarmOn() && !stopped()) setAlarm(true); // the first card of the night starts the alarm and the draw, also at a table left from another day
  pushState(); reveal(i); draw();
});

let shown = null, closer = 0, owe = "", gift = null, clock = 0;
function reveal(i, second) {
  const c = order[i], rule = second ? SECRET[lang] : ruleOf(c % 13), s = (c / 13) | 0, by = S.deck.open[i].n, own = by === name && !isScreen, red = SUITS[s][0] === "r" ? " red" : "";
  const at = cardEls[i].getBoundingClientRect(), secret = by !== name && rule.r === "J";
  shown = i; gift = own && rule.r === "K" && !second ? i : null; clearInterval(clock);
  const who = second ? tr("giftTitle") : by === name ? tr("youDrew", rule.he) : tr("theyDrew", esc(by), rule.he);
  const foot = second || (own && rule.r === "J") ? tr("secretOnly") : gift !== null ? tr("giftTap") : rule.r === "K" ? tr("giftThey", esc(by)) : own && owe === rule.r ? tr("tapPick") : tr("tapClose");
  const lose = own && !second && !["2", "10", "J"].includes(rule.r);
  $("show").style.backgroundImage = `url(img/${secret ? "6" : pic(rule)}.webp)`;
  $("show").innerHTML = secret ? `<div class="face"><h2 class="name">${tr("secretCard", esc(by))}</h2><small>${tr("tapClose")}</small></div>`
    : `<header><span class="pip${red}">${rule.r}${suitSvg(s)}</span><span class="who">${who}</span></header><div class="face" role="dialog" aria-label="${rule.he}, ${rule.name}"><h2 class="name${rule.name.length > 9 ? " long" : ""}">${rule.name}</h2>${rule.deal ? `<p class="deal">${dealt(rule, i)}</p>` : ""}<p class="txt">${rule.text}</p><p class="pay">${rule.pay}</p>${rule.sec ? `<button class="timer" data-sec="${rule.sec}"><i></i><span>${tr("start", rule.sec)}</span></button>` : ""}<div class="end">${lose ? `<button class="lose">${tr("fineQ")}</button>` : ""}<small>${foot}</small></div></div>`;
  clearTimeout(closer); if (by !== name) closer = setTimeout(closeCard, secret ? 4500 : 40000);
  $("show").dataset.r = secret ? "" : second ? "KK" : rule.r; $("show").hidden = false;
  if (calm) return;
  const x = at.left + at.width / 2, y = at.top + at.height / 2; // the light of the struck match spreads from where it lies
  $("show").animate([{ clipPath: `circle(0px at ${x}px ${y}px)`, filter: "brightness(3.2)" }, { clipPath: `circle(26vmax at ${x}px ${y}px)`, filter: "brightness(1.7)", offset: 0.35 }, { clipPath: `circle(150vmax at ${x}px ${y}px)`, filter: "brightness(1)" }], { duration: 1000, easing: "cubic-bezier(.3,0,.15,1)" });
}
function closeCard() { shown = null; gift = null; clearInterval(clock); $("show").hidden = true; }
function runTimer(sec) { // five or twenty seconds, on every phone that has the card open
  const b = document.querySelector("#show .timer"); if (!b || b.dataset.on) return; b.dataset.on = 1; const t0 = performance.now(), bar = b.querySelector("i"), lab = b.querySelector("span"); let last = sec + 1;
  clearTimeout(closer); clearInterval(clock); clock = setInterval(() => {
    const left = sec - (performance.now() - t0) / 1000; bar.style.transform = `scaleX(${Math.max(0, left / sec)})`; const n = Math.ceil(left);
    if (n !== last && n > 0) { last = n; lab.textContent = n; if (sec < 10) click(n); }
    if (left <= 0) { clearInterval(clock); lab.textContent = tr("timeUp"); b.classList.add("over"); play("boing"); }
  }, 50);
}
$("show").onclick = (e) => {
  const tm = e.target.closest(".timer"); if (tm) { if (!tm.dataset.on) { runTimer(+tm.dataset.sec); net.send({ k: "timer", id: me, i: shown, sec: +tm.dataset.sec }); } return; }
  if (e.target.closest(".lose")) { later = gift; closeCard(); return pickFine(); }
  const g = gift; closeCard(); if (g !== null) return reveal(g, true); if (owe) pickPair();
};

/* ---------- fines: a task and a burnt match, counted for everyone ---------- */
const finesOf = (n) => Object.keys(S.fx).filter((k) => k.startsWith("f:") && S.fx[k].n === n && !S.fx[k].end && !(S.fx[k.slice(0, k.lastIndexOf("|"))] || {}).end).length;
const taskOf = (k) => say("TASK", k.slice(2).split("|")[0]);
let fineOn = "", later = null;
function giveFine(n) { const k = "f:" + uid(); setFx(k, { n, g: name }); pushState(); draw(); showFine(k); }
function pickFine() { openPick(tr("fineQ"), tr("fineText"), giveFine, true); }
function showFine(k) {
  const v = S.fx[k], mate = pairOf(v.n) ? mateOf(v.n) : ""; if (v.end) return; fineOn = k; const mine = v.n === name && !isScreen;
  if (mate === name && !S.fx[k + "|" + name]) { setFx(k + "|" + name, { n: name, q: 1 }); pushState(); }
  if (gift !== null) later = gift; closeCard();
  document.querySelectorAll("dialog[open]").forEach((d) => d.close());
  $("fine").innerHTML = `<div class="face"><h2>${esc(v.n)}</h2>${v.by ? `<p class="txt">${tr("passed", esc(v.by))}</p>` : ""}<p class="deal">${taskOf(k)}</p>${mate ? `<p class="txt">${mate === name ? tr("alsoYou") : tr("alsoMate", esc(mate))}</p>` : ""}${mine && kingOf(name) ? `<button class="big alt" data-a="king">${tr("king")}</button>` : ""}<button class="big" data-a="go">${tr("go")}</button>${v.g === name && !v.by ? `<button class="quiet" data-a="undo">${tr("undo")}</button>` : ""}</div>`;
  if ($("fine").hidden && !live) play("fart"); $("fine").hidden = false; clearTimeout(closer); draw();
}
$("fine").onclick = (e) => { const a = e.target.dataset.a; if (!a) return; $("fine").hidden = true; const k = fineOn; fineOn = "";
  if (a === "king") useKing("drink", k); if (a === "undo") { for (const q in S.fx) if (q === k || q.startsWith(k + "|")) setFx(q, { ...S.fx[q], t: now(), end: 1 }); pushState(); draw(); }
  if (later !== null && a !== "king") { const g = later; later = null; if (S.deck.open[g]) reveal(g, true); } };
function bank(r) { // the alarm and the draw burn a match too. Only the loser's own phone writes it down (and the pair's), so it is counted once
  if (!r || !r.done || r.deck !== S.deck.id || !r.lost || isScreen) return; let add = false;
  for (const n of r.lost) { const k = "f:" + r.key + "|" + n, m = k + "|" + name;
    if (n === name && !S.fx[k]) { setFx(k, { n, q: 1 }); add = true; }
    if (n !== name && mateOf(n) === name && !r.lost.includes(name) && !S.fx[m]) { setFx(m, { n: name, q: 1 }); add = true; } }
  if (add) pushState();
}

/* ---------- alarms ---------- */
let cursor = null, live = null; const rounds = {};
const round = (key) => rounds[key] || (rounds[key] = { here: {}, press: {} });
// two separate random clocks in the same range of minutes: "a" the alarm, "p" picks a random person to drink.
// The whole night is planned from the shared seed. A draw never lands on an alarm: from 12 s before to 25 s after one, it takes another random time from the range.
function plan(A) {
  const gap = (r) => (A.min + r() * (A.max - A.min)) * 60e3, end = A.start + 8 * 3600e3, list = [];
  const ra = rng(A.seed + "a"), rp = rng(A.seed + "p"), al = [];
  for (let t = A.start + gap(ra), n = 0; t < end; t += gap(ra), n++) { al.push(t); list.push({ kind: "a", at: t, key: "a" + A.seed + n }); }
  for (let t = A.start, n = 0; t < end; n++) {
    let x, k = 0; do x = t + gap(rp); while (++k < 60 && al.some((y) => x > y - 12e3 && x < y + 25e3));
    list.push({ kind: "p", at: (t = x), key: "p" + A.seed + n });
  }
  return { seed: A.seed, list: list.sort((x, y) => x.at - y.at) };
}
const fired = new Set(); // a clock correction must not ring the same one twice
function due() {
  if (!alarmOn()) return null;
  if (!cursor || cursor.seed !== S.al.seed) cursor = plan(S.al);
  const L = cursor.list; while (L.length && (L[0].at < now() - 4000 || fired.has(L[0].key))) L.shift();
  return L[0] && now() >= L[0].at ? L[0] : null;
}
function tick() {
  if (!joined || !ref) return;
  if (live) stepRound();
  if (live && !live.done) return;
  const e = due(); if (!e) return;
  if (live) closeRound(); // someone is still reading the last result: the next one takes over
  fired.add(e.key); fire(e.key, e.kind);
}
setInterval(tick, 40);

function fire(key, kind) {
  live = Object.assign(round(key), { key, kind, deck: S.deck.id, t0: performance.now(), done: false, closed: false });
  if (!isScreen) live.here[me] = name;
  net.send(isScreen ? { k: "noop" } : { k: "here", id: me, key, name });
  document.querySelectorAll("dialog[open]").forEach((d) => d.close());
  $("ringing").hidden = false; $("ringing").className = kind === "p" ? "end spin" : isScreen ? "" : "live"; $("wait").innerHTML = "";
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
  const r = live, box = $("wait"); box.innerHTML = `<span>${tr("someone")}</span><b></b>`; const b = box.querySelector("b");
  let k = 0, wait = 55;
  const step = () => {
    if (live !== r) return;
    const names = Object.values(r.here), list = names.length ? names : [name];
    if (wait < 420) { b.textContent = list[k++ % list.length]; click(k); wait *= 1.13; return setTimeout(step, wait); }
    const h = (n) => rng(r.key + n)(), who = [...new Set(list)].sort((x, y) => h(x) - h(y))[0], mate = pairOf(who) ? mateOf(who) : "";
    r.done = true; r.lost = [who]; $("ringing").className = "end spin out"; r.end = performance.now() - r.t0; b.textContent = who; play("fart");
    box.innerHTML = `<b>${esc(who)}</b><span>${who === name && !isScreen ? tr("drawnYou") : tr("drawn")}</span><p class="deal">${say("TASK", r.key)}</p>` + (mate ? `<span>${mate === name ? tr("alsoYou") : tr("alsoMate", esc(mate))}</span>` : "") + (who === name && !isScreen && kingOf(name) ? `<button class="big" id="kingNow">${tr("king")}</button>` : "") + `<button class="big" id="cont">${tr("go")}</button>`;
    $("cont").onclick = closeRound; if ($("kingNow")) $("kingNow").onclick = () => { const k = "f:" + live.key + "|" + name; closeRound(); useKing("drink", k); };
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
    box.innerHTML = `${isScreen ? `<b>${tr("off")}</b>` : `<b>${sec(live.press[me])}</b><span>${tr("breathe")}</span>`}<span>${left.length ? tr("notYet", left.join(tr("comma"))) : tr("waitAll")}</span>`;
    return;
  }
  $("ringing").className = "end";
  const slow = rows.filter((r) => r.ms === undefined), lose = slow.length ? slow : rows.length > 1 ? rows.slice(-1) : [];
  live.lost = lose.map((r) => r.n); const mine = lose.some((r) => r.id === me), zz = [...peers].filter(([id, p]) => !p.screen && !live.here[id]).map(([, p]) => esc(p.name));
  const head = !lose.length ? `<b>${tr("alone")}</b><span>${tr("aloneText")}</span>`
    : mine && lose.length === 1 ? `<b>${tr("drink")}</b><span>${tr("slowest")}</span>`
    : `<b>${lose.map((r) => esc(r.n)).join(tr("comma"))}</b><span>${lose.length > 1 ? tr("drinkMany") : tr("drink")}</span>`;
  const mates = lose.filter((r) => pairOf(r.n)).map((r) => mateOf(r.n)).filter((n) => !lose.some((r) => r.n === n)); // only the pair itself sees this
  box.innerHTML = head + (mates.length ? `<span>${mates[0] === name ? tr("alsoYou") : tr("alsoMate", esc(mates[0]))}</span>` : "") + `${lose.length ? `<p class="deal">${say("TASK", live.key)}</p>` : ""}` + (mine && kingOf(name) ? `<button class="big alt" id="kingNow">${tr("king")}</button>` : "") + `<ol>${rows.map((r) => `<li><span>${esc(r.n)}</span><span>${r.ms === undefined ? tr("never") : sec(r.ms)}</span></li>`).join("")}</ol>${zz.length ? `<small>${tr("away", zz.join(tr("comma")))}</small>` : ""}<button class="big" id="cont">${tr("go")}</button>`;
  $("cont").onclick = closeRound; if ($("kingNow")) $("kingNow").onclick = () => { const k = "f:" + live.key + "|" + name; closeRound(); useKing("drink", k); };
}
function closeRound() { bank(live); live = null; $("ringing").hidden = true; draw(); }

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
function loadClips() { for (const f of [...FILES, "tingting"]) if (!clips[f]) fetch(`snd/${f}.mp3?v=2`).then((r) => r.arrayBuffer()).then((b) => AC.decodeAudioData(b)).then((b) => { clips[f] = b; }).catch(() => {}); }
const SOUNDS = [ // only a fallback if a clip did not load
  [0.8, (t) => { for (let i = 0; i < 2; i++) { tone("sawtooth", 620, t + i * 0.26, 0.17, 0.6, 330); tone("square", 1240, t + i * 0.26, 0.17, 0.2, 660); } }],
];
function startSound(key) {
  const x = rng(key)(), n = 0; let f = FILES[(x * FILES.length) | 0]; if (f === "carmit" && lang === "zh" && clips.tingting) f = "tingting";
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
const pace = () => S.al.min + "-" + S.al.max; // shared by the whole table
function draw() {
  cardEls.forEach((el, i) => { const g = !!S.deck.open[i]; el.classList.toggle("gone", g); el.disabled = g; });
  const left = 52 - Object.keys(S.deck.open).length, on = alarmOn();
  $("count").textContent = left ? (left === 1 ? tr("left1") : tr("left", left)) : tr("empty"); { const top = Math.max(0, ...seats().map(finesOf)); $("coffee").hidden = !!left || !top; $("coffee").textContent = tr("coffee", seats().filter((n) => finesOf(n) === top).join(tr("comma"))); }
  $("bFine").hidden = !joined || !ref || !left || isScreen;
  for (const [id, p] of peers) if (Date.now() - p.at > 15 * 60e3) peers.delete(id);
  const list = [...peers.values()].filter((p) => !p.screen); if (joined && !isScreen) list.unshift({ name, at: Date.now() });
  $("players").innerHTML = list.map((p) => { const f = finesOf(p.name); return `<li class="${awake(p) ? "" : "zz"}">${esc(p.name)}${f ? `<b aria-label="${tr("burnt", f)}">${f}</b>` : ""}</li>`; }).join("");
  $("table").classList.toggle("on", on);
  const off = joined && !(document.body.dataset.link > 0);
  $("alarmText").textContent = tr(on ? "alOn" : stopped() ? "alOff" : "alWait");
  $("toggle").textContent = tr(on ? "alStop" : "alStart"); $("toggle").disabled = !ref;
  drawGame(off, left);
  document.querySelectorAll("#pace button").forEach((b) => b.setAttribute("aria-checked", b.dataset.p === pace()));
}
function setAlarm(on, min = S.al.min, max = S.al.max) { S.al = { t: now(), on, seed: uid(), start: now(), min, max }; cursor = null; }
$("pace").onclick = (e) => { const p = e.target.dataset.p; if (!p || !ref || p === pace()) return; const [min, max] = p.split("-").map(Number); if (alarmOn()) setAlarm(true, min, max); else S.al = { ...S.al, t: now(), on: false, fresh: !stopped(), min, max }; pushState(); draw(); };
$("toggle").onclick = () => { setAlarm(!alarmOn()); pushState(); draw(); };
$("bFine").onclick = pickFine;
$("bSet").onclick = () => $("dSet").showModal();

/* ---------- turns, kept cards and everything that is on right now ---------- */
const here = (n) => (n === name && !isScreen) || [...peers.values()].some((p) => p.name === n && !p.screen && awake(p));
const seats = () => Object.keys(S.seats).sort((a, b) => S.seats[a] - S.seats[b] || (a < b ? -1 : 1));
const turnName = () => S.turn.n || seats()[0] || "";
function nextName(n) { const s = seats(), i = s.indexOf(n); for (let k = 1; k <= s.length; k++) { const x = s[(i + k) % s.length]; if (here(x)) return x; } return n; }
const kingOf = (n) => Object.keys(S.fx).find((k) => k.startsWith("h:") && S.fx[k].n === n && S.fx[k].r === "K" && !S.fx[k].used);
const mateOf = (n) => { const l = S.fx.link; return !l || l.end ? "" : l.a === n ? l.b : l.b === n ? l.a : ""; };
const pairOf = (n) => mateOf(n) && (n === name || mateOf(n) === name);
function setFx(k, v) { S.fx[k] = { t: now(), ...v }; }
function myTurn() { if (navigator.vibrate) navigator.vibrate([80, 60, 80]); }
let noteT = 0;
function showNote(text, to) {
  const mine = to === name; $("note").innerHTML = `<b>${esc(text)}</b>`; $("note").className = mine ? "me" : ""; $("note").hidden = false;
  clearTimeout(noteT); noteT = setTimeout(() => ($("note").hidden = true), mine ? 12000 : 5000);
}
$("note").onclick = () => ($("note").hidden = true);
const tell = (to, key, ...args) => { showNote(tr(key, ...args), to); net.send({ k: "note", id: me, key, args, to }); }; // each phone writes it in its own language
function gotFx(k, v) {
  if (k.startsWith("f:") && joined && !v.q && !v.end && now() - v.t < 15000) return live ? undefined : showFine(k);
  if (k === fineOn && v.end) { $("fine").hidden = true; fineOn = ""; }
  // someone put something on me and I hold a king: offer it, nobody has to remember
  if (!joined || now() - v.t > 8000 || v.end || v.by === name || !kingOf(name)) return;
  if (k === "link" && v.b === name) setTimeout(function ask() { live ? setTimeout(ask, 1000) : useKing("link"); }, 1500);
}
let onPick = null;
function openPick(title, text, cb, all) {
  document.querySelectorAll("dialog[open]").forEach((d) => d.close());
  $("pTitle").textContent = title; $("pText").textContent = text;
  $("pNames").innerHTML = seats().filter((n) => (all || n !== name) && (here(n) || !all)).map((n) => `<button data-n="${esc(n)}">${esc(n)}</button>`).join("") || `<p>${tr("nobody")}</p>`;
  onPick = (n) => { $("dPick").close(); cb(n); };
  $("dPick").showModal();
}
$("pNames").onclick = (e) => { const b = e.target.closest("button"); if (b) onPick(b.dataset.n); };
function pickPair() {
  openPick(tr("pairQ"), tr("pairText"), (n) => { owe = ""; setFx("link", { a: name, b: n, by: name }); pushState(); draw(); net.send({ k: "note", id: me, key: "pairNote", args: [name], to: n, only: 1 }); });
}
function useKing(why, fine) {
  const k = kingOf(name); if (!k) return;
  if (why === "drink" && !fine) fine = Object.keys(S.fx).filter((q) => q.startsWith("f:") && S.fx[q].n === name && !S.fx[q].end && now() - S.fx[q].t < 180e3).sort((a, b) => S.fx[b].t - S.fx[a].t)[0]; // used from the hand: it passes on the last fine
  openPick(tr("king"), tr(why === "link" ? "kingLink" : "kingDrink"), (n) => {
    setFx(k, { ...S.fx[k], t: now(), used: 1 });
    if (why === "link") setFx("link", { ...S.fx.link, t: now(), b: n, by: name });
    if (fine) { for (const q in S.fx) if (q.startsWith(fine + "|")) setFx(q, { ...S.fx[q], t: now(), end: 1 }); setFx(fine, { n, by: name, g: "" }); pushState(); draw(); return showFine(fine); }
    pushState(); draw(); tell(n, "kingNote", name, n); // everyone sees it being used
  });
}
$("pending").onclick = () => owe && pickPair();
$("skip").onclick = () => { S.turn = { t: now(), n: nextName(turnName()) }; pushState(); draw(); };
$("fx").onclick = (e) => { const b = e.target.closest("button"); if (b) { setFx(b.dataset.k, { ...S.fx[b.dataset.k], t: now(), end: 1 }); pushState(); draw(); } };
$("hand").onclick = (e) => {
  const b = e.target.closest("button"); if (!b) return; const k = b.dataset.k;
  if (S.fx[k].r === "K") return useKing("drink");
  if (b.dataset.sure) { setFx(k, { ...S.fx[k], t: now(), used: 1 }); pushState(); draw(); showNote(tr("thumbNow"), name); }
  else { b.dataset.sure = 1; b.lastElementChild.textContent = tr("sure"); setTimeout(draw, 4000, true); }
};
let handKey = "";
function drawGame(off, left) {
  const t = turnName(), mine = t === name && !isScreen && joined;
  $("turn").textContent = !joined ? "" : off || !ref ? tr("connecting") : !left ? tr("over") : mine ? tr("yourTurn") : t ? tr("turnOf", t) : "";
  document.body.classList.toggle("mine", mine && !!ref);
  const gone = joined && ref && t && !here(t); $("skip").hidden = !gone; $("skip").textContent = tr("skip", t);
  $("again").hidden = !joined || !!left; $("bShuffle").hidden = !left;
  $("pending").hidden = !owe || !left; $("pending").textContent = tr("pickPair");
  const F = S.fx, on = (k) => F[k] && !F[k].end, li = [];
  if (on("link") && mateOf(name)) li.push(["", tr("fxPair"), tr("fxWith", mateOf(name))]);
  if (on("yn")) li.push(["yn", tr("fxWords"), F.yn.i === undefined ? "" : dealt(RULES[3], F.yn.i)]);
  if (on("q")) li.push(F.q.n === name ? ["q", tr("fxQ"), tr("fxQme")] : ["q", F.q.n + ":", tr("fxQthem")]);
  if (on("nh:" + name) && !mine) li.push(["", tr("fxHands"), tr("fxHandsT")]);
  $("fx").innerHTML = li.map(([k, a, b]) => `<li><span><b>${esc(a)}</b> ${esc(b)}</span>${k ? `<button data-k="${k}" aria-label="${tr("ended", esc(a))}"><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M5 5l10 10M15 5L5 15"/></svg></button>` : ""}</li>`).join("");
  const mineK = Object.keys(F).filter((k) => k.startsWith("h:") && F[k].n === name && !F[k].used), key = mineK.join();
  if (key !== handKey || !$("hand").querySelector("[data-sure]") || arguments[2]) $("hand").innerHTML = mineK.map((k) => `<button data-k="${k}"><i>${F[k].r}</i><span>${F[k].r === "K" ? tr("haveK") : tr("haveJ")}</span></button>`).join("");
  handKey = key;
}
$("bRules").onclick = () => $("dRules").showModal();
$("bShuffle").onclick = $("again").onclick = () => { $("dSet").close(); $("dShuffle").showModal(); };
$("doShuffle").onclick = () => { 
  const t = now(), first = nextName(turnName());
  S.deck = { id: uid(), t, open: {} }; S.fx = {}; owe = ""; later = null; closeCard(); $("fine").hidden = true;
  for (const n in S.seats) if (!here(n)) delete S.seats[n]; // whoever left does not get a turn; coming back sits them down again
  S.turn = { t, n: S.seats[first] ? first : "" };
  S.al = { t, on: false, fresh: true, seed: "", start: 0, min: S.al.min, max: S.al.max }; cursor = null; // alarms start again with the first card
  deal(); pushState(); draw(); $("dShuffle").close(); tell("", "newNote"); };
document.querySelectorAll("dialog").forEach((d) => d.addEventListener("click", (e) => { if (e.target === d || e.target.closest(".x")) d.close(); }));

const base = location.origin + location.pathname.replace(/index\.html$/, "");
$("bInvite").onclick = () => {
  const url = base + "#" + code, q = qrcode(0, "M"); q.addData(url); q.make();
  $("qr").innerHTML = q.createSvgTag({ cellSize: 6, margin: 0, scalable: true }).replace(/fill="white"/g, 'fill="#fff"').replace(/fill="black"/g, 'fill="#0b0b0f"');
  $("dCode").textContent = code; $("dScan").innerHTML = tr("scan", `<bdi dir="ltr">${esc(base.replace(/^https?:\/\//, "").replace(/\/$/, ""))}</bdi>`); $("share").textContent = tr("share"); $("dInvite").showModal();
};
$("share").onclick = async () => {
  const url = base + "#" + code;
  try { if (navigator.share && matchMedia("(pointer:coarse)").matches) return await navigator.share({ title: tr("title"), url }); await navigator.clipboard.writeText(url); $("share").textContent = tr("copied"); } catch (e) {}
};

/* ---------- joining ---------- */
const hashCode = () => (/^#(\d{4})$/.exec(location.hash) || [])[1] || "";
$("name").value = store("ringName") || ""; $("code").value = hashCode();
const goText = () => { $("go").textContent = $("code").value ? tr("enterTable") : tr("openTable"); $("name").required = !$("screen").checked; }; goText();
$("code").oninput = $("screen").onchange = goText;
addEventListener("hashchange", () => { if (joined && hashCode() !== code) location.reload(); else if (!joined) { $("code").value = hashCode(); goText(); } });
$("join").onsubmit = (e) => {
  e.preventDefault(); if (joined) return;
  isScreen = $("screen").checked; name = $("name").value.trim() || (isScreen ? tr("screenName") : ""); if (!name) return $("name").focus();
  if (!isScreen) store("ringName", name); else me += "s";
  code = $("code").value || String((Math.random() * 9000 + 1000) | 0);
  joined = true; history.replaceState(null, "", "#" + code);
  unlock(); loadClips(); keepAwake(); for (const k of [...Object.keys(LOOK), "KK", "alarm", "draw"]) new Image().src = `img/${k}.webp`; deal(); $("join").hidden = true;
  draw(); connect();
};
layout(); deal(); setLang(lang);
requestAnimationFrame(() => requestAnimationFrame(() => document.body.classList.remove("pre")));
}

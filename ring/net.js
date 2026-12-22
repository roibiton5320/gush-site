// Realtime without our own server: every phone talks through two free public relays at once,
// so one of them can fail. Messages are encrypted with a key made from the table code.
const RELAYS = ["wss://broker.hivemq.com:8884/mqtt", "wss://broker.emqx.io:8084/mqtt"];

async function openNet(code, onMsg, onLink) {
  const enc = new TextEncoder(), dec = new TextDecoder();
  const sha = (s) => crypto.subtle.digest("SHA-256", enc.encode(s));
  const key = await crypto.subtle.importKey("raw", await sha("gush-ring-key:" + code), "AES-GCM", false, ["encrypt", "decrypt"]);
  const hex = [...new Uint8Array(await sha("gush-ring-topic:" + code))].map((b) => b.toString(16).padStart(2, "0")).join("");
  const topic = "gr/" + hex.slice(0, 28), seen = new Set();
  const up = new Set();

  const clients = RELAYS.map((url) => {
    const c = mqtt.connect(url, { connectTimeout: 8000, reconnectPeriod: 2000, keepalive: 20, clean: true });
    c.on("connect", () => c.subscribe([topic, topic + "/s"], { qos: 1 }, () => { up.add(url); onLink(up.size, true); }));
    c.on("close", () => { if (up.delete(url)) onLink(up.size, false); });
    c.on("error", () => {});
    c.on("message", async (_t, buf) => {
      try {
        const b = new Uint8Array(buf);
        const m = JSON.parse(dec.decode(await crypto.subtle.decrypt({ name: "AES-GCM", iv: b.slice(0, 12) }, key, b.slice(12))));
        if (seen.has(m.m)) return;
        seen.add(m.m); if (seen.size > 3000) seen.delete(seen.values().next().value);
        onMsg(m);
      } catch (e) { /* not ours */ }
    });
    return c;
  });

  return {
    async send(m, { keep = false } = {}) {
      m.m = Math.random().toString(36).slice(2, 12); seen.add(m.m);
      const iv = crypto.getRandomValues(new Uint8Array(12));
      const body = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, enc.encode(JSON.stringify(m))));
      const out = new Uint8Array(12 + body.length); out.set(iv); out.set(body, 12);
      for (const c of clients) if (c.connected) c.publish(keep ? topic + "/s" : topic, out, { qos: 1, retain: keep });
    },
    wake() { for (const c of clients) if (!c.connected) c.reconnect(); },
  };
}

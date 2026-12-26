/* ต่อผู้เล่นเข้าหา DM: แท็บในเครื่องเดียวกันใช้ BroadcastChannel ต่างเครื่องใช้ WebRTC ผ่าน PeerJS */
(function () {
"use strict";
const PRE = "poedto-v1-", q = new URLSearchParams(location.search);
const peerOpts = () => { const s = q.get("signal"); if (!s) return { debug: 0 }; const u = new URL(s); return { host: u.hostname, port: +u.port || (u.protocol === "https:" ? 443 : 80), path: u.pathname, secure: u.protocol === "https:", debug: 0 }; };
const code = () => { const a = "abcdefghjkmnpqrstuvwxyz23456789"; return Array.from(crypto.getRandomValues(new Uint8Array(6)), b => a[b % a.length]).join(""); };

const dec = s => { try { return typeof s === "string" && s.length < 8e6 ? JSON.parse(s) : null; } catch { return null; } };
function host(room, on) {
  const links = new Map(); let peer = null, dead = false, tries = 0;
  const add = (id, send, close) => { const l = { id, pid: "", send, close, sent: new Set() }; links.set(id, l); return l; };
  const got = (id, m) => { const l = links.get(id); if (l && m && typeof m === "object") on.message(l, m); };
  const gone = id => { const l = links.get(id); if (l) { links.delete(id); on.leave(l); } };
  let bc = null; try { bc = new BroadcastChannel(PRE + room); } catch { }
  if (bc) bc.onmessage = e => { const m = e.data || {}; if (m.to !== "host") return; const id = "tab:" + m.from; if (!links.has(id)) add(id, x => bc.postMessage({ to: m.from, m: x }), () => { }); if (m.bye) return gone(id); if (m.ping) return bc.postMessage({ to: m.from, m: { t: "pong" } }); got(id, m.m); };
  const start = () => {
    if (dead) return; if (!window.Peer) { on.status("local"); return; }
    peer = new Peer(PRE + room, peerOpts());
    peer.on("open", () => { tries = 0; on.status("open"); });
    peer.on("connection", c => { c.on("open", () => add(c.connectionId, m => { try { c.send(JSON.stringify(m)); } catch { } }, () => c.close())); c.on("data", m => got(c.connectionId, dec(m))); c.on("close", () => gone(c.connectionId)); c.on("error", () => gone(c.connectionId)); c.on("iceStateChanged", s => { if (s === "failed" || s === "closed") { gone(c.connectionId); c.close(); } }); });
    peer.on("disconnected", () => { if (!dead) { on.status("retry"); setTimeout(() => { if (!dead && peer && !peer.destroyed) try { peer.reconnect(); } catch { } }, 2000); } });
    peer.on("error", e => { if (dead) return; if (["unavailable-id", "network", "server-error", "socket-error", "socket-closed"].includes(e.type)) { on.status(e.type === "unavailable-id" ? "wait" : "offline"); const p = peer; setTimeout(() => { if (dead || p !== peer) return; if (e.type === "unavailable-id" || p.destroyed) { p.destroy(); start(); } }, Math.min(15000, 2500 * ++tries)); } else if (e.type === "browser-incompatible") on.status("local"); });
  };
  start();
  return { links, close() { dead = true; if (bc) { bc.postMessage({ to: "*", m: { t: "closed" } }); bc.close(); } for (const l of links.values()) l.send({ t: "closed" }); setTimeout(() => peer && peer.destroy(), 200); } };
}

function join(room, on) {
  let peer = null, conn = null, dead = false, via = "", timer = 0, tries = 0; const me = Math.random().toString(36).slice(2); let bc = null; try { bc = new BroadcastChannel(PRE + room); } catch { }
  const up = v => { via = v; tries = 0; clearTimeout(timer); on.status("open"); };
  if (bc) { bc.onmessage = e => { const d = e.data || {}; if (d.to !== me && d.to !== "*") return; if (d.m.t === "pong") { if (!via) up("tab"); return; } if (via === "tab") on.message(d.m); }; bc.postMessage({ to: "host", from: me, ping: 1 }); addEventListener("pagehide", () => via === "tab" && bc.postMessage({ to: "host", from: me, bye: 1 })); }
  const again = why => { if (dead || via === "tab") return; via = ""; on.status(why); clearTimeout(timer); timer = setTimeout(dial, Math.min(8000, 1500 + 1000 * tries++)); };
  const dial = () => {
    if (dead || via) return; if (!window.Peer) return on.status("offline"); if (peer) peer.destroy(); const p = peer = new Peer(peerOpts()); let opened = false;
    p.on("open", () => { if (dead || via || p !== peer) return; conn = p.connect(PRE + room, { reliable: true }); const c = conn; const t = setTimeout(() => { if (!opened) again("blocked"); }, 15000); c.on("open", () => { opened = true; clearTimeout(t); up("rtc"); }); c.on("data", m => { m = dec(m); if (m) on.message(m); }); c.on("close", () => { clearTimeout(t); if (p === peer) again("lost"); }); c.on("iceStateChanged", s => { if (s === "failed" && p === peer) again(opened ? "lost" : "blocked"); }); });
    p.on("error", e => { if (p !== peer) return; if (e.type === "peer-unavailable") again("noroom"); else if (via !== "rtc") again("offline"); });
  };
  timer = setTimeout(dial, bc ? 500 : 0);
  return { send(m) { if (via === "tab") bc.postMessage({ to: "host", from: me, m }); else if (via === "rtc" && conn && conn.open) conn.send(JSON.stringify(m)); else return false; return true; }, close() { dead = true; clearTimeout(timer); if (via === "tab") bc.postMessage({ to: "host", from: me, bye: 1 }); if (bc) bc.close(); if (peer) peer.destroy(); } };
}
window.Net = { host, join, code };
})();

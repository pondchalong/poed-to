(function () {
"use strict";
const E = window.Engine, D = window.Draw, $app = document.getElementById("app");
const TH = { play: "เล่น" };
/* ---------- ตัวช่วยสร้างหน้า ---------- */
function h(tag, a, ...kids) {
  const [t, ...cls] = tag.split("."), e = document.createElement(t || "div"); if (cls.length) e.className = cls.join(" ");
  for (const k in a || {}) { const v = a[k]; if (v === undefined || v === null || v === false) continue; if (k.startsWith("on")) e.addEventListener(k.slice(2), v); else if (k === "cls") e.className += " " + v; else if (k in e && k !== "list" && k !== "style") e[k] = v; else e.setAttribute(k, v === true ? "" : v); }
  for (const k of kids.flat(9)) if (k !== null && k !== undefined && k !== false) e.append(k); return e;
}
const btn = (text, fn, cls = "", more = {}) => h("button", { type: "button", cls, onclick: fn, ...more }, text);
const field = (label, el) => h("label.f", {}, label, el);
const onEnter = e => { if (e.key === "Enter" && !e.isComposing) { e.preventDefault(); e.target.blur(); } };
const text = (v, fn, more = {}) => h("input", { type: "text", value: v ?? "", onchange: e => fn(e.target.value), onkeydown: onEnter, ...more });
const num = (v, fn, more = {}) => h("input", { type: "number", value: v ?? 0, inputMode: "numeric", onchange: e => fn(Number(e.target.value) || 0), onkeydown: onEnter, ...more });
const area = (v, fn, more = {}) => h("textarea", { value: v ?? "", onchange: e => fn(e.target.value), ...more });
const pick = (v, opts, fn, more = {}) => { const s = h("select", { onchange: e => fn(e.target.value), ...more }, (Array.isArray(opts) ? opts : Object.entries(opts)).map(([k, t]) => h("option", { value: k }, t))); s.value = v; return s; };
const check = (label, v, fn) => h("label.c", {}, h("input", { type: "checkbox", checked: !!v, onchange: e => fn(e.target.checked) }), h("span", {}, label));
const pic = (o, size) => { const p = D.portrait(o.art || "villager", o.color || "#667788", size * 2, D.image(o.img, A.assets[o.img])), c = h("canvas.pic", { width: size * 2, height: size * 2, style: `width:${size}px;height:${size}px` }); c.getContext("2d").drawImage(p, 0, 0); return c; };
const fold = (key, title, body, open) => { const on = A.open[key] ?? !!open; return h("details.d", { open: on, ontoggle: e => { if (e.target !== e.currentTarget) return; const was = A.open[key] ?? !!open; A.open[key] = e.target.open; if (e.target.open && !was) render(); } }, h("summary", {}, title), on ? body() : null); };
function toast(t, good) { document.querySelectorAll(".toast").forEach(x => x.remove()); const e = h("div.toast", { cls: good ? "good" : "", role: "status" }, t); document.body.append(e); setTimeout(() => e.remove(), 3200); }
async function copy(t, done) { try { await navigator.clipboard.writeText(t); } catch { const a = h("textarea", { value: t, style: "position:fixed;opacity:0" }); document.body.append(a); a.select(); document.execCommand("copy"); a.remove(); } toast(done || "คัดลอกแล้ว", true); }
const save = (name, data) => { const a = h("a", { href: URL.createObjectURL(new Blob([data], { type: "application/json" })), download: name }); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); };
const openFile = (accept, fn) => { const i = h("input", { type: "file", accept, style: "display:none", onchange: () => { if (i.files[0]) fn(i.files[0]); i.remove(); } }); document.body.append(i); i.click(); };

/* ---------- เก็บข้อมูลในเครื่อง ---------- */
const DB = (() => {
  const mem = new Map(); let p = null;
  const open = () => p || (p = new Promise(ok => { try { const r = indexedDB.open("poedto", 1); r.onupgradeneeded = () => r.result.createObjectStore("kv"); r.onsuccess = () => ok(r.result); r.onerror = () => ok(null); r.onblocked = () => ok(null); } catch { ok(null); } }));
  const tx = async (mode, f) => { const d = await open(); if (!d) return undefined; return new Promise((ok, no) => { const t = d.transaction("kv", mode), r = f(t.objectStore("kv")); t.oncomplete = () => ok(r.result); t.onerror = t.onabort = () => no(t.error); }); };
  return { async get(k) { return mem.get(k) ?? await tx("readonly", s => s.get(k)).catch(() => undefined); }, async set(k, v) { if (!await open()) { mem.set(k, v); return; } try { await tx("readwrite", s => s.put(v, k)); } catch { toast("พื้นที่เก็บข้อมูลเต็ม บันทึกเป็นไฟล์ไว้ก่อน"); } }, async del(k) { mem.delete(k); await tx("readwrite", s => s.delete(k)).catch(() => { }); }, async keys() { return [...mem.keys(), ...(await tx("readonly", s => s.getAllKeys()).catch(() => []) || [])]; }, memory: async () => !await open() };
})();
const box = { get(k, s = "localStorage") { try { return window[s].getItem("poedto." + k) || ""; } catch { return ""; } }, set(k, v, s = "localStorage") { try { window[s].setItem("poedto." + k, v); } catch { } } };

/* ---------- สถานะของแอป ---------- */
const blank = () => ({ mode: "home", camp: null, S: null, assets: {}, mapId: "", sel: null, cell: null, tool: "select", brush: { l: "g", c: "." }, spawn: null, cam: { x: 0, y: 0, z: 0 }, tab: "", room: "", net: null, status: "", undo: [], open: {}, view: null, act: null, talk: "", focus: "", pick: null, adv: 0, draft: {}, sceneSeen: 0, dialog: null, asPlayer: false });
let A = blank();
const doc = () => A.mode === "edit" ? A.camp : A.S, dmMode = () => A.mode === "dm" || A.mode === "edit";
const curMap = () => { const d = doc(); return d ? E.mapById(d, A.mapId) || d.maps[0] : null; };
let forced = null; /* บางที่ (เช่นหน้าพรีวิว) เปลี่ยน # ไม่ได้ */
const go = hash => { if (hash === "#") hash = ""; let ok = false; try { if (location.hash === hash) return route(); location.hash = hash; ok = location.hash === hash; } catch { } if (!ok) { forced = hash; route(); } };
let saveT = 0;
const persist = () => { clearTimeout(saveT); saveT = setTimeout(flush, 400); };
async function flush() { clearTimeout(saveT); if (A.mode === "edit" && A.camp) await DB.set("camp:" + A.camp.id, { ...A.camp, assets: A.assets, at: Date.now() }); if (A.mode === "dm" && A.S) await DB.set("live:" + A.S.id, { S: A.S, assets: A.assets, room: A.room, at: Date.now() }); }
addEventListener("pagehide", flush); document.addEventListener("visibilitychange", () => document.hidden && flush());
function pushUndo() { A.undo.push(JSON.stringify(doc())); if (A.undo.length > 50) A.undo.shift(); }
function cmd(c, o = {}) {
  const d = doc(), before = o.noUndo ? null : JSON.stringify(d), r = E.apply(d, o.actor || { dm: true }, c); if (r.bug) console.error(r.bug);
  if (r.err) { if (o.link) o.link.send({ t: "err", text: r.err }); else toast(r.err); render(); return false; }
  if (before && JSON.stringify(d) !== before) { A.undo.push(before); if (A.undo.length > 50) A.undo.shift(); }
  playFx(r.fx); broadcast(r.fx); persist(); render(); return true;
}
function undo() { const s = A.undo.pop(); if (!s) return toast("ไม่มีอะไรให้ย้อน"); const cur = doc(), d = JSON.parse(s); if (cur.players) { d.players = cur.players; for (const k in d.players) if (!d.heroes.some(x => x.id === d.players[k].heroId)) d.players[k].heroId = ""; } if (A.mode === "edit") A.camp = d; else A.S = d; if (!E.mapById(d, A.mapId)) A.mapId = d.maps[0].id; broadcast([]); persist(); render(); toast("ย้อนแล้วหนึ่งขั้น", true); }

/* ---------- ห้องฝั่ง DM ---------- */
function broadcast(fx = []) {
  if (A.mode !== "dm" || !A.net) return;
  for (const l of A.net.links.values()) if (l.pid) {
    const v = E.view(A.S, l.pid), s = JSON.stringify(v), need = new Set([v.map.bg, ...v.map.tokens.map(t => t.img), ...v.party.map(p => p.img)]);
    for (const id of need) if (id && A.assets[id] && !l.sent.has(id)) { l.sent.add(id); l.send({ t: "asset", id, data: A.assets[id] }); }
    if (s !== l.last) { l.last = s; l.send({ t: "view", v }); } const f = E.fxFor(A.S, l.pid, fx); if (f.length) l.send({ t: "fx", fx: f });
  }
}
function openRoom() {
  if (A.net) A.net.close();
  for (const k in A.S.players) A.S.players[k].on = false;
  A.net = Net.host(A.room, {
    status(s) { A.status = s; render(); },
    message(l, m) {
      if (m.t === "hello") { if (typeof m.pid !== "string" || !/^[\w-]{12,60}$/.test(m.pid) || (!A.S.players[m.pid] && Object.keys(A.S.players).length >= 40)) return; l.pid = m.pid; const p = A.S.players[m.pid] || (A.S.players[m.pid] = { name: "", heroId: "" }), was = p.on; p.name = String(m.name || "ผู้เล่น").slice(0, 30); p.on = true; l.last = ""; l.sent.clear(); if (!was) toast(p.name + " เข้าห้องแล้ว", true); broadcast(); persist(); render(); }
      else if (m.t === "cmd" && l.pid) cmd(m.cmd, { actor: { pid: l.pid }, link: l });
    },
    leave(l) { if (!l.pid || !A.S) return; if ([...A.net.links.values()].some(x => x.pid === l.pid)) return; const p = A.S.players[l.pid]; if (p) { p.on = false; toast(p.name + " หลุดจากห้อง"); } broadcast(); render(); }
  });
}
const link = () => location.href.split("#")[0] + "#join=" + A.room, notHosted = () => !/^https?:$/.test(location.protocol) || window.top !== window || /^(localhost|127\.|\[::1)/.test(location.hostname);

/* ---------- เข้าออกหน้า ---------- */
async function route() {
  await flush(); if (A.net) { const n = A.net; A.net = null; n.close(); } closeDialog(); D.forget(); A = blank();
  const m = /^#(edit|dm|join)=([\w-]+)$/.exec(forced ?? location.hash); forced = null;
  if (m && m[1] === "join") return joinRoom(m[2]);
  if (m && m[1] === "edit") { const c = await DB.get("camp:" + m[2]); if (c) { const n = E.normalize(c).camp; Object.assign(A, { mode: "edit", assets: n.assets, camp: n, tab: "map" }); A.mapId = n.maps[0].id; delete n.assets; } }
  if (m && m[1] === "dm") { const L = await DB.get("live:" + m[2]); if (L) { Object.assign(A, { mode: "dm", S: L.S, assets: L.assets || {}, room: L.room, tab: "table" }); A.mapId = L.S.mapId; openRoom(); } }
  if (A.mode === "home" && location.hash) try { history.replaceState(null, "", location.pathname + location.search); } catch { }
  A.fit = true; mount();
}
async function newCamp(raw, opt = {}) { const { camp, warnings } = E.normalize({ ...raw, id: opt.keep ? raw.id : E.uid("c") }); await DB.set("camp:" + camp.id, { ...camp, at: Date.now() }); return { camp, warnings }; }
async function startLive(id) { const c = await DB.get("camp:" + id); if (!c) return; const n = E.normalize(c).camp, S = E.startSession(n); await DB.set("live:" + id, { S, assets: n.assets, room: Net.code(), at: Date.now() }); go("#dm=" + id); }
function joinRoom(room) {
  A.mode = "player"; A.room = room; A.tab = "log"; let pid = box.get("pid", "sessionStorage"); if (!pid) { pid = E.uid("p") + Math.random().toString(36).slice(2, 14).padEnd(12, "0"); box.set("pid", pid, "sessionStorage"); }
  A.sceneSeen = +box.get("scene." + room, "sessionStorage") || 0; A.pid = pid; A.name = box.get("name"); mount(); if (!A.name) return askName(connect); connect();
  function connect() { const me = A; A.net = Net.join(room, { status(s) { if (A !== me) return; A.status = s; if (s === "open") { A.net.send({ t: "hello", pid, name: A.name }); } render(); }, message(m) { if (A !== me) return; if (m.t === "view") { const first = !A.view, map = A.view && A.view.map.id; A.view = m.v; if (first || map !== m.v.map.id) { A.fit = true; A.focus = ""; A.talk = ""; A.pos = new Map(); } render(); } if (m.t === "fx") playFx(m.fx); if (m.t === "err") toast(m.text); if (m.t === "asset" && E.okAsset(m.data)) { A.assets[m.id] = m.data; render(); } if (m.t === "closed") { A.status = "closed"; render(); } } }); }
}
const send = c => { if (!A.net || !A.net.send({ t: "cmd", cmd: c })) toast("ยังต่อห้องไม่ติด รอสักครู่"); };

/* ---------- ระบบวาดซ้ำ: ไม่แตะช่องที่กำลังพิมพ์ ---------- */
let R = [], down = false, dirty = false, raf = 0;
function render() { if (raf) return; raf = requestAnimationFrame(() => { raf = 0; paintAll(); }); if (document.hidden) { cancelAnimationFrame(raf); raf = 0; } }
document.addEventListener("visibilitychange", () => !document.hidden && render());
addEventListener("pointerdown", () => { down = true; }, true); for (const n of ["pointerup", "pointercancel"]) addEventListener(n, () => { down = false; if (dirty) setTimeout(render, 30); }, true);
addEventListener("focusout", () => { if (dirty) setTimeout(render, 30); });
const typing = el => { const a = document.activeElement; return a && el.contains(a) && (a.tagName === "TEXTAREA" || (a.tagName === "INPUT" && !["checkbox", "range", "color"].includes(a.type))); };
function paintAll() {
  if (A.shape !== shapeKey()) return mount(); dirty = false;
  for (const r of R) { if (r.el !== board.el && (typing(r.el) || (down && r.el.matches(":hover, :active")))) { dirty = true; continue; } const top = r.el.scrollTop, end = r.stick && r.end; r.el.replaceChildren(...[r.fn()].flat(9).filter(x => x !== null && x !== undefined && x !== false)); r.el.scrollTop = end ? 1e9 : top; }
  board.draw(); overlays();
}
const shapeKey = () => A.mode + "|" + A.tab + "|" + (A.mode === "player" ? (A.view ? 1 : 0) : "");
const region = (el, fn, stick) => { const r = { el, fn, stick, end: true }; if (stick) { el.addEventListener("scroll", () => { r.end = el.scrollHeight - el.scrollTop - el.clientHeight < 60; }); new ResizeObserver(() => { if (r.end) el.scrollTop = 1e9; }).observe(el); } R.push(r); return el; };
function mount() {
  A.shape = shapeKey(); R = []; const m = A.mode;
  if (m === "home") { $app.replaceChildren(); $app.style.height = "100%"; home(); return; }
  $app.style.height = "100%"; const root = h("div.app", { cls: m === "player" ? "player" : "dm" });
  root.append(region(h("header.top"), m === "player" ? playerTop : dmTop)); if (m !== "player") root.append(region(h("nav.tools", { "aria-label": "เครื่องมือ" }), tools));
  root.append(board.el); const p = h("aside.panel"); root.append(p); p.append(region(h("div.tabs"), tabs)); (m === "player" ? playerPanel : dmPanel)(p); $app.replaceChildren(root); board.size(); paintAll();
}
const tabs = () => (A.mode === "player" ? [["log", "เหตุการณ์"], ["me", "ตัวละครฉัน"], ["party", "กลุ่ม"]] : A.mode === "dm" ? [["table", "โต๊ะ"], ["sel", "ที่เลือก"], ["party", "ผู้เล่น"], ["map", "แผนที่"]] : [["map", "แผนที่"], ["sel", "ที่เลือก"], ["party", "ตัวละคร"], ["camp", "เรื่อง"]]).map(([k, t]) => btn(t, () => { A.tab = k; render(); }, A.tab === k ? "on" : "", { "aria-pressed": A.tab === k }));

/* ---------- หน้าแรก ---------- */
async function home() {
  document.title = "เปิดโต๊ะ"; const keys = (await DB.keys()).filter(k => typeof k === "string"), camps = [], live = new Set(keys.filter(k => k.startsWith("live:")).map(k => k.slice(5))); for (const k of keys) if (k.startsWith("camp:")) { const c = await DB.get(k); if (c) camps.push({ id: c.id, title: c.title, maps: c.maps.length, at: c.at || 0 }); } camps.sort((a, b) => b.at - a.at); if (A.mode !== "home") return;
  let code = ""; const enter = () => { const c = (code.match(/join=([\w-]+)/) || [])[1] || code.trim().toLowerCase(); if (/^[a-z0-9-]{4,20}$/.test(c)) go("#join=" + c); else toast("วางลิงก์หรือรหัสห้องจาก DM"); };
  const trial = async () => { const id = "sample-bell"; if (!await DB.get("camp:" + id)) await newCamp(SAMPLE, { keep: true }); if (live.has(id)) go("#dm=" + id); else startLive(id); };
  const stage = h("div.stage", { "aria-hidden": "true" }), cv = D.mapLayer(E.normalize(E.clone(SAMPLE)).camp.maps[1], false), c = cv.getContext("2d");
  for (const [a, col, x, y] of [["knight", "#3d6ea8", 6, 6], ["rogue", "#8a5aa8", 5, 6], ["mage", "#2f8f9a", 3, 6], ["priest", "#c2842a", 3, 7], ["goblin", "#7d8f3a", 12, 5], ["goblin", "#7d8f3a", 10, 7]]) c.drawImage(D.portrait(a, col, 88), x * 48 + 2, y * 48 + 2, 44, 44);
  D.die(c, 20, 17, 6.5 * 48, 4.6 * 48, 34, .15); cv.style.cssText = "height:86vh;top:7vh;left:0"; stage.append(cv);
  $app.replaceChildren(h("div.home", {}, h("div.side", {},
    h("header", {}, h("h1", {}, "เปิดโต๊ะ"), h("p.lead", {}, "สร้างแผนที่ วางกับดัก เขียนบท NPC แล้วส่งลิงก์ให้เพื่อนเข้ามาเล่น D&D ด้วยกัน")),
    h("div.go", {}, btn(live.has("sample-bell") ? "เล่นตัวอย่าง “ระฆังใต้บ่อ” ต่อ" : "ลองรันตัวอย่าง “ระฆังใต้บ่อ”", trial, "main"), btn("สร้างแคมเปญใหม่", async () => { const { camp } = await newCamp({ title: "แคมเปญใหม่", heroes: SAMPLE.heroes }); go("#edit=" + camp.id); }), btn("ให้ AI ช่วยสร้าง", () => aiDialog())),
    h("form", { onsubmit: e => { e.preventDefault(); enter(); } }, h("label.f", {}, "เป็นผู้เล่น? วางลิงก์หรือรหัสห้อง", h("div.row", {}, h("input", { type: "text", autocomplete: "off", oninput: e => code = e.target.value }), h("button", { type: "submit" }, "เข้าห้อง")))),
    h("section", {}, h("div.row", {}, h("h2.grow", {}, "แคมเปญของฉัน"), btn("เปิดไฟล์", importFile, "bare")), camps.length ? h("div.list", {}, camps.map(c => h("div.it", {}, h("div.grow", {}, h("b", {}, c.title), h("span.small.soft", {}, c.maps + " แผนที่")), live.has(c.id) ? btn("เล่นต่อ", () => go("#dm=" + c.id), "main") : null, btn("แก้ไข", () => go("#edit=" + c.id)), btn("ลบ", () => ask("ลบ “" + c.title + "”?", "แคมเปญและเกมที่เล่นค้างไว้จะหายไปถาวร ถ้าอยากเก็บไว้ ให้บันทึกเป็นไฟล์ก่อน", "ลบแคมเปญ", async () => { await DB.del("camp:" + c.id); await DB.del("live:" + c.id); home(); }), "risk")))) : h("p.soft", {}, "ยังไม่มีแคมเปญ เริ่มจากตัวอย่างก่อนก็ได้")),
    h("p.small.soft", {}, "ข้อมูลเก็บอยู่ในเบราว์เซอร์นี้ ควรบันทึกเป็นไฟล์ไว้ด้วย กฎและตัวเลขบางส่วนอ้างอิง ", h("a", { href: "https://www.dndbeyond.com/srd", target: "_blank", rel: "noopener" }, "SRD 5.2.1"), " ของ Wizards of the Coast LLC ภายใต้สัญญาอนุญาต ", h("a", { href: "https://creativecommons.org/licenses/by/4.0/legalcode", target: "_blank", rel: "noopener" }, "CC BY 4.0"))), stage));
}
const importFile = () => openFile(".json,application/json", async f => bringIn(await f.text()));
async function bringIn(t) { let raw; try { raw = JSON.parse(t.slice(t.indexOf("{"), t.lastIndexOf("}") + 1)); } catch { toast("อ่านไม่ออก ต้องเป็นข้อความ JSON ที่ครบทั้งก้อน"); return false; } const { camp, warnings } = await newCamp(raw); const open = () => { closeDialog(); go("#edit=" + camp.id); }; if (!warnings.length) { open(); toast("นำเข้า “" + camp.title + "” แล้ว", true); return true; } dialog(() => [h("h2", {}, "นำเข้าได้ แต่มีจุดที่ซ่อมให้"), h("ul", {}, warnings.map(w => h("li", {}, w))), h("div.end", {}, btn("เปิดแก้ไข", open, "main"))]); return true; }

/* ---------- กล่องโต้ตอบ ---------- */
let veil = null;
function dialog(fn, o = {}) { closeDialog(); const d = h("div", { cls: o.cls || "dlg", role: "dialog", "aria-modal": "true" }); veil = h("div.veil", { onpointerdown: e => { if (e.target === veil && !o.hold) closeDialog(); } }, d); const re = () => d.replaceChildren(...[fn(re)].flat(9).filter(Boolean)); re(); document.body.append(veil); const f = d.querySelector("input,textarea,button.main"); if (f) f.focus(); return re; }
function closeDialog() { if (veil) veil.remove(); veil = null; }
const ask = (title, body, yes, fn) => dialog(() => [h("h2", {}, title), h("p", {}, body), h("div.end", {}, btn("ยกเลิก", closeDialog), btn(yes, () => { closeDialog(); fn(); }, "main"))]);
function askName(next) { let n = ""; const ok = () => { if (!n.trim()) return toast("ใส่ชื่อก่อน"); A.name = n.trim().slice(0, 30); box.set("name", A.name); closeDialog(); next(); }; dialog(() => [h("h2", {}, "เพื่อนเรียกคุณว่าอะไร"), h("form", { onsubmit: e => { e.preventDefault(); ok(); } }, h("input", { type: "text", maxLength: 30, autocomplete: "nickname", "aria-label": "ชื่อ", oninput: e => n = e.target.value }), h("div.end", {}, h("button.main", { type: "submit" }, "เข้าห้อง")))], { hold: true }); }
function roomDialog() {
  dialog(() => [h("h2", {}, "ชวนเพื่อนเข้าห้อง"), h("div.row", {}, h("input", { type: "text", readOnly: true, value: link(), "aria-label": "ลิงก์ห้อง", onfocus: e => e.target.select() }), btn("คัดลอกลิงก์", () => copy(link(), "คัดลอกลิงก์แล้ว ส่งใน Discord ได้เลย"), "main")),
    notHosted() ? h("p.sec", {}, "ตอนนี้ยังไม่ได้เปิดจากเว็บของคุณ เพื่อนจะเปิดลิงก์นี้ไม่ได้ ต้องนำ index.html ขึ้นเว็บ (เช่น GitHub Pages) แล้วเปิดห้องจากที่นั่น") : h("p.sec.soft", {}, "เปิดหน้านี้ค้างไว้ตลอดเกม ถ้าปิดหรือรีเฟรช ห้องเดิมจะกลับมาเมื่อเปิดใหม่"),
    h("p.soft.gap", {}, "อยากเห็นแบบที่ผู้เล่นเห็น เปิดอีกแท็บแล้วเข้าเป็นผู้เล่นได้"), h("div.end", {}, btn("เปิดแท็บผู้เล่น", () => window.open(link(), "_blank", "noopener")), btn("เริ่มเลย", closeDialog, "main"))]);
}
const AI_FORMAT = () => `ตอบเป็น JSON ก้อนเดียวเท่านั้น ห้ามมีคำอธิบายอื่น โครงสร้าง:
{"title":"","intro":"เปิดเรื่อง 2-3 ประโยค","maps":[{"id":"m1","name":"","floor":".","rows":["####","#..#","####"],"start":{"x":1,"y":1},"fog":true,"notes":"โน้ตให้ DM: เป้าหมาย ความจริง ทางออกถ้าติด","tokens":[],"zones":[]}],"heroes":[]}

แผนที่: rows ทุกแถวต้องยาวเท่ากัน กว้าง 12-40 สูง 10-30 ช่อง หนึ่งตัวอักษรต่อหนึ่งช่อง พิกัด x,y เริ่มที่ 0 จากมุมซ้ายบน floor คือพื้นใต้สิ่งของ ทุกห้องต้องเดินถึงกันได้
พื้น: ${Object.entries(E.GROUND).filter(([k]) => k !== " ").map(([k, v]) => `${k}=${v}`).join(" ")}
สิ่งของ: ${Object.entries(E.OBJ).map(([k, v]) => `${k}=${v[0]}${v[1] ? "(เดินทับไม่ได้)" : ""}`).join(" ")}

tokens: {"id":"t1","kind":"npc"|"enemy","name":"","art":"${E.ARTS.join("|")}","color":"#rrggbb","x":0,"y":0,"max":9,"ac":12,"init":1,"speed":6,"hidden":false,"attacks":[{"name":"","bonus":4,"dmg":"1d6+2","range":1}],"script":{"greet":"คำทักครั้งแรก","fallback":"คำตอบเมื่อถามนอกบท","secret":"โน้ตลับให้ DM","topics":[{"id":"q1","label":"หัวข้อที่ผู้เล่นเห็น","keys":["คำสำคัญสั้นๆ"],"text":"คำตอบ","if":[],"do":[]}]}}  (range และ speed เป็นจำนวนช่อง)

zones: {"id":"z1","name":"ชื่อให้ DM","x":0,"y":0,"w":1,"h":1,"when":"${Object.entries(E.WHEN).map(([k, v]) => k).join("|")}","once":true,"shown":false,"if":[],"do":[]}
when: ${Object.entries(E.WHEN).map(([k, v]) => k + "=" + v).join(", ")}
if: [{"item":"ชื่อของ","is":true},{"flag":"ชื่อเหตุการณ์","is":false}]
do ทำตามลำดับ ใช้ได้เฉพาะ:
{"t":"say","text":""} ทุกคนเห็น | {"t":"tell","text":""} เห็นคนเดียว | {"t":"scene","text":""} เต็มจอ | {"t":"note","text":""} DM เห็น
{"t":"save"|"check","abil":"str|dex|con|int|wis|cha","dc":12,"label":"","who":"self|party|zone","pass":[],"fail":[]}
{"t":"damage"|"heal","dice":"1d6","type":"ไฟ","who":"self|party|zone"} | {"t":"cond","name":"พิษ","who":"self","off":false} | {"t":"give","item":""} | {"t":"flag","name":"","on":true}
{"t":"tile","x":0,"y":0,"o":"d"} เปลี่ยนสิ่งของในช่อง เช่น เปิดประตูลับ | {"t":"show"|"hide","token":"t1"} | {"t":"move","map":"m2","x":1,"y":1,"who":"party"} | {"t":"combat"}

heroes: {"name":"","cls":"","art":"","color":"#rrggbb","max":10,"ac":14,"speed":6,"abil":{"str":10,"dex":10,"con":10,"int":10,"wis":10,"cha":10},"saves":["dex"],"attacks":[],"items":[],"notes":""}`;
function aiDialog() {
  let idea = "", inc = A.mode === "edit", res = ""; const cur = A.camp;
  const prompt = () => (inc && cur ? "ช่วยแก้แคมเปญ D&D นี้ตามคำขอ แล้วส่งกลับมาทั้งก้อนโดยคงส่วนที่ไม่เกี่ยวไว้เหมือนเดิม\n\nคำขอ: " : "ช่วยออกแบบ one-shot D&D 5e ภาษาไทย เลเวล 1 ผู้เล่น 3-5 คน เล่นจบใน 2-3 ชั่วโมง มี 2-3 แผนที่ NPC 2-4 คน กับดักหรือปริศนาอย่างน้อย 3 จุด และทางจบอย่างน้อย 2 แบบ\n\nไอเดีย: ") + (idea.trim() || "คิดให้เลย ขอเรื่องที่ไม่ซ้ำใคร") + "\n\n" + AI_FORMAT() + (inc && cur ? "\n\nแคมเปญปัจจุบัน:\n" + JSON.stringify(cur) : "");
  dialog(() => [h("h2", {}, "ให้ AI ช่วยสร้าง"), h("p.soft.gap", {}, "ใช้ได้กับ Claude หรือ AI ตัวไหนก็ได้ โดยไม่ต้องใส่คีย์"), field(inc ? "อยากให้แก้หรือเพิ่มอะไร" : "ไอเดียคร่าวๆ", h("textarea", { placeholder: inc ? "เพิ่มห้องลับหลังประตูตะวันออก มีกับดักไฟ" : "ปล้นขบวนรถไฟผีกลางทะเลทราย", oninput: e => idea = e.target.value })), btn("คัดลอกคำสั่งให้ AI", () => copy(prompt(), "คัดลอกแล้ว นำไปวางในแชตกับ AI ได้เลย"), "main"),
    h("div.sec", {}, field("วางคำตอบจาก AI ที่นี่", h("textarea", { rows: 5, spellcheck: false, oninput: e => res = e.target.value })), h("p.small.soft", {}, "จะสร้างเป็นแคมเปญใหม่ให้ตรวจก่อน ของเดิมไม่หาย")), h("div.end", {}, btn("ปิด", closeDialog), btn("นำเข้า", () => bringIn(res), "main"))]);
}

/* ---------- แถบบนและเครื่องมือของ DM ---------- */
const DOT = { open: ["ok", "ห้องพร้อม"], wait: ["", "กำลังเปิดห้องเดิม"], retry: ["", "กำลังต่อใหม่"], offline: ["bad", "ต่อระบบจับคู่ไม่ได้"], local: ["bad", "เล่นได้เฉพาะเครื่องนี้"], "": ["", "กำลังเปิดห้อง"] };
function dmTop() {
  const d = doc(), live = A.mode === "dm", on = live ? Object.values(d.players).filter(p => p.on).length : 0; document.title = d.title + " | เปิดโต๊ะ";
  return [btn("ออก", () => go("#"), "bare"), h("span.name", {}, d.title), pick(A.mapId, d.maps.map(m => [m.id, m.name + (live && m.tokens.some(t => t.kind === "hero") ? " (ผู้เล่นอยู่นี่)" : "")]), v => { A.mapId = v; A.sel = A.cell = null; A.fit = true; render(); }, { "aria-label": "แผนที่" }), h("span.grow"),
  btn("ย้อน", undo, "bare", { disabled: !A.undo.length, title: "Ctrl+Z" }),
  live ? [h("label.c", { style: "margin:0;white-space:nowrap", title: "กับดักและพื้นที่ทั้งหมดจะรอให้คุณกดก่อน" }, h("input", { type: "checkbox", checked: d.askAll, onchange: e => cmd({ t: "askall", on: e.target.checked }) }), "ถามฉันก่อนทุกกับดัก"), btn([h("span.dot", { cls: DOT[A.status][0], style: "margin-right:7px" }), A.status === "open" ? "ชวนเพื่อน (" + on + " คนในห้อง)" : DOT[A.status][1]], roomDialog, A.status === "open" ? "main" : "")]
    : [btn("AI", () => aiDialog()), btn("บันทึกไฟล์", () => save(d.title.replace(/[^\p{L}\p{M}\p{N} _-]/gu, "") + ".json", JSON.stringify({ ...d, assets: A.assets }, null, 1))), btn("เปิดห้องเล่น", async () => { await flush(); const id = d.id; if (await DB.get("live:" + id)) dialog(() => [h("h2", {}, "มีเกมที่เล่นค้างไว้"), h("p", {}, "เล่นต่อจะใช้แผนที่ชุดเดิมในเกมนั้น ส่วนเริ่มใหม่จะใช้ที่แก้ล่าสุดและล้างความคืบหน้า"), h("div.end", {}, btn("เริ่มใหม่", () => { closeDialog(); startLive(id); }), btn("เล่นต่อ", () => { closeDialog(); go("#dm=" + id); }, "main"))]); else startLive(id); }, "main")]];
}
const ICON = { select: "M5 3l13 8-6 1.5L9 19z", paint: "M4 20c0-4 2-5 4-5s3 1.500 3 3-2 3-7 2zM11 14L20 4M9 13l3 3", rect: "M4 5h16v14H4zM4 5l16 14", spawn: "M12 11a4 4 0 100-8 4 4 0 000 8zM4 21c0-5 3-7 8-7s8 2 8 7", zone: "M4 8V4h4M16 4h4v4M20 16v4h-4M8 20H4v-4M12 8v5M12 16v.500", fogon: "M3 12s3-6 9-6 9 6 9 6-3 6-9 6-9-6-9-6zM12 14.500a2.500 2.500 0 100-5 2.500 2.500 0 000 5z", fogoff: "M3 12s3-6 9-6 9 6 9 6-3 6-9 6-9-6-9-6zM4 20L20 4" };
const TOOL = { select: "เลือก", paint: "วาด", rect: "เทพื้นที่", spawn: "วางตัว", zone: "กับดัก", fogon: "เปิดหมอก", fogoff: "ปิดหมอก" };
const HINT = { select: "แตะเพื่อเลือก ลากตัวละครเพื่อย้าย ลากพื้นที่ว่างเพื่อเลื่อนแผนที่", paint: "ลากเพื่อวาด", rect: "ลากคลุมเพื่อเทพื้นหรือสิ่งของทั้งบริเวณ", spawn: "เลือกตัวละคร แล้วแตะบนแผนที่เพื่อวาง", zone: "ลากคลุมช่องที่อยากให้มีอะไรเกิดขึ้น", fogon: "ลากคลุมส่วนที่จะเปิดให้ผู้เล่นเห็น", fogoff: "ลากคลุมส่วนที่จะซ่อนจากผู้เล่น" };
const tools = () => Object.keys(TOOL).filter(k => A.mode === "dm" || !k.startsWith("fog")).map(k => { const b = btn("", () => { A.tool = k; A.act = A.pick = null; render(); }, A.tool === k ? "on" : "", { "aria-pressed": A.tool === k }); b.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${ICON[k]}"/></svg>`; b.append(TOOL[k]); return b; });
const at = (name, bonus, dmg, range = 1) => ({ name, bonus, dmg, range });
const BEAST = [
  { name: "ก๊อบลิน", art: "goblin", color: "#7d8f3a", max: 9, ac: 13, init: 2, attacks: [at("มีดสั้น", 4, "1d6+2"), at("ธนูสั้น", 4, "1d6+2", 16)] }, { name: "โครงกระดูก", art: "skeleton", color: "#70808c", max: 13, ac: 14, init: 3, attacks: [at("ดาบสั้น", 5, "1d6+3"), at("ธนูสั้น", 5, "1d6+3", 16)] },
  { name: "หมาป่า", art: "wolf", color: "#5e7486", max: 11, ac: 12, init: 2, speed: 8, attacks: [at("กัด", 4, "1d6+2")] }, { name: "แมงมุมยักษ์", art: "spider", color: "#6a4f86", max: 26, ac: 14, init: 3, attacks: [at("กัดพิษ", 5, "1d8+3+2d6")] },
  { name: "สไลม์", art: "slime", color: "#4f9f7c", max: 22, ac: 8, init: -4, speed: 3, attacks: [at("หนวดเมือก", 3, "2d6")] }, { name: "ผี", art: "ghost", color: "#5a7fa0", max: 22, ac: 12, init: 2, speed: 8, attacks: [at("สัมผัสเย็นเยียบ", 4, "3d6")] },
  { name: "ยามเมือง", art: "guard", color: "#8a5a3c", max: 11, ac: 16, init: 1, attacks: [at("หอก", 3, "1d6+1")] }, { name: "คนเถื่อน", art: "brute", color: "#a8483a", max: 16, ac: 13, init: 1, attacks: [at("ขวานใหญ่", 5, "1d12+3")] }, { name: "มังกรหนุ่ม", art: "dragon", color: "#9b3a34", max: 75, ac: 17, init: 2, speed: 8, attacks: [at("กัด", 6, "1d10+4", 2), at("ลมหายใจไฟ", 7, "6d6", 4)] }];
const FOLK = [["ชาวบ้าน", "villager", "#5d8a63"], ["ผู้เฒ่า", "elder", "#a8577e"], ["พ่อค้า", "merchant", "#c98a2b"], ["เด็ก", "child", "#3f86a8"], ["นักเวท", "mage", "#6a5aa8"], ["นักบวช", "priest", "#b08a3a"]].map(([name, art, color]) => ({ name, art, color, max: 6, ac: 10, script: { greet: "สวัสดี", fallback: "เรื่องนั้นฉันไม่รู้หรอก", topics: [] } }));
function palette() {
  if (!dmMode()) return null;
  if (A.tool === "spawn") { const g = (l, kind) => h("div.who", {}, l.map(t => btn([pic(t, 28), t.name], () => { A.spawn = { ...t, kind }; render(); }, A.spawn && A.spawn.name === t.name && A.spawn.kind === kind ? "on" : ""))); return h("div.pal", {}, h("h3", {}, "ศัตรู"), g(BEAST, "enemy"), h("h3", {}, "คนที่คุยได้"), g(FOLK, "npc")); }
  if (A.tool !== "paint" && A.tool !== "rect") return null;
  const t = (l, c, name) => { const cv = D.tile(l === "g" ? c : ".", l === "o" ? c : " ", 72), b = btn(cv, () => { A.brush = { l, c }; render(); }, A.brush.l === l && A.brush.c === c ? "on" : "", { title: name, "aria-label": name }); if (c === " ") { const x = cv.getContext("2d"); x.clearRect(0, 0, 72, 72); x.strokeStyle = "#f0807c"; x.lineWidth = 6; x.beginPath(); x.moveTo(18, 18); x.lineTo(54, 54); x.moveTo(54, 18); x.lineTo(18, 54); x.stroke(); } return b; };
  const name = A.brush.l === "g" ? (A.brush.c === " " ? "ลบพื้น" : E.GROUND[A.brush.c]) : A.brush.c === " " ? "ลบสิ่งของ" : E.OBJ[A.brush.c][0];
  return h("div.pal", {}, h("p.gap", {}, "กำลังใช้: ", h("b", {}, name)), h("h3", {}, "พื้น"), h("div.tiles", {}, Object.entries(E.GROUND).map(([c, n]) => t("g", c, c === " " ? "ลบพื้น" : n))), h("h3", {}, "สิ่งของ"), h("div.tiles", {}, t("o", " ", "ลบสิ่งของ"), Object.entries(E.OBJ).map(([c, n]) => t("o", c, n[0]))));
}

/* ---------- ตัวแก้เงื่อนไขและผล ---------- */
const flagsOf = () => { const s = new Set(), w = l => l.forEach(e => { if (e.t === "flag") s.add(e.name); if (e.pass) w(e.pass); if (e.fail) w(e.fail); }); for (const m of doc().maps) { m.zones.forEach(z => { w(z.do); z.if.forEach(c => c.flag && s.add(c.flag)); }); m.tokens.forEach(t => t.script.topics.forEach(q => w(q.do))); } return [...s]; };
const itemsOf = () => { const s = new Set(doc().heroes.flatMap(x => x.items)), w = l => l.forEach(e => { if (e.t === "give") s.add(e.item); if (e.pass) w(e.pass); if (e.fail) w(e.fail); }); for (const m of doc().maps) { m.zones.forEach(z => w(z.do)); m.tokens.forEach(t => t.script.topics.forEach(q => w(q.do))); } return [...s]; };
const dl = (id, l) => h("datalist", { id }, l.map(v => h("option", { value: v })));
const lists = () => [dl("dl-flag", flagsOf()), dl("dl-item", itemsOf())];
function condsEd(list, set) {
  const up = (i, o) => set(list.map((c, k) => k === i ? o : c));
  return h("div.gap", {}, list.map((c, i) => { const it = c.item !== undefined, v = it ? c.item : c.flag; return h("div.row", { style: "margin-bottom:6px" }, pick(it ? "item" : "flag", { item: "กลุ่มมีของ", flag: "เกิดเหตุการณ์" }, k => up(i, { [k]: v, is: c.is })), text(v, x => up(i, { [it ? "item" : "flag"]: x || "?", is: c.is }), { list: it ? "dl-item" : "dl-flag", "aria-label": "ชื่อ" }), pick(c.is ? "1" : "0", { 1: "แล้ว", 0: "ยังไม่" }, x => up(i, { ...c, is: x === "1" }), { style: "width:92px;flex:none" }), btn("ลบ", () => set(list.filter((_, k) => k !== i)), "risk")); }), btn("เพิ่มเงื่อนไข", () => set([...list, { item: itemsOf()[0] || "กุญแจ", is: true }]), "bare"));
}
const WHO = { self: "คนที่โดน", party: "ทุกคนในกลุ่ม", zone: "ทุกคนในพื้นที่" };
const NEW = { say: { text: "" }, tell: { text: "" }, scene: { text: "" }, note: { text: "" }, save: { abil: "dex", dc: 12, label: "", who: "self", pass: [], fail: [{ t: "damage", dice: "1d6", type: "", who: "self" }] }, check: { abil: "wis", dc: 12, label: "", who: "self", pass: [{ t: "tell", text: "" }], fail: [] }, damage: { dice: "1d6", type: "", who: "self" }, heal: { dice: "1d8", who: "self" }, cond: { name: "พิษ", who: "self" }, give: { item: "กุญแจ" }, flag: { name: "เหตุการณ์ใหม่", on: true }, tile: { x: 0, y: 0, o: "d" }, reveal: { x: 0, y: 0, w: 4, h: 4 }, show: { token: "" }, hide: { token: "" }, move: { map: "", x: 1, y: 1, who: "party" }, combat: {} };
function fxEd(list, set, key) {
  const m = curMap(), up = (i, o) => set(list.map((e, k) => k === i ? { ...e, ...o } : e));
  const xy = (e, i, mapId) => h("div.row.gap", {}, h("span.soft.small.grow", {}, "ช่อง " + e.x + ", " + e.y), btn("จิ้มบนแผนที่", () => pickCell("แตะช่องที่ต้องการ", c => up(i, c), mapId)));
  const who = (e, i) => field("กับใคร", pick(e.who, WHO, v => up(i, { who: v })));
  return h("div", {}, list.map((e, i) => {
    const f = []; if (e.text !== undefined) f.push(area(e.text, v => up(i, { text: v }), { "aria-label": "ข้อความ", placeholder: e.t === "note" ? "ข้อความถึงตัวเอง" : "ข้อความที่จะขึ้น" }));
    if (e.t === "save" || e.t === "check") f.push(h("div.g2", {}, field("ใช้ค่า", pick(e.abil, E.ABIL, v => up(i, { abil: v }))), field("ต้องได้อย่างน้อย (DC)", num(e.dc, v => up(i, { dc: v }))), field("ทอยเรื่องอะไร", text(e.label, v => up(i, { label: v }), { placeholder: "หลบลูกดอก" })), who(e, i)), h("div.br.pass", {}, "ถ้าผ่าน"), fxEd(e.pass, v => up(i, { pass: v }), key + i + "p"), h("div.br.fail", {}, "ถ้าไม่ผ่าน"), fxEd(e.fail, v => up(i, { fail: v }), key + i + "f"));
    if (e.t === "damage" || e.t === "heal") f.push(h("div.g2", {}, field("ลูกเต๋า", text(e.dice, v => E.parseDice(v) ? up(i, { dice: v }) : toast("เขียนแบบ 2d6+3"))), e.t === "damage" ? field("ชนิด", text(e.type, v => up(i, { type: v }), { placeholder: "ไฟ" })) : null, who(e, i)));
    if (e.t === "cond") f.push(h("div.g2", {}, field("สถานะ", text(e.name, v => up(i, { name: v }))), who(e, i)), check("เอาสถานะนี้ออกแทน", e.off, v => up(i, { off: v })));
    if (e.t === "give") f.push(text(e.item, v => up(i, { item: v }), { list: "dl-item", "aria-label": "ของ" }));
    if (e.t === "flag") f.push(h("p.small.soft.gap", {}, "ตั้งชื่อไว้ใช้เป็นเงื่อนไขที่อื่นได้"), text(e.name, v => up(i, { name: v }), { list: "dl-flag", "aria-label": "เหตุการณ์" }), h("div", { style: "height:8px" }), check("เกิดขึ้นแล้ว", e.on, v => up(i, { on: v })));
    if (e.t === "tile") f.push(xy(e, i), field("เปลี่ยนเป็น", pick(e.o, [[" ", "เอาออก"], ...Object.entries(E.OBJ).map(([k, v]) => [k, v[0]])], v => up(i, { o: v }))));
    if (e.t === "reveal") f.push(xy(e, i), h("div.g2", {}, field("กว้าง", num(e.w, v => up(i, { w: v }))), field("สูง", num(e.h, v => up(i, { h: v })))));
    if (e.t === "show" || e.t === "hide") f.push(pick(e.token, [["", "เลือกตัวละคร"], ...doc().maps.flatMap(mm => mm.tokens.filter(t => t.kind !== "hero").map(t => [t.id, t.name + (mm === m ? "" : " (" + mm.name + ")")]))], v => up(i, { token: v })));
    if (e.t === "move") f.push(field("ไปแผนที่", pick(e.map, doc().maps.map(x => [x.id, x.name]), v => { const d = E.mapById(doc(), v); up(i, { map: v, x: d.start.x, y: d.start.y }); })), xy(e, i, e.map), who(e, i));
    return h("div.fx", {}, h("div.head", {}, pick(e.t, E.EFFECTS, v => set(list.map((o, k) => k === i ? { t: v, ...E.clone(NEW[v]), ...(NEW[v].text !== undefined && o.text ? { text: o.text } : {}), ...(v === "move" ? { map: m.id } : {}) } : o)), { "aria-label": "ผล" }), i ? btn("ขึ้น", () => { const l = list.slice(); [l[i - 1], l[i]] = [l[i], l[i - 1]]; set(l); }, "bare") : null, btn("ลบ", () => set(list.filter((_, k) => k !== i)), "risk")), f);
  }), btn(list.length ? "แล้วทำต่อ…" : "เพิ่มสิ่งที่เกิดขึ้น", () => set([...list, { t: "say", text: "" }]), "bare"));
}
function pickCell(msg, cb, mapId) { const back = { map: A.mapId, tab: A.tab }; if (mapId && mapId !== A.mapId) { A.mapId = mapId; A.fit = true; } A.pick = { msg, cb(c) { A.pick = null; if (A.mapId !== back.map) { A.mapId = back.map; A.fit = true; } A.tab = back.tab; cb(c); render(); }, cancel() { A.pick = null; if (A.mapId !== back.map) { A.mapId = back.map; A.fit = true; } render(); } }; render(); }

/* ---------- แผงของ DM ---------- */
function dmPanel(p) {
  if (A.mode === "dm" && A.tab === "table") { p.append(region(h("div.pendbox"), pendBox), region(h("div.scroll.log", { "aria-live": "polite" }), () => A.S.log.slice(-120).map(e => logRow(e)), true), region(h("div.compose"), compose)); return; }
  p.append(region(h("div.scroll"), () => A.tab === "sel" ? [lists(), inspector()] : A.tab === "party" ? partyTab() : A.tab === "camp" ? campTab() : mapTab()));
}
function logRow(e) {
  if (e.k === "npc") return h("div.npc", {}, h("b", {}, e.name), e.text); if (e.k === "tell") return h("div.tell", {}, h("b", {}, A.mode === "dm" ? "กระซิบถึง " + (e.name || "?") : "คุณคนเดียวที่รู้"), h("div", {}, e.text)); if (e.k === "chat") return h("div.chat", {}, h("b", {}, e.name + (e.to ? " ถึง " + e.to : "") + "  "), e.text);
  if (e.k === "roll") return h("div.roll", { cls: e.ok === true ? "ok" : e.ok === false ? "no" : "" }, h("i", {}, e.total), h("span", {}, (e.who ? e.who + "  " : "") + e.text)); return h("div", { cls: e.k }, e.text);
}
const kindOf = p => p.ds ? "death save" : p.save ? E.ABIL[p.abil] + " save" : E.ABIL[p.abil];
const fate = p => h("div.row.wrap", {}, btn("ให้รอด (ทรงตัว)", () => cmd({ t: "pend", id: p.id, op: "skip" })), btn("ให้ตาย", () => cmd({ t: "pend", id: p.id, op: "run" }), "risk"));
function pendBox() {
  return A.S.pend.map(p => {
    const nm = id => { const f = E.find(A.S, id); return f ? E.sheet(A.S, f.t).name : "กลุ่ม"; };
    if (p.k === "zone") return h("div.p", {}, h("b", {}, nm(p.tid) + " เจอ “" + p.label + "”"), h("div.row.wrap", {}, btn("ให้เกิดขึ้น", () => cmd({ t: "pend", id: p.id, op: "run" }), "main"), btn("ข้ามไป", () => cmd({ t: "pend", id: p.id, op: "skip" })), btn("ดูรายละเอียด", () => { A.sel = { k: "zone", id: p.zid }; A.tab = "sel"; render(); }, "bare")));
    if (p.k === "roll") return h("div.p", {}, h("b", {}, "รอ " + nm(p.tid) + " ทอย " + kindOf(p) + " DC " + p.dc), h("div.row.wrap", {}, btn("ทอยแทน", () => cmd({ t: "answer", id: p.id })), btn("ให้ผ่าน", () => cmd({ t: "answer", id: p.id, force: "pass" })), btn("ไม่ผ่าน", () => cmd({ t: "answer", id: p.id, force: "fail" })), btn("ยกเลิก", () => cmd({ t: "pend", id: p.id, op: "skip" }), "bare")));
    if (p.k === "death") return h("div.p", {}, h("b", {}, p.label), fate(p));
    const k = "r" + p.id, f = E.find(A.S, p.npc), say = () => { if (cmd({ t: "pend", id: p.id, op: "run", text: A.draft[k] || "" })) delete A.draft[k]; };
    return h("div.p", {}, h("b", {}, p.label), f && f.t.script.secret ? h("p.small.soft.gap", {}, "โน้ต: " + f.t.script.secret) : null, h("form.row", { onsubmit: e => { e.preventDefault(); document.activeElement.blur(); say(); } }, h("input", { type: "text", value: A.draft[k] || "", placeholder: "ตอบในฐานะ " + nm(p.npc), oninput: e => A.draft[k] = e.target.value }), h("button.main", { type: "submit" }, "ตอบ"), btn("ข้าม", () => cmd({ t: "pend", id: p.id, op: "skip" }), "bare")));
  });
}
function compose() {
  const d = A.draft, S = A.S, m = curMap(), npc = m.tokens.filter(t => t.kind !== "hero" && !t.dead), hs = S.heroes.filter(x => E.heroToken(S, x.id)); let as = d.as || "say";
  const opts = [["say", "บรรยาย"], ["scene", "ฉากเต็มจอ"], ["req", "ขอให้ทอย"], ...npc.map(t => ["n:" + t.id, "พูดเป็น " + t.name]), ...hs.map(x => ["w:" + x.id, "กระซิบ " + x.name])]; if (!opts.some(o => o[0] === as)) as = "say";
  const out = () => { const t = d.text || "", ok = as === "say" || as === "scene" ? cmd({ t: "narrate", text: t, scene: as === "scene" }) : as[0] === "n" ? cmd({ t: "npcsay", tid: as.slice(2), text: t }) : cmd({ t: "whisper", hero: as.slice(2), text: t }); if (ok) { d.text = ""; render(); } };
  const dice = ["d4", "d6", "d8", "d10", "d12", "d20", "d100"];
  return [h("div.row", {}, pick(as, opts, v => { d.as = v; render(); }, { "aria-label": "พูดแบบไหน" }), S.combat ? null : btn("เริ่มต่อสู้", () => cmd({ t: "combat", map: A.mapId }), "", { style: "flex:none" })),
  as === "req" ? [h("div.g3", {}, pick(d.abil || "wis", E.ABIL, v => d.abil = v, { "aria-label": "ค่า" }), h("input", { type: "number", value: d.dc || 12, "aria-label": "DC", title: "DC", oninput: e => d.dc = +e.target.value }), pick(d.who || "all", [["all", "ทุกคน"], ...hs.map(x => [x.id, x.name])], v => d.who = v, { "aria-label": "ใคร" })), h("div.row", {}, h("input", { type: "text", value: d.lab || "", placeholder: "เช่น ได้ยินเสียงฝีเท้าไหม", oninput: e => d.lab = e.target.value }), btn("ขอทอย", () => cmd({ t: "request", abil: d.abil || "wis", dc: d.dc || 12, label: d.lab || "", heroes: !d.who || d.who === "all" ? hs.map(x => x.id) : [d.who] }), "main", { style: "flex:none" }))]
    : h("div.row", { style: "align-items:stretch" }, h("textarea.grow", { value: d.text || "", rows: 2, "aria-label": "ข้อความ", placeholder: "Ctrl+Enter เพื่อส่ง", oninput: e => d.text = e.target.value, onkeydown: e => { if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) { e.preventDefault(); e.target.value = ""; out(); } } }), btn("ส่ง", out, "main")),
  h("div.dicebar", {}, dice.map(x => btn(x, () => cmd({ t: "roll", expr: "1" + x, dm: !d.open }), "", { title: "ทอย " + x }))), h("div.row", {}, h("input", { type: "text", value: d.dice || "", placeholder: "2d6+3", "aria-label": "ลูกเต๋า", oninput: e => d.dice = e.target.value, onkeydown: e => { if (e.key === "Enter") cmd({ t: "roll", expr: d.dice, dm: !d.open }); } }), h("label.c", { style: "margin:0;white-space:nowrap;flex:none" }, h("input", { type: "checkbox", checked: !d.open, onchange: e => d.open = !e.target.checked }), "ทอยลับ"))];
}
const bar = s => { const r = s.max ? s.hp / s.max : 0; return h("div.hp", { cls: r > .5 ? "" : r > .25 ? "mid" : "low" }, h("i", { style: "width:" + r * 100 + "%" })); };
const chipsEd = (l, set, ph, id) => h("div", {}, h("div.chips", {}, l.map((c, i) => btn(c + "  ×", () => set(l.filter((_, k) => k !== i)), "", { cls: "chip", "aria-label": "เอา " + c + " ออก" }))), h("input", { type: "text", placeholder: ph, list: id, style: "margin-top:6px", onchange: e => { const v = e.target.value.trim(); if (v) { e.target.value = ""; set([...l, v]); } }, onkeydown: onEnter }));
const attEd = (l, set) => h("div", {}, l.map((a, i) => { const u = o => set(l.map((x, k) => k === i ? { ...x, ...o } : x)); return h("div.fx", {}, h("div.head", {}, text(a.name, v => u({ name: v }), { "aria-label": "ชื่อท่า" }), btn("ลบ", () => set(l.filter((_, k) => k !== i)), "risk")), h("div.g3", {}, field("บวกโจมตี", num(a.bonus, v => u({ bonus: v }))), field("ดาเมจ", text(a.dmg, v => E.parseDice(v) ? u({ dmg: v }) : toast("เขียนแบบ 1d8+3"))), field("ระยะ (ช่อง)", num(a.range, v => u({ range: v }))))); }), btn("เพิ่มท่าโจมตี", () => set([...l, { name: "โจมตี", bonus: 4, dmg: "1d6+2", range: 1 }]), "bare"));
const ARTN = { knight: "อัศวิน", mage: "นักเวท", rogue: "โจร", priest: "นักบวช", ranger: "พราน", brute: "นักรบเถื่อน", villager: "ชาวบ้าน", elder: "ผู้เฒ่า", child: "เด็ก", merchant: "พ่อค้า", guard: "ยาม", goblin: "ก๊อบลิน", skeleton: "โครงกระดูก", wolf: "หมาป่า", spider: "แมงมุม", slime: "สไลม์", ghost: "ผี", dragon: "มังกร", frog: "กบยักษ์" };
async function shrink(file, max, type) { const u = URL.createObjectURL(file); try { const i = new Image(); await new Promise((ok, no) => { i.onload = ok; i.onerror = no; i.src = u; }); const k = Math.min(1, max / Math.max(i.naturalWidth, i.naturalHeight)), c = document.createElement("canvas"); c.width = Math.max(1, Math.round(i.naturalWidth * k)); c.height = Math.max(1, Math.round(i.naturalHeight * k)); c.getContext("2d").drawImage(i, 0, 0, c.width, c.height); return { data: c.toDataURL(type || "image/webp", .82), w: c.width, h: c.height }; } finally { URL.revokeObjectURL(u); } }
const upload = (max, cb) => openFile("image/*", async f => { try { const r = await shrink(f, max), id = E.uid("i"); if (!E.okAsset(r.data)) return toast("รูปใหญ่เกินไป"); A.assets[id] = r.data; cb(id, r); } catch { toast("เปิดรูปนี้ไม่ได้ ลองไฟล์ PNG หรือ JPG"); } });
const lookEd = (o, set, player) => h("div", {}, h("div.row.gap", {}, pic(o, 56), h("div.grow", {}, pick(o.art, ARTN, v => set({ art: v, img: "" }), { "aria-label": "หน้าตา" })), h("input", { type: "color", value: o.color, "aria-label": "สี", onchange: e => set({ color: e.target.value }) })), player ? null : h("div.row.gap", {}, btn("ใช้รูปของฉัน", () => upload(256, id => set({ img: id }))), o.img ? btn("เลิกใช้รูป", () => set({ img: "" }), "bare") : null));

function inspector() {
  const d = doc(), live = A.mode === "dm", s = A.sel;
  if (s && s.k === "token") { const f = E.find(d, s.id); if (f) return f.t.kind === "hero" ? heroCard(d.heroes.find(x => x.id === f.t.heroId), f) : tokenCard(f, live); }
  if (s && s.k === "zone") for (const m of d.maps) for (const z of m.zones) if (z.id === s.id) return zoneCard(z, m, live);
  if (A.cell) return cellCard(live);
  return h("p.soft", {}, "แตะตัวละคร พื้นที่ หรือช่องบนแผนที่ เพื่อดูและแก้ตรงนี้");
}
function cellCard(live) {
  const m = curMap(), { x, y } = A.cell; if (x >= m.w || y >= m.h) return null; const o = m.o[y][x], g = m.g[y][x], door = "DdLS".includes(o) && o !== " ";
  return [h("h2.gap", {}, "ช่อง " + x + ", " + y), h("p.soft.gap", {}, (E.GROUND[g] || "") + (o !== " " ? " มี" + E.OBJ[o][0] : "")), door && live ? btn(o === "d" ? "ปิดประตู" : "เปิดประตู", () => cmd({ t: "door", map: m.id, x, y }), "main gap") : null, h("div.row.wrap", {}, btn("ตั้งให้มีอะไรเกิดขึ้นตรงนี้", () => addZone({ x, y, w: 1, h: 1, when: E.OBJ[o] && E.OBJ[o][1] ? "use" : "enter" })), btn("วางตัวละคร", () => { A.tool = "spawn"; render(); }), live ? btn("ย้ายทั้งกลุ่มมาที่นี่", () => cmd({ t: "party", map: m.id, x, y })) : btn("ให้ผู้เล่นเริ่มตรงนี้", () => cmd({ t: "mapset", map: m.id, set: { start: { x, y } } }))), h("div.sec", {}, field("สิ่งของในช่องนี้", pick(o, [[" ", "ไม่มี"], ...Object.entries(E.OBJ).map(([k, v]) => [k, v[0]])], v => cmd({ t: "paint", map: m.id, o: v, cells: [{ x, y }] })))) ];
}
const hpRow = (s, tid, hero) => [h("div.row", {}, h("b", { style: "font-size:22px" }, s.hp + "/" + s.max), h("span.soft.grow", {}, "HP"), [-5, -1, 1, 5].map(n => btn((n > 0 ? "+" : "−") + Math.abs(n), () => tid ? (A.mode === "player" ? send({ t: "hp", tid, n }) : cmd({ t: "hp", tid, n })) : cmd({ t: "heroset", hero, set: { hp: s.hp + n } }), "", { style: "min-width:42px;padding:6px 4px" }))), h("div", { style: "margin:8px 0 12px" }, bar(s))];
const pips = (n, name, cls, set) => h("span.pips", { cls, role: "group", "aria-label": name + " " + n + " จาก 3" }, h("span.small", {}, name), [1, 2, 3].map(i => set ? h("button.pip", { type: "button", cls: i <= n ? "on" : "", "aria-label": name + " " + i, "aria-pressed": String(i <= n), onclick: () => set(i === n ? i - 1 : i) }) : h("i.pip", { cls: i <= n ? "on" : "" })));
/* ตัวนับ death save: x เป็นตัวละครที่มี hp และ ds, live คือ DM แก้ได้ */
function dsBox(x, live) {
  const d = E.dsView(x); if (!d) return null; if (d.end === "dead") return h("p.dsbox.dead", {}, "เสียชีวิตแล้ว" + (live ? " เพิ่ม HP ถ้าจะชุบ" : ""));
  const c = o => cmd({ t: "ds", hero: x.id, ...o }), q = live && A.S.pend.find(p => p.k === "death" && p.heroId === x.id);
  return h("div.dsbox", {}, d.end === "stable" ? h("p", {}, "ทรงตัวแล้ว ไม่ต้องทอย") : null, d.end !== "stable" || live ? h("div.row.wrap", {}, pips(d.s, "ผ่าน", "ok", live && (s => c({ op: "set", s }))), pips(d.f, "ไม่ผ่าน", "no", live && (f => c({ op: "set", f })))) : null,
    q ? fate(q) : live && !d.end ? h("div.row.wrap", {}, btn("ให้ทอย death save", () => c({ op: "ask" })), btn("ให้ทรงตัว", () => c({ op: "stable" }))) : null);
}
const advPick = () => h("div.row.gap", {}, h("span.small.soft", {}, "ทอยแบบ"), [[-1, "เสียเปรียบ"], [0, "ปกติ"], [1, "ได้เปรียบ"]].map(([v, t]) => btn(t, () => { A.adv = v; render(); }, A.adv === v ? "on" : "", { style: "flex:1;padding:4px;min-height:32px", "aria-pressed": A.adv === v })));
const attacks = (s, tid) => s.attacks.length ? [advPick(), h("div.go", { style: "display:grid;gap:6px" }, s.attacks.map((a, i) => btn(a.name + "  " + E.sgn(a.bonus) + "  " + a.dmg + (a.range > 1 ? "  ระยะ " + a.range : ""), () => { A.act = A.act && A.act.k === "attack" && A.act.i === i && A.act.tid === tid ? null : { k: "attack", tid, i, name: a.name }; A.tool = "select"; A.focus = ""; render(); }, A.act && A.act.k === "attack" && A.act.tid === tid && A.act.i === i ? "on" : "")))] : null;
function tokenCard(f, live) {
  const t = f.t, set = o => cmd({ t: "tokenset", tid: t.id, set: o }), scr = o => set({ script: { ...t.script, ...o } }), enemy = t.kind === "enemy";
  return [h("div.row.gap", {}, pic(t, 48), h("h2.grow", {}, t.name), t.hidden ? h("span.chip", {}, "ซ่อนอยู่") : null, t.dead ? h("span.chip", {}, "ล้มแล้ว") : null),
  live ? [hpRow(t, t.id), h("div.row.wrap.gap", {}, btn(t.hidden ? "ให้ปรากฏตัว" : "ซ่อนจากผู้เล่น", () => set({ hidden: !t.hidden })), btn("พูดแทน", () => { A.draft.as = "n:" + t.id; A.tab = "table"; render(); }), btn("เดินไป…", () => { A.act = { k: "walk", tid: t.id }; A.tool = "select"; render(); })), attacks(t, t.id), h("div.sec", {}, h("h3.gap", {}, "สถานะ"), chipsEd(t.conds, v => set({ conds: v }), "เพิ่มสถานะ เช่น ล้มคว่ำ"))] : null,
  live && t.script.secret ? h("p.sec.small", { style: "color:#c8bd93" }, "โน้ตลับ: " + t.script.secret) : null,
  h("div.sec"), fold("stat", "ข้อมูลและหน้าตา", () => [field("ชื่อ", text(t.name, v => set({ name: v }))), lookEd(t, set), h("div.g3", {}, field("HP สูงสุด", num(t.max, v => set(t.hp === t.max ? { max: v, hp: v } : { max: v }))), field("AC", num(t.ac, v => set({ ac: v }))), field("เดิน (ช่อง)", num(t.speed, v => set({ speed: v })))), h("div.g2", {}, field("บวก initiative", num(t.init, v => set({ init: v }))), field("เป็น", pick(t.kind, { npc: "คนที่คุยได้", enemy: "ศัตรู" }, v => set({ kind: v })))), live ? null : check("ซ่อนไว้ก่อน จนกว่าจะมีอะไรเรียกออกมา", t.hidden, v => set({ hidden: v }))], !live),
  fold("att", "ท่าโจมตี (" + t.attacks.length + ")", () => attEd(t.attacks, v => set({ attacks: v })), !live && enemy),
  fold("scr", "บทพูด (" + t.script.topics.length + " เรื่อง)", () => [check("ฉันตอบเองทุกคำถาม", t.script.live, v => scr({ live: v })), field("คำทักครั้งแรก", area(t.script.greet, v => scr({ greet: v }))), field("ตอบแบบนี้เมื่อถามนอกบท", text(t.script.fallback, v => scr({ fallback: v }), { placeholder: "เว้นว่าง = ส่งคำถามมาให้ฉันตอบ" })), field("โน้ตลับถึงตัวเอง", area(t.script.secret, v => scr({ secret: v }))),
    t.script.topics.map((q, i) => { const uq = o => scr({ topics: t.script.topics.map((x, k) => k === i ? { ...x, ...o } : x) }); return fold("q" + q.id, q.label, () => [field("หัวข้อที่ผู้เล่นเห็น", text(q.label, v => uq({ label: v }))), field("คำสำคัญ คั่นด้วยจุลภาค", text(q.keys.join(", "), v => uq({ keys: v.split(/[,，]/).map(x => x.trim()).filter(Boolean) }), { placeholder: "ระฆัง, เสียง" })), field("คำตอบ", area(q.text, v => uq({ text: v }))), h("h3", {}, "ถามได้เมื่อ"), condsEd(q.if, v => uq({ if: v })), h("h3.gap", {}, "ตอบแล้วเกิดอะไรขึ้น"), fxEd(q.do, v => uq({ do: v }), q.id), btn("ลบหัวข้อนี้", () => scr({ topics: t.script.topics.filter((_, k) => k !== i) }), "risk")]); }), btn("เพิ่มหัวข้อ", () => { const id = E.uid("q"); A.open["q" + id] = true; scr({ topics: [...t.script.topics, { id, label: "เรื่องใหม่", keys: [], text: "", if: [], do: [] }] }); })], !live && !enemy),
  h("div.row.sec", {}, btn("ทำซ้ำ", () => cmd({ t: "tokenadd", map: f.m.id, token: { ...t, hp: t.max, dead: false, conds: [] } })), btn("ลบ", () => { A.sel = null; cmd({ t: "tokendel", tid: t.id }); }, "risk"))];
}
const ZT = {
  trap: ["กับดัก", { name: "กับดัก", when: "enter", do: [{ t: "say", text: "แกร๊ก! มีเสียงกลไกทำงาน" }, { t: "save", abil: "dex", dc: 12, label: "หลบ", pass: [{ t: "say", text: "หลบทันหวุดหวิด" }], fail: [{ t: "damage", dice: "1d6", type: "" }] }] }], story: ["บรรยายเมื่อเดินเข้า", { name: "บรรยาย", when: "enter", do: [{ t: "say", text: "" }] }], find: ["ของที่ต้องตรวจดูถึงเจอ", { name: "ของซ่อน", when: "use", do: [{ t: "check", abil: "wis", dc: 12, label: "ค้นหา", pass: [{ t: "give", item: "กุญแจ" }, { t: "tell", text: "เจอบางอย่างซ่อนอยู่" }], fail: [{ t: "tell", text: "ไม่เจออะไร" }] }] }], gate: ["ทางไปแผนที่อื่น", { name: "ทางออก", when: "enter", once: false, shown: true, do: [{ t: "move", who: "party" }] }], ambush: ["ซุ่มโจมตี", { name: "ซุ่มโจมตี", when: "enter", do: [{ t: "say", text: "มีบางอย่างพุ่งออกมาจากเงามืด!" }, { t: "show", token: "" }, { t: "combat" }] }]
};
function addZone(z) { const id = E.uid("z"); if (cmd({ t: "zoneadd", map: A.mapId, zone: { name: "พื้นที่ใหม่", ...z, id } })) { A.sel = { k: "zone", id }; A.cell = null; A.tab = "sel"; A.tool = "select"; render(); } }
function zoneCard(z, m, live) {
  const set = o => cmd({ t: "zoneset", zid: z.id, set: o });
  const use = k => { const t = E.clone(ZT[k][1]), other = doc().maps.find(x => x !== m) || m; for (const e of t.do) if (e.t === "move") Object.assign(e, { map: other.id, x: other.start.x, y: other.start.y }); set(t); };
  return [h("h2.gap", {}, z.name), !z.do.length ? h("div.gap", {}, h("p.soft.gap", {}, "ให้ตรงนี้เป็นอะไร"), h("div.row.wrap", {}, Object.keys(ZT).map(k => btn(ZT[k][0], () => use(k))))) : null,
  live ? h("div.row.wrap.gap", {}, btn("ให้เกิดขึ้นเดี๋ยวนี้", () => cmd({ t: "fire", zid: z.id }), "main"), z.done ? btn("ตั้งให้ทำงานได้อีก", () => set({ done: false })) : null, btn(z.off ? "เปิดใช้" : "ปิดไว้ก่อน", () => set({ off: !z.off }))) : null, live && z.done ? h("p.small.soft.gap", {}, "ทำงานไปแล้ว") : null,
  field("ชื่อ (เห็นเฉพาะ DM)", text(z.name, v => set({ name: v }))), field("เมื่อ", pick(z.when, E.WHEN, v => set({ when: v }))), h("h3", {}, "ถ้า"), condsEd(z.if, v => set({ if: v })), h("h3.gap", {}, "ให้เกิด"), fxEd(z.do, v => set({ do: v }), z.id),
  h("div.sec", {}, check("ทำงานครั้งเดียว", z.once, v => set({ once: v })), check("ถามฉันก่อน", z.ask, v => set({ ask: v })), check("ผู้เล่นเห็นชื่อและกรอบของพื้นที่นี้", z.shown, v => set({ shown: v }))), h("div.g2", {}, field("กว้าง", num(z.w, v => set({ w: v }))), field("สูง", num(z.h, v => set({ h: v })))), h("div.row", {}, btn("ย้ายตำแหน่ง", () => pickCell("แตะช่องมุมซ้ายบนของพื้นที่", c => set(c))), btn("ลบพื้นที่นี้", () => { A.sel = null; cmd({ t: "zonedel", zid: z.id }); }, "risk"))];
}
const heroEd = (x, set, player) => [field("ชื่อ", text(x.name, v => set({ name: v }))), field("อาชีพ", text(x.cls, v => set({ cls: v }))), lookEd(x, set, player), h("div.g3", {}, field("HP สูงสุด", num(x.max, v => set(player ? { max: v } : x.hp === x.max ? { max: v, hp: v } : { max: v }))), field("AC", num(x.ac, v => set({ ac: v }))), field("เดิน (ช่อง)", num(x.speed, v => set({ speed: v })))), h("div.g3", {}, Object.keys(E.ABIL).map(k => field(E.ABIL[k], num(x.abil[k], v => set({ abil: { ...x.abil, [k]: v } }))))), field("โบนัสความชำนาญ (proficiency)", num(x.prof, v => set({ prof: v }))), h("h3.gap", {}, "ถนัดป้องกัน (save)"), h("div.g3", {}, Object.keys(E.ABIL).map(k => check(k.toUpperCase(), x.saves.includes(k), v => set({ saves: v ? [...x.saves, k] : x.saves.filter(q => q !== k) })))), h("h3.gap", {}, "ท่าโจมตี"), attEd(x.attacks, v => set({ attacks: v })), field("ลิงก์ชีต D&D Beyond", text(x.link, v => { if (v && !/^https:\/\/(www\.)?dndbeyond\.com\//.test(v)) toast("ใช้ลิงก์จาก dndbeyond.com"); else set({ link: v }); }))];
function heroCard(x, f) {
  if (!x) return null; const live = A.mode === "dm", set = o => cmd({ t: "heroset", hero: x.id, set: o }), tid = f && f.t.id, pl = live && Object.values(A.S.players).find(p => p.heroId === x.id);
  return [h("div.row.gap", {}, pic(x, 48), h("div.grow", {}, h("h2", {}, x.name), h("span.soft.small", {}, [x.cls, pl ? "เล่นโดย " + pl.name : "", "AC " + x.ac].filter(Boolean).join("  ")))), live ? [hpRow(x, tid, x.id), dsBox(x, true), f ? h("div.row.wrap.gap", {}, btn("เดินไป…", () => { A.act = { k: "walk", tid }; A.tool = "select"; render(); }), btn("กระซิบ", () => { A.draft.as = "w:" + x.id; A.tab = "table"; render(); })) : null, f ? attacks(x, tid) : null, h("div.sec", {}, h("h3.gap", {}, "สถานะ"), chipsEd(x.conds, v => set({ conds: v }), "เพิ่มสถานะ"))] : null,
  h("div.sec", {}, h("h3.gap", {}, "ของติดตัว"), chipsEd(x.items, v => set({ items: v }), "เพิ่มของ", "dl-item")), fold("hero", "แก้ข้อมูลตัวละคร", () => [heroEd(x, set), field("โน้ต", area(x.notes, v => set({ notes: v })))], !live), h("div.sec", {}, btn("ลบตัวละครนี้", () => ask("ลบ " + x.name + "?", "ถ้าลบพลาด กดย้อนได้", "ลบ", () => { A.sel = null; A.hero = ""; cmd({ t: "herodel", hero: x.id }); }), "risk"))];
}
function partyTab() {
  const d = doc(), live = A.mode === "dm", x = d.heroes.find(q => q.id === A.hero); if (x) { const f = E.heroToken(d, x.id); return [lists(), btn("กลับไปทั้งหมด", () => { A.hero = ""; render(); }, "bare gap"), heroCard(x, f)]; }
  return [h("p.soft.gap", {}, live ? "แตะเพื่อดูหรือแก้ ผู้เล่นที่ไม่เลือกตัวสำเร็จรูปสร้างเองได้ตอนเข้าห้อง" : "ตัวละครสำเร็จรูปให้ผู้เล่นเลือก เพื่อนสร้างเองตอนเข้าห้องก็ได้"), h("div.list", {}, d.heroes.map(q => { const p = live && Object.values(d.players).find(p => p.heroId === q.id); return h("div.it", {}, pic(q, 40), h("div.grow", {}, h("b", {}, q.name), h("span.small.soft", {}, live ? (p ? p.name + (p.on ? "" : " (หลุด)") : "ยังไม่มีคนเล่น") + "  HP " + q.hp + "/" + q.max : q.cls)), live && !E.heroToken(d, q.id) ? btn("วางบนแผนที่", () => cmd({ t: "heroplace", hero: q.id })) : null, btn("ดู", () => { A.hero = q.id; render(); })); })), h("div.sec", {}, btn("เพิ่มตัวละคร", () => { if (cmd({ t: "heroadd", hero: { name: "ผู้กล้าใหม่", attacks: [{ name: "ดาบสั้น", bonus: 4, dmg: "1d6+2", range: 1 }] } })) A.hero = d.heroes.at(-1).id; }))];
}
function mapTab() {
  const d = doc(), m = curMap(), live = A.mode === "dm", set = o => cmd({ t: "mapset", map: m.id, set: o });
  return [live && m.notes ? h("p.gap", { style: "white-space:pre-wrap" }, m.notes) : null, live && !m.tokens.some(t => t.kind === "hero") ? btn("พาผู้เล่นมาแผนที่นี้", () => cmd({ t: "party", map: m.id }), "main gap") : null,
  h("h3", {}, "กับดักและเหตุการณ์"), m.zones.length ? h("div.list.gap", {}, m.zones.map(z => h("div.it", {}, h("div.grow", {}, h("b", {}, z.name), h("span.small.soft", {}, E.WHEN[z.when] + (z.done && live ? " (ทำงานแล้ว)" : "") + (z.off ? " (ปิดอยู่)" : ""))), btn("ดู", () => { A.sel = { k: "zone", id: z.id }; A.tab = "sel"; board.look(z.x + z.w / 2, z.y + z.h / 2); render(); })))) : h("p.soft.small.gap", {}, "ยังไม่มี เลือกเครื่องมือ “กับดัก” แล้วลากคลุมบนแผนที่"),
  h("h3", {}, "ตัวละครบนแผนที่"), h("div.list.gap", {}, m.tokens.filter(t => t.kind !== "hero").map(t => h("div.it", {}, pic(t, 34), h("div.grow", {}, h("b", {}, t.name), h("span.small.soft", {}, (t.kind === "enemy" ? "ศัตรู HP " + t.hp + "/" + t.max : t.script.topics.length + " หัวข้อ") + (t.hidden ? " (ซ่อน)" : ""))), btn("ดู", () => { A.sel = { k: "token", id: t.id }; A.tab = "sel"; board.look(t.x + .5, t.y + .5); render(); })))),
  fold("mapset", "ตั้งค่าแผนที่", () => [field("ชื่อแผนที่", text(m.name, v => set({ name: v }))), field("โน้ตของ DM", area(m.notes, v => set({ notes: v }), { rows: 5 })), h("div.g2", {}, field("กว้าง (ช่อง)", num(m.w, v => set({ w: v }))), field("สูง (ช่อง)", num(m.h, v => set({ h: v })))), check("มีหมอก เห็นเฉพาะที่ตัวละครมองถึง", m.fog, v => set({ fog: v })), h("div.row.wrap", {}, btn("จุดเริ่มของผู้เล่น", () => pickCell("แตะช่องที่ให้ผู้เล่นเริ่ม", c => set({ start: c }))), btn(m.bg ? "เปลี่ยนรูปแผนที่" : "ใช้รูปแผนที่ของฉัน", () => upload(2400, (id, r) => { const w = m.w, hh = Math.max(4, Math.min(60, Math.round(w * r.h / r.w))); pushUndo(); E.apply(doc(), { dm: true }, { t: "mapset", map: m.id, set: { bg: id, h: hh } }); cmd({ t: "paint", map: m.id, g: " ", o: " ", cells: Array.from({ length: w * hh }, (_, i) => ({ x: i % w, y: Math.floor(i / w) })) }, { noUndo: true }); A.fit = true; toast("ใช้รูปแล้ว ปรับความกว้างให้ช่องตรงกับรูป และวาง “กั้นล่องหน” ตรงกำแพง", true); })), m.bg ? btn("เอารูปออก", () => set({ bg: "" }), "bare") : null), h("div.sec", {}, btn("ลบแผนที่นี้", () => { const id = m.id; if (cmd({ t: "mapdel", map: id })) { A.mapId = doc().maps[0].id; A.fit = true; A.sel = null; render(); } }, "risk"))], !live), h("div.sec", {}, btn("เพิ่มแผนที่", () => { if (cmd({ t: "mapadd", map: { name: "แผนที่ใหม่", w: 24, h: 16 } })) { A.mapId = doc().maps.at(-1).id; A.fit = true; A.sel = null; A.tool = "rect"; render(); } }))];
}
const campTab = () => [field("ชื่อเรื่อง", text(A.camp.title, v => cmd({ t: "title", title: v }))), field("เปิดเรื่อง (ขึ้นเต็มจอเมื่อเริ่มเล่น)", area(A.camp.intro, v => cmd({ t: "title", intro: v }), { rows: 7 })), h("div.sec", {}, h("h3.gap", {}, "เหตุการณ์ที่ใช้เป็นเงื่อนไข"), h("div.chips", {}, flagsOf().map(f => h("span.chip", {}, f)))), h("p.sec.small.soft", {}, "บันทึกอัตโนมัติในเบราว์เซอร์นี้")];

/* ---------- ฝั่งผู้เล่น ---------- */
const PDOT = { open: ["ok", ""], noroom: ["", "ไม่พบห้อง DM อาจยังไม่เปิด กำลังลองใหม่"], lost: ["", "หลุดจากห้อง กำลังต่อใหม่"], blocked: ["bad", "เครือข่ายนี้ต่อหา DM ไม่ได้ ลองใช้เน็ตมือถือ"], offline: ["bad", "ต่อระบบจับคู่ไม่ได้ กำลังลองใหม่"], closed: ["bad", "DM ปิดห้องแล้ว กำลังรอเปิดใหม่"], "": ["", "กำลังเข้าห้อง"] };
const playerTop = () => { const v = A.view, s = PDOT[A.status]; if (v) document.title = v.title + " | เปิดโต๊ะ"; return [btn("ออก", () => go("#"), "bare"), h("span.name", {}, v ? v.title : "เปิดโต๊ะ"), v ? h("span.soft.small", {}, v.map.name) : null, h("span.grow"), h("span.small.row", { role: "status" }, h("span.dot", { cls: s[0] }), s[1] || A.name)]; };
function playerPanel(p) {
  p.append(region(h("div.scroll", { cls: A.tab === "log" ? "log" : "", "aria-live": "polite" }), () => { const v = A.view; if (!v) return h("p.soft", {}, "รอ DM"); if (A.tab === "log") return v.log.map(logRow); if (A.tab === "party") return h("div.list", {}, v.party.filter(q => q.by || q.here).map(q => h("div.it", {}, pic(q, 42), h("div.grow", {}, h("b", {}, q.name), h("span.small.soft", {}, [q.by, "HP " + q.hp + "/" + q.max, ...q.conds].join("  ")), bar(q), dsBox(q))))); return mySheet(v); }, A.tab === "log"));
  if (A.tab === "log") p.append(region(h("div.act"), playerAct));
}
function playerAct() {
  const v = A.view, x = v && v.hero; if (!x) return null; const d = A.draft, say = () => { if ((d.say || "").trim()) send({ t: "say", text: d.say }); d.say = ""; render(); };
  return [h("div.row", {}, pic(x, 38), h("div.grow", {}, h("b", {}, x.name), h("span.soft.small", {}, "  HP " + x.hp + "/" + x.max + "  AC " + x.ac), bar(x)), btn("ตรวจดู", () => { A.act = A.act && A.act.k === "look" ? null : { k: "look" }; render(); }, A.act && A.act.k === "look" ? "on" : "")), x.attacks.length ? h("div.row", { style: "overflow-x:auto" }, x.attacks.map((a, i) => btn(a.name, () => { A.act = A.act && A.act.k === "attack" && A.act.i === i ? null : { k: "attack", tid: v.you.tid, i, name: a.name }; render(); }, A.act && A.act.k === "attack" && A.act.i === i ? "on" : "", { style: "flex:none", title: E.sgn(a.bonus) + " " + a.dmg })), btn("d20", () => send({ t: "roll", expr: "1d20" }), "", { style: "flex:none" })) : null,
  h("form.row", { onsubmit: e => { e.preventDefault(); e.target.querySelector("input").value = ""; say(); } }, h("input", { type: "text", value: d.say || "", placeholder: "บอกสิ่งที่ตัวละครทำหรือพูด", "aria-label": "ข้อความ", oninput: e => d.say = e.target.value }), h("button", { type: "submit" }, "ส่ง"))];
}
function mySheet(v) {
  const x = v.hero; if (!x) return h("p.soft", {}, "เลือกตัวละครก่อน"); const set = o => send({ t: "sheet", set: o });
  return [h("div.row.gap", {}, pic(x, 52), h("div.grow", {}, h("h2", {}, x.name), h("span.soft.small", {}, x.cls + "  AC " + x.ac + "  เดิน " + x.speed + " ช่อง"))), v.you.tid ? hpRow(x, v.you.tid) : null, dsBox(x), x.conds.length ? h("div.chips.gap", {}, x.conds.map(c => h("span.chip", {}, c))) : null, advPick(), h("div.ab", {}, Object.keys(E.ABIL).map(k => btn([h("b", {}, E.sgn(E.mod(x.abil[k]))), h("span", {}, E.ABIL[k])], () => send({ t: "roll", abil: k, prof: A.withProf, save: A.withSave, adv: A.adv })))), h("div.sec", {}, check("ทอยเป็น save", A.withSave, v => { A.withSave = v; if (v) A.withProf = false; render(); }), check("ใช้สกิลที่ถนัด (+" + x.prof + ")", A.withProf, v => { A.withProf = v; if (v) A.withSave = false; render(); })),
  h("div.sec", {}, h("h3.gap", {}, "โจมตี"), attacks(x, v.you.tid)), h("div.sec", {}, h("h3.gap", {}, "ของติดตัว"), chipsEd(x.items, i => set({ items: i }), "เพิ่มของ")), h("div.sec", {}, field("โน้ต เวท และความสามารถ", area(x.notes, n => set({ notes: n }), { rows: 5 })), x.link ? h("p", {}, h("a", { href: x.link, target: "_blank", rel: "noopener" }, "เปิดชีตบน D&D Beyond")) : null), fold("myhero", "แก้ข้อมูลตัวละคร", () => heroEd(x, set, true))];
}
const CLASS = { Fighter: ["knight", 12, 16, [16, 13, 15, 10, 12, 10], ["str", "con"], [at("ดาบยาว", 5, "1d8+3"), at("หอกซัด", 5, "1d6+3", 6)]], Rogue: ["rogue", 9, 14, [10, 16, 13, 14, 12, 12], ["dex", "int"], [at("มีดสั้น", 5, "1d4+3"), at("ธนูสั้น", 5, "1d6+3", 16)]], Wizard: ["mage", 7, 12, [8, 14, 13, 16, 13, 11], ["int", "wis"], [at("Fire Bolt", 5, "1d10", 24), at("ไม้เท้า", 1, "1d6")]], Cleric: ["priest", 10, 15, [13, 10, 14, 10, 16, 13], ["wis", "cha"], [at("กระบอง", 3, "1d6+1"), at("Sacred Flame", 5, "1d8", 12)]], Ranger: ["ranger", 11, 14, [12, 16, 13, 10, 15, 10], ["str", "dex"], [at("ธนูยาว", 5, "1d8+3", 30), at("ดาบสั้น", 5, "1d6+3")]], Barbarian: ["brute", 14, 14, [16, 14, 15, 8, 12, 10], ["str", "con"], [at("ขวานใหญ่", 5, "1d12+3")]] };
function claimBox(v) {
  const n = A.draft.new || (A.draft.new = { cls: "Fighter", name: "" }), free = v.party.filter(q => !(q.by && q.on)), mk = () => { const [art, max, ac, a, saves, attacks] = CLASS[n.cls]; send({ t: "create", hero: { name: n.name.trim() || "ผู้กล้าไร้ชื่อ", cls: n.cls, art, color: ["#3d6ea8", "#8a5aa8", "#2f8f9a", "#c2842a", "#a8483a", "#4f8a4c"][Math.floor(Math.random() * 6)], max, ac, saves, attacks, abil: Object.fromEntries(Object.keys(E.ABIL).map((k, i) => [k, a[i]])) } }); };
  return h("div.veil", { style: "position:absolute" }, h("div.dlg", {}, h("h2", {}, "คืนนี้คุณเป็นใคร"), h("div.list", {}, free.map(q => h("div.it", {}, pic(q, 48), h("div.grow", {}, h("b", {}, q.name), h("span.small.soft", {}, q.cls + "  HP " + q.max + "  AC " + q.ac)), btn("เล่นเป็น " + q.name, () => send({ t: "claim", hero: q.id }))))), h("div.sec", {}, h("h3.gap", {}, "หรือสร้างใหม่"), h("div.g2", {}, field("ชื่อ", h("input", { type: "text", maxLength: 40, value: n.name, oninput: e => n.name = e.target.value })), field("อาชีพ", pick(n.cls, Object.keys(CLASS).map(k => [k, k]), c => { n.cls = c; }))), btn("สร้างและเข้าเล่น", mk, "main"), h("p.small.soft", { style: "margin-top:8px" }, "แก้ค่าต่างๆ ให้ตรงกับชีตของคุณได้ทีหลัง"))));
}

/* ---------- สิ่งที่ลอยบนกระดาน ---------- */
const ov = {}; const slot = (k, key, fn) => { const o = ov[k] || (ov[k] = { key: null, el: null }); if (o.key === key) return; if (o.el && typing(o.el) && key && o.key && key.split("§")[0] === o.key.split("§")[0]) { dirty = true; return; } if (o.el) o.el.remove(); o.key = key; o.el = key ? fn() : null; if (o.el) board.el.append(o.el); };
function overlays() {
  const pal = palette(); if (ov.pal) { const t = ov.pal.scrollTop; ov.pal.remove(); ov.palTop = t; } ov.pal = pal; if (pal) { board.el.append(pal); pal.scrollTop = ov.palTop || 0; }
  const v = A.mode === "player" ? A.view : null, c = v ? v.combat : A.mode === "dm" && A.S.combat; board.el.classList.toggle("fighting", !!c);
  const order = c ? c.order.map(o => { if (v) return o; const f = E.find(A.S, o.tid); if (!f) return { name: "?", tid: "" }; const s = E.sheet(A.S, f.t); return { tid: o.tid, name: s.name, art: s.art, img: s.img, color: s.color, dead: f.t.dead, init: o.init }; }) : [], mine = v && c && c.order[c.i].tid && c.order[c.i].tid === v.you.tid;
  slot("fight", c ? JSON.stringify([order, c.i, c.round, c.left]) : "", () => { const el = h("div.fight", {}, h("span.r", {}, "รอบ " + c.round), order.map((o, i) => h("div.u", { cls: (i === c.i ? "now " : "") + (o.dead ? "dead" : "") }, o.art ? pic(o, 34) : h("div", { style: "width:34px;height:34px;border-radius:50%;background:#4a6880;display:grid;place-items:center" }, "?"), h("span", {}, o.name))), h("div.end", {}, h("span.small.soft", {}, "เดินได้อีก " + c.left + " ช่อง"), v ? (mine ? btn("จบเทิร์น", () => send({ t: "endturn" }), "main") : null) : [btn("ตาถัดไป", () => cmd({ t: "endturn" }), "main"), btn("จบการต่อสู้", () => cmd({ t: "combat", op: "end" }))])); setTimeout(() => { const n = el.querySelector(".now"); if (n && n.offsetLeft > el.clientWidth - 140) el.scrollLeft = n.offsetLeft - 80; }); return el; });
  const hint = A.pick ? A.pick.msg : A.act ? (A.act.k === "look" ? "แตะสิ่งที่อยากตรวจดู" : A.act.k === "walk" ? "แตะช่องปลายทาง กับดักระหว่างทางจะทำงาน" : "เลือกเป้าหมายของ " + A.act.name) : dmMode() ? HINT[A.tool] : "";
  slot("hint", hint && !A.talk ? hint + (A.pick || A.act ? 1 : 0) : "", () => h("div.hint", {}, hint, A.pick || A.act ? btn("ยกเลิก", () => { if (A.pick) A.pick.cancel(); A.act = null; render(); }) : null));
  slot("zoom", A.mode, () => h("div.zoom", {}, btn("−", () => board.zoom(.8), "", { "aria-label": "ซูมออก" }), btn("+", () => board.zoom(1.25), "", { "aria-label": "ซูมเข้า" }), btn("พอดี", () => { A.fit = true; render(); }, "", { style: "width:auto;padding:0 10px" })));
  slot("claim", v && !v.hero ? "claim§" + JSON.stringify(v.party.map(p => [p.id, p.on, p.name])) : "", () => claimBox(v));
  const p = v && v.pend[0]; slot("ask", p ? p.id + A.adv + (p.ds ? JSON.stringify(v.hero.ds) : "") : "", () => { const cv = h("canvas", { width: 220, height: 220, style: "width:110px;height:110px" }); D.die(cv.getContext("2d"), 20, "20", 110, 110, 98, 0); return h("div.ask", { role: "alertdialog" }, h("h2", {}, p.label || "ทอยเต๋า"), p.ds ? [h("p.soft", {}, "ได้ 10 ขึ้นไปคือผ่าน ไม่บวกค่าใด"), dsBox(v.hero)] : h("p.soft", {}, kindOf(p) + " " + E.sgn(E.mod(v.hero.abil[p.abil]) + (p.save && v.hero.saves.includes(p.abil) ? v.hero.prof : 0))), h("button.d20", { type: "button", "aria-label": "ทอย d20", onclick: () => send({ t: "answer", id: p.id, adv: A.adv }) }, cv), advPick(), btn("ทอย", () => { send({ t: "answer", id: p.id, adv: A.adv }); A.adv = 0; }, "main", { style: "width:100%" })); });
  const npc = v && A.talk && v.map.tokens.find(t => t.id === A.talk && t.talk), last = npc && [...v.log].reverse().find(e => e.k === "npc" && e.tid === npc.id); if (v && A.talk && !npc) A.talk = "";
  slot("talk", npc && !p ? npc.id + "§" + (last ? last.n : 0) + JSON.stringify(npc.talk) : "", () => { let q = ""; return h("div.talk", { role: "dialog", "aria-label": npc.name }, pic(npc, 64), h("div", {}, h("b", {}, npc.name), h("p.say", {}, last ? last.text : "…")), btn("ปิด", () => { A.talk = ""; render(); }, "x"), h("div.ops", {}, h("div.row.wrap", {}, npc.talk.map(o => btn(o.label, () => send({ t: "talk", tid: v.you.tid, npc: npc.id, topic: o.id })))), h("form.row", { onsubmit: e => { e.preventDefault(); if (q.trim()) send({ t: "talk", tid: v.you.tid, npc: npc.id, text: q }); q = ""; const i = e.target.querySelector("input"); i.value = ""; i.blur(); } }, h("input", { type: "text", placeholder: "หรือพิมพ์ถามเอง", "aria-label": "ถาม " + npc.name, oninput: e => q = e.target.value }), h("button.main", { type: "submit" }, "ถาม")))); });
  const foe = v && A.focus && v.map.tokens.find(t => t.id === A.focus); slot("focus", foe && !p && !A.talk ? foe.id + foe.hl + JSON.stringify(foe.conds) : "", () => h("div.talk", {}, pic(foe, 56), h("div", {}, h("b", {}, foe.name), h("p.say", {}, ["ล้มแล้ว", "ใกล้ล้มเต็มที", "บาดเจ็บหนัก", "มีแผลบ้าง", "ยังแข็งแรงดี"][foe.hl] + (foe.conds.length ? "  " + foe.conds.join(", ") : ""))), btn("ปิด", () => { A.focus = ""; render(); }, "x"), h("div.ops", {}, h("div.row.wrap", {}, foe.talk ? btn("คุยด้วย", () => openTalk(foe.id), "main") : null, foe.kind === "enemy" && v.hero ? v.hero.attacks.map((a, i) => btn("โจมตีด้วย" + a.name, () => { send({ t: "attack", tid: v.you.tid, target: foe.id, i, adv: A.adv }); A.focus = ""; render(); })) : null))));
  if (v && v.scene && v.scene.n > A.sceneSeen && v.hero && !p) { const s = v.scene; A.sceneSeen = s.n; box.set("scene." + A.room, s.n, "sessionStorage"); dialog(() => [s.title ? h("h2", {}, s.title) : null, h("p", {}, s.text), btn("เข้าใจแล้ว", closeDialog, "main")], { cls: "scene" }); }
}
const openTalk = id => { A.talk = id; A.focus = ""; send({ t: "talk", tid: A.view.you.tid, npc: id }); render(); };

/* ---------- เต๋าและเอฟเฟกต์ ---------- */
const tray = h("div.tray"), calm = matchMedia("(prefers-reduced-motion:reduce)");
function playFx(list) {
  for (const e of list) {
    if (e.k === "roll") cast(e);
    if (e.k === "float") board.floats.push({ ...e, at: performance.now() });
    if (e.k === "ping") board.floats.push({ ...e, ring: 1, at: performance.now() });
    if (e.k === "path" && e.pts.length > 1) board.paths.set(e.tid, { pts: e.pts, at: performance.now(), map: e.map });
    if (e.k === "turn" && A.mode === "player") { const mine = A.view && e.tid === A.view.you.tid; if (mine) { const f = h("div.flash", {}, "ตาของคุณ!"); board.el.append(f); setTimeout(() => f.remove(), 1700); } }
  }
  board.draw();
}
function cast(e) {
  const n = Math.min(8, e.dice.length), W = 46, cv = h("canvas", { width: n * W * 2, height: W * 2, style: `width:${n * W}px;height:${W}px;max-width:46vw;object-fit:contain` }), c = cv.getContext("2d"), t = h("span.t", {}, "…"), ok = e.ok === true ? "ok" : e.ok === false ? "no" : "", box = h("div.cast", {}, cv, t, h("div.l", {}, e.who ? h("b", {}, e.who) : null, h("div", {}, e.label || e.expr), h("em"))); tray.append(box); while (tray.children.length > 3) tray.firstChild.remove(); if (!tray.isConnected || tray.parentNode !== board.el) board.el.append(tray);
  const t0 = performance.now(), dur = calm.matches ? 0 : 620, tick = now => { const k = dur ? Math.min(1, (now - t0) / dur) : 1; c.clearRect(0, 0, cv.width, cv.height); e.dice.slice(0, n).forEach((d, i) => D.die(c, d.s, k < 1 ? 1 + Math.floor(Math.random() * d.s) : d.v, (i + .5) * W * 2, W, W * .86, (1 - k) ** 2 * (5 + i), { drop: d.drop })); if (k < 1 && box.isConnected) return requestAnimationFrame(tick); t.textContent = e.total; if (ok) { box.classList.add(ok); box.querySelector("em").textContent = e.crit ? "คริติคอล!" : ok === "ok" ? "สำเร็จ" : "ไม่สำเร็จ"; } }; requestAnimationFrame(tick); setTimeout(() => box.remove(), 4200);
}

/* ---------- กระดาน ---------- */
const board = (() => {
  const cv = document.createElement("canvas"), el = h("main.board", {}, cv), c = cv.getContext("2d"), S = D.S; cv.setAttribute("aria-label", "แผนที่"); let W = 1, H = 1, dpr = 1, layer = null, lkey = "", anim = 0, hover = null, drag = null, P = new Map(), pinch = null; const floats = [], paths = new Map(), pos = new Map();
  const size = () => { const r = el.getBoundingClientRect(), nd = Math.min(2, devicePixelRatio || 1); if (r.width < 2) return; const ch = W !== r.width || H !== r.height; W = r.width; H = r.height; dpr = nd; cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); if (ch && !A.cam.z) A.fit = true; draw(); };
  new ResizeObserver(size).observe(el);
  function scene() {
    if (A.mode === "player") { const v = A.view; if (!v) return null; return { m: v.map, toks: v.map.tokens, dm: false, vis: v.map.vis, zones: v.map.zones, me: v.you.tid, turn: v.combat && v.combat.order[v.combat.i].tid }; }
    const m = curMap(); if (!m) return null; return { m, dm: true, live: A.mode === "dm", toks: m.tokens.map(t => { const s = E.sheet(doc(), t); return { id: t.id, kind: t.kind, name: s.name, x: t.x, y: t.y, art: s.art, img: s.img, color: s.color, hp: s.hp, max: s.max, dead: t.dead, hidden: t.hidden, conds: s.conds }; }), zones: m.zones, turn: A.S && A.mode === "dm" && A.S.combat && E.turnOf(A.S) };
  }
  function fit(m) { const top = A.mode !== "home" && el.classList.contains("fighting") ? 80 : 0; let z = Math.min((W - 24) / (m.w * S), (H - 24 - top) / (m.h * S)); if (A.mode === "player" && z * S < 30) z = 34 / S; z = Math.max(.12, Math.min(1.6, z)); A.cam = { z, x: (W - m.w * S * z) / 2, y: top + (H - top - m.h * S * z) / 2 }; const me = A.mode === "player" && A.view.map.tokens.find(t => t.id === A.view.you.tid); if (me && (m.w * S * z > W || m.h * S * z > H)) look(me.x + .5, me.y + .5); A.fit = false; }
  const look = (x, y) => { A.cam.x = W / 2 - x * S * A.cam.z; A.cam.y = H / 2 - y * S * A.cam.z; };
  const zoom = (k, px = W / 2, py = H / 2) => { const a = A.cam, z = Math.max(.12, Math.min(3, a.z * k)); a.x = px - (px - a.x) * z / a.z; a.y = py - (py - a.y) * z / a.z; a.z = z; draw(); };
  const cell = e => { const r = cv.getBoundingClientRect(), x = (e.clientX - r.left - A.cam.x) / A.cam.z / S, y = (e.clientY - r.top - A.cam.y) / A.cam.z / S; return { x: Math.floor(x), y: Math.floor(y), fx: x, fy: y }; };
  let q = 0; const draw = () => { if (!q) q = requestAnimationFrame(now => { q = 0; paint(now); }); };
  function paint(now) {
    if (A.mode === "home" || !el.isConnected) return; const s = scene(); c.setTransform(dpr, 0, 0, dpr, 0, 0); c.fillStyle = "#21364a"; c.fillRect(0, 0, W, H); if (!s) return; const { m } = s; if (A.fit || !A.cam.z) fit(m); let busy = false;
    const key = (s.dm ? 1 : 0) + m.id + m.bg + m.w + "x" + m.h + m.g.join("") + m.o.join(""); if (key !== lkey) { layer = D.mapLayer(m, s.dm); lkey = key; }
    const z = A.cam.z; c.translate(A.cam.x, A.cam.y); c.scale(z, z); c.imageSmoothingQuality = "high"; const bg = D.image(m.bg, A.assets[m.bg]);
    if (s.dm) { c.fillStyle = "#1c2e40"; c.fillRect(0, 0, m.w * S, m.h * S); } if (bg) { c.drawImage(bg, 0, 0, m.w * S, m.h * S); if (!s.dm) { c.fillStyle = "#21364a"; for (let y = 0; y < m.h; y++) for (let x = 0; x < m.w; x++) if (m.g[y][x] === "?") c.fillRect(x * S - .5, y * S - .5, S + 1, S + 1); } } c.drawImage(layer, 0, 0);
    if (s.dm && A.mode === "edit") { c.strokeStyle = "rgba(181,198,208,.16)"; c.lineWidth = 1; c.beginPath(); for (let x = 0; x <= m.w; x++) { c.moveTo(x * S, 0); c.lineTo(x * S, m.h * S); } for (let y = 0; y <= m.h; y++) { c.moveTo(0, y * S); c.lineTo(m.w * S, y * S); } c.stroke(); }
    const veil = (f, a) => { c.fillStyle = "rgba(33,54,74," + a + ")"; for (let y = 0; y < m.h; y++) for (let x = 0; x < m.w; x++) if (f(y * m.w + x, x, y)) c.fillRect(x * S, y * S, S + .5, S + .5); };
    if (!s.dm && s.vis) veil((i, x, y) => s.vis[i] !== "1" && m.g[y][x] !== "?", .52); if (s.live && m.fog) veil(i => m.seen[i] !== "1", .42);
    for (const zz of s.zones) { const X = zz.x * S, Y = zz.y * S, w = zz.w * S, hh = zz.h * S, sel = A.sel && A.sel.k === "zone" && A.sel.id === zz.id; if (!s.dm) { c.setLineDash([9, 7]); c.strokeStyle = "#f2b63c"; c.lineWidth = 3; c.strokeRect(X + 3, Y + 3, w - 6, hh - 6); c.setLineDash([]); label(zz.name, X + w / 2, Y + hh + 11, 14, "#f2b63c", "#17293a"); continue; } const col = zz.off || (zz.done && zz.once && s.live) ? "110,130,145" : zz.when === "use" ? "47,143,154" : "224,90,90"; c.fillStyle = `rgba(${col},${sel ? .42 : .26})`; c.fillRect(X, Y, w, hh); c.strokeStyle = `rgb(${col})`; c.lineWidth = sel ? 5 : 2.5; c.strokeRect(X + 1.5, Y + 1.5, w - 3, hh - 3); if (z > .55 || sel) label(zz.name, X + w / 2, Y - 9, 13, `rgb(${col})`, "#fff"); }
    if (s.dm && A.mode === "edit") { c.strokeStyle = "#f2b63c"; c.lineWidth = 4; c.beginPath(); c.arc((m.start.x + .5) * S, (m.start.y + .5) * S, 17, 0, 7); c.stroke(); label("จุดเริ่ม", (m.start.x + .5) * S, (m.start.y + 1) * S + 8, 13, "#f2b63c", "#17293a"); }
    const live = new Set(s.toks.map(t => t.id)); for (const k of pos.keys()) if (!live.has(k)) pos.delete(k);
    for (const t of [...s.toks].sort((a, b) => (b.dead ? 1 : 0) - (a.dead ? 1 : 0) || a.y - b.y)) {
      let p = pos.get(t.id); if (!p || p.map !== m.id || calm.matches) p = { x: t.x, y: t.y, map: m.id }; const pa = paths.get(t.id);
      if (pa && pa.map === m.id && !calm.matches) { const k = (now - pa.at) / 95, i = Math.floor(k); if (i >= pa.pts.length - 1) { paths.delete(t.id); p = { ...pa.pts.at(-1), map: m.id }; } else { const a = pa.pts[Math.max(0, i)], b = pa.pts[Math.max(0, i) + 1], u = Math.max(0, k - i); p = { x: a.x + (b.x - a.x) * u, y: a.y + (b.y - a.y) * u, map: m.id }; } busy = true; } else { const dx = t.x - p.x, dy = t.y - p.y; if (Math.abs(dx) + Math.abs(dy) > .02) { p = { x: p.x + dx * .28, y: p.y + dy * .28, map: m.id }; busy = true; } else p = { x: t.x, y: t.y, map: m.id }; }
      if (drag && drag.k === "token" && drag.id === t.id && drag.moved) p = { x: drag.at.fx - .5, y: drag.at.fy - .5, map: m.id }; pos.set(t.id, p);
      const X = (p.x + .5) * S, Y = (p.y + .5) * S, sel = A.sel && A.sel.k === "token" && A.sel.id === t.id; c.globalAlpha = t.dead ? .45 : t.hidden ? .5 : 1; c.fillStyle = "rgba(23,41,58,.3)"; c.beginPath(); c.ellipse(X + 2, Y + 5, 20, 19, 0, 0, 7); c.fill();
      if (t.id === s.turn || sel || t.id === s.me) { c.strokeStyle = t.id === s.turn ? "#f2b63c" : sel ? "#17293a" : "#fff"; c.lineWidth = t.id === s.turn ? 6 : 4; c.beginPath(); c.arc(X, Y, 23.5, 0, 7); c.stroke(); } c.drawImage(D.portrait(t.art, t.color, 132, D.image(t.img, A.assets[t.img])), X - 22, Y - 22, 44, 44);
      if (t.dead) { c.globalAlpha = .9; c.strokeStyle = "#a8322e"; c.lineWidth = 5; c.beginPath(); c.moveTo(X - 13, Y - 13); c.lineTo(X + 13, Y + 13); c.moveTo(X + 13, Y - 13); c.lineTo(X - 13, Y + 13); c.stroke(); } c.globalAlpha = 1;
      const r = s.dm ? t.hp / t.max : t.hl / 4; if (!t.dead && (r < 1 || (s.live && t.kind === "enemy"))) { c.fillStyle = "#17293a"; c.fillRect(X - 20, Y + 17, 40, 7); c.fillStyle = r > .5 ? "#7fcfa6" : r > .25 ? "#f2b63c" : "#e05a5a"; c.fillRect(X - 18.5, Y + 18.5, 37 * r, 4); }
      if (z > .45 && !t.dead) label(t.name + (t.hidden ? " (ซ่อน)" : ""), X, Y + 32, 13, "rgba(23,41,58,.88)", "#edf2ee"); if (t.conds && t.conds.length && !t.dead) label(t.conds[0] + (t.conds.length > 1 ? " +" + (t.conds.length - 1) : ""), X, Y - 28, 11, "#f0807c", "#17293a");
    }
    if (A.act && A.act.k === "attack") { const me = s.toks.find(t => t.id === A.act.tid), a = me && (A.mode === "player" ? A.view.hero : E.sheet(A.S, E.find(A.S, me.id).t)).attacks[A.act.i]; if (a) { c.strokeStyle = "#e05a5a"; c.lineWidth = 3; c.setLineDash([10, 6]); if (a.range < 12) c.strokeRect((me.x - a.range) * S, (me.y - a.range) * S, (a.range * 2 + 1) * S, (a.range * 2 + 1) * S); c.setLineDash([]); for (const t of s.toks) if (t.id !== me.id && !t.dead && (s.dm || t.kind === "enemy") && E.cheb(t, me) <= a.range) { c.beginPath(); c.arc((t.x + .5) * S, (t.y + .5) * S, 26, 0, 7); c.stroke(); } } }
    if (A.cell && dmMode() && A.tab === "sel" && !A.sel) { c.strokeStyle = "#f2b63c"; c.lineWidth = 3; c.strokeRect(A.cell.x * S + 2, A.cell.y * S + 2, S - 4, S - 4); }
    if (hover && hover.x >= 0 && hover.y >= 0 && hover.x < m.w && hover.y < m.h) { c.strokeStyle = "rgba(23,41,58,.55)"; c.lineWidth = 2; c.strokeRect(hover.x * S + 1, hover.y * S + 1, S - 2, S - 2); } if (drag && drag.k === "rect") { const a = box4(drag); c.fillStyle = "rgba(242,182,60,.3)"; c.strokeStyle = "#f2b63c"; c.lineWidth = 3; c.fillRect(a.x * S, a.y * S, a.w * S, a.h * S); c.strokeRect(a.x * S, a.y * S, a.w * S, a.h * S); }
    for (let i = floats.length - 1; i >= 0; i--) { const f = floats[i], k = (now - f.at) / 1300; if (k >= 1) { floats.splice(i, 1); continue; } busy = true; if (f.map !== m.id) continue; const X = (f.x + .5) * S, Y = (f.y + .5) * S; c.globalAlpha = 1 - k * k; if (f.ring) { c.strokeStyle = "#f2b63c"; c.lineWidth = 5; c.beginPath(); c.arc(X, Y, 10 + k * 46, 0, 7); c.stroke(); } else { c.font = "700 30px 'IBM Plex Sans Thai',sans-serif"; c.textAlign = "center"; c.textBaseline = "middle"; c.lineWidth = 7; c.strokeStyle = "#17293a"; c.lineJoin = "round"; c.strokeText(f.text, X, Y - 20 - k * 30); c.fillStyle = f.bad ? "#ff8d86" : "#8be0b4"; c.fillText(f.text, X, Y - 20 - k * 30); } c.globalAlpha = 1; }
    if (busy) draw();
  }
  function label(t, x, y, px, back, ink) { const k = Math.max(1, .8 / A.cam.z); px *= k; c.font = "600 " + px + "px 'IBM Plex Sans Thai',sans-serif"; const w = c.measureText(t).width + px * .8; c.fillStyle = back; c.beginPath(); c.roundRect(x - w / 2, y - px * .75, w, px * 1.5, px * .3); c.fill(); c.fillStyle = ink; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText(t, x, y + px * .06); }
  const box4 = d => { const x = Math.min(d.a.x, d.at.x), y = Math.min(d.a.y, d.at.y); return { x, y, w: Math.abs(d.a.x - d.at.x) + 1, h: Math.abs(d.a.y - d.at.y) + 1 }; };
  const clip = (p, m) => ({ ...p, x: Math.max(0, Math.min(m.w - 1, p.x)), y: Math.max(0, Math.min(m.h - 1, p.y)) }), tokAt = p => { const s = scene(), l = s.toks.filter(t => t.x === p.x && t.y === p.y); return l.find(t => !t.dead) || l[0]; };
  const brush = (cells, u) => cmd({ t: "paint", map: A.mapId, cells, [A.brush.l]: A.brush.c }, { noUndo: !u });
  cv.addEventListener("pointerdown", e => {
    if (document.activeElement && document.activeElement !== document.body) document.activeElement.blur(); cv.setPointerCapture(e.pointerId); P.set(e.pointerId, e); const s = scene(); if (!s) return;
    if (P.size === 2) { const [a, b] = [...P.values()]; pinch = { d: Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY), x: (a.clientX + b.clientX) / 2, y: (a.clientY + b.clientY) / 2 }; drag = null; return; } if (P.size > 2) return;
    const p = cell(e), base = { a: p, at: p, sx: e.clientX, sy: e.clientY, cx: A.cam.x, cy: A.cam.y, moved: false }; if (e.button === 1 || e.button === 2) { drag = { ...base, k: "pan" }; return; }
    const inn = p.x >= 0 && p.y >= 0 && p.x < s.m.w && p.y < s.m.h;
    if (!dmMode() || A.pick || A.act || A.tool === "select" || A.tool === "spawn" || !inn) { const t = dmMode() && !A.pick && !A.act && A.tool === "select" && inn && tokAt(p); drag = t ? { ...base, k: "token", id: t.id } : { ...base, k: "pan" }; return; }
    if (A.tool === "paint") { pushUndo(); drag = { ...base, k: "paint" }; brush([{ x: p.x, y: p.y }]); return; } drag = { ...base, k: "rect" }; draw();
  });
  cv.addEventListener("pointermove", e => {
    if (P.has(e.pointerId)) P.set(e.pointerId, e); const s = scene(); if (!s) return;
    if (pinch && P.size === 2) { const [a, b] = [...P.values()], d = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY), x = (a.clientX + b.clientX) / 2, y = (a.clientY + b.clientY) / 2, r = cv.getBoundingClientRect(); A.cam.x += x - pinch.x; A.cam.y += y - pinch.y; zoom(d / pinch.d, x - r.left, y - r.top); pinch = { d, x, y }; return; }
    const p = cell(e); if (e.pointerType === "mouse" && (!hover || hover.x !== p.x || hover.y !== p.y)) { hover = p; draw(); } if (!drag) return; if (Math.hypot(e.clientX - drag.sx, e.clientY - drag.sy) > 6) drag.moved = true;
    if (drag.k === "pan" && drag.moved) { A.cam.x = drag.cx + e.clientX - drag.sx; A.cam.y = drag.cy + e.clientY - drag.sy; } else if (drag.k === "paint") { const q = clip(p, s.m), o = drag.at, n = Math.max(Math.abs(q.x - o.x), Math.abs(q.y - o.y)); if (n) brush(Array.from({ length: n }, (_, i) => ({ x: Math.round(o.x + (q.x - o.x) * (i + 1) / n), y: Math.round(o.y + (q.y - o.y) * (i + 1) / n) }))); drag.at = q; return; } drag.at = drag.k === "rect" ? clip(p, s.m) : p; draw();
  });
  const up = e => {
    P.delete(e.pointerId); if (pinch) { if (!P.size) pinch = null; drag = null; return; } const d = drag; drag = null; if (!d || e.type === "pointercancel") return draw(); const s = scene(); if (!s) return; const p = cell(e), inn = p.x >= 0 && p.y >= 0 && p.x < s.m.w && p.y < s.m.h;
    if (d.k === "token" && d.moved) { if (inn) cmd({ t: "place", tid: d.id, x: p.x, y: p.y }); else draw(); return; }
    if (d.k === "rect") { const r = box4(d); if (A.tool === "rect") brush(Array.from({ length: r.w * r.h }, (_, i) => ({ x: r.x + i % r.w, y: r.y + Math.floor(i / r.w) })), true); else if (A.tool === "zone") addZone({ ...r, when: "enter" }); else cmd({ t: "fog", map: A.mapId, ...r, on: A.tool === "fogon" }); return draw(); } if (d.moved || !inn || d.k === "paint") return draw(); (dmMode() ? dmTap : playerTap)({ x: p.x, y: p.y }, s);
  };
  cv.addEventListener("pointerup", up); cv.addEventListener("pointercancel", up); cv.addEventListener("pointerleave", () => { hover = null; draw(); }); cv.addEventListener("contextmenu", e => e.preventDefault());
  cv.addEventListener("wheel", e => { e.preventDefault(); const r = cv.getBoundingClientRect(); zoom(Math.exp(-e.deltaY * (e.ctrlKey ? .01 : .0014)), e.clientX - r.left, e.clientY - r.top); }, { passive: false });
  function dmTap(p, s) {
    if (A.pick) return A.pick.cb(p); if (A.act) { const a = A.act, t = tokAt(p); if (a.k === "walk") { A.act = null; cmd({ t: "move", tid: a.tid, ...p }); return; } if (!t || t.id === a.tid) return toast("แตะที่ตัวละครเป้าหมาย"); A.act = null; cmd({ t: "attack", tid: a.tid, target: t.id, i: a.i, adv: A.adv }); return; }
    if (A.tool === "spawn") { if (!A.spawn) return toast("เลือกตัวละครจากรายการก่อน"); cmd({ t: "tokenadd", map: A.mapId, token: { ...A.spawn, ...p } }); A.sel = { k: "token", id: curMap().tokens.at(-1).id }; A.tab = "sel"; return render(); }
    const t = tokAt(p), z = s.zones.filter(z => E.inZone(z, p.x, p.y)).sort((a, b) => a.w * a.h - b.w * b.h), i = A.sel && A.sel.k === "zone" ? z.findIndex(q => q.id === A.sel.id) : -1; A.cell = null; if (t) A.sel = { k: "token", id: t.id }; else if (z.length && i < z.length - 1) A.sel = { k: "zone", id: z[i + 1].id }; else { A.sel = null; A.cell = p; } A.tab = "sel"; render();
  }
  function playerTap(p, s) {
    const v = A.view, tid = v.you.tid; if (!tid) return; const t = tokAt(p), o = s.m.o[p.y][p.x];
    if (A.act && A.act.k === "look") { A.act = null; send({ t: "examine", tid, ...p }); return render(); } if (A.act && A.act.k === "attack") { if (!t || t.kind !== "enemy") return toast("แตะที่ศัตรู"); send({ t: "attack", tid, target: t.id, i: A.act.i, adv: A.adv }); A.act = null; return render(); }
    if (s.m.g[p.y][p.x] === "?") return toast("ยังไม่เคยเห็นตรงนั้น"); A.focus = ""; A.talk = "";
    if (t && t.id !== tid && t.kind !== "hero" && !t.dead) { if (t.kind === "npc" && t.talk) return openTalk(t.id); A.focus = t.id; return render(); } if ("DdL".includes(o)) { if (o !== "d") return send({ t: "door", tid, ...p }); } else if (E.OBJ[o] && E.OBJ[o][1]) { if (o === "#" || o === "T") return toast("กดปุ่ม “ตรวจดู” ก่อน ถ้าอยากสำรวจตรงนั้น"); return send({ t: "examine", tid, ...p }); } if (t && t.id === tid) return; send({ t: "move", tid, ...p });
  }
  D.onImage = draw; return { el, size, draw, floats, paths, zoom, look, fitNow: fit };
})();
addEventListener("keydown", e => { const a = document.activeElement, w = a && /INPUT|TEXTAREA|SELECT/.test(a.tagName); if (e.key === "Escape") { if (veil && !veil.querySelector("input:not([readonly])")) closeDialog(); else if (A.pick) A.pick.cancel(); else { A.act = null; A.talk = A.focus = ""; render(); } } if (!w && dmMode() && (e.ctrlKey || e.metaKey) && e.code === "KeyZ") { e.preventDefault(); undo(); } if (!w && dmMode() && (e.key === "Delete" || e.key === "Backspace") && A.sel) { const s = A.sel, f = s.k === "token" && E.find(doc(), s.id); if (f && f.t.kind === "hero") return; A.sel = null; cmd(s.k === "zone" ? { t: "zonedel", zid: s.id } : { t: "tokendel", tid: s.id }); } });
addEventListener("hashchange", route); if (document.fonts) document.fonts.ready.then(() => board.draw());
window.__app = () => A; route();
})();

/* กติกาและสถานะทั้งหมด ไม่ยุ่งกับหน้าจอ */
(function (root) {
"use strict";
const GROUND = {
  " ": "ว่าง", ".": "พื้นหิน", "=": "พื้นไม้", ",": "หญ้า", ":": "ทางดิน", "_": "ทราย", "~": "น้ำตื้น", "w": "น้ำลึก", "l": "ลาวา"
};
const OBJ = {
  "#": ["กำแพง", 1, 1], "D": ["ประตูปิด", 1, 1], "d": ["ประตูเปิด", 0, 0], "L": ["ประตูล็อก", 1, 1], "S": ["ประตูลับ", 1, 1],
  "T": ["ต้นไม้", 1, 1], "%": ["พุ่มไม้", 0, 1], "o": ["เสา", 1, 1], "X": ["รูปปั้น", 1, 0], "C": ["หีบ", 1, 0], "c": ["หีบเปิด", 1, 0],
  "B": ["ถัง", 1, 0], "t": ["โต๊ะ", 1, 0], "h": ["เตียง", 1, 0], "f": ["กองไฟ", 1, 0], "W": ["บ่อน้ำ", 1, 0], "k": ["คันโยก", 1, 0],
  "b": ["ระฆัง", 1, 0], "g": ["หลุมศพ", 1, 0], "n": ["รั้ว", 1, 0], "*": ["เศษหิน", 0, 0], "^": ["หนาม", 0, 0],
  "<": ["บันไดขึ้น", 0, 0], ">": ["บันไดลง", 0, 0], "x": ["กั้นล่องหน", 1, 1]
};
const ABIL = { str: "แรง (STR)", dex: "คล่อง (DEX)", con: "ทน (CON)", int: "ปัญญา (INT)", wis: "สังเกต (WIS)", cha: "เสน่ห์ (CHA)" };
const ARTS = ["knight", "mage", "rogue", "priest", "ranger", "brute", "villager", "elder", "child", "merchant", "guard", "goblin", "skeleton", "wolf", "spider", "slime", "ghost", "dragon", "frog"];
const EFFECTS = {
  say: "บรรยายให้ทุกคน", tell: "กระซิบคนที่โดน", scene: "ขึ้นฉากบรรยายเต็มจอ", note: "เตือน DM", save: "ทอยป้องกัน (save)", check: "ทอยทดสอบ (check)",
  damage: "โดนดาเมจ", heal: "ฟื้นเลือด", cond: "ติดสถานะ", give: "ได้ของ", flag: "จดจำเหตุการณ์", tile: "เปลี่ยนช่องบนแผนที่", reveal: "เปิดหมอก",
  show: "ให้ตัวละครปรากฏ", hide: "ให้ตัวละครหายไป", move: "ย้ายไปที่อื่น", combat: "เริ่มต่อสู้"
};
const WHEN = { enter: "เดินเข้าพื้นที่", use: "ตรวจดูหรือใช้งาน", leave: "เดินออกจากพื้นที่", turn: "เริ่มเทิร์นในพื้นที่", clear: "ศัตรูในแผนที่ล้มหมด" };
const MAXSIDE = 60, VIS = 9;

let seq = 0;
const uid = p => p + Date.now().toString(36).slice(-4) + (seq++).toString(36) + Math.floor(Math.random() * 1296).toString(36);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const int = (v, d, a, b) => { v = Math.round(Number(v)); if (!Number.isFinite(v)) v = d; return clamp(v, a, b); };
const str = (v, n) => (typeof v === "string" || typeof v === "number") ? String(v).slice(0, n) : "";
const arr = v => Array.isArray(v) ? v : [];
const obj = v => v && typeof v === "object" && !Array.isArray(v) ? v : {};
const clone = v => JSON.parse(JSON.stringify(v));
const color = (v, d) => /^#[0-9a-f]{6}$/i.test(v) ? v : d;
const mod = s => Math.floor((s - 10) / 2);
const sgn = n => (n >= 0 ? "+" : "−") + Math.abs(n);
const cheb = (a, b) => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));

/* ---------- ลูกเต๋า ---------- */
const defaultRng = () => {
  const c = root.crypto;
  if (c && c.getRandomValues) return c.getRandomValues(new Uint32Array(1))[0] / 4294967296;
  return Math.random();
};
function parseDice(s) {
  s = str(s, 40).toLowerCase().replace(/\s/g, "").replace(/−/g, "-");
  if (!s || !/^[+-]?(\d*d\d+|\d+)([+-](\d*d\d+|\d+))*$/.test(s)) return null;
  const parts = [];
  for (const m of s.matchAll(/([+-]?)(\d*d\d+|\d+)/g)) {
    const neg = m[1] === "-" ? -1 : 1;
    if (m[2].includes("d")) {
      const [n, d] = m[2].split("d"); const cnt = n === "" ? 1 : +n;
      if (cnt < 1 || cnt > 40 || +d < 2 || +d > 100) return null;
      parts.push({ n: cnt, d: +d, neg });
    } else parts.push({ k: neg * Math.min(+m[2], 999) });
  }
  return parts.length > 8 ? null : parts;
}
function rollDice(s, rng, opt = {}) {
  const parts = parseDice(s); if (!parts) return null;
  const dice = []; let total = 0, flat = 0;
  for (const p of parts) {
    if (p.k !== undefined) { flat += p.k; total += p.k; continue; }
    const one = () => 1 + Math.floor(rng() * p.d);
    const n = opt.crit ? p.n * 2 : p.n;
    if (p.d === 20 && p.n === 1 && (opt.adv === 1 || opt.adv === -1)) {
      const a = one(), b = one(), pick = opt.adv > 0 ? Math.max(a, b) : Math.min(a, b);
      dice.push({ s: 20, v: pick }, { s: 20, v: a === pick ? b : a, drop: 1 }); total += pick * p.neg; continue;
    }
    for (let i = 0; i < n; i++) { const v = one(); dice.push({ s: p.d, v }); total += v * p.neg; }
  }
  return { dice, flat, total, expr: str(s, 40) };
}

/* ---------- ทำข้อมูลให้ถูกแบบเสมอ (ไฟล์จาก AI หรือคนอื่น) ---------- */
function normEffects(list, warn, depth = 0) {
  const out = [];
  if (depth > 5) return out;
  for (const r of arr(list).slice(0, 30)) {
    const e = obj(r), t = e.t || e.type;
    if (!EFFECTS[t]) { warn("ไม่รู้จักผลแบบ “" + str(t, 30) + "” จึงข้ามไป"); continue; }
    const o = { t };
    const who = ["self", "party", "zone"].includes(e.who) ? e.who : "self";
    if (["say", "tell", "scene", "note"].includes(t)) o.text = str(e.text, 1500);
    if (t === "save" || t === "check") {
      o.abil = ABIL[e.abil] ? e.abil : (t === "save" ? "dex" : "wis"); o.dc = int(e.dc, 12, 1, 40); o.label = str(e.label, 80); o.who = who;
      o.pass = normEffects(e.pass, warn, depth + 1); o.fail = normEffects(e.fail, warn, depth + 1);
    }
    if (t === "damage" || t === "heal") {
      o.dice = parseDice(e.dice) ? str(e.dice, 40) : "1d6"; o.who = who;
      if (e.dice !== undefined && !parseDice(e.dice)) warn("ลูกเต๋า “" + str(e.dice, 20) + "” ใช้ไม่ได้ เปลี่ยนเป็น 1d6");
      if (t === "damage") o.type = str(e.t ? e.type : e.kind, 30);
    }
    if (t === "cond") { o.name = str(e.name, 30) || "มึนงง"; o.who = who; o.off = !!e.off; }
    if (t === "give") o.item = str(e.item, 60) || "ของลึกลับ";
    if (t === "flag") { o.name = str(e.name, 40) || "เหตุการณ์"; o.on = e.on !== false; }
    if (t === "tile") { o.x = int(e.x, 0, 0, 59); o.y = int(e.y, 0, 0, 59); o.o = e.o === undefined ? "d" : (OBJ[e.o] ? e.o : " "); if (GROUND[e.g]) o.g = e.g; }
    if (t === "reveal") { o.x = int(e.x, 0, 0, 59); o.y = int(e.y, 0, 0, 59); o.w = int(e.w, 3, 1, 60); o.h = int(e.h, 3, 1, 60); }
    if (t === "show" || t === "hide") o.token = str(e.token, 40);
    if (t === "move") { o.map = str(e.map, 40); o.x = int(e.x, 1, 0, 59); o.y = int(e.y, 1, 0, 59); o.who = who; }
    out.push(o);
  }
  return out;
}
const normConds = l => arr(l).slice(0, 8).map(r => {
  r = obj(r);
  if (r.item) return { item: str(r.item, 60), is: r.is !== false };
  if (r.flag) return { flag: str(r.flag, 40), is: r.is !== false };
}).filter(Boolean);
const normAttacks = l => arr(l).slice(0, 8).map(r => {
  r = obj(r);
  return { name: str(r.name, 40) || "โจมตี", bonus: int(r.bonus, 3, -5, 20), dmg: parseDice(r.dmg) ? str(r.dmg, 30) : "1d6", range: int(r.range, 1, 1, 60) };
});
const normScript = r => {
  r = obj(r);
  return {
    greet: str(r.greet, 600), fallback: str(r.fallback, 400), live: !!r.live, secret: str(r.secret, 800),
    topics: arr(r.topics).slice(0, 24).map(t => {
      t = obj(t);
      return { id: str(t.id, 40) || uid("q"), label: str(t.label, 80) || "เรื่องหนึ่ง", keys: arr(t.keys).slice(0, 12).map(k => str(k, 30).trim()).filter(Boolean), text: str(t.text, 1200), if: normConds(t.if), do: t.do };
    })
  };
};
function normHero(r) {
  r = obj(r); const ab = obj(r.abil), max = int(r.max ?? r.hp, 10, 1, 999), out = {};
  for (const k in ABIL) out[k] = int(ab[k], 10, 1, 30);
  const h = {
    id: str(r.id, 40) || uid("h"), name: str(r.name, 40) || "ผู้กล้าไร้ชื่อ", cls: str(r.cls, 40), art: ARTS.includes(r.art) ? r.art : "knight", img: str(r.img, 40), color: color(r.color, "#3d8f7a"),
    max, hp: int(r.hp, max, 0, max), ac: int(r.ac, 12, 1, 40), speed: int(r.speed, 6, 1, 30), prof: int(r.prof, 2, 0, 10), abil: out, saves: arr(r.saves).filter(k => ABIL[k]),
    attacks: normAttacks(r.attacks), items: arr(r.items).slice(0, 40).map(i => str(i, 60)).filter(Boolean), conds: arr(r.conds).slice(0, 10).map(i => str(i, 30)).filter(Boolean),
    notes: str(r.notes, 1500), link: /^https:\/\/(www\.)?dndbeyond\.com\//.test(r.link) ? str(r.link, 200) : ""
  };
  if (h.hp <= 0 && r.ds) h.ds = normDs(r.ds);
  return h;
}
const normDs = d => { d = obj(d); return { s: int(d.s, 0, 0, 3), f: int(d.f, 0, 0, 3), end: ["stable", "dead"].includes(d.end) ? d.end : "" }; };
function normToken(r) {
  r = obj(r); const kind = ["npc", "enemy", "hero"].includes(r.kind) ? r.kind : "npc", max = int(r.max ?? r.hp, 8, 1, 999);
  const t = {
    id: str(r.id, 40) || uid("t"), kind, name: str(r.name, 40) || (kind === "enemy" ? "ศัตรู" : "ชาวบ้าน"), x: int(r.x, 0, 0, 59), y: int(r.y, 0, 0, 59),
    art: ARTS.includes(r.art) ? r.art : (kind === "enemy" ? "goblin" : "villager"), img: str(r.img, 40), color: color(r.color, kind === "enemy" ? "#b8473f" : "#c98a2b"),
    max, hp: int(r.hp, max, 0, max), ac: int(r.ac, 11, 1, 40), speed: int(r.speed, 6, 0, 30), init: int(r.init, 1, -5, 20), hidden: !!r.hidden,
    attacks: normAttacks(r.attacks), conds: arr(r.conds).slice(0, 10).map(i => str(i, 30)).filter(Boolean), script: normScript(r.script)
  };
  if (kind === "hero") t.heroId = str(r.heroId, 40);
  if (r.dead) t.dead = true;
  return t;
}
const normZone = (r, warn) => {
  r = obj(r);
  return {
    id: str(r.id, 40) || uid("z"), name: str(r.name, 60) || "พื้นที่", x: int(r.x, 0, 0, 59), y: int(r.y, 0, 0, 59), w: int(r.w, 1, 1, 60), h: int(r.h, 1, 1, 60),
    when: WHEN[r.when] ? r.when : "enter", if: normConds(r.if), once: r.once !== false, ask: !!r.ask, shown: !!r.shown, off: !!r.off, done: !!r.done, do: normEffects(r.do, warn)
  };
};
const rowsOf = (v, w, h, ok) => {
  const src = arr(v), out = [];
  for (let y = 0; y < h; y++) { const s = str(src[y], 200).padEnd(w, " ").slice(0, w); out.push([...s].map(c => ok(c) ? c : " ").join("")); }
  return out;
};
function normMap(r, warn) {
  r = obj(r); let g, o, w, h; const name = str(r.name, 60) || "แผนที่";
  if (Array.isArray(r.rows) && r.rows.length) {
    const rows = r.rows.map(s => str(s, 200)).slice(0, MAXSIDE); h = Math.max(4, rows.length); w = clamp(Math.max(...rows.map(s => s.length)), 4, MAXSIDE);
    if (rows.some(s => s.length !== rows[0].length)) warn("แผนที่ “" + name + "” แต่ละแถวยาวไม่เท่ากัน เติมช่องว่างให้แล้ว");
    const base = GROUND[r.floor] && r.floor !== " " ? r.floor : "."; g = []; o = [];
    for (let y = 0; y < h; y++) {
      let gl = "", ol = "", last = base; const s = (rows[y] || "").padEnd(w, " ");
      for (const c of s.slice(0, w)) {
        if (GROUND[c]) { gl += c; ol += " "; last = c === " " ? base : c; }
        else if (OBJ[c]) { gl += c === "T" ? base : last; ol += c; }
        else { gl += base; ol += " "; warn("แผนที่ “" + name + "” มีสัญลักษณ์ “" + c + "” ที่ไม่รู้จัก ใช้เป็นพื้นแทน"); }
      }
      g.push(gl); o.push(ol);
    }
  } else {
    h = int(r.h ?? arr(r.g).length, 16, 4, MAXSIDE); w = int(r.w ?? str(arr(r.g)[0], 200).length, 22, 4, MAXSIDE);
    g = rowsOf(r.g, w, h, c => !!GROUND[c]); o = rowsOf(r.o, w, h, c => !!OBJ[c]);
  }
  const m = { id: str(r.id, 40) || uid("m"), name, w, h, g, o, bg: str(r.bg, 40), fog: r.fog !== false, notes: str(r.notes, 3000), start: { x: int(obj(r.start).x, 1, 0, w - 1), y: int(obj(r.start).y, 1, 0, h - 1) }, seen: "", tokens: [], zones: [] };
  m.seen = typeof r.seen === "string" && r.seen.length === w * h && /^[01]*$/.test(r.seen) ? r.seen : "0".repeat(w * h);
  m.tokens = arr(r.tokens).slice(0, 120).map(t => {
    t = normToken(t); for (const q of t.script.topics) q.do = normEffects(q.do, warn);
    if (t.x >= w || t.y >= h) { warn("“" + t.name + "” อยู่นอกแผนที่ ย้ายเข้ามาแล้ว"); t.x = Math.min(t.x, w - 1); t.y = Math.min(t.y, h - 1); } return t;
  });
  m.zones = arr(r.zones).slice(0, 120).map(z => normZone(z, warn));
  return m;
}
const okAsset = v => typeof v === "string" && v.length < 6e6 && /^data:image\/(png|jpeg|webp|gif);base64,[A-Za-z0-9+/=]+$/.test(v);
function normalize(raw) {
  const seen = new Set(), warnings = [], warn = m => { if (!seen.has(m) && warnings.length < 40) { seen.add(m); warnings.push(m); } };
  raw = obj(raw);
  const c = { fmt: "poedto", v: 1, id: str(raw.id, 40) || uid("c"), title: str(raw.title, 80) || "แคมเปญใหม่", intro: str(raw.intro, 2000), maps: arr(raw.maps).slice(0, 30).map(m => normMap(m, warn)), heroes: arr(raw.heroes).slice(0, 16).map(normHero), flags: {}, assets: {} };
  for (const k in obj(raw.flags)) if (raw.flags[k]) c.flags[str(k, 40)] = true;
  for (const k of Object.keys(obj(raw.assets)).slice(0, 80)) if (okAsset(raw.assets[k])) c.assets[str(k, 40)] = raw.assets[k]; else warn("รูปบางรูปใช้ไม่ได้ จึงไม่ได้นำเข้า");
  if (!c.maps.length) { c.maps.push(normMap({ name: "แผนที่แรก", w: 24, h: 16 }, warn)); if (raw.maps !== undefined) warn("ไม่พบแผนที่ที่ใช้ได้ สร้างแผนที่เปล่าให้แล้ว"); }
  const mapIds = new Set(), tokIds = new Set();
  for (const m of c.maps) { if (mapIds.has(m.id)) m.id = uid("m"); mapIds.add(m.id); for (const t of m.tokens) { if (tokIds.has(t.id)) t.id = uid("t"); tokIds.add(t.id); } }
  const walk = (l, where) => { for (const e of l) { if (e.t === "move" && !mapIds.has(e.map)) { warn("“" + where + "” จะย้ายไปแผนที่ที่ไม่มีอยู่"); e.map = c.maps[0].id; } if ((e.t === "show" || e.t === "hide") && !tokIds.has(e.token)) warn("“" + where + "” อ้างถึงตัวละครที่ไม่มีอยู่"); if (e.pass) walk(e.pass, where); if (e.fail) walk(e.fail, where); } };
  for (const m of c.maps) { m.zones.forEach(z => walk(z.do, z.name)); m.tokens.forEach(t => t.script.topics.forEach(q => walk(q.do, t.name))); }
  return { camp: c, warnings };
}

/* ---------- ตัวช่วยอ่านสถานะ ---------- */
const inMap = (m, x, y) => x >= 0 && y >= 0 && x < m.w && y < m.h;
const at = (m, l, x, y) => m[l][y][x];
function setAt(m, l, x, y, c) { if (inMap(m, x, y)) m[l][y] = m[l][y].slice(0, x) + c + m[l][y].slice(x + 1); }
const blocksMove = (m, x, y) => { if (!inMap(m, x, y)) return true; const o = OBJ[at(m, "o", x, y)], g = at(m, "g", x, y); return (o && o[1] === 1) || g === "w" || (g === " " && !m.bg); };
const blocksSight = (m, x, y) => { const o = OBJ[at(m, "o", x, y)]; return !!(o && o[2]); };
const mapById = (S, id) => S.maps.find(m => m.id === id);
const mapOf = (S, tid) => S.maps.find(m => m.tokens.some(t => t.id === tid));
function find(S, tid) { for (const m of S.maps) for (const t of m.tokens) if (t.id === tid) return { m, t }; return null; }
const heroOf = (S, t) => t && t.kind === "hero" ? S.heroes.find(h => h.id === t.heroId) : null;
const sheet = (S, t) => heroOf(S, t) || t;
const heroToken = (S, hid) => { for (const m of S.maps) for (const t of m.tokens) if (t.kind === "hero" && t.heroId === hid) return { m, t }; return null; };
const inZone = (z, x, y) => x >= z.x && y >= z.y && x < z.x + z.w && y < z.y + z.h;

function sightLine(m, ax, ay, bx, by) {
  const n = Math.max(Math.abs(bx - ax), Math.abs(by - ay));
  for (let i = 1; i < n; i++) if (blocksSight(m, Math.round(ax + (bx - ax) * i / n), Math.round(ay + (by - ay) * i / n))) return false;
  return true;
}
function visible(S, m) {
  const v = new Uint8Array(m.w * m.h);
  if (!m.fog) return v.fill(1);
  for (const t of m.tokens) {
    if (t.kind !== "hero") continue;
    for (let y = Math.max(0, t.y - VIS); y <= Math.min(m.h - 1, t.y + VIS); y++) for (let x = Math.max(0, t.x - VIS); x <= Math.min(m.w - 1, t.x + VIS); x++) {
      if (v[y * m.w + x] || (x - t.x) ** 2 + (y - t.y) ** 2 > (VIS + .5) ** 2 || blocksSight(m, x, y)) continue;
      if (sightLine(m, t.x, t.y, x, y)) v[y * m.w + x] = 1;
    }
  }
  const lit = v.slice();
  for (let y = 0; y < m.h; y++) for (let x = 0; x < m.w; x++) if (lit[y * m.w + x]) for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (inMap(m, x + dx, y + dy) && blocksSight(m, x + dx, y + dy)) v[(y + dy) * m.w + x + dx] = 1;
  return v;
}
function remember(S, m) { const v = visible(S, m); let s = ""; for (let i = 0; i < v.length; i++) s += v[i] || m.seen[i] === "1" ? "1" : "0"; m.seen = s; }

/* หาเส้นทางเดิน 8 ทิศ ไม่ลัดมุมกำแพง */
function findPath(m, from, to, opt = {}) {
  const { max = 200, near = 0, known = null, pass = () => true } = opt, W = m.w, id = (x, y) => y * W + x;
  const goal = (x, y) => Math.max(Math.abs(x - to.x), Math.abs(y - to.y)) <= near;
  const occupied = (x, y) => m.tokens.some(t => t.x === x && t.y === y && !t.dead && !(t.x === from.x && t.y === from.y) && !t.hidden);
  if (near && goal(from.x, from.y)) return [];
  const prev = new Int32Array(W * m.h).fill(-2), q = [[from.x, from.y, 0]]; prev[id(from.x, from.y)] = -1;
  const D = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];
  for (let i = 0; i < q.length; i++) {
    const [x, y, d] = q[i];
    if (d && goal(x, y) && !occupied(x, y)) { const out = []; let c = id(x, y); while (prev[c] !== -1) { out.push({ x: c % W, y: Math.floor(c / W) }); c = prev[c]; } return out.reverse(); }
    if (d >= max) continue;
    for (const [dx, dy] of D) {
      const nx = x + dx, ny = y + dy;
      if (blocksMove(m, nx, ny) || prev[id(nx, ny)] !== -2 || (known && known[id(nx, ny)] !== "1")) continue;
      if (dx && dy && (blocksMove(m, x + dx, y) || blocksMove(m, x, y + dy))) continue;
      if (!pass(nx, ny)) continue;
      prev[id(nx, ny)] = id(x, y); q.push([nx, ny, d + 1]);
    }
  }
  return null;
}
function freeSpot(m, x, y) {
  for (let r = 0; r < 12; r++) for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
    if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
    const nx = x + dx, ny = y + dy;
    if (!blocksMove(m, nx, ny) && !m.tokens.some(t => t.x === nx && t.y === ny && !t.dead) && (r === 0 || blocksMove(m, x, y) || findPath(m, { x, y }, { x: nx, y: ny }, { max: r + 3 }))) return { x: nx, y: ny };
  }
  return { x: clamp(x, 0, m.w - 1), y: clamp(y, 0, m.h - 1) };
}

/* ---------- เริ่มเกม ---------- */
function startSession(camp) {
  const S = clone(camp); delete S.assets;
  S.live = true; S.mapId = S.maps[0].id; S.combat = null; S.log = []; S.pend = []; S.players = {}; S.askAll = false; S.scene = null; S.n = 1;
  for (const m of S.maps) for (const z of m.zones) z.done = false;
  if (S.intro) { log(S, { k: "say", text: S.intro }); S.scene = { n: S.n, text: S.intro, title: S.title }; }
  return S;
}
function log(S, e) { if (!S.log) return; e.n = S.n = (S.n || 0) + 1; S.log.push(e); if (S.log.length > 250) S.log.splice(0, S.log.length - 250); return e; }

/* ---------- death save ----------
   hero.ds = { s: ผ่าน, f: ไม่ผ่าน, end: "" | "stable" | "dead" } มีเฉพาะตอน HP 0 (เกมที่บันทึกจากรุ่นก่อนอาจยังไม่มี)
   ครบเงื่อนไขตายแล้วไม่ตายเอง แต่ตั้งคำถามให้ DM ใน pend แบบ "death" */
const DOWN = "หมดสติ", STABLE = "ทรงตัว", DEAD = "ตาย";
const dsOf = h => h.ds || (h.ds = normDs());
const isDead = h => !!h && h.hp <= 0 && !!h.ds && h.ds.end === "dead";
const dropPend = (S, h, ...ks) => { S.pend = arr(S.pend).filter(p => p.heroId !== h.id || !ks.includes(p.ds ? "ds" : p.k)); };
const setConds = (h, ...on) => { h.conds = [...h.conds.filter(c => ![DOWN, STABLE, DEAD].includes(c)), ...on]; };
function askDeath(S, h) {
  const f = heroToken(S, h.id), d = dsOf(h); if (!f || d.end || d.f >= 3 || S.pend.some(p => p.heroId === h.id && (p.ds || p.k === "death"))) return;
  S.pend.push({ id: uid("p"), k: "roll", ds: 1, save: true, abil: "con", dc: 10, label: "Death save", heroId: h.id, tid: f.t.id, ctx: { tid: f.t.id }, pass: [], fail: [], rest: [], back: f.t.id });
}
function doom(S, h, why) {
  h.ds = { ...dsOf(h), f: 3, end: "" }; setConds(h, DOWN); dropPend(S, h, "ds"); if (S.pend.some(p => p.k === "death" && p.heroId === h.id)) return;
  const f = heroToken(S, h.id); S.pend.push({ id: uid("p"), k: "death", heroId: h.id, tid: f ? f.t.id : "", label: h.name + " " + why }); log(S, { k: "sys", text: h.name + " " + why });
}
function settle(S, h) { const d = dsOf(h); if (d.f >= 3) doom(S, h, "ไม่ผ่าน death save ครบ 3 ครั้ง"); else if (d.s >= 3) stabilize(S, h); }
function stabilize(S, h) { h.ds = { s: 0, f: 0, end: "stable" }; dropPend(S, h, "ds", "death"); setConds(h, DOWN, STABLE); log(S, { k: "sys", text: h.name + " ทรงตัวแล้ว แต่ยังหมดสติ" }); }
function die(S, h) { const f = heroToken(S, h.id); dsOf(h).end = "dead"; dropPend(S, h, "ds", "death"); setConds(h, DEAD); if (f) f.t.dead = true; log(S, { k: "sys", text: h.name + " เสียชีวิต" }); }
function fall(S, h) { h.ds = normDs(); setConds(h, DOWN); log(S, { k: "sys", text: h.name + " หมดสติ!" }); }
function wake(S, h) {
  if (h.ds) setConds(h); else h.conds = h.conds.filter(c => c !== DOWN);
  delete h.ds; dropPend(S, h, "ds", "death"); const f = heroToken(S, h.id); if (f) delete f.t.dead;
}
function hurtHero(S, h, was, n, crit) {
  if (n <= 0 || h.hp > 0) return; if (was > 0) fall(S, h);
  if (n - was >= h.max) return doom(S, h, "โดนดาเมจครั้งเดียวแรงถึง HP สูงสุด"); if (was > 0) return;
  const d = dsOf(h); if (d.end === "stable") { h.ds = normDs(); setConds(h, DOWN); } dsOf(h).f = Math.min(3, dsOf(h).f + (crit ? 2 : 1)); settle(S, h);
}

/* ---------- ผลของ trigger ---------- */
const condOk = (S, list) => list.every(c => (c.item ? S.heroes.some(h => h.items.includes(c.item) && heroToken(S, h.id)) : !!S.flags[c.flag]) === c.is);
function hurt(S, m, t, n, fx, why, crit) {
  const s = sheet(S, t), was = s.hp, hero = heroOf(S, t); if (isDead(hero)) return; s.hp = Math.max(0, s.hp - n); fx.push({ k: "float", map: m.id, x: t.x, y: t.y, text: "−" + n, bad: 1 });
  log(S, { k: "hurt", text: s.name + " เสีย " + n + " HP" + (why ? " (" + why + ")" : "") });
  if (hero) hurtHero(S, hero, was, n, crit);
  else if (s.hp === 0) {
    if (!t.dead) { t.dead = true; log(S, { k: "sys", text: s.name + " ล้มลง" }); checkClear(S, m, fx); }
  }
}
function checkClear(S, m, fx) {
  const foes = m.tokens.filter(t => t.kind === "enemy" && !t.hidden); if (!foes.length || foes.some(t => !t.dead)) return;
  if (S.combat && S.combat.map === m.id) { S.combat = null; log(S, { k: "sys", text: "ศัตรูล้มหมดแล้ว จบการต่อสู้" }); }
  const h = m.tokens.find(t => t.kind === "hero"); for (const z of m.zones) if (z.when === "clear") tryZone(S, m, z, h ? h.id : "", fx);
}
function targets(S, who, ctx) {
  const f = find(S, ctx.tid), z = ctx.zid && S.maps.flatMap(m => m.zones.map(z => ({ m, z }))).find(o => o.z.id === ctx.zid);
  const m = z ? z.m : f ? f.m : mapById(S, S.mapId);
  if (who === "party") return m.tokens.filter(t => t.kind === "hero").map(t => ({ m, t }));
  if (who === "zone" && z) return m.tokens.filter(t => !t.dead && inZone(z.z, t.x, t.y)).map(t => ({ m, t }));
  return f ? [f] : [];
}
function run(S, list, ctx, fx, rng, guard = 0) {
  if (guard > 60) return;
  for (let i = 0; i < list.length; i++) {
    const e = list[i], f = find(S, ctx.tid), m = (ctx.mid && mapById(S, ctx.mid)) || (f && f.m) || mapById(S, S.mapId);
    switch (e.t) {
      case "say": log(S, { k: "say", text: e.text }); break;
      case "tell": { const h = f && heroOf(S, f.t); log(S, { k: "tell", text: e.text, hero: h ? h.id : "", name: h ? h.name : "" }); break; }
      case "note": log(S, { k: "note", text: e.text, dm: 1 }); break;
      case "scene": log(S, { k: "say", text: e.text }); S.scene = { n: S.n, text: e.text }; break;
      case "save": case "check": {
        const ts = targets(S, e.who, ctx).filter(o => heroOf(S, o.t) && !o.t.dead), solo = e.who === "self";
        for (const o of ts) S.pend.push({ id: uid("p"), k: "roll", save: e.t === "save", abil: e.abil, dc: e.dc, label: e.label, heroId: o.t.heroId, tid: o.t.id, ctx: { ...ctx, tid: o.t.id }, pass: e.pass, fail: e.fail, rest: solo ? list.slice(i + 1) : [], back: ctx.tid });
        if (solo && ts.length) return; break;
      }
      case "damage": { const r = rollDice(e.dice, rng); for (const o of targets(S, e.who, ctx)) if (!o.t.dead) hurt(S, o.m, o.t, Math.max(0, r.total), fx, e.type); fx.push({ k: "roll", who: "", label: "ดาเมจ" + (e.type ? " " + e.type : ""), ...r }); break; }
      case "heal": { const r = rollDice(e.dice, rng); for (const o of targets(S, e.who, ctx)) if (!isDead(heroOf(S, o.t))) heal(S, o.m, o.t, Math.max(0, r.total), fx); break; }
      case "cond": for (const o of targets(S, e.who, ctx)) { const s = sheet(S, o.t); s.conds = s.conds.filter(c => c !== e.name); if (!e.off) s.conds.push(e.name); log(S, { k: "sys", text: s.name + (e.off ? " หายจาก " : " ติดสถานะ ") + e.name }); } break;
      case "give": { const h = f && heroOf(S, f.t); if (h) { h.items.push(e.item); log(S, { k: "sys", text: h.name + " ได้ " + e.item }); } else log(S, { k: "note", dm: 1, text: "ไม่มีผู้รับ " + e.item }); break; }
      case "flag": if (e.on) S.flags[e.name] = true; else delete S.flags[e.name]; break;
      case "tile": setAt(m, "o", e.x, e.y, e.o); if (e.g) setAt(m, "g", e.x, e.y, e.g); fx.push({ k: "ping", map: m.id, x: e.x, y: e.y }); break;
      case "reveal": reveal(m, e, true); break;
      case "show": case "hide": { const o = find(S, e.token); if (o) o.t.hidden = e.t === "hide"; break; }
      case "move": { const d = mapById(S, e.map); if (d) { for (const o of targets(S, e.who, ctx)) moveTo(S, o.t.id, d, e.x, e.y); if (e.who === "party") S.mapId = d.id; ctx = { ...ctx, mid: d.id }; } break; }
      case "combat": startCombat(S, m, rng, fx); break;
    }
  }
  for (const m of S.maps) if (m.tokens.some(t => t.kind === "hero")) remember(S, m);
}
function heal(S, m, t, n, fx) {
  const s = sheet(S, t), h = heroOf(S, t); s.hp = Math.min(s.max, s.hp + n); if (s.hp > 0) { if (h) wake(S, h); else delete t.dead; }
  fx.push({ k: "float", map: m.id, x: t.x, y: t.y, text: "+" + n }); log(S, { k: "heal", text: s.name + " ฟื้น " + n + " HP" });
}
function reveal(m, r, on) { const a = [...m.seen]; for (let y = r.y; y < r.y + r.h; y++) for (let x = r.x; x < r.x + r.w; x++) if (inMap(m, x, y)) a[y * m.w + x] = on ? "1" : "0"; m.seen = a.join(""); }
function moveTo(S, tid, d, x, y) { const f = find(S, tid); if (!f) return; f.m.tokens = f.m.tokens.filter(t => t !== f.t); const p = freeSpot(d, clamp(x, 0, d.w - 1), clamp(y, 0, d.h - 1)); f.t.x = p.x; f.t.y = p.y; d.tokens.push(f.t); if (f.t.kind === "hero") remember(S, d); }
function tryZone(S, m, z, tid, fx, rng = defaultRng) {
  if (z.off || (z.once && z.done) || !condOk(S, z.if) || S.pend.some(p => p.k === "zone" && p.zid === z.id && p.tid === tid)) return false;
  if (S.askAll || z.ask) { S.pend.push({ id: uid("p"), k: "zone", zid: z.id, tid, label: z.name }); return true; }
  fire(S, m, z, tid, fx, rng); return true;
}
function fire(S, m, z, tid, fx, rng) { z.done = true; fx.push({ k: "zone", map: m.id, zid: z.id, dm: 1 }); log(S, { k: "note", dm: 1, text: "ทำงาน: " + z.name }); run(S, z.do, { tid, zid: z.id, mid: m.id }, fx, rng); }
function step(S, f, path, fx, rng) {
  const { m, t } = f, done = [{ x: t.x, y: t.y }]; let hit = false;
  for (const p of path) {
    const ox = t.x, oy = t.y; t.x = p.x; t.y = p.y; done.push(p);
    if (t.kind !== "hero") continue;
    remember(S, m);
    for (const z of m.zones.slice()) {
      const was = inZone(z, ox, oy), now = inZone(z, p.x, p.y);
      if ((z.when === "enter" && now && !was) || (z.when === "leave" && was && !now)) hit = tryZone(S, m, z, t.id, fx, rng) || hit;
    }
    if (hit) break;
  }
  if (t.kind === "hero") fx.push({ k: "path", map: m.id, tid: t.id, pts: done });
  return { hit, steps: done.length - 1 };
}

/* ---------- ต่อสู้ ---------- */
function startCombat(S, m, rng, fx) {
  if (S.combat) return;
  const order = m.tokens.filter(t => (t.kind === "hero" || t.kind === "enemy") && !t.dead && !t.hidden).map(t => { const h = heroOf(S, t), b = h ? mod(h.abil.dex) : t.init; return { tid: t.id, init: 1 + Math.floor(rng() * 20) + b, b }; }).sort((a, b) => b.init - a.init || b.b - a.b);
  if (!order.length) return;
  S.combat = { map: m.id, order, i: 0, round: 1, left: 0 }; log(S, { k: "sys", text: "เริ่มต่อสู้! " + order.map(o => sheet(S, find(S, o.tid).t).name + " " + o.init).join(", ") }); beginTurn(S, fx, rng);
}
function beginTurn(S, fx, rng) {
  const c = S.combat, f = c && find(S, c.order[c.i].tid); if (!f) return; const s = sheet(S, f.t);
  c.left = s.speed; fx.push({ k: "turn", tid: f.t.id, name: f.t.hidden ? "" : s.name });
  const h = heroOf(S, f.t); if (h && h.hp <= 0) askDeath(S, h);
  if (f.t.kind === "hero") for (const z of f.m.zones) if (z.when === "turn" && inZone(z, f.t.x, f.t.y)) tryZone(S, f.m, z, f.t.id, fx, rng);
}
function nextTurn(S, fx, rng) {
  const c = S.combat; if (!c) return;
  for (let k = 0; k < c.order.length; k++) { c.i++; if (c.i >= c.order.length) { c.i = 0; c.round++; } const f = find(S, c.order[c.i].tid); if (f && !f.t.dead) return beginTurn(S, fx, rng); }
  S.combat = null;
}
const turnOf = S => S.combat && S.combat.order[S.combat.i].tid;
function attack(S, f, g, i, adv, fx, rng, secret) {
  const a = sheet(S, f.t), d = sheet(S, g.t), w = a.attacks[i]; if (!w) return "ไม่มีท่าโจมตีนี้";
  if (g.t.dead) return d.name + " ล้มไปแล้ว";
  if (cheb(f.t, g.t) > w.range) return "ไกลเกินไป ระยะ " + w.name + " คือ " + w.range + " ช่อง";
  if (!sightLine(f.m, f.t.x, f.t.y, g.t.x, g.t.y)) return "มีสิ่งกีดขวาง มองไม่เห็นเป้าหมาย";
  const r = rollDice("1d20" + (w.bonus < 0 ? w.bonus : "+" + w.bonus), rng, { adv }), nat = r.dice[0].v, crit = nat === 20, hit = crit || (nat !== 1 && r.total >= d.ac);
  fx.push({ k: "roll", who: a.name, label: w.name + " ใส่ " + d.name, ...r, ok: hit, crit, dm: secret ? 1 : 0 });
  log(S, { k: "roll", who: a.name, text: w.name + " ใส่ " + d.name + ": " + (crit ? "คริติคอล!" : hit ? "โดน" : "พลาด"), total: r.total, ok: hit, dm: secret ? 1 : 0 });
  if (hit) { const q = rollDice(w.dmg, rng, { crit }); fx.push({ k: "roll", who: a.name, label: "ดาเมจ " + w.name, ...q }); hurt(S, g.m, g.t, Math.max(1, q.total), fx, w.name, crit); }
}

/* ---------- คุยกับ NPC ---------- */
const topicsFor = (S, t) => t.script.topics.filter(q => condOk(S, q.if));
const canTalk = t => t.kind !== "hero" && !t.dead && !!(t.script.greet || t.script.topics.length || t.script.live || t.script.fallback);
function matchTopic(list, text) {
  const s = text.toLowerCase().replace(/\s+/g, ""); let best = null, len = 0;
  for (const q of list) for (const k of [...q.keys, q.label]) { const n = k.toLowerCase().replace(/\s+/g, ""); if (n && n.length > len && s.includes(n)) { best = q; len = n.length; } }
  return best;
}
function talk(S, f, g, cmd, fx, rng) {
  const t = g.t, h = sheet(S, f.t), text = str(cmd.text, 300).trim(), list = topicsFor(S, t);
  let q = cmd.topic ? list.find(q => q.id === cmd.topic) : null;
  if (!q && !text) { const seen = t.met = t.met || []; if (!seen.includes(f.t.id) && t.script.greet) log(S, { k: "npc", name: t.name, tid: t.id, text: t.script.greet }); if (!seen.includes(f.t.id)) seen.push(f.t.id); return; }
  log(S, { k: "chat", name: h.name, text: q ? q.label : text, to: t.name });
  if (!q && !t.script.live) q = matchTopic(list, text);
  if (t.script.live || !q) {
    if (t.script.live || !t.script.fallback) { S.pend.push({ id: uid("p"), k: "talk", npc: t.id, tid: f.t.id, label: h.name + " ถาม " + t.name + ": " + (q ? q.label : text) }); return; }
    log(S, { k: "npc", name: t.name, tid: t.id, text: t.script.fallback }); log(S, { k: "note", dm: 1, text: "ไม่มีบทตอบ “" + text + "” ของ " + t.name + " ใช้คำตอบสำรองไปแล้ว" }); return;
  }
  if (q.text) log(S, { k: "npc", name: t.name, tid: t.id, text: q.text });
  run(S, q.do, { tid: f.t.id, npc: t.id, mid: g.m.id }, fx, rng);
}

/* ---------- คำสั่ง ---------- */
function apply(S, actor, cmd, rng = defaultRng) {
  const fx = []; cmd = obj(cmd);
  try { const err = (actor.dm ? DM[cmd.t] || PL[cmd.t] : PL[cmd.t]); if (typeof err !== "function") return { err: "ไม่รู้จักคำสั่ง", fx }; const e = err(S, cmd, actor, fx, rng); return { err: e || null, fx }; }
  catch (e) { return { err: "ทำคำสั่งไม่สำเร็จ", bug: String(e && e.stack || e), fx }; }
}
const own = (S, a, tid) => { const f = find(S, tid); if (!f) return null; if (a.dm) return f; const p = S.players[a.pid]; return p && p.heroId && f.t.kind === "hero" && f.t.heroId === p.heroId ? f : null; };
const down = (S, f) => sheet(S, f.t).hp <= 0;
const notTurn = (S, a, f) => !a.dm && S.combat && S.combat.map === f.m.id && turnOf(S) !== f.t.id;
function approach(S, a, f, x, y, near, fx, rng) {
  if (cheb(f.t, { x, y }) <= near) return null;
  if (S.combat && !a.dm) return "อยู่ไกลเกินไป เดินเข้าไปใกล้ก่อน";
  const p = findPath(f.m, f.t, { x, y }, { near, known: a.dm || !f.m.fog ? null : f.m.seen }); if (!p) return "เดินไปไม่ถึง";
  return step(S, f, p, fx, rng).hit && cheb(f.t, { x, y }) > near ? "stop" : null;
}
function deathSave(S, h, a, c, fx, rng) {
  if (h.hp > 0) return; const d = dsOf(h), f = heroToken(S, h.id); let n = 1, ok;
  if (a.dm && (c.force === "pass" || c.force === "fail")) { ok = c.force === "pass"; log(S, { k: "note", dm: 1, text: "DM ให้ " + h.name + (ok ? " ผ่าน" : " ไม่ผ่าน") + " death save" }); }
  else {
    const r = rollDice("1d20", rng, { adv: int(c.adv, 0, -1, 1) }), v = r.total; ok = v >= 10; if (v === 1) n = 2;
    fx.push({ k: "roll", who: h.name, label: "Death save", ...r, ok }); log(S, { k: "roll", who: h.name, text: "Death save: " + (v === 20 ? "ลืมตาตื่น!" : v === 1 ? "ไม่ผ่าน นับสองครั้ง" : ok ? "ผ่าน" : "ไม่ผ่าน"), total: v, ok });
    if (v === 20 && f) return heal(S, f.m, f.t, 1, fx);
  }
  if (ok) d.s = Math.min(3, d.s + 1); else d.f = Math.min(3, d.f + n); settle(S, h);
}
const XY = c => Number.isInteger(c.x) && Number.isInteger(c.y);
const PL = {
  move(S, c, a, fx, rng) {
    const f = own(S, a, c.tid); if (!f || !XY(c) || !inMap(f.m, c.x, c.y)) return "ขยับตัวนี้ไม่ได้";
    if (!a.dm) { if (down(S, f)) return "ตัวละครหมดสติอยู่"; if (notTurn(S, a, f)) return "ยังไม่ถึงตาคุณ"; if (S.pend.some(p => p.k === "roll" && p.tid === f.t.id)) return "ทอยเต๋าที่ค้างอยู่ก่อน"; }
    const limit = S.combat && !a.dm ? S.combat.left : 200;
    const p = findPath(f.m, f.t, c, { max: limit, known: a.dm || !f.m.fog ? null : f.m.seen, pass: (x, y) => !(S.combat && f.t.kind === "hero" && f.m.tokens.some(t => t.kind === "enemy" && !t.dead && !t.hidden && t.x === x && t.y === y)) });
    if (!p || !p.length) return S.combat ? "เดินไม่ถึงในเทิร์นนี้ เหลือ " + limit + " ช่อง" : "เดินไปตรงนั้นไม่ได้";
    const r = step(S, f, p, fx, rng); if (S.combat && turnOf(S) === f.t.id) S.combat.left = Math.max(0, S.combat.left - r.steps);
  },
  examine(S, c, a, fx, rng) {
    const f = own(S, a, c.tid); if (!f || !XY(c) || !inMap(f.m, c.x, c.y)) return "ตรวจตรงนั้นไม่ได้"; if (down(S, f)) return "ตัวละครหมดสติอยู่"; if (notTurn(S, a, f)) return "ยังไม่ถึงตาคุณ";
    const e = approach(S, a, f, c.x, c.y, 1, fx, rng); if (e) return e === "stop" ? null : e;
    let any = false; for (const z of f.m.zones.slice()) if (z.when === "use" && inZone(z, c.x, c.y)) any = tryZone(S, f.m, z, f.t.id, fx, rng) || any;
    if (!any) { const ch = at(f.m, "o", c.x, c.y), n = ch === "S" ? OBJ["#"][0] : OBJ[ch] ? OBJ[ch][0] : GROUND[at(f.m, "g", c.x, c.y)]; log(S, { k: "sys", text: sheet(S, f.t).name + " ตรวจดู" + n + " ไม่พบอะไรพิเศษ" }); }
  },
  door(S, c, a, fx, rng) {
    if (!XY(c)) return "ไม่มีประตู"; const f = a.dm && !c.tid ? null : own(S, a, c.tid), m = f ? f.m : a.dm ? mapById(S, c.map) : null; if (!m || !inMap(m, c.x, c.y)) return "ไม่มีประตู";
    if (f) { if (down(S, f)) return "ตัวละครหมดสติอยู่"; if (notTurn(S, a, f)) return "ยังไม่ถึงตาคุณ"; const e = approach(S, a, f, c.x, c.y, 1, fx, rng); if (e) return e === "stop" ? null : e; }
    const o = at(m, "o", c.x, c.y);
    if (f && m.zones.some(z => z.when === "use" && inZone(z, c.x, c.y) && !(z.once && z.done) && !z.off && condOk(S, z.if))) return PL.examine(S, c, a, fx, rng);
    if (o === "D" || (a.dm && (o === "L" || o === "S"))) setAt(m, "o", c.x, c.y, "d"); else if (o === "d") { if (m.tokens.some(t => t.x === c.x && t.y === c.y)) return "มีคนยืนขวางประตูอยู่"; setAt(m, "o", c.x, c.y, "D"); }
    else if (o === "L") { log(S, { k: "sys", text: "ประตูล็อกอยู่" }); return; } else return "ไม่มีประตู"; remember(S, m);
  },
  talk(S, c, a, fx, rng) {
    const f = own(S, a, c.tid), g = find(S, c.npc); if (!f || !g || f.m !== g.m || g.t.hidden || !canTalk(g.t)) return "คุยด้วยไม่ได้"; if (down(S, f)) return "ตัวละครหมดสติอยู่";
    if (!a.dm && f.m.fog && !visible(S, f.m)[g.t.y * f.m.w + g.t.x]) return "มองไม่เห็นคนที่จะคุยด้วย";
    const e = approach(S, a, f, g.t.x, g.t.y, 2, fx, rng); if (e) return e === "stop" ? null : e; talk(S, f, g, c, fx, rng);
  },
  attack(S, c, a, fx, rng) {
    const f = own(S, a, c.tid), g = find(S, c.target); if (!f || !g || f.m !== g.m || (!a.dm && (g.t.hidden || g.t.kind !== "enemy"))) return "โจมตีเป้านี้ไม่ได้";
    if (down(S, f)) return "ตัวละครหมดสติอยู่"; if (notTurn(S, a, f)) return "ยังไม่ถึงตาคุณ"; return attack(S, f, g, int(c.i, 0, 0, 20), int(c.adv, 0, -1, 1), fx, rng);
  },
  answer(S, c, a, fx, rng) {
    const i = S.pend.findIndex(p => p.id === c.id && p.k === "roll"), p = S.pend[i], pl = S.players[a.pid]; if (!p || (!a.dm && (!pl || pl.heroId !== p.heroId))) return "ไม่มีการทอยนี้แล้ว";
    const h = S.heroes.find(h => h.id === p.heroId); S.pend.splice(i, 1); if (!h) return; if (p.ds) return deathSave(S, h, a, c, fx, rng); let ok;
    if (a.dm && (c.force === "pass" || c.force === "fail")) { ok = c.force === "pass"; log(S, { k: "note", dm: 1, text: "DM ให้ " + h.name + (ok ? " ผ่าน" : " ไม่ผ่าน") }); }
    else {
      const b = mod(h.abil[p.abil]) + (p.save && h.saves.includes(p.abil) ? h.prof : 0), r = rollDice("1d20" + (b < 0 ? b : "+" + b), rng, { adv: int(c.adv, 0, -1, 1) }); ok = r.total >= p.dc;
      const label = (p.label ? p.label + " " : "") + ABIL[p.abil] + (p.save ? " save" : ""); fx.push({ k: "roll", who: h.name, label, ...r, ok }); log(S, { k: "roll", who: h.name, text: label + ": " + (ok ? "ผ่าน" : "ไม่ผ่าน"), total: r.total, ok });
    }
    run(S, ok ? p.pass : p.fail, p.ctx, fx, rng); run(S, p.rest, { ...p.ctx, tid: p.back }, fx, rng);
  },
  roll(S, c, a, fx, rng) {
    const p = S.players[a.pid], h = a.dm ? null : S.heroes.find(h => h.id === (p && p.heroId)), who = a.dm ? (c.dm ? "DM (ลับ)" : "DM") : h ? h.name : p ? p.name : "?";
    let ex = c.expr, label = str(c.label, 60); if (h && ABIL[c.abil]) { const b = mod(h.abil[c.abil]) + (c.save && h.saves.includes(c.abil) ? h.prof : 0) + (c.prof ? h.prof : 0); ex = "1d20" + (b < 0 ? b : "+" + b); label = ABIL[c.abil] + (c.save ? " save" : ""); }
    const r = rollDice(ex, rng, { adv: int(c.adv, 0, -1, 1) }); if (!r) return "เขียนลูกเต๋าแบบ 2d6+3"; const dm = a.dm && c.dm ? 1 : 0;
    fx.push({ k: "roll", who, label, ...r, dm }); log(S, { k: "roll", who, text: (label || "ทอย") + " " + r.expr, total: r.total, dm });
  },
  say(S, c, a) { const t = str(c.text, 400).trim(), p = S.players[a.pid], h = p && S.heroes.find(h => h.id === p.heroId); if (!t) return; log(S, { k: "chat", name: a.dm ? "DM" : h ? h.name : p ? p.name : "?", text: t }); },
  endturn(S, c, a, fx, rng) { if (!S.combat) return "ไม่ได้อยู่ในการต่อสู้"; if (!a.dm && !own(S, a, turnOf(S))) return "ยังไม่ถึงตาคุณ"; if (!a.dm && S.pend.some(p => p.ds && p.tid === turnOf(S))) return "ทอย death save ก่อน"; nextTurn(S, fx, rng); },
  hp(S, c, a, fx) { const f = own(S, a, c.tid), n = int(c.n, 0, -999, 999); if (!f || !n) return "ปรับ HP ไม่ได้"; if (isDead(heroOf(S, f.t)) && (n < 0 || !a.dm)) return sheet(S, f.t).name + " ตายแล้ว"; if (n < 0) hurt(S, f.m, f.t, -n, fx, a.dm ? "DM" : "ปรับเอง"); else heal(S, f.m, f.t, n, fx); },
  claim(S, c, a) {
    const p = S.players[a.pid], h = S.heroes.find(h => h.id === c.hero); if (!p || !h) return "ไม่พบตัวละครนี้";
    for (const k in S.players) { const q = S.players[k]; if (k !== a.pid && q.heroId === h.id) { if (q.on) return h.name + " มีคนเล่นอยู่แล้ว"; q.heroId = ""; } } p.heroId = h.id; ensureToken(S, h);
  },
  create(S, c, a) { const p = S.players[a.pid]; if (!p) return "ยังไม่ได้เข้าห้อง"; if (S.heroes.length >= 16) return "ตัวละครเต็มแล้ว"; const h = normHero({ ...obj(c.hero), id: uid("h"), img: "" }); h.hp = h.max; delete h.ds; S.heroes.push(h); return PL.claim(S, { hero: h.id }, a); },
  sheet(S, c, a) {
    const p = S.players[a.pid], h = p && S.heroes.find(h => h.id === p.heroId), u = obj(c.set); if (!h) return "ยังไม่มีตัวละคร"; const o = {};
    for (const k of ["name", "cls", "art", "color", "notes", "items", "attacks", "abil", "ac", "max", "speed", "prof", "saves", "link"]) if (u[k] !== undefined) o[k] = u[k]; Object.assign(h, normHero({ ...h, ...o }));
  }
};
function ensureToken(S, h) { if (heroToken(S, h.id)) return; const m = mapById(S, S.mapId) || S.maps[0], other = m.tokens.find(t => t.kind === "hero"), at = other || m.start, p = freeSpot(m, at.x, at.y); m.tokens.push(normToken({ kind: "hero", heroId: h.id, name: h.name, x: p.x, y: p.y, dead: isDead(h) })); remember(S, m); }
const DM = {
  title(S, c) { if (c.title !== undefined) S.title = str(c.title, 80) || "แคมเปญ"; if (c.intro !== undefined) S.intro = str(c.intro, 2000); },
  place(S, c) { const f = find(S, c.tid); if (!f || !XY(c) || !inMap(f.m, c.x, c.y)) return "วางตรงนั้นไม่ได้"; f.t.x = c.x; f.t.y = c.y; if (S.live && f.t.kind === "hero") remember(S, f.m); },
  paint(S, c) { const m = mapById(S, c.map); if (!m) return "ไม่พบแผนที่"; for (const p of arr(c.cells).slice(0, 3600)) { if (!XY(p)) continue; if (c.g !== undefined && GROUND[c.g]) setAt(m, "g", p.x, p.y, c.g); if (c.o !== undefined && (OBJ[c.o] || c.o === " ")) setAt(m, "o", p.x, p.y, c.o); } if (S.live) remember(S, m); },
  mapadd(S, c) { if (S.maps.length >= 30) return "แผนที่เต็มแล้ว"; S.maps.push(normMap(c.map || {}, () => { })); },
  mapset(S, c) {
    const m = mapById(S, c.map), u = obj(c.set); if (!m) return "ไม่พบแผนที่"; for (const k of ["name", "notes", "bg"]) if (u[k] !== undefined) m[k] = str(u[k], k === "notes" ? 3000 : 60); if (u.fog !== undefined) m.fog = !!u.fog;
    if (u.start && XY(u.start) && inMap(m, u.start.x, u.start.y)) m.start = { x: u.start.x, y: u.start.y };
    if (u.w || u.h) { const w = int(u.w, m.w, 4, MAXSIDE), h = int(u.h, m.h, 4, MAXSIDE); let s = ""; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) s += inMap(m, x, y) ? m.seen[y * m.w + x] : "0"; m.g = rowsOf(m.g, w, h, () => true); m.o = rowsOf(m.o, w, h, () => true); m.w = w; m.h = h; m.seen = s; for (const t of m.tokens) { t.x = Math.min(t.x, w - 1); t.y = Math.min(t.y, h - 1); } m.start.x = Math.min(m.start.x, w - 1); m.start.y = Math.min(m.start.y, h - 1); }
  },
  mapdel(S, c) { const m = mapById(S, c.map); if (!m || S.maps.length < 2) return "ต้องมีอย่างน้อยหนึ่งแผนที่"; if (m.tokens.some(t => t.kind === "hero")) return "ย้ายผู้เล่นออกจากแผนที่นี้ก่อน"; S.maps = S.maps.filter(x => x !== m); if (S.mapId === m.id) S.mapId = S.maps[0].id; if (S.combat && S.combat.map === m.id) S.combat = null; },
  tokenadd(S, c) { const m = mapById(S, c.map); if (!m) return "ไม่พบแผนที่"; const t = normToken({ ...clone(obj(c.token)), id: "" }); for (const q of t.script.topics) q.do = normEffects(q.do, () => { }); const p = freeSpot(m, clamp(t.x, 0, m.w - 1), clamp(t.y, 0, m.h - 1)); t.x = p.x; t.y = p.y; m.tokens.push(t); if (S.combat && S.combat.map === m.id && t.kind === "enemy" && !t.hidden) S.combat.order.push({ tid: t.id, init: 0, b: 0 }); },
  tokenset(S, c, a, fx) { const f = find(S, c.tid); if (!f) return "ไม่พบตัวละคร"; const u = obj(c.set), n = normToken({ ...f.t, ...u, id: f.t.id, x: f.t.x, y: f.t.y }); for (const q of n.script.topics) q.do = normEffects(q.do, () => { }); const met = f.t.met; for (const k in f.t) delete f.t[k]; Object.assign(f.t, n); if (met) f.t.met = met; if (f.t.kind !== "hero" && f.t.hp > 0) delete f.t.dead; },
  tokendel(S, c, a, fx, rng) { const f = find(S, c.tid); if (!f) return; f.m.tokens = f.m.tokens.filter(t => t !== f.t); S.pend = arr(S.pend).filter(p => p.tid !== c.tid && p.npc !== c.tid); const k = S.combat; if (k) { const i = k.order.findIndex(o => o.tid === c.tid); if (i >= 0) { k.order.splice(i, 1); if (!k.order.length) S.combat = null; else { if (i < k.i) k.i--; if (k.i >= k.order.length) k.i = 0; if (i === k.i) beginTurn(S, fx, rng); } } } },
  zoneadd(S, c) { const m = mapById(S, c.map); if (!m) return "ไม่พบแผนที่"; m.zones.push(normZone({ ...clone(obj(c.zone)), id: str(obj(c.zone).id, 40) }, () => { })); },
  zoneset(S, c) { for (const m of S.maps) { const i = m.zones.findIndex(z => z.id === c.zid); if (i >= 0) { m.zones[i] = normZone({ ...m.zones[i], ...obj(c.set), id: c.zid }, () => { }); return; } } return "ไม่พบพื้นที่"; },
  zonedel(S, c) { for (const m of S.maps) m.zones = m.zones.filter(z => z.id !== c.zid); if (S.pend) S.pend = S.pend.filter(p => p.zid !== c.zid); },
  heroadd(S, c) { if (S.heroes.length >= 16) return "ตัวละครเต็มแล้ว"; S.heroes.push(normHero({ ...clone(obj(c.hero)), id: "" })); },
  heroset(S, c) { const h = S.heroes.find(h => h.id === c.hero); if (!h) return "ไม่พบตัวละคร"; const was = h.hp, { ds, ...u } = obj(c.set); Object.assign(h, normHero({ ...h, ...u, id: h.id })); if (!S.live) { if (h.hp > 0) h.conds = h.conds.filter(x => x !== DOWN); } else if (h.hp > 0) wake(S, h); else if (was > 0) fall(S, h); },
  ds(S, c) {
    const h = S.heroes.find(h => h.id === c.hero); if (!h) return "ไม่พบตัวละคร"; if (h.hp > 0) return h.name + " ยังมี HP อยู่"; if (isDead(h)) return h.name + " ตายแล้ว เพิ่ม HP ถ้าจะชุบ"; const d = dsOf(h);
    if (c.op === "ask") { if (d.end) return h.name + " ทรงตัวแล้ว"; if (d.f >= 3) return "เลือกก่อนว่าจะให้ตายหรือให้รอด"; if (!heroToken(S, h.id)) return h.name + " ยังไม่ได้อยู่บนแผนที่"; askDeath(S, h); return; }
    if (c.op === "stable") return stabilize(S, h);
    if (c.op !== "set") return "ไม่รู้จักคำสั่ง"; h.ds = { s: int(c.s, d.s, 0, 3), f: int(c.f, d.f, 0, 3), end: "" }; setConds(h, DOWN); dropPend(S, h, "death"); settle(S, h);
  },
  herodel(S, c, a, fx, rng) { const f = heroToken(S, c.hero); if (f) DM.tokendel(S, { tid: f.t.id }, a, fx, rng); S.heroes = S.heroes.filter(h => h.id !== c.hero); for (const k in S.players || {}) if (S.players[k].heroId === c.hero) S.players[k].heroId = ""; },
  heroplace(S, c) { const h = S.heroes.find(h => h.id === c.hero); if (h) ensureToken(S, h); },
  fire(S, c, a, fx, rng) { for (const m of S.maps) for (const z of m.zones) if (z.id === c.zid) { const h = c.tid ? find(S, c.tid) : { t: m.tokens.find(t => t.kind === "hero" && inZone(z, t.x, t.y)) || m.tokens.find(t => t.kind === "hero") }; fire(S, m, z, h && h.t ? h.t.id : "", fx, rng); return; } return "ไม่พบพื้นที่"; },
  pend(S, c, a, fx, rng) {
    const i = S.pend.findIndex(p => p.id === c.id), p = S.pend[i]; if (!p) return "เรื่องนี้จบไปแล้ว"; S.pend.splice(i, 1);
    if (p.k === "zone" && c.op === "run") return DM.fire(S, { zid: p.zid, tid: p.tid }, a, fx, rng);
    if (p.k === "zone") for (const m of S.maps) for (const z of m.zones) if (z.id === p.zid) z.done = true;
    if (p.k === "death") { const h = S.heroes.find(h => h.id === p.heroId); if (h && h.hp <= 0) return c.op === "run" ? die(S, h) : stabilize(S, h); return; }
    if (p.k === "talk" && c.op === "run") return DM.npcsay(S, { tid: p.npc, text: c.text });
    if (p.k === "roll" && c.op !== "run") run(S, p.rest, { ...p.ctx, tid: p.back }, fx, rng);
  },
  npcsay(S, c) { const f = find(S, c.tid), t = str(c.text, 800).trim(); if (!f || !t) return "พิมพ์คำพูดก่อน"; log(S, { k: "npc", name: sheet(S, f.t).name, tid: f.t.id, text: t }); },
  narrate(S, c) { const t = str(c.text, 1500).trim(); if (!t) return "พิมพ์คำบรรยายก่อน"; log(S, { k: "say", text: t }); if (c.scene) S.scene = { n: S.n, text: t }; },
  whisper(S, c) { const h = S.heroes.find(h => h.id === c.hero), t = str(c.text, 800).trim(); if (!h || !t) return "เลือกคนและพิมพ์ข้อความก่อน"; log(S, { k: "tell", text: t, hero: h.id, name: h.name }); },
  request(S, c) { const l = arr(c.heroes).map(id => heroToken(S, id)).filter(Boolean); if (!l.length) return "เลือกคนที่จะให้ทอย"; for (const f of l) S.pend.push({ id: uid("p"), k: "roll", save: !!c.save, abil: ABIL[c.abil] ? c.abil : "wis", dc: int(c.dc, 12, 1, 40), label: str(c.label, 80), heroId: f.t.heroId, tid: f.t.id, ctx: { tid: f.t.id }, pass: [], fail: [], rest: [], back: f.t.id }); },
  combat(S, c, a, fx, rng) { if (c.op === "end") { S.combat = null; log(S, { k: "sys", text: "จบการต่อสู้" }); } else { const m = mapById(S, c.map); if (!m) return "ไม่พบแผนที่"; if (S.combat) return "กำลังต่อสู้อยู่แล้ว"; startCombat(S, m, rng, fx); if (!S.combat) return "ยังไม่มีใครบนแผนที่นี้ให้ต่อสู้"; } },
  fog(S, c) { const m = mapById(S, c.map); if (!m || !XY(c)) return "ไม่พบแผนที่"; reveal(m, { x: c.x, y: c.y, w: int(c.w, 1, 1, 60), h: int(c.h, 1, 1, 60) }, !!c.on); if (S.live && !c.on) remember(S, m); },
  party(S, c) { const m = mapById(S, c.map); if (!m) return "ไม่พบแผนที่"; const p = XY(c) ? c : m.start; for (const h of S.heroes) { const f = heroToken(S, h.id); if (f) moveTo(S, f.t.id, m, p.x, p.y); } S.mapId = m.id; if (S.combat && S.combat.map !== m.id) S.combat = null; },
  flag(S, c) { const n = str(c.name, 40); if (n) { if (c.on) S.flags[n] = true; else delete S.flags[n]; } },
  askall(S, c) { S.askAll = !!c.on; }
};

/* ---------- สิ่งที่ผู้เล่นคนหนึ่งเห็น: ไม่มีกับดัก ของซ่อน หรือโน้ต DM ปนไป ---------- */
const zoneSeen = (m, z) => { if (!m.fog) return true; for (let y = z.y; y < Math.min(m.h, z.y + z.h); y++) for (let x = z.x; x < Math.min(m.w, z.x + z.w); x++) if (m.seen[y * m.w + x] === "1") return true; return false; };
const dsView = h => h.hp > 0 ? undefined : normDs(h.ds);
const health = s => s.hp <= 0 ? 0 : s.hp >= s.max ? 4 : s.hp > s.max / 2 ? 3 : s.hp > s.max / 4 ? 2 : 1;
function view(S, pid) {
  const p = S.players[pid] || {}, h = S.heroes.find(h => h.id === p.heroId), f = h && heroToken(S, h.id), m = f ? f.m : mapById(S, S.mapId), vis = visible(S, m);
  const g = [], o = []; for (let y = 0; y < m.h; y++) { let a = "", b = ""; for (let x = 0; x < m.w; x++) { const k = !m.fog || m.seen[y * m.w + x] === "1"; const c = at(m, "o", x, y); a += k ? at(m, "g", x, y) : "?"; b += k ? (c === "S" ? "#" : c === "x" ? " " : c) : "?"; } g.push(a); o.push(b); }
  const cansee = t => t.kind === "hero" || (!t.hidden && vis[t.y * m.w + t.x]);
  const toks = m.tokens.filter(cansee).map(t => { const s = sheet(S, t), r = { id: t.id, kind: t.kind, name: s.name, x: t.x, y: t.y, art: s.art, img: s.img, color: s.color, hl: health(s), conds: s.conds }; if (t.dead) r.dead = 1; if (t.kind === "hero") r.heroId = t.heroId; else if (canTalk(t)) r.talk = topicsFor(S, t).map(q => ({ id: q.id, label: q.label })); return r; });
  const names = {}; for (const mm of S.maps) for (const t of mm.tokens) names[t.id] = t.kind === "hero" || (mm === m && cansee(t)) ? { name: sheet(S, t).name, art: sheet(S, t).art, img: sheet(S, t).img, color: sheet(S, t).color, dead: t.dead ? 1 : 0, kind: t.kind } : null;
  const c = S.combat;
  return {
    title: S.title, you: { name: p.name || "", heroId: p.heroId || "", tid: f ? f.t.id : "" }, hero: h ? clone({ ...h, ds: dsView(h) }) : null,
    map: { id: m.id, name: m.name, w: m.w, h: m.h, g, o, bg: m.bg, fog: m.fog, vis: m.fog ? Array.from(vis).join("") : "", tokens: toks, zones: m.zones.filter(z => z.shown && !z.off && zoneSeen(m, z)).map(z => ({ id: z.id, name: z.name, x: z.x, y: z.y, w: z.w, h: z.h })) },
    party: S.heroes.map(q => { const pl = Object.values(S.players).find(x => x.heroId === q.id); return { id: q.id, name: q.name, cls: q.cls, art: q.art, img: q.img, color: q.color, hp: q.hp, max: q.max, ac: q.ac, conds: q.conds, ds: dsView(q), by: pl ? pl.name : "", on: !!(pl && pl.on), here: !!heroToken(S, q.id) }; }),
    combat: c ? { round: c.round, i: c.i, left: c.left, order: c.order.map(q => names[q.tid] ? { tid: q.tid, ...names[q.tid] } : { tid: "", name: "?", art: "", color: "#667788" }) } : null,
    pend: S.pend.filter(q => q.k === "roll" && h && q.heroId === h.id).map(q => ({ id: q.id, abil: q.abil, save: q.save, label: q.label, ds: q.ds })),
    log: S.log.filter(e => !e.dm && (e.k !== "tell" || (h && e.hero === h.id))).slice(-80).map(e => { const { hero, ...r } = e; return r; }), scene: S.scene
  };
}
const fxFor = (S, pid, fx) => { const v = view(S, pid), ids = new Set(v.map.tokens.map(t => t.id)); return fx.filter(e => !e.dm && (e.k === "roll" || (e.k === "turn" ? ids.has(e.tid) : e.map === v.map.id && (e.k === "path" ? ids.has(e.tid) : !v.map.vis || v.map.vis[e.y * v.map.w + e.x] === "1")))); };

const api = { GROUND, OBJ, ABIL, ARTS, EFFECTS, WHEN, normalize, normHero, normToken, startSession, apply, view, fxFor, visible, findPath, find, sheet, heroToken, mapById, parseDice, rollDice, turnOf, mod, sgn, uid, clone, okAsset, health, dsView, canTalk, topicsFor, inZone, blocksMove, cheb };
if (typeof module !== "undefined" && module.exports) module.exports = api; else root.Engine = api;
})(typeof window !== "undefined" ? window : globalThis);

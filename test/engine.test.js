const test = require("node:test"), A = require("node:assert/strict"), E = require("../src/engine.js"), SAMPLE = require("../src/sample.js");
const hi = () => .95, lo = () => .01, dm = { dm: true };
const fresh = () => { const n = E.normalize(E.clone(SAMPLE)); A.deepEqual(n.warnings, []); const S = E.startSession(n.camp); S.players.p1 = { name: "เอ", heroId: "", on: true }; S.players.p2 = { name: "บี", heroId: "", on: true }; return S; };
const p1 = { pid: "p1" }, p2 = { pid: "p2" };
const ok = r => { A.equal(r.err, null, r.err + (r.bug || "")); return r; };
const join = S => { ok(E.apply(S, p1, { t: "claim", hero: "h-din" })); ok(E.apply(S, p2, { t: "claim", hero: "h-ploy" })); return E.heroToken(S, "h-din").t.id; };
const go = (S, a, c, rng = hi) => ok(E.apply(S, a, c, rng));
const answer = (S, a, rng = hi) => { const q = E.view(S, a.pid).pend[0]; A.ok(q, "ควรมีการทอยค้าง"); go(S, a, { t: "answer", id: q.id }, rng); };

test("ตัวอย่างเล่นจบแบบสงบได้ โดยผู้เล่นสั่งเองทั้งหมด", () => {
  const S = fresh(), t = join(S);
  go(S, p1, { t: "talk", tid: t, npc: "kaew" }); go(S, p1, { t: "talk", tid: t, npc: "kaew", text: "ขอยืมเชือกได้ไหมครับ" });
  A.ok(S.heroes[0].items.includes("เชือกของยายแก้ว"));
  go(S, p1, { t: "examine", tid: t, x: 11, y: 10 }); A.equal(E.find(S, t).m.id, "tunnel");
  go(S, p1, { t: "move", tid: t, x: 4, y: 6 }); answer(S, p1);
  go(S, p1, { t: "move", tid: t, x: 7, y: 6 }); A.equal(E.find(S, t).t.x, 6, "หยุดที่กับดัก"); A.match(E.apply(S, p1, { t: "move", tid: t, x: 7, y: 6 }).err, /ทอยเต๋า/);
  answer(S, p1, lo); A.ok(S.heroes[0].hp < 12, "ทอยไม่ผ่านต้องเจ็บ");
  go(S, p1, { t: "move", tid: t, x: 8, y: 6 }); A.ok(S.combat); go(S, dm, { t: "combat", op: "end" });
  go(S, p1, { t: "examine", tid: t, x: 11, y: 3 }); answer(S, p1);
  go(S, p1, { t: "move", tid: t, x: 11, y: 3 }); go(S, p1, { t: "examine", tid: t, x: 10, y: 2 }); A.ok(S.heroes[0].items.includes("ไม้ตีระฆัง"));
  go(S, p1, { t: "door", tid: t, x: 15, y: 6 }); go(S, p1, { t: "move", tid: t, x: 15, y: 6 }); go(S, p1, { t: "examine", tid: t, x: 19, y: 5 }); 
  go(S, p1, { t: "move", tid: t, x: 12, y: 8 }); go(S, p1, { t: "move", tid: t, x: 12, y: 10 }); go(S, p1, { t: "move", tid: t, x: 15, y: 12 });
  A.equal(E.find(S, t).m.id, "bell"); go(S, p1, { t: "talk", tid: t, npc: "keeper", text: "ทำไมตีระฆัง" });
  go(S, p1, { t: "examine", tid: t, x: 8, y: 4 }); A.match(S.scene.text, /หลับสนิท/);
});
test("จบแบบสู้: ผู้เฝ้าล้มแล้วขึ้นฉากจบ", () => {
  const S = fresh(), t = join(S); go(S, dm, { t: "party", map: "bell" }); go(S, dm, { t: "place", tid: t, x: 9, y: 6 }); go(S, dm, { t: "combat", map: "bell" });
  for (let i = 0; i < 80 && S.combat; i++) { if (E.turnOf(S) === t) go(S, p1, { t: "attack", tid: t, target: "keeper", i: 0 }); if (S.combat) go(S, dm, { t: "endturn" }); }
  A.equal(S.combat, null); A.match(S.scene.text, /แห้ง/);
});
test("ข้อมูลที่ส่งให้ผู้เล่นไม่มีความลับ", () => {
  const S = fresh(); join(S); go(S, dm, { t: "party", map: "tunnel" }); go(S, dm, { t: "tokenset", tid: "gob1", set: { hidden: true } }); go(S, dm, { t: "fog", map: "tunnel", x: 0, y: 0, w: 22, h: 14, on: true });
  go(S, dm, { t: "roll", expr: "1d20", dm: true }); go(S, dm, { t: "whisper", hero: "h-ploy", text: "ความลับของพลอย" });
  const v = E.view(S, "p1"), j = JSON.stringify(v);
  for (const w of ["กับดัก", "ประตูลับ", "ก๊อบลินรู้ตัว", "ผู้ใหญ่สารภาพ", "ก๊อบลินถือถุง", "ความลับของพลอย", "DM (ลับ)", "keys", "notes\":\"ทาง", "p2"]) A.ok(!j.includes(w), "รั่ว: " + w);
  A.equal(v.map.o[3][11], "#"); A.equal(S.maps[1].o[3][11], "S"); A.match(JSON.stringify(E.view(S, "p2").log), /ความลับของพลอย/);
});
test("หมอกบังตัวละครและพื้นที่ที่ยังไม่เห็น", () => {
  const S = fresh(); join(S); go(S, dm, { t: "party", map: "tunnel" }); go(S, dm, { t: "place", tid: "gob2", x: 10, y: 11 }); const v = E.view(S, "p1");
  A.equal(v.map.g[11][12], "?"); A.equal(v.map.zones.length, 0); A.ok(!v.map.tokens.some(t => t.id === "gob2")); A.match(E.apply(S, p1, { t: "move", tid: v.you.tid, x: 19, y: 6 }).err, /ไม่ได้|ไม่ถึง/);
});
test("ผู้เล่นสั่งเกินสิทธิ์ไม่ได้ และคำสั่งพังไม่เปลี่ยนสถานะ", () => {
  const S = fresh(), t = join(S), other = E.heroToken(S, "h-ploy").t.id, was = JSON.stringify(S);
  for (const c of [{ t: "move", tid: other, x: 11, y: 12 }, { t: "place", tid: t, x: 1, y: 1 }, { t: "claim", hero: "h-ploy" }, { t: "constructor" }, { t: "__proto__" }, { t: "move", tid: t, x: "1", y: null }, { t: "move", tid: t, x: -5, y: 1e9 }, { t: "attack", tid: t, target: "kaew", i: 0 }, { t: "roll", expr: "999d999" }, {}, null, 7]) { const r = E.apply(S, p1, c); A.ok(r.err, JSON.stringify(c)); }
  A.equal(JSON.stringify(S), was);
});
test("ในการต่อสู้ เดินได้เฉพาะตาตัวเองและไม่เกินระยะ", () => {
  const S = fresh(); join(S); go(S, dm, { t: "tokenadd", map: "village", token: { kind: "enemy", name: "หมาป่า", x: 12, y: 9 } }); go(S, dm, { t: "combat", map: "village" });
  const who = E.turnOf(S), hero = E.find(S, who).t; const act = hero.heroId === "h-din" ? p1 : p2, off = act === p1 ? p2 : p1;
  if (hero.kind !== "hero") return; A.match(E.apply(S, off, { t: "move", tid: E.heroToken(S, off === p1 ? "h-din" : "h-ploy").t.id, x: 8, y: 9 }).err, /ตาคุณ/);
  A.match(E.apply(S, act, { t: "move", tid: who, x: 1, y: 1 }).err, /เหลือ 6/); const x0 = hero.x; go(S, act, { t: "move", tid: who, x: x0 - 3, y: hero.y }); A.equal(S.combat.left, 3);
});
test("โหมดถาม DM ก่อน: กับดักรอการอนุมัติ และข้ามได้", () => {
  const S = fresh(), t = join(S); go(S, dm, { t: "party", map: "tunnel" }); go(S, dm, { t: "askall", on: true }); go(S, dm, { t: "place", tid: t, x: 5, y: 6 }); go(S, p1, { t: "move", tid: t, x: 6, y: 6 });
  A.equal(S.pend[0].k, "zone"); A.equal(E.view(S, "p1").pend.length, 0); go(S, dm, { t: "pend", id: S.pend[0].id, op: "skip" }); A.equal(S.heroes[0].hp, 12); A.equal(S.pend.length, 0);
});
test("DM บังคับผลทอยได้ และผลที่เหลือทำงานต่อ", () => {
  const S = fresh(), t = join(S); S.maps[0].zones.push(...E.normalize({ maps: [{ rows: ["...."], zones: [{ id: "zz", x: 0, y: 0, do: [{ t: "save", dc: 40, pass: [{ t: "flag", name: "A" }], fail: [{ t: "flag", name: "B" }] }, { t: "flag", name: "C" }] }] }] }).camp.maps[0].zones);
  go(S, dm, { t: "fire", zid: "zz", tid: t }); A.ok(!S.flags.C); go(S, dm, { t: "answer", id: S.pend[0].id, force: "pass" }); A.deepEqual(Object.keys(S.flags), ["A", "C"]);
});
test("NPC: เรื่องที่ล็อกไม่โผล่ ถามนอกบทใช้คำสำรอง และ DM พูดแทนได้", () => {
  const S = fresh(), t = join(S), L = () => E.view(S, "p1").map.tokens.find(k => k.id === "thong").talk.map(q => q.id); A.ok(!L().includes("t3"));
  go(S, p1, { t: "examine", tid: t, x: 18, y: 12 }); A.ok(L().includes("t3")); go(S, p1, { t: "talk", tid: t, npc: "thong", text: "ชอบกินอะไร" }); A.ok(S.log.some(e => /ไม่มีอะไรจะพูด/.test(e.text)));
  go(S, dm, { t: "tokenset", tid: "thong", set: { script: { ...E.find(S, "thong").t.script, live: true } } }); go(S, p1, { t: "talk", tid: t, npc: "thong", text: "ระฆัง" }); A.equal(S.pend[0].k, "talk");
  go(S, dm, { t: "pend", id: S.pend[0].id, op: "run", text: "คืนนี้ผมจะเล่าให้ฟัง" }); A.match(S.log.at(-1).text, /คืนนี้/); 
});
test("ผู้เล่นหลุดแล้วคนใหม่รับตัวละครต่อได้", () => { const S = fresh(); join(S); S.players.p1.on = false; S.players.p9 = { name: "เอ", heroId: "", on: true }; go(S, { pid: "p9" }, { t: "claim", hero: "h-din" }); A.equal(E.view(S, "p9").hero.name, "ดิน"); A.equal(S.players.p1.heroId, ""); });
test("ไฟล์จาก AI ที่ผิดรูปแบบถูกซ่อมและเตือน", () => {
  const r = E.normalize({ title: "<img src=x onerror=alert(1)>", maps: [{ name: "ห้อง", rows: ["#####", "#.?.", "#####"], tokens: [{ name: "x", x: 99, y: 99, color: "red;}", img: "a" }], zones: [{ do: [{ t: "explode" }, { t: "damage", dice: "lots" }, { t: "move", map: "nowhere" }, { type: "say", text: "ได้" }] }] }], assets: { a: "javascript:alert(1)" } });
  A.ok(r.warnings.length >= 6); const m = r.camp.maps[0]; A.ok(m.g.every(s => s.length === m.w)); A.deepEqual(m.zones[0].do.map(e => e.t), ["damage", "move", "say"]); A.match(m.tokens[0].color, /^#/); A.deepEqual(r.camp.assets, {});
  for (const bad of [null, 5, "x", [], { maps: "no" }, { maps: [null, {}] }]) A.ok(E.normalize(bad).camp.maps.length);
});
test("บันทึกแล้วเปิดใหม่ได้เหมือนเดิม", () => { const a = E.normalize(E.clone(SAMPLE)).camp, b = E.normalize(E.clone(a)); A.deepEqual(b.camp, a); A.deepEqual(b.warnings, []); });
test("ลูกเต๋า", () => { A.equal(E.parseDice("2d6+"), null); A.equal(E.rollDice("2d6+3", hi).total, 15); A.equal(E.rollDice("d20-1", lo).total, 0); const r = E.rollDice("1d20+2", (() => { const q = [.1, .9]; return () => q.shift(); })(), { adv: 1 }); A.equal(r.total, 21); });
test("ลบคนกลางวงต่อสู้แล้วเทิร์นไม่พัง", () => { const S = fresh(); join(S); go(S, dm, { t: "party", map: "tunnel" }); go(S, dm, { t: "combat", map: "tunnel" }); for (const id of ["gob1", "gob2"]) { go(S, dm, { t: "tokendel", tid: id }); if (S.combat) A.ok(E.turnOf(S)); go(S, dm, { t: "endturn" }); } });

/* ---------- death save ---------- */
const nat = n => () => (n - .5) / 20;
const din = S => S.heroes.find(h => h.id === "h-din"), ds = S => { const d = din(S).ds; return d ? [d.s, d.f, d.end] : null; };
const dsPend = S => S.pend.filter(p => p.k === "roll" && p.ds), doom = S => S.pend.filter(p => p.k === "death");
/* ดินล้มอยู่ในการต่อสู้ และถึงตาดินพอดี */
const fallen = () => {
  const S = fresh(), t = join(S); go(S, dm, { t: "party", map: "tunnel" }); go(S, dm, { t: "combat", map: "tunnel" }); go(S, dm, { t: "hp", tid: t, n: -12 });
  A.deepEqual(ds(S), [0, 0, ""]); toDin(S, t); return { S, t };
};
const toDin = (S, t) => { do go(S, dm, { t: "endturn" }); while (E.turnOf(S) !== t); };
const rollDs = (S, n, a = p1) => go(S, a, { t: "answer", id: dsPend(S)[0].id }, nat(n));

test("death save: ถึงตาแล้วขอทอยเองหนึ่งครั้งต่อตา", () => {
  const { S, t } = fallen(); A.equal(dsPend(S).length, 1); A.equal(dsPend(S)[0].heroId, "h-din"); A.equal(E.view(S, "p1").pend[0].ds, 1);
  A.match(E.apply(S, p1, { t: "endturn" }).err, /ทอย/); rollDs(S, 10); A.deepEqual(ds(S), [1, 0, ""]); A.equal(dsPend(S).length, 0);
  toDin(S, t); A.equal(dsPend(S).length, 1); toDin(S, t); A.equal(dsPend(S).length, 1, "ค้างจากตาก่อนต้องไม่ซ้อน");
});
test("death save: คนที่ยังไหว ทรงตัว หรือตายแล้ว ไม่ต้องทอย", () => {
  const { S, t } = fallen(); go(S, dm, { t: "ds", hero: "h-din", op: "stable" }); A.equal(dsPend(S).length, 0, "ทรงตัวแล้วคำขอเดิมต้องหาย");
  toDin(S, t); A.equal(dsPend(S).length, 0);
  go(S, dm, { t: "hp", tid: t, n: 5 }); toDin(S, t); A.equal(dsPend(S).length, 0);
  go(S, dm, { t: "hp", tid: t, n: -99 }); go(S, dm, { t: "pend", id: doom(S)[0].id, op: "run" }); A.equal(ds(S)[2], "dead");
  for (let i = 0; i < 6; i++) { go(S, dm, { t: "endturn" }); A.notEqual(E.turnOf(S), t, "ข้ามตาคนตาย"); } A.equal(dsPend(S).length, 0);
});
test("death save: 9 ไม่ผ่าน 10 ผ่าน ไม่บวกค่าใด 1 นับสอง 20 ฟื้น 1 HP", () => {
  const { S, t } = fallen(); din(S).abil.con = 30; din(S).saves = ["con"]; din(S).prof = 10;
  rollDs(S, 9); A.deepEqual(ds(S), [0, 1, ""]); toDin(S, t); rollDs(S, 10); A.deepEqual(ds(S), [1, 1, ""]); toDin(S, t);
  rollDs(S, 20); A.equal(din(S).hp, 1); A.equal(ds(S), null); A.deepEqual(din(S).conds, []);
  go(S, dm, { t: "hp", tid: t, n: -1 }); A.deepEqual(ds(S), [0, 0, ""], "ล้มใหม่ต้องเริ่มนับใหม่"); toDin(S, t); rollDs(S, 1); A.deepEqual(ds(S), [0, 2, ""]);
});
test("death save: ผ่านครบ 3 ทรงตัว", () => {
  const { S, t } = fallen(); rollDs(S, 15); toDin(S, t); rollDs(S, 5); toDin(S, t); rollDs(S, 15); toDin(S, t); rollDs(S, 15);
  A.deepEqual(ds(S), [0, 0, "stable"]); A.equal(din(S).hp, 0); A.ok(din(S).conds.includes("ทรงตัว")); A.ok(din(S).conds.includes("หมดสติ")); A.equal(doom(S).length, 0);
});
test("death save: ไม่ผ่านครบ 3 รอ DM ตัดสินว่าให้ตายหรือให้รอด", () => {
  const three = () => { const { S, t } = fallen(); rollDs(S, 1); toDin(S, t); rollDs(S, 1); A.equal(ds(S)[1], 3); A.equal(doom(S).length, 1); A.ok(!E.find(S, t).t.dead, "ยังไม่ตายจนกว่า DM จะกด"); toDin(S, t); A.equal(dsPend(S).length, 0); return { S, t }; };
  let { S, t } = three(); go(S, dm, { t: "pend", id: doom(S)[0].id, op: "run" }); A.equal(ds(S)[2], "dead"); A.ok(E.find(S, t).t.dead); A.deepEqual(din(S).conds, ["ตาย"]); A.equal(E.view(S, "p2").map.tokens.find(k => k.id === t).dead, 1);
  ({ S, t } = three()); go(S, dm, { t: "pend", id: doom(S)[0].id, op: "skip" }); A.deepEqual(ds(S), [0, 0, "stable"]); A.ok(!E.find(S, t).t.dead);
});
test("death save: โดนดาเมจตอน HP 0", () => {
  const { S, t } = fallen(); go(S, dm, { t: "hp", tid: t, n: -11 }); A.deepEqual(ds(S), [0, 1, ""]);
  go(S, dm, { t: "ds", hero: "h-din", op: "stable" }); go(S, dm, { t: "hp", tid: t, n: -1 }); A.deepEqual(ds(S), [0, 1, ""], "ทรงตัวแล้วโดนตี กลับมานับใหม่"); A.ok(!din(S).conds.includes("ทรงตัว")); toDin(S, t); A.equal(dsPend(S).length, 1);
  go(S, dm, { t: "hp", tid: t, n: -12 }); A.equal(doom(S).length, 1, "ดาเมจถึง HP สูงสุด"); go(S, dm, { t: "hp", tid: t, n: -12 }); A.equal(doom(S).length, 1, "ไม่ถามซ้ำ");
});
test("death save: ดาเมจที่ทำให้ล้มแล้วเหลือเกินถึง HP สูงสุด", () => {
  for (const [n, want] of [[23, 0], [24, 1]]) { const S = fresh(), t = join(S); go(S, dm, { t: "hp", tid: t, n: -n }); A.equal(doom(S).length, want, n + " ดาเมจ"); }
});
test("death save: โดนโจมตีจริงตอนล้ม ธรรมดานับ 1 คริติคอลนับ 2", () => {
  for (const [n, want] of [[19, 1], [20, 2]]) {
    const { S, t } = fallen(), q = E.find(S, t).t; go(S, dm, { t: "tokenset", tid: "gob1", set: { attacks: [{ name: "มีด", bonus: 9, dmg: "1d4", range: 60 }] } }); go(S, dm, { t: "place", tid: "gob1", x: q.x + 1, y: q.y });
    const seq = [(n - .5) / 20]; go(S, dm, { t: "attack", tid: "gob1", target: t, i: 0 }, () => seq.length ? seq.shift() : 0); A.deepEqual(ds(S), [0, want, ""]);
  }
});
test("death save: ฟื้นแล้วล้างตัวนับและคำขอที่ค้าง", () => {
  const { S, t } = fallen(); go(S, dm, { t: "hp", tid: t, n: -1 }); go(S, p1, { t: "hp", tid: t, n: 3 }); A.equal(din(S).hp, 3); A.equal(ds(S), null); A.equal(S.pend.length, 0); A.deepEqual(din(S).conds, []);
  go(S, dm, { t: "hp", tid: t, n: -99 }); A.equal(doom(S).length, 1); go(S, dm, { t: "heroset", hero: "h-din", set: { hp: 4 } }); A.equal(ds(S), null); A.equal(S.pend.length, 0);
});
test("death save: คนตายฟื้นเองไม่ได้ ผลฟื้นเลือดไม่ชุบ แต่ DM ชุบได้", () => {
  const { S, t } = fallen(); go(S, dm, { t: "hp", tid: t, n: -99 }); go(S, dm, { t: "pend", id: doom(S)[0].id, op: "run" });
  A.match(E.apply(S, p1, { t: "hp", tid: t, n: 5 }).err, /ตายแล้ว/); for (const set of [{ hp: 9 }, { max: 50 }, { ds: null }]) go(S, p1, { t: "sheet", set }); A.equal(din(S).hp, 0); A.equal(ds(S)[2], "dead");
  S.maps[1].zones.push({ ...E.clone(S.maps[1].zones[0]), id: "hz", done: false, if: [], do: [{ t: "heal", dice: "5", who: "party" }, { t: "save", abil: "dex", dc: 10, who: "party", pass: [], fail: [] }] }); go(S, dm, { t: "fire", zid: "hz", tid: t });
  A.equal(din(S).hp, 0); A.ok(!S.pend.some(p => p.heroId === "h-din"), "คนตายไม่ต้องทอยป้องกัน");
  go(S, dm, { t: "hp", tid: t, n: 2 }); A.equal(din(S).hp, 2); A.equal(ds(S), null); A.ok(!E.find(S, t).t.dead); A.deepEqual(din(S).conds, []);
});
test("death save: DM ทอยแทน บังคับผล ข้าม แก้ตัวนับ และย้อนได้", () => {
  const { S, t } = fallen(); rollDs(S, 12, dm); A.deepEqual(ds(S), [1, 0, ""]);
  toDin(S, t); go(S, dm, { t: "answer", id: dsPend(S)[0].id, force: "fail" }); A.deepEqual(ds(S), [1, 1, ""]); toDin(S, t); go(S, dm, { t: "answer", id: dsPend(S)[0].id, force: "pass" }); A.deepEqual(ds(S), [2, 1, ""]);
  toDin(S, t); go(S, dm, { t: "pend", id: dsPend(S)[0].id, op: "skip" }); A.deepEqual(ds(S), [2, 1, ""]); A.equal(S.pend.length, 0);
  go(S, dm, { t: "ds", hero: "h-din", op: "ask" }); A.equal(dsPend(S).length, 1); go(S, dm, { t: "ds", hero: "h-din", op: "set", s: 0, f: 2 }); A.deepEqual(ds(S), [0, 2, ""]);
  const undo = JSON.stringify(S); go(S, dm, { t: "ds", hero: "h-din", op: "set", f: 3 }); A.equal(doom(S).length, 1); go(S, dm, { t: "ds", hero: "h-din", op: "set", f: 1 }); A.equal(doom(S).length, 0, "แก้ตัวนับลงแล้วคำถามต้องหาย");
  const B = JSON.parse(undo); A.deepEqual(B.heroes[0].ds, { s: 0, f: 2, end: "" }); rollDs(B, 5); A.equal(B.pend.filter(p => p.k === "death").length, 1);
  go(S, dm, { t: "ds", hero: "h-din", op: "set", s: 3 }); A.equal(ds(S)[2], "stable");
});
test("death save: นอกการต่อสู้ DM เรียกทอยเองได้", () => {
  const S = fresh(), t = join(S); A.match(E.apply(S, dm, { t: "ds", hero: "h-din", op: "ask" }).err, /HP/); go(S, dm, { t: "hp", tid: t, n: -12 }); A.equal(S.pend.length, 0); go(S, dm, { t: "ds", hero: "h-din", op: "ask" }); rollDs(S, 11); A.deepEqual(ds(S), [1, 0, ""]);
});
test("death save: สิทธิ์ผู้เล่นและข้อมูลที่ส่งออก", () => {
  const { S, t } = fallen(), id = dsPend(S)[0].id, was = JSON.stringify(S);
  A.ok(E.apply(S, p2, { t: "answer", id }).err); A.ok(E.apply(S, p2, { t: "ds", hero: "h-din", op: "stable" }).err); A.ok(E.apply(S, p1, { t: "ds", hero: "h-din", op: "stable" }).err); A.equal(E.view(S, "p2").pend.length, 0); A.equal(JSON.stringify(S), was);
  go(S, p1, { t: "answer", id, force: "pass" }, nat(2)); A.deepEqual(ds(S), [0, 1, ""], "ผู้เล่นบังคับผลไม่ได้");
  toDin(S, t); go(S, dm, { t: "answer", id: dsPend(S)[0].id, force: "fail" }); go(S, dm, { t: "hp", tid: t, n: -1 }); A.equal(doom(S).length, 1); const did = doom(S)[0].id; A.ok(E.apply(S, p1, { t: "answer", id: did }).err); A.ok(E.apply(S, p1, { t: "pend", id: did, op: "skip" }).err);
  for (const p of ["p1", "p2"]) { const v = E.view(S, p), j = JSON.stringify(v); A.equal(v.pend.length, 0); A.ok(!j.includes(did)); A.ok(!j.includes("DM ให้")); A.deepEqual(v.party.find(q => q.id === "h-din").ds, { s: 0, f: 3, end: "" }); A.equal(v.party.find(q => q.id === "h-ploy").ds, undefined); }
});
test("death save: เกมค้างจากรุ่นเดิมที่มีคน HP 0 เล่นต่อได้", () => {
  const { S, t } = fallen(); S.pend = []; delete din(S).ds; const old = JSON.parse(JSON.stringify(S));
  A.deepEqual(E.view(old, "p1").hero.ds, { s: 0, f: 0, end: "" }); A.equal(old.heroes[0].ds, undefined, "view ต้องไม่แก้สถานะ"); toDin(old, t); A.equal(dsPend(old).length, 1); rollDs(old, 3); A.deepEqual(ds(old), [0, 1, ""]);
});
test("death save: ศัตรูยังล้มทันที และไฟล์แคมเปญรับ ds ที่ผิดรูปแบบได้", () => {
  const S = fresh(); join(S); go(S, dm, { t: "hp", tid: "gob1", n: -99 }); A.ok(E.find(S, "gob1").t.dead); A.equal(S.pend.length, 0);
  A.equal(E.normHero({ hp: 5, ds: { s: 1 } }).ds, undefined); A.deepEqual(E.normHero({ hp: 0, ds: { s: 99, f: "x", end: "<b>" } }).ds, { s: 3, f: 0, end: "" });
});
test("death save: ทรงตัวแล้วโดนดาเมจถึง HP สูงสุด ต้องเลิกทรงตัวและรอ DM", () => {
  const { S, t } = fallen(); go(S, dm, { t: "ds", hero: "h-din", op: "stable" }); go(S, dm, { t: "hp", tid: t, n: -12 }); A.equal(doom(S).length, 1); A.deepEqual(ds(S), [0, 3, ""]); A.deepEqual(din(S).conds, ["หมดสติ"]);
});

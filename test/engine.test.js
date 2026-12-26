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

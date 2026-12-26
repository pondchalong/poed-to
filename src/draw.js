/* วาดทุกอย่างด้วยโค้ด ไม่มีไฟล์ภาพ */
(function () {
"use strict";
const S = 48, INK = "#17293a", E = window.Engine;
const rnd = (x, y, k) => { let h = (x * 374761393 + y * 668265263 + k * 1274126177) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
const mk = (w, h) => { const c = document.createElement("canvas"); c.width = w; c.height = h; return c; };
const WASH = { ".": "#e3e9e1", "=": "#dbc598", ",": "#c3d9a6", ":": "#dccdaa", "_": "#ecdfb4", "~": "#a7d2dc", "w": "#5b98b1", "l": "#e68445" };
const isWall = c => c === "#" || c === "S";

function ground(c, g, x, y, bg) {
  const X = x * S, Y = y * S, r = k => rnd(x, y, k);
  if (g === "?" || g === " ") return;
  c.globalAlpha = bg ? .55 : 1; c.fillStyle = WASH[g]; c.fillRect(X, Y, S, S); c.lineWidth = 1.5; c.lineCap = "round";
  if (g === ".") { c.fillStyle = "rgba(23,41,58," + (r(1) * .045) + ")"; c.fillRect(X, Y, S, S); if (r(2) > .8) { c.strokeStyle = "rgba(23,41,58,.28)"; c.beginPath(); const a = X + 8 + r(3) * 24, b = Y + 8 + r(4) * 24; c.moveTo(a, b); c.lineTo(a + 7, b + 4 - r(5) * 8); c.lineTo(a + 12, b + 3); c.stroke(); } }
  if (g === "=") { c.strokeStyle = "rgba(94,62,24,.38)"; c.beginPath(); for (let i = 0; i < 4; i++) { c.moveTo(X, Y + i * 12); c.lineTo(X + S, Y + i * 12); const q = X + 4 + Math.floor(r(i + 1) * 40); c.moveTo(q, Y + i * 12); c.lineTo(q, Y + i * 12 + 12); } c.stroke(); }
  if (g === ",") { c.strokeStyle = "rgba(58,104,48,.5)"; c.beginPath(); for (let i = 0; i < 3; i++) if (r(i) > .35) { const a = X + 6 + r(i + 5) * 34, b = Y + 14 + r(i + 9) * 28; c.moveTo(a - 3, b - 5); c.lineTo(a, b); c.lineTo(a + 1, b - 7); c.moveTo(a, b); c.lineTo(a + 5, b - 5); } c.stroke(); }
  if (g === ":" || g === "_") { c.fillStyle = "rgba(110,80,40,.35)"; for (let i = 0; i < 6; i++) { c.beginPath(); c.arc(X + r(i) * S, Y + r(i + 9) * S, .8 + r(i + 20) * 1.4, 0, 7); c.fill(); } }
  if (g === "~" || g === "w") { c.strokeStyle = g === "w" ? "rgba(235,247,250,.55)" : "rgba(40,110,135,.5)"; c.beginPath(); for (let i = 0; i < 2; i++) { const a = X + 6 + r(i) * 16, b = Y + 14 + i * 20 + r(i + 4) * 6; c.moveTo(a, b); c.quadraticCurveTo(a + 5, b - 5, a + 10, b); c.quadraticCurveTo(a + 15, b + 5, a + 20, b); } c.stroke(); }
  if (g === "l") { c.fillStyle = "#f6c04d"; for (let i = 0; i < 3; i++) { c.beginPath(); c.ellipse(X + 8 + r(i) * 32, Y + 8 + r(i + 4) * 32, 4 + r(i + 7) * 5, 3, r(i) * 3, 0, 7); c.fill(); } }
  c.globalAlpha = 1;
}
const shape = (c, pts) => { c.beginPath(); pts.forEach((p, i) => i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1])); c.closePath(); };
const fs = (c, f) => { c.fillStyle = f; c.fill(); c.stroke(); };
const box = (c, x, y, w, h, f, r = 2) => { c.beginPath(); c.roundRect(x, y, w, h, r); fs(c, f); };
const disc = (c, x, y, r, f, ry) => { c.beginPath(); c.ellipse(x, y, r, ry || r, 0, 0, 7); fs(c, f); };
const line = (c, ...p) => { c.beginPath(); for (let i = 0; i < p.length; i += 4) { c.moveTo(p[i], p[i + 1]); c.lineTo(p[i + 2], p[i + 3]); } c.stroke(); };

function object(c, m, x, y, dm) {
  const o = m.o[y][x]; if (o === " " || o === "?" || isWall(o)) return;
  const near = (dx, dy) => { const yy = y + dy, xx = x + dx; return yy >= 0 && xx >= 0 && yy < m.h && xx < m.w ? m.o[yy][xx] : "#"; };
  c.save(); c.translate(x * S, y * S); c.strokeStyle = INK; c.lineWidth = 2.2; c.lineJoin = c.lineCap = "round";
  const r = k => rnd(x, y, k);
  if (o === "D" || o === "d" || o === "L") {
    if (isWall(near(0, -1)) || isWall(near(0, 1))) { c.translate(24, 24); c.rotate(Math.PI / 2); c.translate(-24, -24); }
    c.fillStyle = "#3a5166"; c.fillRect(0, 17, 5, 14); c.fillRect(43, 17, 5, 14);
    if (o === "d") { box(c, 3, -8, 8, 28, "#b9874a"); c.setLineDash([3, 4]); c.lineWidth = 1.2; line(c, 8, 24, 42, 24); }
    else { box(c, 4, 18, 40, 12, "#b9874a"); line(c, 17, 18, 17, 30, 31, 18, 31, 30); if (o === "L") disc(c, 24, 24, 6, "#f2b63c"); }
  }
  else if (o === "T") { const a = 3 * r(1); c.fillStyle = "rgba(23,41,58,.18)"; c.beginPath(); c.ellipse(26, 29, 21, 18, 0, 0, 7); c.fill(); c.beginPath(); for (let i = 0; i <= 9; i++) { const t = i / 9 * 6.283 + a, R = 19 + (i % 9 % 2) * 3; const px = 24 + Math.cos(t) * R, py = 23 + Math.sin(t) * R, q = t - .35; i ? c.quadraticCurveTo(24 + Math.cos(q) * 27, 23 + Math.sin(q) * 27, px, py) : c.moveTo(px, py); } fs(c, r(2) > .5 ? "#7fae6c" : "#6fa263"); c.lineWidth = 1.5; c.beginPath(); c.arc(20, 19, 7, 3.4, 5.4); c.moveTo(35, 26); c.arc(29, 27, 6, .1, 1.7); c.stroke(); }
  else if (o === "%") { for (const [a, b, q] of [[14, 28, 9], [33, 27, 10], [24, 19, 10]]) disc(c, a, b, q, "#8dbb76"); }
  else if (o === "o") { c.fillStyle = "rgba(23,41,58,.2)"; c.beginPath(); c.arc(27, 28, 16, 0, 7); c.fill(); disc(c, 24, 24, 16, "#b9c6c4"); disc(c, 24, 24, 10, "#d5dedb"); }
  else if (o === "X") { box(c, 9, 28, 30, 12, "#b9c6c4"); shape(c, [[15, 28], [18, 14], [30, 14], [33, 28]]); fs(c, "#cfd9d6"); disc(c, 24, 11, 6, "#cfd9d6"); }
  else if (o === "C" || o === "c") { box(c, 7, 14, 34, 24, "#a8733a", 4); if (o === "c") { box(c, 11, 18, 26, 14, "#3b2a1a", 2); } else { line(c, 7, 24, 41, 24); box(c, 20, 20, 8, 9, "#f2b63c"); } }
  else if (o === "B") { disc(c, 24, 24, 15, "#a8733a"); disc(c, 24, 24, 10, "#c08a4c"); line(c, 15, 21, 33, 21, 15, 28, 33, 28); }
  else if (o === "t") { const l = near(-1, 0) === "t", R = near(1, 0) === "t"; box(c, l ? -2 : 5, 9, (R ? 50 : 43) - (l ? -2 : 5), 30, "#c08a4c", 2); if (r(3) > .4) disc(c, 24, 23, 5, "#e3e9e1"); }
  else if (o === "h") { box(c, 8, 4, 32, 40, "#c08a4c", 3); box(c, 11, 18, 26, 24, "#7fa3bd", 2); box(c, 13, 7, 22, 9, "#f2f4ee", 3); }
  else if (o === "f") { line(c, 12, 36, 36, 28, 12, 28, 36, 36); c.beginPath(); c.moveTo(24, 6); c.quadraticCurveTo(40, 22, 32, 32); c.quadraticCurveTo(24, 38, 16, 32); c.quadraticCurveTo(10, 22, 20, 17); c.closePath(); fs(c, "#ef8b3c"); c.beginPath(); c.ellipse(24, 28, 4, 6, 0, 0, 7); c.fillStyle = "#fbe08a"; c.fill(); }
  else if (o === "W") { disc(c, 24, 24, 21, "#b9c6c4"); for (let i = 0; i < 10; i++) { const a = i * .628; line(c, 24 + Math.cos(a) * 14, 24 + Math.sin(a) * 14, 24 + Math.cos(a) * 21, 24 + Math.sin(a) * 21); } disc(c, 24, 24, 14, "#1f3b50"); c.strokeStyle = "#7fb7c9"; c.beginPath(); c.arc(24, 24, 8, .4, 1.8); c.stroke(); }
  else if (o === "k") { box(c, 12, 28, 24, 11, "#b9c6c4", 3); c.lineWidth = 4; line(c, 24, 29, 34, 11); c.lineWidth = 2; disc(c, 34, 11, 5, "#e05a5a"); }
  else if (o === "b") { disc(c, 24, 40, 6, "#8a6420", 4); c.beginPath(); c.moveTo(8, 36); c.quadraticCurveTo(14, 32, 14, 20); c.quadraticCurveTo(15, 8, 24, 7); c.quadraticCurveTo(33, 8, 34, 20); c.quadraticCurveTo(34, 32, 40, 36); c.closePath(); fs(c, "#dba53a"); line(c, 14, 24, 34, 24, 12, 31, 36, 31); c.beginPath(); c.arc(24, 5, 3, 0, 7); c.stroke(); }
  else if (o === "g") { c.beginPath(); c.moveTo(12, 40); c.lineTo(12, 18); c.arc(24, 18, 12, Math.PI, 0); c.lineTo(36, 40); c.closePath(); fs(c, "#c5d0cd"); line(c, 18, 21, 30, 21, 20, 27, 28, 27); }
  else if (o === "n") { const h = near(-1, 0) === "n" || near(1, 0) === "n", v = near(0, -1) === "n" || near(0, 1) === "n"; if (h || !v) { box(c, near(-1, 0) === "n" ? -1 : 22, 18, near(1, 0) === "n" && near(-1, 0) === "n" ? 50 : 27, 4, "#c08a4c", 0); } if (v) box(c, 22, near(0, -1) === "n" ? -1 : 20, 4, near(0, 1) === "n" && near(0, -1) === "n" ? 50 : 28, "#c08a4c", 0); box(c, 19, 12, 10, 22, "#b07a3c", 2); }
  else if (o === "*") { for (let i = 0; i < 5; i++) { const a = 8 + r(i) * 30, b = 10 + r(i + 5) * 28, q = 3 + r(i + 11) * 5; shape(c, [[a - q, b + q * .6], [a - q * .4, b - q], [a + q, b - q * .3], [a + q * .8, b + q]]); c.lineWidth = 1.6; fs(c, "#b9c6c4"); } }
  else if (o === "^") { for (const [a, b] of [[10, 20], [24, 16], [37, 21], [16, 38], [31, 38]]) { shape(c, [[a - 5, b], [a, b - 14], [a + 5, b]]); c.lineWidth = 1.6; fs(c, "#cfd9d6"); } }
  else if (o === "<" || o === ">") { box(c, 5, 5, 38, 38, o === ">" ? "#2a435a" : "#f4f7f1", 1); for (let i = 0; i < 5; i++) { const w = o === ">" ? 34 - i * 5 : 14 + i * 5; c.fillStyle = o === ">" ? "rgba(227,233,225," + (.95 - i * .19) + ")" : "rgba(23,41,58," + (.08 + i * .06) + ")"; c.fillRect(24 - w / 2, 8 + i * 7, w, 5.4); } }
  else if (o === "x" && dm) { c.strokeStyle = "rgba(224,90,90,.8)"; c.setLineDash([4, 4]); c.strokeRect(5, 5, 38, 38); line(c, 10, 10, 38, 38); }
  c.restore();
}
function mapLayer(m, dm) {
  const cv = mk(m.w * S, m.h * S), c = cv.getContext("2d"), wall = (x, y) => x >= 0 && y >= 0 && x < m.w && y < m.h ? isWall(m.o[y][x]) : false, kn = (x, y) => x >= 0 && y >= 0 && x < m.w && y < m.h && m.g[y][x] !== "?";
  for (let y = 0; y < m.h; y++) for (let x = 0; x < m.w; x++) if (!wall(x, y)) ground(c, m.g[y][x], x, y, !!m.bg);
  c.strokeStyle = "rgba(46,92,120,.2)"; c.lineWidth = 1; c.beginPath();
  for (let y = 0; y < m.h; y++) for (let x = 0; x < m.w; x++) if (kn(x, y) && !wall(x, y) && (m.bg || m.g[y][x] !== " ")) c.rect(x * S + .5, y * S + .5, S, S); c.stroke();
  for (let y = 0; y < m.h; y++) for (let x = 0; x < m.w; x++) if (wall(x, y)) {
    const X = x * S, Y = y * S; c.globalAlpha = m.bg ? .5 : 1; c.fillStyle = "#3a5166"; c.fillRect(X, Y, S, S); c.save(); c.beginPath(); c.rect(X, Y, S, S); c.clip(); c.strokeStyle = "rgba(196,214,220,.2)"; c.lineWidth = 1.5; c.beginPath();
    for (let k = 0; k < 3; k++) { const a = X + rnd(x, y, k) * S, b = Y + rnd(x, y, k + 7) * S, t = rnd(x, y, k + 13) > .5 ? 1 : -1; for (let i = 0; i < 3; i++) { c.moveTo(a + i * 5, b); c.lineTo(a + i * 5 + 10 * t, b + 12); } } c.stroke(); c.restore(); c.globalAlpha = 1;
  }
  /* เงาใต้กำแพง แล้วเส้นหมึกหนาตรงขอบ */
  c.fillStyle = "rgba(23,41,58,.16)"; for (let y = 0; y < m.h; y++) for (let x = 0; x < m.w; x++) if (kn(x, y) && !wall(x, y) && wall(x, y - 1)) c.fillRect(x * S, y * S, S, 9);
  c.strokeStyle = INK; c.lineWidth = 4; c.lineCap = "round"; c.beginPath();
  for (let y = 0; y < m.h; y++) for (let x = 0; x < m.w; x++) if (wall(x, y)) { const X = x * S, Y = y * S, e = (dx, dy) => kn(x + dx, y + dy) && !wall(x + dx, y + dy); if (e(0, -1)) { c.moveTo(X, Y); c.lineTo(X + S, Y); } if (e(0, 1)) { c.moveTo(X, Y + S); c.lineTo(X + S, Y + S); } if (e(-1, 0)) { c.moveTo(X, Y); c.lineTo(X, Y + S); } if (e(1, 0)) { c.moveTo(X + S, Y); c.lineTo(X + S, Y + S); } } c.stroke();
  for (let y = 0; y < m.h; y++) for (let x = 0; x < m.w; x++) object(c, m, x, y, dm);
  if (dm) for (let y = 0; y < m.h; y++) for (let x = 0; x < m.w; x++) if (m.o[y][x] === "S") { c.strokeStyle = "#f2b63c"; c.lineWidth = 3; c.setLineDash([5, 4]); c.strokeRect(x * S + 7, y * S + 7, S - 14, S - 14); c.setLineDash([]); c.fillStyle = "#f2b63c"; c.font = "700 20px Mali, sans-serif"; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText("ลับ", x * S + 24, y * S + 26); }
  return cv;
}

/* ---------- ภาพตัวละคร ---------- */
const SK = "#eebf94", HAIR = "#3c2a22";
const eyes = (c, y = 50, g = 9, r = 2.8) => { c.fillStyle = INK; for (const s of [-1, 1]) { c.beginPath(); c.arc(50 + s * g, y, r, 0, 7); c.fill(); } };
const smile = (c, y = 60, w = 6) => { c.beginPath(); c.arc(50, y - 3, w, .5, 2.6); c.stroke(); };
const body = (c, f) => { c.beginPath(); c.moveTo(14, 104); c.quadraticCurveTo(18, 72, 50, 71); c.quadraticCurveTo(82, 72, 86, 104); c.closePath(); fs(c, f); };
const head = (c, f = SK, r = 21) => disc(c, 50, 50, r, f, r * 1.05);
const hat = (c, f, p) => { c.beginPath(); c.moveTo(...p[0]); for (const q of p.slice(1)) q.length === 4 ? c.quadraticCurveTo(...q) : c.lineTo(...q); c.closePath(); fs(c, f); };
const dark = (h, k) => "#" + [1, 3, 5].map(i => Math.max(0, Math.min(255, Math.round(parseInt(h.slice(i, i + 2), 16) * k))).toString(16).padStart(2, "0")).join("");
const ART = {
  knight(c, k) { body(c, "#a9b8c2"); head(c); hat(c, "#a9b8c2", [[27, 52], [26, 24, 50, 22], [74, 24, 73, 52], [66, 52], [64, 42], [54, 42], [53, 62], [47, 62], [46, 42], [36, 42], [34, 52]]); hat(c, "#e05a5a", [[50, 22], [52, 6, 70, 8], [62, 14, 56, 22]]); eyes(c, 50); },
  mage(c, k) { body(c, dark(k, .7)); head(c); hat(c, "#e9ece6", [[33, 58], [36, 92, 50, 94], [64, 92, 67, 58], [50, 70, 33, 58]]); eyes(c, 50); hat(c, dark(k, .7), [[18, 42], [50, 32, 82, 42], [68, 34], [58, 4], [44, 8, 32, 34]]); c.fillStyle = "#f2b63c"; c.beginPath(); c.arc(50, 25, 4, 0, 7); c.fill(); },
  rogue(c, k) { body(c, dark(k, .6)); head(c); hat(c, dark(k, .6), [[24, 78], [18, 20, 50, 18], [82, 20, 76, 78], [70, 72], [74, 34, 50, 34], [26, 34, 30, 72]]); hat(c, "#2b2f3a", [[30, 56], [50, 62, 70, 56], [68, 74, 50, 76], [32, 74, 30, 56]]); eyes(c, 49); },
  priest(c, k) { body(c, "#f1efe4"); hat(c, HAIR, [[26, 72], [20, 26, 50, 25], [80, 26, 74, 72]]); head(c, SK, 19); hat(c, HAIR, [[30, 46], [34, 28, 50, 29], [66, 28, 70, 46], [54, 34, 30, 46]]); eyes(c, 52); smile(c, 62); c.save(); c.strokeStyle = "#f2b63c"; c.lineWidth = 4; c.beginPath(); c.ellipse(50, 17, 17, 5, 0, 0, 7); c.stroke(); c.restore(); disc(c, 50, 86, 6, "#f2b63c"); },
  ranger(c, k) { body(c, "#5f8554"); head(c); hat(c, "#5f8554", [[20, 42], [40, 30], [44, 18, 62, 20], [84, 40], [60, 42, 20, 42]]); hat(c, "#e05a5a", [[62, 28], [76, 6, 82, 8], [78, 22, 68, 32]]); eyes(c, 51); smile(c, 62); },
  brute(c, k) { body(c, "#a06c44"); head(c, "#d99f74", 22); hat(c, "#a44a2a", [[28, 56], [26, 90, 50, 92], [74, 90, 72, 56], [62, 60, 50, 60], [38, 60, 28, 56]]); hat(c, "#a44a2a", [[30, 40], [30, 24, 50, 24], [70, 24, 70, 40], [50, 32, 30, 40]]); eyes(c, 49); line(c, 36, 42, 46, 45, 64, 42, 54, 45); },
  villager(c, k) { body(c, dark(k, .8)); head(c); hat(c, HAIR, [[28, 48], [28, 24, 50, 25], [74, 24, 72, 48], [62, 34, 28, 48]]); eyes(c, 52); smile(c, 63); },
  elder(c, k) { body(c, dark(k, .8)); disc(c, 50, 22, 10, "#dfe3e1"); hat(c, "#dfe3e1", [[27, 56], [24, 24, 50, 25], [76, 24, 73, 56]]); head(c, SK, 19); hat(c, "#dfe3e1", [[31, 46], [36, 30, 50, 32], [64, 30, 69, 46], [50, 36, 31, 46]]); c.beginPath(); c.arc(41, 52, 4, 3.4, 6); c.moveTo(63, 52); c.arc(59, 52, 4, 3.4, 6); c.stroke(); smile(c, 63); line(c, 32, 58, 36, 60, 68, 58, 64, 60); },
  child(c, k) { body(c, dark(k, .95)); disc(c, 25, 44, 8, HAIR); disc(c, 75, 44, 8, HAIR); head(c, SK, 20); hat(c, HAIR, [[30, 48], [30, 28, 50, 28], [70, 28, 70, 48], [50, 40, 30, 48]]); eyes(c, 54, 9, 3.6); smile(c, 65, 5); },
  merchant(c, k) { body(c, dark(k, .75)); head(c, "#dca77e", 22); hat(c, "#3c2a22", [[36, 60], [42, 56, 50, 60], [58, 56, 64, 60], [50, 66, 36, 60]]); eyes(c, 49); hat(c, "#a43e4c", [[26, 38], [24, 18, 50, 18], [78, 16, 74, 38], [50, 30, 26, 38]]); disc(c, 50, 90, 7, "#f2b63c"); },
  guard(c, k) { body(c, dark(k, .8)); head(c); hat(c, "#8b98a1", [[22, 46], [30, 22, 50, 14], [70, 22, 78, 46], [50, 38, 22, 46]]); eyes(c, 53); line(c, 43, 64, 57, 64); c.lineWidth = 4; line(c, 86, 30, 86, 100); c.lineWidth = 3; shape(c, [[80, 32], [86, 14], [92, 32]]); fs(c, "#cfd9d6"); },
  goblin(c, k) { body(c, "#7a5a3a"); hat(c, "#93ad4e", [[32, 44], [4, 32], [12, 54, 34, 60]]); hat(c, "#93ad4e", [[68, 44], [96, 32], [88, 54, 66, 60]]); head(c, "#93ad4e"); disc(c, 41, 48, 6, "#f7e27a"); disc(c, 59, 48, 6, "#f7e27a"); eyes(c, 48, 9, 2.2); c.beginPath(); c.moveTo(38, 60); c.quadraticCurveTo(50, 68, 62, 60); c.stroke(); shape(c, [[42, 61], [45, 68], [48, 63]]); c.lineWidth = 1.5; fs(c, "#fff"); },
  skeleton(c) { body(c, "#4b5560"); head(c, "#eef0e8", 21); box(c, 39, 62, 22, 13, "#eef0e8", 3); line(c, 46, 63, 46, 74, 54, 63, 54, 74); c.fillStyle = INK; for (const s of [-1, 1]) { c.beginPath(); c.arc(50 + s * 9, 49, 6, 0, 7); c.fill(); } shape(c, [[47, 60], [50, 54], [53, 60]]); c.fill(); },
  wolf(c) { hat(c, "#78848e", [[18, 104], [16, 60, 30, 44], [24, 12], [42, 30], [58, 30], [76, 12], [70, 44], [84, 60, 82, 104]]); hat(c, "#d8dedd", [[36, 56], [40, 84, 50, 84], [60, 84, 64, 56], [50, 62, 36, 56]]); disc(c, 50, 78, 5, INK, 4); eyes(c, 50, 12, 3.4); line(c, 32, 42, 42, 46, 68, 42, 58, 46); },
  spider(c) { c.lineWidth = 4; for (const s of [-1, 1]) for (let i = 0; i < 4; i++) { c.beginPath(); c.moveTo(50 + s * 14, 54 + i * 3); c.quadraticCurveTo(50 + s * 34, 26 + i * 16, 50 + s * 42, 42 + i * 17); c.stroke(); } c.lineWidth = 3; disc(c, 50, 40, 20, "#584a68"); disc(c, 50, 66, 15, "#6d5c80"); c.fillStyle = "#f2706a"; for (const [a, b, r] of [[43, 66, 3.5], [57, 66, 3.5], [38, 60, 2], [62, 60, 2], [47, 59, 2], [53, 59, 2]]) { c.beginPath(); c.arc(a, b, r, 0, 7); c.fill(); } },
  slime(c, k) { hat(c, "#74c6a0", [[12, 88], [10, 60, 26, 56], [28, 22, 50, 22], [72, 22, 74, 56], [90, 60, 88, 88], [50, 96, 12, 88]]); c.fillStyle = "rgba(255,255,255,.6)"; c.beginPath(); c.ellipse(38, 38, 7, 4, -.7, 0, 7); c.fill(); eyes(c, 58, 11, 4); smile(c, 70, 7); },
  ghost(c) { hat(c, "#e6eef2", [[22, 94], [18, 18, 50, 16], [82, 18, 78, 94], [70, 82], [60, 94], [50, 82], [40, 94], [30, 82]]); eyes(c, 48, 11, 5); disc(c, 50, 64, 5, INK, 7); },
  dragon(c) { hat(c, "#b8473f", [[30, 40], [14, 6], [40, 26], [60, 26], [86, 6], [70, 40], [78, 62, 64, 88], [50, 98, 36, 88], [22, 62, 30, 40]]); disc(c, 38, 47, 6, "#f7e27a"); disc(c, 62, 47, 6, "#f7e27a"); c.fillStyle = INK; c.fillRect(36.8, 42, 2.4, 10); c.fillRect(60.8, 42, 2.4, 10); eyes(c, 76, 6, 2.4); line(c, 36, 86, 64, 86); shape(c, [[40, 86], [43, 94], [46, 86]]); fs(c, "#fff"); shape(c, [[54, 86], [57, 94], [60, 86]]); fs(c, "#fff"); },
  frog(c) { hat(c, "#5f9c7a", [[8, 104], [8, 54, 26, 46], [50, 34, 74, 46], [92, 54, 92, 104]]); disc(c, 29, 38, 14, "#5f9c7a"); disc(c, 71, 38, 14, "#5f9c7a"); disc(c, 29, 37, 9, "#f7d95a"); disc(c, 71, 37, 9, "#f7d95a"); c.fillStyle = INK; c.fillRect(22, 35.4, 14, 3.4); c.fillRect(64, 35.4, 14, 3.4); c.beginPath(); c.moveTo(18, 66); c.quadraticCurveTo(50, 84, 82, 66); c.stroke(); }
};
const cache = new Map(), imgs = new Map();
let onImage = () => { };
function image(id, src) {
  if (!id || !src) return null; let i = imgs.get(id); if (!i) { i = new Image(); i.onload = () => { cache.clear(); onImage(); }; i.src = src; imgs.set(id, i); } return i.complete && i.naturalWidth ? i : null;
}
function portrait(art, color, size, img) {
  const key = art + color + size + (img ? img.src.length + img.src.slice(-24) : ""); let cv = cache.get(key); if (cv) return cv;
  cv = mk(size, size); const c = cv.getContext("2d"), k = size / 100; c.scale(k, k); c.save(); c.beginPath(); c.arc(50, 50, 47, 0, 7); c.clip();
  c.fillStyle = color; c.fillRect(0, 0, 100, 100); c.fillStyle = "rgba(255,255,255,.28)"; c.beginPath(); c.arc(50, 44, 40, 0, 7); c.fill();
  c.strokeStyle = INK; c.lineWidth = 3; c.lineJoin = c.lineCap = "round";
  if (img) { const r = Math.max(100 / img.naturalWidth, 100 / img.naturalHeight), w = img.naturalWidth * r, h = img.naturalHeight * r; c.drawImage(img, 50 - w / 2, 50 - h / 2, w, h); } else { c.translate(5, 5); c.scale(.9, .9); (ART[art] || ART.villager)(c, color); }
  c.restore(); c.strokeStyle = INK; c.lineWidth = 3; c.beginPath(); c.arc(50, 50, 48, 0, 7); c.stroke(); c.strokeStyle = color; c.lineWidth = 5; c.beginPath(); c.arc(50, 50, 44, 0, 7); c.stroke();
  if (cache.size > 400) cache.clear(); cache.set(key, cv); return cv;
}

/* ---------- ลูกเต๋า ---------- */
const SIDES = { 4: 3, 6: 4, 8: 4, 10: 5, 12: 5, 20: 6, 100: 10 };
function die(c, s, v, x, y, r, rot, o = {}) {
  const n = SIDES[s] || 6, a0 = -Math.PI / 2 + (s === 6 ? Math.PI / 4 : 0); c.save(); c.translate(x, y); c.rotate(rot); c.globalAlpha = o.drop ? .35 : 1; c.lineJoin = "round"; c.strokeStyle = INK; c.lineWidth = r * .07;
  const P = R => Array.from({ length: n }, (_, i) => [Math.cos(a0 + i / n * 6.2832) * R, Math.sin(a0 + i / n * 6.2832) * R]);
  shape(c, P(r)); fs(c, o.color || "#f2b63c"); c.lineWidth = r * .035; c.globalAlpha *= .55;
  if (s === 20 || s === 100) { const q = [0, 1, 2].map(i => [Math.cos(-Math.PI / 2 + i * 2.0944) * r * .62, Math.sin(-Math.PI / 2 + i * 2.0944) * r * .62]); shape(c, q); c.stroke(); if (n === 6) P(r).forEach((p, i) => { const a = q[Math.floor(((i + 1) % 6) / 2)], b = q[Math.floor(i / 2) % 3]; line(c, p[0], p[1], a[0], a[1]); if (i % 2) line(c, p[0], p[1], b[0], b[1]); }); }
  else if (s === 10 || s === 12) { shape(c, P(r * .66)); c.stroke(); P(r).forEach((p) => line(c, p[0], p[1], p[0] * .66, p[1] * .66)); }
  else if (s === 8) line(c, -r, 0, 0, r * .3, 0, r * .3, r, 0);
  c.globalAlpha = o.drop ? .5 : 1; c.fillStyle = INK; c.font = "700 " + r * (String(v).length > 1 ? .62 : .72) + "px 'IBM Plex Sans Thai', sans-serif"; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText(v, 0, r * (s === 4 ? .16 : .05)); c.restore();
}
window.Draw = { S, INK, mapLayer, portrait, image, forget: () => { imgs.clear(); cache.clear(); }, die, tile(g, o, size) { const m = { w: 1, h: 1, g: [g], o: [o], bg: "" }, cv = mk(size, size), c = cv.getContext("2d"); c.imageSmoothingQuality = "high"; c.drawImage(mapLayer(m, true), 0, 0, size, size); return cv; }, set onImage(f) { onImage = f; } };
})();

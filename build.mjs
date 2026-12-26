import fs from "node:fs";
const r = f => fs.readFileSync(new URL(f, import.meta.url), "utf8"), b = f => fs.readFileSync(new URL("node_modules/@fontsource/" + f, import.meta.url)).toString("base64");
const TH = "U+02D7,U+0303,U+0331,U+0E01-0E5B,U+200C-200D,U+25CC", F = (fam, dir, w) => ["thai", "latin"].map(s => `@font-face{font-family:"${fam}";font-weight:${w};font-display:swap;src:url(data:font/woff2;base64,${b(`${dir}/files/${dir}-${s}-${w}-normal.woff2`)}) format("woff2");unicode-range:${s === "thai" ? TH : "U+0000-00FF,U+2000-206F,U+2122,U+2212"}}`).join("");
const css = F("IBM Plex Sans Thai", "ibm-plex-sans-thai", 400) + F("IBM Plex Sans Thai", "ibm-plex-sans-thai", 600) + F("Mali", "mali", 500) + F("Mali", "mali", 700) + r("src/style.css");
const js = ["node_modules/peerjs/dist/peerjs.min.js", "src/engine.js", "src/sample.js", "src/draw.js", "src/net.js", "src/ui.js"].map(f => "<script>" + r(f).replace(/\/\/# sourceMappingURL.*/g, "").replace(/<\/script/gi, "<\\/script") + "</script>").join("\n");
fs.writeFileSync(new URL("index.html", import.meta.url), `<!DOCTYPE html>
<html lang="th"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><title>เปิดโต๊ะ</title><meta name="description" content="สร้างและเล่น D&amp;D กับเพื่อนในเว็บเดียว"><style>${css}</style></head><body><div id="app"></div>
${js}</body></html>`);
console.log("index.html", Math.round(fs.statSync(new URL("index.html", import.meta.url)).size / 1024) + " KB");

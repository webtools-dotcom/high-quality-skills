import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { smokeFindings, findBrowser } from "./page-check.mjs";
import { walk } from "./walk.mjs";
test("the walk uses an app like a person and says where it breaks", { skip: !findBrowser() }, async () => {
  const dir = mkdtempSync(join(tmpdir(), "dc-walk-")), file = join(dir, "index.html");
  writeFileSync(file, `<form><label>Customer <input id="n"></label><label>Price <input id="p" type="number"></label><label>Due <input id="d" type="date"></label><button>Save</button></form>
    <label>Broken <input id="b"></label><ul></ul><script>
    const all = JSON.parse(localStorage.list || "[]"), ul = document.querySelector("ul");
    const draw = () => ul.replaceChildren(...all.map((o) => { const li = document.createElement("li"), b = document.createElement("button"), t = document.createElement("span");
      t.textContent = o.n + " " + o.p + (o.cut ? " is cut" : "") + (o.d ? " due" : ""); b.textContent = "Mark cut"; b.hidden = !!o.cut; b.onclick = () => { o.cut = 1; localStorage.list = JSON.stringify(all); draw(); }; li.append(t, b); return li; }));
    document.forms[0].onsubmit = (e) => { e.preventDefault(); all.push({ n: n.value, p: p.value, d: d.value }); localStorage.list = JSON.stringify(all); draw(); };
    document.addEventListener("input", (e) => { if (e.target.id === "b") { const c = e.target.cloneNode(); c.value = e.target.value; e.target.replaceWith(c); } }); draw();</script>`);
  const add = (name) => [`fill Customer = ${name}`, "fill price = 500", "fill Due = today+1", "tap Save"];
  const last = async (...steps) => { const r = await walk(file, steps); return (r.ok ? "" : "FAILED ") + r.lines.at(-1); };
  try {
    const got = await Promise.all([
      last(...add("Asha"), ...add("Imran"), "tap Mark cut in Asha", "reopen", "see Asha 500 is cut due", "gone Imran 500 is cut"),
      last(...add("Asha"), ...add("Imran"), "tap Mark cut in Asha", "tap Mark cut in Asha"), // only Imran's is left
      last("see Nothing like this"), last("fill Broken = 7")]);
    assert.match(got[0], /^ok/);
    assert.match(got[1], /^FAILED.*\n.*no button or link with that name there/);
    assert.match(got[2], /it is not on the screen/);
    assert.match(got[3], /keyboard closes/);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test("the walk taps the button with that exact name before one that only mentions it", { skip: !findBrowser() }, async () => {
  const dir = mkdtempSync(join(tmpdir(), "dc-walk-")), file = join(dir, "index.html");
  writeFileSync(file, `<ul><li>Ganesh, 20 entries of milk, 165 litres <button onclick="o.textContent='paid'">Settle</button></li></ul>
    <p>Ganesh <button aria-label="Undo settlement" onclick="o.textContent='undone'">Undo</button></p><output id="o"></output>`);
  try { assert.ok((await walk(file, ["tap Settle in Ganesh", "see paid"])).ok); } finally { rmSync(dir, { recursive: true, force: true }); }
});

import { readFileSync } from "node:fs";
const STORE = readFileSync(new URL("../assets/store.js", import.meta.url), "utf8");
test("an app built on the store passes the whole page check", { skip: !findBrowser() && "no Chrome or Edge" }, async () => {
  const dir = mkdtempSync(join(tmpdir(), "dc-store-"));
  try {
    writeFileSync(join(dir, "store.js"), STORE);
    writeFileSync(join(dir, "index.html"), `<!doctype html><p id="day"></p><p id="msg"></p><form id="f"><input id="n" required><button>Add</button></form><button id="undo">Undo</button><p id="o"></p><script src="store.js"></script><script>
const $ = (id) => document.getElementById(id);
const store = createStore({ key: "shop.v1", clean: (d) => ({ list: Array.isArray(d?.list) ? d.list.filter((x) => typeof x === "string") : [] }), draw, tell: (m) => { $("msg").textContent = m; } });
function draw() { $("day").textContent = new Date().toLocaleDateString("en-IN"); $("o").textContent = store.get().list.join(", "); $("undo").hidden = !store.undoLabel(); }
$("f").addEventListener("submit", (e) => { e.preventDefault(); if (!store.change((s) => { s.list.push($("n").value); }, "Added")) $("f").reset(); });
$("undo").addEventListener("click", () => store.undo());
draw();
</script>`);
    assert.deepEqual(await smokeFindings(join(dir, "index.html")), []);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

import { openBrowser } from "./page-check.mjs";
test("Undo can be tapped while a dialog is open, also after the dialog is drawn again", { skip: !findBrowser() && "no Chrome or Edge" }, async () => {
  const dir = mkdtempSync(join(tmpdir(), "dc-above-"));
  const html = (call) => `<!doctype html><p>Today</p><div id="bar" style="position:fixed;bottom:0;left:0;width:200px;height:50px"><button id="undo">Undo</button></div><dialog id="d" style="width:300px"><p>Order</p><button id="save" style="display:block;width:100%;height:50px">Save</button></dialog><script src="store.js"></script><script>${call}</script>`;
  try {
    writeFileSync(join(dir, "store.js"), STORE);
    writeFileSync(join(dir, "left.html"), html(""));
    writeFileSync(join(dir, "kept.html"), html("keepAbove(document.getElementById('bar'))"));
    const [left, kept] = await Promise.all(["left", "kept"].map((n) => smokeFindings(join(dir, n + ".html"))));
    assert.match(left.join("\n"), /call keepAbove\(document/);
    assert.deepEqual(kept, []);
    const page = await openBrowser(join(dir, "kept.html"));
    try {
      await page.open();
      const reach = `new Promise((r) => setTimeout(() => { const b = undo.getBoundingClientRect(); r(document.elementFromPoint(b.x + 5, b.y + 5) === undo && bar.parentNode.tagName); }, 50))`;
      const save = `(() => { const b = document.getElementById("save").getBoundingClientRect(); return document.elementFromPoint(b.x + 5, b.y + 25)?.id; })()`;
      await page.evaluate("document.head.insertAdjacentHTML('beforeend', '<style>dialog #bar { left: 0; bottom: 0 }</style>'); d.showModal(); 0");
      assert.equal(await page.evaluate(`new Promise((r) => setTimeout(() => r(bar.parentNode.tagName), 50))`), "BODY", "an old offer waits on the page");
      const seen = [];
      for (const step of ["undo.textContent = 'Undo 2'", "d.innerHTML = '<p>Order, drawn again</p><button id=save style=height:50px>Save</button>'"]) {
        await page.evaluate(step + "; 0");
        seen.push(await page.evaluate(reach), await page.evaluate(save));
      }
      await page.evaluate("d.close(); 0");
      assert.deepEqual([...seen, await page.evaluate(reach)], ["DIALOG", "save", "DIALOG", "save", "BODY"]);
      assert.equal(await page.evaluate("getComputedStyle(bar).position"), "fixed"); // back in its own place
    } finally { await page.close(); }
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

// --- an app with a build step ---
import { mkdirSync } from "node:fs";
import { checkFile } from "./ui-check.mjs";
test("a Vite app is built and opened; a build that fails or waits is told apart", { skip: !findBrowser() && "no Chrome or Edge" }, async () => {
  const dir = mkdtempSync(join(tmpdir(), "dc-vite-")), src = join(dir, "src", "main.js");
  try {
    mkdirSync(join(dir, "src")); mkdirSync(join(dir, "node_modules", "vite", "bin"), { recursive: true });
    writeFileSync(join(dir, "package.json"), '{ "devDependencies": { "vite": "8" } }');
    writeFileSync(join(dir, "index.html"), '<div id="root"></div><script type="module" src="/src/main.js"></script>');
    assert.match(await checkFile(src).then(() => { writeFileSync(src, ""); return checkFile(src); }), /Run npm install/);
    // Stands in for Vite: "builds" by copying, is busy the first time, and fails on the word SYNTAX.
    writeFileSync(join(dir, "node_modules", "vite", "bin", "vite.js"), `const fs = require("fs"), out = process.argv[process.argv.indexOf("--outDir") + 1], js = fs.readFileSync("src/main.js", "utf8");
      if (!fs.existsSync("busy")) { fs.writeFileSync("busy", ""); console.error("Error: Found another Vite build process for this project"); process.exit(1); }
      if (js.includes("SYNTAX")) { console.error("Unexpected token"); process.exit(1); }
      fs.writeFileSync(out + "/main.js", js); fs.writeFileSync(out + "/index.html", '<div id="root"></div><script type="module" crossorigin src="./main.js"></script>');`);
    writeFileSync(src, 'function Report() { missing(); }\nroot.innerHTML = "<button>Report</button>"; root.firstChild.onclick = () => Report();');
    assert.match(await checkFile(src), /clicking "Report".*missing is not defined \(in Report/);
    writeFileSync(src, 'root.textContent = "Hello";');
    assert.equal(await checkFile(src), "");
    writeFileSync(src, "SYNTAX");
    assert.match(await checkFile(src), /doesn't build.*Unexpected token/);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

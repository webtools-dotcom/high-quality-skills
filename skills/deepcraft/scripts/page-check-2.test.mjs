// The other half of page-check.test.mjs.
import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { smokeFindings, findBrowser } from "./page-check.mjs";
const smokeAll = (dir, ...names) => Promise.all(names.map((n) => smokeFindings(join(dir, n + ".html"))));
const dayPage = (refresh) => `<!doctype html><h1 id="d"></h1><script>
const show = () => { document.getElementById("d").textContent = "Cooking for " + new Date().toLocaleDateString("en-GB", { day: "numeric", month: "short" }); };
show(); ${refresh}
</script>`;
test("flags a page that keeps yesterday's date after midnight, accepts one that renders again", { skip: !findBrowser() && "no Chrome or Edge" }, async () => {
  const dir = mkdtempSync(join(tmpdir(), "dc-day-"));
  try {
    writeFileSync(join(dir, "stale.html"), dayPage(""));
    writeFileSync(join(dir, "fresh.html"), dayPage(`document.addEventListener("visibilitychange", show);`));
    const [stale, fresh] = await smokeAll(dir, "stale", "fresh");
    assert.match(stale.join("\n"), /past midnight/);
    assert.deepEqual(fresh, []);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

const savePage = (save) => `<!doctype html><p id="n">0 paid</p><p id="msg"></p><button id="pay">Mark paid</button><script>
let paid = 0;
document.getElementById("pay").addEventListener("click", () => { paid++; document.getElementById("n").textContent = paid + " paid"; ${save} });
</script>`;
test("flags a save that fails silently or crashes, accepts one that tells the person", { skip: !findBrowser() && "no Chrome or Edge" }, async () => {
  const dir = mkdtempSync(join(tmpdir(), "dc-save-"));
  try {
    writeFileSync(join(dir, "crash.html"), savePage(`localStorage.setItem("p", paid);`));
    writeFileSync(join(dir, "silent.html"), savePage(`try { localStorage.setItem("p", paid); } catch {}`));
    writeFileSync(join(dir, "told.html"), savePage(`try { localStorage.setItem("p", paid); } catch { document.getElementById("msg").textContent = "Couldn't save on this phone."; }`));
    const [crash, silent, told] = await smokeAll(dir, "crash", "silent", "told");
    assert.match(crash.join("\n"), /storage is full: .*quota/i);
    assert.match(silent.join("\n"), /page said nothing/);
    assert.deepEqual(told, []);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

// A booking desk as models write it: tabs first, a phone field that takes digits, no <form>, saving fails silently.
const deskPage = (open, close, save) => `<!doctype html><nav><button onclick="go('m')">Money</button></nav>
<div id="s"><button onclick="show()">6 AM</button></div><div id="m" hidden>No money yet</div>
${open}<input id="who" placeholder="Name"><input id="tel" inputmode="numeric" placeholder="Phone"><button ${save}>Save</button>${close}<p id="err"></p><script>
const $ = (id) => document.getElementById(id);
function go(v) { $("s").hidden = v !== "s"; $("m").hidden = v !== "m"; }
function show() { $("box").hidden = false; }
function store(e) { e?.preventDefault(); if (!$("who").value || !/^\\d{10}$/.test($("tel").value)) { $("err").textContent = "Enter a 10-digit number"; return; }
  try { localStorage.setItem("b", JSON.stringify([{ who: $("who").value }])); } catch {} }
</script>`;
test("gets past tabs, phone fields and fields outside a form to reach a save", { skip: !findBrowser() && "no Chrome or Edge" }, async () => {
  const dir = mkdtempSync(join(tmpdir(), "dc-desk-"));
  try {
    writeFileSync(join(dir, "form.html"), deskPage('<form id="box" hidden onsubmit="store(event)">', "</form>", ""));
    writeFileSync(join(dir, "loose.html"), deskPage('<div id="box" hidden>', "</div>", 'onclick="store()"'));
    for (const f of await smokeAll(dir, "form", "loose")) assert.match(f.join("\n"), /page said nothing/);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test("flags a first screen any business could have and a table too wide for a phone, accepts one leading number", { skip: !findBrowser() && "no Chrome or Edge" }, async () => {
  const dir = mkdtempSync(join(tmpdir(), "dc-look-"));
  try {
    const boxes = `<div style="display:grid;grid-template-columns:1fr 1fr">${["Cylinders out", "Full in shop", "At the plant", "Profit this month"].map((l, i) => `<div style="border:1px solid"><b>${i + 7}</b><p>${l}</p></div>`).join("")}</div>`;
    const row = (tag, words) => `<tr>${words.map((w) => `<${tag}>${w}</${tag}>`).join("")}</tr>`;
    const table = (css) => `<style>${css}</style><table>${row("th", ["Buyer", "Since last purchase", "Amount due", "Phone"])}${row("td", ["Sharma Vegetables and Sons Wholesale Traders", "Thursday the 24th of December", "4,200", "98260 12345"])}</table>`;
    const pages = { boxes, led: `<b style="font-size:60px">2,200</b>${boxes}`, stackedBoxes: `<style>@media (max-width: 600px) { body > div { display: block !important; } }</style>${boxes}`, title: "<h2>Quick Actions</h2><button>Sell</button>", wide: table(""), stacked: table("tr, td, th { display: block; }"), days: `<div style="display:grid;grid-template-columns:repeat(3,1fr)">${["Mon", "Tue", "Wed"].map((d, i) => `<div style="border:1px solid"><p>${d}</p><b>${i + 12}</b></div>`).join("")}</div>` };
    for (const [name, body] of Object.entries(pages)) writeFileSync(join(dir, name + ".html"), `<!doctype html><meta name="viewport" content="width=device-width">${body}`);
    const [grid, led, narrow, title, wide, stacked, days] = await Promise.all(Object.keys(pages).map((n) => smokeFindings(join(dir, n + ".html"))));
    assert.match(grid.join("\n"), /grid of number boxes \(Cylinders out/i);
    assert.match(narrow.join("\n"), /grid of number boxes/);
    assert.match(title.join("\n"), /part called "Quick Actions"/);
    assert.match(wide.join("\n"), /a table \(Buyer, .*doesn't fit a phone/);
    assert.deepEqual([led, stacked, days], [[], [], []]);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test("flags NaN or undefined on screen, on load or after a tap, accepts a page without them", { skip: !findBrowser() && "no Chrome or Edge" }, async () => {
  const dir = mkdtempSync(join(tmpdir(), "dc-nan-"));
  try {
    writeFileSync(join(dir, "load.html"), `<!doctype html><p id="o"></p><script>o.textContent = ({ crates: 4 }.sold - 1) + " crates unsold";</script>`);
    writeFileSync(join(dir, "tap.html"), `<!doctype html><p id="o">Today</p><button onclick="o.textContent = 'Since ' + {}.date">Buyers</button>`);
    writeFileSync(join(dir, "good.html"), `<!doctype html><p>Nandini owes 40</p><button>Buyers</button>`);
    const [load, tap, good] = await smokeAll(dir, "load", "tap", "good");
    assert.match(load.join("\n"), /on load: the screen shows "NaN crates unsold"/);
    assert.match(tap.join("\n"), /clicking "Buyers": the screen shows "Since undefined"/);
    assert.deepEqual(good, []);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

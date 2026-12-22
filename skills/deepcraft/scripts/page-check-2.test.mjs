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

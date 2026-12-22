// Run: node --test skills/deepcraft/scripts/ui-check.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import { storageFindings } from "./ui-check.mjs";

const flagged = (code) => storageFindings(code).length > 0;

test("flags saved data parsed without try", () => {
  assert.ok(flagged(`const list = JSON.parse(localStorage.getItem("k")) || [];`));
});
test("flags try that returns the parsed value whole", () => {
  assert.ok(flagged(`const s = localStorage.getItem("k");\ntry {\n  return JSON.parse(s);\n} catch { return []; }`));
});
test("accepts fields taken with a fallback inside try", () => {
  assert.ok(!flagged(`try {\n  const d = JSON.parse(localStorage.getItem("k"));\n  state.items = d.items || [];\n} catch {}`));
});
test("accepts a version or shape check", () => {
  assert.ok(!flagged(`try {\n  const d = JSON.parse(localStorage.getItem("k"));\n  if (d.version !== 1) return init();\n  return d;\n} catch {}`));
  assert.ok(!flagged(`try {\n  const d = JSON.parse(localStorage.getItem("k"));\n  return Array.isArray(d) ? d : [];\n} catch {}`));
});
test("ignores JSON.parse that isn't reading storage", () => {
  assert.ok(!flagged(`const body = JSON.parse(text);`));
});

import { missingIdFindings, undefinedCallFindings } from "./page-check.mjs";
const page = (html, js) => [{ name: "index.html", text: html }, { name: "app.js", text: js }];

test("flags an element ID the code looks up that the page lacks", () => {
  const f = missingIdFindings(page('<button id="save">Save</button>', 'document.getElementById("save").onclick = go;\ndocument.getElementById("closeBtn").onclick = stop;'));
  assert.equal(f.length, 1);
  assert.match(f[0], /closeBtn/);
});

test("accepts IDs made in code, by a helper, or with a prefix", () => {
  const js = 'const $ = (id) => document.getElementById(id);\n$("total").textContent = 1;\nel("div", { id: "modal-root" });\nlist.innerHTML = `<li id="row-${n}">`;\n' +
    'document.getElementById("modal-root"); document.getElementById("row-3"); booking.id = Date.now();';
  assert.deepEqual(missingIdFindings(page('<p id="total"></p>', js)), []);
});

test("flags a function that is called but never written", () => {
  const f = undefinedCallFindings(page("", "function render() { viewCustomers(); }\nrender();"));
  assert.equal(f.length, 1);
  assert.match(f[0], /viewCustomers/);
});

test("does not take styles inside a script for calls", () => {
  const js = "const s = document.createElement('style');\ns.textContent = `.a { color: rgba(20, 27, 34, 0.25); width: calc(100% - 8px); background: linear-gradient(red, blue); }`;";
  assert.deepEqual(undefinedCallFindings(page("", js)), []);
});

test("does not take \\B( in a search pattern for a call", () => {
  assert.deepEqual(undefinedCallFindings(page("", String.raw`const t = "1234".replace(/\B(?=(\d{2})+(?!\d))/g, ",");`)), []);
});

test("accepts methods with default values, callbacks and browser functions", () => {
  const js = "class App {\n  dateKey(d = new Date()) { return d.toISOString(); }\n  run(fn) { fn(this.dateKey()); requestAnimationFrame(() => {}); alert('Saved (2)'); }\n}\nnew App().run((x) => parseInt(x));";
  assert.deepEqual(undefinedCallFindings(page("", js)), []);
  const stub = "const doc = { body: { classList: { add() {}, remove() {} } } };\ndoc.body.classList.add('x'); add('y'); remove('z');";
  assert.deepEqual(undefinedCallFindings(page("", stub)), []);
  assert.equal(undefinedCallFindings(page("", "const o = { add() {} }; openDialog();")).length, 1);
  const tpl = "const n = 2; el.innerHTML = `<p>${n} repair job(s)</p>${[1].map((x) => `<i>${x} item(s) ${fmt(x)}</i>`).join('')}`;";
  assert.deepEqual(undefinedCallFindings(page("", tpl)).map((f) => f.split(":")[1].trim().split("(")[0]), ["fmt"]);
});

import { testFindings } from "./page-check.mjs";
import { mkdtempSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

test("reports a failing rule test by name", () => {
  const dir = mkdtempSync(join(tmpdir(), "dc-test-"));
  try {
    writeFileSync(join(dir, "logic.test.mjs"), 'import test from "node:test";\nimport assert from "node:assert";\ntest("bill for June", () => assert.equal(1, 2));\n');
    const f = testFindings(dir);
    assert.equal(f.length, 1);
    assert.match(f[0], /bill for June/);
    mkdirSync(join(dir, "app/tests"), { recursive: true }); // tests/ is found as well as test/
    writeFileSync(join(dir, "app/tests/fees.test.mjs"), 'import test from "node:test";\ntest("fee for July", () => { throw new Error("no"); });\n');
    assert.match(testFindings(join(dir, "app"))[0], /fee for July/);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

import { smokeFindings, findBrowser } from "./page-check.mjs";
const smokeAll = (dir, ...names) => Promise.all(names.map((n) => smokeFindings(join(dir, n + ".html"))));
const storePage = (load) => `<!doctype html><p id="o"></p><script>
let list; ${load}
document.getElementById("o").textContent = list.map((c) => c.name).join(", ");
</script>`;
const SEED = `const SAMPLE = [{ name: "Asha Kulkarni", plan: "veg" }, { name: "Ravi Deshmukh", plan: "nonveg" }];`;
test("flags unreadable saved data replaced on the next open, accepts data kept", { skip: !findBrowser() && "no Chrome or Edge" }, async () => {
  const dir = mkdtempSync(join(tmpdir(), "dc-page-"));
  try {
    writeFileSync(join(dir, "bad.html"), storePage(`${SEED} try { list = JSON.parse(localStorage.getItem("c")) ?? SAMPLE; } catch { list = SAMPLE; } localStorage.setItem("c", JSON.stringify(list));`));
    writeFileSync(join(dir, "good.html"), storePage(`${SEED} const raw = localStorage.getItem("c"); try { list = raw ? JSON.parse(raw) : SAMPLE; if (!Array.isArray(list)) list = []; if (!raw) localStorage.setItem("c", JSON.stringify(list)); } catch { list = []; }`));
    const [bad, good] = await smokeAll(dir, "bad", "good");
    assert.match(bad.join("\n"), /replaced it/);
    assert.deepEqual(good, []);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test("flags saved data that grows on every open, accepts data loaded as saved", { skip: !findBrowser() && "no Chrome or Edge" }, async () => {
  const dir = mkdtempSync(join(tmpdir(), "dc-grow-"));
  try {
    writeFileSync(join(dir, "grows.html"), storePage(`${SEED} let saved = []; try { saved = JSON.parse(localStorage.getItem("c")) ?? []; } catch {} list = SAMPLE.concat(saved); localStorage.setItem("c", JSON.stringify(list));`));
    writeFileSync(join(dir, "kept.html"), storePage(`${SEED} let saved = null; try { saved = JSON.parse(localStorage.getItem("c")); } catch {} list = Array.isArray(saved) ? saved : SAMPLE; localStorage.setItem("c", JSON.stringify(list));`));
    const [grows, kept] = await smokeAll(dir, "grows", "kept");
    assert.match(grows.join("\n"), /saves more than before/);
    assert.doesNotMatch(kept.join("\n"), /saves more than before/);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test("flags a hidden element a CSS display rule puts on screen, accepts one hidden properly", { skip: !findBrowser() && "no Chrome or Edge" }, async () => {
  const dir = mkdtempSync(join(tmpdir(), "dc-hid-"));
  try {
    const bar = (css) => `<!doctype html><style>.toast { display: flex; height: 40px; } ${css}</style><p>Today</p><div id="toast" class="toast" hidden></div>`;
    writeFileSync(join(dir, "shown.html"), bar(""));
    writeFileSync(join(dir, "kept.html"), bar("[hidden] { display: none !important; }"));
    const [shown, kept] = await smokeAll(dir, "shown", "kept");
    assert.match(shown.join("\n"), /div#toast has the hidden attribute but is on screen/);
    assert.doesNotMatch(kept.join("\n"), /hidden attribute/);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test("says so when a button freezes the page, and does not wait for ever", { skip: !findBrowser() && "no Chrome or Edge", timeout: 60_000 }, async () => {
  const dir = mkdtempSync(join(tmpdir(), "dc-loop-"));
  try {
    writeFileSync(join(dir, "loop.html"), '<!doctype html><button>Today</button><button onclick="missing.rent++">Add rent</button><button onclick="for (;;);">Work out rent</button>');
    const found = await smokeFindings(join(dir, "loop.html"), { patience: 4000 });
    assert.match(found.join("\n"), /clicking "Work out rent": the page stopped answering/);
    assert.match(found.join("\n"), /clicking "Add rent": ReferenceError/); // named after its own button
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

const addPage = (onBad) => `<!doctype html><button id="fresh">Start fresh</button><form><input name="n" required><button>Add</button></form><p id="o"></p><script>
let list = []; const raw = localStorage.getItem("c"); let ok = true;
try { list = raw ? JSON.parse(raw) : [{ name: "Asha Kulkarni", plan: "veg" }]; if (!Array.isArray(list)) list = []; } catch { ${onBad} }
const save = () => { if (ok) localStorage.setItem("c", JSON.stringify(list)); };
if (!raw) save();
document.getElementById("fresh").onclick = () => { localStorage.setItem("c", "[]"); };
document.forms[0].onsubmit = (e) => { e.preventDefault(); list.push({ name: e.target.n.value }); try { save(); } catch { document.getElementById("o").textContent = "Couldn't save on this phone."; } };
</script>`;
test("flags unreadable saved data overwritten by the next save, accepts a copy kept or no save", { skip: !findBrowser() && "no Chrome or Edge" }, async () => {
  const dir = mkdtempSync(join(tmpdir(), "dc-next-"));
  try {
    writeFileSync(join(dir, "bad.html"), addPage(""));
    writeFileSync(join(dir, "copied.html"), addPage(`localStorage.setItem("c-unreadable", raw);`));
    writeFileSync(join(dir, "held.html"), addPage("ok = false;"));
    writeFileSync(join(dir, "empty.html"), addPage("").replace("if (!raw) save();", "if (!raw) list = [];")); // saves nothing until a record is added
    const [bad, copied, held, empty] = await smokeAll(dir, "bad", "copied", "held", "empty");
    assert.match(empty.join("\n"), /next save wrote over it/);
    assert.match(bad.join("\n"), /next save wrote over it/);
    assert.deepEqual(copied, []);
    assert.deepEqual(held, []);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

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

import { leftoverFindings } from "./page-check.mjs";
import { mkdirSync } from "node:fs";
test("flags a browser profile left in the project, not a folder of screenshots", () => {
  const dir = mkdtempSync(join(tmpdir(), "dc-left-"));
  try {
    mkdirSync(join(dir, "docs/screenshots"), { recursive: true });
    writeFileSync(join(dir, "docs/screenshots/home.png"), "");
    assert.deepEqual(leftoverFindings(dir), []);
    mkdirSync(join(dir, ".check/profile-1/Default"), { recursive: true });
    writeFileSync(join(dir, ".check/profile-1/Local State"), "{}");
    assert.match(leftoverFindings(dir)[0], /^\.check\/profile-1: a browser profile/);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

import { designFindings, missingFiles } from "./ui-check.mjs";
test("design reports say how to keep the idea, and wait for the stylesheet", () => {
  const list = [{ line: 3, name: "Side-tab accent border", snippet: ".row" }, { name: "Flat type hierarchy" }];
  assert.match(designFindings(list, false)[0], /^line 3: Side-tab accent border \(\.row\); .*whole view/);
  assert.equal(designFindings(list, false).length, 2);
  assert.equal(designFindings(list, true).length, 1);
  const dir = mkdtempSync(join(tmpdir(), "dc-css-"));
  try {
    writeFileSync(join(dir, "index.html"), '<link rel="stylesheet" href="styles.css"><link rel="stylesheet" href="https://fonts.example/a.css"><script>let a = 1</script><script src="app.js"></script>');
    assert.deepEqual(missingFiles(join(dir, "index.html")), ["styles.css", "app.js"]);
    writeFileSync(join(dir, "styles.css"), "");
    assert.deepEqual(missingFiles(join(dir, "index.html")), ["app.js"]);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

import { walk } from "./walk.mjs";
import { colourFindings } from "./ui-check.mjs";
test("names the usual colour pairs by value, and leaves other pairs alone", () => {
  const pair = (lead, spark) => colourFindings(`:root { --lead: ${lead}; --on-lead: #fff; --spark: ${spark}; }`).length;
  assert.deepEqual([pair("#243847", "#B8331B"), pair("#15437A", "#B44418"), pair("#7a1c24", "#0e6b63"), pair("#143d2b", "#e0a526")], [1, 1, 1, 1]);
  assert.deepEqual([pair("#0d5c63", "#9e1b3c"), pair("#165363", "#B5263D"), pair("#115c73", "#b5281c")], [1, 1, 1]); // three businesses, one teal
  assert.deepEqual([pair("#22383b", "#0c6e6a"), pair("#8e3b23", "#0c544f"), pair("#B3204A", "#F2B705"), pair("#333", "#B44418")], [0, 0, 0, 0]);
  assert.deepEqual(colourFindings("body { color: #123456 }"), []);
});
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

import { pick, contrast } from "./pick.mjs";
test("the roll reaches every choice and never offers the same lettering twice", () => {
  const places = new Set(), pages = new Set(), leads = new Set();
  for (let i = 0; i < 500; i++) {
    const p = pick();
    places.add(p.place); pages.add(p.page);
    assert.notEqual(p.lettering[0], p.lettering[1]);
    assert.ok(p.lettering[0] && p.lettering[1]);
    assert.notEqual(p.colours[0].lead.name, p.colours[1].lead.name);
    for (const { lead, spark } of p.colours) { // every rolled pair is readable and passes the skill's own colour check
      leads.add(lead.name);
      for (const c of [lead, spark]) assert.ok(contrast(c.hex, c.on) >= 4.5, `${c.name} ${c.hex} on ${c.on}`);
      assert.deepEqual(colourFindings(`:root { --lead: ${lead.hex}; --spark: ${spark.hex}; }`), [], `${lead.hex} ${spark.hex}`);
    }
  }
  assert.deepEqual([places.size, pages.size, leads.size], [5, 3, 12]);
});

// --- assets/store.js: the saving code apps copy ---
import vm from "node:vm";
import { readFileSync } from "node:fs";
const STORE = readFileSync(new URL("../assets/store.js", import.meta.url), "utf8");
function openStore(saved = {}, extra = {}) {
  const on = {}, told = [];
  const box = { data: { ...saved }, full: false };
  const localStorage = { getItem: (k) => box.data[k] ?? null, setItem: (k, v) => { if (box.full) throw new Error("full"); box.data[k] = String(v); } };
  const c = vm.createContext({ localStorage, structuredClone, setTimeout: (f) => f(), setInterval() {}, addEventListener: (n, f) => { on[n] = f; }, document: { addEventListener() {} } });
  vm.runInContext(STORE + ";globalThis.createStore = createStore;", c);
  const clean = (d, { first, damaged }) => ({ list: (Array.isArray(d?.list) ? d.list : first ? ["sample"] : []).filter((x) => typeof x === "string" || (damaged(), false)) });
  return { store: c.createStore({ key: "app.v1", clean, draw() {}, tell: (m) => told.push(m), ...extra }), box, on, told };
}
const list = (o) => [...o.store.get().list];
test("the store: a failed save changes nothing, and saving again adds one entry, not two", () => {
  const o = openStore();
  assert.deepEqual(list(o), ["sample"]);
  o.box.full = true;
  assert.match(o.store.change((s) => { s.list.push("300"); }, "Saved"), /Couldn't save/);
  assert.deepEqual([list(o), o.told.length], [["sample"], 1]);
  o.box.full = false;
  assert.equal(o.store.change((s) => { s.list.push("300"); }, "Saved"), "");
  assert.deepEqual(JSON.parse(o.box.data["app.v1"]).list, ["sample", "300"]);
});
test("the store: Undo takes back the last change only, and a refused change leaves nothing", () => {
  const o = openStore();
  o.store.change((s) => { s.list.pop(); }, "Deleted");
  o.store.change((s) => { s.list.push("later"); });
  assert.equal(o.store.undoLabel(), ""); // the old Undo is gone, so it can't wipe "later"
  o.store.undo();
  assert.deepEqual(list(o), ["later"]);
  assert.equal(o.store.change((s) => { s.list.push("x"); return { refuse: "That room is taken." }; }), "That room is taken.");
  assert.deepEqual(list(o), ["later"]);
  o.store.change((s) => { s.list = []; }, "Deleted"); o.store.undo();
  assert.deepEqual(list(o), ["later"]);
});
test("the store: unreadable data is copied before anything is saved, and a second tab's records are kept", () => {
  for (const raw of ['{"list":["real"', "null", '{"list":["real",7]}']) {
    const o = openStore({ "app.v1": raw });
    assert.ok(Object.entries(o.box.data).some(([k, v]) => k.startsWith("app.v1.damaged") && v === raw), raw);
    assert.ok(!list(o).includes("sample"));
    assert.equal(o.told.length, 1);
  }
  const o = openStore({ "app.v1": '{"list":["a"]}' });
  o.box.data["app.v1"] = '{"list":["a","from the other tab"]}';
  o.on.storage({ key: "app.v1" });
  o.store.change((s) => { s.list.push("b"); });
  assert.deepEqual(JSON.parse(o.box.data["app.v1"]).list, ["a", "from the other tab", "b"]);
});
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

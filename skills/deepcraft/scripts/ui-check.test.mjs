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

import { homemadeFindings } from "./ui-check.mjs";
test("a home-made money.js is named with the command that copies the tested one; the skill's own files are left alone", () => {
  const dir = mkdtempSync(join(tmpdir(), "dc-own-")), page = join(dir, "index.html"), assets = new URL("../assets/", import.meta.url);
  writeFileSync(page, '<script src="store.js"></script><script src="./money.js"></script><script src="app.js"></script>');
  assert.deepEqual(homemadeFindings(page), []); // not there yet: the missing file is reported instead
  for (const f of ["store.js", "money.js"]) writeFileSync(join(dir, f), readFileSync(new URL(f, assets)));
  assert.deepEqual(homemadeFindings(page), []);
  writeFileSync(join(dir, "money.js"), "const Money = { calculateSiteState() {} };");
  const [found, ...rest] = homemadeFindings(page);
  assert.equal(rest.length, 0);
  assert.match(found, /cp "[^"\\]+\/assets\/money\.js" "\.\/money\.js"/);
});
test("a pink page is not called cream, a cream one is", () => {
  const page = (rgb) => designFindings([{ line: 0, name: "Cream / beige palette", snippet: `cream/beige page background rgb(${rgb})` }], false).length;
  assert.deepEqual(["255, 245, 245", "254, 226, 226", "255, 241, 242", "250, 245, 235", "251, 247, 238"].map(page), [0, 0, 0, 1, 1]);
});
import { colourFindings, saidEnough } from "./ui-check.mjs";
test("the colour habit is named twice for a file, then let go", () => {
  const file = join(mkdtempSync(join(tmpdir(), "dc-said-")), "a.html");
  assert.deepEqual([1, 0, 1, 1, 1].map((n) => saidEnough(file, n)), [false, false, false, true, true]);
});
test("names the usual colour pairs by value, and leaves other pairs alone", () => {
  const pair = (lead, spark) => colourFindings(`:root { --lead: ${lead}; --on-lead: #fff; --spark: ${spark}; }`).length;
  assert.deepEqual([pair("#243847", "#B8331B"), pair("#15437A", "#B44418"), pair("#7a1c24", "#0e6b63"), pair("#143d2b", "#e0a526")], [1, 1, 1, 1]);
  assert.deepEqual([pair("#0d5c63", "#9e1b3c"), pair("#165363", "#B5263D"), pair("#115c73", "#b5281c")], [1, 1, 1]); // three businesses, one teal
  assert.deepEqual([pair("#22383b", "#0c6e6a"), pair("#8e3b23", "#0c544f"), pair("#B3204A", "#F2B705"), pair("#333", "#B44418")], [0, 0, 0, 0]);
  assert.deepEqual(colourFindings("body { color: #123456 }"), []);
});
import { pick, contrast } from "./pick.mjs";
test("the roll reaches every choice and never offers the same lettering twice", () => {
  const places = new Set(), pages = new Set(), leads = new Set();
  for (let i = 0; i < 500; i++) {
    const p = pick();
    places.add(p.place); pages.add(p.page);
    assert.notEqual(p.lettering[0], p.lettering[1]);
    assert.ok(p.lettering[0] && p.lettering[1]);
    for (const { lead, spark } of [p]) { // every rolled pair is readable and passes the skill's own colour check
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
test("the store: an edit outside change() throws instead of being lost, inside it works", () => {
  const o = openStore({}, { clean: (d) => d ?? { sites: [{ id: "a", moves: [] }] } });
  assert.throws(() => o.store.get().sites[0].moves.push(1), /not extensible|read only/);
  o.store.change((s) => { s.sites[0].moves.push(1); });
  assert.throws(() => o.store.get().sites[0].moves.push(2));
  o.store.change((s) => { s.sites[0].moves.push(2); }, "Back");
  o.store.undo();
  o.store.change((s) => { s.sites[0].moves.push(3); });
  assert.deepEqual([...o.store.get().sites[0].moves], [1, 3]);
});
test("the store: added() counts what the person put into the sample book, people too", () => {
  const o = openStore({}, { clean: (d) => d ?? { sample: true, people: [{ id: "s-p1" }], sales: [{ id: "s-1", who: "s-p1" }] } });
  assert.equal(o.store.added(), 0);
  o.store.change((s) => { s.people.push({ id: "p1" }); s.sales.push({ id: "1", who: "p1" }); });
  assert.equal(o.store.added(), 2);
});
test("the store: a sentence returned without a change is a refusal, a change whose arrow returns text is saved", () => {
  const o = openStore();
  assert.equal(o.store.change(() => "Type the amount.", "Paid"), "Type the amount.");
  assert.equal(o.store.change((s) => (s.list[0] = "renamed")), "");
  assert.equal(list(o)[0], "renamed");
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
  o.store.change((s) => { s.list.push("kept"); }, "Added"); o.store.dismiss(); o.store.undo();
  assert.deepEqual([o.store.undoLabel(), list(o)], ["", ["later", "kept"]]);
});
test("the store: unreadable data is copied before anything is saved, and a second tab's records are kept", () => {
  for (const raw of ['{"list":["real"', "null", '{"list":["real",7]}']) {
    const o = openStore({ "app.v1": raw });
    assert.ok(Object.entries(o.box.data).some(([k, v]) => k.startsWith("app.v1.damaged") && v === raw), raw);
    assert.ok(!list(o).includes("sample"));
    assert.equal(o.told.length, 1);
  }
  // a record with an id that clean() leaves out without a word is noticed as well; one that is kept is not reported
  const clean = (d) => ({ list: (d?.list ?? []).filter((x) => x.amount > 0) });
  for (const [amount, copies] of [["25,000", 1], [25000, 0]]) {
    const o = openStore({ "app.v1": JSON.stringify({ list: [{ id: 7, amount }] }) }, { clean });
    assert.equal(Object.keys(o.box.data).filter((k) => k.includes("damaged")).length, copies);
    assert.equal(o.told.length, copies);
  }
  const o = openStore({ "app.v1": '{"list":["a"]}' });
  o.box.data["app.v1"] = '{"list":["a","from the other tab"]}';
  o.on.storage({ key: "app.v1" });
  o.store.change((s) => { s.list.push("b"); });
  assert.deepEqual(JSON.parse(o.box.data["app.v1"]).list, ["a", "from the other tab", "b"]);
});

import { newerCheckStarted } from "./ui-check.mjs";

test("edits saved together open the app once: only the newest check does, and a stylesheet can't take over", async () => {
  const dir = mkdtempSync(join(tmpdir(), "deepcraft-batch-"));
  writeFileSync(join(dir, "index.html"), "<p>Hi</p>");
  const together = await Promise.all(["a.js", "index.html", "b.js", "s.css"].map((f) => newerCheckStarted(join(dir, f), 200)));
  const alone = await newerCheckStarted(join(dir, "a.js"), 10);
  rmSync(dir, { recursive: true, force: true });
  assert.deepEqual([...together, alone], [true, true, false, false, false]);
});

import { stylesheet } from "./pick.mjs";
test("the rolled stylesheet: every value filled in, words readable on every ground, the shared part included", () => {
  const base = readFileSync(new URL("../assets/look.css", import.meta.url), "utf8");
  for (let i = 0; i < 300; i++) {
    const css = stylesheet(pick(), base), v = (n) => css.match(new RegExp(`--${n}: (#[0-9a-f]{6})`))?.[1];
    assert.doesNotMatch(css, /undefined|NaN/);
    for (const [ink, ground] of [["text", "page"], ["muted", "page"], ["link", "page"], ["link", "tint"], ["on-lead", "lead"], ["late", "late-tint"], ["good", "good-tint"]])
      assert.ok(contrast(v(ink), v(ground)) >= 4.5, `${ink} ${v(ink)} on ${ground} ${v(ground)}`);
    assert.deepEqual(colourFindings(css), []);
    assert.match(css, /\.rows > li/);
  }
});

import { execFileSync } from "node:child_process";
import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { smokeFindings } from "./page-check.mjs";
import { moduleFindings } from "./ui-check.mjs";
test("the starter app works as it is, and only its own comment is reported", { timeout: 90_000 }, async () => {
  const dir = mkdtempSync(join(tmpdir(), "dc-start-"));
  const run = () => execFileSync(process.execPath, [fileURLToPath(new URL("./start.mjs", import.meta.url)), dir], { encoding: "utf8" });
  assert.throws(run, (e) => /First write .*cases\.md/.test(e.stdout)); // the cases come before any code
  assert.equal(existsSync(join(dir, "app.js")), false);
  writeFileSync(join(dir, "cases.md"), "1. A cycle goes out, deposit 500. → Held.\n".repeat(8));
  assert.throws(run, (e) => /## What if[\s\S]*more than the deposit/.test(e.stdout) && !/It is evening/.test(e.stdout)); // doubted once, with what fits this app
  assert.equal(existsSync(join(dir, "app.js")), false);
  writeFileSync(join(dir, "cases.md"), "1. A sale. → It is owed.\n".repeat(8) + "## What if\n" + "9. Less. → Less.\n".repeat(3));
  assert.match(run(), /createStore\(\{[\s\S]*Money\.balance/);
  const page = join(dir, "index.html");
  assert.match(moduleFindings(page).join(), /still the starter/);
  assert.deepEqual(await smokeFindings(page), []);
  writeFileSync(join(dir, "app.js"), "// mine");
  assert.match(run(), /left alone: .*app\.js/);
  assert.equal(readFileSync(join(dir, "app.js"), "utf8"), "// mine");
  rmSync(dir, { recursive: true, force: true });
});
test("a module in a page opened from disk is a dead app, one behind a server isn't", () => {
  const dir = mkdtempSync(join(tmpdir(), "dc-mod-")), page = join(dir, "index.html");
  writeFileSync(page, '<script type="module" src="app.js"></script><script type="module" src="https://x.test/a.js"></script>');
  assert.match(moduleFindings(page).join(), /the whole app is dead .*\(app\.js\)/);
  writeFileSync(join(dir, "package.json"), '{"scripts":{"start":"node server.js"}}');
  assert.deepEqual(moduleFindings(page), []);
  rmSync(dir, { recursive: true, force: true });
});

const plugin = new URL("../../../plugins/opencode/deepcraft-ui-check.js", import.meta.url);
test("the OpenCode plugin repairs a Windows path to the skill and leaves other commands alone", { skip: !existsSync(plugin) }, async () => {
  const { beforeTool } = await import(`data:text/javascript,${encodeURIComponent(readFileSync(plugin, "utf8"))}`);
  const after = (command) => { const call = { input: { command } }; beforeTool(call); return call.input.command; };
  assert.equal(after(String.raw`node C:\w\app\.agents\skills\deepcraft\scripts\start.mjs && ls`), "node C:/w/app/.agents/skills/deepcraft/scripts/start.mjs && ls");
  assert.equal(after(String.raw`node ".\skills\deepcraft\scripts\pick.mjs" look.css`), 'node "./skills/deepcraft/scripts/pick.mjs" look.css');
  const other = String.raw`grep "a\.b" C:\x\y.txt`;
  assert.equal(after(other), other);
});

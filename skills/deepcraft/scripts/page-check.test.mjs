// Opens pages in a real headless browser. In files of their own so that they run side by side.
import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { smokeFindings, findBrowser, deadNameFindings, refusalFindings, readyMadeFindings } from "./page-check.mjs";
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
    writeFileSync(join(dir, "inside.html"), `<!doctype html><style>.btn { display: flex; }</style><p>Today</p><dialog><button class="btn" id="del" hidden>Delete</button></dialog>`);
    const [shown, kept, inside] = await smokeAll(dir, "shown", "kept", "inside");
    assert.match(shown.join("\n"), /div#toast has the hidden attribute but is on screen/);
    assert.match(inside.join("\n"), /button#del has the hidden attribute/);
    assert.doesNotMatch(kept.join("\n"), /hidden attribute/);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test("says so when a button freezes the page, and does not wait for ever", { skip: !findBrowser() && "no Chrome or Edge", timeout: 150_000 }, async () => {
  const dir = mkdtempSync(join(tmpdir(), "dc-loop-"));
  try {
    writeFileSync(join(dir, "loop.html"), '<!doctype html><button>Today</button><button onclick="missing.rent++">Add rent</button><button onclick="for (;;);">Work out rent</button>');
    const found = await smokeFindings(join(dir, "loop.html"), { patience: 15_000 });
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

test("names buttons and forms with nothing behind them, and a refusal that is thrown away", () => {
  const page = { name: "index.html", text: '<button data-do="pay">Pay</button><button data-do="gone">Edit</button>' };
  const app = (extra, table = "pay: (id) => openForm('pay', id), take() { openForm(\"take\"); }") => ({ name: "app.js", text: `const FORMS = { pay: { title: "Pay", run: (f) => 1 } };
function openForm(name, id) { const form = FORMS[name]; if (!form) return; show(form); }
const DO = { ${table} };
document.addEventListener("click", (e) => { const fn = DO[e.target.dataset.do]; if (fn) fn(); });
const store = createStore({ key: "k" }); ${extra}` });
  const [button, form, ...rest] = deadNameFindings([page, app("")]);
  assert.match(button, /data-do="gone" .*DO has no "gone"/);
  assert.match(form, /openForm\("take"\).*FORMS has no "take"/);
  assert.deepEqual(rest, []);
  assert.deepEqual(deadNameFindings([page, app("", "...more")]), []); // filled from elsewhere: can't tell
  assert.deepEqual(deadNameFindings([page, app("", "pay: 1, 'gone'() {}")]).filter((x) => /gone/.test(x)), []);
  assert.match(refusalFindings([app("const p = form.run(); if (p && p.refuse) show(p.refuse);")]).join(), /p\.refuse is always empty/);
  assert.deepEqual(refusalFindings([app('store.change((s) => { return { refuse: "Taken." }; });')]), []);
});

test("a button that does nothing is named, one that works or is already chosen isn't", { skip: !findBrowser() && "no Chrome or Edge" }, async () => {
  const dir = mkdtempSync(join(tmpdir(), "dc-dead-"));
  try {
    writeFileSync(join(dir, "index.html"), `<!doctype html><button id="a">Change bay</button><button id="b">Count</button><button aria-pressed="true">Today</button><p id="n">0</p>
<script>document.getElementById("b").onclick = () => { document.getElementById("n").textContent++; };</script>`);
    const found = (await smokeFindings(join(dir, "index.html"))).filter((x) => /nothing at all/.test(x));
    assert.equal(found.length, 1);
    assert.match(found[0], /pressing "Change bay" does nothing/);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test("opens every tab of a new app and presses what is there; a tab that crashes or a dead button in it is named", { skip: !findBrowser() && "no Chrome or Edge" }, async () => {
  const dir = mkdtempSync(join(tmpdir(), "dc-tabs-"));
  try {
    writeFileSync(join(dir, "index.html"), `<!doctype html><main id="m"></main><nav><button data-tab="a">Today</button><button data-tab="b">Honey</button><button data-tab="c">Month</button></nav><script>
const views = { a: () => "<button>One</button>".repeat(3), b: () => "<p>40 kg</p><button>Weigh</button>", c: () => ({}).date.slice(0, 7) };
const draw = (t) => { document.getElementById("m").innerHTML = views[t](); }; draw("a");
document.addEventListener("click", (e) => { if (e.target.dataset.tab) draw(e.target.dataset.tab); else if (e.target.textContent === "One") e.target.after("done"); });</script>`);
    const found = (await smokeFindings(join(dir, "index.html"))).join("\n");
    assert.match(found, /"Month": .*slice/);
    assert.match(found, /pressing "Weigh" does nothing/);
    assert.doesNotMatch(found, /pressing "One"/);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test("a ready-made part used half: no strict mode, counting without a limit", () => {
  const app = (text) => [{ name: "app.js", text }, { name: "money.js", text: "function countAt() {}" }];
  assert.match(readyMadeFindings(app("const s = store.get();")).join(), /put "use strict"/);
  assert.deepEqual(readyMadeFindings(app('// what it is\n"use strict";\nconst s = store.get(); Money.countAt(m, "A", "box"); Money.tooMany(m, x);')), []);
  assert.match(readyMadeFindings(app('"use strict"; Money.countAt(m, "A", "box");')).join(), /Money\.tooMany/);
  const taking = (more) => readyMadeFindings([{ name: "screen.js", text: "" }, { name: "app.js", text: `"use strict"; const FORMS = { take: { kind: "paid" }${more} };` }]).join();
  assert.match(taking(""), /never given back/);
  assert.match(taking(', order: { list: "orders" }'), /"orders" can be called off/);
  assert.doesNotMatch(taking(', order: { list: "orders" }, x: "data-do=callOff"'), /can be called off/);
  assert.doesNotMatch(taking(', giveBack: { kind: "gaveBack" }'), /never given back/);
});

test("a tap that only redraws the same list is dead, an Edit that opens an empty form is named, a list nobody can add to too", { skip: !findBrowser() && "no Chrome or Edge" }, async () => {
  const dir = mkdtempSync(join(tmpdir(), "dc-same-"));
  try {
    writeFileSync(join(dir, "index.html"), `<!doctype html><div id="m"></div><dialog><form method="dialog"><input id="n" name="kilos"><button>Save</button></form></dialog><script>
const draw = () => { document.getElementById("m").innerHTML = "<button id=o>Open order</button><button id=e>Edit</button>"; }; draw();
document.addEventListener("click", (ev) => { if (ev.target.id === "o") draw(); if (ev.target.id === "e") document.querySelector("dialog").showModal(); });</script>`);
    const found = (await smokeFindings(join(dir, "index.html"))).join("\n");
    assert.match(found, /pressing "Open order" does nothing/);
    assert.match(found, /"Edit": the form opens empty/);
  } finally { rmSync(dir, { recursive: true, force: true }); }
  const app = (more) => readyMadeFindings([{ name: "app.js", text: `"use strict";\nconst empty = () => ({ sample: false, workers: [], jobs: [] });\nstore.change((s) => { s.jobs.push(j); ${more} Object.keys(s).forEach((k) => delete s[k]); });` }]).join();
  assert.match(app(""), /ever adds to workers, so/);
  assert.equal(app("s.workers.push(w);"), "");
});

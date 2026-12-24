// Opens pages in a real headless browser. In files of their own so that they run side by side.
import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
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

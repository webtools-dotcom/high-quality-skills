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

test("accepts methods with default values, callbacks and browser functions", () => {
  const js = "class App {\n  dateKey(d = new Date()) { return d.toISOString(); }\n  run(fn) { fn(this.dateKey()); requestAnimationFrame(() => {}); alert('Saved (2)'); }\n}\nnew App().run((x) => parseInt(x));";
  assert.deepEqual(undefinedCallFindings(page("", js)), []);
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
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

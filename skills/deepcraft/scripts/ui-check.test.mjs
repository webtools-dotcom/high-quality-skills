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

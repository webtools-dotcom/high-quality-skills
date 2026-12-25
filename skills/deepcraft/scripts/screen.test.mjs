import test from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { deadNameFindings, findBrowser, openBrowser, readyMadeFindings, smokeFindings } from "./page-check.mjs";

const start = join(dirname(fileURLToPath(import.meta.url)), "start.mjs");

test("the starter's wiring: correct and delete any record, a bill that belongs to a booking, own jobs, names that lead nowhere", { skip: !findBrowser() && "no Chrome or Edge" }, async () => {
  const dir = mkdtempSync(join(tmpdir(), "dc-screen-")), errors = [];
  execFileSync(process.execPath, [start, dir], { stdio: "ignore" });
  const app = readFileSync(join(dir, "app.js"), "utf8").replaceAll("\r", "")
    .replace("people: [], entries: [] });", "people: [], entries: [], stays: [] });")
    .replace("    people: [\n", "    stays: [],\n    people: [\n")
    .replace("    people: list(", "    stays: list(data.stays),\n    people: list(")
    .replace("const DO = {};", `const DO = { deliver: (s, id) => { if (id === "no") return "Not yet."; s.stays.find((x) => x.id === id).out = true; } };
FORMS.stay = { title: "Stay", list: "stays", fields: (s, id, e) => who(s, id) + '<input name="nights" value="' + esc(e.nights) + '"><input name="advance">',
  make: (s, f) => (Number(f.nights) > 0 ? { who: f.who, nights: Number(f.nights) } : "How many nights?"),
  also: (s, f, r) => [{ kind: "charge", who: r.who, amount: r.nights * 500 }, ...(f.advance ? [{ kind: "paid", who: r.who, amount: Number(f.advance) }] : [])],
  live: (s, f) => (f.nights ? Number(f.nights) * 500 + " in all" : "") };`);
  writeFileSync(join(dir, "app.js"), app);
  const b = await openBrowser(join(dir, "index.html"), { onError: (e) => errors.push(String(e)) });
  try {
    await b.open();
    const js = (code) => b.evaluate(code);
    const press = (attrs) => js(`(() => { const x = document.createElement("button"); Object.assign(x.dataset, ${JSON.stringify(attrs)}); document.body.append(x); x.click(); x.remove(); })()`);
    const fill = (values) => js(`(() => { const f = document.querySelector("dialog form"); for (const [k, v] of Object.entries(${JSON.stringify(values)})) f.elements[k].value = v; f.dispatchEvent(new Event("input", { bubbles: true })); window.live = f.querySelector(".live").textContent; f.requestSubmit(); return document.querySelector("dialog").open ? f.querySelector(".error").textContent : ""; })()`);
    const state = async () => JSON.parse(await js("JSON.stringify(store.get())"));

    await press({ do: "edit", id: "s-p3" });
    assert.equal(await js(`document.querySelector("dialog [name=name]").value`), "Lata Deshpande");
    assert.equal(await fill({ name: "Lata D" }), "");
    assert.deepEqual((await state()).people.map((p) => p.name), ["Meenakshi Stores", "Farhan Qureshi", "Lata D"]);
    await press({ do: "remove", id: "s-p3" });
    assert.equal((await state()).people.length, 3); // two entries still name them
    assert.match(await js(`document.querySelector("#bar").textContent`), /still used in 2 other records/);

    await press({ form: "stay", id: "s-p2" });
    assert.equal(await fill({ nights: "0" }), "How many nights?");
    assert.equal(await fill({ nights: "3", advance: "400" }), "");
    assert.equal(await js("window.live"), "1500 in all");
    let s = await state(), id = s.stays[0].id;
    const mine = (x) => x.entries.filter((e) => e.of === id).map((e) => [e.kind, e.who, e.amount]);
    assert.deepEqual(mine(s), [["charge", "s-p2", 1500], ["paid", "s-p2", 400]]);
    await press({ do: "edit", id: s.entries.find((e) => e.of === id).id }); // the bill opens its booking
    assert.equal(await fill({ nights: "2", who: "s-p1" }), "");
    s = await state();
    assert.equal(s.stays.length, 1);
    assert.deepEqual(mine(s).sort(), [["charge", "s-p1", 1000], ["paid", "s-p1", 400]]); // one bill, and the advance went along
    await js(`store.change((s) => { s.entries.push({ id: "shop", job: "${id}", who: "s-p3", kind: "charge", amount: 900, date: Money.dayKey() }); })`);
    await press({ do: "edit", id });
    await fill({ nights: "4" });
    assert.equal((await state()).entries.find((e) => e.id === "shop").who, "s-p3"); // someone else's money for the same thing stays theirs
    await js(`store.change((s) => { s.entries = s.entries.filter((e) => e.id !== "shop"); })`);
    await press({ do: "deliver", id });
    assert.equal((await state()).stays[0].out, true);
    await press({ do: "deliver", id: "no" });
    assert.match(await js(`document.querySelector("#bar").textContent`), /Not yet/);
    await js(`FORMS.bath = { title: "Bath", fields: () => "", run: (s, f) => { s.stays.find((x) => x.id === f.id).bath = true; } };
      FORMS.toy = { title: "Toy", list: "stays", fields: () => "", make: (s, f) => { s.stays.find((x) => x.id === f.forId).toy = true; return s; } };`);
    await press({ form: "bath", id }); assert.equal(await fill({}), "");
    await press({ form: "toy", id }); assert.equal(await fill({}), "");
    s = await state();
    assert.deepEqual([s.stays.length, s.stays[0].bath, s.stays[0].toy], [1, true, true]);
    await press({ do: "callOff", id });
    s = await state();
    assert.ok(s.stays[0].off);
    assert.deepEqual(mine(s), [["paid", "s-p1", 400]]); // the bill is gone, what was paid is still theirs
    await press({ do: "edit", id });
    await fill({ nights: "9" });
    assert.equal(mine(await state()).length, 1); // and a correction doesn't bring the bill back
    await press({ do: "remove", id });
    s = await state();
    assert.deepEqual([s.stays.length, mine(s).length], [0, 0]);
    assert.deepEqual(errors, []);
    await press({ form: "nowhere" });
    assert.match(errors.join(), /FORMS\.nowhere is asked for/);
  } finally { await b.close(); rmSync(dir, { recursive: true, force: true }); }
});

test("names the page asks for and app.js doesn't have", () => {
  const files = (view) => [{ name: "app.js", text: `const FORMS = { take: {} };\nconst DO = {};\nconst TABS = { today: t };\nconst PAGES = { person: p };\nconst v = \`${view}\`;\nstartScreen({ FORMS });` }];
  assert.deepEqual(deadNameFindings(files('<b data-form="take"><b data-do="edit"><b data-tab="today"><b data-page="person">')), []);
  const found = deadNameFindings(files('<b data-form="give"><b data-do="deliver"><b data-page="order">')).join("\n");
  assert.match(found, /FORMS\.give/); assert.match(found, /DO\.deliver/); assert.match(found, /PAGES\.order/);
});

test("a form whose list has nothing to choose is named, and so are parseFloat and an empty book full of samples", { skip: !findBrowser() && "no Chrome or Edge" }, async () => {
  const dir = mkdtempSync(join(tmpdir(), "dc-list-")), errors = [];
  execFileSync(process.execPath, [start, dir], { stdio: "ignore" });
  const file = join(dir, "app.js"), app = readFileSync(file, "utf8");
  try {
    assert.doesNotMatch((await smokeFindings(join(dir, "index.html"))).join("\n"), /nothing in the list/);
    writeFileSync(file, app.replace("[...s.people].sort((a, b) => a.name.localeCompare(b.name)), id", "s.nobody ?? [], id"));
    assert.match((await smokeFindings(join(dir, "index.html"))).join("\n"), /choose from "Customer", but there is nothing in the list/);
    writeFileSync(file, app.replace("people: [], entries: [] });", 'people: [{ id: "x", name: "Ramesh" }], entries: [] });'));
    const b = await openBrowser(join(dir, "index.html"), { onError: (e) => errors.push(String(e)) });
    await b.open(); await b.close();
    assert.match(errors.join(), /empty\(\) has records in people/);
  } finally { rmSync(dir, { recursive: true, force: true }); }
  const parse = (text) => readyMadeFindings([{ name: "app.js", text: `"use strict"; ${text}` }, { name: "money.js", text: "" }]).join();
  assert.match(parse("const g = parseFloat(f.grams);"), /Money\.parseAmount/);
  assert.equal(parse("// never parseFloat(x)\nconst g = Money.parseAmount(f.grams);"), "");
});

test("putting something old right: a save without a change that changes something, a deletion that leaves money behind, a record nobody can correct", { skip: !findBrowser() && "no Chrome or Edge" }, async () => {
  const dir = mkdtempSync(join(tmpdir(), "dc-past-")), file = join(dir, "app.js");
  execFileSync(process.execPath, [start, dir], { stdio: "ignore" });
  const app = readFileSync(file, "utf8").replaceAll("\r", ""), screen = readFileSync(join(dir, "screen.js"), "utf8");
  const swap = (text, a, b) => { assert.ok(text.includes(a), a); return text.replace(a, b); };
  const look = async () => (await smokeFindings(join(dir, "index.html"))).join("\n");
  try {
    assert.doesNotMatch(await look(), /without changing anything|still belongs to it|can't be corrected/);
    writeFileSync(file, swap(app, 'value="${e.amount ?? ""}"', 'value="${e.amount ? e.amount + 1 : ""}"'));
    assert.match(await look(), /without changing anything turns amount of it from 2400 into 2401/);
    writeFileSync(file, swap(swap(app, 'note: "Delivery" },\n', 'note: "Delivery" },\n      { id: "s-e9", who: "s-p1", date: ago(15), kind: "less", amount: 50, sale: "s-e1" },\n'), "const DO = {};", "const DO = {};"));
    writeFileSync(join(dir, "screen.js"), swap(screen, "if (users)", "if (false)"));
    assert.match(await look(), /leaves a record that still belongs to it \(entries, kind "less"/);
    writeFileSync(join(dir, "screen.js"), screen);
    writeFileSync(file, swap(app, '<button class="open" data-do="edit" data-id="${esc(e.id)}"><b>${esc(e.note)}', '<button class="open" data-tab="month"><b>${esc(e.note)}'));
    assert.match(await look(), /"entries, kind "cost"" can't be corrected or deleted/);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

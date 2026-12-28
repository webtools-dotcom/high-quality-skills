// assets/goods.js: orders, stock, promised and free. The numbers are the ones test apps got wrong, worked out by hand. The form is the one written at its top.
import test from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { findBrowser, openBrowser } from "./page-check.mjs";
import "../assets/money.js";
import "../assets/goods.js";
const { Goods, Money } = globalThis, today = Money.dayKey(), here = dirname(fileURLToPath(import.meta.url));

const book = () => ({
  items: [{ id: "c", name: "Chilli", price: 4, bulk: [{ from: 500, price: 3 }] }, { id: "m", name: "Mango", price: 120, min: 5 }],
  stock: [{ item: "c", qty: 2000, date: today }, { item: "c", qty: -150, date: today }, { item: "m", qty: 40, date: today }, { item: "m", qty: 30, date: Money.addDays(today, 12) }],
  orders: [{ id: "o1", who: "p", lines: [{ item: "c", qty: 1200, price: 3 }], parts: [] }],
});

test("free is what is there less what is promised, and a part handed over moves from one to the other", () => {
  const s = book();
  assert.deepEqual([Goods.shelf(s, "c"), Goods.promised(s, "c"), Goods.free(s, "c")], [1850, 1200, 650]);
  assert.equal(Goods.short(s, [{ item: "c", qty: 800 }]), "Only 650 Chilli are free: 1850 there, 1200 promised.");
  assert.equal(Goods.short(s, [{ item: "c", qty: 650 }]), "");
  s.orders[0].parts.push({ date: today, lines: [{ item: "c", qty: 400 }] });
  assert.deepEqual([Goods.shelf(s, "c"), Goods.promised(s, "c"), Goods.free(s, "c")], [1450, 800, 650]);
  assert.equal(Goods.words(s, Goods.left(s.orders[0])), "800 Chilli");
  assert.equal(Goods.short(s, [{ item: "c", qty: 1850 }], { except: "o1" }), ""); // correcting it: 400 of them are gone already
  assert.match(Goods.short(s, [{ item: "c", qty: 1851 }], { except: "o1" }), /Only 1450 Chilli are free/);
  assert.equal(Goods.free(s, "m"), 40); // the batch of the 12th day isn't there yet
  assert.equal(Goods.free(s, "m", { day: Money.addDays(today, 12) }), 70);
  assert.deepEqual(Goods.low(s), []);
  s.orders.push({ id: "o2", lines: [{ item: "m", qty: 36, price: 120 }], parts: [] });
  assert.deepEqual(Goods.low(s), [{ item: "m", free: 4 }]);
  s.orders[1].day = Money.addDays(today, 21);
  assert.equal(Goods.short(s, [{ item: "m", qty: 10 }], { until: Money.addDays(today, 2) }), ""); // a wedding in three weeks doesn't stop today's sale
  s.orders[1].off = today;
  assert.equal(Goods.free(s, "m"), 40); // called off: free again
});

test("lines: added up, priced by the step they reach, and an agreed price stays", () => {
  const s = book(), typed = { item0: "c", qty0: "600", item1: "m", qty1: "4", item2: "m", qty2: "6", item3: "", qty3: "9" };
  const lines = Goods.read(s, typed);
  assert.deepEqual(lines, [{ item: "c", qty: 600, price: 3 }, { item: "m", qty: 10, price: 120 }]);
  assert.equal(Goods.total({ lines, extra: 400 }), 3400);
  assert.equal(Goods.live(s, { ...typed, extra: "400", paidNow: "1,000" }), "₹3,400 in all, ₹2,400 still to pay. Free: Chilli 650, Mango 40");
  s.items[1].price = 140;
  assert.equal(Goods.read(s, { item0: "m", qty0: "12" }, { lines, parts: [] })[0].price, 120);
  assert.equal(Goods.read(s, { item0: "m", qty0: "12" })[0].price, 140);
  assert.equal(Goods.read(s, { item0: "c", qty0: "400" }, { lines, parts: [] })[0].price, 4); // under 500 now
  assert.equal(Goods.read(s, { item0: "m", qty0: "2" }, { lines, parts: [{ lines: [{ item: "m", qty: 3 }] }] }), "3 Mango are handed over already, so it can't be less.");
  assert.equal(Goods.read(s, { item0: "c", qty0: "ten" }), "Type how many Chilli.");
  assert.equal(Goods.read(s, { item0: "", qty0: "" }), "Choose what it is, and how many.");
});

test("the form at the top of goods.js works as it is written there", { skip: !findBrowser() && "no Chrome or Edge" }, async () => {
  const dir = mkdtempSync(join(tmpdir(), "dc-goods-")), errors = [];
  writeFileSync(join(dir, "cases.md"), "1. A sale. → It is owed.\n".repeat(8) + "## What if\n" + "9. Less. → Less.\n".repeat(3));
  execFileSync(process.execPath, [join(here, "start.mjs"), dir], { stdio: "ignore" });
  const notes = readFileSync(join(here, "../assets/goods.js"), "utf8").replaceAll("\r", "").split("\n").filter((l) => l.startsWith("//   ")).map((l) => l.slice(3));
  const part = (name) => { const at = notes.findIndex((l) => l.startsWith(`  ${name}: {`)), end = notes.findIndex((l, i) => i > at && l === "  },"); return notes.slice(at, end + 1).join("\n").replace(/ {8,}(a sentence|"Only|the tick|"₹|every line|"Hand it all).*$/gm, ""); };
  const app = readFileSync(join(dir, "app.js"), "utf8").replaceAll("\r", "").replace("const FORMS = {", `const FORMS = {\n${part("order")}\n${part("sale")}\n${part("count")}\n${part("handOver")}`)
    .replace("people: [], entries: [] });", "people: [], entries: [], items: [], stock: [], orders: [] });")
    .replace("    people: [\n", "    ...GOODS,\n    people: [\n").replace("    people: list(", "    items: list(data.items), stock: list(data.stock), orders: list(data.orders),\n    people: list(")
    .replace('"use strict";', `"use strict"; const GOODS = ${JSON.stringify({ ...book(), orders: [] })};`);
  writeFileSync(join(dir, "app.js"), app);
  const b = await openBrowser(join(dir, "index.html"), { onError: (e) => errors.push(String(e)) });
  try {
    await b.open();
    const js = (code) => b.evaluate(code), state = async () => JSON.parse(await js("JSON.stringify(store.get())"));
    const press = (attrs) => js(`(() => { const x = document.createElement("button"); Object.assign(x.dataset, ${JSON.stringify(attrs)}); document.body.append(x); x.click(); x.remove(); })()`);
    const type = (values) => js(`(() => { const f = document.querySelector("dialog form"); for (const [k, v] of Object.entries(${JSON.stringify(values)})) f.elements[k].value = v; f.dispatchEvent(new Event("input", { bubbles: true })); return f.querySelector(".live").textContent; })()`);
    const save = () => js(`(() => { document.querySelector("dialog form").requestSubmit(); const d = document.querySelector("dialog"); return d.open ? d.querySelector(".error").textContent : ""; })()`);
    await press({ form: "order" });
    await js(`document.querySelector('dialog [data-do="line"]').click()`);
    assert.equal(await type({ newName: "Bhosale", item0: "c", qty0: "600", item1: "m", qty1: "10", extra: "400", paidNow: "1000" }), "₹3,400 in all, ₹2,400 still to pay. Free: Chilli 1850, Mango 40");
    assert.equal(await save(), "");
    let s = await state(), o = s.orders[0];
    assert.equal(await js(`Money.dueFor(store.get().entries, "${o.id}")`), 2400);
    await press({ form: "handOver", id: o.id });
    await type({ "out-c": "400", "out-m": "" });
    assert.equal(await save(), "");
    assert.equal(await js(`Goods.words(store.get(), Goods.left(store.get().orders[0]))`), "200 Chilli, 10 Mango");
    await js(`store.change((s) => { s.items[1].price = 140; })`);
    await press({ do: "edit", id: o.id });
    await type({ qty1: "20" });
    assert.equal(await save(), "");
    s = await state();
    assert.deepEqual(s.entries.filter((e) => e.of === o.id).map((e) => [e.kind, e.amount]).sort(), [["charge", 4600], ["paid", 1000]]); // the old price, the advance once
    await press({ form: "order" });
    await type({ newName: "Bhosale", item0: "c", qty0: "1700" });
    assert.match(await save(), /Only 1250 Chilli are free: 1450 there, 200 promised/);
    await js(`document.querySelector("dialog [name=anyway]").checked = true`);
    assert.equal(await save(), "");
    await press({ do: "callOff", id: o.id });
    assert.match(await js(`document.querySelector("#bar").textContent`), /handed over already/); // 400 Chilli went home and are still to be paid
    // What is on the shelf without a purchase: counted, corrected, counted down to nothing. No money moves.
    const shelf = () => js(`Goods.shelf(store.get(), "m")`), had = await shelf(), entries = (await state()).entries.length;
    await press({ form: "count", id: "m" });
    assert.equal(await type({ counted: "45", note: "first day" }), `The book says ${had}`);
    assert.equal(await save(), ""); assert.equal(await shelf(), 45);
    await press({ do: "edit", id: (await state()).stock.at(-1).id });
    await type({ counted: "0" }); assert.equal(await save(), ""); assert.equal(await shelf(), 0);
    await press({ do: "remove", id: (await state()).stock.at(-1).id });
    assert.deepEqual([await shelf(), (await state()).entries.length], [had, entries]);
    await press({ form: "sale" });
    await type({ item0: "m", qty0: "9" });
    assert.equal(await save(), "");
    s = await state(); o = s.orders.at(-1);
    const money = (x) => x.entries.filter((e) => e.of === o.id).map((e) => [e.kind, e.amount]).sort();
    assert.deepEqual(money(s), [["charge", 1260], ["paid", 1260]]);
    await press({ do: "edit", id: o.id });
    assert.equal(await js(`document.querySelector("dialog [name=extra]")`), null); // its own short form, not the order's
    await type({ qty0: "2" }); // 9 was a typing mistake
    assert.equal(await save(), "");
    s = await state();
    assert.deepEqual([money(s), s.orders.at(-1).parts[0].lines[0].qty, await js(`Goods.shelf(store.get(), "m")`)], [[["charge", 280], ["paid", 280]], 2, 38]);
    assert.deepEqual(errors, []);
  } finally { await b.close(); rmSync(dir, { recursive: true, force: true }); }
});

test("what a sale cost: first bought, first sold, and a later purchase changes no day that is over", () => {
  const day = (n) => `2026-12-0${n}`, first = [{ date: day(1), item: "m", qty: 30, price: 180 }, { id: "a", date: day(1), item: "m", qty: -8.5 }, { id: "bad", date: day(1), item: "m", qty: -3 }];
  assert.deepEqual(Goods.costs(first), { a: 1530, bad: 540 });
  const later = Goods.costs([{ id: "b", date: day(2), item: "m", qty: -20.5 }, { date: day(2), item: "m", qty: 10, price: 300 }, ...first]);
  assert.deepEqual(later, { a: 1530, bad: 540, b: 18.5 * 180 + 2 * 300 });
  assert.deepEqual(Goods.costs([{ id: "x", date: day(1), item: "n", qty: -2 }]), { x: 0 });
});

import test from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { deadNameFindings, findBrowser, openBrowser, pastFindings, readyMadeFindings, smokeFindings } from "./page-check.mjs";

const start = join(dirname(fileURLToPath(import.meta.url)), "start.mjs");
const past = async (dir) => {
  const page = await openBrowser(join(dir, "index.html"));
  try { await page.open(); const { errors, look } = await pastFindings(page); return [...errors, ...look].join("\n"); } finally { await page.close(); }
};

test("the starter's wiring: correct and delete any record, a bill that belongs to a booking, own jobs, names that lead nowhere", { skip: !findBrowser() && "no Chrome or Edge" }, async () => {
  const dir = mkdtempSync(join(tmpdir(), "dc-screen-")), errors = [];
  writeFileSync(join(dir, "cases.md"), "1. A sale. → It is owed.\n".repeat(8) + "## What if\n" + "9. Less. → Less.\n".repeat(3));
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

    await press({ form: "give" });
    const sale = { note: "Rice", amount: "70", date: await js("Money.dayKey()") };
    assert.equal(await fill(sale), "Choose who it is, or write a new name.");
    assert.equal(await fill({ ...sale, newName: "Asha", newPhone: "98" }), ""); // somebody new, without leaving the form
    let book = await state();
    assert.deepEqual([book.people.at(-1).name, book.entries.at(-1).who === book.people.at(-1).id], ["Asha", true]);
    await press({ form: "give" });
    assert.equal(await fill({ ...sale, newName: "asha" }), ""); // the same name again is the same person
    assert.equal((await state()).people.length, 4);
    await js(`store.change((s) => { s.people.pop(); s.entries.splice(-2); })`);

    await js(`FORMS.crew = { title: "Crew", list: "stays",
      fields: (s, id, e) => rows(e.people, (p, n) => '<label>Name<input name="name' + n + '" value="' + esc(p.name) + '"></label><label>Kind<select name="kind' + n + '"><option>adult</option><option>child</option></select></label>', "Add a person") + picks("seat", [1, 2, 3], { chosen: e.seats, taken: [2] }),
      make: (s, f) => ({ people: typedRows(f, ["name", "kind"]), seats: picked(f, "seat") }) }`);
    await press({ form: "crew" });
    for (let n = 0; n < 2; n++) await js(`document.querySelector('dialog [data-do="line"]').click()`);
    assert.equal(await js(`document.querySelector('[name="seat:2"]').disabled`), true);
    await js(`document.querySelector('[name="seat:3"]').click()`);
    assert.equal(await fill({ name0: "Asha", name2: "Ravi", kind2: "child" }), "");
    const crew = (await state()).stays[0];
    assert.deepEqual([crew.people, crew.seats], [[{ name: "Asha", kind: "adult" }, { name: "Ravi", kind: "child" }], ["3"]]); // the empty row is no person
    await js(`store.change((s) => { s.stays = []; }); delete FORMS.crew`);
    await press({ tab: "month" });
    // What was written down on a form that no screen lists is still found, corrected and deleted.
    await js(`FORMS.torn = { title: "Wet or torn packs", list: "stays", mine: (r) => "qty" in r, fields: (s, id, e) => '<input name="date" value="' + (e.date ?? Money.dayKey()) + '"><input name="qty" value="' + (e.qty ?? "") + '">', make: (s, f) => ({ date: f.date, qty: Money.parseAmount(f.qty) }) }`);
    await press({ form: "torn" }); assert.equal(await fill({ qty: "20" }), "");
    await js(`[...document.querySelectorAll("#app li button, li button")].find((b) => b.textContent.includes("Wet or torn")).click()`);
    assert.equal(await fill({ qty: "2" }), "");
    assert.deepEqual((await state()).stays.map((r) => r.qty), [2]);
    await js(`delete FORMS.torn; window.stay = FORMS.stay; delete FORMS.stay; store.change((s) => { s.stays[0].note = "<b>x"; })`); // no form at all: it can be deleted, and typed text stays text
    assert.equal(await js(`[...document.querySelectorAll("li")].some((l) => l.textContent.includes("<b>x"))`), true);
    await js(`document.querySelector('li [data-do="remove"]').click()`);
    assert.equal((await state()).stays.length, 0);
    await js(`FORMS.stay = window.stay`);
    // A sale at the counter that was written twice goes, with the payment the app wrote itself; a new name typed after a choice is a new person.
    await js(`FORMS.till = { title: "Counter", list: "stays", mine: (r) => "till" in r, fields: (s) => someone(s.people, s.people[0].id) + '<input name="till">', make: (s, f) => ({ who: f.who, till: 1, day: "2031-02-12" }), also: (s, f, r) => [{ kind: "charge", who: r.who, amount: 80 }, { kind: "paid", who: r.who, amount: 80 }] }`);
    const before = (await state()).entries.length;
    await press({ form: "till" }); assert.equal(await fill({ newName: "Geeta" }), "");
    const till = await state();
    assert.deepEqual([till.people.find((p) => p.id === till.stays[0].who).name, till.entries.length], ["Geeta", before + 2]);
    assert.equal(await js(`(() => { const was = monthShown; document.querySelector('[data-do="month"]').dataset.id = "2031-02"; document.querySelector('[data-do="month"]').click(); return monthShown() + document.querySelectorAll('li [data-id="' + store.get().stays[0].id + '"]').length; })()`), "2031-021");
    // One room: refused when it is saved, and when a called-off booking is brought back. A line without its name is not dropped.
    await js(`FORMS.room = { title: "Room", list: "stays", mine: (r) => "hour" in r, fields: () => '<input name="hour">' + rows([], (r, n) => '<input name="fish' + n + '"><input name="kg' + n + '"><input name="rate' + n + '" value="600">'), make: (s, f) => ({ who: "s-p2", hour: f.hour, fish: typedRows(f, ["fish", "kg"]) }),
      check: (s, r) => (s.stays.some((x) => x.id !== r.id && !x.off && x.hour === r.hour) ? "The room is taken." : "") }`);
    await press({ form: "room" }); assert.match(await fill({ hour: "14", kg0: "4" }), /Line 1 isn't complete/);
    assert.equal(await fill({ hour: "14", fish0: "Prawns", kg0: "4" }), "");
    const room = (await state()).stays.at(-1).id;
    await press({ form: "room" }); assert.equal(await fill({ hour: "14" }), "The room is taken.");
    await press({ do: "close" }); await press({ do: "callOff", id: room });
    await press({ form: "room" }); assert.equal(await fill({ hour: "14" }), "");
    await press({ do: "callOff", id: room });
    assert.match(await js(`document.querySelector("#bar").textContent`), /The room is taken/);
    assert.ok((await state()).stays.find((r) => r.id === room).off);
    await js(`store.change((s) => { s.stays = s.stays.filter((r) => !("hour" in r)); }); delete FORMS.room`);
    // "Paid now" emptied on a correction takes the payment along.
    await js(`FORMS.buy = { title: "Buy", list: "stays", mine: (r) => "bags" in r, fields: (s, id, e) => '<input name="bags" value="' + (e.bags ?? "") + '"><input name="paidNow">', make: (s, f) => ({ who: "s-p2", bags: f.bags }),
      also: (s, f, r) => [{ kind: "earned", who: r.who, amount: 8400 }, ...(f.paidNow ? [{ kind: "paidOut", who: r.who, amount: Number(f.paidNow) }] : [])] }`);
    await press({ form: "buy" }); await fill({ bags: "30", paidNow: "5000" });
    const buy = (await state()).stays.at(-1).id, bought = async () => (await state()).entries.filter((e) => e.of === buy).map((e) => e.kind);
    assert.deepEqual(await bought(), ["earned", "paidOut"]);
    await press({ do: "edit", id: buy }); await fill({ paidNow: "" });
    assert.deepEqual(await bought(), ["earned"]);
    await press({ do: "remove", id: buy }); await js(`delete FORMS.buy`);
    // Called off with a part kept: correcting the place leaves what was kept.
    await js(`store.change((s) => { s.stays[0].off = "2026-12-26"; s.entries.find((e) => e.of === s.stays[0].id && e.kind === "charge").amount = 30; })`);
    await press({ do: "edit", id: till.stays[0].id }); assert.equal(await fill({ till: "2" }), "");
    assert.equal(await js(`store.get().entries.find((e) => e.of === store.get().stays[0].id && e.kind === "charge").amount`), 30);
    await press({ do: "remove", id: till.stays[0].id });
    assert.equal((await state()).stays.length, 1); // 80 was paid: that is deleted first, and it is in the list of the month
    await js(`document.querySelector('[data-do="month"]').dataset.id = Money.dayKey().slice(0, 7); document.querySelector('[data-do="month"]').click();
      document.querySelector('li [data-id="' + store.get().entries.find((e) => e.of === store.get().stays[0].id && e.kind === "paid").id + '"]').click(); document.querySelector('dialog [data-do="remove"]').click()`);
    await press({ do: "remove", id: till.stays[0].id });
    assert.deepEqual([(await state()).stays.length, (await state()).entries.length], [0, before]);
    await js(`store.change((s) => { s.people = s.people.filter((p) => p.name !== "Geeta"); }); delete FORMS.till`);
    const earned = () => js(`document.querySelector("#answer .big").textContent`), now = await earned();
    await js(`document.querySelector('[aria-label="Next month"]').click()`);
    assert.deepEqual([await earned(), now !== "₹0"], ["₹0", true]); // another month has its own numbers
    await js(`document.querySelector('[aria-label="Month before"]').click()`);
    assert.equal(await earned(), now);
    await press({ tab: "today" });

    await press({ do: "edit", id: "s-p3" });
    assert.equal(await js(`document.querySelector("dialog [name=name]").value`), "Lata Deshpande");
    assert.equal(await fill({ name: "Lata D" }), "");
    assert.deepEqual((await state()).people.map((p) => p.name), ["Meenakshi Stores", "Farhan Qureshi", "Lata D"]);
    await press({ do: "remove", id: "s-p3" });
    assert.equal((await state()).people.length, 3); // two entries still name them
    assert.match(await js(`document.querySelector("#bar").textContent`), /still used in 2 other records/);

    assert.equal(await js(`whatsapp("098765 43210", "₹5 & more")`), "https://wa.me/919876543210?text=%E2%82%B95%20%26%20more");
    assert.equal(await js(`whatsapp("", "Hi")`), "https://wa.me/?text=Hi");
    await press({ page: "person", id: "s-p2" });
    assert.match(await js(`decodeURIComponent(document.querySelector('a[href^="https://wa.me/"]').href)`), /Farhan Qureshi\n[\s\S]*Still to pay: ₹/);
    await press({ do: "back" });
    assert.match(await js(`(() => { const s = structuredClone(store.get()); s.entries.push({ id: "x", who: "s-p2", kind: "paid", amount: 9000, date: Money.dayKey() }); return accountText(s, s.people.find((p) => p.id === "s-p2")); })()`), /Paid ahead: ₹/);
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
    await press({ do: "callOff", id });
    s = await state();
    assert.equal(s.stays[0].off, undefined); // called off by mistake: it stands again, billed as corrected
    assert.deepEqual(mine(s).sort(), [["charge", "s-p1", 4500], ["paid", "s-p1", 400]]);
    await js(`store.change((s) => { const b = s.stays[0]; b.date = Money.addDays(Money.dayKey(), 70); s.entries.push({ id: "less", of: b.id, who: b.who, kind: "less", amount: 100, date: Money.dayKey() }); })`);
    await press({ do: "edit", id });
    await fill({ nights: "8" });
    assert.match(await js(`document.querySelector("#bar").textContent`), /₹100 was taken off this bill before/);
    const bill = (await state()).entries.find((e) => e.of === id && e.kind === "charge"), later = await js("Money.addDays(Money.dayKey(), 70)");
    assert.equal(bill.counts, later); // booked today for a day in ten weeks: earned in that month, owed now
    assert.equal(await js(`Money.month([${JSON.stringify(bill)}], "${later.slice(0, 7)}").billed`), 4000);
    assert.equal(await js(`Money.month([${JSON.stringify(bill)}], Money.dayKey().slice(0, 7)).billed`), 0);
    await js(`TABS.free = (s) => ({ answer: "<h1>Free</h1>", view: monthView((day) => [["Morning", day.endsWith("-14")], ["Evening", false]]) }); PAGES.day = (s, id) => ({ answer: "<h1>" + id + "</h1>" })`);
    await press({ tab: "free" });
    const shown = await js(`document.querySelector(".month b").textContent`);
    await js(`document.querySelector('[aria-label="Next month"]').click()`);
    assert.notEqual(await js(`document.querySelector(".month b").textContent`), shown);
    assert.equal(await js(`document.querySelectorAll(".days i.taken").length`), 1);
    await js(`document.querySelector('.days [aria-label="14, taken: Morning"]').click()`);
    assert.match(await js(`document.querySelector("#answer").textContent`), /^\d{4}-\d\d-14$/);
    await js(`store.change((s) => { s.entries = s.entries.filter((e) => e.id !== "less"); })`);
    await js(`FORMS.trip = { title: "Trip", list: "stays", fields: (s, id, e) => '<input name="fare" value="' + esc(e.fare) + '">', make: (s, f) => ({ who: "s-p2", fare: f.fare }),
      also: (s, f, r) => (r.fare ? [{ kind: "charge", who: r.who, amount: Number(r.fare) }] : []) }; delete FORMS.stay; delete FORMS.toy`);
    await press({ form: "trip" }); await fill({ fare: "300" });
    const trip = (await state()).stays.at(-1).id, tied = async () => (await state()).entries.filter((e) => e.of === trip).map((e) => e.amount);
    await js(`store.change((s) => { s.entries.push({ id: "tea", of: "${trip}", who: "s-p2", kind: "charge", amount: 20, date: Money.dayKey() }); })`);
    await press({ do: "edit", id: trip }); await fill({ fare: "250" });
    assert.deepEqual((await tied()).sort(), [20, 250]); // an extra written by hand isn't the bill
    await press({ do: "edit", id: trip }); await fill({ fare: "" });
    assert.deepEqual(await tied(), [20]); // the emptied fare takes its money along
    await js(`store.change((s) => { s.stays.pop(); s.entries = s.entries.filter((e) => e.of !== "${trip}"); })`);
    await press({ do: "remove", id });
    assert.equal((await state()).stays.length, 1); // money was paid for it: that doesn't vanish without a word
    assert.match(await js(`document.querySelector("#bar").textContent`), /₹400 was paid for this/);
    await press({ do: "remove", id: (await state()).entries.find((e) => e.of === id && e.kind === "paid").id });
    await js(`store.change((s) => { s.stays[0].crew = [{ man: "s-p1" }]; s.people.push({ id: "new", name: "Asha" }); s.stays[0].took = { new: 2 }; })`);
    await press({ do: "remove", id: "new" });
    assert.match(await js(`document.querySelector("#bar").textContent`), /still used in 1 other record/); // named only inside another record's list
    assert.equal(await js("store.added()"), 2 + (await state()).entries.filter((e) => !e.id.startsWith("s-")).length);
    await js(`store.change((s) => { s.people.pop(); s.entries.push({ id: "cost", of: "${id}", kind: "cost", amount: 50, date: Money.dayKey() }); })`);
    await press({ do: "remove", id });
    assert.match(await js(`document.querySelector("#bar").textContent`), /Deleted, with 2 entries that belonged to it/);
    await press({ do: "hide" });
    assert.equal(await js(`document.querySelector("#bar").textContent`), ""); // the offer to undo can be closed
    s = await state();
    assert.deepEqual([s.stays.length, mine(s).length], [0, 0]);
    assert.deepEqual(errors, []);
    await js(`(() => { window.confirm = () => true; store.change((s) => { s.prices = { rice: 70, hour: [{ from: "2026-01-01", price: 250 }, { from: "2026-02-01", price: 300 }] }; s.pick = s.people[0].id; s.milk = [{ id: "m1", from: "2026-01-01", price: 70 }, { id: "m2", from: "2026-02-01", price: 74 }]; s.kinds = [{ from: "2026-01-01", buffalo: 60, cow: 52 }]; s.away = [{ id: "w", from: "2026-01-01", days: 3 }]; }); })()`);
    await press({ do: "clear" });
    s = await state();
    assert.deepEqual([s.milk.map((r) => [r.from, r.price]), s.kinds, s.away], [[["2026-01-01", 74]], [{ from: "2026-01-01", buffalo: 60, cow: 52 }], undefined]);
    assert.deepEqual([s.people.length, s.prices, s.pick, s.sample], [0, { rice: 70, hour: [{ from: "2026-01-01", price: 300 }] }, undefined, false]); // the invented records go, the prices of today stay
    // The time passes and nobody taps: the page is drawn again, but not under a form that is being filled in.
    const minute = `(() => { const real = Date.now; window.shift = (window.shift ?? 0) + 61000; Date.now = () => new Date().getTime() + window.shift; document.querySelector("main").dataset.seen = ""; window.draws = 0; const o = new MutationObserver((l) => { window.draws += l.length; }); o.observe(document.querySelector("main"), { childList: true, subtree: true }); document.dispatchEvent(new Event("visibilitychange")); return new Promise((r) => setTimeout(() => { Date.now = real; r(window.draws > 0); }, 50)); })()`;
    assert.equal(await js(minute), true);
    await press({ form: "addPerson" }); assert.equal(await js(minute), false); await press({ do: "close" });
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
  writeFileSync(join(dir, "cases.md"), "1. A sale. → It is owed.\n".repeat(8) + "## What if\n" + "9. Less. → Less.\n".repeat(3));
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
  writeFileSync(join(dir, "cases.md"), "1. A sale. → It is owed.\n".repeat(8) + "## What if\n" + "9. Less. → Less.\n".repeat(3));
  execFileSync(process.execPath, [start, dir], { stdio: "ignore" });
  const app = readFileSync(file, "utf8").replaceAll("\r", ""), screen = readFileSync(join(dir, "screen.js"), "utf8");
  const swap = (text, a, b) => { assert.ok(text.includes(a), a); return text.replace(a, b); };
  const look = () => past(dir);
  try {
    assert.doesNotMatch(await look(), /without changing anything|still belongs to it|can't be corrected|as the starter khata does/);
    writeFileSync(file, swap(app, 'value="${e.amount ?? ""}"', 'value="${e.amount ? e.amount + 1 : ""}"'));
    assert.match(await look(), /without changing anything turns amount of it from (2400 into 2401|480 into 481)/);
    writeFileSync(file, swap(swap(app, 'note: "Delivery" },\n', 'note: "Delivery" },\n      { id: "s-e9", who: "s-p1", date: ago(15), kind: "less", amount: 50, sale: "s-e1" },\n'), "const DO = {};", "const DO = {};"));
    writeFileSync(join(dir, "screen.js"), swap(screen, "if (users)", "if (false)"));
    assert.match(await look(), /leaves a record that still belongs to it \(entries, kind "less"/);
    writeFileSync(join(dir, "screen.js"), screen);
    writeFileSync(file, swap(swap(app, "${written(s)}", ""), '<button class="open" data-do="edit" data-id="${esc(e.id)}"><b>${esc(e.note)}', '<button class="open" data-tab="month"><b>${esc(e.note)}'));
    assert.match(await look(), /"entries, kind "cost"" can't be corrected or deleted/);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test("a correction reaches the money written with the record, and the first screen shows who owes", { skip: !findBrowser() && "no Chrome or Edge" }, async () => {
  const dir = mkdtempSync(join(tmpdir(), "dc-bill-")), file = join(dir, "app.js");
  writeFileSync(join(dir, "cases.md"), "1. A sale. → It is owed.\n".repeat(8) + "## What if\n" + "9. Less. → Less.\n".repeat(3));
  execFileSync(process.execPath, [start, dir], { stdio: "ignore" });
  const swap = (text, a, b) => { assert.ok(text.includes(a), a); return text.replace(a, b); };
  let app = readFileSync(file, "utf8").replaceAll("\r", "");
  app = swap(app, "people: [], entries: [] });", "people: [], entries: [], stays: [] });");
  app = swap(app, "    people: [\n", '    stays: [{ id: "s-b1", who: "s-p2", nights: 3, date: ago(4) }],\n    people: [\n');
  app = swap(app, "    entries: [\n", '    entries: [\n      { id: "s-c1", of: "s-b1", who: "s-p2", date: ago(4), kind: "charge", amount: 1500, note: "Stay" },\n      { id: "s-c2", job: "s-b1", who: "s-p2", date: ago(4), kind: "paid", amount: 500, mode: "cash" },\n');
  app = swap(app, "    people: list(", "    stays: list(data.stays),\n    people: list(");
  app = swap(app, '<h2>Ask these first</h2>', '<h2>Ask these first</h2>${s.stays.map((b) => `<button data-do="edit" data-id="${b.id}">Stay of ${b.nights} nights</button>`).join("")}');
  app = swap(app, "const DO = {};", `const DO = {};
FORMS.stay = { title: "Stay", list: "stays", fields: (s, id, e) => who(s, e.who) + '<label>Nights<input name="nights" value="' + esc(e.nights) + '"></label>',
  make: (s, f, old) => ({ who: f.who, nights: Number(f.nights), date: old?.date ?? Money.dayKey() }),
  also: (s, f, r) => [{ kind: "charge", who: r.who, amount: r.nights * 500, note: "Stay" }] };`);
  const look = async (text) => { writeFileSync(file, text); return past(dir); };
  try {
    assert.doesNotMatch(await look(app), /its bill stays|with the old one|shows no amount/);
    assert.match(await look(app), /opens with what people owe, as the starter khata does, but this app also has stays/);
    assert.doesNotMatch(await look(swap(app, "<p>Customers owe you</p>", "<p>Goes out today</p>").replace('<p class="big">${Money.rupees(sum)}</p>', '<p class="big">3 rooms</p>')), /as the starter khata does/);
    assert.match(await look(swap(app, "amount: r.nights * 500", "amount: 1500")), /correcting "Nights" of one of "stays" from 3 to 4 is saved, but its bill stays as it was \(1500\)/);
    const screen = readFileSync(join(dir, "screen.js"), "utf8");
    writeFileSync(join(dir, "screen.js"), swap(screen, "if (before && record.who !== before)", "if (false)"));
    assert.match(await look(app), /to another person leaves its money with the old one \(entries, kind "paid", 500\)/);
    writeFileSync(join(dir, "screen.js"), screen);
    assert.match(await look(swap(app, "today: todayView, people", 'today: () => ({ answer: "<h1>Hello</h1>", view: "<p>Nothing to do.</p>" }), money: todayView, people')), /owe money, but the first screen shows no amount/);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

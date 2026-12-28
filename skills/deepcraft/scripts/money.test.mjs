// assets/money.js: the money code apps copy. Every figure was worked out by hand. The cases are the ones test apps got wrong.
import test from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { copyFileSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
const dir = mkdtempSync(join(tmpdir(), "dc-money-")); // copied out as an app does, away from any package.json
copyFileSync(fileURLToPath(new URL("../assets/money.js", import.meta.url)), join(dir, "money.cjs"));
const $ = createRequire(import.meta.url)(join(dir, "money.cjs"));
rmSync(dir, { recursive: true, force: true });
let n = 0;
const e = (kind, amount, date = "2026-12-01", who = "a") => ({ id: `e${++n}`, who, kind, amount, date });

const rent = (moves, today, rates = [["2026-01-01", 2]]) => $.rentCharges({ id: "r", who: "a", today, moves: moves.map(([date, qty]) => ({ date, qty })), rates: rates.map(([from, perDay]) => ({ from, perDay })) });
const owes = (...args) => $.balance(rent(...args), "a");
test("rent: ten days, some pieces back early, and a return that leaves the days before it alone", () => {
  assert.equal(owes([["2026-12-01", 100], ["2026-12-11", -100]], "2026-12-25"), 2000);
  assert.equal(owes([["2026-12-01", 100], ["2026-12-06", -40], ["2026-12-11", -60]], "2026-12-25"), 40 * 5 * 2 + 60 * 10 * 2);
  assert.equal(owes([["2026-12-01", 100]], "2026-12-04"), 600); // still out
  assert.equal(owes([["2026-12-01", 1], ["2026-12-06", -1], ["2026-12-06", 1]], "2026-12-11"), 20); // swapped: no day twice
  assert.deepEqual([rent([], "2026-12-04"), owes([["2026-12-04", 5]], "2026-12-04")], [[], 0]);
});

test("rent: a new rate leaves the old days alone, and each month gets its own days", () => {
  assert.equal(owes([["2026-12-01", 100]], "2026-12-11", [["2026-12-06", 3], ["2026-01-01", 2]]), 1000 + 1500);
  assert.deepEqual(rent([["2026-12-28", 100], ["2027-01-03", -100]], "2027-02-01").map((c) => [c.date, c.days, c.amount]), [["2026-12-28", 4, 800], ["2027-01-01", 2, 400]]);
});

test("rent paid up to yesterday is owed since today, not since the first of the month", () => {
  const list = [...rent([["2026-12-01", 100]], "2026-12-21"), e("paid", 3800, "2026-12-20")]; // 19 days paid, the 20th is open
  assert.deepEqual($.whoOwes(list), [{ who: "a", amount: 200, since: "2026-12-20" }]);
});

test("pieces out, and since when", () => {
  const moves = [["2026-12-01", 100], ["2026-12-06", -40], ["2026-12-11", -60], ["2026-12-20", 5]].map(([date, qty]) => ({ date, qty }));
  assert.deepEqual(["2026-12-05", "2026-12-06", "2026-12-15", "2026-12-25"].map((d) => [$.piecesOut(moves, d), $.outSince(moves, d)]), [[100, "2026-12-01"], [60, "2026-12-01"], [0, null], [5, "2026-12-20"]]);
});

test("loads in a test by a plain import, in a project of either kind", () => {
  for (const type of ["module", "commonjs"]) {
    const dir = mkdtempSync(join(tmpdir(), "dc-money-"));
    writeFileSync(join(dir, "package.json"), JSON.stringify({ type }));
    copyFileSync(new URL("../assets/money.js", import.meta.url), join(dir, "money.js"));
    writeFileSync(join(dir, "t.mjs"), 'import "./money.js"; console.log(Money.rupees(125000));');
    assert.equal(execFileSync("node", [join(dir, "t.mjs")], { encoding: "utf8" }).trim(), "₹1,25,000");
    rmSync(dir, { recursive: true, force: true });
  }
});

test("a deposit is not income, pays what is owed once, and the rest goes back", () => {
  const list = [e("deposit", 3000), e("charge", 400, "2026-12-11")];
  assert.deepEqual([$.balance(list, "a"), $.depositHeld(list, "a"), $.month(list, "2026-12").profit], [400, 3000, 400]);
  assert.match($.problem(list, e("depositUsed", 500), "2026-12-11"), /They owe ₹400/);
  list.push(e("depositUsed", 400, "2026-12-11"));
  assert.match($.problem(list, e("depositBack", 3000), "2026-12-11"), /Only ₹2,600/);
  list.push(e("depositBack", 2600, "2026-12-11"));
  assert.deepEqual([$.balance(list, "a"), $.depositHeld(list, "a"), $.month(list, "2026-12").profit, $.whoOwes(list)], [0, 0, 400, []]);
});

test("owed since: money covers the oldest first, and somebody who settled starts again", () => {
  const list = [e("charge", 500, "2026-11-10"), e("charge", 300, "2026-12-05")];
  assert.equal($.owedSince(list, "a"), "2026-11-10");
  list.push(e("paid", 600, "2026-12-06"));
  assert.deepEqual($.whoOwes(list), [{ who: "a", amount: 200, since: "2026-12-05" }]);
  list.push(e("paid", 200, "2026-12-07"), e("charge", 90, "2026-12-20"));
  assert.equal($.owedSince(list, "a"), "2026-12-20");
  assert.equal($.owedSince([], "a"), null);
});

test("paid too much is kept, given back with its date, and then nobody owes anything", () => {
  const list = [e("charge", 400), e("paid", 900)];
  assert.equal($.problem([list[0]], list[1], "2026-12-25"), "");
  assert.deepEqual([$.balance(list, "a"), $.iOwe(list), $.ahead(list)[0].amount], [-500, [], 500]);
  list.push(e("gaveBack", 500, "2026-12-03"));
  assert.equal($.balance(list, "a"), 0);
  assert.deepEqual((({ cashIn, cashOut }) => [cashIn, cashOut])($.month(list, "2026-12")), [900, 500]);
});

test("a commission agent: the farmer's share, an advance taken off once, rotten crates after he was paid", () => {
  const list = [e("charge", 7500, "2026-12-01", "buyer"), e("charge", 4200, "2026-12-01", "buyer2"), e("cost", 200, "2026-12-01", null), e("earned", 10798, "2026-12-01", "farmer"), e("paidOut", 5000, "2026-11-20", "farmer")];
  assert.deepEqual([$.balance(list, "farmer"), $.month(list, "2026-12").profit], [-5798, 702]);
  list.push(e("paidOut", 5798, "2026-12-02", "farmer"), e("less", 900, "2026-12-03", "buyer"), e("earnedLess", 846, "2026-12-03", "farmer"));
  assert.deepEqual([$.balance(list, "farmer"), $.balance(list, "buyer"), $.month(list, "2026-12").profit], [846, 6600, 648]); // 702 - 54
});

test("one person's advance doesn't lower what is owed to the others", () => {
  const list = [e("earned", 6305, "2026-12-01", "w1"), e("paidOut", 795, "2026-12-01", "w2")];
  assert.deepEqual([$.iOwe(list), $.whoOwes(list), $.ahead(list).map((p) => p.amount)], [[{ who: "w1", amount: 6305, since: "2026-12-01" }], [], [795]]); // an advance is no customer's debt
});

test("a day the way people say it, with the year only when it isn't this one", () => {
  const year = new Date().getFullYear();
  assert.deepEqual([$.day(`${year}-12-01`), $.day(`${year - 1}-06-09`)], ["1 Dec", `9 Jun ${year - 1}`]);
});

test("typed amounts, paise and what is refused", () => {
  assert.deepEqual(["1,500", "₹1500", "1500.00", " 12.5 ", "", "-500", "12abc", "0"].map($.parseAmount), [1500, 1500, 1500, 12.5, null, null, null, 0]);
  assert.deepEqual([$.rupees(125000), $.rupees(-846.5), $.rupees(0)], ["₹1,25,000", "-₹846.50", "₹0"]);
  assert.equal($.balance([e("charge", 0.1), e("charge", 0.2), e("paid", 0.3)], "a"), 0);
  const ask = (x) => $.problem([], { ...e("paid", 10), ...x }, "2026-12-25");
  assert.deepEqual([ask({}), ask({ amount: null }) !== "", ask({ date: "2026-12-26" }) !== "", ask({ who: undefined }) !== "", ask({ kind: "payment" }) !== ""], ["", true, true, true, true]);
  assert.deepEqual([$.dayKey(new Date(2026, 11, 25, 0, 30)), $.addDays("2026-12-31", 1), $.daysBetween("2028-02-28", "2028-03-01")], ["2026-12-25", "2027-01-01", 2]);
});

test("an edit is checked without its own old amount", () => {
  const taken = e("deposit", 1000), back = e("depositBack", 600);
  assert.equal($.problem([taken, back], { ...back, amount: 1000 }, "2026-12-25"), "");
  assert.match($.problem([taken, back], { ...taken, amount: 500 }, "2026-12-25"), /deposit is left/);
});

test("staff: salary and share are known during the month, a raise leaves the old month alone, and the profit counts them", () => {
  const worker = { id: "w", who: "w", terms: [{ from: "2026-12-01", salary: 8000, percent: 20 }], work: [{ date: "2026-12-05", amount: 3000 }] };
  const pay = $.payCharges({ ...worker, today: "2026-12-20" }), all = [...pay, e("paidOut", 2000, "2026-12-10", "w"), e("charge", 3000)];
  assert.deepEqual($.say(all, "w"), { text: "you owe", amount: 6600 });
  assert.equal($.month(all, "2026-12").profit, 3000 - 8600);
  const raised = $.payCharges({ ...worker, today: "2027-02-10", terms: [...worker.terms, { from: "2027-01-01", salary: 9000, percent: 25 }], work: [...worker.work, { date: "2027-01-31", amount: 1000 }] });
  assert.deepEqual(raised.map((p) => [p.date, p.amount]), [["2026-12-31", 8600], ["2027-01-31", 9250], ["2027-02-10", 9000]]);
  assert.deepEqual($.payCharges({ ...worker, until: "2026-12-15", today: "2027-02-10" }).map((p) => p.date), ["2026-12-15"]);
});

test("a package given up half way, and a balance in words", () => {
  const list = [e("charge", 4500), e("paid", 4500), e("less", 3000, "2026-12-20"), e("gaveBack", 3000, "2026-12-20")];
  assert.deepEqual([$.say(list, "a"), $.month(list, "2026-12").billed], [{ text: "settled", amount: 0 }, 1500]);
  assert.deepEqual([[e("charge", 5)], [e("paid", 5)], [e("earned", 5)], [e("paidOut", 5)]].map((l) => $.say(l, "a").text), ["owes you", "paid ahead", "you owe", "has your advance"]);
  assert.deepEqual(["1,500/-", "₹1500", "15-", "1500/-x"].map($.parseAmount), [1500, 1500, null, null]);
});

test("a wage by the day and by the piece, with an advance", () => {
  const work = [...Array(10)].map((_, i) => ({ date: `2026-12-${String(i + 1).padStart(2, "0")}`, days: 1 }));
  const pay = $.payCharges({ id: "r", who: "r", terms: [{ from: "2026-12-01", perDay: 400, perPiece: 20 }], work: [...work, { date: "2026-12-04", pieces: 30 }], today: "2026-12-25" });
  assert.deepEqual($.say([...pay, e("paidOut", 1000, "2026-12-05", "r")], "r"), { text: "you owe", amount: 3600 });
});

test("things counted from their moves: places, too many, a move written late, a correction", () => {
  const m = (id, date, qty, from, to) => ({ id, date, item: "box", qty, from, to });
  const moves = [m(1, "2026-12-01", 70, undefined, "A"), m(2, "2026-12-01", 50, undefined, "B"), m(3, "2026-12-10", 30, "A", "B")];
  assert.deepEqual([$.countAt(moves, "A", "box"), $.countAt(moves, "B", "box"), $.countAt(moves, "A", "box", "2026-12-09"), $.countAt(moves, "A", "jar")], [40, 80, 70, 0]);
  assert.deepEqual([$.countSince(moves, "A", "box"), $.countSince(moves, "C", "box")], ["2026-12-01", null]);
  assert.equal($.tooMany(moves, m(4, "2026-12-20", 60, "A", "B")), "Only 40 are there on 20 Dec.");
  assert.equal($.tooMany(moves, m(4, "2026-12-20", 40, "A")), "");
  assert.match($.tooMany(moves, m(4, "2026-12-05", 50, "A")), /^Only 40 are there/); // the 30 that leave on the 10th are missing then
  assert.equal($.tooMany(moves, m(3, "2026-12-10", 70, "A", "B")), "");
  assert.match($.tooMany(moves, m(1, "2026-12-01", 20, undefined, "A")), /can't change now/);
  assert.match($.tooMany(moves, m(5, "2026-12-20", 5, "A", "A")), /two different/);
});

test("what is still to pay for one booking, when money was taken without saying what for", () => {
  const e = (kind, amount, day, more) => ({ id: kind + day, who: "a", kind, amount, date: `2026-12-${day}`, ...more });
  const two = [e("charge", 1600, "01", { of: "A" }), e("charge", 500, "03", { of: "B" })];
  assert.equal(Money.dueFor(two, "A"), 1600);
  assert.equal(Money.dueFor([...two, e("paid", 1600, "04")], "A"), 0); // the oldest first
  assert.equal(Money.dueFor([...two, e("paid", 1600, "04")], "B"), 500);
  assert.equal(Money.dueFor([...two, e("paid", 500, "04", { job: "B" })], "A"), 1600); // said what for
  assert.equal(Money.dueFor([...two, e("paid", 700, "04", { job: "B" })], "A"), 1400); // 200 too much on B
  assert.equal(Money.dueFor([...two, e("less", 100, "04", { of: "A" })], "A"), 1500);
  assert.equal(Money.dueFor([e("charge", 500, "01"), e("paid", 200, "01", { of: "charge01" }), ...two], "A"), 1600); // a paid-now sale keeps its own rest
  assert.equal(Money.dueFor(two, "nobody"), 0);
});

test("a sale that came back is not the one that is still owed", () => {
  const e = (id, kind, amount, date, more) => ({ id, who: "shop", kind, amount, date, ...more });
  const old = e("a", "charge", 9000, "2026-10-01"), late = e("b", "charge", 9000, "2026-12-20");
  assert.equal(Money.owedSince([old, late, e("c", "less", 9000, "2026-12-22", { of: "b" })], "shop"), "2026-10-01");
  assert.equal(Money.owedSince([{ ...old, job: "n1" }, { ...late, job: "n2" }, e("c", "less", 9000, "2026-12-22", { job: "n2" })], "shop"), "2026-10-01");
  assert.equal(Money.owedSince([old, late, e("c", "paid", 9000, "2026-12-22")], "shop"), "2026-12-20"); // plain money pays the oldest
  assert.equal(Money.owedSince([old, late, e("c", "less", 9000, "2026-12-22", { of: "b" }), e("d", "paid", 9000, "2026-12-23")], "shop"), null);
});

test("a bill and its costs are earned in the month they are for, cash counts when it moves", () => {
  const book = [
    { id: "b", of: "w1", who: "p", kind: "charge", amount: 130000, date: "2026-12-26", counts: "2027-01-02" },
    { id: "c", job: "w1", kind: "cost", amount: 60000, date: "2026-12-30" },
    { id: "d", kind: "cost", amount: 500, date: "2026-12-30" },
  ];
  const dec = Money.month(book, "2026-12"), jan = Money.month(book, "2027-01");
  assert.deepEqual([dec.billed, dec.profit, dec.cashOut], [0, -500, 60500]);
  assert.deepEqual([jan.billed, jan.profit, jan.cashOut], [130000, 70000, 0]);
  assert.equal(Money.owedSince([{ ...book[0], counts: "2025-11-20" }], "p"), "2025-11-20"); // written down weeks after it happened
});

test("a price belongs to a day: written late it is the old one, and the same day again corrects it", () => {
  let rates = $.newRate([{ from: "2026-12-01", shift: 1200 }], { from: "2026-12-16", shift: 1300 });
  assert.deepEqual(["2026-11-20", "2026-12-15", "2026-12-16"].map((d) => $.rateOn(rates, d).shift), [1200, 1200, 1300]);
  rates = $.newRate(rates, { from: "2026-12-16", shift: 1250 });
  assert.deepEqual([rates.length, $.rateOn(rates, "2026-12-20").shift, $.rateOn([], "2026-12-20")], [2, 1250, undefined]);
});

test("a deposit is settled against everything owed, and a month's bill adds up when it is paid later", () => {
  const e = (kind, amount, date = "2026-12-05", who = "a") => ({ who, kind, amount, date });
  const less = [e("deposit", 1000), e("charge", 250), e("charge", 300)];
  assert.deepEqual(Money.settle(less, "a", "2026-12-06").map((x) => [x.kind, x.amount]), [["depositUsed", 550], ["depositBack", 450]]);
  const more = [e("deposit", 1000), e("charge", 600), e("charge", 900)], after = [...more, ...Money.settle(more, "a", "2026-12-06")];
  assert.equal(Money.balance(after, "a"), 500); assert.equal(Money.depositHeld(after, "a"), 0); assert.equal(Money.owedSince(after, "a"), "2026-12-05");
  const book = [e("charge", 100, "2026-10-09"), e("charge", 2625, "2026-11-30"), e("paid", 2100, "2026-12-03"), e("charge", 700, "2026-12-20"), e("charge", 9, "2026-11-02", "b")];
  const bill = Money.bill(book, "a", "2026-11");
  assert.deepEqual([bill.before, bill.rows.length, bill.later.map((x) => x.amount), bill.left], [100, 1, [2100], 625]);
  assert.deepEqual(Money.bill([...book, e("paid", 2000, "2026-12-28")], "a", "2026-11").later.map((x) => x.amount), [2100, 625]);
  assert.equal(Money.bill(book, "a", "2026-12").left, Money.balance(book, "a"));
});

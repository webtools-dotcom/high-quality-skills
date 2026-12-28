// Orders with several things in them, stock, what is promised and what is still free. Copy this file as it is and load it after money.js
// and screen.js. An app without goods (lessons, trips, day work) deletes it, and its line in index.html.
//
// Three lists in empty(), and nothing else about quantities is ever stored:
//   s.items:  [{ id, name: "Shirt 32", price: 450, min: 5, bulk: [{ from: 500, price: 400 }] }]      one item for each size; min and bulk only if asked for
//   s.stock:  [{ id, date, item, qty: 30, note: "from Usha" }]     what came in; qty: -2 is what broke, died or was given as a replacement. What you
//                                                                  have on the first day is one too, and nobody is owed for it
//   s.orders: [{ id, date, day: "2026-12-30", who, lines: [{ item, qty, price }], extra: 300, parts: [{ date, lines: [{ item, qty }] }] }]
//             day is when it is wanted, extra is the charge for delivery or packing. A sale over the counter is an order that is handed over at once:
//             parts: [{ date, lines }]. The stock follows from the parts by itself, so write no stock entry for a sale or a delivery.
//
// The form for an order, whole. Change the words, keep the rest:
//   order: {
//     title: "Write an order", done: "Order saved", list: "orders",
//     fields: (s, id, e) => (e.id ? who(s, e.who) : someone(s.people, id)) + Goods.fields(s, e.lines, { now: !e.id }) + `<label>Delivery charge<input name="extra" inputmode="decimal" placeholder="₹" value="${e.extra || ""}"></label>`
//       + (e.id ? "" : `<label>Advance<input name="paidNow" inputmode="decimal" placeholder="₹"></label>` + mode(e)) + `<label>Wanted on<input name="day" type="date" required value="${e.day ?? Money.dayKey()}"></label>`,
//     live: Goods.live,                                             "₹3,400 in all, ₹2,400 still to pay. Free: Chilli 650, Mango 40"
//     make: (s, f, old) => {
//       const lines = Goods.read(s, f, old);                        a sentence when something is wrong. A line keeps the price it was agreed at
//       if (typeof lines === "string") return lines;
//       const few = Goods.short(s, lines, { except: old?.id });     "Only 3 Shirt 32 are free: 7 are there, 4 are promised."
//       if (few && !f.anyway) return few;                           the tick "Take it anyway" comes with Goods.fields
//       return { who: f.who, date: old?.date ?? Money.dayKey(), day: f.day, lines, extra: Money.parseAmount(f.extra) ?? 0, parts: Goods.parts(old, lines, f.now) };        "Hand it all over now" is ticked, or not
//     },
//     also: (s, f, o) => [{ kind: "charge", who: o.who, amount: Goods.total(o) }, ...(Money.parseAmount(f.paidNow) ? [{ kind: "paid", who: o.who, amount: Money.parseAmount(f.paidNow), mode: f.mode }] : [])],
//   },
// A sale over the counter, short: what, how many, cash or UPI. Paid at once, so nobody owes; show who: "counter" as "Over the counter". Give it its own button.
//   sale: {
//     title: "Sell over the counter", save: "Paid, handed over", done: "Sold", list: "orders", mine: (o) => o.who === "counter",
//     fields: (s, id, e) => Goods.fields(s, e.lines, { anyway: false }) + mode(e), live: Goods.live,
//     make: (s, f, old) => {
//       const lines = Goods.read(s, f, old), date = old?.date ?? Money.dayKey();
//       if (typeof lines === "string") return lines;
//       return Goods.short(s, lines, { except: old?.id }) || { who: "counter", date, day: date, lines, mode: f.mode, parts: [{ date, lines }] };
//     },
//     also: (s, f, o) => [{ kind: "charge", who: o.who, amount: Goods.total(o) }, { kind: "paid", who: o.who, amount: Goods.total(o), mode: o.mode }],
//   },
// Counted, for the first day, what spoiled and what is missing: nothing is bought and nobody is owed. <button data-form="count" data-id="${esc(item.id)}">
//   count: {
//     title: "Count the shelf", save: "Save count", done: "Count saved", list: "stock", mine: (m) => m.counted != null,
//     fields: (s, id, e) => `<label>What<select name="item" required>${options(s.items, e.item ?? id)}</select></label><label>There are now<input name="counted" inputmode="decimal" required value="${e.counted ?? ""}"></label>
//       <label>Why (first day, spoiled, missing)<input name="note" value="${esc(e.note)}"></label>`,
//     live: (s, f) => (f.item && !f.id ? `The book says ${Goods.shelf(s, f.item)}` : ""),
//     make: (s, f, old) => {
//       const counted = Money.parseAmount(f.counted);
//       if (counted == null) return "Type how many are there.";
//       return { date: old?.date ?? Money.dayKey(), item: f.item, counted, qty: counted - Goods.shelf(s, f.item) + (old?.item === f.item ? old.qty : 0), note: f.note.trim() };
//     },
//   },
// Things made fresh every few days: give Goods.short { except, until: Money.addDays(Money.dayKey(), 2) }, or a wedding in three weeks blocks every sale today.
// Handing over, whole or in parts: <button data-form="handOver" data-id="${esc(o.id)}">
//   handOver: {
//     title: "Hand over", done: "Handed over", fields: (s, id) => Goods.outFields(s, id),        every line filled in with what is still to come
//     run: (s, f) => { const o = s.orders.find((x) => x.id === f.id), lines = Goods.readOut(s, o, f); if (typeof lines === "string") return lines; o.parts.push({ date: Money.dayKey(), lines }); },
//   },
// The customer doesn't want the rest: correct the order down to what was handed over. Calling it off is for an order of which nothing went out.
// Something comes back: in one change s.stock gets it (qty: 2), and s.entries a { kind: "less", who, job: o.id, amount } at the price of that order's line.
//
//   Goods.total(o)              3400, with the extra              Money.dueFor(s.entries, o.id)   still to pay for it. Show both on every order
//   Goods.left(o)               [{ item, qty, price }] still to hand over, [] when it is done or called off. Goods.words(s, Goods.left(o)) is "200 Chilli, 10 Mango"
//   Goods.shelf(s, item)        what is there now                 Goods.promised(s, item)   what open orders still wait for
//   Goods.free(s, item)         shelf less promised, below 0 when too much is promised. With a day, Goods.free(s, item, { day }), it counts what comes in until then
//   Goods.low(s)                [{ item, free }] at or under its min, or promised more than there is: what to order or make again
// Stock that is ready only later (a batch, a delivery on the way) has that later date, and isn't on the shelf before.
//
// What the goods of a sale cost, when prices change from day to day: first bought, first sold. The average of all purchases ever made changes days that are
// long over, and one app showed ₹2,018 earned on a day that brought 200. Works without the lists above too: give it everything that came in and went out.
//   Goods.costs([{ date, item, qty: 30, price: 180 }, { id: "bill1", date, item, qty: -8.5 }, { id: "spoiled1", date, item, qty: -3 }])       { bill1: 1530, spoiled1: 540 }
//   Several lines of one bill have the same id and are added up. Take either this off the sales or the purchases themselves, never both
"use strict";
const Goods = (() => {
const list = (value) => (Array.isArray(value) ? value : []);
const qtyOf = (lines, item) => list(lines).reduce((n, l) => n + (l.item === item ? l.qty : 0), 0);
const round = (n) => Math.round(n * 1000) / 1000;
const item = (s, id) => list(s.items).find((i) => i.id === id);
const words = (s, lines) => lines.map((l) => `${l.qty.toLocaleString("en-IN")} ${item(s, l.item)?.name ?? "?"}`).join(", ");

const sent = (order, id) => list(order.parts).reduce((n, p) => n + qtyOf(p.lines, id), 0);
const left = (order) => (order.off ? [] : list(order.lines).map((l) => ({ ...l, qty: round(l.qty - sent(order, l.item)) })).filter((l) => l.qty > 0));
const total = (order) => Math.round((list(order.lines).reduce((sum, l) => sum + l.qty * l.price, 0) + (order.extra || 0)) * 100) / 100;

function shelf(s, id, { day = Money.dayKey() } = {}) {
  return round(list(s.stock).reduce((n, m) => n + (m.item === id && m.date <= day ? m.qty : 0), 0) - list(s.orders).reduce((n, o) => n + sent(o, id), 0));
}
// until: only what is wanted up to that day
const promised = (s, id, { except, until } = {}) => round(list(s.orders).reduce((n, o) => n + (o.id === except || (until && o.day > until) ? 0 : qtyOf(left(o), id)), 0));
const free = (s, id, how = {}) => round(shelf(s, id, how) - promised(s, id, how));
const low = (s) => list(s.items).map((i) => ({ item: i.id, free: free(s, i.id), min: i.min })).filter((x) => x.free < 0 || (x.min != null && x.free <= x.min)).map(({ item, free }) => ({ item, free }));

// The price for so many of it. With bulk, the step that this quantity reaches.
const priceFor = (it, qty) => list(it.bulk).filter((b) => qty >= b.from).sort((a, b) => b.from - a.from)[0]?.price ?? it.price;

// "" or why these lines can't be promised. except: the order that is being corrected; what it has handed over already is off the shelf.
function short(s, lines, { except, day, until } = {}) {
  const old = list(s.orders).find((o) => o.id === except);
  for (const l of lines) {
    const need = round(l.qty - (old ? sent(old, l.item) : 0)), can = free(s, l.item, { except, day, until });
    if (need > can) return `Only ${Math.max(0, can)} ${item(s, l.item)?.name ?? ""} ${can === 1 ? "is" : "are"} free: ${shelf(s, l.item, { day })} there, ${promised(s, l.item, { except, until })} promised.`;
  }
  return "";
}

// ---- the form: one row for each line, and a button for another one ----
const row = (s, l, n) => `<div class="line"><label>What<select name="item${n}">${options(list(s.items), l?.item)}</select></label><label>How many<input name="qty${n}" inputmode="decimal" value="${l?.qty ?? ""}"></label></div>`;
const tick = (name, text) => `<label class="tick"><input type="checkbox" name="${name}"> ${text}</label>`;
const fields = (s, lines, { anyway = true, now = false } = {}) => `<div class="lines">${(list(lines).length ? lines : [null]).map((l, n) => row(s, l, n)).join("")}<button type="button" data-do="line">Another line</button></div>
  ${now ? tick("now", "Hand it all over now") : ""}${anyway ? tick("anyway", "More is coming, take it anyway") : ""}`;
// Handed over in the same moment it was written: a typing mistake in it is corrected in both.
const atOnce = (o) => o?.parts?.length === 1 && o.parts[0].date === o.date && list(o.lines).every((l) => sent(o, l.item) === l.qty);
const parts = (old, lines, now) => (old ? (atOnce(old) ? [{ date: old.date, lines }] : list(old.parts)) : now ? [{ date: Money.dayKey(), lines }] : []);
const rowsIn = (f) => Object.keys(f).filter((k) => /^item\d+$/.test(k) && f[k]).map((k) => ({ item: f[k], qty: Money.parseAmount(f[k.replace("item", "qty")]) }));

// The typed rows as lines, or the sentence that says what is wrong. The same thing in two rows is added up. A corrected order keeps its prices:
// only a line that is new, or whose quantity now reaches another bulk step, gets the price of today.
function read(s, f, old) {
  const lines = [];
  for (const r of rowsIn(f)) {
    const it = item(s, r.item);
    if (!it) return "Choose what it is.";
    if (!(r.qty > 0)) return `Type how many ${it.name}.`;
    const same = lines.find((l) => l.item === r.item);
    if (same) same.qty = round(same.qty + r.qty); else lines.push({ item: r.item, qty: r.qty });
  }
  if (!lines.length) return "Choose what it is, and how many.";
  for (const l of lines) {
    const it = item(s, l.item), was = list(old?.lines).find((x) => x.item === l.item);
    l.price = was && priceFor(it, was.qty) === priceFor(it, l.qty) ? was.price : priceFor(it, l.qty);
    if (!(l.price >= 0)) return `${it.name} has no price yet. Write it first.`;
  }
  if (!atOnce(old)) for (const l of list(old?.lines)) {
    const gone = sent(old, l.item);
    if (gone > qtyOf(lines, l.item)) return `${gone} ${item(s, l.item)?.name ?? ""} are handed over already, so it can't be less.`;
  }
  return lines;
}
function live(s, f) {
  const old = list(s.orders).find((o) => o.id === f.id), lines = read(s, f, old);
  if (typeof lines === "string") return "";
  const all = total({ lines, extra: Money.parseAmount(f.extra) ?? 0 }), now = Money.parseAmount(f.paidNow) ?? 0;
  return `${Money.rupees(all)} in all${now ? `, ${Money.rupees(Math.max(0, all - now))} still to pay` : ""}. Free: ${lines.map((l) => `${item(s, l.item).name} ${free(s, l.item, { except: old?.id })}`).join(", ")}`;
}

const outFields = (s, id) => left(list(s.orders).find((o) => o.id === id) ?? {}).map((l) => `<label>${esc(item(s, l.item)?.name)}, of ${l.qty} still to come<input name="out-${esc(l.item)}" inputmode="decimal" value="${l.qty}"></label>`).join("");
function readOut(s, order, f) {
  const lines = [];
  for (const l of left(order)) {
    const typed = String(f[`out-${l.item}`] ?? "").trim(), qty = typed ? Money.parseAmount(typed) : 0, name = item(s, l.item)?.name ?? "";
    if (qty === null || qty < 0) return `Type how many ${name}.`;
    if (qty > l.qty) return `Only ${l.qty} ${name} are still to come on this order.`;
    if (qty > shelf(s, l.item)) return `Only ${Math.max(0, shelf(s, l.item))} ${name} are there now.`;
    if (qty) lines.push({ item: l.item, qty });
  }
  return lines.length ? lines : "Type how many you hand over.";
}

function costs(moves) {
  const lots = {}, last = {}, out = {};
  for (const m of [...moves].sort((a, b) => a.date.localeCompare(b.date) || b.qty - a.qty)) { // on one day what came in is first
    const open = (lots[m.item] ??= []);
    if (m.qty > 0) { open.push({ qty: m.qty, price: m.price ?? last[m.item] ?? 0 }); last[m.item] = open.at(-1).price; continue; }
    let need = -m.qty, sum = 0;
    while (need > 1e-9 && open.length) { const take = Math.min(need, open[0].qty); sum += take * open[0].price; need -= take; if ((open[0].qty -= take) < 1e-9) open.shift(); }
    out[m.id] = Math.round(((out[m.id] ?? 0) + sum + need * (last[m.item] ?? 0)) * 100) / 100; // more went out than ever came in: the last price known
  }
  return out;
}

return { total, costs, parts, left, words, shelf, promised, free, low, short, priceFor, fields, read, live, outFields, readOut };
})();

globalThis.Goods = Goods;
if (typeof module !== "undefined") module.exports = Goods;

// Who owes whom, since when, deposits and this month's profit, worked out from a list of entries. Copy this file as it
// is and load it before your own script. Never store a balance: store what happened, and ask these functions.
// Everything is inside `Money`, so your own names can't clash with it.
//
// An entry is { id, who, date: "2026-12-25", kind, amount, ...anything else you need: mode: "upi", note, item }.
// `who` is the id of the person. `amount` is rupees, above 0. The kind says which way it goes:
//
//   They owe me:    "charge"       a sale, a fee, rent, a refill, a broken or lost piece
//                   "less"         taken off a charge: a discount, goods they returned
//                   "paid"         they gave me money, a part or too much
//                   "gaveBack"     I gave back money they had paid too much
//   I owe them:     "earned"       a worker's wages, a farmer's or supplier's goods
//                   "earnedLess"   taken off that: a fine, goods I sent back
//                   "paidOut"      I gave them money, an advance too
//                   "returned"     they gave some of it back
//   A deposit:      "deposit"      taken (it is their money, not my income)
//                   "depositUsed"  a part of it kept for what they owe
//                   "depositBack"  given back
//   Nobody:         "cost"         diesel, a refill at the plant (no `who`)
//
// A bill is always a "charge" of the whole bill, also when it is paid at once: 500 with 300 paid now is a charge of 500 and a
// paid of 300. A charge of only the unpaid 200 makes the debt and the month's sales wrong. Every entry has a date, a cost too.
//
// Money for one booking or order carries its id (job: b.id) from every button that takes it, also the one on the person's page:
// one app's booking said "700 to pay" for ever while its customer was settled. Moving the booking to someone else moves it all.
//
// Goods thrown away or counted are no money entry: they were paid for already. Keep them in their own list.
//
// Copy the price onto the entry when it is written ({ kind: "charge", amount: 25 * 300, qty: 25, price: 300 }), so a new
// price never changes an old one. A plain example, for a shop whose state is { people: [], entries: [] }:
//
//   Money.balance(s.entries, "p1")          400: they owe me 400.  -500: I owe them 500 (or they are 500 ahead).  0: settled.
//   Money.say(s.entries, "p1")             { text: "owes you", amount: 400 }, or "you owe", "paid ahead", "has your advance", "settled".
//                                           Show this, in a message you share too: apps that read the sign themselves showed a debt as an advance
//   Money.dueFor(s.entries, booking.id)     700, still to pay for this one booking or order. Money taken
//                                           without saying what for is counted too, for the oldest bill first
//                                           Never below 0: whether there is money to give back is Money.balance(…) < 0
//   Money.owedSince(s.entries, "p1")        "2026-12-01", the oldest part not covered yet, or null
//   Money.whoOwes(s.entries)                [{ who, amount, since }], the longest first.  Money.iOwe(s.entries): the same, the other way
//   Money.ahead(s.entries)                  customers who paid too much, and workers or suppliers holding an advance: neither owes
//                                           nor is owed now. Show them apart ("Paid ahead"), never in the two lists above
//   Money.depositHeld(s.entries, "p1")      3000
//   Money.settle(s.entries, "p1", today)    what to save when a deposit is settled, give each an id: "depositUsed" for all they owe, rent and price too, not
//                                           only the damage, and "depositBack" for the rest. If they owe more than it holds, the difference stays owed
//   Money.bill(s.entries, "p1", "2026-12")  { before, rows, later, left } for the message of a month: owed from before, the entries of that month, what was paid
//                                           for it since (a list, with days), and what is left. These add up: show all four. What was bought after it isn't in it
//   Money.month(s.entries, "2026-12")       { billed, costs, profit, cashIn, cashOut }
//                                           What you buy to sell is "earned" by the supplier and counts in the month you bought it,
//                                           sold or not (say so on the screen). Don't work out a cost of the goods sold beside it
//   Money.problem(s.entries, entry, today)  "" or the sentence to show in the form. Call it before you save, for an edit too.
//
// Also here: Money.dayKey() is today, Money.addDays(key, n), Money.daysBetween(from, to), Money.parseAmount("₹1,500") is 1500 or
// null when it isn't a plain number, Money.rupees(125000) is "₹1,25,000",
// Money.day("2026-12-01") is "1 Dec". Show dates and kinds that way, never as they are saved: "Delivered", not "charge".
//
// A package paid in advance (6 visits for ₹4,500) is a "charge" and a "paid"; a visit from it charges nothing, you only count it.
// She stops after 2 visits: in one change a "less" and a "gaveBack" of the unused 3,000, and the package is closed. Neither
// alone is right, and "she isn't ahead, so nothing to give back" is wrong here.
//
// A price or wage that changes belongs to a day, or a week written down late gets the new price. Keep all of them in the record, never one number:
//
//   family.rates: [{ from: "2026-12-01", shift: 1200 }, { from: "2026-12-16", shift: 1300 }]
//   Money.rateOn(family.rates, r.date).shift             1200 for the 10th, also when it is written or corrected on the 20th
//                                                        Ask it in live and in make, for a correction too, so both show the price of the day typed in
//   family.rates = Money.newRate(family.rates, { from: f.from, shift })      from the day in the form, today filled in; the same day again corrects it
//   One person with a price of his own has rates of his own, not a number beside the dated ones: Money.rateOn(farmer.rates ?? s.settings.rates, r.date)
//
// Staff with a monthly salary, a share of their work, or both: store the terms with the day they start and the work, never
// the pay. It is known on every day of the month, and a raise leaves the months before it alone:
//
//   worker.terms: [{ from: "2026-04-01", salary: 8000, percent: 20 }, { from: "2027-01-01", salary: 9000, percent: 20 }]
//   const pay = Money.payCharges({ id: worker.id, who: worker.id, terms: worker.terms, work: [{ date, amount }] });
//   const all = [...s.entries, ...pay];          pay is one "earned" for each month; an advance is a "paidOut"
//   Money.say(all, worker.id)                    { text: "you owe", amount: 6600 }
//
// A wage by the day, by the piece, or both: terms [{ from, perDay: 400, perPiece: 20 }], work [{ date, days: 1 }, { date, pieces: 3 }]
// (days: 0.5 for half a day; one row for each day somebody came, so it can be corrected). It is all the same payCharges.
// Pass `all` to month() too, or the profit forgets the staff. Someone who left: until: "2026-12-15".
//
// In a test file (*.test.mjs): import "./money.js"; and then use Money.
//
// Rent by the day: store what went out and what came back, never a number "still out" that you change, or the rent of
// the days before a return changes with it. The charges are made each time from these moves, never stored:
//
//   s.rentals: [{ id, who, item: "plate", moves: [{ date: "2026-12-01", qty: 100 }, { date: "2026-12-06", qty: -40 }] }]
//   s.rates:   { plate: [{ from: "2026-12-01", perDay: 2 }, { from: "2027-01-01", perDay: 3 }] }   a new rent is one more line
//   const all = [...s.entries, ...s.rentals.flatMap((r) => Money.rentCharges({ ...r, rates: s.rates[r.item] }))];
//   Money.piecesOut(r.moves) is 60 now, Money.outSince(r.moves) is "2026-12-01". Pass a day as second value for another day.
//
// Pass `all` to every function above. One numbered cylinder or bike is qty 1. Two kinds of piece are two rentals. The day it
// goes out counts, the day it comes back doesn't (say so on the screen). Keep the rates in s.rates only: a copy on the rental
// misses the next new rent. A lost piece is two things in one change: a "charge", and a move with qty: -1, or its rent runs on
// for ever. It never comes back to the yard, so take it off the number you own too.
// A price agreed for the whole time ("25 boxes at 1,500 each, from the 1st to the 30th") is one "charge" of 37,500, not this.
//
// Things that are counted (kilos in stock, boxes at a place, crates with a shop): store each move, never the number that is left.
// `from` is left out for what is new (bought, made, harvested), `to` for what is gone (sold, dead, stolen, thrown away):
//
//   s.moves: [{ id, date, item: "box", qty: 70, to: "farmA" }, { id, date, item: "box", qty: 30, from: "farmA", to: "farmB" }]
//   Money.countAt(s.moves, "farmA", "box")     40        Money.countSince(s.moves, "farmA", "box")   since when some are there
//   Money.tooMany(s.moves, move)               "" or "Only 40 are there on 20 Dec." Call it in store.change() before you save a
//                                              move, and refuse with it. For a correction pass the move with its old id.
//   A sale of 30 jars of 1 kg is a "charge" and, in the same change, a move of 30 out of that honey. Kilos and jars of one
//   thing are one item, in kilos.

const Money = (() => {
const FLOWS = { charge: 1, less: -1, paid: -1, gaveBack: 1, earned: -1, earnedLess: 1, paidOut: 1, returned: -1, depositUsed: -1 };
const DEPOSITS = { deposit: 1, depositUsed: -1, depositBack: -1 };
const paise = (n) => Math.round(n * 100) / 100;
const total = (list, value) => paise(list.reduce((sum, e) => sum + value(e), 0));

// ---- days, in the person's own time zone (toISOString gives the day in London) ----
function dayKey(d = new Date()) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}
function addDays(key, n) {
  const [y, m, d] = key.split("-").map(Number);
  return dayKey(new Date(y, m - 1, d + n));
}
// From the 1st to the 11th is 10.
function daysBetween(from, to) {
  const at = (key) => { const [y, m, d] = key.split("-").map(Number); return Date.UTC(y, m - 1, d); };
  return Math.round((at(to) - at(from)) / 864e5);
}

// ---- one person ----
function balance(entries, who) {
  return total(entries.filter((e) => e.who === who), (e) => (FLOWS[e.kind] ?? 0) * e.amount);
}
function depositHeld(entries, who) {
  return total(entries.filter((e) => e.who === who), (e) => (DEPOSITS[e.kind] ?? 0) * e.amount);
}
// Money pays off the oldest part first. What is left of the balance belongs to the newest charges, so walk back from them.
function owedSince(entries, who) {
  const now = balance(entries, who), way = Math.sign(now);
  let left = Math.abs(now), since = null;
  // What was taken back or paid with one sale (of or job) lowers that sale, not the oldest one: a returned saree is no debt.
  const own = entries.filter((e) => e.who === who && FLOWS[e.kind]), tied = new Map();
  for (const e of own) if (Math.sign(FLOWS[e.kind]) === -way && (e.of ?? e.job)) tied.set(e.of ?? e.job, (tied.get(e.of ?? e.job) ?? 0) + e.amount);
  const rest = (e) => {
    const key = [e.id, e.of, e.job].find((k) => k && tied.get(k) > 0);
    if (!key || e.byDay) return e;
    const cut = Math.min(tied.get(key), e.amount);
    tied.set(key, tied.get(key) - cut);
    return { ...e, amount: paise(e.amount - cut) };
  };
  const adds = own.filter((e) => Math.sign(FLOWS[e.kind]) === way).map(rest).filter((e) => e.amount > 0).flatMap((e) => e.byDay ?? [e]).sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));
  for (const e of adds) { if (left <= 0) break; since = e.counts <= dayKey() ? e.counts : e.date; left = paise(left - e.amount); }
  return since;
}

// What is still to pay for one booking or order (its bill has of: id or job: id). Money taken without saying what for pays the oldest bill first,
// so a booking never asks for money its customer has paid.
function dueFor(entries, id) {
  const bill = entries.find((e) => (e.of === id || e.job === id) && e.kind === "charge"), own = entries.filter((e) => e.who === bill?.who && FLOWS[e.kind]);
  if (!bill) return 0;
  const jobs = new Map(); // in the order of their first bill
  let loose = 0;
  for (const e of [...own].sort((a, b) => a.date.localeCompare(b.date))) {
    const job = e.of && e.kind !== "charge" ? own.find((x) => x.id === e.of && x.kind === "charge")?.id ?? e.of : e.job ?? e.of ?? (e.kind === "charge" ? e.id : null);
    if (job) jobs.set(job, (jobs.get(job) ?? 0) + FLOWS[e.kind] * e.amount); else loose -= FLOWS[e.kind] * e.amount;
  }
  for (const [job, left] of jobs) if (left < 0) { loose -= left; jobs.set(job, 0); } // too much on one pays for the others
  for (const [job, left] of jobs) { const pays = Math.min(Math.max(loose, 0), left); loose -= pays; if (job === id) return paise(left - pays); }
  return 0;
}

// ---- everyone. One person's advance never lowers what another one owes: these are lists, not one sum. ----
// A grower holding an advance is no customer who owes, so the kinds of a person's entries say which list they can be on.
const OWED_BY_ME = ["earned", "earnedLess", "paidOut", "returned"];
function everyone(entries) {
  return [...new Set(entries.map((e) => e.who).filter((w) => w != null))].map((who) => {
    const kinds = entries.filter((e) => e.who === who && FLOWS[e.kind]).map((e) => OWED_BY_ME.includes(e.kind)), now = balance(entries, who);
    return { who, amount: Math.abs(now), since: owedSince(entries, who), due: now > 0 ? kinds.includes(false) : kinds.includes(true), way: Math.sign(now) };
  }).filter((p) => p.amount > 0).sort((a, b) => (a.since < b.since ? -1 : a.since > b.since ? 1 : b.amount - a.amount));
}
const list = (entries, due, way) => everyone(entries).filter((p) => p.due === due && p.way === way).map(({ who, amount, since }) => ({ who, amount, since }));
function whoOwes(entries) { return list(entries, true, 1); }
function iOwe(entries) { return list(entries, true, -1); }
function say(entries, who) {
  const amount = balance(entries, who), kinds = entries.filter((e) => e.who === who && FLOWS[e.kind]).map((e) => OWED_BY_ME.includes(e.kind));
  const text = amount === 0 ? "settled" : amount > 0 ? (kinds.includes(false) ? "owes you" : "has your advance") : kinds.includes(true) ? "you owe" : "paid ahead";
  return { text, amount: Math.abs(amount) };
}
function ahead(entries) { return [...list(entries, false, -1), ...list(entries, false, 1)]; }

function settle(entries, who, date = dayKey()) {
  const held = depositHeld(entries, who), used = Math.min(held, Math.max(0, balance(entries, who)));
  return [["depositUsed", used], ["depositBack", paise(held - used)]].filter(([, amount]) => amount > 0).map(([kind, amount]) => ({ who, date, kind, amount }));
}
function bill(entries, who, key) {
  const own = entries.filter((e) => e.who === who && e.kind in FLOWS).sort((a, b) => a.date.localeCompare(b.date)), at = (e) => e.date.slice(0, 7);
  const before = balance(own.filter((e) => at(e) < key), who), rows = own.filter((e) => at(e) === key);
  let open = paise(before + balance(rows, who));
  const later = [];
  for (const e of own.filter((x) => at(x) > key && FLOWS[x.kind] < 0)) { // the oldest bill is paid first, so no more of it than this bill still needs
    const amount = Math.min(e.amount, open);
    if (amount > 0) { later.push({ ...e, amount }); open = paise(open - amount); }
  }
  return { before, rows, later, left: open };
}

// ---- one month, "2026-12". Profit is what was earned, paid or not. A deposit or an advance is never in it. ----
// `counts` on a bill is the day it belongs to when it was written on another: a wedding in February booked in December is earned in February,
// and what was spent on it (a "cost" with the same of or job) counts there too. Cash counts on the day it moved.
function month(entries, key) {
  const days = new Map(entries.filter((e) => e.counts).flatMap((e) => [e.of, e.job].filter(Boolean).map((id) => [id, e.counts])));
  const add = (when, kinds) => total(entries.filter((e) => kinds.includes(e.kind) && when(e).startsWith(key)), (e) => e.amount);
  const sum = (...kinds) => add((e) => e.counts ?? days.get(e.of) ?? days.get(e.job) ?? e.date, kinds), cash = (...kinds) => add((e) => e.date, kinds);
  const billed = paise(sum("charge") - sum("less")), costs = paise(sum("cost", "earned") - sum("earnedLess"));
  return { billed, costs, profit: paise(billed - costs), cashIn: cash("paid", "deposit", "returned"), cashOut: cash("gaveBack", "paidOut", "depositBack", "cost") };
}

// ---- rent by the day: one charge for each month it touches, so every month gets its own days ----
function piecesOut(moves, day = dayKey()) {
  return moves.reduce((sum, m) => (m.date <= day ? sum + m.qty : sum), 0);
}
function outSince(moves, day = dayKey()) {
  let out = 0, since = null;
  for (const date of [...new Set(moves.map((m) => m.date))].filter((d) => d <= day).sort()) {
    const now = piecesOut(moves, date);
    if (now <= 0) since = null; else if (out <= 0) since = date;
    out = now;
  }
  return since;
}
function rentCharges({ id, who, moves, rates, today = dayKey() }) {
  const first = moves.map((m) => m.date).sort()[0], byDate = [...rates].sort((a, b) => (a.from < b.from ? 1 : -1)), months = {};
  for (let day = first; day && day < today; day = addDays(day, 1)) {
    const out = piecesOut(moves, day);
    if (out <= 0) continue;
    const m = (months[day.slice(0, 7)] ??= { date: day, amount: 0, byDay: [] }), amount = out * (byDate.find((r) => r.from <= day) ?? byDate.at(-1)).perDay;
    m.amount += amount; m.byDay.push({ date: day, amount });
  }
  return Object.entries(months).map(([key, m]) => ({ id: `${id}:${key}`, who, date: m.date, kind: "charge", amount: paise(m.amount), days: m.byDay.length, byDay: m.byDay, rent: id }));
}

// ---- staff: one "earned" for each month since they started, the running month too ----
const rateOn = (rates, day = dayKey()) => { const all = [...(rates ?? [])].sort((a, b) => (a.from < b.from ? 1 : -1)); return all.find((r) => r.from <= day) ?? all.at(-1); };
const newRate = (rates, rate) => [...(rates ?? []).filter((r) => r.from !== rate.from), rate].sort((a, b) => (a.from < b.from ? -1 : 1));

function payCharges({ id, who, terms, work = [], until, today = dayKey() }) {
  const byDate = [...terms].sort((a, b) => (a.from < b.from ? 1 : -1)), on = (day) => rateOn(terms, day);
  const end = until && until < today ? until : today, pay = [];
  for (let first = `${byDate.at(-1).from.slice(0, 7)}-01`; first <= end; first = `${addDays(first, 31).slice(0, 7)}-01`) {
    const month = first.slice(0, 7), last = addDays(`${addDays(first, 31).slice(0, 7)}-01`, -1), date = last < end ? last : end;
    const share = total(work.filter((w) => w.date.startsWith(month) && w.date <= today), (w) => { const t = on(w.date); return ((w.amount ?? 0) * (t.percent ?? 0)) / 100 + (w.days ?? 0) * (t.perDay ?? 0) + (w.pieces ?? 0) * (t.perPiece ?? 0); }), salary = on(date).salary ?? 0;
    if (salary + share > 0) pay.push({ id: `${id}:${month}`, who, date, kind: "earned", amount: paise(salary + share), salary, share, pay: id });
  }
  return pay;
}

// ---- things that are counted, worked out from their moves ----
function countAt(moves, place, item, day = "9999") {
  return total(moves.filter((m) => m.item === item && m.date <= day), (m) => (m.to === place ? m.qty : 0) - (m.from === place ? m.qty : 0));
}
function countSince(moves, place, item) {
  return outSince(moves.filter((m) => m.item === item && (m.to === place) !== (m.from === place)).map((m) => ({ date: m.date, qty: m.to === place ? m.qty : -m.qty })), "9999");
}
// Every later day is looked at too: a move written down late must not leave less than nothing on the days after it.
function tooMany(moves, move) {
  if (!Number.isFinite(move.qty) || move.qty <= 0) return "Type how many.";
  if (move.from != null && move.from === move.to) return "Choose two different places.";
  const old = moves.find((m) => m.id === move.id), others = moves.filter((m) => m !== old), after = [...others, move];
  for (const [place, item] of [[move.from, move.item], [old?.to, old?.item]]) {
    if (place == null) continue;
    for (const date of [...new Set(after.map((m) => m.date))].sort()) {
      if (countAt(after, place, item, date) >= 0) continue;
      return place === move.from && item === move.item ? `Only ${Math.max(0, countAt(others, place, item, date))} are there on ${day(date)}.` : `That can't change now: some of them have left again by ${day(date)}.`;
    }
  }
  return "";
}

// ---- what people type, and what the page shows ----
// "1,500", "₹1500", "1500/-" and "1500.00" are 1500. Anything else is null, and so is an empty box: never read it as 0.
function parseAmount(text) {
  const plain = String(text).replace(/[₹,\s]|\/-\s*$/g, "");
  return /^\d+(\.\d{1,2})?$/.test(plain) ? Number(plain) : null;
}
function day(key) {
  return new Date(`${key}T12:00`).toLocaleDateString("en-GB", { day: "numeric", month: "short", ...(key.slice(0, 4) !== dayKey().slice(0, 4) && { year: "numeric" }) });
}
function rupees(n) {
  return `${n < 0 ? "-" : ""}₹${Math.abs(n).toLocaleString("en-IN", { minimumFractionDigits: n % 1 ? 2 : 0, maximumFractionDigits: 2 })}`;
}

// ---- before saving. For an edit, pass the entry with its old id: the old one is left out of the sum. ----
// Paying too much is not a problem but a question: ask "₹500 more than they owe. Keep it as paid ahead?" and save it.
function problem(entries, entry, today = dayKey()) {
  if (!(entry.kind in FLOWS) && !(entry.kind in DEPOSITS) && entry.kind !== "cost") return `Unknown kind of entry: ${entry.kind}`;
  if (!Number.isFinite(entry.amount) || entry.amount <= 0) return "Type the amount in rupees.";
  if (!/^\d{4}-\d\d-\d\d$/.test(entry.date ?? "")) return "Choose the date.";
  if (entry.date > today) return "The date is still to come. Choose today or earlier.";
  if (entry.kind !== "cost" && entry.who == null) return "Choose who it is for.";
  const others = entries.filter((e) => e.id !== entry.id);
  if (entry.kind in DEPOSITS && depositHeld([...others, entry], entry.who) < 0) return `Only ${rupees(Math.max(0, depositHeld(others, entry.who)))} of the deposit is left.`;
  if (entry.kind === "depositUsed" && entry.amount > balance(others, entry.who)) return `They owe ${rupees(Math.max(0, balance(others, entry.who)))}. Keep at most that from the deposit, and give the rest back.`;
  return "";
}

return { dayKey, day, addDays, daysBetween, balance, dueFor, depositHeld, settle, bill, owedSince, whoOwes, iOwe, ahead, month, piecesOut, outSince, rentCharges, rateOn, newRate, payCharges, countAt, countSince, tooMany, say, parseAmount, rupees, problem };
})();

globalThis.Money = Money; // for a test, whichever kind of module the project uses
if (typeof module !== "undefined") module.exports = Money;

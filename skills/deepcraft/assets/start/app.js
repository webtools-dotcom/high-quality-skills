"use strict"; // keep it first: without it a change to store.get() is lost without an error
// Plain scripts, no import or export: the browser blocks those in a page opened from a file.

// ---- what is stored. Everything else is worked out when it is shown ----
const empty = () => ({ sample: false, people: [], entries: [] });

function sampleBook() {
  const ago = (n) => Money.addDays(Money.dayKey(), -n);
  return {
    sample: true,
    people: [
      { id: "s-p1", name: "Meenakshi Stores", phone: "9800000001" },
      { id: "s-p2", name: "Farhan Qureshi", phone: "9800000002" },
      { id: "s-p3", name: "Lata Deshpande", phone: "" },
    ],
    entries: [
      { id: "s-e1", who: "s-p1", date: ago(16), kind: "charge", amount: 2400, note: "Delivery" },
      { id: "s-e2", who: "s-p1", date: ago(9), kind: "paid", amount: 1000, mode: "upi" },
      { id: "s-e3", who: "s-p2", date: ago(3), kind: "charge", amount: 650, note: "Repair" },
      { id: "s-e4", who: "s-p3", date: ago(1), kind: "charge", amount: 300, note: "Delivery" },
      { id: "s-e5", who: "s-p3", date: ago(1), kind: "paid", amount: 300, mode: "cash" },
      { id: "s-e6", date: ago(2), kind: "cost", amount: 480, note: "Diesel" },
    ],
  };
}

// What was saved, made safe to use. A record that can't be repaired is left out; the store then keeps a copy of the old text.
function clean(data, { first }) {
  if (!data) return first ? sampleBook() : empty();
  const list = (value) => (Array.isArray(value) ? value : []);
  return {
    sample: data.sample === true,
    people: list(data.people).filter((p) => p?.id && typeof p.name === "string"),
    entries: list(data.entries).filter((e) => e?.id && Number.isFinite(e.amount) && /^\d{4}-\d\d-\d\d$/.test(e.date)),
  };
}

// ---- small helpers ----
const days = (n) => (n <= 0 ? "since today" : n === 1 ? "since yesterday" : `${n} days`);
const nameOf = (id) => store.get().people.find((p) => p.id === id)?.name ?? "";
const KINDS = { charge: "Given", paid: "Paid", cost: "Bought", less: "Taken off", gaveBack: "Given back" }; // how each kind is called on screen

// ---- the views. A button says what it does with data-form, data-page, data-tab or data-do: the list is at the top of screen.js ----
function todayView(s) {
  const owing = Money.whoOwes(s.entries), sum = owing.reduce((a, o) => a + o.amount, 0), today = Money.dayKey();
  const most = Math.max(...owing.map((o) => o.amount), 1), m = Money.month(s.entries, today.slice(0, 7));
  return {
    answer: `<p>Customers owe you</p><p class="big">${Money.rupees(sum)}</p>
      <p class="why">${owing.length ? `${esc(nameOf(owing[0].who))} has waited longest, ${days(Money.daysBetween(owing[0].since, today))}.` : "Everybody has paid."}</p>
      <div class="actions"><button class="main" data-form="give">Write a sale</button><button data-form="take">Take money</button></div>`,
    view: `<section class="wide"><h2>Ask these first</h2>${owing.length ? `<ul class="rows">${owing.map((o) => `
      <li style="--part: ${o.amount / most}"><button class="open" data-page="person" data-id="${esc(o.who)}"><b>${esc(nameOf(o.who))}</b><small>${days(Money.daysBetween(o.since, today))}</small></button>
      <strong>${Money.rupees(o.amount)}</strong><button data-form="take" data-id="${esc(o.who)}">Take</button></li>`).join("")}</ul>` : `<p class="empty">Nobody owes you anything. A sale that isn't paid shows up here.</p>`}</section>
      <section class="aside"><h2>This month</h2><dl class="facts"><div><dt>Earned</dt><dd>${Money.rupees(m.profit)}</dd></div><div><dt>Costs</dt><dd>${Money.rupees(m.costs)}</dd></div></dl></section>`,
  };
}

function peopleView(s) {
  const people = [...s.people].sort((a, b) => a.name.localeCompare(b.name));
  return {
    answer: `<h1>Customers</h1><div class="actions"><button class="main" data-form="addPerson">Add a customer</button></div>`,
    view: `<section class="wide">${people.length > 6 ? `<label>Find a customer<input type="search" id="find"></label>` : ""}${people.length ? `<ul class="rows">${people.map((p) => {
      const b = Money.say(s.entries, p.id);
      return `<li><button class="open" data-page="person" data-id="${esc(p.id)}"><b>${esc(p.name)}</b><small>${esc(p.phone)}</small></button><span>${b.amount ? `<strong>${Money.rupees(b.amount)}</strong> ${b.text}` : "settled"}</span></li>`;
    }).join("")}</ul>` : `<p class="empty">No customers yet. Add the first one, then write their sale.</p>`}</section>`,
  };
}

// The account as a message: every line of it, so nobody has to ask what the amount is made of.
function accountText(s, p) {
  const own = s.entries.filter((e) => e.who === p.id).sort((a, b) => a.date.localeCompare(b.date)), b = Money.say(s.entries, p.id);
  return [p.name, ...own.map((e) => `${Money.day(e.date)}  ${KINDS[e.kind]}${e.note ? `, ${e.note}` : ""}  ${Money.rupees(e.amount)}`), !b.amount ? "All settled" : `${{ "owes you": "Still to pay", "you owe": "I still owe you", "has your advance": "Advance you have", "paid ahead": "Paid ahead" }[b.text]}: ${Money.rupees(b.amount)}`].join("\n");
}

function personView(s, id) {
  const p = s.people.find((x) => x.id === id);
  if (!p) return null;
  const own = s.entries.filter((e) => e.who === p.id).sort((a, b) => a.date.localeCompare(b.date)), b = Money.say(s.entries, p.id);
  return {
    answer: `<button class="quiet" data-do="back">Back</button><h1>${esc(p.name)}</h1><p class="big">${Money.rupees(b.amount)}</p>
      <p class="why">${b.text}${b.amount ? `, since ${Money.day(Money.owedSince(s.entries, p.id))}` : ""}</p>
      <div class="actions"><button class="main" data-form="take" data-id="${esc(p.id)}">Take money</button><button data-form="give" data-id="${esc(p.id)}">Write a sale</button></div>`,
    view: `<section class="wide"><h2>All entries</h2>${own.length ? `<table class="ledger"><thead><tr><th>Day</th><th>What</th><th>Amount</th><th>Balance</th></tr></thead><tbody>${own.map((e, i) =>
      `<tr><td>${Money.day(e.date)}</td><td><button class="quiet" data-do="edit" data-id="${esc(e.id)}">${KINDS[e.kind]}${e.note ? `, ${esc(e.note)}` : ""}${e.mode ? `, ${e.mode === "upi" ? "UPI" : "cash"}` : ""}</button></td><td>${Money.rupees(e.amount)}</td><td>${Money.rupees(Money.balance(own.slice(0, i + 1), p.id))}</td></tr>`).join("")}</tbody></table>` : `<p class="empty">Nothing written yet.</p>`}
      <div class="actions"><button data-form="takeOff" data-id="${esc(p.id)}">Take something off</button><button data-form="giveBack" data-id="${esc(p.id)}">Give money back</button><button data-do="edit" data-id="${esc(p.id)}">Change name or phone</button>${own.length ? `<a class="button" href="${esc(whatsapp(p.phone, accountText(s, p)))}">Send the account on WhatsApp</a>` : ""}</div></section>`,
  };
}

function monthView(s) {
  const key = Money.dayKey().slice(0, 7), m = Money.month(s.entries, key), costs = s.entries.filter((e) => e.kind === "cost" && e.date.startsWith(key));
  const moved = s.entries.filter((e) => ["paid", "gaveBack"].includes(e.kind) && e.date.startsWith(key)).sort((a, b) => b.date.localeCompare(a.date)); // every payment is found here, also of somebody who owes nothing
  return {
    answer: `<p>Earned this month</p><p class="big">${Money.rupees(m.profit)}</p><p class="why">Sales of ${Money.rupees(m.billed)}, less ${Money.rupees(m.costs)} of costs. Sales count when written, not when paid.</p>
      <div class="actions"><button class="main" data-form="spend">Write a cost</button></div>`,
    view: `<section class="wide"><h2>Costs <span>${Money.rupees(m.costs)}</span></h2>${costs.length ? `<ul class="rows">${costs.map((e) => `<li><button class="open" data-do="edit" data-id="${esc(e.id)}"><b>${esc(e.note)}</b><small>${Money.day(e.date)}</small></button><strong>${Money.rupees(e.amount)}</strong></li>`).join("")}</ul>` : `<p class="empty">No costs written this month.</p>`}</section>
      <section class="wide"><h2>Money taken and given back <span>${Money.rupees(m.cashIn)}</span></h2>${moved.length ? `<ul class="rows">${moved.map((e) => `<li><button class="open" data-do="edit" data-id="${esc(e.id)}"><b>${esc(nameOf(e.who))}</b><small>${KINDS[e.kind]}, ${Money.day(e.date)}</small></button><strong>${Money.rupees(e.amount)}</strong></li>`).join("")}</ul>` : `<p class="empty">No money moved this month.</p>`}</section>`,
  };
}

// ---- the fields the forms share. `e` is the record that is being corrected, or {} for a new one ----
const who = (s, id) => `<label>Customer<select name="who" required>${options([...s.people].sort((a, b) => a.name.localeCompare(b.name)), id)}</select></label>`;
const amount = (e) => `<label>Amount<input name="amount" inputmode="decimal" required placeholder="₹" value="${e.amount ?? ""}"></label>`;
const date = (e) => `<label>Day<input name="date" type="date" value="${e.date ?? Money.dayKey()}" max="${Money.dayKey()}" required></label>`;
const what = (label, e) => `<label>${label}<input name="note" required value="${esc(e.note)}"></label>`;
const mode = (e) => `<fieldset class="chips"><label><input type="radio" name="mode" value="cash"${e.mode === "upi" ? "" : " checked"}>Cash</label><label><input type="radio" name="mode" value="upi"${e.mode === "upi" ? " checked" : ""}>UPI</label></fieldset>`;

// ---- one form for each thing the person writes down ----
const FORMS = {
  give: {
    title: "Write a sale", save: "Save sale", done: "Sale saved", kind: "charge",
    fields: (s, id, e) => (e.id ? who(s, id) : someone(s.people, id)) + what("What", e) + amount(e) + (e.id ? "" : `<label>Paid now (empty if nothing)<input name="paidNow" inputmode="decimal" placeholder="₹"></label>` + mode(e)) + date(e),
  },
  take: {
    title: "Take money", save: "Save payment", done: "Payment saved", kind: "paid",
    fields: (s, id, e) => who(s, id) + amount(e) + mode(e) + date(e),
    live: (s, f) => f.who && !f.id ? `${nameOf(f.who)}: ${Money.say(s.entries, f.who).text} ${Money.rupees(Money.say(s.entries, f.who).amount)}` : "",
  },
  giveBack: { title: "Give money back", done: "Money given back", kind: "gaveBack", fields: (s, id, e) => who(s, id) + amount(e) + mode(e) + date(e) },
  takeOff: { title: "Take something off", done: "Taken off", kind: "less", fields: (s, id, e) => who(s, id) + what("Why (came back, discount)", e) + amount(e) + date(e) },
  spend: { title: "Write a cost", save: "Save cost", done: "Cost saved", kind: "cost", fields: (s, id, e) => what("What for", e) + amount(e) + date(e) },
  // Anything that isn't money: say the list, and make the record.
  addPerson: {
    title: "Add a customer", save: "Save customer", done: "Customer saved", list: "people",
    fields: (s, id, e) => `<label>Name<input name="name" required value="${esc(e.name)}"></label><label>Phone (if you have it)<input name="phone" type="tel" value="${esc(e.phone)}"></label>`,
    make: (s, f, old) => {
      const name = f.name.trim();
      if (!name) return "Write the name.";
      if (s.people.some((p) => p !== old && p.name.toLowerCase() === name.toLowerCase())) return `${name} is in the book already.`;
      return { name, phone: f.phone.trim() };
    },
  },
};

// ---- own jobs, for a button that isn't a form: DO.deliver = (s, id) => { … }; `s` is a copy you may change, and it is saved ----
const DO = {};

const TABS = { today: todayView, people: peopleView, month: monthView };
const PAGES = { person: personView };
const store = startScreen({ key: "khata.v1", empty, sampleBook, clean, TABS, PAGES, FORMS, DO });

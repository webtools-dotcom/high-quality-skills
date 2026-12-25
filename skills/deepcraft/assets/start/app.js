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

const store = createStore({ key: "khata.v1", clean, draw, tell });

// ---- small helpers ----
const $ = (selector) => document.querySelector(selector);
const esc = (text) => String(text ?? "").replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`); // around every word a person typed
const newId = () => crypto.randomUUID?.() ?? `${Date.now()}-${Math.random()}`;
const days = (n) => (n <= 0 ? "since today" : n === 1 ? "since yesterday" : `${n} days`);
const nameOf = (id) => store.get().people.find((p) => p.id === id)?.name ?? "";
const KINDS = { charge: "Given", paid: "Paid", cost: "Bought", less: "Taken off", gaveBack: "Given back" }; // how each kind is called on screen

// ---- the page ----
let tab = "today", person = null, note = "";

function draw() {
  const s = store.get(), views = { today: todayView, people: peopleView, month: monthView };
  const { answer, view } = person ? personView(s) : views[tab](s);
  $("#answer").innerHTML = answer;
  $("#view").innerHTML = view;
  $("#sample").hidden = !s.sample;
  document.querySelectorAll("[data-tab]").forEach((b) => (b.dataset.tab === tab ? b.setAttribute("aria-current", "page") : b.removeAttribute("aria-current")));
  const text = note || store.undoLabel();
  $("#bar").innerHTML = text ? `<span>${esc(text)}</span>${note ? `<button data-do="hide">Close</button>` : `<button data-do="undo">Undo</button>`}` : "";
}

function tell(message) { note = message; draw(); }

function todayView(s) {
  const owing = Money.whoOwes(s.entries), sum = owing.reduce((a, o) => a + o.amount, 0), today = Money.dayKey();
  const most = Math.max(...owing.map((o) => o.amount), 1), m = Money.month(s.entries, today.slice(0, 7));
  return {
    answer: `<p>Customers owe you</p><p class="big">${Money.rupees(sum)}</p>
      <p class="why">${owing.length ? `${esc(nameOf(owing[0].who))} has waited longest, ${days(Money.daysBetween(owing[0].since, today))}.` : "Everybody has paid."}</p>
      <div class="actions"><button class="main" data-do="give">Write a sale</button><button data-do="take">Take money</button></div>`,
    view: `<section class="wide"><h2>Ask these first</h2>${owing.length ? `<ul class="rows">${owing.map((o) => `
      <li style="--part: ${o.amount / most}"><button class="open" data-do="open" data-id="${esc(o.who)}"><b>${esc(nameOf(o.who))}</b><small>${days(Money.daysBetween(o.since, today))}</small></button>
      <strong>${Money.rupees(o.amount)}</strong><button data-do="take" data-id="${esc(o.who)}">Take</button></li>`).join("")}</ul>` : `<p class="empty">Nobody owes you anything. A sale that isn't paid shows up here.</p>`}</section>
      <section class="aside"><h2>This month</h2><dl class="facts"><div><dt>Earned</dt><dd>${Money.rupees(m.profit)}</dd></div><div><dt>Costs</dt><dd>${Money.rupees(m.costs)}</dd></div></dl></section>`,
  };
}

function peopleView(s) {
  const people = [...s.people].sort((a, b) => a.name.localeCompare(b.name));
  return {
    answer: `<h1>Customers</h1><div class="actions"><button class="main" data-do="addPerson">Add a customer</button></div>`,
    view: `<section class="wide">${people.length > 6 ? `<label>Find a customer<input type="search" id="find"></label>` : ""}${people.length ? `<ul class="rows">${people.map((p) => {
      const b = Money.say(s.entries, p.id);
      return `<li><button class="open" data-do="open" data-id="${esc(p.id)}"><b>${esc(p.name)}</b><small>${esc(p.phone)}</small></button><span>${b.amount ? `<strong>${Money.rupees(b.amount)}</strong> ${b.text}` : "settled"}</span></li>`;
    }).join("")}</ul>` : `<p class="empty">No customers yet. Add the first one, then write their sale.</p>`}</section>`,
  };
}

function personView(s) {
  const p = s.people.find((x) => x.id === person);
  if (!p) { person = null; return peopleView(s); }
  const own = s.entries.filter((e) => e.who === p.id).sort((a, b) => a.date.localeCompare(b.date)), b = Money.say(s.entries, p.id);
  return {
    answer: `<button class="quiet" data-do="back">Back</button><h1>${esc(p.name)}</h1><p class="big">${Money.rupees(b.amount)}</p>
      <p class="why">${b.text}${b.amount ? `, since ${Money.day(Money.owedSince(s.entries, p.id))}` : ""}</p>
      <div class="actions"><button class="main" data-do="take" data-id="${esc(p.id)}">Take money</button><button data-do="give" data-id="${esc(p.id)}">Write a sale</button></div>`,
    view: `<section class="wide"><h2>All entries</h2>${own.length ? `<table class="ledger"><thead><tr><th>Day</th><th>What</th><th>Amount</th><th>Balance</th></tr></thead><tbody>${own.map((e, i) =>
      `<tr><td>${Money.day(e.date)}</td><td><button class="quiet" data-do="edit" data-id="${esc(e.id)}">${KINDS[e.kind]}${e.note ? `, ${esc(e.note)}` : ""}${e.mode ? `, ${e.mode === "upi" ? "UPI" : "cash"}` : ""}</button></td><td>${Money.rupees(e.amount)}</td><td>${Money.rupees(Money.balance(own.slice(0, i + 1), p.id))}</td></tr>`).join("")}</tbody></table>` : `<p class="empty">Nothing written yet.</p>`}
      <div class="actions"><button data-do="takeOff" data-id="${esc(p.id)}">Take something off</button><button data-do="giveBack" data-id="${esc(p.id)}">Give money back</button></div></section>`,
  };
}

function monthView(s) {
  const key = Money.dayKey().slice(0, 7), m = Money.month(s.entries, key), costs = s.entries.filter((e) => e.kind === "cost" && e.date.startsWith(key));
  return {
    answer: `<p>Earned this month</p><p class="big">${Money.rupees(m.profit)}</p><p class="why">Sales of ${Money.rupees(m.billed)}, less ${Money.rupees(m.costs)} of costs. Sales count when written, not when paid.</p>
      <div class="actions"><button class="main" data-do="spend">Write a cost</button></div>`,
    view: `<section class="wide"><h2>Costs <span>${Money.rupees(m.costs)}</span></h2>${costs.length ? `<ul class="rows">${costs.map((e) => `<li><button class="open" data-do="edit" data-id="${esc(e.id)}"><b>${esc(e.note)}</b><small>${Money.day(e.date)}</small></button><strong>${Money.rupees(e.amount)}</strong></li>`).join("")}</ul>` : `<p class="empty">No costs written this month.</p>`}</section>`,
  };
}

// ---- forms: one dialog, filled for each job. `e` is the entry that is being corrected, or {} for a new one ----
const who = (id) => `<label>Customer<select name="who" required><option value="">Choose</option>${[...store.get().people].sort((a, b) => a.name.localeCompare(b.name)).map((p) => `<option value="${esc(p.id)}"${p.id === id ? " selected" : ""}>${esc(p.name)}</option>`).join("")}</select></label>`;
const amount = (e) => `<label>Amount<input name="amount" inputmode="decimal" required placeholder="₹" value="${e.amount ?? ""}"></label>`;
const date = (e) => `<label>Day<input name="date" type="date" value="${e.date ?? Money.dayKey()}" max="${Money.dayKey()}" required></label>`;
const what = (label, e) => `<label>${label}<input name="note" required value="${esc(e.note)}"></label>`;
const mode = (e) => `<fieldset class="chips"><label><input type="radio" name="mode" value="cash"${e.mode === "upi" ? "" : " checked"}>Cash</label><label><input type="radio" name="mode" value="upi"${e.mode === "upi" ? " checked" : ""}>UPI</label></fieldset>`;

const FORMS = {
  give: {
    title: "Write a sale", save: "Save sale",
    fields: (id, e) => who(id) + what("What", e) + amount(e) + (e.id ? "" : `<label>Paid now (empty if nothing)<input name="paidNow" inputmode="decimal" placeholder="₹"></label>` + mode(e)) + date(e),
    run: (f) => saveEntry("charge", f, "Sale saved"),
  },
  take: { title: "Take money", save: "Save payment", fields: (id, e) => who(id) + amount(e) + mode(e) + date(e), run: (f) => saveEntry("paid", f, "Payment saved") },
  giveBack: { title: "Give money back", save: "Save", fields: (id, e) => who(id) + amount(e) + mode(e) + date(e), run: (f) => saveEntry("gaveBack", f, "Money given back") },
  takeOff: { title: "Take something off", save: "Save", fields: (id, e) => who(id) + what("Why (came back, discount)", e) + amount(e) + date(e), run: (f) => saveEntry("less", f, "Taken off") },
  spend: { title: "Write a cost", save: "Save cost", fields: (id, e) => what("What for", e) + amount(e) + date(e), run: (f) => saveEntry("cost", f, "Cost saved") },
  addPerson: {
    title: "Add a customer", save: "Save customer",
    fields: () => `<label>Name<input name="name" required></label><label>Phone (if you have it)<input name="phone" type="tel"></label>`,
    run: (f) => store.change((s) => {
      const name = f.name.trim();
      if (!name) return { refuse: "Write the name." };
      if (s.people.some((p) => p.name.toLowerCase() === name.toLowerCase())) return { refuse: `${name} is in the book already.` };
      s.people.push({ id: newId(), name, phone: f.phone.trim() });
    }, "Customer saved"),
  },
};

// Saves a new entry, or the corrected one under its old id. Returns "" when it is saved, or the sentence to show in the form.
function saveEntry(kind, f, label) {
  kind = store.get().entries.find((e) => e.id === f.id)?.kind ?? kind; // a correction never turns a wage into a sale
  const entry = { id: f.id || newId(), date: f.date, kind, amount: Money.parseAmount(f.amount) }, entries = [entry];
  if (f.who) entry.who = f.who;
  if (f.note) entry.note = f.note.trim();
  if (f.mode && kind !== "charge") entry.mode = f.mode;
  if (f.paidNow?.trim()) entries.push({ id: newId(), of: entry.id, date: f.date, kind: "paid", amount: Money.parseAmount(f.paidNow), who: f.who, mode: f.mode });
  return store.change((s) => {
    for (const e of entries) {
      const refuse = Money.problem(s.entries, e, Money.dayKey());
      if (refuse) return { refuse };
      const at = s.entries.findIndex((old) => old.id === e.id);
      if (at < 0) s.entries.push(e); else s.entries[at] = { ...s.entries[at], ...e };
    }
    s.entries.forEach((e) => { if (e.of === entry.id) e.who = entry.who; }); // what was paid with a sale stays with it (of: the id of that sale)
  }, label);
}

function openForm(name, id, entry = {}) {
  const form = FORMS[name];
  $("#sheet").innerHTML = `<form data-form="${name}"><header><h2>${entry.id ? "Correct it" : form.title}</h2><button type="button" class="quiet" data-do="close">Close</button></header>
    <input type="hidden" name="id" value="${esc(entry.id)}">${form.fields(id, entry)}<p class="error" role="alert"></p>
    <footer>${entry.id ? `<button type="button" data-do="remove" data-id="${esc(entry.id)}">Delete</button>` : ""}<button class="main">${form.save}</button></footer></form>`;
  $("#sheet").showModal();
}

// ---- what every button does ----
const DO = {
  give: (id) => openForm("give", id),
  take: (id) => openForm("take", id),
  giveBack: (id) => openForm("giveBack", id),
  takeOff: (id) => openForm("takeOff", id),
  spend: () => openForm("spend"),
  addPerson: () => openForm("addPerson"),
  edit: (id) => { // anything written can be put right, also weeks later
    const e = store.get().entries.find((x) => x.id === id);
    if (e) openForm({ charge: "give", paid: "take", cost: "spend", less: "takeOff", gaveBack: "giveBack" }[e.kind], e.who, e); // every kind you add needs its form here
  },
  remove: (id) => {
    $("#sheet").close();
    store.change((s) => { s.entries = s.entries.filter((e) => e.id !== id && e.of !== id); }, "Entry deleted"); // a deleted sale takes the money paid with it along
  },
  open: (id) => { person = id; draw(); scrollTo(0, 0); },
  back: () => { person = null; draw(); },
  close: () => $("#sheet").close(),
  hide: () => { note = ""; draw(); },
  undo: () => store.undo(),
  clear: () => {
    const own = store.added();
    if (own && !confirm(`This also removes the ${own} records you added yourself. Clear everything?`)) return;
    person = null; 
    store.change((s) => { Object.keys(s).forEach((k) => delete s[k]); Object.assign(s, empty()); }, "Sample book cleared");
  },
};

document.addEventListener("click", (event) => {
  const button = event.target.closest("[data-do], [data-tab]");
  if (!button) return;
  // No "if (DO[…])" around the call: a button without a job has to show up as an error, not stay silent.
  if (button.dataset.tab) { tab = button.dataset.tab; person = null; draw(); scrollTo(0, 0); } else DO[button.dataset.do](button.dataset.id);
});

document.addEventListener("submit", (event) => {
  event.preventDefault();
  const problem = FORMS[event.target.dataset.form].run(Object.fromEntries(new FormData(event.target)));
  if (problem) event.target.querySelector(".error").textContent = problem; else { note = ""; $("#sheet").close(); draw(); }
});

document.addEventListener("input", (event) => {
  if (event.target.id !== "find") return;
  const words = event.target.value.trim().toLowerCase();
  document.querySelectorAll("#view .rows > li").forEach((li) => { li.hidden = !li.textContent.toLowerCase().includes(words); });
});

keepAbove($("#bar"));

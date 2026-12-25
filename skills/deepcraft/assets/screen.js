"use strict";
// screen.js: the wiring of the app, ready made. Buttons, forms, saving, correcting, deleting, tabs, Undo and the sample book work by
// themselves; app.js only says what is on the screen and what a form asks. Load it after store.js and money.js, and leave it as it is.
//
//   const store = startScreen({ key: "khata.v1", empty, sampleBook, clean, TABS, PAGES, FORMS, DO });    // the last line of app.js
//
// Buttons, written in the HTML of a view. No onclick and no addEventListener anywhere:
//   data-tab="month"                    shows TABS.month
//   data-page="person" data-id="…"      opens PAGES.person for that one record; data-do="back" leaves it
//   data-form="take" data-id="…"        opens FORMS.take, the id goes to its fields(id)
//   data-do="edit" data-id="…"          opens the form that made that record, filled in. Works for every record in every list
//   data-do="remove" data-id="…"        deletes a record and the money written with it. A record that others still use stays, and it says so
//   data-do="callOff" data-id="…"       a booking or order that doesn't happen: gives it off: "2026-12-25" (today) and takes its bill away. What was
//                                       paid stays, shown as paid ahead, until you give it back (a form of kind "gaveBack"). Leave records with
//                                       .off out of what is free, due and to do, and show them as called off
//   data-do="deliver" data-id="…"       does your own DO.deliver, only for what isn't a form: one tap that changes something
//
// `s` is everything that is stored, and it always comes first. In make, run and DO it is a copy: change it right there (s.stays.push(…)).
// It is saved when the function ends. Return a sentence instead, and nothing is changed and the person reads the sentence.
//
// TABS.month = (s) => ({ answer, view })             two pieces of HTML: the head, and the page under it
// PAGES.person = (s, id) => ({ answer, view })       the same for one record; return null when it is gone
// DO.deliver = (s, id) => { s.orders.find((o) => o.id === id).delivered = Money.dayKey(); }
// FORMS.take = {
//   title, save, done,                               the words on top, on the button, and beside Undo
//   list: "people",                                  where its records go: a list in empty(). Left out: "entries"
//   kind: "paid",                                    for money: the kind of the entry. Amount, day, note, cash or UPI are then read and checked by themselves
//   fields: (s, id, e) => "<label>…</label>",        e is the record being corrected, {} for a new one: put value="${esc(e.name)}" in every field
//   make: (s, f, old) => ({ name: f.name.trim() }),  f is what was typed in; give back the record without id, or a sentence that says what is wrong.
//                                                    old is the record being corrected, if there is one. Needed for every form without a kind.
//                                                    f.forId is the data-id of the button that opened the form: the stay an extra belongs to
//   also: (s, f, record) => [{ kind: "charge", who: record.who, date: record.date, amount: 1700 }],
//                                                    money that belongs to this record, such as the bill of a booking. A correction writes it again
//   live: (s, f) => "4 left on these days, 1,200 in all",   shown in the form while the person types
//   run: (s, f) => { … },                            instead of all that, when one form changes several records. f.id is the data-id of its button
// };
// Also ready to use: esc(text) around every word a person typed, options(s.people, id) for the inside of a <select>, newId(), openForm(name, id).
// A number a person typed is Money.parseAmount(f.grams), never parseFloat: that turns "10,000" into 10.
// (Written as window.… = so that an app with its own esc or $ doesn't crash.)
window.esc = (text) => String(text ?? "").replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
window.newId = () => crypto.randomUUID?.() ?? `${Date.now()}-${Math.random()}`;

window.options = (records, chosen, name = (r) => r.name) => `<option value="">Choose</option>${records.map((r) => `<option value="${esc(r.id)}"${r.id === chosen ? " selected" : ""}>${esc(name(r))}</option>`).join("")}`;

window.startScreen = ({ key, empty, sampleBook = empty, clean, TABS, PAGES = {}, FORMS = {}, DO = {} }) => {
  const el = (id) => document.getElementById(id), sheet = el("sheet");
  let tab = Object.keys(TABS)[0], page = null, note = "";

  const invented = Object.entries(empty()).filter(([, v]) => Array.isArray(v) && v.some((r) => r?.id)).map(([k]) => k);
  if (invented.length && empty !== sampleBook) throw new Error(`empty() has records in ${invented.join(", ")}. It is the empty book after "Clear": put invented people and entries in sampleBook(), with sample: true`);

  // A name that leads nowhere has to show up as an error, never as a button that stays silent.
  const need = (map, mapName, name) => map[name] ?? (() => { throw new Error(`${mapName}.${name} is asked for on the page, but app.js has no such name. There are: ${Object.keys(map).join(", ")}`); })();
  const find = (s, id) => {
    for (const [list, records] of Object.entries(s)) {
      const record = Array.isArray(records) && records.find((r) => r?.id === id);
      if (record) return { list, record };
    }
    return null;
  };
  const listOf = (form) => form.list ?? "entries";

  function draw() {
    const s = store.get();
    let shown = page && need(PAGES, "PAGES", page.name)(s, page.id);
    if (!shown) { page = null; shown = need(TABS, "TABS", tab)(s); }
    el("answer").innerHTML = shown.answer ?? "";
    el("view").innerHTML = shown.view ?? "";
    if (el("sample")) el("sample").hidden = !s.sample;
    document.querySelectorAll("[data-tab]").forEach((b) => (b.dataset.tab === tab ? b.setAttribute("aria-current", "page") : b.removeAttribute("aria-current")));
    const text = note || store.undoLabel();
    el("bar").innerHTML = text ? `<span>${esc(text)}</span>${note ? `<button data-do="hide">Close</button>` : `<button data-do="undo">Undo</button>`}` : "";
  }
  const tell = (message) => { note = message; draw(); };
  const store = createStore({ key, clean, draw, tell });

  function openForm(name, id, record = {}) {
    const form = need(FORMS, "FORMS", name);
    sheet.innerHTML = `<form data-saves="${esc(name)}"><header><h2>${record.id ? "Correct it" : form.title}</h2><button type="button" class="quiet" data-do="close">Close</button></header>
      <input type="hidden" name="id" value="${esc(record.id ?? (form.run ? id : ""))}"><input type="hidden" name="forId" value="${esc(id)}">${form.fields(store.get(), id, record)}<p class="live" role="status"></p><p class="error" role="alert"></p>
      <footer>${record.id ? `<button type="button" data-do="remove" data-id="${esc(record.id)}">Delete</button>` : ""}<button class="main">${form.save ?? "Save"}</button></footer></form>`;
    if (!sheet.open) sheet.showModal();
    showLive();
  }
  window.openForm = openForm;

  const typed = () => Object.fromEntries(new FormData(sheet.querySelector("form")));
  function showLive() {
    const form = FORMS[sheet.querySelector("form")?.dataset.saves];
    if (form?.live) sheet.querySelector(".live").textContent = form.live(store.get(), typed()) || "";
  }

  function put(list, record) {
    const at = list.findIndex((r) => r.id === record.id);
    if (at < 0) list.push(record); else list[at] = { ...list[at], ...record };
  }

  const sentence = (said) => (typeof said === "string" && said ? { refuse: said } : said?.refuse ? said : undefined);

  // Returns "" when it is saved, or the sentence to show in the form.
  function save(name, f) {
    const form = FORMS[name], today = Money.dayKey();
    return store.change((s) => {
      if (form.run) return sentence(form.run(s, f));
      const old = f.id ? find(s, f.id)?.record : undefined, list = listOf(form);
      if (!Array.isArray(s[list])) throw new Error(`FORMS.${name} saves in "${list}", but empty() has no such list`);
      let made = {};
      if (form.kind) {
        made = { date: f.date || today, kind: old?.kind ?? form.kind, amount: Money.parseAmount(f.amount) };
        for (const k of ["who", "job", "mode"]) if (f[k]) made[k] = f[k];
        if (f.note !== undefined) made.note = f.note.trim();
        if (form.kind === "charge") delete made.mode;
      }
      if (form.make) {
        const more = form.make(s, f, old);
        if (typeof more === "string") return { refuse: more };
        if ((!more || more === s) && JSON.stringify(s) !== JSON.stringify(store.get())) return undefined; // it wrote the record into s itself, as run does
        if (!more || more === s) throw new Error(`FORMS.${name}.make has to return the record, or a sentence that says what is wrong`);
        made = { ...made, ...more };
      } else if (!form.kind) throw new Error(`FORMS.${name} needs kind (for money) or make (for any other record)`);
      const before = old?.who, record = { ...old, ...made, id: old?.id ?? newId() };
      if (list === "entries") {
        const refuse = Money.problem(s.entries, record, today);
        if (refuse) return { refuse };
      }
      put(s[list], record);

      // Written again on a correction: same id, and the same day when the form doesn't say another, or "since when" would jump to today.
      const written = s.entries?.filter((e) => e.of === record.id) ?? [];
      const extra = (record.off ? [] : form.also?.(s, f, record) ?? []).map((e) => {
        const at = written.findIndex((w) => w.kind === e.kind), was = at < 0 ? {} : written.splice(at, 1)[0];
        const day = record.date ?? was.date ?? today;
        return { date: day < today ? day : today, ...e, id: was.id ?? newId(), of: record.id };
      });
      if (form.kind && f.paidNow?.trim()) extra.push({ id: newId(), of: record.id, date: record.date, kind: "paid", amount: Money.parseAmount(f.paidNow), who: record.who, mode: f.mode });
      if (extra.length) s.entries = s.entries.filter((e) => e.of !== record.id || !extra.some((x) => x.kind === e.kind)); // the corrected bill takes the place of the old one
      for (const e of extra) {
        const refuse = Money.problem(s.entries, e, today);
        if (refuse) return { refuse };
        s.entries.push(e);
      }
      // Its money moves with it to another person. Only that person's: a saree a weaver made has the weaver's wage and the shop's bill.
      if (before && record.who !== before) s.entries?.forEach((e) => { if ((e.of === record.id || e.job === record.id) && e.who === before) e.who = record.who; });
    }, form.done ?? "Saved");
  }

  function remove(id) {
    sheet.close();
    const refused = store.change((s) => {
      const lists = Object.values(s).filter(Array.isArray);
      const users = lists.flat().filter((r) => r && r.id !== id && r.of !== id && Object.values(r).includes(id)).length;
      if (users) return { refuse: `This is still used in ${users} other ${users === 1 ? "record" : "records"}. Delete or change ${users === 1 ? "that one" : "those"} first.` };
      for (const [k, v] of Object.entries(s)) if (Array.isArray(v)) s[k] = v.filter((r) => r?.id !== id && r?.of !== id);
    }, "Deleted");
    if (refused) tell(refused);
  }

  const READY = {
    edit: (id) => {
      const at = find(store.get(), id);
      if (!at) throw new Error(`data-do="edit" got the id "${id}", and no record has it`);
      const parent = at.record.of && find(store.get(), at.record.of);
      if (parent && at.record.kind === "charge") return READY.edit(parent.record.id); // a bill is corrected in the booking it belongs to
      const fits = Object.entries(FORMS).filter(([, form]) => !form.run && listOf(form) === at.list);
      const name = (fits.find(([, form]) => form.kind && form.kind === at.record.kind) ?? fits.find(([, form]) => !form.kind))?.[0];
      if (!name && parent) return READY.edit(parent.record.id);
      if (!name) throw new Error(`no form corrects this record: write one in FORMS with ${at.record.kind ? `kind: "${at.record.kind}"` : `list: "${at.list}" and make`}`);
      openForm(name, at.record.who ?? id, at.record);
    },
    remove,
    callOff: (id) => {
      const refused = store.change((s) => {
        const at = find(s, id);
        if (!at) throw new Error(`data-do="callOff" got the id "${id}", and no record has it`);
        at.record.off = Money.dayKey();
        s.entries = s.entries.filter((e) => e.of !== id || e.kind !== "charge");
      }, "Called off");
      if (refused) tell(refused);
    },
    back: () => { page = null; draw(); scrollTo(0, 0); },
    close: () => sheet.close(),
    hide: () => { note = ""; draw(); },
    undo: () => store.undo(),
    clear: () => {
      const own = store.added();
      if (own && !confirm(`This also removes the ${own} records you added yourself. Clear everything?`)) return;
      page = null;
      store.change((s) => { Object.keys(s).forEach((k) => delete s[k]); Object.assign(s, empty()); }, "Sample book cleared");
    },
  };

  document.addEventListener("click", (event) => {
    const b = event.target.closest("[data-tab], [data-page], [data-form], [data-do]");
    if (!b) return;
    const { tab: toTab, page: toPage, form, do: job, id } = b.dataset;
    if (toTab) { need(TABS, "TABS", toTab); tab = toTab; page = null; draw(); scrollTo(0, 0); }
    else if (toPage) { need(PAGES, "PAGES", toPage); sheet.close(); page = { name: toPage, id }; draw(); scrollTo(0, 0); }
    else if (form) openForm(form, id);
    else {
      const refused = job in DO ? store.change((s) => sentence(DO[job](s, id)), "Saved") : void need(READY, "DO", job)(id);
      if (refused) tell(refused);
    }
  });

  document.addEventListener("submit", (event) => {
    event.preventDefault();
    const name = event.target.dataset.saves;
    if (!name) return;
    const error = event.target.querySelector(".error");
    error.textContent = "This couldn't be saved. Something in the app is broken.";  // stays when the next line throws
    const problem = save(name, typed());
    error.textContent = problem;
    if (!problem) { note = ""; sheet.close(); draw(); }
  });

  document.addEventListener("input", (event) => {
    if (event.target.closest("#sheet")) return showLive();
    if (event.target.id !== "find") return;
    const words = event.target.value.trim().toLowerCase();
    document.querySelectorAll("#view .rows > li").forEach((li) => { li.hidden = !li.textContent.toLowerCase().includes(words); });
  });

  keepAbove(el("bar"));
  return store;
};

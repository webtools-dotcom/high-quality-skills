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
//                                       The same button on one that is off brings it back, with its bill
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
//                                                    money that belongs to this record, such as the bill of a booking. A correction writes it again.
//                                                    An order that goes out in many trips over weeks can be billed trip by trip (also: of that form)
//   mine: (record) => record.who === "counter",      only when two forms write into the same list: which of its records this one corrects
//   check: (s, record) => "Asha has the room from 14:00",   a sentence when it can't be: the room, the pump or the man is taken (record.id itself left out).
//                                                    Asked when it is saved or moved, and when a called-off one is brought back
//   live: (s, f) => "4 left on these days, 1,200 in all",   shown in the form while the person types
//   run: (s, f) => { … },                            instead of all that, when one form changes several records. f.id is the data-id of its button
// };
// The person may be new: ${someone(s.people, id, "Customer")} is the list, with a name and a phone for somebody who isn't in it yet. They are added to
// s.people when the form is saved (or to another list: people: "schools" in the form), and f.who is their id. Nobody leaves a half filled form to add a name.
// Several people, rooms or things in one form, one row each and a button for the next one, never eight empty blocks:
//   ${rows(e.people, (p, n) => `<label>Name<input name="name${n}" value="${esc(p.name)}"></label><label>Age<input name="age${n}" value="${esc(p.age)}"></label>`, "Add a person")}
//   typedRows(f, ["name", "age"]) gives [{ name: "Asha", age: "9" }], without the rows whose first field is empty
// Choose by tapping instead of typing, one or many (seats, who came today, hours). Who has it already can't be tapped:
//   ${picks("seat", [1, 2, 3], { chosen: e.seats, taken: [2], name: (v) => v })}          picked(f, "seat") gives ["1", "3"], always as text
// Any month, not only this one: monthTurn() is ‹ December 2026 ›, and monthShown() is the "2026-12" it stands at. See the month in app.js.
// Every record can be found again and put right: written(s, (r) => "what it is about") lists all that has a day in the month shown, from every list,
//   newest first, each opening its own form. Leave it at the end of the month: stock written off with a typo was on no screen in half of the test apps.
// Also ready to use: esc(text) around every word a person typed, options(s.people, id) for the inside of a <select>, newId(), openForm(name, id).
// Rooms, halls, dates that are booked weeks ahead: monthView(cell, "day") is a month to look at and to turn, the past and next year too.
//   ${monthView((day) => [["Big hall, morning", !!taken(s, day, "big", "am")], ["Big hall, evening", !!taken(s, day, "big", "pm")]], "day")}
//   One bar for each part of the day, dark when it is taken (true). A tap on a day opens PAGES.day(s, "2027-02-14"): who is there, and what is free.
// A number a person typed is Money.parseAmount(f.grams), never parseFloat: that turns "10,000" into 10.
// (Written as window.… = so that an app with its own esc or $ doesn't crash.)
window.esc = (text) => String(text ?? "").replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
// The link that opens WhatsApp with the message written: <a class="button" href="${esc(whatsapp(p.phone, text))}">Send the account</a>. Without a phone number the person picks who gets it.
window.whatsapp = (phone, text) => {
  const digits = String(phone ?? "").replace(/\D/g, "").replace(/^0+/, "");
  return `https://wa.me/${digits.length === 10 ? `91${digits}` : digits}?text=${encodeURIComponent(text)}`;
};
window.newId = () => crypto.randomUUID?.() ?? `${Date.now()}-${Math.random()}`;

window.options = (records, chosen, name = (r) => r.name) => `<option value="">Choose</option>${records.map((r) => `<option value="${esc(r.id)}"${r.id === chosen ? " selected" : ""}>${esc(name(r))}</option>`).join("")}`;

window.someone = (records, chosen, label = "Customer") => `<label>${esc(label)}<select name="who">${options([...records].sort((a, b) => a.name.localeCompare(b.name)), chosen)}</select></label>
  <details${records.length ? "" : " open"}><summary>Somebody new</summary><label>New name<input name="newName"></label><label>Phone (if you have it)<input name="newPhone" type="tel"></label></details>`;

window.rows = (records, one, more = "Another one") => `<div class="lines">${(records?.length ? records : [{}]).map((r, n) => `<div class="line">${one(r, n)}</div>`).join("")}<button type="button" data-do="line">${esc(more)}</button></div>`;
window.typedRows = (f, names) => Object.keys(f).filter((k) => k.startsWith(names[0]) && /^\d+$/.test(k.slice(names[0].length)) && String(f[k]).trim())
  .map((k) => Object.fromEntries(names.map((name) => [name, String(f[name + k.slice(names[0].length)] ?? "").trim()])));
window.picks = (name, values, { chosen = [], taken = [], name: say = (v) => v } = {}) => {
  const has = (list, v) => (list ?? []).map(String).includes(String(v));
  return `<fieldset class="chips many">${values.map((v) => `<label><input type="checkbox" name="${esc(name)}:${esc(v)}"${has(chosen, v) ? " checked" : has(taken, v) ? " disabled" : ""}>${esc(say(v))}</label>`).join("")}</fieldset>`;
};
window.picked = (f, name) => Object.keys(f).filter((k) => k.startsWith(`${name}:`)).map((k) => k.slice(name.length + 1));

window.startScreen = ({ key, empty, sampleBook = empty, clean, TABS, PAGES = {}, FORMS = {}, DO = {} }) => {
  const el = (id) => document.getElementById(id), sheet = el("sheet");
  let tab = Object.keys(TABS)[0], page = null, note = "", month = "";

  window.monthShown = () => month || Money.dayKey().slice(0, 7);
  window.monthTurn = () => {
    const [y, m] = monthShown().split("-").map(Number), to = (n) => Money.dayKey(new Date(y, m - 1 + n, 1, 12)).slice(0, 7);
    return `<div class="turn"><button data-do="month" data-id="${to(-1)}" aria-label="Month before">‹</button><b>${new Date(y, m - 1, 1).toLocaleDateString("en-IN", { month: "long", year: "numeric" })}</b><button data-do="month" data-id="${to(1)}" aria-label="Next month">›</button></div>`;
  };
  window.monthView = (cell, opens = "day") => {
    const first = `${month || Money.dayKey().slice(0, 7)}-01`, at = new Date(`${first}T12:00`), today = Money.dayKey();
    const turn = (n) => Money.dayKey(new Date(at.getFullYear(), at.getMonth() + n, 1, 12)).slice(0, 7);
    const size = new Date(at.getFullYear(), at.getMonth() + 1, 0).getDate(), days = Array.from({ length: size }, (_, i) => Money.addDays(first, i));
    const one = (day) => {
      const parts = cell(day), taken = parts.filter(([, is]) => is).map(([name]) => name);
      return `<button data-page="${esc(opens)}" data-id="${day}"${day === today ? ' aria-current="date"' : ""} aria-label="${Number(day.slice(8))}, ${taken.length ? `taken: ${esc(taken.join(", "))}` : "all free"}">
        ${Number(day.slice(8))}<span>${parts.map(([, is]) => `<i${is ? ' class="taken"' : ""}></i>`).join("")}</span></button>`;
    };
    return `<div class="month"><header><button data-do="month" data-id="${turn(-1)}" aria-label="Month before">‹</button><b>${at.toLocaleDateString("en-IN", { month: "long", year: "numeric" })}</b>
      <button data-do="month" data-id="${turn(1)}" aria-label="Next month">›</button></header><div class="days">${["M", "T", "W", "T", "F", "S", "S"].map((d) => `<small aria-hidden="true">${d}</small>`).join("")}
      ${`<span></span>`.repeat((at.getDay() + 6) % 7)}${days.map(one).join("")}</div>
      <p class="why"><i class="taken"></i> taken <i></i> free. In each day, from the top: ${esc(cell(today).map(([name]) => name).join("; "))}.</p></div>`;
  };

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
    el("bar").innerHTML = text ? `<span>${esc(text)}</span>${note ? `<button data-do="hide">Close</button>` : `<button data-do="undo">Undo</button><button data-do="hide" aria-label="Close this message">×</button>`}` : "";
  }
  let heads = ""; // said after a save that leaves something for the person to look at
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
    heads = "";
    return store.change((s) => {
      if ("newName" in f && (!f.who || f.newName.trim())) { // a new name that was typed counts, also when somebody was chosen before
        const name = f.newName.trim(), phone = (f.newPhone ?? "").trim(), people = s[form.people ?? "people"];
        if (!name) return { refuse: "Choose who it is, or write a new name." };
        const known = people.find((p) => p.name.toLowerCase() === name.toLowerCase() && (!phone || !p.phone || p.phone === phone));
        f = { ...f, who: known?.id ?? newId() };
        if (!known) people.push({ id: f.who, name, phone });
      }
      if (form.run) return sentence(form.run(s, f));
      const old = f.id ? find(s, f.id)?.record : undefined, list = listOf(form);
      if (!Array.isArray(s[list])) throw new Error(`FORMS.${name} saves in "${list}", but empty() has no such list`);
      let made = {};
      if (form.kind) {
        made = { date: f.date || today, kind: old?.kind ?? form.kind, amount: Money.parseAmount(f.amount) };
        for (const k of ["who", "job", "mode"]) if (f[k]) made[k] = f[k]; else if (k === "job" && old && k in f) made[k] = undefined; // "for no job" chosen on a correction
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
      const stop = !record.off && form.check?.(s, record);
      if (stop) return { refuse: stop };
      if (list === "entries") {
        const refuse = Money.problem(s.entries, record, today);
        if (refuse) return { refuse };
      }
      put(s[list], record);

      // Written again on a correction: same id, and the same day when the form doesn't say another, or "since when" would jump to today.
      const tied = s.entries?.filter((e) => e.of === record.id) ?? [], mine = tied.filter((e) => e.auto), written = mine.length ? [...mine] : tied;
      const stale = ["charge", "cost", "earned"]; // a bill whose field was emptied goes too; an extra written by hand stays
      const extra = (record.off ? [] : form.also?.(s, f, record) ?? []).map((e) => {
        const at = written.findIndex((w) => w.kind === e.kind), was = at < 0 ? {} : written.splice(at, 1)[0];
        const day = record.date ?? was.date ?? today;
        const on = record.date ?? record.day ?? record.from; // a booking for February is earned in February
        return { date: day < today ? day : today, ...(e.kind === "charge" && on && on !== (day < today ? day : today) && { counts: on }), ...e, id: was.id ?? newId(), of: record.id, auto: true };
      });
      const replaced = (e) => e.of === record.id && (mine.length ? e.auto : true) && (extra.some((x) => x.kind === e.kind) || (form.also && e.auto && (stale.includes(e.kind) || ("paidNow" in f && ["paid", "paidOut"].includes(e.kind)))));
      if (form.kind && f.paidNow?.trim()) extra.push({ id: newId(), of: record.id, date: record.date, kind: "paid", amount: Money.parseAmount(f.paidNow), who: record.who, mode: f.mode });
      const bill = (list) => list.reduce((sum, e) => sum + (e.kind === "charge" && e.of === record.id ? e.amount : 0), 0);
      const taken = s.entries?.filter((e) => e.of === record.id && e.kind === "less" && !extra.some((x) => x.kind === "less")) ?? [];
      if (taken.length && extra.length && bill(s.entries) !== bill(extra)) heads = `Saved. ${Money.rupees(taken.reduce((sum, e) => sum + e.amount, 0))} was taken off this bill before, at the old price. Correct that too if it changes.`;
      if (record.off && form.also) find(s, record.id).record.unbilled = form.also(s, f, record).filter((e) => e.kind === "charge").map((e) => ({ date: record.date < today ? record.date : today, ...e, id: newId(), of: record.id, auto: true }));
      if (s.entries && !record.off && (extra.length || mine.length)) s.entries = s.entries.filter((e) => !replaced(e)); // the corrected bill takes the place of the old one
      for (const e of extra) {
        const refuse = Money.problem(s.entries, e, today);
        if (refuse) return { refuse };
        s.entries.push(e);
      }
      // Its money moves with it to another person. Only that person's: a saree a weaver made has the weaver's wage and the shop's bill.
      if (before && record.who !== before) s.entries?.forEach((e) => { if ((e.of === record.id || e.job === record.id) && e.who === before) e.who = record.who; });
    }, form.done ?? "Saved");
  }

  // Is this id used anywhere inside a record, also in a list of names or as a key? A man deleted out of a trip's crew changed everybody's share.
  const uses = (value, id) => value === id || (value && typeof value === "object" && (id in value || Object.values(value).some((v) => uses(v, id))));

  function remove(id) {
    sheet.close();
    const own = Object.values(store.get()).filter(Array.isArray).flat().filter((r) => r?.of === id).length;
    const refused = store.change((s) => {
      const lists = Object.values(s).filter(Array.isArray);
      const users = lists.flat().filter((r) => r && r.id !== id && r.of !== id && uses(r, id)).length;
      if (users) return { refuse: `This is still used in ${users} other ${users === 1 ? "record" : "records"}. Delete or change ${users === 1 ? "that one" : "those"} first.` };
      const paid = (s.entries ?? []).filter((e) => e.of === id && ["paid", "gaveBack"].includes(e.kind) && !s.entries.some((b) => b.id === id)).reduce((sum, e) => sum + e.amount, 0);
      if (paid) return { refuse: `${Money.rupees(paid)} was paid for this, and that would vanish too. ${document.querySelector('[data-do="callOff"]') ? "Call it off instead, or delete" : "Delete"} the payment first if it was never made.` };
      for (const [k, v] of Object.entries(s)) if (Array.isArray(v)) s[k] = v.filter((r) => r?.id !== id && r?.of !== id);
    }, own ? `Deleted, with ${own} ${own === 1 ? "entry" : "entries"} that belonged to it` : "Deleted");
    if (refused) tell(refused);
  }

  // The form that made a record, or the record it belongs to: { name, record }, or null.
  function formOf(at) {
    const parent = at.record.of && find(store.get(), at.record.of);
    if (parent && at.record.kind === "charge") return formOf(parent); // a bill is corrected in the booking it belongs to
    const fits = Object.entries(FORMS).filter(([, form]) => !form.run && listOf(form) === at.list && (!form.mine || form.mine(at.record))).sort(([, a], [, b]) => !!b.mine - !!a.mine);
    const name = (fits.find(([, form]) => form.kind && form.kind === at.record.kind) ?? fits.find(([, form]) => !form.kind))?.[0];
    return name ? { name, record: at.record } : parent ? formOf(parent) : null;
  }

  const dayOf = (r) => r.date ?? r.day ?? r.from; // a job for February is found in February
  window.written = (s, about = () => "") => {
    const all = Object.entries(s).filter(([, v]) => Array.isArray(v)).flatMap(([list, v]) => v.filter((r) => r?.id && !(r.auto && ["charge", "cost", "earned", "less"].includes(r.kind)) && String(dayOf(r)).startsWith(monthShown())).map((record) => ({ list, record })));
    const rows = all.sort((a, b) => dayOf(b.record).localeCompare(dayOf(a.record))).map((at) => {
      const r = at.record, fit = formOf(at), form = FORMS[fit?.name], name = Object.values(s).filter(Array.isArray).flat().find((p) => p?.id && p.id === r.who)?.name;
      const what = /^(.+) saved$/i.exec(form?.done)?.[1] ?? form?.title ?? "Written down", small = [Money.day(dayOf(r)), name, r.note, about(r)].filter(Boolean).map(esc).join(", ");
      const text = `<b>${esc(what)}</b><small>${small}</small>`, of = r.amount ?? s.entries?.filter((e) => e.of === r.id && ["charge", "earned", "cost"].includes(e.kind)).reduce((n, e) => n + e.amount, 0), sum = of ? `<strong>${Money.rupees(of)}</strong>` : "";
      return `<li>${fit ? `<button class="open" data-do="edit" data-id="${esc(r.id)}">${text}</button>${sum}` : `<span>${text}</span>${sum}<button data-do="remove" data-id="${esc(r.id)}">Delete</button>`}</li>`;
    });
    return rows.length ? `<ul class="rows">${rows.join("")}</ul>` : `<p class="empty">Nothing was written down in this month.</p>`;
  };

  const READY = {
    edit: (id) => {
      const at = find(store.get(), id);
      if (!at) throw new Error(`data-do="edit" got the id "${id}", and no record has it`);
      const fit = formOf(at);
      if (!fit) throw new Error(`no form corrects this record: write one in FORMS with ${at.record.kind ? `kind: "${at.record.kind}"` : `list: "${at.list}" and make`}`);
      openForm(fit.name, fit.record.who ?? fit.record.id, fit.record);
    },
    remove,
    callOff: (id) => {
      const refused = store.change((s) => {
        const at = find(s, id);
        if (!at) throw new Error(`data-do="callOff" got the id "${id}", and no record has it`);
        if (at.record.off) { // called off by mistake: it stands again, with its bill
          const stop = FORMS[formOf(at)?.name]?.check?.(s, at.record);
          if (stop) return { refuse: stop };
          s.entries.push(...(at.record.unbilled ?? []));
          delete at.record.off; delete at.record.unbilled;
          return;
        }
        const out = at.record.parts?.some?.((p) => p.lines?.length); // what somebody took home he still has to pay
        if (out) return { refuse: "A part of this was handed over already. Correct it down to that part instead, so what was taken is still paid." };
        at.record.off = Money.dayKey();
        at.record.unbilled = s.entries.filter((e) => e.of === id && e.kind === "charge");
        s.entries = s.entries.filter((e) => !at.record.unbilled.includes(e));
      }, find(store.get(), id)?.record.off ? "It stands again" : "Called off");
      if (refused) tell(refused);
    },
    month: (key) => { month = key; draw(); },
    line: () => { // the last row again, empty
      const rows = sheet.querySelectorAll(".lines .line"), next = rows[rows.length - 1].cloneNode(true);
      for (const e of next.querySelectorAll("select, input, textarea")) {
        e.name = e.name.replace(/\d+$/, rows.length);
        if (/^(checkbox|radio)$/.test(e.type)) e.checked = e.defaultChecked; else if (e.tagName === "SELECT") e.selectedIndex = 0; else e.value = e.defaultValue = "";
      }
      rows[rows.length - 1].after(next);
      next.querySelector("select, input, textarea").focus();
    },
    back: () => { page = null; draw(); scrollTo(0, 0); },
    close: () => sheet.close(),
    hide: () => { if (!note) return store.dismiss(); note = ""; draw(); },
    undo: () => store.undo(),
    clear: () => {
      // Of prices with a day (Money.newRate) the one of today stays, for every day: the invented ones before it would bill the person's own work.
      const lastPrice = (v) => Array.isArray(v) ? (v.length && v.every((r) => typeof r?.from === "string") ? [{ ...Money.rateOn(v), from: v.map((r) => r.from).sort()[0] }] : v)
        : v && typeof v === "object" ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, lastPrice(x)])) : v;
      const isPrices = (v) => v.length > 0 && v.every((r) => typeof r?.from === "string" && !r.who && !r.to && Object.entries(r).some(([k, x]) => typeof x === "number" && (!r.id || /price|rate|^per/i.test(k))));
      const own = store.added();
      if (own && !confirm(`This also removes the ${own} records you added yourself. Clear everything?`)) return;
      page = null;
      store.change((s) => {
        // The records go. Prices and settings stay, the person may have set them already, unless they name a record that goes.
        const gone = Object.values(s).filter((v) => Array.isArray(v) && !isPrices(v)).flat().map((r) => r?.id).filter(Boolean), was = { ...s };
        Object.keys(s).forEach((k) => delete s[k]);
        Object.assign(s, empty());
        for (const k in was) if (k !== "sample" && (!Array.isArray(was[k]) || isPrices(was[k])) && !gone.some((id) => uses(was[k], id))) s[k] = lastPrice(was[k]);
      }, "Sample book cleared");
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
      if (job !== "hide") note = ""; // an old refusal must not stand there after something that worked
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
    // A row with a weight and a price but no fish was left out without a word, and 2,400 rupees with it.
    const half = [...event.target.querySelectorAll(".lines .line")].findIndex((row) => { const [first, ...rest] = row.querySelectorAll("select, input, textarea"); return first && !first.value.trim() && rest.some((e) => e.matches("input:not([type=checkbox], [type=radio], [type=date]), textarea") && e.value.trim() && e.value !== e.defaultValue); });
    const problem = half < 0 ? save(name, typed()) : `Line ${half + 1} isn't complete: fill in its first field, or empty the rest.`;
    error.textContent = problem;
    if (!problem) { note = heads; sheet.close(); draw(); }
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

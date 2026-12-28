// Saving, undo and damaged data for an app that keeps its records in localStorage. Copy this file as it is
// and load it before your own script. Every change goes through store.change(), so the mistakes can't happen:
// a failed save never leaves half a change behind, and Undo never wipes a later entry.
//
//   const store = createStore({
//     key: "udhaar.v1",
//     clean: (data, { first, damaged }) => ({ ... }),   // saved data in, a complete state out. data is null on the first open
//                                                       // (first: true, put sample data here) and when nothing could be read.
//                                                       // Call damaged() before you put a default (0, "") in place of a broken
//                                                       // value. A record with an id that you leave out is noticed by itself.
//     draw: () => { ... },                              // draws the page from store.get(), an open dialog too
//     tell: (message) => { ... },                       // shows a problem where it can be seen, also above an open dialog
//   });                                               // it draws the page once by itself, when all scripts have run
//   const problem = store.change((s) => { if (!room) return { refuse: "That room is taken." }; s.bookings.push(b); }, "Booking saved");
//   if (problem) show it in the form and leave the form open; otherwise close it.
//
// Change only what hangs from `s`: find the record again inside the edit, s.bookings.find((b) => b.id === id). What
// store.get() gives is read-only and throws when you change it; to sort it, sort a copy: [...store.get().bookings].sort(...).
//
// Show an Undo button while store.undoLabel() has text. It needs no timer: the next change replaces it,
// and the bar's close button calls store.dismiss(). An open dialog covers the rest of the page, so call
// keepAbove(bar) once, with the element that holds the Undo button and the messages (not in React). Write that element
// in the page itself, empty, and fill it when there is something to say.
const idsIn = (value, found = new Set()) => {
  if (value && typeof value === "object") {
    if (value.id != null) found.add(String(value.id));
    Object.values(value).forEach((v) => idsIn(v, found));
  }
  return found;
};

// What get() gives can only be read. An edit to it looks right on screen and is never saved, so it throws here instead.
const readOnly = (value) => {
  if (value && typeof value === "object" && !Object.isFrozen(value)) { Object.freeze(value); Object.values(value).forEach(readOnly); }
  return value;
};

function createStore({ key, clean, draw, tell }) {
  let state, undo = null, locked = false, day = new Date().toDateString();
  const write = (next) => { try { localStorage.setItem(key, JSON.stringify(next)); return true; } catch { return false; } };
  const fail = (message) => { tell(message); return message; };
  const cantSave = () => fail(locked ? "Couldn't save: older records can't be read, and there is no space to keep a copy of them." : "Couldn't save on this phone. Nothing was changed.");

  function load() {
    let raw = null, data = null, bad = false, message = "";
    try { raw = localStorage.getItem(key); } catch { message = "This browser doesn't let the app save anything. Open it in another one."; }
    if (raw !== null) {
      try { data = JSON.parse(raw); } catch {}
      if (!data || typeof data !== "object" || Array.isArray(data)) { data = null; bad = true; }
    }
    state = readOnly(clean(data, { first: raw === null, damaged: () => { bad = true; } }));
    if (data) { const kept = idsIn(state); for (const id of idsIn(JSON.parse(raw))) if (!kept.has(id)) bad = true; }
    undo = null; locked = false;
    if (bad) { // keep the unreadable text before anything is saved over it
      try { localStorage.setItem(`${key}.damaged.${Date.now()}`, raw); write(state); message = "Some saved records couldn't be read. A copy of them is kept on this phone."; }
      catch { locked = true; message = "Some saved records couldn't be read. Free some space on this phone before you add anything."; }
    } else if (raw === null && write(state)) try { localStorage.setItem(`${key}.sample`, JSON.stringify([...idsIn(state)])); } catch {}
    return message;
  }

  const message = load();
  if (message) setTimeout(() => tell(message)); // after the page is drawn
  addEventListener("storage", (e) => { if (e.key === key || e.key === null) { load(); draw(); } }); // saved in another tab
  // A new day, and every minute what is late by now: in both rental apps of one test "Nothing is late" stood there until something was tapped.
  let drawn = Date.now();
  const busy = () => document.querySelector("dialog[open], details[open]") || document.activeElement?.matches("input, select, textarea") || [...document.querySelectorAll("input, textarea")].some((e) => e.getClientRects().length && e.value !== e.defaultValue);
  const newDay = () => {
    const now = new Date().toDateString();
    if (now === day && (document.hidden || Date.now() - drawn < 60_000 || busy())) return;
    day = now; drawn = Date.now(); draw();
  };
  document.addEventListener("visibilitychange", newDay);
  setInterval(newDay, 30_000);
  // The first drawing. Left to the app, it was forgotten and the page opened empty.
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", () => draw()); else Promise.resolve().then(() => draw());

  return {
    get: () => state, // ask again at every draw; a copy you keep goes stale
    added() { // records the person added to the sample book
      let sample = [];
      try { sample = JSON.parse(localStorage.getItem(`${key}.sample`)) ?? []; } catch {}
      return [...idsIn(state)].filter((id) => !id.startsWith("s-") && !sample.includes(id)).length;
    },
    undoLabel: () => undo?.label ?? "",
    change(edit, label = "") {
      const next = structuredClone(state), said = edit(next);
      // return "That room is taken." is a refusal too, as long as nothing was changed: an app that wrote it so showed "Payment recorded".
      const refuse = typeof said === "string" && JSON.stringify(next) === JSON.stringify(state) ? said : said?.refuse;
      if (refuse) return refuse;
      if (locked || !write(next)) return cantSave();
      undo = label ? { before: state, label } : null;
      state = readOnly(next);
      draw();
      return "";
    },
    dismiss() { undo = null; draw(); }, // the change stays, only the offer to undo it goes
    undo() {
      if (!undo) return "";
      if (locked || !write(undo.before)) return cantSave();
      state = undo.before; undo = null;
      draw();
      return "";
    },
  };
}

// Outside an open dialog nobody can tap Undo, so news from inside a dialog takes the bar there and closing it takes the
// bar back. It stands at the top and takes its own space, because at the bottom it covers the Save button. An offer that
// was already on the page when the dialog opened waits there.
function keepAbove(bar) {
  const inDialog = { position: "sticky", inset: "0 auto auto auto", width: "auto", transform: "none", zIndex: "9" };
  const onPage = Object.fromEntries(Object.keys(inDialog).map((k) => [k, bar.style[k]]));
  let front = document.body;
  const place = (changes = []) => {
    const top = [...document.querySelectorAll("dialog[open]")].at(-1) ?? document.body;
    const justOpened = top !== front;
    front = top;
    const lost = !bar.isConnected || bar.closest("dialog:not([open])");
    const news = !justOpened && changes.some((c) => bar.contains(c.target));
    if (bar.parentNode === top || !(top === document.body || lost || news)) return;
    Object.assign(bar.style, top === document.body ? onPage : inDialog);
    if (top === document.body) top.append(bar); else top.prepend(bar);
  };
  bar.dataset.above = "";
  place();
  new MutationObserver(place).observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ["open", "hidden", "class"] });
}

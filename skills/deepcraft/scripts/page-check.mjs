// deepcraft page check: catches a page that is broken before anyone opens it.
// Used by ui-check.mjs on the folder of the file that was just edited.
//
//   staticFindings(dir)  element IDs the code looks up that no page or script creates,
//                        and functions that are called but never defined.
//   leftoverFindings(dir) browser profiles left in the project by the agent's own test runs.
//   smokeFindings(html)  opens the page in a headless Chrome or Edge, clicks every button,
//                        checks that sample data stays cleared and unreadable saved data is not
//                        overwritten (on opening or by the next save), that the first screen isn't a generic dashboard, then reloads it with junk saved data, and reports what broke.
//                        Skipped silently when no browser is found or Node has no WebSocket.
//                        Set DEEPCRAFT_BROWSER to a browser's path to choose one.

import { spawn, spawnSync } from "node:child_process";
import { readFileSync, readdirSync, existsSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname, resolve, extname, relative } from "node:path";
import { pathToFileURL } from "node:url";

const SOURCE = new Set([".html", ".htm", ".js", ".mjs"]);
const lineOf = (text, index) => text.slice(0, index).split("\n").length;

function sources(dir) {
  return readdirSync(dir)
    .filter((f) => SOURCE.has(extname(f).toLowerCase()) && !/\.(test|spec)\.|^(serve|server|vite\.config|eslint\.config)\./.test(f))
    .map((f) => ({ name: f, text: readFileSync(join(dir, f), "utf8") }));
}

// Script parts only: a page's <script> bodies and on...="..." handlers, or a whole .js file.
const scriptOf = ({ name, text }) =>
  /\.html?$/i.test(name)
    ? [...text.matchAll(/<script\b(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/gi), ...text.matchAll(/\son\w+\s*=\s*"([^"]*)"/gi)].map((m) => m[1]).join("\n;\n")
    : text;

// --- 1. element IDs looked up but never created -------------------------------------------

export function missingIdFindings(files) {
  if (!files.some((f) => /\.html?$/i.test(f.name))) return []; // no page yet: nothing to compare with
  const all = files.map((f) => f.text).join("\n");
  const defined = new Set([
    ...[...all.matchAll(/\bid\s*=\s*["'`]([\w-]+)["'`]/g)].map((m) => m[1]),
    ...[...all.matchAll(/\.id\s*=\s*["'`]([\w-]+)["'`]/g)].map((m) => m[1]),
    ...[...all.matchAll(/[{,]\s*["']?id["']?\s*:\s*["'`]([\w-]+)["'`]/g)].map((m) => m[1]), // el("div", { id: "x" })
    ...[...all.matchAll(/setAttribute\(\s*["']id["']\s*,\s*["'`]([\w-]+)/g)].map((m) => m[1]),
  ]);
  // IDs built at run time (id="row-${n}"): skip lookups that start with the same prefix.
  const built = [...all.matchAll(/\bid\s*=\s*["'`]?([\w-]*)\$\{/g)].map((m) => m[1]);
  if (built.includes("")) return [];
  // Helpers like  const $ = (id) => document.getElementById(id)
  const helpers = [...all.matchAll(/(?:function\s+([\w$]+)\s*\(\s*(\w+)\s*\)\s*\{\s*return|(?:const|let|var)\s+([\w$]+)\s*=\s*(?:function\s*)?\(?\s*(\w+)\s*\)?\s*(?:=>)?\s*\{?\s*(?:return\s+)?)\s*document\.getElementById\(\s*(\w+)\s*\)/g)]
    .filter((m) => (m[2] ?? m[4]) === m[5]).map((m) => (m[1] ?? m[3]).replace(/\$/g, "\\$"));
  const lookup = new RegExp(`(?:getElementById|${["querySelector(?:All)?", ...helpers].join("|")})\\(\\s*["'\`](#?)([\\w-]+)["'\`]\\s*\\)`, "g");
  const found = [];
  for (const f of files) {
    for (const m of f.text.matchAll(lookup)) {
      const isQuery = /^querySelector/.test(m[0]);
      if (isQuery && !m[1]) continue; // querySelector('button') etc.: not an ID
      if (!isQuery && m[1]) continue;
      if (!defined.has(m[2]) && !built.some((p) => m[2].startsWith(p)) && !found.some((x) => x.id === m[2]))
        found.push({ id: m[2], text: `${f.name} line ${lineOf(f.text, m.index)}: looks up #${m[2]}, but no element has id="${m[2]}"; this returns null and the next line that uses it crashes the page` });
    }
  }
  return found.slice(0, 5).map((x) => x.text);
}

// --- 2. functions called but never defined ------------------------------------------------

const KEYWORDS = new Set("if for while switch catch return typeof function new await async yield do else case delete void in of instanceof with super this import export class extends throw try finally let const var get set static".split(" "));
const BROWSER_GLOBALS = new Set("alert confirm prompt requestAnimationFrame cancelAnimationFrame getComputedStyle matchMedia open close print scrollTo scrollBy focus blur postMessage requestIdleCallback cancelIdleCallback addEventListener removeEventListener dispatchEvent showModal $ $$ CSS Image Audio Option FileReader Blob File FormData Notification require".split(" "));

// Styles written inside a script: "color: rgba(0, 0, 0, 0.2)" is not a call.
const CSS_FUNCTIONS = new Set("rgb rgba hsl hsla oklch oklab mix var env calc clamp min max minmax repeat url gradient bezier steps translate translateX translateY translate3d scale scaleX scaleY rotate skew blur shadow polygon circle ellipse inset media supports not".split(" "));

// Keeps the ${...} code of template strings (nested ones too) and drops their text: "repair job(s)" is not a call.
function templateCode(s) {
  let out = "", i = 0;
  const text = () => {
    while (i < s.length) {
      if (s[i] === "\\") i += 2;
      else if (s[i] === "`") { i++; return; }
      else if (s[i] === "$" && s[i + 1] === "{") { i += 2; out += " "; code(); out += " "; }
      else i++;
    }
  };
  const code = () => {
    for (let depth = 1; i < s.length; ) {
      const c = s[i++];
      if (c === "`") { out += '""'; text(); continue; }
      if (c === "{") depth++;
      else if (c === "}" && --depth === 0) return;
      out += c;
    }
  };
  while (i < s.length) if (s[i] === "`") { i++; out += '""'; text(); } else out += s[i++];
  return out;
}

// Quoted strings and comments taken out, so words in text aren't read as calls.
const clean = (s) => templateCode(s).replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:\\])\/\/.*$/gm, "$1").replace(/'(?:\\.|[^'\\\n])*'|"(?:\\.|[^"\\\n])*"/g, '""');

export function undefinedCallFindings(files) {
  const code = files.map((f) => ({ name: f.name, js: scriptOf(f) }));
  const all = code.map((c) => clean(c.js)).join("\n");
  const defined = new Set();
  const add = (list) => list.split(",").forEach((p) => { const n = p.replace(/[{}[\]\s.]|=.*$/g, "").split(":").pop(); if (n) defined.add(n); });
  for (const m of all.matchAll(/\b(?:function\*?|class)\s+([\w$]+)/g)) defined.add(m[1]);
  for (const m of all.matchAll(/\b(?:const|let|var)\s+([\w$]+)/g)) defined.add(m[1]);
  for (const m of all.matchAll(/\b(?:const|let|var)\s*[{[]([^}\]]*)[}\]]/g)) add(m[1]);
  for (const m of all.matchAll(/,\s*([\w$]+)\s*=\s*(?:async\s*)?(?:function\b|\([^()]*\)\s*=>|[\w$]+\s*=>)/g)) defined.add(m[1]); // const a = 1, on = (day) => ...
  for (const m of all.matchAll(/function\s*[\w$]*\s*\(([^)]*)\)/g)) add(m[1]);
  for (const m of all.matchAll(/\(([^()]*)\)\s*=>/g)) add(m[1]);
  for (const m of all.matchAll(/([\w$]+)\s*=>/g)) defined.add(m[1]);
  for (const m of all.matchAll(/catch\s*\(\s*([\w$]+)/g)) defined.add(m[1]);
  for (const m of all.matchAll(/^\s*(?:(?:async|static|get|set)\s+)*\*?([\w$]+)\s*\(((?:[^()]|\([^()]*\))*)\)\s*\{/gm)) if (!KEYWORDS.has(m[1])) { defined.add(m[1]); add(m[2]); } // methods
  for (const m of all.matchAll(/[{,]\s*(?:async\s+)?\*?([\w$]+)\s*\(([^()]*)\)\s*\{/g)) if (!KEYWORDS.has(m[1])) { defined.add(m[1]); add(m[2]); } // methods on one line: { add() {}, remove() {} }
  for (const m of all.matchAll(/import\s*\{([^}]*)\}/g)) add(m[1].replace(/\s+as\s+/g, ":"));
  for (const m of all.matchAll(/import\s+([\w$]+)\s+from|import\s*\*\s*as\s+([\w$]+)/g)) defined.add(m[1] ?? m[2]);
  for (const m of all.matchAll(/(?:window|globalThis|self)\.([\w$]+)\s*=/g)) defined.add(m[1]);
  const found = [];
  for (const c of code) {
    const js = clean(c.js);
    for (const m of js.matchAll(/(?<![\w$.\]\)'"`\\])([A-Za-z_$][\w$]*)\(/g)) {
      const n = m[1];
      if (defined.has(n) || KEYWORDS.has(n) || BROWSER_GLOBALS.has(n) || CSS_FUNCTIONS.has(n) || n in globalThis || found.some((x) => x.n === n)) continue;
      if (/(?:function|class|new)\s+$/.test(js.slice(Math.max(0, m.index - 10), m.index))) continue;
      found.push({ n, text: `${c.name}: ${n}() is called but never defined anywhere; whatever calls it does nothing but throw` });
    }
  }
  return found.length > 6 ? [] : found.map((x) => x.text); // many at once: more likely code this scan can't read
}

export function staticFindings(dir) {
  const files = sources(dir);
  return [...missingIdFindings(files), ...undefinedCallFindings(files), ...deadNameFindings(files), ...refusalFindings(files), ...readyMadeFindings(files)];
}

// --- 2b. buttons and forms whose name has nothing behind it ---------------------------------
// DO[button.dataset.do]() with data-do="editCar" in the page and no editCar in DO: nothing happens, and no error
// either once somebody wrote "if (fn) fn()". The same for openForm("takeMoney") and FORMS[name].

export function deadNameFindings(files) {
  const js = files.map(scriptOf).join("\n"), code = clean(js), raw = files.map((f) => f.text).join("\n");
  const keysOf = (table) => {
    const start = code.search(new RegExp(`\\b(?:const|let|var)\\s+${table}\\s*=\\s*\\{`));
    if (start < 0 || new RegExp(`Object\\.assign\\(\\s*${table}\\b|\\b${table}\\[[^\\]]+\\]\\s*=[^=]`).test(code)) return null; // filled somewhere else
    const keys = new Set([...code.matchAll(new RegExp(`\\b${table}\\.([\\w$]+)\\s*=[^=]`, "g"))].map((m) => m[1]));
    let depth = 0, text = "", i = code.indexOf("{", start);
    for (; i < code.length; i++) {
      const c = code[i];
      if ("{([".includes(c)) { if (depth++) text += "("; }
      else if ("})]".includes(c)) { if (--depth === 0) break; text += ")"; }
      else if (depth === 1) text += c;
    }
    if (depth || /\.\.\.|""\s*[:(]|\(\)\s*:/.test(text)) return null; // spread, quoted or computed names: can't tell
    for (const m of text.matchAll(/(?:^|,)\s*(?:async\s+|\*\s*)?([\w$]+)\s*(?=[:,(]|$)/g)) keys.add(m[1]);
    return keys.size ? keys : null;
  };
  const found = new Set();
  // Listeners that read it into a name first: const fn = DO[button.dataset.do]
  for (const [, table, name] of code.matchAll(/\b([A-Za-z_$][\w$]*)\s*\[\s*[\w$.]+\.dataset\.([\w$]+)\s*\]/g)) {
    const keys = keysOf(table), attr = `data-${name.replace(/[A-Z]/g, (c) => "-" + c.toLowerCase())}`;
    if (keys) for (const [, used] of raw.matchAll(new RegExp(`\\s${attr}=\\\\?["']([\\w-]+)\\\\?["']`, "g")))
      if (!keys.has(used)) found.add(`${attr}="${used}" is on the page, but ${table} has no "${used}", so pressing it does nothing. Write ${table}.${used}, or take it off the page`);
  }
  // function openForm(name) { const form = FORMS[name]; … }   called as openForm("takeMoney")
  for (const [, fn, arg, body] of code.matchAll(/\bfunction\s+([\w$]+)\s*\(\s*([\w$]+)[^)]*\)\s*\{([\s\S]{0,240})/g)) {
    const table = body.match(new RegExp(`\\b([A-Za-z_$][\\w$]*)\\s*\\[\\s*${arg.replace(/\$/g, "\\$")}\\s*\\]`))?.[1], keys = table && keysOf(table);
    if (keys) for (const [, used] of js.matchAll(new RegExp(`\\b${fn.replace(/\$/g, "\\$")}\\(\\s*["']([\\w$-]+)["']`, "g")))
      if (!keys.has(used)) found.add(`${fn}("${used}") is called, but ${table} has no "${used}", so nothing opens. Write ${table}.${used}`);
  }
  // The skill's screen.js: data-form is FORMS, data-page is PAGES, data-tab is TABS, data-do is DO or one of its own jobs.
  if (/\bstartScreen\(\{/.test(code)) {
    const own = files.filter((f) => !/^(screen|goods)\.js$/.test(f.name)).map((f) => f.text.replace(/^\s*\/\/.*$/gm, "")).join("\n");
    for (const [attr, table, ready] of [["data-form", "FORMS", []], ["data-page", "PAGES", []], ["data-tab", "TABS", []], ["data-do", "DO", ["edit", "remove", "callOff", "month", "line", "back", "close", "hide", "undo", "clear"]]]) {
      const keys = new RegExp(`\\b(?:const|let|var)\\s+${table}\\s*=\\s*\\{\\s*\\}`).test(code) ? new Set() : keysOf(table);
      if (keys) for (const [, used] of own.matchAll(new RegExp(`\\s${attr}=\\\\?["']([\\w-]+)\\\\?["']`, "g")))
        if (!keys.has(used) && !ready.includes(used)) found.add(`${attr}="${used}" is on the page, but ${table} has no "${used}", so pressing it does nothing. Write ${table}.${used}, or take it off the page`);
    }
  }
  return [...found].slice(0, 6);
}

// Ready-made parts used half: both mistakes look right on screen and give no error.
export function readyMadeFindings(files) {
  const own = files.filter((f) => !/^(store|money|screen|goods)\.js$|\.html?$/.test(f.name)), all = own.map((f) => clean(f.text)).join("\n"), found = [];
  if (files.some((f) => f.name === "screen.js") && own.some((f) => /\bkind:\s*["']paid["']/.test(f.text)) && !own.some((f) => /kind:\s*["']gaveBack["']/.test(f.text)))
    found.push('money can be taken but never given back: someone who returns goods or calls off after paying stays "paid ahead" for ever. Keep the form from the starter, FORMS.giveBack with kind: "gaveBack", and show its button wherever a person is ahead');
  const booked = files.some((f) => f.name === "screen.js") && own.map((f) => f.text.match(/\blist:\s*["'](\w*(?:order|booking|stay|hire|reservation)\w*)["']/i)?.[1]).find(Boolean);
  if (booked && !own.some((f) => /callOff|\.off\b|call(?:ed)?.?off|cancel/i.test(f.text.replace(/^\s*\/\/.*$/gm, ""))))
    found.push(`nothing in "${booked}" can be called off, and one with an advance can't be deleted either, so it stays on the list of things to do for ever. Put <button data-do="callOff" data-id="…">Call it off</button> on its page and leave records with .off out of what is due, promised and taken`);
  const loose = own.filter((f) => /\bstore\.get\(/.test(f.text) && !/^\s*(?:(?:\/\/.*|\/\*[\s\S]*?\*\/)\s*)*["']use strict["']/.test(f.text) && !/^\s*(import|export)\b/m.test(f.text)).map((f) => f.name);
  if (loose.length)
    found.push(`${loose.join(", ")}: put "use strict"; on the first line${loose.length > 1 ? " of each" : ""}. Without it a change to what store.get() gives is lost without an error (a pass kept showing 8 washes left); with it the browser says where. Then make that change inside store.change()`);
  const start = all.match(/\bempty\s*=\s*\(\)\s*=>\s*\(\{([\s\S]*?)\n?\}\)/)?.[1];
  if (start && !/(?<!delete )\b(?:s|st|state|next|draft|data)\[/.test(all)) { // no s[list].push(…): then the names can be followed
    const never = [...start.matchAll(/([\w$]+)\s*:\s*\[\s*\]/g)].map((m) => m[1]).filter((k) => !new RegExp(`\\.${k}\\s*(?:\\.\\s*(?:push|unshift|splice|concat)\\(|=[^=>])`).test(all) && !own.some((f) => new RegExp(`\\blist:\\s*["']${k}["']`).test(f.text) || (k === "entries" && /\bkind:\s*["']/.test(f.text))));
    if (never.length) found.push(`nothing in the app ever adds to ${never.join(", ")}, so once the sample book is cleared ${never.length > 1 ? "they stay" : "it stays"} empty for ever, and a form that asks to choose from it can't be saved. Write the form that adds one and its button (or remove the list if nobody needs it)`);
  }
  const cut = own.filter((f) => /\bparseFloat\(/.test(clean(f.text))).map((f) => f.name);
  if (cut.length && files.some((f) => f.name === "money.js")) found.push(`${cut.join(", ")}: parseFloat reads "10,000" as 10 and saves it without a word. Read every number a person types with Money.parseAmount(…): it gives 10000, or null when it isn't a number, and then say so in the form`);
  if (/\bMoney\.countAt\(/.test(all) && !/\bMoney\.tooMany\(/.test(all))
    found.push("things are counted with Money.countAt, but nothing stops somebody from moving or selling more than there are. In store.change(), before the move is saved: const no = Money.tooMany(s.moves, move); if (no) return { refuse: no };");
  return found;
}

// store.change() gives the sentence itself. An app that asked for problem.refuse closed the form and lost every refusal.
export function refusalFindings(files) {
  if (!files.some((f) => /\bcreateStore\(\{/.test(f.text) && f.name !== "store.js")) return [];
  return files.filter((f) => !/^(store|screen)\.js$/.test(f.name)).flatMap((f) => {
    const m = clean(scriptOf(f)).match(/\b([\w$]+)\??\.refuse\b(?!\s*=[^=])/);
    return m ? [`${f.name}: ${m[1]}.refuse is always empty, because store.change() gives the sentence itself: "" when it is saved, or "That bay is taken." So the form closes as if it was saved. Write: if (${m[1]}) show ${m[1]} in the form; else close it`] : [];
  });
}

// --- 3. load the page and click everything ------------------------------------------------

export function findBrowser() {
  const env = process.env.DEEPCRAFT_BROWSER;
  if (env) return existsSync(env) ? env : null;
  const pf = [process.env.PROGRAMFILES, process.env["PROGRAMFILES(X86)"], process.env.LOCALAPPDATA].filter(Boolean);
  const list = [
    ...pf.flatMap((p) => [join(p, "Google/Chrome/Application/chrome.exe"), join(p, "Microsoft/Edge/Application/msedge.exe")]),
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome", "/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge",
    "/Applications/Chromium.app/Contents/MacOS/Chromium",
    "/usr/bin/google-chrome", "/usr/bin/google-chrome-stable", "/usr/bin/chromium", "/usr/bin/chromium-browser", "/usr/bin/microsoft-edge", "/snap/bin/chromium",
  ];
  return list.find((p) => existsSync(p)) ?? null;
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// Runs in the page: the visible things a person would tap, in page order.
const CLICKABLES = `(() => [...document.querySelectorAll('button, [role=button], [role=tab], a[href^="#"], summary, [onclick], input[type=checkbox], input[type=radio], select')]
  .filter((e) => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && !e.disabled && !/delete|remove|clear|reset|cancel booking/i.test(e.textContent + (e.getAttribute('aria-label') || '')); }))()`;

// Runs in the page before its own scripts: a clock the check can move forward, as when a phone
// is left open overnight. Moving it also runs the page's timers once and says the tab is visible again.
const CLOCK = `(() => { const R = Date; let off = 0; const ticks = [];
  function D(...a) { if (!new.target) return new R(R.now() + off).toString(); return a.length ? new R(...a) : new R(R.now() + off); }
  D.prototype = R.prototype; D.now = () => R.now() + off; D.parse = R.parse; D.UTC = R.UTC; globalThis.Date = D;
  const si = setInterval; globalThis.setInterval = (f, ms, ...a) => { if (typeof f === 'function') ticks.push(() => f(...a)); return si(f, ms, ...a); };
  let waits = 0; Object.defineProperty(globalThis, '__dcPending', { get: () => waits });
  const st = setTimeout, ct = clearTimeout, open = new Set();
  const over = (id) => { if (open.delete(id)) waits--; };
  globalThis.setTimeout = (f, ms, ...a) => { const id = st(typeof f === 'function' ? (...b) => { over(id); f(...b); } : f, ms, ...a); if (typeof f === 'function' && !(ms > 5000)) { open.add(id); waits++; } return id; };
  globalThis.clearTimeout = (id) => { over(id); ct(id); };
  const get = globalThis.fetch; if (get) globalThis.fetch = (...a) => { waits++; const r = get(...a), end = () => { waits--; }; r.then(end, end); return r; };
  for (const [on, name] of [[globalThis.XMLHttpRequest?.prototype, 'send'], [globalThis.IDBFactory?.prototype, 'open']]) if (on) { const real = on[name]; on[name] = function (...a) { waits++; return real.apply(this, a); }; } // these keep the full wait
  globalThis.__deepcraftAdvance = (ms) => { off += ms; for (const f of ticks) try { f(); } catch {} document.dispatchEvent(new Event('visibilitychange')); window.dispatchEvent(new Event('focus')); };
})()`;

// Runs in the page: fills the first visible form with plausible values and submits it, so a save happens.
// Without a form it fills the visible fields; the next click on "Save" or "Book" does the rest.
// `later` moves the dates to tomorrow, for apps that refuse an hour of today that has passed.
function fillAndSubmit(later) {
  const seen = (e) => e.getClientRects().length > 0;
  const set = (e, v) => Object.getOwnPropertyDescriptor(Object.getPrototypeOf(e), "value").set.call(e, v); // React ignores a plain e.value = v
  const f = [...document.forms].find(seen);
  const d = new Date(Date.now() + (later ? 864e5 : 0)), p = (n) => String(n).padStart(2, "0"), day = d.getFullYear() + "-" + p(d.getMonth() + 1) + "-" + p(d.getDate());
  for (const el of f ? f.elements : document.querySelectorAll("input, select, textarea")) {
    const t = (el.type || "").toLowerCase(), hint = [el.id, el.name, el.placeholder, el.getAttribute("aria-label"), el.labels?.[0]?.textContent].join(" ");
    if (el.disabled || !seen(el) || t === "search" || /search|filter/i.test(hint)) continue;
    if (el.tagName === "SELECT") { if (!el.value && el.options.length > 1) el.selectedIndex = 1; }
    else if (t === "checkbox" || t === "radio") { if (el.required && !el.checked) el.click(); }
    else if (t === "date" && later) set(el, day);
    else if (!el.value && !/^(submit|button|reset|hidden|file|image)$/.test(t) && el.tagName !== "BUTTON" && el.tagName !== "FIELDSET")
      set(el, t === "tel" || /phone|mobile|whatsapp/i.test(hint) ? "9876543210" : t === "number" || /numeric|decimal/.test(el.inputMode) ? "100" : t === "date" ? day : t === "month" ? day.slice(0, 7) : t === "time" ? "18:00" : t === "email" ? "test@example.com" : "Asha Kulkarni");
    el.dispatchEvent(new Event("input", { bubbles: true })); el.dispatchEvent(new Event("change", { bubbles: true }));
  }
  if (f) f.requestSubmit ? f.requestSubmit() : f.dispatchEvent(new Event("submit", { cancelable: true, bubbles: true }));
  return !!f;
}

// Runs in the page: clicks the most promising thing not tried yet. Buttons that add or record something
// first, tabs late (they lead away from the screen with the slots), closing a dialog last. Leaves alone
// buttons that replace the saved data on purpose, such as "Start fresh". Returns false when none is left.
const CLICK_NEXT = `(() => { const tried = (window.__dcTried ??= {});
  const label = (e) => (e.getAttribute('aria-label') || e.textContent || e.value || e.tagName).trim().replace(/\\s+/g, ' ');
  const rank = (e) => { const l = label(e);
    if (/^(\\W*|cancel|close|back|dismiss|undo|not now|no)$|\\b(close|cancel)\\b/i.test(l)) return 4;
    if (e.matches('[role=tab], nav *, [aria-current], [class*=tab], [class*=nav], a')) return 3;
    if (/\\b(save|confirm|submit|done)\\b/i.test(l)) return 0;
    if (/\\b(add|new|book|record|collect|receive|pay|paid|mark|skip|free|open|available)\\b|\\+|\\b\\d{1,2}(:\\d\\d)?\\s*[ap]m\\b/i.test(l)) return 1;
    return 2; };
  const list = ${CLICKABLES}.filter((e) => e.tagName !== 'SELECT' && !/start (fresh|empty|over|again|new)|discard|overwrite|restore|import/i.test(label(e)))
    .map((e) => ({ e, l: label(e), r: rank(e) })).filter((x) => (tried[x.l] ?? 0) < 2)
    .sort((a, b) => (tried[a.l] ?? 0) - (tried[b.l] ?? 0) || a.r - b.r);
  if (!list.length) return false;
  tried[list[0].l] = (tried[list[0].l] ?? 0) + 1; list[0].e.click(); return list[0].l; })()`;

// Runs in the page. All 14 apps built with the skill in rounds 31 to 37 had the same fault: something in the past couldn't be put right, or
// putting it right broke the money tied to it. A rule in flaws.md didn't change that, so the page is tried out: every kind of saved record is
// opened and saved as it is (then nothing at all may change), and deleted (then nothing may still point to it). Each step is undone again.
// ponytail: only for apps on the skill's store.js, where the state can be read and undone.
function tryThePast() {
  let book; try { book = store; } catch { return []; }
  if (!book?.get || !book.undo) return [];
  const found = new Map(), say = (key, text) => found.has(key) || found.set(key, text);
  const snap = () => JSON.parse(JSON.stringify(book.get()));
  const all = (s) => Object.entries(s).filter(([, v]) => Array.isArray(v)).flatMap(([list, v]) => v.filter((r) => r?.id).map((r) => ({ list, r, type: r.kind ? `${list}, kind "${r.kind}"` : list })));
  const byId = (s) => new Map(all(s).map((x) => [x.r.id, x])), visible = (e) => e.getClientRects().length > 0;
  const plain = (v) => (v === null || v === undefined || Number.isNaN(v) || (Array.isArray(v) && !v.length) || v === false ? "" : typeof v === "object" ? JSON.stringify(v) : String(v).trim());
  const closeAll = () => document.querySelectorAll("dialog[open]").forEach((d) => d.close());
  const reset = (before) => { closeAll(); if (JSON.stringify(book.get()) !== before) book.undo(); return JSON.stringify(book.get()) === before; };
  const TABS = [...document.querySelectorAll("nav button, nav [role=tab]")].filter(visible).length, go = (path) => {
    closeAll();
    [...document.querySelectorAll("nav button, nav [role=tab]")].filter(visible)[path[0]]?.click();
    if (path[1]) twin(path[1])?.click();
  };
  const twin = (data) => [...document.querySelectorAll("[data-id]")].find((e) => visible(e) && !e.closest("dialog") && JSON.stringify({ ...e.dataset }) === data);
  const canFix = new Set(), tried = {}, queue = Array.from({ length: Math.max(TABS, 1) }, (_, i) => [i]), opened = {};
  const start = performance.now();
  for (let q = 0; q < queue.length && performance.now() - start < 6000; q++) {
    const path = queue[q]; go(path);
    const here = [...new Set([...document.querySelectorAll("[data-id]")].filter((e) => visible(e) && !e.closest("dialog, nav")).map((e) => JSON.stringify({ ...e.dataset })))];
    for (const data of here) {
      const d = JSON.parse(data), was = byId(book.get()).get(d.id); if (!was) continue;
      const job = Object.entries(d).filter(([k]) => k !== "id").map(([k, v]) => `${k}=${v}`).join(), key = `${job}|${was.type}`;
      if (/remove|delete/i.test(job)) canFix.add(was.type);
      if ((tried[key] ??= 0) >= 6) continue;
      tried[key]++;
      const before = JSON.stringify(book.get()), screen = document.querySelector("main")?.innerHTML;
      twin(data)?.click();
      let form = [...document.querySelectorAll("dialog[open] form")].find(visible);
      if (!form) {
        if (JSON.stringify(book.get()) === before && !path[1] && document.querySelector("main")?.innerHTML !== screen) { opened[key] = true; queue.push([path[0], data]); }
        if (!reset(before)) return [...found.values()];
        go(path); continue;
      }
      if (![...form.elements].some((e) => e.type === "hidden" && e.value === d.id)) { closeAll(); continue; } // a new record for this person
      const empty = [...form.elements].find((e) => visible(e) && e.willValidate && !e.validity.valid);
      if (empty) {
        const fills = [...form.elements].some((e) => visible(e) && /^(INPUT|TEXTAREA)$/.test(e.tagName) && !/radio|checkbox|date/.test(e.type) && e.value);
        if (fills && !JSON.parse(data).form) say("empty" + was.type, `correcting one of "${was.type}" opens with "${(empty.closest("label")?.firstChild?.textContent || empty.name).trim().slice(0, 30)}" empty or refused, although it was saved. Fill every field from the record: value="\${esc(e.name)}", options(s.people, e.who)`);
        closeAll(); continue;
      }
      form.requestSubmit();
      const old = byId(JSON.parse(before)), now = byId(snap());
      const gone = [...old.values()].filter((x) => !now.has(x.r.id)), added = [...now.values()].filter((x) => !old.has(x.r.id)), bare = (x) => JSON.stringify({ ...x.r, id: 0 });
      // A form that fills in what was still open (sent home, closed) is the next step, not a correction.
      const own = now.get(d.id)?.r ?? {}, step = Object.keys(own).some((k) => plain(own[k]) !== plain(was.r[k]) && (!plain(was.r[k]) || typeof own[k] === "object"));
      if (step || added.length > gone.length) { if (!reset(before)) return [...found.values()]; go(path); continue; }
      canFix.add(was.type);
      const lost = gone.filter((x) => !added.some((y) => bare(y) === bare(x)));
      for (const x of lost) say("lost" + was.type, `opening one of "${was.type}" and saving it without changing anything removes or rewrites another record (${x.type}: ${bare(x).slice(0, 110)}). Whatever is written again must come out the same`);
      for (const [id, x] of now) for (const k of new Set([...Object.keys(x.r), ...Object.keys(old.get(id)?.r ?? x.r)])) {
        const a = old.get(id)?.r[k], b = x.r[k];
        if (!old.has(id) || /^(updated|edited|changed|saved|touched|note|text|label)/i.test(k) || !plain(a) || plain(a) === plain(b)) continue;
        say(`${was.type}.${x.type}.${k}`, `opening one of "${was.type}" and saving it without changing anything turns ${k} of ${id === d.id ? "it" : `another record (${x.type})`} from ${JSON.stringify(a) ?? "nothing"} into ${JSON.stringify(b) ?? "nothing"}. ${id === d.id ? "Put what was saved into the field, and keep what the form doesn't ask" : "Change only what belongs to it"}`);
      }
      if (!reset(before)) return [...found.values()];
      // A real correction has to reach the money written with the record: another customer, another price or number of nights.
      const tied = (s) => all(s).filter((x) => x.r.id !== d.id && (x.r.of === d.id || x.r.job === d.id) && "amount" in x.r);
      const bill = (s) => tied(s).filter((x) => x.r.kind === "charge" || x.r.kind === "less").map((x) => x.r.amount).join();
      if (tied(JSON.parse(before)).length) for (const what of ["who", "price"]) {
        go(path); twin(data)?.click(); form = [...document.querySelectorAll("dialog[open] form")].find(visible);
        const field = form && [...form.elements].find((e) => visible(e) && !e.disabled && !e.readOnly && (what === "who" ? e.tagName === "SELECT" && e.value && plain(was.r.who) === e.value
          : e.tagName === "INPUT" && /price|rate|percent|discount|nights|qty|pieces|plates|amount/i.test(e.name) && Number(e.value) > 0));
        if (!field) { closeAll(); continue; }
        const from = field.value, to = what === "who" ? [...field.options].find((o) => o.value && o.value !== from && !o.disabled)?.value : String(Number(from) + 1);
        if (!to) { closeAll(); continue; }
        field.value = to; field.dispatchEvent(new Event("input", { bubbles: true })); field.dispatchEvent(new Event("change", { bubbles: true }));
        form.requestSubmit();
        const after = snap(), name = (field.closest("label")?.firstChild?.textContent || field.name).trim().slice(0, 30), saved = byId(after).get(d.id)?.r;
        if (saved && JSON.stringify(saved) !== JSON.stringify(was.r)) {
          const behind = what === "who" && tied(after).find((x) => x.r.who === from);
          if (behind) say("behind" + was.type, `moving one of "${was.type}" to another person leaves its money with the old one (${behind.type}, ${behind.r.amount}). Whatever was written with it goes along`);
          if (what === "price" && bill(JSON.parse(before)) && bill(after) === bill(JSON.parse(before))) say("bill" + was.type, `correcting "${name}" of one of "${was.type}" from ${from} to ${to} is saved, but its bill stays as it was (${bill(after)}). Write the bill again when the record is corrected (also: in screen.js does that), or say in the form that it doesn't change`);
        }
        if (!reset(before)) return [...found.values()];
      }
      go(path); twin(data)?.click(); form = [...document.querySelectorAll("dialog[open] form")].find(visible);
      const del = form && [...form.closest("dialog").querySelectorAll("button")].find((b) => /delete|remove/i.test(b.textContent));
      if (del) {
        del.click();
        const left = snap(), ids = new Set(byId(left).keys()), dropped = [...old.keys()].filter((id) => !ids.has(id));
        const stray = all(left).find((x) => Object.entries(x.r).some(([k, v]) => k !== "id" && dropped.includes(v)));
        if (stray) say("stray" + was.type, `deleting one of "${was.type}" leaves a record that still belongs to it (${stray.type}: ${JSON.stringify(stray.r).slice(0, 110)}), so the money goes on counting for something that is gone. Refuse it and say what to delete first, or take it along`);
        if (!reset(before)) return [...found.values()];
      }
      go(path);
    }
  }
  const s = book.get(), never = [...new Set(all(s).filter((x) => !x.r.of && !canFix.has(x.type) && ("kind" in x.r || "date" in x.r || "phone" in x.r)).map((x) => x.type))];
  if (canFix.size && never.length) say("never", `a saved record of ${never.slice(0, 5).map((t) => `"${t}"`).join(", ")} can't be corrected or deleted anywhere, so one typing mistake counts for ever. Show each one with its day where the person looks for it, with data-do="edit" data-id="…" (screen.js finds the form that made it) or data-do="remove"`);
  return [...found.values()].slice(0, 5);
}

// Runs in the page, on a phone: what the judges kept missing on the first screen of apps that passed every other check.
function firstScreen() {
  const found = [], main = document.querySelector("main"), owing = globalThis.Money?.whoOwes(store.get().entries ?? []) ?? [];
  if (owing.length && main && !/₹|\bRs\b/.test((document.querySelector("#answer")?.innerText ?? "") + main.innerText))
    found.push(`${owing.length} ${owing.length === 1 ? "person owes" : "people owe"} money, but the first screen shows no amount at all. Put a short list there: who, how much, since when, with the button that takes the money`);
  // 19 of 28 test apps kept the khata's headline, for a market stall, a band and a pump: the day's work stood under the debts.
  const big = document.querySelector("#answer .big"), said = (document.querySelector("#answer")?.innerText ?? "").replace(/\s+/g, " "), at = big ? said.indexOf(big.innerText.replace(/\s+/g, " ").trim()) : -1;
  const work = Object.entries(store.get()).filter(([k, v]) => Array.isArray(v) && !["people", "entries"].includes(k) && v.some((r) => /^\d{4}-\d\d-\d\d/.test(r?.day ?? r?.date ?? r?.from ?? r?.start ?? ""))).map(([k]) => k);
  if (at >= 0 && work.length && /₹|\bRs\b/.test(big.innerText) && /\bow(e|es|ed|ing)\b|\bcollect\b|udhaa?r/i.test(said.slice(0, at + big.innerText.length + 40)))
    found.push(`the first screen opens with what people owe, as the starter khata does, but this app also has ${work.slice(0, 3).join(", ")}. Put at the top, large, what goes on now or has to be done today (the job that runs, what goes out, who is missing), with the button this person presses most, and the debts under it as a short list`);
  const wall = main && [...main.querySelectorAll("*")].find((e) => e.children.length >= 8 && e.getBoundingClientRect().height > 520
    && new Set([...e.children].map((c) => Math.round(c.getBoundingClientRect().left))).size > 1 && [...e.children].every((c) => c.tagName === e.children[0].tagName && c.innerText.length < 40));
  if (wall) found.push(`${wall.children.length} tiles fill ${Math.round(wall.getBoundingClientRect().height)} pixels of the first screen, most of them saying little, and push today's work and the money out of sight. Make them small (four or five in a row, the free ones only a number) so that all of them fit in a third of the screen`);
  return found;
}

// Runs in the page: a list that must be chosen from and has nothing to choose, so the form can never be saved.
function emptyList() {
  const e = [...document.querySelectorAll("dialog[open] select[required]")].find((s) => s.getClientRects().length && ![...s.options].some((o) => o.value && !o.disabled));
  return e ? (e.closest("label")?.firstChild?.textContent || e.name || "list").trim().slice(0, 30) : null;
}

// Runs in the page: is the open form without a single value a person typed before?
function blankForm() {
  const f = [...document.querySelectorAll("dialog[open] form, form")].find((e) => e.getClientRects().length);
  const typed = f ? [...f.querySelectorAll("input:not([type]), input[type=text], input[type=number], input[type=tel], textarea")].filter((e) => e.getClientRects().length) : [];
  return typed.length > 0 && typed.every((e) => !e.value);
}

// Runs in the page: did the last click change anything a person or the browser would notice?
const WATCH = `(() => { if (window.__dcSame) return; let n = 0;
  for (const [o, k] of [[window, 'open'], [window, 'print'], [navigator, 'share'], [navigator.clipboard ?? {}, 'writeText'], [URL, 'createObjectURL'], [document, 'execCommand'], [HTMLInputElement.prototype, 'click'], [HTMLAnchorElement.prototype, 'click'], [HTMLInputElement.prototype, 'showPicker']])
    try { const f = o[k]; if (f) o[k] = function (...a) { n++; return f.apply(this, a); }; } catch {}
  document.addEventListener('scroll', () => n++, true); document.addEventListener('focusin', () => n++, true);
  // What is on the page, not whether it was drawn again: a tap that only redraws the same list does nothing for anybody.
  const state = () => n + '|' + document.documentElement.outerHTML + [...document.querySelectorAll('input, select, textarea')].map((e) => e.value + e.checked).join() + '|' + location.href + '|' + JSON.stringify(localStorage) + JSON.stringify(sessionStorage) + scrollY;
  let last = ''; window.__dcMark = () => { last = state(); }; window.__dcSame = () => last === state(); })()`;

// Runs in the page: a button that should do something now. The tab or choice that is on already may stay silent, and so may a
// form's own submit button (the browser asks for the empty fields first).
function pressable(e) {
  window.__dcMark?.();
  if (!e || e.tagName !== "BUTTON" || e.closest("nav, [role=tablist], [inert]") || (e.form && e.type === "submit")) return false;
  return !["aria-current", "aria-selected", "aria-pressed", "aria-checked"].some((a) => e.hasAttribute(a)) && !/\b(active|selected|current|on|is-\w+)\b/.test(e.className) && !/^undo$/i.test(e.textContent.trim()); // there may be nothing to undo
}

// Runs in the page: does it show the date `shift` ms from now, in a common written form?
function dateShown(shift) {
  const d = new Date(Date.now() + shift), p = (n) => String(n).padStart(2, "0"), n = d.getDate(), m = d.getMonth() + 1;
  const ms = d.toLocaleString("en", { month: "short" }), ml = d.toLocaleString("en", { month: "long" });
  return [`${n} ${ms}`, `${ms} ${n}`, `${n} ${ml}`, `${ml} ${n}`, `${d.getFullYear()}-${p(m)}-${p(n)}`, `${p(n)}/${p(m)}/${d.getFullYear()}`, `${n}/${m}/${d.getFullYear()}`]
    .some((s) => new RegExp(`(^|[^0-9A-Za-z])${s.replaceAll("/", "\\/")}($|[^0-9A-Za-z])`).test(document.body.innerText));
}

// Runs in the page, on the first screen at phone width: the marks of a dashboard that would suit any business.
function genericLook() {
  const visible = (e) => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && r.top + scrollY < 1000; };
  const text = (e) => e.innerText.trim().replace(/\s+/g, " ");
  const boxed = (e) => { const s = getComputedStyle(e); return s.boxShadow !== "none" || parseFloat(s.borderTopWidth) > 0 || !/^rgba\(0, 0, 0, 0\)$/.test(s.backgroundColor); };
  // A number box holds a label and one amount, nothing else. Day cells ("Mon 12") and buttons are not number boxes.
  const isBox = (e) => visible(e) && boxed(e) && !e.closest("button, a, table, nav, dialog, form") && !e.querySelector("button, a, input, select") && text(e).length < 70
    && [...e.querySelectorAll("*")].some((c) => !c.children.length && /^[~\u20b9$+-]*\s*\d[\d,.]*(\s*(\/\s*\d+|%|\w{1,8}))?$/.test(text(c))) && /[a-z]{4,}/i.test(text(e));
  const label = (e) => text(e).replace(/[~\u20b9$]?\s*\d[\d,.]*(\s*\/\s*\d+)?/g, "").trim().slice(0, 25);
  // Small boxes under one much larger number are fine: that number leads.
  const size = (e) => parseFloat(getComputedStyle(e).fontSize), numbers = (root) => [...root.querySelectorAll("*")].filter((e) => !e.children.length && /\d/.test(e.textContent) && visible(e));
  const led = (kids) => { const top = kids[0].getBoundingClientRect().top, most = Math.max(...kids.flatMap(numbers).map(size)); return numbers(document.body).some((e) => e.getBoundingClientRect().top < top && size(e) >= most * 1.5); };
  let boxes = null;
  for (const parent of document.querySelectorAll("body *")) {
    const kids = [...parent.children].filter(isBox), tops = new Set(kids.map((k) => Math.round(k.getBoundingClientRect().top)));
    if (kids.length >= 3 && kids.length <= 8 && tops.size < kids.length && new Set(kids.map(label)).size === kids.length && !led(kids)) { boxes = kids.map(label).slice(0, 4); break; }
  }
  const title = [...document.querySelectorAll("h1, h2, h3, h4, [class*=title], [class*=heading]")].filter(visible).map(text).find((t) => /^(quick actions?|recent activity|at a glance|dashboard|dashboard overview|key metrics|quick stats)$/i.test(t));
  return { boxes, title };
}

// Runs in the page: a value the code got wrong, standing on screen as text ("NaN crates", "Since undefined"). Gives the line, or null.
function brokenValue() {
  return document.body.innerText.split("\n").find((l) => /\bNaN\b|\bundefined\b|\[object Object\]|Invalid Date/.test(l))?.trim().slice(0, 80) ?? null;
}

// Runs in the page: a date standing on screen the way it is saved. A date somebody has to type or a file name is not one.
function savedDate() {
  return document.body.innerText.match(/(?<![\w-])20\d\d-[01]\d-[0-3]\d(?![\w-])/)?.[0] ?? null;
}

// Runs in the page: a number box in which neither 5 nor 10 can be saved (min 0.1 with step 0.5 allows 0.1, 0.6 ... 9.6, 10.1). Gives its label, or null.
function oddStep() {
  const e = [...document.querySelectorAll("input[type=number][step][min]")].find((e) => {
    const min = Number(e.min), step = Number(e.step), max = e.max === "" ? Infinity : Number(e.max), fits = (n) => Math.abs((n - min) / step - Math.round((n - min) / step)) < 1e-6;
    return step > 0 && step < 5 && max >= 10 && min < 1 && !fits(5) && !fits(10);
  });
  return e ? (e.labels?.[0]?.innerText || e.name || e.id || "a number box").trim().slice(0, 40) + ` (min ${e.min}, step ${e.step})` : null;
}

// Runs in the page: an open dialog has no button to leave it. A phone has no Escape key. Gives its heading, or null.
function noWayOut() {
  const leaves = (d) => [...d.querySelectorAll("button, [role=button], a, input[type=submit], input[type=button]")].some((b) => /^(x|\u00d7|\u2715|\u2716|\u2190)$|^\W*(close|cancel|back|go back|done|not now|keep|no|ok|okay|dismiss|later|leave|got it)\b(?! (site|month|book|the (site|month|book)))/i.test(`${b.innerText || b.value || ""}`.trim()) || /\b(close|cancel|dismiss)\b|\.close\(|close(dialog|modal|dlg)/i.test(`${b.ariaLabel ?? ""} ${b.title} ${b.className} ${b.id} ${b.getAttribute("onclick") ?? ""}`));
  const d = [...document.querySelectorAll("dialog[open]")].find((d) => d.getClientRects().length && !leaves(d));
  return !d ? null : (d.querySelector("h1, h2, h3, h4")?.innerText || d.innerText).trim().split("\n")[0].slice(0, 50) || "a dialog";
}

// Runs in the page as it opened: true when there are records but nothing except a title and buttons to see.
function emptyScreen() {
  const seen = (e) => e.getClientRects().length > 0;
  if ([...document.querySelectorAll("canvas, svg, img, input, textarea, select")].some((e) => seen(e) && !e.closest("header, nav, button, dialog"))) return false;
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  let words = "";
  while (walker.nextNode()) { const e = walker.currentNode.parentElement; if (seen(e) && !e.closest("header, nav, button, script, style, h1, h2, dialog")) words += walker.currentNode.textContent.trim(); }
  return words.length < 25;
}

// Runs in the page: a table with four or more columns that doesn't fit a phone. Gives its headings, or null.
function squeezedTable() {
  for (const t of document.querySelectorAll("table")) {
    const r = t.getBoundingClientRect(), heads = [...(t.rows[0]?.cells ?? [])];
    if (!r.width || !r.height || heads.length < 4 || getComputedStyle(t.rows[0]).display !== "table-row") continue;
    let box = t.parentElement;
    while (box && box !== document.body && !/auto|scroll|hidden/.test(getComputedStyle(box).overflowX)) box = box.parentElement;
    const lines = (c) => { const range = document.createRange(); range.selectNodeContents(c); return new Set([...range.getClientRects()].map((q) => Math.round(q.top / 8))).size; };
    const wide = r.width > (box ? box.clientWidth : innerWidth) + 4 || r.right > innerWidth + 4;
    if (wide || [...t.rows].slice(0, 8).some((row) => [...row.cells].some((c) => !c.querySelector("button, br, div, small, p") && lines(c) >= 3))) return heads.map((h) => h.innerText.trim().replace(/\s+/g, " ")).filter(Boolean).slice(0, 6).join(", ");
  }
  return null;
}

// Runs in the page at phone width: a word cut in two because its box is too narrow, or large text past the edge. Gives the text and why, or null.
function brokenWords() {
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT), range = document.createRange();
  let looked = 0;
  while (walker.nextNode() && looked < 400) {
    const node = walker.currentNode, e = node.parentElement, text = node.textContent;
    if (!/\p{L}{4}/u.test(text) || e.closest("script, style, svg, nav, option") || !e.getClientRects().length || getComputedStyle(e).visibility === "hidden") continue;
    looked++;
    for (const word of text.matchAll(/\p{L}{4,14}/gu)) {
      range.setStart(node, word.index); range.setEnd(node, word.index + word[0].length);
      const parts = [...range.getClientRects()].filter((r) => r.width > 0);
      if (!parts.length) continue;
      if (new Set(parts.map((r) => Math.round(r.top / 6))).size > 1) return `"${word[0]}" is cut into ${parts.length} pieces, one under the other`;
      let box = e; // text in a strip that scrolls sideways may lie outside the screen
      while (box && box !== document.body && !/auto|scroll/.test(getComputedStyle(box).overflowX)) box = box.parentElement;
      if ((!box || box === document.body) && parts[0].left < document.documentElement.clientWidth && parts[0].right > document.documentElement.clientWidth + 3) return `"${word[0]}" runs off the right edge`;
    }
  }
  const cut = [...document.querySelectorAll("body *")].filter((e) => !e.closest("nav, select") && getComputedStyle(e).textOverflow === "ellipsis" && e.clientWidth > 0 && e.clientWidth < 130 && e.scrollWidth > e.clientWidth + 2);
  if (cut.length >= 3) return `"${cut[0].innerText.trim().slice(0, 40)}" and ${cut.length - 1} more end in "…", so nobody can read who it is (columns side by side are too narrow for names: one list in order of time does it, .agenda in look.css)`;
  return null;
}

// True as soon as the page shows something, nothing in it has changed for 150 ms and no timer or request of its own is still to come (CLOCK counts
// them). Otherwise false after 600 ms. Waiting 600 ms at each of twenty openings was a third of a check.
const SETTLED = `new Promise((done) => {
  const start = Date.now(); let last = start;
  const see = new MutationObserver(() => { last = Date.now(); }); see.observe(document, { subtree: true, childList: true, characterData: true, attributes: true });
  const tick = setInterval(() => {
    const now = Date.now(), ok = now - last >= 150 && !globalThis.__dcPending && !!document.body?.innerText.trim();
    if (ok || now - start > 600) { clearInterval(tick); see.disconnect(); done(ok); }
  }, 30);
})`;

const FROZEN = "the page stopped answering";

// Opens a page in a headless browser with an empty profile. Throws when there is no browser to use.
// onError gets every uncaught error in the page, onDialog the text of every alert or confirm (both are accepted).
export async function openBrowser(htmlFile, { onError = () => {}, onDialog = () => {}, patience = 30_000, built = false } = {}) {
  const browser = findBrowser();
  if (!browser || typeof WebSocket !== "function") throw new Error("no Chrome or Edge found, or this Node has no WebSocket");
  const profile = mkdtempSync(join(tmpdir(), "deepcraft-page-"));
  const proc = spawn(browser, ["--headless=new", "--disable-gpu", "--no-first-run", "--no-default-browser-check", "--remote-debugging-port=0",
    `--user-data-dir=${profile}`, "--window-size=390,844", ...(built ? ["--allow-file-access-from-files"] : []), "about:blank"], { stdio: ["ignore", "ignore", "pipe"] });
  let ws;
  const close = async () => {
    try { ws?.close(); } catch {}
    proc.kill();
    await sleep(300);
    try { rmSync(profile, { recursive: true, force: true }); } catch {}
  };
  try {
    const wsUrl = await new Promise((res, rej) => {
      let buf = "";
      const t = setTimeout(() => rej(new Error("browser did not start")), 15000);
      proc.stderr.on("data", (d) => { buf += d; const m = buf.match(/DevTools listening on (ws:\/\/\S+)/); if (m) { clearTimeout(t); res(m[1]); } });
      proc.on("exit", () => rej(new Error("browser exited")));
    });
    const port = new URL(wsUrl).port;
    let page;
    for (let i = 0; i < 20 && !page; i++) {
      page = (await (await fetch(`http://127.0.0.1:${port}/json/list`)).json()).find((t) => t.type === "page");
      if (!page) await sleep(250);
    }
    ws = new WebSocket(page.webSocketDebuggerUrl);
    await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });
    let id = 0;
    const waiting = new Map();
    let loaded = () => {};
    ws.onmessage = (e) => {
      const msg = JSON.parse(e.data);
      if (msg.id && waiting.has(msg.id)) { waiting.get(msg.id)(msg.result ?? {}); waiting.delete(msg.id); }
      if (msg.method === "Runtime.exceptionThrown") {
        const d = msg.params.exceptionDetails;
        const what = (d.exception?.description ?? d.text ?? "error").split("\n")[0];
        const where = [...(d.exception?.description ?? "").matchAll(/^\s+at ([\w$.]+) \(/gm)].slice(0, 2).map((m) => m[1]).join(" < ");
        onError(what + (built ? where && ` (in ${where})` : d.url ? ` (${d.url.split("/").pop()} line ${d.lineNumber + 1})` : ""));
      }
      if (msg.method === "Page.javascriptDialogOpening") onDialog(msg.params.message ?? ""), send("Page.handleJavaScriptDialog", { accept: true, promptText: "1" }).catch(() => {});
      if (msg.method === "Page.loadEventFired") loaded();
    };
    // Never waits for ever: a page in an endless loop or a browser that died would hang the check, and the agent with it.
    const send = (method, params = {}) => new Promise((res, rej) => {
      const n = ++id;
      const stop = (why) => { clearTimeout(t); waiting.delete(n); rej(new Error(why)); };
      const t = setTimeout(stop, patience, FROZEN);
      waiting.set(n, Object.assign((r) => { clearTimeout(t); res(r); }, { stop }));
      if (ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify({ id: n, method, params })); else stop("the browser closed");
    });
    ws.onclose = () => { for (const w of [...waiting.values()]) w.stop("the browser closed"); };
    const evaluate = async (expression) => (await send("Runtime.evaluate", { expression, returnByValue: true, awaitPromise: true })).result?.value;
    const open = async () => { const done = new Promise((r) => { loaded = r; }); await send("Page.navigate", { url: pathToFileURL(htmlFile).href }); const late = setTimeout(loaded, 8000); await done; clearTimeout(late); if (!(await evaluate(SETTLED))) await sleep(200); }; // a timer left running kept every check alive for seconds after its last answer
    await send("Runtime.enable");
    await send("Page.enable");
    await send("Page.addScriptToEvaluateOnNewDocument", { source: CLOCK });
    return { send, evaluate, open, close };
  } catch (e) {
    await close();
    throw e;
  }
}

// Only for apps on store.js: corrections, deletions and what the first screen shows. `page` comes from openBrowser().
export async function pastFindings({ evaluate, open, send }) {
  if (!(await evaluate("typeof store !== 'undefined' && !!store?.undo"))) return { errors: [], look: [] };
  await evaluate("localStorage.clear()"); await open();
  await evaluate("window.confirm = () => true");
  const errors = (await evaluate(`(${tryThePast})()`)) ?? [];
  await send("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
  await open();
  const look = (await evaluate(`(${firstScreen})()`)) ?? [];
  await send("Emulation.clearDeviceMetricsOverride");
  return { errors, look };
}

// The skill's store.js, unchanged: it never writes over data it couldn't read (its own tests prove that), and pressing every button to see it takes 6 seconds.
function onReadyStore(htmlFile) {
  const text = (path) => readFileSync(path, "utf8").replace(/\r/g, "");
  try { return text(join(dirname(htmlFile), "store.js")) === text(new URL("../assets/store.js", import.meta.url)); } catch { return false; }
}

export async function smokeFindings(htmlFile, { maxClicks = 40, patience, built } = {}) {
  const errors = [];
  const dialogs = [];
  let step = "on load", page;
  try {
    page = await openBrowser(htmlFile, {
      onError: (what) => { const text = `${step}: ${what}${/read only property|not extensible/.test(what) ? ". What store.get() gives is read-only: sort a copy ([...list].sort()), and change records only inside store.change((s) => ...), found again from s" : ""}`; if (!errors.includes(text)) errors.push(text); },
      onDialog: (text) => dialogs.push(text),
      patience, built,
    });
    const { evaluate, open } = page;
    // Uses the page (clicks, fills and submits forms) until it tries to save; the caller counts saves in __dcTries.
    const useUntilSaved = async () => {
      const saved = () => evaluate("window.__dcTries");
      for (let i = 0; i < 25 && !(await saved()); i++) {
        if (!(await evaluate(CLICK_NEXT))) break;
        await sleep(150);
        for (const later of [false, true]) {
          if ((await saved()) || !(await evaluate(`(${fillAndSubmit})(${later})`))) break;
          await sleep(200);
        }
        if (!(await evaluate("location.protocol === 'file:'"))) break;
      }
    };
    const RECORDS = `Object.entries(localStorage).filter(([, v]) => /^[[{]/.test(v) && v.length > 20)`;
    await open();
    const firstSaved = (await evaluate(RECORDS)) ?? []; // the clicks below may empty it ("Start fresh", "Clear")
    if (firstSaved.length && (await evaluate(`(${emptyScreen})()`))) {
      await sleep(1000); // something may still be loading
      if (await evaluate(`(${emptyScreen})()`)) errors.push("the page opens empty: there are saved records, but the first screen shows none of them, only a title and buttons. Call the function that draws the page at the end of your script, and look at the page as it opens");
    }
    // A `display` rule in the CSS beats the hidden attribute, so the "hidden" bar or dialog is on screen anyway.
    const shown = (await evaluate(`[...document.querySelectorAll('[hidden]:not([hidden=until-found])')].filter((e) => getComputedStyle(e).display !== 'none' && (e.getClientRects().length || e.closest('dialog:not([open])'))).map((e) => e.tagName.toLowerCase() + (e.id ? '#' + e.id : e.classList[0] ? '.' + e.classList[0] : '')).slice(0, 3)`)) ?? [];
    if (shown.length)
      errors.push(`${shown.join(", ")} has the hidden attribute but is on screen (or will be, once its dialog opens), because a display rule in the CSS (such as .toast { display: flex }) wins over hidden. Add [hidden] { display: none !important; } to the CSS`);

    if (await evaluate("typeof keepAbove === 'function' && !!document.querySelector('dialog') && !document.querySelector('[data-above]')"))
      errors.push("nobody can tap Undo or read a message while a dialog is open, because the dialog covers the rest of the page. Write one empty <div id=\"bar\"></div> in the page itself, draw the Undo button and the messages inside it, and call keepAbove(document.getElementById(\"bar\")) once, right after createStore(). It has to be an element that is always there: one made only when there is something to undo doesn't exist yet at that moment");

    await page.send("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
    const look = [], generic = (await evaluate(`(${genericLook})()`)) ?? {};
    if (!generic.boxes) { // stacked on a phone, side by side on a laptop: the same boxes
      await page.send("Emulation.setDeviceMetricsOverride", { width: 1100, height: 800, deviceScaleFactor: 1, mobile: false });
      generic.boxes = (await evaluate(`(${genericLook})()`))?.boxes;
      await page.send("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
    }
    if (generic.boxes)
      look.push(`the first screen opens with a grid of number boxes (${generic.boxes.join(", ")}), the look of every generated dashboard. Keep the one number this person opens the app for, large, with the reason in words under it. Below it name the people or things to act on today, each with its button. Move the other numbers to the screens they belong to, or into one sentence`);
    if (generic.title)
      look.push(`the first screen has a part called "${generic.title}", which would suit any business. Put each button beside the thing it acts on (Collect next to the person who owes), and name a part by what it holds ("Owes you money", "Going out today")`);
    const rawDate = await evaluate(`(${savedDate})()`);
    if (rawDate) look.push(`the first screen shows a date the way it is saved ("${rawDate}"). Write it the way people say it: "1 Dec" (Money.day(key) in money.js does it), and "today" or "5 days" where that is what matters`);
    let squeezed = await evaluate(`(${squeezedTable})()`), broken = await evaluate(`(${brokenWords})()`);
    let wrong = null;
    const told = {};
    const seeWrong = async () => {
      if (!told.odd && (told.odd = await evaluate(`(${oddStep})()`))) errors.push(`the number box "${told.odd}" refuses whole numbers such as 5 and 10: the browser counts the steps from min. Use min="0" step="any" and check the amount in the code that saves`);
      if (!told.stuck && (told.stuck = await evaluate(`(${noWayOut})()`))) errors.push(`${step}: the dialog "${told.stuck}" has no button to leave it, and a phone has no Escape key. Give every dialog a Close or Cancel button, and close it after a save`);
      if (wrong) return; wrong = await evaluate(`(${brokenValue})()`); if (wrong) errors.push(`${step}: the screen shows "${wrong}". A number or name is worked out from a field that isn't there or has another name (compare the names in the sample data, in the form and in the sum)`); };
    await seeWrong();

    await evaluate(WATCH);
    const dead = new Set(), pressed = new Set(), total = (await evaluate(`${CLICKABLES}.length`)) ?? 0;
    for (let i = 0; i < Math.min(total, maxClicks); i++) {
      // The name first, then the click, so an error or a freeze is reported on this button and not on the one before.
      const label = await evaluate(`(() => { const e = ${CLICKABLES}[${i}];
        return e ? (e.getAttribute('aria-label') || e.textContent || e.value || e.tagName).trim().replace(/\\s+/g, ' ').slice(0, 40) : null; })()`);
      if (label === null || label === undefined) break;
      step = `clicking "${label}"`; pressed.add(label);
      const mayBeDead = await evaluate(`(${pressable})(${CLICKABLES}[${i}])`), said = dialogs.length, before = errors.length;
      await evaluate(`(() => { const e = ${CLICKABLES}[${i}]; if (!e) return;
        if (e.tagName === 'SELECT') { e.selectedIndex = (e.selectedIndex + 1) % Math.max(1, e.options.length); e.dispatchEvent(new Event('change', { bubbles: true })); }
        else e.click(); })()`);
      await sleep(150);
      if (mayBeDead && dialogs.length === said && errors.length === before && (await evaluate("window.__dcSame?.()"))) dead.add(label);
      if (!told.blank && /^(edit|correct)\b/i.test(label) && (await evaluate(`(${blankForm})()`))) errors.push(told.blank = `${step}: the form opens empty, so saving adds a second record and the wrong one stays. Put what was saved into its fields (value="…") with the old id, and save it over the old record`);
      if (!told.list) { const list = await evaluate(`(${emptyList})()`); if (list) errors.push(told.list = `${step}: the form asks to choose from "${list}", but there is nothing in the list, so it can never be saved. Fill it from what is stored (in screen.js: fields: (s, id, e) => …, options(s.people, id)). If nothing is there yet, say what to add first instead of opening the form`); }
      if (!(await evaluate("location.protocol === 'file:'"))) { await open(); await evaluate(WATCH); }
      squeezed ??= await evaluate(`(${squeezedTable})()`);
      broken ??= await evaluate(`(${brokenWords})()`);
      await seeWrong();
    }
    // The loop above goes by position and often ends before the tabs: one app crashed on "Month" and was called clean.
    const TABS = `[...document.querySelectorAll('nav button, nav [role=tab], nav a[href^="#"], [role=tablist] [role=tab]')].filter((e) => e.getClientRects().length)`;
    const tabs = Math.min((await evaluate(`${TABS}.length`)) ?? 0, 8);
    for (let t = 0; t < tabs; t++) {
      step = "opening a tab";
      await evaluate("localStorage.clear()"); // as on the very first open: once saved, broken sample records are dropped and the crash is gone
      await open(); await evaluate(WATCH);
      const tab = await evaluate(`(() => { const e = ${TABS}[${t}]; return e ? (e.getAttribute('aria-label') || e.textContent).trim().replace(/\\s+/g, ' ').slice(0, 40) : ''; })()`);
      step = `opening the tab "${tab}"`;
      await evaluate(`${TABS}[${t}]?.click()`);
      await sleep(120);
      squeezed ??= await evaluate(`(${squeezedTable})()`); broken ??= await evaluate(`(${brokenWords})()`);
      await seeWrong();
      // The buttons only this tab has, each name once.
      for (let i = 0; i < 12; i++) {
        const label = await evaluate(`(() => { const known = (window.__dcSeen ??= new Set(${JSON.stringify([...pressed])})), name = (e) => (e.getAttribute('aria-label') || e.textContent || e.value || e.tagName).trim().replace(/\\s+/g, ' ').slice(0, 40);
          const e = ${CLICKABLES}.find((e) => e.tagName === 'BUTTON' && !e.closest('nav, dialog') && !known.has(name(e))); if (!e) return null; known.add(name(e)); window.__dcNext = e; return name(e); })()`);
        if (label === null || label === undefined) break;
        pressed.add(label);
        step = `opening the tab "${tab}" and clicking "${label}"`;
        const mayBeDead = await evaluate(`(${pressable})(window.__dcNext)`), said = dialogs.length, before = errors.length;
        await evaluate("window.__dcNext.click()");
        await sleep(120);
        if (mayBeDead && dialogs.length === said && errors.length === before && (await evaluate("window.__dcSame?.()"))) dead.add(label);
        if (!told.blank && /^(edit|correct)\b/i.test(label) && (await evaluate(`(${blankForm})()`))) errors.push(told.blank = `${step}: the form opens empty, so saving adds a second record and the wrong one stays. Put what was saved into its fields (value="…") with the old id, and save it over the old record`);
        if (!told.list) { const list = await evaluate(`(${emptyList})()`); if (list) errors.push(told.list = `${step}: the form asks to choose from "${list}", but there is nothing in the list, so it can never be saved. Fill it from what is stored (in screen.js: fields: (s, id, e) => …, options(s.people, id)). If nothing is there yet, say what to add first instead of opening the form`); }
        if (!(await evaluate("location.protocol === 'file:'"))) break;
        await seeWrong();
        await evaluate(`document.querySelectorAll('dialog[open]').forEach((d) => d.close())`);
        await evaluate(`(() => { const e = ${TABS}[${t}]; if (e && !e.hasAttribute('aria-current')) e.click(); })()`); // the button may have led elsewhere
      }
    }
    if (dead.size)
      errors.push(`pressing ${[...dead].slice(0, 5).map((l) => `"${l}"`).join(", ")} does nothing at all: no dialog, no change on the page, nothing saved. Give it its job, or take it off the page`);
    if (squeezed)
      look.push(`a table (${squeezed}) doesn't fit a phone: its words break over three lines or it runs off the side. Under 600px make each row a block: the name and the amount on the first line, the rest in small text under it, then the button`);
    if (broken)
      look.push(`on a phone the text ${broken}. Give it the room: buttons on a line of their own under the name (flex-wrap), and in a large headline only the figure large, the word after it small`);
    await page.send("Emulation.clearDeviceMetricsOverride");

    step = "putting something old right";
    const old = await pastFindings(page);
    errors.push(...old.errors); look.push(...old.look);

    // A save that fails (storage full or blocked) must be told to the person, not lost quietly.
    step = "saving while storage is full";
    await open();
    await evaluate(`(() => { window.__dcTries = 0; window.__dcText = [];
      Storage.prototype.setItem = function () { window.__dcTries++; throw new DOMException("The quota has been exceeded.", "QuotaExceededError"); };
      new MutationObserver((ms) => ms.forEach((m) => { m.addedNodes.forEach((n) => window.__dcText.push(n.textContent || "")); if (m.type === "characterData") window.__dcText.push(m.target.data); }))
        .observe(document.body, { childList: true, subtree: true, characterData: true }); })()`);
    const errorsBefore = errors.length, dialogsBefore = dialogs.length;
    await useUntilSaved();
    if (await evaluate("window.__dcTries")) {
      await sleep(400);
      const said = [...((await evaluate("[...window.__dcText, document.body.innerText]")) ?? []), ...dialogs.slice(dialogsBefore)].join(" ");
      const told = /(couldn.?t|could not|can.?t|cannot|not|unable to|failed to|fail(ed)? to)\s+(be\s+)?sav|save[ds]?\s+fail|storage\s+(is\s+)?full|out of (storage|space)|not saved|isn.?t saved|wasn.?t saved/i.test(said);
      if (!told && errors.length === errorsBefore)
        errors.push(`when saving failed (storage full or blocked), the page said nothing, so the person thinks it was saved and loses it on the next open. Catch the error where you save, keep the change on screen, and show a message such as "Couldn't save on this phone. Your last change will be lost if you close this page"`);
    }

    // A page left open past midnight must move to the new day, not keep counting yesterday.
    step = "leaving the page open past midnight";
    await open();
    if (await evaluate(`(${dateShown})(0)`)) {
      await evaluate("__deepcraftAdvance(864e5)");
      await sleep(600);
      if (!(await evaluate(`(${dateShown})(0)`)) && (await evaluate(`(${dateShown})(-864e5)`)))
        errors.push(`after the page stayed open past midnight, it still shows yesterday's date, so today's counts and anything recorded "today" land on the wrong day. Work out today's date each time it is used, and render again when the page becomes visible (visibilitychange), not once when the page loads`);
    }

    // Sample data: "Clear" must clear it for good, not bring it back on the next open.
    const FIND_CLEAR = `[...document.querySelectorAll('button, a, [role=button]')].find((b) => b.getClientRects().length > 0 && getComputedStyle(b).visibility !== 'hidden' && /^\\s*(clear|clear sample.*|remove sample.*|start fresh|start empty|use my own data)\\s*$/i.test(b.textContent)
      && /sample|demo|example/i.test((b.closest('section, div, aside, header, p') || b.parentElement).textContent))`;
    step = "reopening the page";
    await open(); // back to the first screen, where a sample-data strip would be
    if (await evaluate(`!!(${FIND_CLEAR})`)) {
      step = 'clicking the sample data\'s "Clear"';
      const size = () => evaluate("document.body.innerText.length");
      const before = await size();
      await evaluate(`(${FIND_CLEAR}).click()`);
      await sleep(400);
      const cleared = await size();
      await open();
      const reopened = await size();
      const cameBack = cleared < before * 0.85 && reopened > cleared + (before - cleared) * 0.6;
      if (cameBack || (await evaluate(`!!(${FIND_CLEAR})`)))
        errors.push('after clearing the sample data and opening the page again, the sample data is back. Put sample data in only on the very first open, when nothing was ever saved, and let Clear save an empty state in its place');
    }

    // Opening the page again must show the same records, not add the defaults on top each time.
    step = "opening the page several times";
    const sizes = [];
    for (let i = 0; i < 3; i++) { await open(); sizes.push(await evaluate("[document.body.innerText.length, Object.values(localStorage).join('').length]")); }
    const grew = (k) => sizes[1][k] >= sizes[0][k] + 50 && sizes[2][k] >= sizes[1][k] + 50;
    if (grew(1))
      errors.push("each time the page is opened again it saves more than before, so saved records are being added on top of the starting ones (for example the default list is copied in, then the saved list appended). Loading saved data must give back exactly what was saved, nothing more");

    // Saved data that can't be read (a cut-off write) must survive the next open and the next save.
    step = "reloading with saved data that can't be read";
    // Counts saves in __dcTries: to the given keys, or to any key when none are given.
    const countSaves = (keys) => evaluate(`(() => { window.__dcTries = 0; const set = Storage.prototype.setItem, keys = ${JSON.stringify(keys)};
      Storage.prototype.setItem = function (k, v) { set.call(this, k, v); if (this === localStorage && (!keys.length || keys.includes(String(k)))) window.__dcTries++; }; })()`);
    let saved = (await evaluate(RECORDS)) ?? [];
    if (!saved.length) saved = firstSaved;
    if (!saved.length) { // the app starts empty: add a record first
      await countSaves([]);
      await useUntilSaved();
      saved = (await evaluate(RECORDS)) ?? [];
    }
    if (saved.length) {
      const broken = saved.map(([k, v]) => [k, v.slice(0, Math.floor(v.length / 2))]);
      await evaluate(`${JSON.stringify(broken)}.forEach(([k, v]) => localStorage.setItem(k, v))`);
      await open();
      const gone = () => evaluate(`(() => { const all = Object.values(localStorage); return ${JSON.stringify(broken)}.filter(([, v]) => !all.includes(v)).map(([k]) => k); })()`);
      const lost = await gone();
      if (!lost?.length && !onReadyStore(htmlFile)) {
        step = "adding a record after the saved data couldn't be read";
        await countSaves(broken.map(([k]) => k));
        await useUntilSaved();
        const later = await gone();
        if (later?.length)
          errors.push(`after the saved data under "${later[0]}" was made unreadable (as after a cut-off save), the page left it alone on opening, but the next save wrote over it, so the person's records are gone for good. Copy the unreadable text to another key before the first save (and don't save if the copy fails)`);
      } else if (lost?.length)
        errors.push(`after the saved data under "${lost[0]}" was made unreadable (as after a cut-off save), the next open replaced it, so the person's records are gone for good. When saved data can't be read, leave it where it is or copy it to another key first, show a message, and don't save over it`);
    }

    // Old or foreign data under the same keys, as after an earlier version of the app.
    step = "reloading with old or broken saved data";
    const keys = (await evaluate("Object.keys(localStorage)")) ?? [];
    if (keys.length) {
      await evaluate(`(() => { const k = Object.keys(localStorage); k.forEach((key, i) => localStorage.setItem(key, ['{}', '[]', 'null', '{"version":0}'][i % 4])); })()`);
      await open();
    }
    errors.push(...look); // last: what is broken comes first
  } catch (e) {
    if (e.message === FROZEN) errors.push(`${step}: ${FROZEN}, so the person's phone freezes there. Look for a loop that never ends`);
    // no browser, blocked port, odd page: stay silent rather than block the agent
  } finally {
    await page?.close();
  }
  return errors.slice(0, 6).map((e) => e + "; fix the cause, then check the page again");
}

export function pageFor(file) {
  const dir = join(file, "..");
  if (/\.html?$/i.test(file)) return file;
  const pages = readdirSync(dir).filter((f) => /\.html?$/i.test(f));
  return pages.includes("index.html") ? join(dir, "index.html") : pages[0] ? join(dir, pages[0]) : null;
}

// --- an app with a build step (React, Vue or Svelte on Vite) ----------------------------------
// Its index.html shows nothing when opened from disk, so it is built into a temporary folder and that is opened.

export function viteProject(file) {
  for (let dir = dirname(resolve(file)); ; dir = dirname(dir)) {
    if (existsSync(join(dir, "package.json")))
      return ["index.html", "package.json"].every((f) => existsSync(join(dir, f))) && /"vite"\s*:/.test(readFileSync(join(dir, "package.json"), "utf8")) ? dir : null;
    if (dirname(dir) === dir) return null;
  }
}

// Returns { page, findings, clean }; page is null when it can't be built. Call clean() when done with the page.
export function buildPage(dir) {
  const tool = (path) => (existsSync(join(dir, "node_modules", path)) ? join(dir, "node_modules", path) : null);
  const vite = tool("vite/bin/vite.js"), tsc = tool("typescript/bin/tsc");
  if (!vite) return { page: null, findings: ["the app was not opened, because its packages aren't installed. Run npm install, then check again"], clean() {} };
  const out = mkdtempSync(join(tmpdir(), "deepcraft-build-"));
  const run = (args) => spawnSync(process.execPath, args, { cwd: dir, encoding: "utf8", timeout: 60_000, env: { ...process.env, NODE_ENV: "development", NO_COLOR: "1" } });
  const lines = (r) => `${r.stdout ?? ""}\n${r.stderr ?? ""}`.replace(/\x1b\[[\d;]*m/g, "").split("\n").map((l) => l.trim()).filter(Boolean);
  const findings = [];
  const config = ["tsconfig.app.json", "tsconfig.json"].find((f) => existsSync(join(dir, f)));
  if (tsc && config) // unused names are normal while the app is half written
    findings.push(...lines(run([tsc, "-p", config, "--noEmit", "--pretty", "false"])).filter((l) => /error TS(?!6133|6192|6196)\d+/.test(l)).slice(0, 5));
  const build = () => run([vite, "build", "--mode", "development", "--base", "./", "--outDir", out, "--emptyOutDir", "--minify", "false", "--logLevel", "error"]);
  let r = build();
  const busy = () => r.status !== 0 && /another vite build/i.test(`${r.stdout}${r.stderr}`); // one build at a time per project: wait for the other one
  for (let i = 0; i < 10 && busy(); i++) { Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 1000 + Math.random() * 500); r = build(); }
  if (busy()) return { page: null, findings: [...findings, "the app was not opened, because another Vite build of this project is still running. Check again when it has ended"], clean: () => rmSync(out, { recursive: true, force: true }) };
  const page = join(out, "index.html"), ok = r.status === 0 && existsSync(page);
  if (!ok) findings.push(`the app doesn't build, so nothing of it works: ${lines(r).filter((l) => !/^at /.test(l)).slice(0, 3).join(" ").slice(0, 400)}`);
  return { page: ok ? page : null, findings, clean: () => { try { rmSync(out, { recursive: true, force: true }); } catch {} } };
}

// --- 4. files left over from the agent's own testing ---------------------------------------
// Only browser profiles: they never belong in a project. A folder of screenshots could be the person's own.

export function leftoverFindings(dir, depth = 3) {
  const walk = (d, left) => {
    let names = [];
    try { names = readdirSync(d, { withFileTypes: true }); } catch {}
    if (names.some((n) => n.name === "Local State") && names.some((n) => n.isDirectory() && n.name === "Default")) return [d];
    return left ? names.filter((n) => n.isDirectory() && !/^(node_modules|\.git)$/.test(n.name)).flatMap((n) => walk(join(d, n.name), left - 1)) : [];
  };
  const found = walk(dir, depth).map((d) => relative(dir, d).replaceAll("\\", "/")).filter(Boolean);
  return found.length ? [`${found.slice(0, 3).join(", ")}${found.length > 3 ? ` and ${found.length - 3} more` : ""}: a browser profile (often 100 MB) left in the project by a test run. If you made it, close that browser and delete that folder, along with your own test screenshots; keep test files in the system's temp folder`] : [];
}

// --- 5. the app's own tests ----------------------------------------------------------------
// If the agent wrote tests, run them after each edit and report the ones that fail.

export function testFindings(dir) {
  const names = readdirSync(dir);
  if (viteProject(join(dir, "index.html"))) { // only when the project itself runs its tests this way
    if (!/"test"\s*:\s*"node --test/.test(readFileSync(join(dir, "package.json"), "utf8"))) return [];
    return failedTests(dir);
  }
  const hasTests = names.some((f) => /\.(test|spec)\.m?js$/.test(f)) || ["test", "tests"].some((d) => existsSync(join(dir, d)) && readdirSync(join(dir, d)).some((f) => (d === "test" ? /\.m?js$/ : /\.(test|spec)\.m?js$/).test(f)));
  // ponytail: no "write tests" nag. Pushing Haiku to split rules out and test them made its apps worse
  // in a blind test (it tested its own wrong rules and broke the screens while restructuring).
  return hasTests ? failedTests(dir) : [];
}

function failedTests(dir) {
  const run = spawnSync(process.execPath, ["--test", "--test-reporter=tap"], { cwd: dir, encoding: "utf8", timeout: 60_000, env: Object.fromEntries(Object.entries(process.env).filter(([k]) => !/^NODE_(OPTIONS|TEST_CONTEXT)$/.test(k))) });
  const failed = [...(run.stdout ?? "").matchAll(/^\s*not ok \d+ - (.*)$/gm)].map((m) => m[1]).filter((n) => !/\.m?[jt]s$/.test(n));
  return failed.slice(0, 4).map((n) => `test fails: "${n}"; fix the code (or the test, if the test is wrong), then run node --test again`);
}

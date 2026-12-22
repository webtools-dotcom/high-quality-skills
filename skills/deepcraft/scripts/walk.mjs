#!/usr/bin/env node
// deepcraft walk: uses the app the way its owner would, one step after another, and says where it breaks.
// The page check clicks buttons; only a walk knows what should happen next.
//
//   node walk.mjs index.html "tap New order" "fill Price = 500" "tap Save" "see ₹500" "reopen" "see ₹500"
//
// Steps (names are matched on the visible text or label, upper or lower case doesn't matter):
//   tap <name>              tap <name> in <row>     the one in the row or card that shows <row>
//   fill <field> = <value>  dates: today, today+3, today-1; a list: the option's text; a tick box: on or off
//   see <text>              gone <text>             the text is, or is not, on the screen now
//   reopen                  close the app and open it again, with its saved data
//   day +1                  the app stays open and the clock moves on by a day
//   shot <name>             a screenshot, in .shots beside the page; "wide" and "phone" change the width first
//   read                    print the text on the screen
// Starts with no saved data, at phone width. Stops at the first step that fails (exit code 1).
// A long walk can go in a text file, one step a line: node walk.mjs index.html steps.txt

import { readFileSync, writeFileSync, mkdirSync, existsSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { openBrowser, viteProject, buildPage } from "./page-check.mjs";

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// Runs in the page. Looks inside the open dialog first, then in the whole page.
function pageTools() {
  const norm = (s) => String(s ?? "").replace(/\s+/g, " ").trim().toLowerCase();
  const shown = (e) => e.getClientRects().length > 0 && getComputedStyle(e).visibility !== "hidden";
  const dialog = () => [...document.querySelectorAll("dialog[open], [role=dialog], [aria-modal=true]")].filter(shown).at(-1);
  const names = (e) => [e.getAttribute("aria-label"), e.innerText, /^(button|submit)$/.test(e.type) ? e.value : "", e.title].map(norm).filter(Boolean);
  const fieldNames = (e) => [...[...(e.labels ?? [])].map((l) => l.innerText), e.getAttribute("aria-label"),
    (e.getAttribute("aria-labelledby") ?? "").split(" ").map((i) => document.getElementById(i)?.innerText ?? "").join(" "), e.placeholder, e.name, e.id].map(norm).filter(Boolean);
  const score = (list, want) => Math.min(...list.map((n) => (n === want ? 0 : n.startsWith(want) ? 1 : n.includes(want) ? 2 : 9)), 9);
  const best = (els, namesOf, want, row) => {
    const hits = els.filter(shown).map((e) => ({ e, s: score(namesOf(e), want), len: names(e)[0]?.length ?? 0 })).filter((h) => h.s < 9);
    if (row) for (const h of hits) { // the smallest box around it that also shows the row's text
      let box = h.e;
      let from = box;
      while (box && !norm(box.innerText).includes(row)) { from = box; box = box.parentElement; }
      h.box = box && box.innerText.length < 600 ? box.innerText.length : Infinity; // bigger than a row or card
      // Two children of the same kind are two rows: the button belongs to the other one.
      const kind = (x) => x.tagName + (x.classList[0] ?? "");
      if (box && from !== box && [...box.children].some((c) => c !== from && kind(c) === kind(from) && norm(c.innerText).includes(row))) h.box = Infinity;
    }
    return hits.filter((h) => !row || h.box < Infinity).sort((a, b) => a.s - b.s || (row ? a.box - b.box : 0) || a.len - b.len)[0]?.e;
  };
  const scopes = () => [dialog(), document].filter(Boolean);
  const TAP = "button, a, summary, label, [role=button], [role=tab], [role=option], [role=menuitem], [onclick], [data-action], input[type=submit], input[type=button], input[type=checkbox], input[type=radio]";
  const FIELD = "input:not([type=hidden]), select, textarea";
  const find = (want, row) => {
    for (const s of scopes()) { const e = best([...s.querySelectorAll(TAP)], (x) => [...names(x), ...(x.matches("input") ? fieldNames(x) : [])], want, row); if (e) return e; }
    for (const s of scopes()) { const e = best([...s.querySelectorAll("li, tr, td, article, [tabindex], span, div")].filter((x) => getComputedStyle(x).cursor === "pointer" && names(x)[0]?.length < want.length + 40), names, want, row); if (e) return e; }
  };
  const text = () => document.body.innerText + " " + [...document.querySelectorAll(FIELD)].filter(shown).map((e) => (e.tagName === "SELECT" ? e.selectedOptions[0]?.text : e.value)).join(" ");
  const uniq = (l) => [...new Set(l)].filter(Boolean).slice(0, 40).join(" | ");
  return {
    tap(name) {
      name = norm(name);
      let e = find(name);
      const cut = name.lastIndexOf(" in ");
      if (!e && cut > 0) e = find(name.slice(0, cut), name.slice(cut + 4));
      if (!e) return `there is no button or link with that name${cut > 0 ? " there" : ""}. To tap here: ${uniq((dialog() ?? document).querySelectorAll ? [...(dialog() ?? document).querySelectorAll(TAP)].filter(shown).map((x) => names(x)[0]?.slice(0, 40)) : [])}`;
      if (e.disabled || e.getAttribute("aria-disabled") === "true") return "it is there, but disabled";
      e.scrollIntoView({ block: "center" });
      const r = e.getBoundingClientRect(), top = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
      if (top && !e.contains(top) && !top.contains(e) && !e.labels?.length) return `it is covered by something else (${top.tagName.toLowerCase()}${top.className && typeof top.className === "string" ? "." + top.className.split(" ")[0] : ""}), so a finger can't reach it`;
      e.focus?.(); e.click();
    },
    fill(name, value, typed) {
      let e;
      for (const s of scopes()) if ((e = best([...s.querySelectorAll(FIELD)], fieldNames, norm(name)))) break;
      if (!e) return `no field is called that. Fields here: ${uniq([...(dialog() ?? document).querySelectorAll(FIELD)].filter(shown).map((x) => fieldNames(x)[0]))}`;
      if (e.disabled || e.readOnly) return "the field is there, but can't be changed";
      if (/^(checkbox|radio)$/.test(e.type)) { if (e.checked !== (norm(value) !== "off")) e.click(); return; }
      if (e.tagName === "SELECT") {
        const o = [...e.options].find((o) => norm(o.text) === norm(value)) ?? [...e.options].find((o) => norm(o.text).includes(norm(value)) || o.value === value);
        if (!o) return `the list has no such option. It has: ${uniq([...e.options].map((o) => o.text))}`;
        e.value = o.value;
      } else if (typed) { // typed key by key from outside: here only put the cursor in the field
        if (/^(date|time|month|week|datetime-local|color|range|file)$/.test(e.type)) return "set";
        e.scrollIntoView({ block: "center" }); e.focus(); e.select?.();
        return "type";
      } else {
        e.focus();
        Object.getOwnPropertyDescriptor(Object.getPrototypeOf(e), "value").set.call(e, value); // works for frameworks that watch the setter
        if (value && !e.value) return `the field (${e.type}) doesn't accept "${value}"`;
      }
      e.dispatchEvent(new Event("input", { bubbles: true })); e.dispatchEvent(new Event("change", { bubbles: true }));
    },
    focused: () => { const a = document.activeElement; return a && a !== document.body && "value" in a ? a.value : null; },
    has: (want) => norm(text()).includes(norm(want)),
    read: () => (dialog() ?? document.body).innerText.replace(/\n{2,}/g, "\n").slice(0, 1500),
  };
}

const day = (v) => {
  const m = v.match(/^(today|tomorrow|yesterday)\s*([+-]\s*\d+)?$/i);
  if (!m) return v;
  const d = new Date();
  d.setDate(d.getDate() + ({ tomorrow: 1, yesterday: -1 }[m[1].toLowerCase()] ?? 0) + Number((m[2] ?? "0").replace(/\s/g, "")));
  return [d.getFullYear(), d.getMonth() + 1, d.getDate()].map((n) => String(n).padStart(2, "0")).join("-");
};

// Walks the steps and returns { ok, lines }, one line for each step taken.
export async function walk(htmlFile, steps) {
  const lines = [], problems = [], dialogs = [];
  const project = viteProject(htmlFile), app = project ? buildPage(project) : null;
  if (app && !app.page) { app.clean(); return { ok: false, lines: [`FAILED  ${app.findings.join("; ")}`] }; }
  const page = await openBrowser(app?.page ?? htmlFile, { built: !!app, onError: (e) => problems.push(e), onDialog: (d) => dialogs.push(d) });
  const call = (fn, ...args) => page.evaluate(`(${pageTools})().${fn}(...${JSON.stringify(args)})`);
  const width = (w, h) => page.send("Emulation.setDeviceMetricsOverride", { width: w, height: h, deviceScaleFactor: 1, mobile: w < 700 });
  // Types as a person does, so a page that redraws the field at every key is caught.
  const fill = async (name, value) => {
    const how = await call("fill", name, value, true);
    if (how === "set") return call("fill", name, value);
    if (how !== "type") return how;
    if (!value) await page.evaluate(`document.execCommand("delete")`);
    for (const [i, key] of [...value].entries()) {
      await page.send("Input.insertText", { text: key });
      await sleep(15);
      if ((await call("focused")) === null) return `after typing "${[...value].slice(0, i + 1).join("")}" the cursor left the field, so the phone's keyboard closes. The page redraws the field while the person types: keep the field and update only what depends on it`;
    }
    await page.evaluate(`document.activeElement?.dispatchEvent(new Event("change", { bubbles: true }))`);
  };
  try {
    await width(390, 844);
    await page.open();
    for (const step of steps) {
      const [, verb, rest] = step.trim().match(/^(\S+)\s*([\s\S]*)$/) ?? [];
      let wrong, note = "";
      switch (verb?.toLowerCase()) {
        case "tap": wrong = await call("tap", rest); break;
        case "fill": { const i = rest.indexOf("="); wrong = i < 0 ? "write it as: fill <field> = <value>" : await fill(rest.slice(0, i), day(rest.slice(i + 1).trim())); break; }
        case "see": case "gone": {
          const want = verb.toLowerCase() === "see";
          let has;
          for (let i = 0; i < 8 && (has = await call("has", rest)) !== want; i++) await sleep(150);
          if (has !== want) wrong = `${want ? "it is not" : "it is still"} on the screen, which shows:\n${await call("read")}`;
          break;
        }
        case "reopen": {
          const saved = () => page.evaluate("localStorage.length"), before = await saved();
          await page.open();
          if (before && !(await saved())) await page.open(); // once in a while the browser hands over the saved data late; an app that wipes it fails the second time too
          break;
        }
        case "day": await page.evaluate(`__deepcraftAdvance(${Number(rest) || 1} * 864e5)`); break;
        case "wide": await width(1280, 800); break;
        case "phone": await width(390, 844); break;
        case "shot": {
          const dir = join(dirname(resolve(htmlFile)), ".shots"); mkdirSync(dir, { recursive: true }); // beside the page: agents often may not open files elsewhere
          writeFileSync(join(dir, ".gitignore"), "*\n");
          const file = join(dir, `${rest.replace(/[^\w-]+/g, "-") || "shot"}.png`);
          writeFileSync(file, Buffer.from((await page.send("Page.captureScreenshot", { format: "png" })).data, "base64")); note = ` -> ${file}`; break;
        }
        case "read": note = "\n" + (await call("read")); break;
        default: wrong = "not a step. Steps: tap, fill, see, gone, reopen, day, shot, wide, phone, read";
      }
      await sleep(200);
      if (dialogs.length) note += ` (the page asked: "${dialogs.splice(0).join('", "')}", answered OK)`;
      if (!wrong && problems.length) wrong = `the page threw an error: ${problems.join("; ")}`;
      lines.push(`${wrong ? "FAILED" : "ok"}  ${step}${note}${wrong ? `\n        ${wrong}` : ""}`);
      if (wrong) return { ok: false, lines };
    }
    return { ok: true, lines };
  } finally { await page.close(); app?.clean(); }
}

if (import.meta.url.endsWith("walk.mjs") && /walk\.mjs$/.test(process.argv[1] ?? "")) {
  let [file, ...steps] = process.argv.slice(2);
  if (!file || !steps.length) { console.log('usage: node walk.mjs index.html "tap New order" "fill Price = 500" "tap Save" "see 500"   (all steps: top of this file)'); process.exit(2); }
  if (steps.length === 1 && existsSync(steps[0])) steps = readFileSync(steps[0], "utf8").split(/\r?\n/).filter((l) => l.trim() && !l.startsWith("#"));
  try {
    const { ok, lines } = await walk(file, steps);
    console.log(lines.join("\n") + (ok ? `\nThe walk works, all ${steps.length} steps.` : `\nStopped here, ${steps.length - lines.length} steps not tried. If the app is right, correct the step; if not, fix the cause in the app.`));
    process.exitCode = ok ? 0 : 1;
  } catch (e) { console.log(`The walk could not run: ${e.message}. Say so in your report; don't write a browser tool of your own.`); process.exitCode = 2; }
}

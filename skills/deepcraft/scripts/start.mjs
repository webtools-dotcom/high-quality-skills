#!/usr/bin/env node
// Starts a plain web app that already works: saving with undo, money, dialogs, navigation and a look rolled for it.
//
//   node start.mjs            in the app's folder (or: node start.mjs <folder>), once cases.md is written there
//
// It never writes over a file. Then it prints how the ready-made parts are called: apps that only got a copy
// guessed at them (store.getState, new Store) and opened blank.
import { copyFileSync, existsSync, mkdirSync, readFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url)), assets = join(here, "..", "assets"), dir = resolve(process.argv[2] ?? ".");
mkdirSync(dir, { recursive: true });
// Cases written after the code describe what the code does: in a test, half of the apps did that and missed what the request had asked for.
const cases = join(dir, "cases.md"), lines = existsSync(cases) ? (readFileSync(cases, "utf8").match(/^\s*\d+[.)]\s/gm) ?? []).length : 0;
if (lines < 8 && !existsSync(join(dir, "app.js"))) {
  console.log(`Nothing written yet. First write ${cases}: ${lines ? `it has ${lines} numbered lines, and a whole app needs 10 to 16` : "10 to 16 numbered lines"}, one for everything the request says to write down, to change and to see,
each with names and numbers and with what the screen must say afterwards. How, with an example and the ones people forget: ${join(here, "..", "references", "flaws.md")}
Then run this again.`);
  process.exit(1);
}
const wrote = [], kept = [];
for (const [from, to] of [["store.js", "store.js"], ["money.js", "money.js"], ["screen.js", "screen.js"], ["goods.js", "goods.js"], ["start/index.html", "index.html"], ["start/style.css", "style.css"], ["start/app.js", "app.js"]]) {
  if (existsSync(join(dir, to))) kept.push(to); else { copyFileSync(join(assets, from), join(dir, to)); wrote.push(to); }
}
if (existsSync(join(dir, "look.css"))) kept.push("look.css");
else { execFileSync(process.execPath, [join(here, "pick.mjs"), join(dir, "look.css")], { stdio: "ignore" }); wrote.push("look.css"); }

const notes = (file) => readFileSync(join(assets, file), "utf8").replaceAll("\r", "").match(/^(?:"use strict";\n)?(?:\/\/.*\n)+/)[0];
const place = readFileSync(join(dir, "look.css"), "utf8").match(/Where the lead goes: (.*?)(?: \*\/)?$/m)?.[1];
console.log(`Wrote ${wrote.join(", ") || "nothing"}.${kept.length ? ` Already there, left alone: ${kept.join(", ")}.` : ""}

index.html opens and works now, as a small khata. Read app.js, then change it into the app you were asked for, one part at a time:
1. In app.js: the records, the sample book, clean(), then a view and a form for each thing the person does. Delete what they didn't ask for.
   A button that opens a form is data-form="name" with FORMS.name; one that opens a record is data-page="name" with PAGES.name.
   Saving, correcting (data-do="edit"), deleting, Undo and the tabs already work, in screen.js: write no listener and no save code.
2. In index.html: the name with its own mark, the tabs, and the "starter" comment out.
3. In style.css: the main view, shaped like the thing itself (rooms, racks, a day's hours, a slip), not one more list.
Does the app sell, order or stock things? Then goods.js has the order form, the stock, what is promised and what is free. If not, delete goods.js and its line in index.html.
Leave store.js, money.js, screen.js and goods.js as they are. No type="module": the browser blocks it in a page opened from a file.
The lead colour goes here: ${place}

---- screen.js: your views, forms and buttons ----
${notes("screen.js").replace(/^"use strict";\n/, "")}
---- store.js: screen.js calls it for you, so you call nothing here ----
${notes("store.js")}
---- money.js ----
${notes("money.js")}
---- goods.js: orders with several lines, stock, promised and free ----
${notes("goods.js")}`);

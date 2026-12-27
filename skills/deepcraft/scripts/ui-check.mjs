#!/usr/bin/env node
// deepcraft UI check: runs after the agent edits a page or stylesheet and tells it what to fix.
//
//   node ui-check.mjs <file>...        print findings (exit 1 if any)
//   node ui-check.mjs --claude         Claude Code PostToolUse hook (hook JSON on stdin)
//   node ui-check.mjs --antigravity    Antigravity PostToolUse hook (hook JSON on stdin)
//
// Uses Impeccable's free rule-based detector (no AI model, no key) on pages and stylesheets,
// plus an emoji-as-icon scan, a saved-data scan (JSON.parse of storage without a guard), and
// page-check.mjs: missing element IDs, undefined functions, and a headless load-and-click run.
// Never blocks work: if npx, the network or the detector fails, it stays silent.

import { spawn } from "node:child_process";
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { createHash, randomUUID } from "node:crypto";
import { tmpdir } from "node:os";
import { join, extname, basename, dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { staticFindings, smokeFindings, pageFor, testFindings, leftoverFindings, viteProject, buildPage } from "./page-check.mjs";

const UI_FILES = new Set([".html", ".htm", ".css", ".scss", ".jsx", ".tsx", ".vue", ".svelte", ".astro"]);
const SCRIPT_FILES = new Set([".js", ".mjs", ".ts"]); // only the emoji and saved-data scans
const DETECTOR = "impeccable@4.13.11"; // pinned so a new release can't change what the hook does
const MAX_REPORTS_PER_FILE = 3;        // then stop nagging about the same file
const MAX_LINES = 12;

const isUiFile = (path) =>
  typeof path === "string" && UI_FILES.has(extname(path).toLowerCase()) && !/[\\/]node_modules[\\/]/.test(path);
const isCheckedFile = (path) =>
  isUiFile(path) || (typeof path === "string" && SCRIPT_FILES.has(extname(path).toLowerCase()) &&
    !/[\\/]node_modules[\\/]|\.(test|spec)\.|[\\/]scripts[\\/]ui-check/.test(path));

async function detectorFindings(file) {
  const run = spawn(`npx -y ${DETECTOR} detect --json --no-inline-ignores "${file}"`, {
    shell: true, timeout: 90_000, stdio: ["ignore", "pipe", "ignore"], env: { ...process.env, DO_NOT_TRACK: "1" },
  });
  let out = "";
  run.stdout.setEncoding("utf8").on("data", (d) => { out += d; });
  await new Promise((done) => run.on("close", done).on("error", done));
  try {
    return designFindings(JSON.parse(out), missingFiles(file).some((f) => /\.css$/i.test(f)));
  } catch {
    return [];
  }
}

// How to fix the drawing without losing the idea: models otherwise fall back to a plain grey page.
const KEEP_THE_IDEA = [
  [/side-tab/i, "if it is a line the subject really has, such as a ledger margin, draw it once through the whole view instead of on each row"],
  [/cream|beige/i, "write --page: #fbfaf7 exactly (or a light tint of a lead that isn't yellow or brown) and go on; don't try one cream after another"],
];

// The detector calls every pale warm page cream, pink ones too. A build with a rose page changed its pink five times for that.
const isPink = (f) => {
  const [r, g, b] = (/cream|beige/i.test(f.name) && f.snippet?.match(/rgb\((\d+), (\d+), (\d+)\)/)?.slice(1).map(Number)) || [];
  return r > b && r >= g && (g <= b || (60 * (g - b)) / (r - b) < 18);
};

export function designFindings(list, unstyled) {
  return list
    // The page was saved before its stylesheet exists: sizes and spacing can't be judged yet.
    .filter((f) => !isPink(f))
    .filter((f) => !(unstyled && /type hierarchy|monotonous spacing/i.test(f.name)))
    .map((f) => {
      const tip = KEEP_THE_IDEA.find(([name]) => name.test(f.name))?.[1];
      return `${f.line ? "line " + f.line : "whole file"}: ${f.name}${f.snippet ? ` (${f.snippet})` : ""}${tip ? `; ${tip}` : ""}`;
    });
}

// Local scripts and stylesheets the page links to that don't exist. A save that was cut off leaves the page without them.
export function missingFiles(file) {
  if (!/\.html?$/i.test(file)) return [];
  return [...readFileSync(file, "utf8").matchAll(/<(?:script|link)\b[^>]*>/gi)].map((m) => m[0])
    .filter((t) => /^<script/i.test(t) || /stylesheet/i.test(t))
    .map((t) => t.match(/\b(?:src|href)\s*=\s*["']([^"'?#]+)/i)?.[1])
    .filter((h) => h && !/^([a-z]+:|\/)/i.test(h) && !existsSync(join(dirname(file), h)));
}
// Paths in messages use forward slashes: Git Bash drops backslashes, and a build whose copy command failed that way wrote its own rent sums instead.
const skillFile = (path) => join(dirname(fileURLToPath(import.meta.url)), "..", path).replaceAll("\\", "/");
const READY = { "store.js": /function createStore\b/, "money.js": /rentCharges[\s\S]*owedSince|owedSince[\s\S]*rentCharges/, "screen.js": /window\.startScreen\b/, "goods.js": /readOut[\s\S]*priceFor|priceFor[\s\S]*readOut/ };
const copyCommand = (f) => `cp "${skillFile(`assets/${basename(f)}`)}" "${f}"`;
const missingFindings = (page) => missingFiles(page).map((f) => basename(f) === "look.css" || (READY[basename(f)] && dirname(f) === ".")
  ? `${basename(page)} links to ${f}, which doesn't exist. Don't write it, run this (it leaves your own files alone and prints how to use what it adds): node "${skillFile("scripts/start.mjs")}" "${dirname(page).replaceAll("\\", "/")}"`
  : READY[basename(f)]
  ? `${basename(page)} links to ${f}, which doesn't exist. Don't write it, copy it: ${copyCommand(f)}`
  : `${basename(page)} links to ${f}, which doesn't exist. Write it next (a long file in parts); nothing that depends on it works until then`);

// A store.js or money.js the page loads that isn't the skill's: home-made versions are where data was lost and sums went wrong.
export function homemadeFindings(page) {
  if (!/\.html?$/i.test(page)) return [];
  return [...readFileSync(page, "utf8").matchAll(/<script\b[^>]*\bsrc\s*=\s*["']((?:\.\/)?(?:store|money|screen|goods)\.js)["']/gi)].map((m) => m[1])
    .filter((f) => existsSync(join(dirname(page), f)) && !READY[basename(f)]?.test(readFileSync(join(dirname(page), f), "utf8")))
    .map((f) => `${f} is home-made. The skill's tested one already does this job: read the notes at its top, copy it with ${copyCommand(f)} and call its functions from your own scripts. If this file was here before you started, leave it`);
}

// A page opened from disk can't load a module: the browser blocks it, nothing runs, and no error reaches the page.
// ponytail: a package.json script that starts a server counts as "served"; a server started any other way is flagged too.
// Emoji and unguarded saved data in the scripts of the page: whoever checks only index.html never heard of them.
const scriptFindings = (page) => {
  if (!/\.html?$/i.test(page)) return [];
  return [...new Set([...readFileSync(page, "utf8").matchAll(/<script\b[^>]*\bsrc\s*=\s*["']([^"':]+\.m?js)["']/gi)].map((m) => join(dirname(page), m[1])))]
    .filter((f) => existsSync(f) && !/^(store|money|screen|goods)\.js$/.test(basename(f)))
    .flatMap((f) => [...storageFindings(readFileSync(f, "utf8")), ...emojiFindings(f)].map((x) => `${basename(f)} ${x}`)).slice(0, 6);
};

export function moduleFindings(page) {
  if (!/\.html?$/i.test(page)) return [];
  const html = readFileSync(page, "utf8"), found = [];
  let scripts = {};
  try { scripts = JSON.parse(readFileSync(join(dirname(page), "package.json"), "utf8")).scripts ?? {}; } catch {}
  const local = [...html.matchAll(/<script\b[^>]*>/gi)].map((m) => m[0]).filter((t) => /type\s*=\s*["']?module/i.test(t)).map((t) => t.match(/\bsrc\s*=\s*["']([^"']+)/i)?.[1]).filter((src) => src && !/^(https?:)?\/\//.test(src));
  if (local.length && !scripts.dev && !scripts.start)
    found.push(`the whole app is dead when ${basename(page)} is opened: the browser blocks type="module" for a page opened from a file (${local.join(", ")}). Take type="module" out, remove every import and export, and load the files in order with plain <script src>: what one file declares, the next can use`);
  if (/<!-- starter:/.test(html)) found.push("this is still the starter khata. Turn it into the app that was asked for (its name and mark, its main view, its records and forms), then delete the starter comment");
  return found;
}

// The colour pairs every model falls back on, judged by value: "granite-petrol" and "service-manual cobalt" were still navy.
export function colourFindings(css) {
  const hsl = (name) => {
    const hex = css.match(new RegExp(`--${name}\\s*:\\s*#([0-9a-f]{6}|[0-9a-f]{3})\\b`, "i"))?.[1];
    if (!hex) return null;
    const [r, g, b] = (hex.length === 3 ? [...hex].map((c) => c + c) : hex.match(/../g)).map((c) => parseInt(c, 16) / 255);
    const max = Math.max(r, g, b), min = Math.min(r, g, b), d = max - min, l = (max + min) / 2;
    const h = !d ? 0 : max === r ? ((g - b) / d + 6) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
    return { h: h * 60, s: d ? d / (1 - Math.abs(2 * l - 1)) : 0, l };
  };
  const lead = hsl("lead"), spark = hsl("spark");
  if (!lead || lead.s < 0.12) return [];
  const warm = spark && spark.s > 0.4 && spark.h <= 50;
  const pair = lead.l < 0.35 && (lead.h >= 340 || lead.h <= 5) ? "maroon"
    : warm && lead.l < 0.4 && lead.h >= 195 && lead.h <= 250 ? "dark blue with orange or rust"
    : lead.l < 0.4 && lead.s > 0.4 && lead.h > 170 && lead.h < 210 ? "dark teal, the colour left over when navy and green are ruled out (six apps in a row had it)"
    : warm && lead.l < 0.3 && lead.h >= 90 && lead.h <= 175 ? "dark green with orange or gold" : "";
  return pair ? [`whole file: --lead and --spark are ${pair}, whatever they are called in the comment; most models give most businesses these colours. Unless the person asked for it, run node "${skillFile("scripts/pick.mjs")}" and take the pair it rolls, not a darker or lighter version of this one. If this was a rolled light colour that you darkened for contrast, put it back and write on it in dark text (--on-lead)`] : [];
}

// A matter of taste is said twice per file, then let go: one build spent 75 steps between this and the contrast check.
export function saidEnough(file, count) {
  if (!count) return false;
  const said = join(tmpdir(), `deepcraft-colour-${createHash("sha1").update(resolve(file)).digest("hex").slice(0, 16)}`);
  let times = [];
  try { times = JSON.parse(readFileSync(said, "utf8")).filter((t) => Date.now() - t < 2 * 36e5); } catch {}
  if (times.length >= 2) return true;
  try { writeFileSync(said, JSON.stringify([...times, Date.now()])); } catch {}
  return false;
}

// Emoji and symbols used as icons in visible text. The detector doesn't flag these.
function emojiFindings(file) {
  const found = [];
  readFileSync(file, "utf8").split("\n").forEach((line, i) => {
    if (/[\p{Extended_Pictographic}✓✔✗✘★☆]/u.test(line)) found.push(`line ${i + 1}: emoji or symbol used as an icon`);
  });
  return found.slice(0, 4);
}

// Saved data read back without a guard: old, broken or another app's data then crashes the page on load.
// Safe pattern: parse inside try, then take each field with a fallback (data.items || []) or check it.
export function storageFindings(text) {
  const lines = text.split("\n");
  const found = [];
  lines.forEach((line, i) => {
    if (!/JSON\.parse\s*\(/.test(line)) return;
    if (!/localStorage|sessionStorage|getItem/.test(lines.slice(Math.max(0, i - 8), i + 1).join("\n"))) return;
    if (!/\btry\s*\{/.test(lines.slice(Math.max(0, i - 8), i + 1).join("\n"))) {
      found.push(`line ${i + 1}: saved data parsed without try/catch; broken data will crash the page on load`);
      return;
    }
    const name = line.match(/(?:const|let|var)\s+(\w+)\s*=\s*JSON\.parse/)?.[1];
    const after = lines.slice(i, i + 9).join("\n");
    const checked = /Array\.isArray\(|typeof\s|instanceof\s|\.safeParse\(|validate|isValid/.test(after) ||
      (name && new RegExp(`\\b${name}\\??\\.\\w+\\s*(\\|\\||\\?\\?|[!=]==?)|\\b${name}\\s*&&|!${name}\\b`).test(after));
    if (!checked) {
      found.push(`line ${i + 1}: saved data is used as-is; data with the wrong shape (an older version, another app's data under the same key, null) will crash the page. Inside the try, take each field with a fallback (data.items || []) or check it with Array.isArray, and use an app-specific key`);
    }
  });
  return found.slice(0, 4);
}

// Several edits saved together each start this check on the same app. Only the last one needs to open it:
// the others see that a newer one has begun and leave it to that one.
export async function newerCheckStarted(file, wait = 1200) {
  if (!viteProject(file) && !/\.(html?|m?js)$/i.test(file)) return false; // a stylesheet doesn't open the app, so it can't take over
  const app = viteProject(file) ?? dirname(pageFor(file) ?? file);
  const latest = join(tmpdir(), `deepcraft-latest-${createHash("sha1").update(app).digest("hex").slice(0, 16)}`);
  const mine = randomUUID();
  try {
    writeFileSync(latest, mine);
    await new Promise((done) => setTimeout(done, wait));
    return readFileSync(latest, "utf8") !== mine;
  } catch { return false; }
}

// Files named together on the command line usually belong to one app: open it once, for the first of them.
const opened = new Set();
function firstOfItsApp(file) {
  const app = viteProject(file) || (/\.(html?|m?js)$/i.test(file) && pageFor(file)) || file;
  if (opened.has(app)) return false;
  opened.add(app);
  return true;
}

// Opens the app this file belongs to and lists what is broken in it.
async function appFindings(file) {
  const project = viteProject(file);
  if (project) {
    const { page, findings, clean } = buildPage(project);
    try { return [...findings, ...(page ? await smokeFindings(page, { built: true }) : []), ...testFindings(project)]; } finally { clean(); }
  }
  if (!/\.(html?|m?js)$/i.test(file)) return [];
  const page = pageFor(file);
  return [...(page ? [...moduleFindings(page), ...missingFindings(page), ...homemadeFindings(page)] : []), ...staticFindings(dirname(file)), ...(page ? [...(await smokeFindings(page)), ...testFindings(dirname(page))] : [])];
}

export async function checkFile(file, { openApp = true } = {}) {
  if (!isCheckedFile(file) || !existsSync(file)) return "";
  const text = readFileSync(file, "utf8");
  // Broken behaviour first, so it is never cut off by the line limit.
  const drawn = isUiFile(file) ? detectorFindings(file) : []; // takes seconds, so it runs while the app is being tried out
  const findings = [...(openApp ? await appFindings(file) : []), ...storageFindings(text),
    ...(isUiFile(file) ? [...(saidEnough(file, colourFindings(text).length) ? [] : colourFindings(text)), ...(await drawn)] : []), ...emojiFindings(file), ...(openApp ? scriptFindings(file) : [])];
  if (openApp && findings.length === 0 && /\.(html?|m?js|tsx?|jsx)$/i.test(file)) findings.push(...leftoverFindings(viteProject(file) ?? dirname(file))); // only once the app works: not while it is still testing
  if (findings.length === 0) return "";
  const shown = findings.slice(0, MAX_LINES);
  const more = findings.length > shown.length ? `\n- and ${findings.length - shown.length} more` : "";
  return `deepcraft check found ${findings.length} problem(s) in ${basename(file)} as saved at ${new Date().toTimeString().slice(0, 8)} (if you made more edits at once, a later report may already show them fixed):\n- ${shown.join("\n- ")}${more}\n` +
    "Fix them now (see the skill's references/ui.md and references/flaws.md). Low contrast: darken the text colour, not --lead; words on the page are never in a light lead, and words on it are dark. " +
    "Errors on load or on a click mean that part of the app does not work at all: fix those first.";
}

// Stop repeating the same file's report forever: at most MAX_REPORTS_PER_FILE per session.
function allowedToReport(session, file) {
  const stateFile = join(tmpdir(), `deepcraft-ui-check-${String(session).replace(/[^\w-]/g, "")}.json`);
  let counts = {};
  try { counts = JSON.parse(readFileSync(stateFile, "utf8")); } catch {}
  counts[file] = (counts[file] ?? 0) + 1;
  try { writeFileSync(stateFile, JSON.stringify(counts)); } catch {}
  return counts[file] <= MAX_REPORTS_PER_FILE;
}

function readStdin() {
  try { return JSON.parse(readFileSync(0, "utf8")); } catch { return {}; }
}

const mode = process.argv[2];

if (mode === "--claude") {
  const input = readStdin();
  const file = input.tool_input?.file_path;
  const report = isCheckedFile(file) && allowedToReport(input.session_id, file) ? await checkFile(file, { openApp: !(await newerCheckStarted(file)) }) : "";
  if (report) {
    process.stderr.write(report + "\n");
    process.exit(2); // PostToolUse exit 2: Claude Code shows stderr to the model
  }
} else if (mode === "--claude-stop") {
  // Stop hook: before the agent says it is done, check once more that every page it touched works.
  // Only broken behaviour counts here (errors, missing IDs or functions, failing tests). At most two rounds.
  const input = readStdin();
  const stateFile = join(tmpdir(), `deepcraft-ui-check-${String(input.session_id).replace(/[^\w-]/g, "")}.json`);
  let state = {};
  try { state = JSON.parse(readFileSync(stateFile, "utf8")); } catch {}
  const pages = [...new Set(Object.keys(state).filter((f) => f !== "__stops" && existsSync(f)).map((f) => { const p = viteProject(f); return p ? join(p, "index.html") : /\.(html?|m?js)$/i.test(f) ? pageFor(f) : null; }).filter(Boolean))];
  if ((state.__stops ?? 0) < 2 && pages.length) {
    const found = [];
    for (const page of pages) {
      const dir = dirname(page);
      for (const f of [...(await appFindings(page)), ...leftoverFindings(dir)]) found.push(`${basename(page)}: ${f}`);
    }
    if (found.length) {
      state.__stops = (state.__stops ?? 0) + 1;
      try { writeFileSync(stateFile, JSON.stringify(state)); } catch {}
      process.stderr.write(`Not done yet: the deepcraft check just opened the app again and it still has these problems:\n- ${found.slice(0, MAX_LINES).join("\n- ")}\n` +
        "Fix them and run node <skill folder>/scripts/ui-check.mjs on the page to confirm. Don't report anything as fixed or checked that this list still shows.\n");
      process.exit(2); // Stop exit 2: Claude Code keeps the agent working and shows it stderr
    }
  }
} else if (mode === "--antigravity") {
  const input = readStdin();
  const args = input.toolCall?.args ?? {};
  const readsOnly = /view|read|list|search|grep|find/i.test(input.toolCall?.name ?? "");
  const file = readsOnly ? undefined : Object.values(args).find(isCheckedFile);
  const report = file && !input.error && allowedToReport(input.conversationId, file) ? await checkFile(file, { openApp: !(await newerCheckStarted(file)) }) : "";
  // Antigravity replaces the tool result with overwriteResult, so say the edit itself worked.
  process.stdout.write(JSON.stringify(report ? { overwriteResult: `The file was saved.\n\n${report}` } : {}));
} else if (import.meta.url.endsWith(basename(process.argv[1] ?? ""))) {
  const files = process.argv.slice(2);
  const reports = (await Promise.all(files.map((f) => checkFile(f, { openApp: firstOfItsApp(f) })))).filter(Boolean);
  if (reports.length) {
    console.log(reports.join("\n\n"));
    process.exit(1);
  }
  const couldOpen = files.some((f) => existsSync(f) && (viteProject(f) || (/\.(html?|m?js)$/i.test(f) && pageFor(f))));
  console.log("deepcraft UI check: no problems found." + (couldOpen ? "" : " Only the text of these files was read: this kind of project can't be opened by the checker, so run it and try each main task yourself."));
}

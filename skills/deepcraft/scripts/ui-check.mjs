#!/usr/bin/env node
// deepcraft UI check: runs after the agent edits a page or stylesheet and tells it what to fix.
//
//   node ui-check.mjs <file>...        print findings (exit 1 if any)
//   node ui-check.mjs --claude         Claude Code PostToolUse hook (hook JSON on stdin)
//   node ui-check.mjs --antigravity    Antigravity PostToolUse hook (hook JSON on stdin)
//
// Uses Impeccable's free rule-based detector (no AI model, no key) plus an emoji-as-icon scan.
// Never blocks work: if npx, the network or the detector fails, it stays silent.

import { spawnSync } from "node:child_process";
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, extname, basename } from "node:path";

const UI_FILES = new Set([".html", ".htm", ".css", ".scss", ".jsx", ".tsx", ".vue", ".svelte", ".astro"]);
const DETECTOR = "impeccable@4.13.11"; // pinned so a new release can't change what the hook does
const MAX_REPORTS_PER_FILE = 3;        // then stop nagging about the same file
const MAX_LINES = 12;

const isUiFile = (path) =>
  typeof path === "string" && UI_FILES.has(extname(path).toLowerCase()) && !/[\\/]node_modules[\\/]/.test(path);

function detectorFindings(file) {
  const run = spawnSync(`npx -y ${DETECTOR} detect --json --no-inline-ignores "${file}"`, {
    shell: true, encoding: "utf8", timeout: 90_000, env: { ...process.env, DO_NOT_TRACK: "1" },
  });
  try {
    return JSON.parse(run.stdout).map((f) => `${f.line ? "line " + f.line : "whole file"}: ${f.name}${f.snippet ? ` (${f.snippet})` : ""}`);
  } catch {
    return [];
  }
}

// Emoji and symbols used as icons in visible text. The detector doesn't flag these.
function emojiFindings(file) {
  const found = [];
  readFileSync(file, "utf8").split("\n").forEach((line, i) => {
    if (/[\p{Extended_Pictographic}✓✔✗✘★☆]/u.test(line)) found.push(`line ${i + 1}: emoji or symbol used as an icon`);
  });
  return found.slice(0, 4);
}

export function checkFile(file) {
  if (!isUiFile(file) || !existsSync(file)) return "";
  const findings = [...detectorFindings(file), ...emojiFindings(file)];
  if (findings.length === 0) return "";
  const shown = findings.slice(0, MAX_LINES);
  const more = findings.length > shown.length ? `\n- and ${findings.length - shown.length} more` : "";
  return `deepcraft UI check found ${findings.length} problem(s) in ${basename(file)} as saved at ${new Date().toTimeString().slice(0, 8)} (if you made more edits at once, a later report may already show them fixed):\n- ${shown.join("\n- ")}${more}\n` +
    "Fix them now (see the skill's references/ui.md). Low contrast: darken the colour in :root until text is 4.5:1 or more.";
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
  const report = isUiFile(file) && allowedToReport(input.session_id, file) ? checkFile(file) : "";
  if (report) {
    process.stderr.write(report + "\n");
    process.exit(2); // PostToolUse exit 2: Claude Code shows stderr to the model
  }
} else if (mode === "--antigravity") {
  const input = readStdin();
  const args = input.toolCall?.args ?? {};
  const readsOnly = /view|read|list|search|grep|find/i.test(input.toolCall?.name ?? "");
  const file = readsOnly ? undefined : Object.values(args).find(isUiFile);
  const report = file && !input.error && allowedToReport(input.conversationId, file) ? checkFile(file) : "";
  // Antigravity replaces the tool result with overwriteResult, so say the edit itself worked.
  process.stdout.write(JSON.stringify(report ? { overwriteResult: `The file was saved.\n\n${report}` } : {}));
} else if (import.meta.url.endsWith(basename(process.argv[1] ?? ""))) {
  const reports = process.argv.slice(2).map(checkFile).filter(Boolean);
  if (reports.length) {
    console.log(reports.join("\n\n"));
    process.exit(1);
  }
  console.log("deepcraft UI check: no problems found.");
}

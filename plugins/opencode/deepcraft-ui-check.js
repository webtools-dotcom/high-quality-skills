// deepcraft UI check for OpenCode 2.x: after a page or stylesheet is written or edited,
// run the skill's checker and add what it finds to the tool result the model reads.
import { execFile } from "node:child_process";
import { homedir } from "node:os";
import { join } from "node:path";

const SCRIPT = join(homedir(), ".config", "opencode", "skills", "deepcraft", "scripts", "ui-check.mjs");
const reported = new Map(); // "session file" -> times reported
const pages = new Map(); // session -> files it wrote, checked once more before it stops
const stops = new Map(); // session -> times it was sent back

function runCheck(file) {
  // Exit code 1 means findings; anything else (no problems, no npx, timeout) adds nothing.
  return new Promise((resolve) =>
    execFile("node", [SCRIPT, file], { encoding: "utf8", timeout: 120_000 }, (error, stdout) =>
      resolve(error?.code === 1 ? stdout.trim() : ""),
    ),
  );
}

// Bash on Windows eats the backslashes of an unquoted path: "node C:\\Users\\me\\start.mjs" can't find its file, and the
// model then writes its own version of what the skill has ready.
export function beforeTool(call) {
  const command = call.input?.command;
  if (typeof command !== "string" || !/deepcraft[\\/]/.test(command)) return;
  call.input = { ...call.input, command: command.replace(/(?:[A-Za-z]:|\.)\\[^\s"'`;|&<>]+/g, (path) => path.replace(/\\+/g, "/")) };
}

export async function afterTool(call) {
  if (call.status !== "completed" || !/^(write|edit|patch)$/.test(call.tool)) return;
  const file = call.input?.path ?? call.input?.filePath ?? call.input?.file_path;
  if (typeof file !== "string") return;
  if (/\.(html?|m?js|css|jsx|tsx?|vue|svelte)$/i.test(file)) pages.set(call.sessionID, (pages.get(call.sessionID) ?? new Set()).add(file));
  const key = `${call.sessionID} ${file}`;
  if ((reported.get(key) ?? 0) >= 3) return;
  const report = await runCheck(file);
  if (!report) return;
  reported.set(key, (reported.get(key) ?? 0) + 1);
  // The model reads `content` (a string or a list of parts); without it, `output`.
  const { content, output } = call.result;
  const parts = typeof content === "string" ? [{ type: "text", text: content }]
    : Array.isArray(content) && content.length > 0 ? content
    : [{ type: "text", text: typeof output === "string" ? output : JSON.stringify(output ?? "") }];
  call.result.content = [...parts, { type: "text", text: report }];
}

// The model wants to stop. Open the app once more: when it is still broken, say so in the session, and it goes on. At most twice.
export async function beforeStop(context, { sessionID }) {
  const files = [...(pages.get(sessionID) ?? [])];
  if (!files.length || (stops.get(sessionID) ?? 0) >= 2) return;
  const report = await runCheck(files.find((f) => /\.html?$/i.test(f)) ?? files.at(-1));
  if (!report) return;
  stops.set(sessionID, (stops.get(sessionID) ?? 0) + 1);
  await context.session.synthetic({ sessionID, text: `Not done yet. The deepcraft check just opened the app again:\n${report}\nFix this, then run the check yourself to confirm. Don't report anything as working that this list still shows.` });
}

export default {
  id: "deepcraft-ui-check",
  setup: async (context) => {
    await context.tool.hook("execute.before", beforeTool);
    await context.tool.hook("execute.after", afterTool);
    // Experimental in OpenCode: a version without it keeps the check after every edit.
    try { await context.session.hook("experimental.idle", (event) => beforeStop(context, event)); } catch {}
  },
};

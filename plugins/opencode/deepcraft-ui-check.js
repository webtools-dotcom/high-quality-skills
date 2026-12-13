// deepcraft UI check for OpenCode 2.x: after a page or stylesheet is written or edited,
// run the skill's checker and add what it finds to the tool result the model reads.
import { execFile } from "node:child_process";
import { homedir } from "node:os";
import { join } from "node:path";

const SCRIPT = join(homedir(), ".config", "opencode", "skills", "deepcraft", "scripts", "ui-check.mjs");
const reported = new Map(); // "session file" -> times reported

function runCheck(file) {
  // Exit code 1 means findings; anything else (no problems, no npx, timeout) adds nothing.
  return new Promise((resolve) =>
    execFile("node", [SCRIPT, file], { encoding: "utf8", timeout: 120_000 }, (error, stdout) =>
      resolve(error?.code === 1 ? stdout.trim() : ""),
    ),
  );
}

export async function afterTool(call) {
  if (call.status !== "completed" || !/^(write|edit|patch)$/.test(call.tool)) return;
  const file = call.input?.path ?? call.input?.filePath ?? call.input?.file_path;
  if (typeof file !== "string") return;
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

export default {
  id: "deepcraft-ui-check",
  setup: async (context) => {
    await context.tool.hook("execute.after", afterTool);
  },
};

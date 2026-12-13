// deepcraft UI check for OpenCode: after a page or stylesheet is written or edited,
// run the skill's checker and append what it finds to the tool result the model reads.
import { execFile } from "node:child_process";
import { homedir } from "node:os";
import { join } from "node:path";

const SCRIPT = join(homedir(), ".config", "opencode", "skills", "deepcraft", "scripts", "ui-check.mjs");
const reported = new Map(); // "session file" -> times reported

export const DeepcraftUiCheck = async () => ({
  "tool.execute.after": async (input, output) => {
    if (!/write|edit|patch/i.test(input.tool)) return;
    const file = input.args?.filePath ?? input.args?.file_path ?? input.args?.path;
    if (typeof file !== "string") return;
    const key = `${input.sessionID} ${file}`;
    if ((reported.get(key) ?? 0) >= 3) return;
    // Exit code 1 means findings; anything else (no problems, no npx, timeout) adds nothing.
    const report = await new Promise((resolve) =>
      execFile("node", [SCRIPT, file], { encoding: "utf8", timeout: 120_000 }, (error, stdout) =>
        resolve(error?.code === 1 ? stdout.trim() : ""),
      ),
    );
    if (report) {
      reported.set(key, (reported.get(key) ?? 0) + 1);
      output.output = `${output.output ?? ""}\n\n${report}`;
    }
  },
});

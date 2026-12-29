# high-quality-skills

Skills that make AI coding agents work like a careful senior engineer. They are written for free and cheaper models first (Gemini in Antigravity, the free models in OpenCode), but they work in any tool that reads [Agent Skills](https://agentskills.io).

## deepcraft

Most AI code passes its tests and is still hard to live with: too long, split into helpers nobody needs, "flexible" functions with five names and three accepted input shapes, screens that look like every other template. Deepcraft is about the decisions around the code, not the syntax:

1. **Find the real request:** what someone will do differently once this exists.
2. **Name the hard part:** the one thing that decides whether it works, and solve it first.
3. **Choose the approach where the mistake cannot happen:** one source of truth, values worked out instead of stored.
4. **Plan in slices that each run.**
5. **Write the least code that is clear:** one name and one way to call each function.
6. **Prove it, then cut it:** run the nastiest case, then make the diff smaller.
7. **Report like a colleague:** result, key decision, what was checked, what isn't done.

It ships as one short `SKILL.md` plus seven reference files. The agent reads `flaws.md` for every build and opens the others only when the task needs them:

| File | Opened for |
|---|---|
| [`references/build.md`](skills/deepcraft/references/build.md) | a whole app or prototype, read first: one app built start to finish |
| [`references/planning.md`](skills/deepcraft/references/planning.md) | a feature that needs a plan |
| [`references/code.md`](skills/deepcraft/references/code.md) | structuring several functions or files |
| [`references/debugging.md`](skills/deepcraft/references/debugging.md) | a bug whose cause isn't obvious |
| [`references/ui.md`](skills/deepcraft/references/ui.md) | any screen: design values first, a ban list, and a free checker |
| [`references/review.md`](skills/deepcraft/references/review.md) | reviews, audits, before shipping |
| [`references/flaws.md`](skills/deepcraft/references/flaws.md) | every app or feature, before coding and again before calling it done |

[`AGENTS.md`](AGENTS.md) holds a short version of the same method. It goes into your tool's always-on rules and tells the agent to load the full skill and `flaws.md` as its first step for any build. [`commands/deepcraft.md`](commands/deepcraft.md) adds a `/deepcraft` command to OpenCode.

**How much does it help?** Less than hoped. In the latest tests the screens look somewhat better with it (about 0.7 of 10 points on Haiku 5.5 and Gemini Flash), but the apps are not more correct, and on Haiku a build costs about three times as much. A second pass in a new conversation with one plain sentence helped about as much on finished apps. Details in [RESULTS.md](RESULTS.md).

**Which model?** Claude Haiku 5.5 is the smallest one it has helped with whole apps. On Gemini 3.5 Flash-Lite the current version made whole apps worse (13 of 72 checks right, 34 of 72 without it), so use a larger model for those. Numbers in [RESULTS.md](RESULTS.md).

**Does it help?** In small tests on a free model it made code noticeably cleaner and shorter, and made screens more focused. It did not change whether tasks passed, because free models already pass easy tasks. On whole apps the results go both ways. Haiku 5.5 did 101 of 112 checks right with it and 88 without in rounds 31 to 37, then 40 of 48 with it and 43 without in rounds 38 to 40, with better design each time and always slower. After that the list of flaws was cut to a sixth. In rounds 41 to 49, on eighteen new apps built twice each, Haiku did 242 of 288 checks right with it and just as many without: ahead in five rounds, behind in four, and by ten checks in the last one. Design was better in every round (5.9 against 5.2 on average), code about the same. Opus, built in seven of them, did 109 of 112 right without it. The numbers and their limits are in [RESULTS.md](RESULTS.md).

## Install

### Any tool, one command

Clone the repo and run the installer. It finds Claude Code, Antigravity, OpenCode and Codex on your machine, copies the skill into each, and adds the short rules to their global rules file inside a marked block. Running it again updates that block and leaves the rest of your rules alone.

```bash
git clone https://github.com/webtools-dotcom/high-quality-skills
cd high-quality-skills
./install.sh            # macOS, Linux, Git Bash
```

```powershell
git clone https://github.com/webtools-dotcom/high-quality-skills
cd high-quality-skills
powershell -ExecutionPolicy Bypass -File .\install.ps1   # Windows
```

### Claude Code, as a plugin

```
/plugin marketplace add webtools-dotcom/high-quality-skills
/plugin install deepcraft@high-quality-skills
```

### By hand

Copy `skills/deepcraft` into your tool's skills folder, and paste the contents of `AGENTS.md` into its global rules file. For OpenCode, also copy `commands/deepcraft.md` into `~/.config/opencode/commands/`.

| Tool | Skills folder | Global rules file |
|---|---|---|
| Antigravity | `~/.gemini/config/skills/` | `~/.gemini/AGENTS.md` |
| OpenCode | `~/.config/opencode/skills/` | `~/.config/opencode/AGENTS.md` |
| Claude Code | `~/.claude/skills/` | `~/.claude/CLAUDE.md` (optional) |
| Codex, Gemini CLI, Cursor, Copilot, Amp | `~/.agents/skills/` | your tool's `AGENTS.md` |

For one project only, use `.agents/skills/deepcraft/` and an `AGENTS.md` at the project root. Most tools read both.

## The UI check hook

Models don't reliably run checks they are told to run, so the installer also adds a hook. After the agent writes or edits a page or stylesheet (`.html`, `.css`, `.jsx`, `.tsx`, `.vue`, `.svelte`, `.astro`), [`scripts/ui-check.mjs`](skills/deepcraft/scripts/ui-check.mjs) runs Impeccable's free rule-based detector and an emoji-as-icon scan. Scripts (`.js`, `.mjs`, `.ts`) get the emoji scan and a saved-data scan, which flags data read from `localStorage` and used without checking its shape (the usual reason a generated app crashes on old data). For plain pages that open straight from disk, [`scripts/page-check.mjs`](skills/deepcraft/scripts/page-check.mjs) also flags element IDs the code looks up that the page doesn't have and functions called but never written, and, if Chrome or Edge is installed, opens the page headless, clicks every button, makes saving fail to see that the person is told, moves its clock past midnight to see that "today" moves too, checks that cleared sample data stays cleared, that opening it again doesn't pile up more saved data each time, that nothing marked hidden is on screen because of a CSS rule, and that saved data it can't read is not overwritten on the next open or by the next save, reloads it with old saved data and reports every error thrown, and points out a browser profile the agent's own tests left in the project (set `DEEPCRAFT_BROWSER` to pick a browser; it needs Node 22 or newer). In Claude Code a Stop hook also runs the page check once more before the agent says it is done, and sends it back (at most twice) if the app still throws errors or a test fails. Then it hands the problems straight back to the model with line numbers. It needs Node and `npx`, uses no AI model and no API key, reports a file at most three times per session, and stays silent if anything fails.

| Tool | Where the hook lives |
|---|---|
| Claude Code | [`hooks/hooks.json`](hooks/hooks.json), active when installed as a plugin |
| OpenCode | [`plugins/opencode/deepcraft-ui-check.js`](plugins/opencode/deepcraft-ui-check.js), copied to `~/.config/opencode/plugins/` (OpenCode 2.x plugin format) |
| Antigravity | [`plugins/antigravity/deepcraft`](plugins/antigravity/deepcraft), copied to `~/.gemini/config/plugins/deepcraft` (on by default; check with `agy plugin list`) |

The check clicks everything, but it can't know what a button is for. For that the skill has `walk.mjs`, which uses the app the way its owner would: `node skills/deepcraft/scripts/walk.mjs index.html "tap New order" "fill Price = 500" "tap Save" "reopen" "see 500"`. It stops at the first step that fails and shows what was on the screen.

Left to choose, a model gives every app the same layout. So `scripts/start.mjs` starts a new app from a small one that already works, and `scripts/pick.mjs` rolls the two main colours, where the first one goes, two lettering styles to choose from and the page background, once per app.

Saving is where generated apps lose data, so the skill hands over that part ready-made: `assets/store.js` handles saving, Undo, a full phone, damaged data, a second tab and midnight. In a plain page `assets/screen.js` does the same for buttons, forms, correcting and deleting. Its tests are beside the checker's. `assets/use-store.ts` does the same for React. Money is the other place, so `assets/money.js` does balances, since when somebody owes, deposits, rent by the day and the month's profit.

An app made with Vite (React, Vue, Svelte) shows nothing when its page is opened from disk, so the check builds it into a temporary folder first and opens that. Other build tools, such as Next.js, it can't open, and it says so.

To run it by hand: `node skills/deepcraft/scripts/ui-check.mjs index.html`. Its tests: `node --test "skills/deepcraft/scripts/*.test.mjs"`.

## Use

Work as usual. The rules tell the agent to load the skill for features, apps, screens, plans, hard bugs and reviews, but weaker models sometimes skip it. **To make sure it is read, start the request with `/deepcraft`:**

```
/deepcraft build me a tiffin tracker for 30 customers ...
```

In Claude Code and Antigravity, `/deepcraft` is the skill itself. In OpenCode it is the command file, which tells the model to read the skill and `flaws.md` before coding and to report each flaw check it ran.

For large work, ask for the plan first, read it, then build in a fresh chat. Free models keep quality better with a short, focused context.

To check it is loaded, ask your agent: "which skills can you see, and what do your global rules say?"

## Update

```bash
git pull && ./install.sh
```

## Credits

The UI rules in `references/ui.md` are written in our own words, using ideas from [Anthropic's frontend-design skill](https://github.com/anthropics/skills/tree/main/skills/frontend-design) (Apache-2.0), [Impeccable](https://github.com/pbakaus/impeccable) (Apache-2.0) and [Vercel's Web Interface Guidelines](https://github.com/vercel-labs/web-interface-guidelines) (MIT). The optional `npx impeccable detect` check runs Impeccable's own package from npm; set `DO_NOT_TRACK=1` to turn off its telemetry.

## License

[MIT](LICENSE)

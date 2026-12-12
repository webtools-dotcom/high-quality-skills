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

It ships as one short `SKILL.md` plus five reference files the agent opens only when the task needs them:

| File | Opened for |
|---|---|
| [`references/planning.md`](skills/deepcraft/references/planning.md) | a feature or app that needs a plan |
| [`references/code.md`](skills/deepcraft/references/code.md) | structuring several functions or files |
| [`references/debugging.md`](skills/deepcraft/references/debugging.md) | a bug whose cause isn't obvious |
| [`references/ui.md`](skills/deepcraft/references/ui.md) | anything a person will look at |
| [`references/review.md`](skills/deepcraft/references/review.md) | reviews, audits, before shipping |

[`AGENTS.md`](AGENTS.md) holds a 120-word version of the same method. It goes into your tool's always-on rules, so even small tasks get the basics and the agent knows to load the full skill for bigger ones.

**Does it help?** In small tests on a free model it made code noticeably cleaner and shorter, and made screens more focused. It did not change whether tasks passed, because free models already pass easy tasks. The numbers and their limits are in [RESULTS.md](RESULTS.md).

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

Copy `skills/deepcraft` into your tool's skills folder, and paste the contents of `AGENTS.md` into its global rules file.

| Tool | Skills folder | Global rules file |
|---|---|---|
| Antigravity | `~/.gemini/config/skills/` | `~/.gemini/AGENTS.md` |
| OpenCode | `~/.config/opencode/skills/` | `~/.config/opencode/AGENTS.md` |
| Claude Code | `~/.claude/skills/` | `~/.claude/CLAUDE.md` (optional) |
| Codex, Gemini CLI, Cursor, Copilot, Amp | `~/.agents/skills/` | your tool's `AGENTS.md` |

For one project only, use `.agents/skills/deepcraft/` and an `AGENTS.md` at the project root. Most tools read both.

## Use

Work as usual. The rules apply to every task, and the agent loads the full skill for features, plans, hard bugs, screens and reviews. To be sure it is used, start a request with "use deepcraft".

For large work, ask for the plan first, read it, then build in a fresh chat. Free models keep quality better with a short, focused context.

To check it is loaded, ask your agent: "which skills can you see, and what do your global rules say?"

## Update

```bash
git pull && ./install.sh
```

## License

[MIT](LICENSE)

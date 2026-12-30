# Test results

Measured in December 2026 with OpenCode and a free model (DeepSeek V4.1 Flash), comparing the same task with and without the skill. Each task ran in a fresh copy of a small project, with hidden tests the model never saw. Gemini 4 Hydrogen was tried through the Gemini API free tier, but its limit of 20 requests a day ran out after about one task.

**Read these as early signs, not proof.** Each comparison has 2 runs a side, scored by one person.

## Code quality

Feature: in a laundry-booking app, let the warden mark machines broken and fixed, block bookings on broken machines, warn people who already booked one, and add weekly per-machine stats. It touches four existing files, so it shows how the model structures code. Each solution was scored out of 10 for structure, naming, size, fit with the project and test quality.

| Version | Scores | Hidden pitfalls found in the code |
|---|---|---|
| No skill | 6, 1.5 | Both added alias names for the same functions; one wrote 222 lines in one file that guess the shape of their input |
| Skill, first draft | 8.5, 3.5 | One guessed which argument was which and swapped them |
| Skill with the "one way to call it" rule | 8, 9 | None |

The first four were scored blind. The last two were scored knowing they used the skill.

Feature: a weekly spending limit in a canteen wallet app.

| Version | Hidden tests passed | New lines of code |
|---|---|---|
| No skill | 11/11, 11/11 | 58, 47 |
| Skill | 11/11, 11/11 | 38, 23 |

## A stronger model: Claude Haiku 5.5

The same two features, run with Claude Code and Haiku 5.5 at medium effort, 2 runs a side, scored blind.

| Task | No skill | Skill |
|---|---|---|
| Laundry: broken machines | 6.5, 7.5 | 7.5, 8 |
| Canteen: weekly limit | 7.5, 8 | 7, 8.5 |

All 8 runs passed every hidden test. Without the skill, Haiku 5.5 already wrote short, clean code with no aliases or input guessing, so the skill had less to fix: a small edge on the open-ended laundry feature (one run without it kept state hidden in a module), and none on the small, clear canteen task. Cost per run was about the same either way.

The skill helps most where a model has bad habits of its own.

## Whole prototypes: Claude Haiku 4.5

The closest test of real use: one request for a complete phone web app, then a review of the finished code for flaws, the way a stronger model would review it later. Scored blind, out of 10.

- **Tiffin service** (customers, skipped days, today's cooking count, monthly bills).
- **Housing-society maintenance** (payments, advance payments, who hasn't paid, total owed, receipts). The flaw checklist was not written from this app.

| App | No skill | Skill without flaw hunt | Skill with flaw hunt |
|---|---|---|---|
| Tiffin | 4, 6 | 4, 3.5 | 7, 6, and one run that stopped after a plan |
| Society | 4, 4 | | 4, 5.5 |

What the flaw hunt changed: the best tiffin run used local dates, one field for veg or non-veg, correct month lengths and escaped names, all items on the list. What it didn't: the society runs mostly wrote the app in two or three steps without opening the skill, and every society app still mishandled advance payments when deciding who hasn't paid. Gradient cards and emoji icons dropped from every no-skill app to half of the skill apps.

The run that stopped after a plan led to one more line in the skill: when asked to build, build in the same turn. That line has not been retested.

## Making sure the model reads the skill

In the runs above, Haiku 4.5 often wrote the whole society app in two or three steps without opening the skill. So `AGENTS.md` now says the first action for any build is to load the skill and read `flaws.md`, `SKILL.md` says to read `flaws.md` before writing code, and `/deepcraft` was added (a command file for OpenCode; in Claude Code and Antigravity the skill already is a slash command). Four more society builds with Haiku 4.5, with every tool call logged:

| How it was asked | Loaded the skill | Read `flaws.md` before coding | Score |
|---|---|---|---|
| Plain request, new `AGENTS.md` | 2 of 2 | 2 of 2 | 4, 4 |
| Starting with `/deepcraft` | 2 of 2 | 2 of 2 | 6.5, 5.5 |

Earlier society scores: 4 and 4 without the skill, 4 and 5.5 with it.

- **Reading is now reliable:** 4 of 4, up from about 0 of 2. All four handle advance payments in some way, and none has a gradient (the earlier eight had 20 between them).
- **`/deepcraft` gave the better code.** Both runs record which months each payment covers, so a flat that paid ahead shows as paid. The two plain-request runs keep one running total of money paid against months since January 2024, so every flat starts out owing about Rs 90,000, and a payment made in advance goes to 2024 instead of the coming months.
- **Still missed:** no run lets you edit a payment, only one can delete one, and when billing starts was guessed in all four. Two reports still tick checks that the code fails. Reading the checklist is not the same as passing it.
- Not yet tried in OpenCode or Antigravity themselves.

## UI rules and a checker

`ui.md` was rewritten using ideas from three open-source sources: Anthropic's frontend-design skill, Impeccable and Vercel's Web Interface Guidelines. The model now writes the design down as CSS variables first, with one accent taken from the subject. It gets a "never do these" list, and it is told to run `npx impeccable detect`, a free checker that needs no AI model. Ten of the rules also went into `AGENTS.md`. Four Haiku 4.5 builds were started with `/deepcraft`, and the checker was run on every build:

| Builds | Impeccable findings per app | AI colour palette |
|---|---|---|
| No skill (4) | 5, 7, 7, 13 | 4 of 4 |
| Earlier skill versions (10) | 1 to 6 | 2 of 10 |
| New UI rules (4) | 0, 0, 0, 1 | 0 of 4 |

![Before and after at 375 px](docs/ui-before-after.png)

- **Gone:** gradients, emoji icons, rainbow stat cards, purple. All four builds put their colours in CSS variables (77 to 130 uses each).
- **Not yet good design:** two builds still open on a grid of big-number cards, which the rules ban; one has a large empty gap; and one uses a dark navy look. That last build read an older copy of the skill installed on the test machine. The screens are calm and plain rather than special.
- None of the models ran the checker. The test harness blocked the `npx` command they tried first, so this part is untested.

## Thinking like a stronger model: build.md, layout and sample data

I wrote down how I build a prototype myself and turned it into `references/build.md`: a credit book for a kirana shop, built start to finish. It covers:
- picturing the person
- the hard part, solved by storing what happened and computing balances from it
- the rules the request implies
- one idea taken from the subject's real world
- a layout chosen from the screen's question
- realistic sample data
- careful details (₹1,25,000 formatting, undo, WhatsApp sharing)
- a hand-checked total

`ui.md` gained a table for choosing the layout from the screen's question, a method for finding the screen's "idea of its own", a sample-data rule and a screenshot self-check. `code.md` gained the ledger pattern, which was checked by running it, and a one-state, one-render structure for plain HTML apps. `review.md` and `debugging.md` gained a step each.

Eight Haiku 4.5 builds, including an app type the skill had never seen (a cricket turf booking app), with the global skill copy moved aside so the no-skill runs couldn't see it:

| | Turf, no skill (2) | Turf, `/deepcraft` (2) | Tiffin, `/deepcraft` (2) | Society, `/deepcraft` (2) |
|---|---|---|---|---|
| Read `build.md`, `flaws.md`, `ui.md` | — | 2 of 2 | 2 of 2 | 2 of 2 |
| Opens on labelled sample data | 0 | 2 | 1 | 2 |
| Purple palette, emoji in the header | 1 and 2 | 0 | 0 | 0 |
| Impeccable findings | 3, 5 | 2, 2 | 1, 5 | 0, 3 |

![Round 2 at 375 px](docs/ui-round2.png)

- The turf builds now open on a pitch-by-hour grid with sample bookings and "collected today" at the top. The no-skill builds open on an empty grid under a gradient header.
- **Still wrong in round 2:** both society builds guessed when billing started, a date fixed in the code. `flaws.md`, which every build reads, now says to store a start month and to count a month as paid only when the total paid covers it. A rerun with two society builds then did both: each stored a start month, and computed balances and "paid this month" from the payments.
- **Still weak:**
  - Some builds use ✓ as an icon.
  - One tiffin build shows its "Saved · Undo" bar on first load.
  - Two builds crashed when another app's saved data was in the same browser storage, so "broken saved data must not crash" is still not followed.
  - No build ran the checker or took a screenshot of itself, even when allowed. Those steps need a stronger nudge or a hook.

## The UI check hook

The checker now runs by itself after every edit to a UI file, through a hook (Claude Code plugin, OpenCode plugin, Antigravity plugin). Tested in Claude Code with Haiku 4.5, `/deepcraft` plus the hook, one build each of tiffin, society and turf:

- The hook fired, and the model acted on it. In the tiffin build it wrote "Fixing the contrast and emoji issues the UI checker found", then darkened the accent colour and removed the emoji.
- Problems left at the end: tiffin 1, society 0, turf 0. Without the hook, the same skill builds ended with 0 to 5.
- Once, the model made several edits at once and one report arrived after a later edit, so it looked stale. Each report now says when it checked the file.
- Only three builds: three more were cut short by a usage limit, not by the hook.
- **OpenCode with DeepSeek V4.1 Flash (free), one tiffin build:** the first try showed the plugin never loaded, because OpenCode 2.4 changed its plugin format. After rewriting it, the hook reported twice (a thick border stripe in the CSS, a cream page background), DeepSeek fixed each one in its next edit, and the finished page had 0 problems. Both tries hit the 15-minute limit, with or without a working hook, so the free model is simply slow.
- **Antigravity with Gemini Flash, two tiffin builds:** the first showed the installed hook failing on every tool call, because Antigravity on Windows doesn't expand `~` in a hook command. The hook now uses a path relative to the plugin folder. In the second build it ran after every edit, and its reports went 1, 3, 2, 1 as Gemini fixed them (flat type sizes, an icon box over each heading, a cream background, spacing that was all 4px). Both builds ended with 0 problems, so on this task Gemini Flash did well with the skill alone; the hook caught the slips along the way.

## Saved data that crashes the app

Earlier builds broke when the browser held old or foreign data under the same storage key. To measure it, 18 generated apps were loaded with junk, `{}`, `[]` and `null` in their saved data: 13 crashed, 5 survived. Most crashing apps did wrap `JSON.parse` in `try`, but then used the result as-is, so data with the wrong shape crashed them later. The apps that survived took each field with a fallback inside the `try` (`data.customers || []`).

The checker now flags this pattern. On those 18 apps it flags all 13 that crash and none of the 5 that don't. It was tuned on the same apps, so expect it to do worse on new code. `flaws.md` now shows the safe pattern. On three new Opus builds it raised no false alarms: all three check the shape of saved data, and the checker passed them.

## Blind comparison with Opus

Claude Opus 5.5 built the tiffin, society and turf apps once each, without the skill. A separate judge (Claude Sonnet 5.5) scored them against the free-model builds made with the skill. The judge saw each build's files under a letter, plus phone and desktop screenshots of the first screen, and was not told which model made which. It read the code but did not run the apps.

| Task | Build (with skill unless noted) | UI | Code | Rank |
| --- | --- | --- | --- | --- |
| Tiffin | Opus, no skill | 7 | 8 | 1 |
| Tiffin | Gemini Flash, no hook | 7 | 5 | 2 |
| Tiffin | Gemini Flash, hook | 5 | 6 | 3 |
| Tiffin | Haiku 4.5, hook (1) | 4 | 2 | 4 |
| Tiffin | DeepSeek V4.1 Flash, hook | 5 | 3 | 5 |
| Tiffin | Haiku 4.5, hook (2) | 3 | 1 | 6 |
| Society | Opus, no skill | 7 | 7 | 1 |
| Society | Haiku 4.5, hook (1) | 3 | 3 | 2 |
| Society | Haiku 4.5, hook (2) | 4 | 2 | 3 |
| Turf | Opus, no skill | 7 | 7 | 1 |
| Turf | Haiku 4.5, hook (2) | 3 | 2 | 2 |
| Turf | Haiku 4.5, hook (1) | 2 | 2 | 3 |

- **Opus is still ahead on every task.** Gemini Flash came closest; on tiffin its UI score tied Opus.
- **The gap is mostly broken features, not looks.**
  - Both Haiku turf apps fail on load because of a wrong element ID.
  - One Haiku tiffin app has no "Add customer" button.
  - The DeepSeek build calls five view functions it never wrote, which the judge read as unfinished; that run had hit the 15-minute limit.
  - Both Haiku society apps get the month arithmetic wrong.

  The judge's comment on turf: these suggest the app "was never opened and checked".
- **What Opus did that the others did not:** it kept the money and date rules in a separate module, wrote tests, checked the shape of saved data, and showed the arithmetic behind each bill.
- **Limits:**
  - One Opus build per task.
  - One judge model.
  - The judge did not run the apps.
  - File layout hints at the model: the Haiku builds are single files.

## Closing the gap: a page check that opens the app

After the comparison, `scripts/page-check.mjs` was added to the hook. It flags element IDs the code looks up that the page lacks, and functions called but never written. It also opens the page in headless Chrome or Edge, clicks every button, reloads with old saved data, and reports every error.

- **On the 28 earlier builds:**
  - The static part flags 4: both dead Haiku turf apps, the broken Haiku society receipt, and DeepSeek's 5 missing views. It raises no false alarm on any Opus or Gemini build.
  - The browser run also catches 10 of the 13 apps that crash on old saved data.
- **Haiku 4.5 rebuilt all three apps twice each with the new hook (about $1.85):**

  | Problem | Old Haiku builds | New Haiku builds |
  | --- | --- | --- |
  | Dead on load or on a button | 4 of 6 | 0 of 6 |
  | Crash on old saved data | 4 of 6 | 0 of 6 |

  These counts come from the checker itself.
- **Blind judge again (Sonnet 5.5, old and new Haiku builds plus Opus in one pool):**
  - Tiffin ranking: Opus, new 2, old 1, new 1, old 2.
  - Society ranking: Opus, new 1, new 2, old 1, old 2.
  - Turf was not judged: the usage limit was hit.
  - New Haiku code scores were 3, 4, 3.5 and 2.5, against 3, 2, 2 and 2 before. Opus scored 8 and 7.
- **Turf (judged after the limit reset):** both new Haiku builds ranked above both old ones (code 3 and 4, against 2 and 2). Opus was first.
- **What was still missing after this round:** the pages no longer died, but the business rules were still wrong (month arithmetic), and sample data came back after Clear or was wiped along with real records.

## Two more tries: rule tests, a sample-data check and a final check

Each round below rebuilt the three apps twice with Haiku 4.5. The judge scored the new builds blind, in one pool with Opus and the round-two builds above.

- **Pushing for rule tests made things worse.**
  - The hook asked for the money and date rules to go into their own file with `node --test` cases. All six builds did that, and all their tests passed.
  - The judge still ranked these builds below round two's in every task. Code scores were 3 and 2 (tiffin), 2 and 2 (society), 2 and 2 (turf), against 4 and 3, 3 and 2, and 3 and 4 for round two.
  - The tests only confirmed Haiku's own wrong rules. Meanwhile the restructuring broke the main screens: in one build a customer could not be added, and in another tapping a free slot did not open the booking form.
  - The push was removed. The hook still runs tests a model writes on its own and reports the ones that fail.
- **A sample-data check was added to the browser run.** It clicks the sample strip's "Clear", opens the page again, and reports if the sample data came back. On all earlier builds it flagged 8, including both round-two Haiku society apps the judge flagged for this, and no Opus build. It missed one tiffin build that the judge did flag.
- **A final check before the model finishes** (a Claude Code Stop hook). It reruns the page checks on every page the model edited, and sends the model back if the app is still broken, at most twice.
  - Why: in the rule-test round, Haiku was shown a load error 4 times, then reported "No `app is not defined` on load" while the page still failed exactly that way. The per-file report limit had stopped repeating it.
- **With the sample check and the final check, Haiku did a little better.**
  - All six builds passed every check.
  - Turf: both new builds ranked above both round-two builds.
  - Tiffin: one new build scored the best Haiku code score so far (5); the other was the worst.
  - Society: mixed.
  - The six new builds averaged a code score of 3.0, against 2.7 for round two's in the same pool. Opus scored 8, 7 and 8.
  - With two builds per task this could be noise.
- **The gap that remains is the business rules, which no check has fixed.**
  - In the society app, dues were counted from a hard-coded month, or one payment marked a flat paid forever.
  - In the turf app, money was added up by the day the game is played instead of the day it was paid.
  - In one tiffin build, editing a customer created a copy.

  Opus gets these right without any skill. Gemini Flash with the skill scored 5 to 6 for code in the first comparison, so the gap is narrower with the free models the skill is meant for than with Haiku 4.5.

## Gemini Flash with the current skill and checks

One Gemini Flash build per task in Antigravity, with the current skill and hook, judged blind against the same Opus builds and the best Haiku build from round four.

| Task | Opus, no skill (UI/code) | Gemini Flash + skill | Haiku 4.5 + skill |
|---|---|---|---|
| Tiffin | 8/7, 1st | 6/6, 2nd | 3/2, 4th |
| Society | 6/6, 2nd | **8/7, 1st** | 3/2, 3rd |
| Turf | 7/8, 1st | 7/6, 2nd | 3/3, 3rd |
| Average | 7.0/7.0 | 7.0/6.3 | 3.0/2.3 |

- All three Gemini builds passed every check: no dead page, no crash on old saved data, sample data stays cleared, and their own tests pass. Each put the business rules in a separate file with tests without being pushed to.
- On society, the judge ranked Gemini first, above Opus: "a floor-by-floor 4x6 board" and "a separate, validated ledger with oldest-first allocation".
- On tiffin, the new Gemini build scored 6/6 against 6/5 for the Gemini build from the first comparison, which was in the same pool.
- What still separates Gemini from Opus, in the judge's words for two of the three builds: unreadable saved data is "silently overwritten with sample data". The app no longer crashes, but a broken save is replaced with demo records and the original is lost. No check catches this yet.
- One build per task, so treat single scores with care. The judge cost about $2.

**Follow-up: a check for overwritten saved data.** The page check now cuts each saved value in half, as a cut-off save would, opens the page and reports if the original is gone from storage. On 20 earlier builds it flagged 13: all three Gemini builds, 9 of 12 Haiku builds and the Opus society build, which the judge had also faulted for saving over unreadable data. The Opus tiffin build passed this check but was also faulted, because it saves over the data later, on the next edit; the check only sees what happens on opening. A page that keeps unreadable data passes (covered by a test). Three new Gemini Flash builds with this check and the new rule in `flaws.md`: none lost unreadable data, against all three in the round before. The hook never had to report it, so the written rule did the work: each build copies unreadable data to a backup key, shows a warning, and doesn't save over it. The hook did report sample data that came back after Clear (tiffin, society) and a function that was called but never written (turf); Gemini fixed both, and all three builds end with every check passing. Gemini also opened the checker's source to read what it tests. The fixes are real, but a model could in principle write to the check instead of the problem. Not judged blind (no paid run).

**DeepSeek in OpenCode with the same checks.** One DeepSeek V4.1 Flash (free) build per task. In the first comparison DeepSeek's tiffin build broke on a button because 5 functions were never written. This time the hook reported, across the three builds, functions called but never written, sample data that came back after Clear, and saved data overwritten on the next open; DeepSeek fixed every one, and all three builds end with every check passing. Turf took 26 minutes and society 29. Tiffin hit the 30-minute limit while still working, but what it left passes every check. Not judged blind.

**Blind judging of these builds.** Same judge and prompt, four builds per task, all builds' screenshots taken from an empty browser:

| Task | Opus, no skill | DeepSeek + skill | Gemini + skill, new rule | Gemini + skill, before it |
|---|---|---|---|---|
| Tiffin | 6/6, 2nd | **8/7, 1st** | 6/6, 3rd | 5/4, 4th |
| Society | 4/4, 4th | **8/7, 1st** | 6/5.5, 2nd | 6/3.5, 3rd |
| Turf | **6.5/7, 1st** | 7/6, 2nd | 5/5, 3rd | 5/4, 4th |
| Average | 5.5/5.7 | **7.7/6.7** | 5.7/5.5 | 5.3/3.8 |

- DeepSeek, the free model, ranked first in two of three tasks and second in the third.
- The Gemini builds made with the saved-data rule beat the ones made before it in every task (code 5.5 against 3.8). The judge called the older builds' overwrite of saved data "catastrophic data loss".
- Opus scored lower here than in the previous round (5.5/5.7 against 7.0/7.0) for the same builds. Scores are relative to the other builds in the pool, and this judge counted saved data that gets overwritten against Opus as well. Compare ranks within a round, not scores across rounds.
- What still costs points: money counted by the day the game is played (DeepSeek turf), a "today" date fixed when the page opens and stale after midnight (Gemini tiffin and turf), and a save that is refused silently while the app says "saved" (Gemini society).
- One build per model per task and one judge run, so a single rank can swing. The judge cost about $2.70.

**Follow-up: a check for a stale "today".** The page check now runs the page on a clock it can move, moves it forward a day, runs the page's timers once and tells it the tab is visible again. If the page showed today's date before and still shows yesterday's after, it reports it. On 24 earlier builds it flagged 7: both Gemini builds the judge faulted for this, the older Gemini tiffin build, and 4 Haiku tiffin builds. No Opus or DeepSeek build was flagged, and their code does work the date out again. A page that only shows counts and never shows a date isn't checked. Gemini Flash reran tiffin and turf with the new rule and check: both builds update the date when the page becomes visible again, and both pass every check. As with the saved-data rule, the hook never had to report it; the written rule in `flaws.md` was enough. The hook only reported sample data coming back in turf, which Gemini fixed. Not judged blind.

**Trying to cut token cost.** The four files a build reads were trimmed by about 13% (duplicated text between `SKILL.md`, `build.md`, `ui.md` and `flaws.md` removed), and the skill now says to run the checker once at the end when the hook already reports after each save. Three DeepSeek builds with the trimmed skill against the three from before:

| | Before (3 builds) | Trimmed (3 builds) |
|---|---|---|
| Steps | 50, 66, 54 | 34, 46, 89 |
| Tokens read from cache | 17.3 M | 16.9 M |
| New input tokens | 585 k | 451 k |
| Output and thinking | 343 k | 344 k |
| Checker run by the model itself | 14 | 10 |
| All checks pass at the end | yes | yes |

- No real saving: the difference is smaller than the spread between builds. The skill's files are about 7k tokens of a build's input; most of the cost is the number of steps, and each step resends the whole conversation.
- Where DeepSeek's extra steps go: reading the checker's source code and writing its own headless-browser test scripts (2 to 4 per build), on top of the hook's reports.
- Kept the trim anyway, because it removes repetition without losing a rule and every check still passes. Not judged blind.

**Follow-up: a check for a save that fails silently.** The page check now makes saving fail, as when storage is full or blocked, clicks buttons and fills and submits the first form it finds until the app tries to save, then reports a crash or a page that says nothing. It reached a save in 16 of 23 earlier builds: 3 Haiku builds crashed, 2 older Gemini builds caught the error and ignored it, and 11 showed a real message ("Could not save on this phone. Storage may be full"). In the other 7 it found no way to save by clicking, including the Opus turf build, which the judge had faulted for this, so it misses some cases. A test covers a crash, a silent catch and a page that tells the person. Rerun with DeepSeek in OpenCode: in society the hook reported a crash on a failed save, then a page that said nothing; DeepSeek fixed both and the app now says "Couldn't save on this phone". In turf it reported a crash; DeepSeek wrapped the save and shows a banner (seen in the code, because the final check found no way to save by clicking). The tiffin build stopped early when OpenCode's free daily limit ran out. The society build also left a 116 MB folder of its own Chrome profiles and screenshots in the project while testing itself. Gemini Flash in Antigravity built all three apps and each passes every check and its own tests. The check reached a save in all three, and each app says "Couldn't save on this phone". The hook never reported a failed save: the written rule in `flaws.md` was enough. It did report sample data coming back after Clear in tiffin, which Gemini fixed. Judged blind below.

**Blind judging of these builds.** Same judge and prompt, and the same Opus builds. The earlier DeepSeek builds (from the round DeepSeek won) are in the pool to see whether the newer skill helped. DeepSeek's new tiffin build is left out because it is incomplete.

| Task | Opus, no skill | Gemini + skill, new | DeepSeek + skill, new | DeepSeek + skill, earlier |
|---|---|---|---|---|
| Tiffin | 7/5.5, 2nd | 5.5/5.5, 3rd | incomplete | **7.5/7, 1st** |
| Society | 5/4, 4th | 7/5, 3rd | **8/6, 1st** | 8/6, 2nd |
| Turf | 6/6, 2nd | 6/4, 4th | **7/7, 1st** | 7/6, 3rd |
| Average | 6.0/5.2 | 6.2/4.8 | 7.5/6.5 (two tasks) | 7.5/6.3 |

- A DeepSeek build ranked first in every task. New against earlier DeepSeek on the same two tasks: 7.5/6.5 against 7.5/6.0, too close to call an improvement.
- Gemini's UI is level with Opus here, but its code is slightly behind, and it came last in tiffin and turf.
- **The unreadable-data check has a hole.** Gemini's tiffin and turf builds leave unreadable data alone on opening and say it won't be overwritten, then write over it on the next save with no copy kept. Confirmed by running both: cut the saved data, reopen, add one record, and the original is gone. Both pass the check, because it only looks after opening. The Opus tiffin build was faulted for the same thing two rounds ago.
- Other faults confirmed in the code: adding a lunch skip for a day erases a dinner skip already there, so the meal is billed (Gemini tiffin, confirmed by running it); receipt numbers come from a payment's position in the list, so they change when an older payment is added (Gemini society); after unreadable data the app says "Payment recorded" though nothing is saved (new DeepSeek society); changing the advance ignores money already collected, so a Rs 1,200 slot can show more than Rs 1,200 (new DeepSeek turf); clearing samples removes real entries attached to an edited sample record (new DeepSeek society, earlier DeepSeek tiffin).
- The phone screenshots are cut off at the right edge in every build, because the headless browser lays the page out wider than 390 px. The judge noticed and did not score it.
- One build per model per task and one judge run. The judge cost about $2.30.

**Follow-up: closing that hole.** After reopening with unreadable data, the page check now also uses the app until it saves, and reports if the original is gone. If an app starts empty, the check adds a record first, so there is something to damage. Buttons that replace data on purpose ("Start fresh", "Restore") are left alone. On 35 earlier builds, 5 that kept the data on opening lose it on the next save: the two Gemini builds above, two Haiku builds and the Opus tiffin build the judge had faulted for this. The code of all five writes over the data with no copy. No DeepSeek build was flagged. In 13 of the 35 the check saw no save after the damaged open: 11 of those have code that keeps a copy or blocks saving, one Haiku turf build has neither, so the check can still miss a case, and one is the Opus turf build, where it never managed to add a record. The check takes about 2 seconds longer on most pages and 11 on the slowest. `flaws.md` now says to copy the unreadable text right away. Gemini Flash then rebuilt tiffin and turf with the new rule and check. Both pass every check and their own tests, and both copy unreadable data to another key. Confirmed by hand in both: cut the saved data, reopen, add one record, and the original is still there. The hook never had to report it, so the written rule did the work again; it only reported design points (heading size, spacing, a beige background). In turf the automatic check saw no save after the damaged open, so only the manual test covers that build. The new tiffin build also stores lunch and dinner skips separately, so one no longer erases the other. Not judged blind.

**Follow-up: reaching a save in more apps, and leftover test files.** The check got stuck for three reasons: it typed "100" into phone fields that ask for digits, it clicked a tab early and never got back to the slots, and it skipped fields outside a `<form>`. It now fills phone fields with a phone number, clicks buttons that add or record something first and tabs late, fills loose fields, and tries tomorrow if today is refused.

- It reaches a save in 33 of 37 earlier builds, against 16 of 23 when the check was first added. The four it still misses are two Haiku society builds, one Haiku turf build and one DeepSeek society build.
- After damaged data it now catches the Haiku turf build it had missed, so 6 builds are flagged for losing data on the next save. Two more Haiku builds are flagged for crashing when a save fails. No DeepSeek build and no Gemini build from the last round is flagged.
- Most turf builds check faster (about 30 seconds down to 12); the Opus turf build still takes 33.

DeepSeek left its own test files in 3 of 9 builds: screenshots in two, and 116 MB of Chrome profiles in a third. Once everything else passes, the hook now points out a browser profile left in the project. It doesn't flag folders of screenshots, because those could be the person's own; `ui.md` asks for them to go in the temp folder instead. No model has been rerun with these two changes yet.

**A mistake found in the judging itself:** the screenshot browser profiles were reused between rounds, and pages opened as files share one storage, so some first-screen screenshots showed data left by other builds. The judge noticed and said it scored from the code. This affected every build in every round at random, not one model; the script now starts each screenshot from an empty profile.

## New apps the skill was never tuned on

Everything above was tuned on the same three apps. So two new ones, a coaching class in Kota (attendance, part fee payments, old dues) and a medicine shop in Nashik (stock, expiry, sales, customer credit), were built once each by Gemini Flash in Antigravity and DeepSeek V4.1 Flash in OpenCode, with and without the skill. The skill was frozen first. The prompts are plain requests with no hint of what is judged.

| UI/code, blind | Gemini + skill | Gemini, no skill | DeepSeek + skill | DeepSeek, no skill |
|---|---|---|---|---|
| Coaching class | 6/8, 3rd | 6/5, 4th | 7/8, 2nd | **8/8, 1st** |
| Medicine shop | 6/6, 3rd | 6/4, 4th | **9/9, 1st** | 8/5, 2nd |
| Average | 6.0/7.0 | 6.0/4.5 | 8.0/8.5 | 8.0/6.5 |
| Problems the page check finds (coaching, medicine) | 0, 0 | 3, 2 | 0, 0 | 2, 2 |

- **Code: the skill helps on apps it has not seen.** Code scores are 2 to 2.5 points higher for both models, and the with-skill build was never the lower one. All four builds without the skill fail at least two checks; three of them lose unreadable saved data, and three keep showing yesterday's date after midnight.
- **UI: no gain.** The averages are equal for both models. The judge preferred DeepSeek's own coaching design ("the only one that looks designed for this business") to the one made with the skill, and said Gemini's coaching screen with the skill "looks like a generic template". The skill removes the usual marks of generated pages, but the result can be plain, with no identity of its own. `ui.md` has since been rewritten to ask for a name, display lettering, a lead colour with weight and a main view shaped like something from the subject. **That rewrite has not been tested on a model yet.**
- The page check is not neutral evidence: the skill was written around the same problems. The judge is.
- The medicine shop build by DeepSeek with the skill scored 9/9, the highest in any round, for money in whole paise, stock worked out from receipts and sales, and dated credit.
- Faults confirmed in with-skill code: Gemini's coaching app bills a student who joins mid-month for part of the month, which nobody asked for; DeepSeek's shows everyone ticked present before anything is saved; in Gemini's medicine app, editing an old sale takes the batch's price today, not the price it was sold at.
- The page check missed one: DeepSeek's coaching app without the skill warns that saving failed, then replaces the warning with "Attendance saved".
- "Without the skill" for Gemini was not bare: Antigravity loaded the general `frontend-design` skill installed on this computer. The logs show no trace of deepcraft in those builds.
- All four DeepSeek builds hit the 30-minute limit while still testing themselves. DeepSeek with the skill left test scripts and screenshots in both projects, although `ui.md` says to use the temp folder, so that rule did not work.
- One build per model per app and one judge run, about $2.50. The phone screenshots are now taken at a true 390 px, so nothing is cut off.

## The rewritten UI guide, old against new

Two more unseen apps, a tailoring shop in Jaipur and a wedding rental business in Lucknow, built once each by Gemini Flash and DeepSeek V4.1 Flash, with the skill before the `ui.md` rewrite (`3cebca7`) and after it (`5282d39`). Judged blind, with the design notes in the stylesheets removed.

| UI/code, blind | Gemini, old guide | Gemini, new guide | DeepSeek, old guide | DeepSeek, new guide |
|---|---|---|---|---|
| Tailoring shop | 5/4, 3rd | 7/5, 2nd | 5/3, 4th | **8/7, 1st** |
| Wedding rental | 5/4, 4th | 7/5, 3rd | **8/7, 1st** | 7/6, 2nd |
| Average UI | 5.0 | 7.0 | 6.5 | 7.5 |

- UI went up in three of four pairs (by 2, 2 and 3 points) and down by 1 in the fourth. Code scores moved too, though the code advice was the same, so part of this is chance. One build per cell.
- **Sameness is the new weakness.** All four new-guide apps had a flat coloured header; both tailor apps were navy with burnt orange, both tent apps maroon.
- DeepSeek's first new-guide rental app was never finished: one save of the main script passed its output limit and nothing was stored. The same error hit two old-guide builds (one recovered). The table uses one rebuild with the same setup. A failed first try counts against the skill: 7 of 8 builds worked the first time.
- All finished builds pass the page check, yet the judge found, and the code confirms, flaws it cannot see: a stage button one step ahead (new orders could never be marked cut), a quantity field that closes the phone's keyboard at every digit, overdue chairs promised again, `1500.00` read as 150000, "Clear sample" deleting real orders.
- Two of those came from the skill's own words: it told models to hide the sample strip once real data exists (so samples got stuck), and its line about joining on the 15th led to part fees nobody asked for. Both are corrected.
- DeepSeek wrote its own browser test tool, 13 to 55 KB of code, in 6 of 10 builds with the skill. The skill now ships one, `scripts/walk.mjs`: it uses the app step by step, types key by key, and stops where it breaks. On these apps it catches the stage button and the keyboard flaw. Its effect on new builds is not tested yet.
- `ui.md` now asks for five colour pairs with a guess of how common each is (the idea of [verbalized sampling](https://arxiv.org/abs/2510.01171)), and the number of letters in the app's name decides where the main colour goes. Tried only on design decisions so far, with Claude Haiku and three businesses: the old guide gave a full-width header band 3 times out of 3, the new one a bottom block twice and a scalloped band once. No app has been built with it yet. Repetition is common to all models: [a 2026 benchmark](https://arxiv.org/abs/2610.11539) measured 0.58 for how much a model's design changes with the subject, against 0.90 for human designers.
- Three leftover test scripts stayed in one blind copy (DeepSeek, new guide, rental), which may have helped or hurt it.

## With the skill against without it, after the fixes

Two more unseen apps, a PG (shared rooms) in Bengaluru and a mobile repair shop in Bhopal, built once each with the skill (`2ad16e1`) and without it. Judged blind, design notes removed.

| UI/code, blind | Gemini, no skill | Gemini, skill | DeepSeek, no skill | DeepSeek, skill |
|---|---|---|---|---|
| PG | 5.5/4, 4th | 6.5/5, 3rd | 7/6.5, 2nd | **8/7.5, 1st** |
| Mobile repair shop | 6/3.5, 4th | 6.5/6, 3rd | 7.5/7, 2nd | **8/7, 1st** |
| Average | 5.8/3.8 | 6.5/5.5 | 7.3/6.8 | 8/7.3 |

- With the skill, the UI score was higher in all four pairs (by 0.5 to 1) and the code score in three, equal in the fourth. One build per cell, so half a point can be chance.
- Page check: all four builds with the skill pass; the four without it have 2 to 4 problems each, mostly lost data and a date that sticks after midnight. The skill teaches exactly these points, so this is not a neutral test; the blind scores are.
- Every build with the skill used `walk.mjs` instead of writing a browser script of its own.
- DeepSeek's PG build with the skill was stopped by the test's 30-minute limit during its last walk-throughs. It was judged as it stood. The one without the skill finished after 29 minutes.
- **Still alike:** both Gemini apps came out dark blue with rust, under the names "granite-petrol" and "service-manual cobalt". The checker now reads the colour values. Not tested on a new build yet.
- The judge found, and the code confirms: a tenant who moves out owing money vanishes from the total (Gemini, with the skill; ₹49,500 became ₹45,000), a new rent rewrites old months (DeepSeek, with the skill), an Undo button behind an open dialog (Gemini, with the skill), repaired phones counted as "to finish" (DeepSeek, with the skill). `flaws.md` now covers all four.

## The same comparison on two more apps

A milk collection centre near Kolhapur and a driving school in Kochi, neither seen before, built once each with the skill (`43fb08b`) and without it. Judged blind, design notes removed.

| UI/code, blind | Gemini, no skill | Gemini, skill | DeepSeek, no skill | DeepSeek, skill |
|---|---|---|---|---|
| Milk collection | 6/3.5, 4th | 6/5.5, 3rd | 7/5.5, 2nd | **8/8, 1st** |
| Driving school | 5/3.5, 4th | 7/7, 2nd | 6/7, 3rd | **8/6.5, 1st** |
| Average | 5.5/3.5 | 6.5/6.3 | 6.5/6.3 | 8/7.3 |

- UI was higher with the skill in three pairs and equal in one (Gemini, milk). Code was higher in three and half a point lower in one (DeepSeek, driving school).
- Over this round and the one before, eight pairs on four apps: UI higher in 7 and equal in 1; code higher in 6, equal in 1, lower in 1. Still one build per cell.
- Page check: all four builds with the skill pass. Without it: 2 and 3 problems (Gemini), 2 and 1 (DeepSeek).
- DeepSeek's first two driving-school builds were cut off by the free limit, one with the skill and one without. Both were thrown away and rebuilt with the same setup.
- The dark blue with rust is gone: brown with green, terracotta with teal, brown with teal, yellow with red. **But the layout repeated.** Gemini's last four apps with the skill all have the main colour in a bottom bar. The place came from the letter count of a name the model picks itself, so `scripts/pick.mjs` now rolls it. No app has been built with that yet.
- Found by the judge or by walking through the apps, and confirmed in the code of builds **with** the skill: a class marked missed can be put back with Undo after its hour went to someone else (DeepSeek); a farmer's milk can be entered twice for one evening (Gemini); milk brought after a settlement stays hidden behind "Settled" until the next period (Gemini); 15 sample farmers instead of the 40 asked for, so nobody noticed the list had no search (DeepSeek); a sample class marked "Done" counts as real and survives Clear (Gemini); deleting a student deletes the debt without saying so (Gemini). `flaws.md` and `ui.md` now cover all six. Not tested on a new build yet.
- Two faults in our own tools: the page check took `rgba(` inside a script's styles for a missing function, and the walk tapped "Undo settlement" when told to tap "Settle". Both are fixed and have tests.

## Round 19: a reading room and a water-tanker service

A study reading room in Patna and a water-tanker service in Chennai, neither seen before, built once each with the skill (`f022e4e`) and without it. Judged blind, all four builds of an app together.

| UI/code, blind | Gemini, no skill | Gemini, skill | DeepSeek, no skill | DeepSeek, skill |
|---|---|---|---|---|
| Reading room | 5/3, 4th | 7/5, 3rd | 7/6, 2nd | **8/8, 1st** |
| Water tankers | 5/4, 4th | **6/7, 1st** | 6/5, 2nd | 8/3, 3rd |

- With the skill, UI was higher in all four pairs. Code was higher in three and lower in one (DeepSeek, tankers).
- DeepSeek's tanker build with the skill had the best screen of the four but a loading bug: every reload added the three starting lorries again (3, 6, 9) and lost the owner's edits. The page check passed it, so it now opens the page three times and reports saved data that grows each time. Checked on all eight builds: it flags only that one.
- DeepSeek hit the free limit in the middle of three builds. Each was continued in the same conversation once the limit reset; the tanker build with the skill was cut off a last time while running its own final check, after the app was finished.
- Page check: all four builds with the skill pass (the tanker one now fails the new reload check). Without it: 2 and 2 problems (Gemini), 0 and 2 (DeepSeek).
- Confirmed in the code of builds with the skill: a refused first payment still saved the student and kept the seat (Gemini); a size change on an old trip kept the old price (Gemini); the lorry clash check only caught the same start minute (DeepSeek). Each became a general rule in `flaws.md`.
- A local 9B model (Ornith 1.5, on a laptop GPU) built the reading room too. With the skill it worked for 104 steps over two hours and the page passes the page check. Without it, it stopped after 5 steps and 10 minutes, and the page throws an error on opening (a function it calls was never written). One build each.

## Round 20: school vans and a laundry counter

School vans in Lucknow and a laundry and ironing shop in Jaipur, neither seen before, built once each with the skill (`857dc5d`) and without it. From this round the second model is Qwen 4 35B (NVIDIA's free API, through OpenCode) in place of DeepSeek. Judged blind, all four builds of an app together.

| UI/code, blind | Gemini, no skill | Gemini, skill | Qwen 4, no skill | Qwen 4, skill |
|---|---|---|---|---|
| School vans | 6/4, 3rd | **8/7, 1st** | 4/2, 4th | 5/6, 2nd |
| Laundry | 6/4, 3rd | **7/7, 1st** | 2/2, 4th | 7/7, 2nd |

- With the skill, each model's build beat its own build without it in all four pairs, on both UI and code. The skill builds took first and second place on both apps.
- Page check: all four builds with the skill pass. Without it: 3 and 2 problems (Gemini); 3 problems, and a laundry page that throws on opening, a value used before it is declared (Qwen).
- Qwen 4 is slow on the free API: both builds with the skill used the full hour of their first turn and got one more turn in the same conversation, as cut-off builds did before. The van build's second turn was ended by the provider (a 503) after the app was working; the laundry build used its second hour too.
- Qwen's van build with the skill passed the page check, yet an empty dark bar covered the pickup list from the start: `.toast { display: flex }` wins over the `hidden` attribute. The page check now reports anything marked hidden that is on screen. Checked on the other skill builds: it flags only that one.
- Confirmed in the code of a build with the skill: a new laundry bundle started with the first customer chosen and one shirt already added (Gemini). It became a general rule in `flaws.md`: a new entry starts empty for who and what.

## Round 21: a scooter rental and a caterer

A scooter rental for tourists in Goa and a halwai's catering business in Indore, neither seen before, built once each with the skill (`45b4f76`) and without it, on Gemini and Qwen 4. Judged blind, all four builds of an app together.

| UI/code, blind | Gemini, no skill | Gemini, skill | Qwen 4, no skill | Qwen 4, skill |
|---|---|---|---|---|
| Scooter rental | 7/5, 3rd | **7/7, 1st** | 3/2, 4th | 6/6, 2nd |
| Caterer | 5/5, 3rd | **7/7, 1st** | 4/3, 4th | 7/5, 2nd |

- With the skill, each model's build beat its own build without it in all four pairs again; the skill builds took first and second place on both apps.
- Page check: all four builds with the skill pass. Without it: 1 and 3 problems (Gemini), 3 and 2 (Qwen).
- Qwen 4's builds with the skill again needed a second one-hour turn; the caterer finished in it, the scooter build used it all, and the page it left passes.
- The page check called two stand-in methods in a test file (`{ add() {}, remove() {} }`) functions that were never written; it now reads methods written on one line.
- Two flaws came from the skill's own words. `flaws.md` said editing a sample record leaves it a sample, so Gemini's scooter app deleted real scooters the owner had typed over the samples when Clear was pressed; and it asked for "a plain positive number", so Qwen's app refused 0 as a fuel charge and the scooter couldn't be returned. Both rules are corrected.
- Confirmed in the code of builds with the skill: the caterer form filled in 30% as an advance already taken in cash (Qwen), although the new rule about empty entries was in its copy; and moving an event's date let the guest count change after the two-day lock (Gemini). Both rules now say so directly.

## Round 22: an auto-rickshaw fleet and a gym

An owner who rents autos to drivers by the day in Pune, and a gym front desk, neither seen before, built once each with the skill (`4e3586d`) and without it, on Gemini and Qwen 4. Judged blind, all four builds of an app together.

| UI/code, blind | Gemini, no skill | Gemini, skill | Qwen 4, no skill | Qwen 4, skill |
|---|---|---|---|---|
| Auto fleet | 8/4, 3rd | **7/7, 1st** | 4/4, 4th | 6/6, 2nd |
| Gym | 6/3, 4th | **7/6, 1st** | 3/4, 3rd | 7/5, 2nd |

- With the skill, each model's build beat its own build without it in all four pairs; the skill builds took first and second place on both apps for the third round running.
- Page check: all four builds with the skill pass. Without it: 3 and 1 problems (Gemini), 3 and 3 (Qwen).
- Qwen 4's builds with the skill needed a second one-hour turn again; both ended on an NVIDIA 503 while looking at their own screenshots, after their walks passed.
- The page check called `job(s)` in "2 repair job(s)" a function that was never written; it now skips the text of template strings and still checks the code inside `${...}`.
- One flaw came from the skill's own words: `flaws.md` said money received starts "at 0 or empty" and stopped there, so Gemini's gym app read a blank box as ₹0 and saved a fully paid plan as unpaid. The rule now says an empty amount is refused on save.
- Confirmed in the code of builds with the skill: both auto apps got a repair during a rental wrong in opposite ways (Gemini allowed it, then blocked editing the rental; Qwen refused it although its billing skipped repair days); Qwen's gym dated a payment to the plan's start and added every past freeze to the current plan; Gemini's check-in toast was built before the change and always said "removed". `flaws.md` now covers each.
- Clean-round streak (every skill build passes the page check, no worst flaw loses data or gets money wrong, none traces to a skill rule, no new rule needed): 0. This round fails on money and on the empty-amount rule.

## Round 23: three bugs each in two apps already in use

The first round of repair work instead of new apps. The owner of the school vans app (round 20) and of the scooter rental app (round 21), both as built without the skill, each reported three things that went wrong. Gemini fixed them with the skill (`5c4aea8`) and without it. Judged blind from the changes: is each problem fixed at its cause, and was the rest left alone?

| Fix/scope, blind | No skill | Skill, as it was |
|---|---|---|
| School vans | **7/5, 1st** | 7/4, 2nd |
| Scooter rental | **8/5, 1st** | 7/6, 2nd |

- **The skill lost both, narrowly: the first pairs it has lost since these blind rounds with four builds began.** All four builds pass the page check.
- The cause was the skill's own routing. It sent every task to `flaws.md` and `ui.md`, the checklists for new apps, and named `debugging.md` only for "a bug whose cause isn't obvious", so Gemini never opened it. The vans fix rewired every save in the app and left the midnight bug without a test.
- Bug fixes now go to `debugging.md` alone, which gained a section on fixing an app someone already uses: smallest fix at the cause, a test for every problem, reuse the function that is right, report older findings instead of fixing them.

The same two tasks again with the corrected skill, judged blind against the two earlier builds:

| Fix/scope, blind | No skill | Skill, as it was | Skill, corrected |
|---|---|---|---|
| School vans | 6/4, 2nd | 6/3, 3rd | **8/7, 1st** |
| Scooter rental | **8/5, 1st** | 7/4, 3rd | 6/8, 2nd |

- The corrected skill changes far less (551 added lines against 690 for the vans, 284 against 565 for the scooters) and leaves the pricing and saving code alone.
- It still lost the scooter app: "all my real bookings were gone" was fixed by keeping the damaged text in a hidden key, with no way to get the bookings back. The build without the skill kept a checked backup and restored it. `debugging.md` now asks for both halves; that rule has not been tested yet.
- These are the same two tasks the rules were corrected on, so the gain needs confirming on bugs the skill has not seen.
- From this round only Gemini in Antigravity is used. Qwen 4 took about two hours for each build with the skill, and its round 23 builds were stopped before they finished and not judged.
- Clean-round streak: 0.

## Round 24: eight kinds of business, Gemini only

From here on the tests use only Gemini Flash in Antigravity, and new phone apps are built only with the skill. Each app is judged blind on its own (UI/code out of 10, 7 = good), so these marks are not a comparison with building without it. Every finished build passes the page check and its own tests. The skill was changed between the sets.

| UI/code | First set | Second set | Third set |
|---|---|---|---|
| Shop credit | 7/7 | | |
| Homestay | 7/6 | 6/6 | |
| Building workers | 7/5 | 6/7 | 7/7 |
| Farm machines | 7/6 | | |
| Mehndi artist | | 7/7 | |
| Cold storage | | 7/7 | 7/7 |
| Wedding photographer | | | 6/7 |
| Village vet | | | 7/6 |

- **After the first set: colour.** Side by side, the last six apps made with the skill were all dark teal, nearly all with a rust or crimson button. Judging one app at a time never showed it. `pick.mjs` now rolls the colours, and the checker flags that teal. The next eight apps use five main colours in seven pairs, though three of them are burnt orange.
- **After the second set: saving.** More written rules had not stopped mistakes in Undo and failed saves, so the skill now includes a tested file, `assets/store.js`. All four apps of the third set copied it unchanged and saved only through it, and the judge found no flaw in Undo, failed saves or two open tabs in any of them. In the second set it had found a fault of this kind (a double save, or a toast timer that wiped an Undo or typed amounts) in three of the four.
- **After the third set, not yet tried on a build:** offered burnt orange and another colour, Gemini took burnt orange five times out of five, so one pair is rolled instead of two. The rule for clearing sample data worked entry by entry and left a real farmer with half a history; it now works per person. New short rules cover what a cancellation must not touch, prices with paise, and reminders.
- **Not a clean round:** wrong money in all four apps of the third set, and one flaw that came from a rule of the skill. Clean rounds in a row: 0.

## Round 25: two React apps

The first round on a real project setup: a fresh Vite, React and TypeScript project. A home baker's cake orders on a phone, and the front desk of a physiotherapy clinic on a laptop, each built by Gemini Flash with the skill and without it. Two blind judges for each pair, reading the apps in opposite order.

Before the round, the skill's checker had said "no problems found" about React apps it never opened. It now builds the app into a temporary folder and tests that.

| UI/code, both judges | No skill | Skill, as it was | No skill, judged again | Skill, screen guide fixed |
|---|---|---|---|---|
| Cake orders | 8/4, 8/5 | 7/8, 7/8 | 7/5, 7/6 | 7/8, 8/8 |
| Physiotherapy clinic | 8/6, 8/5 | 7/8, 7/8 | 7/5, 7/5 | 8/8, 8/8 |

- **All eight verdicts prefer the app made with the skill**, for its handling of money and records. The apps without it say "saved" when saving failed and replace unreadable records with sample data; the cake app wipes every order with one tap.
- **The first time, all four judges preferred the screens made without the skill.** The guide described the first screen of a phone and not of a laptop, so the clinic showed half a morning in large boxes; the cake app had up to five buttons on every order, and its navigation out of the thumb's reach. An example in `pick.mjs` had put the same scalloped edge on five apps.
- **After the fix, three judges preferred the skill's screens and one saw them level.** Judges mark by comparison: the same apps without the skill got 8 the first time and 7 the second. So read the order within a pair, not the numbers across. The second builds were of the same two requests, so the gain still has to show on new ones.
- **Not a clean round:** cancelling a used package wiped a debt in the clinic app, and the baker had to type 0 for every order without an advance because a rule of the skill said so. The rule now asks for a "Nothing paid" button. Clean rounds in a row: 0.

## Round 26: a chit fund, blood samples, borewells and an optician

Four new kinds of business, built by Gemini Flash with the skill only. Three are for a phone, the optician's counter is for a laptop. All four passed the page check as it was then, and their own tests. One blind judge for each app.

| App | UI | Code |
|---|---|---|
| Chit fund (Warangal) | 6 | 6 |
| Home blood samples (Lucknow) | 7 | 7 |
| Borewells (Coimbatore) | 7 | 7 |
| Optician, on a laptop (Bhopal) | 7 | 7 |

- **No gain in the scores** over the third set of round 24 (6 to 7). There was no version without the skill, so this round doesn't say how much the skill adds. The optician's screen does follow the new laptop section: the whole day in rows, with what needs attention beside it.
- **Two rules were in the skill and still not followed.** At least two apps dropped a saved record they couldn't read without a word, and all four put Undo where an open dialog covers it. So these are no longer left to the model: `store.js` now notices a record that disappears while loading, and has `keepAbove(bar)`, which moves the Undo bar into the open dialog. The page check reports an app that doesn't call it.
- **The checker missed something:** Delete buttons marked hidden, inside a closed dialog, that show once it opens. It now finds them.
- **Not a clean round:** wrong money in all four. In the chit fund, changing the instalment or adding a member rewrote months already paid. In the optician's app, changing the frame on an order kept the old price, which a rule already forbids. Three rules were made more exact. Clean rounds in a row: 0.
- **Not tested yet:** the new parts were tried on these four apps and in the tests, not on an app that Gemini builds with them.

## Round 27: six bugs the skill had not seen

Repair work again, to confirm the correction of round 23 on new bugs. Three bugs were planted in each of two apps from round 26, with the cause away from where the owner notices it, and reported only as symptoms ("he is not in the list of who owes me"). The apps' own tests and the page check notice none of the six. Hidden tests pass on the correct apps and fail on exactly these six. Gemini Flash fixed them with the skill and without it.

| | Hidden tests | Fix/scope/report, judge 1 | Judge 2 | Time |
|---|---|---|---|---|
| Borewells, no skill | 10 of 10 | 7/9/3 | 8/8/5 | 1.5 min |
| Borewells, skill | 10 of 10 | **8/7/9, 1st** | **9/7/9, 1st** | 6 min |
| Blood samples, no skill | 7 of 7 | 8/9/5 | 8/9/6 | 1.5 min |
| Blood samples, skill | 7 of 7 | **9/9/8, 1st** | **8/9/8, 1st** | 7 min |

- **Both fixed all six bugs at the cause.** In the blood-sample app the changed lines are the same. These bugs were too easy to show who finds causes better.
- **The skill wins all four verdicts on what surrounds the fix:** tests closer to what the owner did, and a report that names the saved records the old bug left wrong and how to put each right. Without the skill, the borewell owner was not told that three records are still wrong.
- **The score for the report was added after the builds**, when that difference had been seen. It favours the skill, so read it as a description and not as a surprise result.
- **Not a clean round:** for a fix of one line, the skill's build moved the whole payment form's saving into a new function, because `debugging.md` said to move the rule out for testing. It now says to move only the line that decides. Clean rounds in a row: 0.
- A first try gave nothing: Gemini Flash didn't answer, and all four folders came back unchanged. The runner now asks for one word before it starts, and doesn't judge unfinished work.

## Round 28: four new phone apps, skill only

Gemini Flash, one build each, no comparison without the skill. One blind judge per app; the worst claims were then checked in the code, and two of them in the running apps.

| | UI | Code | Worst confirmed flaw |
|---|---|---|---|
| RO water purifier service | 7 | 7 | A yearly plan never ends: free visit and parts long after its last day |
| Scrap dealer | 7 | 7 | Deleting a purchase leaves its payment behind as an advance |
| Egg farm | 7 | 7 | After "Clear sample data" a shop still owes an invented ₹60,560 |
| Pandit with assistants | 7 | 7 | The Undo bar covers Save and Cancel in the next form |

- All four pass the page check, all four call `keepAbove`, and three of the four have the "Nothing paid" button.
- **Two of these flaws came from the skill.** The rule for clearing sample data said that a sample person with one real entry keeps all their history; two apps followed it. Now every invented entry goes, and the person stays as a name only.
- **The Undo bar was the other one.** `keepAbove` moved it into every dialog, where the app's own style put it over the buttons at the bottom. Now an offer that is already showing waits on the page, and only news from inside the dialog takes the bar there, at the top, in its own space. Tried in all four apps: Save can be tapped in every form that has one.
- Added to `flaws.md`: a plan ends by its date, a past month's profit doesn't change with today's prices, a typed rate has a date, the month on screen moves on by itself, a reopened job shows what was already paid.
- **Not a clean round.** Clean rounds in a row: 0. The new rules haven't been tried on a build yet.

## Round 29: six complaints with more than one place to fix

Bug fixing again, harder than round 27. Six complaints in two apps from round 28, each needing a fix in two places: two causes that add up to the owner's wrong number, or the same mistake in a second place he hadn't met yet. The apps' own tests and the page check notice nothing. Gemini Flash, with the skill and without it.

| | Hidden tests | Fix/scope/report, judge 1 | Judge 2 | Time |
|---|---|---|---|---|
| RO service, no skill | 10 of 10 | 8/9/7 | **8/9/8, 1st** | 3 min |
| RO service, skill | 10 of 10 | **8.5/9/8, 1st** | 8/9/8 | 5 min |
| Pandit, no skill | 11 of 11 | **8/8/7, 1st** | 8/7/6 | 3 min |
| Pandit, skill | 11 of 11 | 8/8/7 | **8/8/7, 1st** | 7 min |

- **A tie.** Both fixed all six complaints in every place. Each judge preferred the app it had read last, in all four verdicts, so the first places say nothing.
- **On bug fixes this size the skill adds no measurable gain for Gemini Flash, and it takes about twice as long.** The clear win on the owner's report in round 27 didn't repeat: without the skill the RO report named the damaged records as well.
- The pandit pair was judged twice. In the first run our own clean-up of the reports had garbled a line in the skill's report, both judges marked it down for that, and the app without the skill came first twice. The table shows the run with the line taken out.
- One real point for the build without the skill: its clash message names the day, which matters once a clash can come from the night before. That is now a line in `debugging.md`, and so is telling the owner about the double booking that is still in his list.
- Clean rounds in a row: 0.

## Round 30: fixed money cases, a stricter judge, and two other models

Two new apps, a papad business with 12 women working at home and a JCB hire business. Antigravity's quota ran out, so they were built with Claude Haiku 5.5, and with Gemini 3.5 Flash-Lite through its free API. The bar is higher: 9 money cases per app with one right answer each, written before any build, and Opus 5.6 reading each app alone, so reading order can't decide anything.

**Haiku 5.5**

| | Money cases | Design | Code | Page check | Time | Cost |
|---|---|---|---|---|---|---|
| Papad, no skill | 8 of 9 | 5 | 6 | 1 fault | 5 min | $0.14 |
| Papad, skill | 8 of 9 | 6 | 7 | clean | 14 min | $0.74 |
| JCB, no skill | 7 of 9 | 6 | 6 | 1 fault | 9 min | $0.32 |
| JCB, skill | 6 of 9 | 6 | 7 | clean | 21 min | $1.10 |

- **The skill did not make the money rules more reliable.** The sample data case passes by itself in an app without samples; without it the count is 14 of 16 with the skill and 13 of 16 without.
- What it did give: saved data that survives damage, a page that moves to the new day, tests, and one more point for code. It took more than twice as long and cost 3 to 5 times as much.
- None of the four is clean. Confirmed in the running apps with the skill: "You owe the women ₹5,510" when ₹6,305 had to be paid (an advance was netted off), and a finished sample job left an invented customer owing ₹3,200 after Clear.
- The JCB app came out raspberry pink. That was our colour roll, which had no exception for a thing with a well-known colour.

**Flash-Lite:** all four apps were broken. With the skill both called `createStore()` from a file that the model had read but never copied, so the papad app didn't open at all: worse than without the skill. The page checker would have shown it, and neither build ran it.

- Changed: copying the file is now a command, and the checker is a required last step. New lines on advances and debts as two figures, payments without a job and money given back, "Show all" on short lists, what "earned" means, finished samples, and a known colour before the roll.
- Clean rounds in a row: 0.

## Round 31: two more apps on Haiku, and why the skill is slow

A used-phone shop with instalments and exchanges, and six ice cream carts that settle every evening. Same set-up as round 30, with 8 fixed cases per app.

| Haiku 5.5 | Cases | Design | Code | Page check | Time | Cost |
|---|---|---|---|---|---|---|
| Phones, no skill | 6 of 8 | 6 | 6 | clean | 6 min | $0.32 |
| Phones, skill | 6 of 8, 1 can't be done in the app | 6 | 7 | clean | 21 min | $1.22 |
| Carts, no skill | 6 of 8 | 5 | 6 | 2 faults | 6 min | $0.30 |
| Carts, skill | 7 of 8 | 7 | 7 | clean | 19 min | $1.10 |

- The skill is a little ahead, by 13 cases to 12 and by one to two points in three of the four marks, but no app reaches the bar (all cases, no serious flaw, 8 for design and code).
- Confirmed by running the code of the two skill apps: a price raised in the afternoon made a cart that had paid in full owe ₹280; a load forgotten before the evening count could never be added; December's pieces cost ₹11 instead of ₹12, because the average included stock sold out in November; a phone sold earlier couldn't be bought back; with two sales of one phone on the same day, the later buyer was hidden.
- **One flaw came from our own new rule** ("a sample record the owner changes stays a sample"): six carts renamed as the owner's own would be deleted by Clear.
- **Where the time went:** in the carts build 372 seconds of waiting were counted on 33 edits, because edits saved together each opened a browser on the same app; the last check opened the app once per file named; and the code that sorts sample records from real ones was rewritten eight times.
- Changed: edits saved together now open the app once, and so does the last check (90 seconds before, 37 after, on the same app, measured once on a busy laptop). Sample data is one whole invented book that Clear replaces. New or sharper rules: the price and the cost are copied onto the entry, a refusal needs a way out that works, the same thing can come back, a return undoes the whole deal, and the first screen names people. None of this has been measured on a new build yet.
- **Flash-Lite again, with round 30's fix:** both apps now have the store file. The papad build ran the checker, fixed what it found and works, with one message hidden behind a dialog. The JCB build skipped the checker, called the store the wrong way and is still broken.
- Clean rounds in a row: 0.

## Round 32: cylinders and tomatoes, and a check for generic screens

An oxygen cylinder rental and a tomato commission agent. 8 fixed cases per app, written before any build, Opus 5.6 reading each app alone.

| Haiku 5.5 | Cases | Design | Code | Page check | Time | Cost |
|---|---|---|---|---|---|---|
| Cylinders, no skill | 7 of 8 | 6 | 7 | clean | 8 min | $0.32 |
| Cylinders, skill | 7 of 8 | 6 | 7 | clean | 19 min | $0.84 |
| Tomatoes, no skill | 8 of 8 | 6 | 7 | number boxes | 4 min | $0.10 |
| Tomatoes, skill | 8 of 8 | 6 | 8 | clean | 17 min | $0.74 |

| Gemini 3.5 Flash-Lite | Cases | Design | Code | Page check at the time |
|---|---|---|---|---|
| Cylinders, no skill | 3 of 8 | 4 | 3 | faults |
| Cylinders, skill without the hook | 1 of 8 | 4 | 2 | clean |
| Cylinders, skill as installed | 2 of 8 | 4 | 2 | clean |
| Tomatoes, no skill | 4 of 8 | 5 | 3 | faults |
| Tomatoes, skill without the hook | 7 of 8 | 4 | 4 | clean |
| Tomatoes, skill as installed | 1 of 8 | 3 | 3 | clean, but wrong: see below |

- **On Haiku the skill made no measurable difference to the money cases** (15 of 16 both ways) and one point to the code of one app. The judge gave all four designs a 6. It cost 2.6 to 7 times as much.
- **On Flash-Lite the skill does not make the money right.** Without the skill 7 of 16, with the text alone 8, as installed 3. One build each, so the differences between them are mostly luck; that all three are far too low is not.
- **A mistake in the test:** the first Flash-Lite builds ran without the hook that the installer sets up, so they were made again as installed. In a second build without the hook (tomatoes) the model printed "Testing app syntax and structure", never ran the checker, and handed over a blank page.
- The two skill builds took 17 and 19 minutes, against 19 and 21 in round 31. Different apps on a busy laptop, so this is not proof of a speed-up.
- Confirmed by running the code of the two Haiku skill apps: rotten crates couldn't be written down once the farmer had been paid in full; the Clear button didn't count the farmers and buyers the owner had added; every new cylinder started as full. Read in the code: a give-out with a wrong price couldn't be corrected, and a payment ₹500 too high was refused. **That last one was our own rule.**
- Changed: a payment above what is owed is asked about and kept, what has happened is written down and never refused, the owner starts in the middle, every kind of entry can be put right, a row doesn't contradict its page. `store.added()` does the counting for Clear.
- New in the page check: a grid of number boxes with no leading number, headings such as "Quick Actions", and tables that don't fit a phone. On 14 apps from rounds 30 to 32 it flags all 6 built without the skill, all 4 of Flash-Lite's with the skill, and none of Haiku's 4 with the skill. The rule was adjusted once on those same apps, after a false alarm.
- That check changed a screen: a Flash-Lite cylinder app was first saved with four number boxes and a table too wide for a phone; after the report it had one leading number and the customers by name. The next build got round it by stacking the boxes, so the check now looks at laptop width too.
- **The page check called a broken app clean:** the installed tomato build showed "NaN crates unsold" and no sale could be saved. It now reports NaN, undefined, [object Object] and Invalid Date on screen, on opening and after each tap.
- The command that copies `store.js` failed again on backslashes. It is now a plain `cp`, tried in Bash and PowerShell.
- Next: tested money code to copy, as `store.js` already is for saving. The models use code they are given and skip rules they have read.
- Clean rounds in a row: 0.

## Round 33: flowers and shuttering plates, with ready-made money code

A flower supplier in Madurai and a man who rents out shuttering plates and props in Rajkot. New in the skill: `assets/money.js`, tested code for balances, "since when", deposits, rent by the day and the month. 8 fixed cases per app, written before any build, Opus 5.6 reading each app alone, one build each.

| Haiku 5.5 | Cases | Design | Code | Page check | Time | Cost |
|---|---|---|---|---|---|---|
| Flowers, no skill | 7 of 8 | 6 | 7 | faults | 4 min | $0.14 |
| Flowers, skill | 8 of 8 | 5 | 6 | clean | 16 min | $0.79 |
| Plates, no skill | 2 of 8 | 4 | 5 | opens blank | 8 min | $0.38 |
| Plates, skill | 8 of 8 | 6 | 7 | clean | 19 min | $1.03 |

| Gemini 3.5 Flash-Lite | Cases | Design | Code |
|---|---|---|---|
| Flowers, no skill | 5 of 8 | 4 | 3 |
| Flowers, skill as installed | 5 of 8 | 4 | 3 |
| Plates, no skill | 3 of 8 | 5 | 3 |
| Plates, skill as installed | 6 of 8 | 5 | 5 |

- **Haiku: 16 of 16 with the skill, 9 of 16 without.** Four of the plates app's six misses are one thing: it charges the return day and never says so on screen, which the cases allow only when said. So the gap in arithmetic is smaller than the numbers look.
- **Not a clear win on design or code:** the flowers app with the skill got a point less for both, and it cost 3 to 6 times as much.
- **Flash-Lite: 11 of 16 with the skill, 8 without.** Not a fair pair: its skill version was corrected several times this round after looking at earlier builds of the same two apps, the version without was built once. Haiku saw only the finished version.
- Those earlier Flash-Lite builds showed why the money code wasn't used at first: the copy command failed on backslashes and the model wrote 170 lines of its own under the same name. The checker now names a home-made `money.js` or `store.js` and prints the command. One build took 26 minutes, about 75 of its 104 steps between two of our own checks that contradicted each other (too common a blue, too little contrast). A colour habit is now named twice, then let go.
- **The page check called an app clean that opened empty.** `store.js` now draws the first screen itself, and the check reports a page that has records and shows none. My test script also called the Haiku plates app clean without opening it, because it stood in a subfolder; it was checked and judged afterwards.
- **Two flaws were in the skill's own code:** a grower holding an advance was listed under customers who owe, and rent paid up to yesterday was "owed since" the first of the month. Both are fixed and tested. They were fixed after these builds.
- What `store.get()` gives is now read-only. A closed site never saved that its plates came back, because the app had edited an old copy. In 13 earlier apps this changed one, which sorts its saved list in place and now fails on opening, where the check sees it.
- Also new in the check: dates shown as 2026-12-01, a number box that refuses 5 and 10 (min 0.1 with step 0.5), and a dialog with no button to leave it. The last two flag 1 app each out of 35 from rounds 30 to 33, both rightly. A pink page is no longer called cream.
- New rules: what comes back is worth what it was sold for, the button that adds is always there, a price change has its own first day and can be removed, reopening doesn't bring back money that has left.
- Clean rounds in a row: 0.

## Round 34: a beauty parlour and banana ripening rooms, with a starter app. The skill lost on correctness

A parlour in Indore (bookings, prepaid packages, staff on salary plus a share) and a banana ripening business in Jalgaon (rooms, crates, farmers). The aim was design. 8 fixed cases per app, written before any build, Opus 5.6 reading each app alone, one build each.

| Haiku 5.5 | Cases | Design | Code | Page check | Time | Cost |
|---|---|---|---|---|---|---|
| Parlour, no skill | 6 of 8 | 6 | 6 | faults | 7 min | $0.32 |
| Parlour, skill | 5 of 8 | 6 | 7 | one fault | 25 min | $1.29 |
| Bananas, no skill | 8 of 8 | 6 | 7 | faults | 7 min | $0.38 |
| Bananas, skill | 7 of 8 | 7 | 6 | clean | 21 min | $0.98 |

| Gemini 3.5 Flash-Lite | Cases | Design | Code |
|---|---|---|---|
| Parlour, no skill | 2 of 8 | 4 | 3 |
| Parlour, skill, third version | 2 of 8 | 3 | 3 |
| Bananas, no skill | 5 of 8 | 5 | 4 |
| Bananas, skill, second version | 4 of 8 | 5 | 3 |

- **Haiku: 12 of 16 with the skill, 14 without,** at about 3 times the time and cost. Design was one point better on one app, equal on the other.
- **Flash-Lite: 6 of 16 with the skill, 7 without.** Its first two builds with the skill opened without their records: both copied `store.js` and `money.js`, read neither, and invented calls (`store.getState()`, `new Store()`). The skill was changed after that and the apps built again, so this is a repair test on known apps, and it still didn't win.
- **What the money code didn't cover is where Haiku lost:** staff pay was only counted once the month was over, a package given up half way couldn't be paid back, and the banana app worked out its own cost of the fruit sold in place of what was bought. `money.js` now has staff pay (`payCharges`), the package case, and `say()`, which puts a balance in words: one app had read the sign backwards and showed a debt as an advance.
- **In every app something written wrong couldn't be put right later,** with and without the skill.
- New: `scripts/start.mjs` writes a small app that already works, with a stylesheet rolled for it (`assets/look.css`), and prints how the ready-made parts are called. In it every entry can be corrected and deleted. The corrections and the staff pay came after the builds above and are untested in a round.
- **The page check called a dead app clean.** It loaded its scripts as modules, which a browser blocks in a page opened from a file. That is now reported.
- **Two layout faults came from our own stylesheet:** a long word in the headline ran off the phone, and three buttons in a row squeezed a name to two letters a line. Both fixed, and the check now finds words cut in pieces, off the edge or ending in "…" (2 of 39 apps from rounds 30 to 34, one of them with the cause now fixed).
- In OpenCode a model that wants to finish with a broken page is now sent back, at most twice, and a Windows path typed with backslashes is repaired.
- Clean rounds in a row: 0.

## Round 35: a car wash and a beekeeper, first fair test of the starter app. Haiku won clearly, Flash-Lite lost clearly

A car wash in Nagpur (3 bays, passes, a taxi company on credit, washers paid by the day and by the car) and a beekeeper near Bharatpur (120 boxes moved between farms and rented out, honey by the kilo and in jars). Same setup as round 34: 8 fixed cases per app written first, skill frozen before the first build, Opus 5.6 reading each app alone, one build each.

| Haiku 5.5 | Cases | Design | Code | Page check | Time | Cost |
|---|---|---|---|---|---|---|
| Car wash, no skill | 6 of 8 | 6 | 6 | faults | 6 min | $0.30 |
| Car wash, skill | 8 of 8 | 6 | 7 | clean | 21 min | $1.23 |
| Bees, no skill | 4 of 8 | 4 | 5 | faults | 6 min | $0.34 |
| Bees, skill | 7 of 8 | 6 | 7 | clean | 19 min | $0.96 |

| Gemini 3.5 Flash-Lite | Cases | Design | Code | Page check |
|---|---|---|---|---|
| Car wash, no skill | 4 of 8 | 4 | 3 | faults |
| Car wash, skill | 1 of 8 | 4 | 3 | clean, wrongly |
| Bees, no skill | 2 of 8 | 4 | 2 | faults |
| Bees, skill | 0 of 8 | 4 | 2 | clean, wrongly |

- **Haiku: 15 of 16 with the skill, 10 without,** at about 3 times the time and cost. The skill apps still had wrong money outside the fixed cases: a payment left with the old customer when a car was corrected, a deleted sale that kept its refund.
- **Flash-Lite: 1 of 16 with the skill, 6 without.** It rewrote the starter's buttons and forms, left some with nothing behind them, wrapped the call in `if (fn) fn()` so that no error appeared, and our page check called both apps clean.
- **One of our own rules cost it 15 minutes:** with an amber lead it was told again and again that the page was cream, and tried one cream after another. The message now names a value that passes.
- New in the check: button and form names with nothing behind them, buttons that do nothing when pressed, a refusal from the store that is thrown away, and emoji in the page's scripts. Run on earlier apps, the first finds dead names in 3 of 66 apps, all real.
- New in `money.js`: a wage by the day and by the piece, and things counted from their moves (boxes at a place, kilos in stock), which refuses to move more than is there.
- New in the starter: money given back and something taken off, a payment that follows its sale when that is corrected or deleted, and this month under the main list.
- All of that came after the builds and is untested in a round. Clean rounds in a row: 0.

## Round 36: costume rental and Ganesh idols, and a repair run of round 35 on Flash-Lite

**Repair run first.** The round 35 fixes on the same two apps, built again by Gemini 3.5 Flash-Lite: 7 of 16 cases (car wash 2, bees 5), after 1 of 16. Known apps, so this only shows that the repair works. It led to: every tab is opened and its buttons pressed (one app crashed on "Month" and had been called clean), strict mode asked for, a correction keeps the kind of the entry, and part payments spelled out.

**Then two new apps,** a fancy dress rental in Kochi and an idol maker in Pen, skill frozen before the first build with it, 8 fixed cases per app, Opus 5.6 reading each app alone, one build each.

| Haiku 5.5 | Cases | Design | Code | Page check | Time | Cost |
|---|---|---|---|---|---|---|
| Costumes, no skill | 6 of 8 | 5 | 6 | one fault | 10 min | $0.52 |
| Costumes, skill | 7 of 8 | 6 | 6 | clean | 19 min | $0.81 |
| Idols, no skill | 7 of 8 | 5 | 7 | faults | 8 min | $0.43 |
| Idols, skill | 8 of 8 | 6 | 7 | clean | 20 min | $1.20 |

| Gemini 3.5 Flash-Lite | Cases | Design | Code | Page check |
|---|---|---|---|---|
| Costumes, no skill | 2 of 8 | 5 | 3 | faults |
| Costumes, skill | 3 of 8 | 5 | 3 | clean, wrongly |
| Idols, no skill | 5 of 8 | 5 | 3 | faults |
| Idols, skill | 0 of 8 | 4 | 2 | clean, wrongly |

- **Haiku: 15 of 16 with the skill, 13 without,** at about 2 to 3 times the time and cost. The one case the skill app missed was missed by all four costume apps: the brief didn't say whether the rent is for a day or for the booking, so that case says little.
- **Flash-Lite: 3 of 16 with the skill, 7 without.** In the idol app every tap on a row passed the button in place of its id, so nothing opened; the list was only drawn again, and the page check took that for a change. Orders couldn't be delivered, and no customer or worker could ever be added.
- Still wrong in the Haiku skill apps, outside the cases: a payment taken from the booking didn't count on the booking, a booking couldn't be cancelled or changed, an order moved to another customer left its advance behind.
- New in the check, run again on these apps: a tap that only redraws the same page is dead, an Edit that opens an empty form is named, and so is a list that nothing ever adds to. It now names the dead rows and the missing people form in the idol app, and nothing in the four Haiku skill apps of rounds 35 and 36 except the missing strict mode in the two older ones.
- `store.js` now also takes a plain sentence as a refusal: one app showed "Payment recorded" for a payment it had refused.
- These fixes came after the builds and are untested in a round. Clean rounds in a row: 0.

## Round 37: dog boarding and silk weavers, with the wiring in a ready file

New before the round: `screen.js` holds the starter's buttons, forms, saving, correcting, deleting, tabs and Undo, so the model only writes views and what a form asks. Two new apps, a dog boarding place in Pune and a silk yarn and saree business in Yeola, skill frozen before the first build with it, 8 fixed cases per app, Opus 5.6 reading each app alone, one build each.

| Haiku 5.5 | Cases | Design | Code | Page check | Time | Cost |
|---|---|---|---|---|---|---|
| Kennel, no skill | 7 of 8 | 6 | 6 | faults | 7 min | $0.37 |
| Kennel, skill | 7 of 8 | 7 | 7 | clean | 21 min | $1.06 |
| Looms, no skill | 8 of 8 | 5 | 7 | faults | 6 min | $0.32 |
| Looms, skill | 8 of 8 | 6 | 6 | clean | 18 min | $0.89 |

| Gemini 3.5 Flash-Lite | Cases | Design | Code | Page check |
|---|---|---|---|---|
| Kennel, no skill | 2 of 8 | 4 | 3 | faults |
| Kennel, skill | 0 of 8 | 4 | 2 | clean, wrongly |
| Looms, no skill | 5 of 8 | 5 | 3 | faults |
| Looms, skill | 0 of 8 | 4 | 2 | clean, wrongly |

- **Haiku: 15 of 16 with the skill and 15 without.** Design one point higher in both apps, code one up and one down, at about 3 times the time and cost.
- **Flash-Lite: 0 of 16 with the skill, 7 without. The new file caused it.** Every function in it got the stored data first, except the one that draws a form. The model expected it there too, so every list to choose from was empty and no form could be saved. The check called both apps clean, because it never looked whether a list has anything in it.
- `screen.js` also had a fault of its own: correcting a saree gave the shop's bill for it to the weaver. Found by the judge in the Haiku app, fixed, with a test.
- Now the stored data comes first in every function, `make`, `run` and own jobs change a copy that is saved by itself, `options()` fills a list, and `empty()` with invented records stops with an error.
- New in the check: a form whose required list is empty, and `parseFloat` on typed numbers ("10,000" became 10 in both rounds). It now names both broken apps and none of the four Haiku skill apps of rounds 36 and 37.
- Clean rounds in a row: 0.

## After round 37: what the rounds did wrong

No round had ever been clean, so all of them were read again instead of starting the next one.

- **The bar was never checked against Opus.** "Clean" asked for a worst flaw that is minor, from a judge who is asked for up to four real flaws. No app judged since round 30 met it. Opus 5.6 built the kennel and looms apps without the skill, same judge: 14 of 16 cases, design 7 and 7, code 8 and 8, four real flaws in each app. It fails the bar too. The round 37 Haiku skill apps, judged a second time: 15 of 16, design 6 and 6, code 6 and 6 (first time 7 and 6, 7 and 6, so one point is noise).
- **Haiku, rounds 31 to 37, 14 apps:** 101 of 112 cases with the skill, 88 without.
- **Flash-Lite got worse from the starter app on.** Rounds 32 and 33, before it: 14 of 32 with the skill as installed, 15 without. Rounds 34 to 37: 10 of 64 with, 27 without. A direct comparison with the version before the starter is still to come.
- **Rules in words didn't fix the commonest fault.** Each of the 14 Haiku skill apps had trouble with correcting, cancelling or deleting something old, though `flaws.md` has rules for it. The page check now does it: in an app on `store.js` it saves every kind of record unchanged, deletes it, and reports what else changed, what was left behind and what can't be corrected at all. On the round 37 looms app it finds the judge's worst flaw (a shop's bill moving to the weaver).
- **Changes went into a round untried.** A trial build now comes before every push.

New in the ready files: `data-do="callOff"` for a booking that doesn't happen, `Money.dueFor()` for what is still due on one booking, "since when" that skips a sale that came back, and a corrected booking that keeps the id and day of its bill.

**Trial build, the same two apps, Haiku with these fixes:** 16 of 16 cases, design 6 and 6, code 6 and 7, both pass the page check. Known apps, so this shows the repair works and nothing more. The judge still found four real flaws in each, most about a correction that doesn't reach the bill. On Flash-Lite the looms app went from 0 to 6 of 8 with the repaired `screen.js`; the kennel build was cut off by the daily limit and doesn't count.

## Round 38: a wedding hall and a goat farm, measured against Opus

New rule for a clean round: Haiku with the skill has at least as many cases right as Opus 5.6 without it on the same app, design and code within one point, page check clean, and no flaw that comes from a rule or a ready file here. Three in a row are wanted.

| | Cases | Design | Code |
|---|---|---|---|
| Opus 5.6, no skill | 16 of 16 | 7, 7 | 8, 8 |
| Haiku 5.5, skill | 15 of 16 | 6, 6 | 7, 7 |
| Haiku 5.5, no skill | 15 of 16 | 6, 6 | 7, 7 |

**Not clean.** The goats meet the rule, the hall misses it by one case. Haiku did as well without the skill, so this round shows no gain from it.

- Missed: 300 plates agreed, 340 eaten. The app kept 340 as a remark and the bill stayed. New rule: the bill follows what really came, or the form offers the choice.
- A wedding in February booked in December counted as earned in December (the kennel did the same). `counts` on a bill, written by `screen.js`, followed by `Money.month`.
- Free days ended after 30 days. `monthView()` draws any month with a bar for each hall or half day that is taken.
- A booking called off by mistake couldn't come back. The same button restores it with its bill.
- A price corrected after something came back left the return at the old price. The app now says so after saving; it doesn't change the amount by itself.

**Trial build of the hall app with these fixes** (known app): 8 of 8, design 6, code 7, page check clean, 8 minutes instead of 13. Its two month bugs are fixed as well: a wedding written down weeks later, and food bought in the month before the wedding, now count in the wedding's month.

## Round 39: a newspaper agency and a brick kiln

| | Cases | Design | Code |
|---|---|---|---|
| Opus 5.6, no skill | 16 of 16 | 7, 7 | 7, 8 |
| Haiku 5.5, skill | 14 of 16 | 6, 6 | 7, 6 |
| Haiku 5.5, no skill | 14 of 16 | 5, 5 | 6, 6 |

**Not clean.** The newspaper agency meets the rule (8 of 8 like Opus, design 6 to 7, code 7 to 7). The brick kiln doesn't: 6 of 8, code two points behind. One of its two misses came from this skill.

- An order of 20,000 bricks was billed in full on the day it was taken, because the example in `screen.js` bills the record it is written with. The example now says that goods sent in parts are billed by the trip, and `flaws.md` says why.
- 10,000 bricks were promised with 5,000 free, without a word in the form. New rule: a promise is checked where it is made.
- A transport charge stayed on the bill after its field was emptied. `screen.js` now knows which entries it wrote itself and takes them away; extras written by hand stay.
- The builder had thrown away the starter's form for giving money back. The page check names that.
- What the running month comes to so far was missing for houses and for the depot. New rule.

**Trial build of the brick kiln with these fixes** (known app): 8 of 8, design 6, code 7, page check clean.

### Gemini 3.5 Flash-Lite: with the starter app, before it, without the skill

The round 38 apps, same judge, one build each.

| | Skill with the starter | Skill before the starter | No skill |
|---|---|---|---|
| Wedding hall | 3 of 8 | 6 of 8 | 7 of 8 |
| Goat farm | not finished | 4 of 8 | 2 of 8 |

The goat build with the starter was stopped after about 90 minutes: its conversation had grown past what the free tier reads in a minute. With rounds 34 to 37 (10 of 64 with the starter, 27 without the skill) the picture is clear enough: **this model is too small for the starter, and the skill as it is now makes it worse.** Before the starter it was about level with no skill. Haiku 5.5 is the smallest model the current version is shown to help. Flash-Lite leaves the test; Gemini gets tested in Antigravity instead.

## Round 40: a mango grower and a cable operator, and what three rounds say together

| | Cases | Design | Code |
|---|---|---|---|
| Opus 5.6, no skill | 16 of 16 | 7, 7 | 8, 8 |
| Haiku 5.5, no skill | 14 of 16 | 5, 6 | 6, 7 |
| Haiku 5.5, skill | 11 of 16 | 7, 6 | 6, 6 |

**Not clean, and worse than no skill.** Two of the four misses in the mango app come from the rules written after the brick kiln one round earlier: "nobody owes for what he hasn't got" left an order with ₹3,700 to pay at "To pay ₹0", and "refuse more than is free" refused orders for boxes that ripen next week.

| Rounds 38 to 40, six apps | Cases | Design | Code |
|---|---|---|---|
| Opus 5.6, no skill | 48 of 48 | 7.0 | 7.8 |
| Haiku 5.5, no skill | 43 of 48 | 5.5 | 6.5 |
| Haiku 5.5, skill | 40 of 48 | 6.2 | 6.5 |

So the skill had come to help design only, and to cost cases, at two to three times the time. Each round had added rules from its own apps, and `flaws.md` had grown to almost 5,000 words. Rules from one app broke the next.

**What changed.** `flaws.md` is now about 800 words. Most of it is one habit: before any code, every sentence of the request becomes a line in `cases.md` with real numbers, worked out by hand; at the end each line is played through the page. Where a rule and a line disagree, the line wins.

**Trial on the same two apps** (known apps, one build each): 14 of 16 with the short version, 11 with the long one, 14 without. Design 6 and 6, code 6 and 6. That is no proof that it beats no skill; new apps have to show that. The cable app also took 48 minutes, more than twice as long as before.

Also new: counts that run two ways stay a table on a phone (our own rule had turned them into sentences), a lighter month calendar, the account as a WhatsApp message, an order with a payment can't be deleted without a word, and a check for orders that can't be called off.

## Round 41: the short version on two new apps, two builds each

A man with two fishing boats and a crew that is paid by shares, and a house painting contractor. Every Haiku app was built twice, because one build each had proved too little.

| | Cases | Design | Code | Page check |
|---|---|---|---|---|
| Opus 5.6, no skill (one build) | 16 of 16 | 7, 7 | 8, 8 | clean |
| Haiku 5.5, no skill | 19 of 32 | 6, 5, 5, 5 | 6, 6, 5, 5 | 5 findings in 4 apps |
| Haiku 5.5, skill | **29 of 32** | 6, 6, 6, 6 | 7, 7, 7, 7 | clean in all 4 |

**Ahead of no skill in all three.** The second pair of builds had 16 of 16, within a point of Opus in design and code. The first pair missed three cases: who is on the boat wasn't shown, a painter could be written down for two full days on one date, and a late job didn't say by how many days. A build takes 15 to 20 minutes with the skill and 6 to 8 without.

Changed after it, only in the ready-made parts: a person who is named inside another record (a trip's crew) can't be deleted any more, a deletion says what went with it, the offer to undo can be closed and covers nothing, the "you added yourself" count is right whatever the sample's ids look like, and an old refusal no longer stays on the page after something that worked. One line in `ui.md`: what is written down for everybody each day is one screen, not a form for each person.

## Round 42: school uniforms and ambulances, two builds each

| | Cases | Design | Code | Page check |
|---|---|---|---|---|
| Opus 5.6, no skill (one build) | 16 of 16 | 7, 7 | 8, 8 | 3 findings in 2 apps |
| Haiku 5.5, no skill | **28 of 32** | 5, 5, 5, 5 | 6, 6, 6, 6 | 3 findings in 4 apps |
| Haiku 5.5, skill | 25 of 32 | 6, 6, 6, 6 | 6, 5, 7, 6 | clean in all 4 |

**Behind no skill in cases, ahead in design.** Rounds 41 and 42 together: 54 of 64 with the skill, 47 of 64 without.

**Why.** In half of the eight builds of both rounds the worked cases were written after the code, although the skill says before. Such cases describe what the app already does. Both uniform shops missed the same thing, pieces on the shelf that are promised to somebody else, and it stood in neither list of cases. One couldn't write an order for two shirts; every case in its list had one of each.

**What changed.** `start.mjs` writes nothing until `cases.md` is there with its numbered lines. The example has two of the same thing, and the list of what people forget has the promised stock.

## Round 43: a plant nursery and a tile shop, two builds each

| | Cases | Design | Code | Page check |
|---|---|---|---|---|
| Haiku 5.5, no skill | 24 of 32 | 5, 5, 6, 5 | 6, 6, 6, 6 | 14 findings in 4 apps |
| Haiku 5.5, skill | 25 of 32 | 6, 6, 6, 6 | 6, 6, 7, 7 | clean in all 4 |

**Level in cases:** one case more is no difference that means anything. Ahead in design, code and the page check. Opus wasn't built this time. Not clean.

| Rounds 41 to 43, six new apps, 12 builds each | Cases | Design | Code |
|---|---|---|---|
| Haiku 5.5, no skill | 71 of 96 | 5.2 | 5.8 |
| Haiku 5.5, skill | 79 of 96 | 6.0 | 6.5 |

What still goes wrong with the skill: a booking doesn't show its whole price with the delivery charge from the start (both nurseries), a payment that isn't tied to an order leaves that order "to pay" while the person is settled, a line is priced again when only its day is changed, and the tile to order again is shown without its rack.

## Round 44: a sweet shop and pilgrim bus tours, two builds each

New in this version: `goods.js`, orders with several lines, stock, what is promised and what is free, because every shop app before it had written those itself and got the same things wrong.

| | Sweets | Bus tours | Together | Design | Code |
|---|---|---|---|---|---|
| Opus 5.6, no skill (one build) | 8 of 8 | 7 of 8 | 15 of 16 | 7, 7 | 8, 8 |
| Haiku 5.5, no skill | 14 of 16 | **16 of 16** | **30 of 32** | 5, 6, 5, 5 | 7, 7, 6, 7 |
| Haiku 5.5, skill | **16 of 16** | 9 of 16 | 25 of 32 | 6, 6, 6, 6 | 6, 6, 6, 6 |

**Behind no skill.** The shop, with `goods.js`, had every case right. The tours were far worse than without the skill, and the skill had a part in it: both builds wrote into their worked cases that "earned" is the money received, and the skill says that those cases decide over every rule. Both also fixed the share of an advance that is kept, with no way to change it.

**What changed.** The worked example now has a line for the month, with earned and received as two numbers, and the list of what people forget has "a rule of the owner fills the form in, and he can change it". A sale over the counter has its own short form. An order of which a part was handed over can't be called off any more, because its whole bill went.

**Trial on the bus tours again** (a known app, two builds): 16 of 16, design 6 and 6, code 7 and 6, page check clean. The new lines were written because of this very app, so that shows the cause was right, not that new apps will do better.

| Rounds 41 to 44, eight new apps | Cases | Design | Code |
|---|---|---|---|
| Haiku 5.5, no skill | 101 of 128 | 5.2 | 6.1 |
| Haiku 5.5, skill | 104 of 128 | 6.0 | 6.4 |

## Round 45: a farm supply shop and a home nurse agency, two builds each

New in this version: rows with an "add a person" button, choosing by tapping, and a month that can be turned.

| | Farm shop | Nurses | Together | Design | Code |
|---|---|---|---|---|---|
| Opus 5.6, no skill (one build) | 7 of 8 | **8 of 8** | 15 of 16 | 6, 7 | 8, 7 |
| Haiku 5.5, no skill | 14 of 16 | 13 of 16 | 27 of 32 | 6, 5, 6, 5 | 7, 6, 6, 6 |
| Haiku 5.5, skill | **16 of 16** | 14 of 16 | **30 of 32** | 6, 6, 6, 6 | 7, 7, 6, 7 |

**Ahead of no skill, and the same share right as Opus, but not a clean round.** On the farm shop both builds beat Opus. On the nurses both missed the same line: who has nobody today. One called every family without a night nurse a gap, the other left out a nurse who didn't come. The page check found nothing in the four skill apps and something in all four without it.

**What the judges found that the skill had a part in.** Both farm shops could write off wet packs, and no screen showed them again, so 20 typed instead of 2 stayed for ever. One was told by a ready message to "call it off", with no such button in the app. Both nurse apps gave a day written down late the price of today, as one app without the skill did.

**What changed after it.** `written()` lists everything written in a month, from every list, each opening its form, and the starter has it. `Money.rateOn` finds the price of a day. The message names the button only when it is there. The check of an app takes 12 to 28 seconds instead of 29 to 42 and found the same on three apps; `walk.mjs` takes 2.5 seconds instead of 9.

| Rounds 41 to 45, ten new apps | Cases | Design | Code |
|---|---|---|---|
| Haiku 5.5, no skill | 128 of 160 | 5.3 | 6.1 |
| Haiku 5.5, skill | 134 of 160 | 6.0 | 6.5 |

## Round 46: a flour mill and a brass band, two builds each

Opus wasn't built in this one. The first round with the faster check: a build with the skill took 12 to 17 minutes, against 20 to 29 in round 45, with four at once.

| | Flour mill | Brass band | Together | Design | Code |
|---|---|---|---|---|---|
| Haiku 5.5, no skill | **16 of 16** | 14 of 16 | **30 of 32** | 5, 5, 5, 5 | 7, 7, 7, 7 |
| Haiku 5.5, skill | 15 of 16 | 14 of 16 | 29 of 32 | 6, 5, 6, 6 | 7, 7, 6, 6 |

**One behind no skill, and behind in code.** All four bands missed the same line: a second booking that wants more musicians than are free is saved without a word. One mill with the skill had a fixed list of grains without chana. The page check found nothing in the four skill apps, and something in two of the four without it.

**Faults that came from the ready files, now fixed.** A new name typed after somebody was chosen was dropped, and the bill went to the wrong person. Correcting a called-off booking took away the part of the advance that was kept. A sale paid at once couldn't be deleted, because its payment was on no screen. A row button outside a list became a filled block with its text in the middle. A bar could run off the screen. A job was missing from the list of its month when its day had another field name.

| Rounds 41 to 46, twelve new apps | Cases | Design | Code |
|---|---|---|---|
| Haiku 5.5, no skill | 158 of 192 | 5.2 | 6.3 |
| Haiku 5.5, skill | 163 of 192 | 6.0 | 6.5 |

## Round 47: a cloth seller at weekly markets and water sold by the hour, two builds each

| | Markets | Water | Together | Design | Code |
|---|---|---|---|---|---|
| Opus 5.6, no skill (one build) | **8 of 8** | **8 of 8** | **16 of 16** | 7, 7 | 8, 8 |
| Haiku 5.5, no skill | **16 of 16** | 13 of 16 | 29 of 32 | 5, 6, 6, 5 | 6, 7, 6, 6 |
| Haiku 5.5, skill | **16 of 16** | 14 of 16 | 30 of 32 | 6, 6, 6, 5 | 7, 7, 6, 7 |

**One ahead of no skill, two short of what Opus would have, so not a clean round.** All four Haiku builds of the water app missed the same line: there is one pump, and a second farmer could be started while it ran. It is the mistake of the brass band in round 46, where two jobs wanted the same musicians. The page check found nothing in the four skill apps and something in three of the four without it.

**What changed after it.** The list of what people forget now has "the one pump, van or hall is wanted by two at the same time" and "the first day: goods are on the shelf already, and somebody owes from before". For three rounds shop apps could only take in such goods as a false purchase, so `goods.js` has a form that counts the shelf, for what spoiled or is missing too. From the ready files: "Clear" kept the invented prices of earlier days, and a payment emptied on a correction stayed. The notes say now that a person's own price has days as well.

| Rounds 41 to 47, fourteen new apps | Cases | Design | Code |
|---|---|---|---|
| Haiku 5.5, no skill | 187 of 224 | 5.3 | 6.3 |
| Haiku 5.5, skill | 193 of 224 | 5.9 | 6.5 |

## Round 48: a fish seller and a recording studio, two builds each

| | Fish | Studio | Together | Design | Code |
|---|---|---|---|---|---|
| Opus 5.6, no skill (one build) | **8 of 8** | **8 of 8** | **16 of 16** | 7, 7 | 8, 8 |
| Haiku 5.5, no skill | 13 of 16 | 14 of 16 | 27 of 32 | 5, 5, 5, 5 | 6, 6, 6, 6 |
| Haiku 5.5, skill | 15 of 16 | **16 of 16** | **31 of 32** | 6, 6, 6, 6 | 6, 7, 6, 7 |

**The most cases right with the skill in any of these rounds, and one short of a clean one there.** The line missed: a hotel's message for the month had the sums and not the bills. The one studio room was kept apart in both builds, the point where the pump and the band had failed in the two rounds before. Code stays more than a point behind Opus. The page check, made stricter while this ran, found a fault in one of the four skill apps and in all four without it.

**What changed after it.** 19 of the 28 skill apps of rounds 41 to 47 opened on what people owe, because the starter is a khata. The page check now says so when an app has other work to show, and the starter does too. From the ready files: a line with a weight and a price but no name was dropped without a word, and is refused now. A called-off booking could be brought back into a room that was taken since, so a form can have one `check`, asked on saving and on bringing back. Both fish apps worked with the average price of all purchases ever made, which changes days that are over; `Goods.costs` takes the first bought as the first sold.

| Rounds 41 to 48, sixteen new apps | Cases | Design | Code |
|---|---|---|---|
| Haiku 5.5, no skill | 214 of 256 | 5.2 | 6.2 |
| Haiku 5.5, skill | 224 of 256 | 5.9 | 6.5 |

## Round 49: a dairy and a cycle rental, two builds each

| | Dairy | Cycles | Together | Design | Code |
|---|---|---|---|---|---|
| Opus 5.6, no skill (one build) | 7 of 8 | **8 of 8** | 15 of 16 | 7, 7 | 7, 8 |
| Haiku 5.5, no skill | 12 of 16 | **16 of 16** | **28 of 32** | 5, 5, 5, 6 | 6, 6, 6, 7 |
| Haiku 5.5, skill | 9 of 16 | 9 of 16 | 18 of 32 | 5, 6, 7, 6 | 5, 6, 6, 6 |

**The worst round for the skill so far, ten cases behind no skill at all.** The cause is in its own method. It has the model write its cases first and prove the app against them, and those cases carried its wrong ideas: "a home takes buffalo milk", when a home may take cow milk in the evening; "the deposit pays the damage", when it was to pay the rent too; three cycles billed to one time, though they come back one by one. One app passed all 145 of its own steps and 4 of the 8 cases here. The apps without the skill had no such list to hold on to. The page check was clean for all four skill apps and found something in all four without it, so a clean check says nothing about this.

**What changed after it.** `start.mjs` refuses to begin until the cases have been doubted once, under "What if", with questions that fit the app: what was made the same for everybody, what comes back earlier, how many taps for 40 homes. New in `money.js`: `settle` (the deposit against everything owed) and `bill` (a month's message that adds up when it is paid later). Two faults of the ready files: a page left open did not show what had become late, and Clear threw away dated prices kept in a list. None of this has been tried on a new app yet.

| Rounds 41 to 49, eighteen new apps | Cases | Design | Code |
|---|---|---|---|
| Haiku 5.5, no skill | 242 of 288 | 5.2 | 6.2 |
| Haiku 5.5, skill | 242 of 288 | 5.9 | 6.4 |

## Gemini Flash on three new apps: no skill, today's skill, an older version. Nicer screens, not more correct

A home pickle maker, a swimming pool and a gate welding workshop, built once each by Gemini Flash in Antigravity without the skill, with the current one (`5424138`) and with an older, lighter one (`5c4aea8`). 8 fixed cases per app written before any build, Opus 5.6 reading each app alone and blind.

| Gemini Flash | Cases | Design | Code | Page check |
|---|---|---|---|---|
| No skill | 22 of 24 | 6.0 | 6.0 | faults in 3 of 3 |
| Today's skill | 22 of 24 | 6.7 | 6.0 | clean in 3 of 3 |
| Older skill | 15 of 24 | 4.7 | 4.7 | one app dead, one fault in another |

- **Today's skill gained in design on two of three apps and nothing in cases or code.** One build per cell, so a difference this small can be chance.
- **The older version's pool app never starts:** five files use `import` but are loaded as plain scripts. It scored 0 of 8. Its other two apps score the same as the ones without the skill.
- The large gains Gemini Flash showed in earlier rounds (code 3.9 to 6.4 over 12 apps) did not come back. Those apps were ranked side by side and these were scored alone, so the two sets can't be compared directly.
- Every app had wrong money or a blocked task outside the fixed cases, with and without the skill.

## A short repair pass in place of the long skill. It failed its last test

An experiment that isn't in this repository: a 1,100 to 1,300 word skill that lets the model build freely and then repairs the finished app in a new conversation. Gemini Flash repaired plain apps in Antigravity with it, and with one sentence for comparison: "Check this app carefully against the request, find what is wrong or missing, fix it, and make the first screen look better and clearer." The mistakes to fix were on record before any repair. Opus 5.6 judged blind. The pass mark was set beforehand: at least half of the known mistakes fixed and more than with the sentence, no fewer cases right, a better first screen on most apps, and at most one new serious fault.

| | Known mistakes fixed | New serious faults | Cases | Design | Code |
|---|---|---|---|---|---|
| Three Gemini apps, before | | | 22 of 24 | 6.0 | 6.0 |
| One sentence | 2 of 14 | 6 | 22 of 24 | 6.3 | 5.7 |
| Short skill, first version | 14 of 14 | 10 | 24 of 24 | 6.3 | 7.0 |
| Four Haiku apps, before | | | 30 of 32 | 5.0 | 6.3 |
| One sentence | 8 of 18 | 2 | 31 of 32 | 6.5 | 6.8 |
| Short skill, corrected | 12 of 18 | 7 | 32 of 32 | 6.0 | 7.0 |

- **It failed both times on the same point:** it fixes more than the sentence and breaks more too. The first version was written with those 14 mistakes known, so 14 of 14 says little; the four Haiku apps were new to it.
- **On the new apps the one sentence did nearly as well for nothing:** design from 5.0 to 6.5, two new faults, no skill to install.
- One repair per app and method, so single numbers can be chance.

## An all-round test on nine small jobs. The skill helped in one kind of work

Haiku 5.5 at medium effort, 2 runs of every version. New jobs the skill was never tuned on. Hidden checks for code, then blind scores from Opus 5.6. "Sentence" is the same request plus one line asking for careful checking and good security. Impeccable (another skill, by Paul Bakaus) was run on the two designs only. Everything is out of 100.

| Work | No skill | Sentence | deepcraft | Impeccable |
|---|---|---|---|---|
| Fixing three bugs | 87.5 | 65 | 80 | |
| Adding a feature | 80 | 65 | 75.5 | |
| Server with login, attacked by hidden checks | 74 | 82.5 | 82.5 | |
| Cleaning up messy code | 85 | 77.5 | 85 | |
| Money logic | 82.5 | 72.5 | 85 | |
| Reviewing code | 89.5 | 90 | 84 | |
| Planning | 61.5 | 63 | 68.5 | |
| Designing two screens | 51 | 50 | 46 | 64 |

The rule written before the runs: keep the skill for a kind of work only if it beats both other columns by 5 points, and keep it on for everything only if that happens in 4 of 8 kinds with none 5 points below no skill. It happened in 1 (planning, by a hair), and it was 5 or more below in bug fixing and review (4.5 below in design). **It failed.**

- Code scores are half hidden checks, half judged code quality. Almost everything passed the checks without any skill, so these jobs were too easy to separate correctness.
- With the skill, one bug fix crashed on loans saved earlier, which the request said must keep working. One feature run refused a reservation while the book was being kept for somebody; the request can be read either way, and leaving that check out does not change the result.
- The security gain over no skill came as easily from the one sentence.
- The skill took about 1.6 times as long and cost about 3 times as much as no skill, most of it on one screen.
- Two runs a side is few: gaps under about 10 points can be luck.
- Two money checks were changed after the runs: one treated minus zero as an error, the other tested something the request never asked for. All six solutions had failed both.

## Screens

Task: a "who owes who" page for four flatmates, as one HTML file.

- Without the skill: polished but generic dashboards, 1,286 and 2,801 lines.
- First draft of the skill: plainer pages that opened empty or on a form, and copied the colours of the skill's own example. The UI guide was rewritten after this.
- Current skill: both pages open on clearly labelled sample data with the answer ("who pays whom") first, in 780 and 988 lines.

## What did not change

- **Passing tests.** On a bug fix and two features, the free model passed every hidden test with or without the skill. The skill improves how the code is written, not whether easy tasks get solved.
- **Cost.** Runs with the skill used 1.2 to 2.4 times the tokens. On a free plan with a daily limit, that means fewer tasks a day.

## Mistakes in the test itself

- Round 24: the first try at the third set was cut off halfway in all four builds at the same moment, cause unknown. The test script took two quiet minutes for "finished", and its page check said nothing about a script file that was never written (the skill's own checker did). The script now waits for Gemini's final reply. Those four builds were thrown away and made again.

- The planning test was unfair: one of the skill's own examples had almost the same answer, so its plan results are left out above.
- Some early runs could see the hidden tests because of a setup error; those were thrown away and rerun.

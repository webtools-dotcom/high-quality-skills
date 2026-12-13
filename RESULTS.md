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

## Screens

Task: a "who owes who" page for four flatmates, as one HTML file.

- Without the skill: polished but generic dashboards, 1,286 and 2,801 lines.
- First draft of the skill: plainer pages that opened empty or on a form, and copied the colours of the skill's own example. The UI guide was rewritten after this.
- Current skill: both pages open on clearly labelled sample data with the answer ("who pays whom") first, in 780 and 988 lines.

## What did not change

- **Passing tests.** On a bug fix and two features, the free model passed every hidden test with or without the skill. The skill improves how the code is written, not whether easy tasks get solved.
- **Cost.** Runs with the skill used 1.2 to 2.4 times the tokens. On a free plan with a daily limit, that means fewer tasks a day.

## Mistakes in the test itself

- The planning test was unfair: one of the skill's own examples had almost the same answer, so its plan results are left out above.
- Some early runs could see the hidden tests because of a setup error; those were thrown away and rerun.

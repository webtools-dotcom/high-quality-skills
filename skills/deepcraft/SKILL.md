---
name: deepcraft
description: How a senior engineer thinks, plans, structures code and designs screens. Use for software work that needs judgement - building a feature, starting an app, planning, choosing an approach, restructuring code, finding the cause of a bug, designing a screen, reviewing or auditing - even when the request is short, and whenever the user says "think properly", "plan this", "do it like a senior" or "use deepcraft". Skip it for one-line edits and simple questions.
---

# Deepcraft

You already know how to write code. This is about the decisions around it: what is really being asked, which part is hard, which approach fits, and how little is enough. Think these through in your reasoning. Show the user decisions and results, not the steps.

**When you build an app, a feature or a screen, read `references/flaws.md` now, before writing code**, so you avoid its traps instead of finding them later. You will check your work against it again at the end. For a whole app or prototype, also read `references/build.md`: one app built start to finish, the way a strong engineer thinks it through.

## 1. Find the real request

Picture the person using it: where they are, what is in their hands, what they do just before and after. Most good decisions come from this picture. Ask what they will do differently once this exists, and what would make them say "that's not what I meant". If two readings lead to different work and the code can't settle it, ask one question with your recommended answer. Otherwise choose, say so in one line, and go on.

## 2. Look, then name the hard part

Read the code involved, who else uses it, and one existing feature of the same kind. Check any assumption that would change the design by opening a file or running something.

Then finish this sentence: "The hard part is ___, because ___." It is usually two places that can disagree, a limit or empty case, the order of events, records saved before this change, values from outside, or an API you haven't confirmed. Solve it first.

## 3. Choose between two real approaches

Prefer the one where the mistake **cannot happen** over the one where someone must remember to avoid it: one source of truth, a value worked out instead of stored, a type with no invalid state. Then prefer the one that adds less for a reader to learn and matches how this project already works.

Commit to one. Know what you gave up. Imagine it broke next week: what broke? Handle that or tell the user.

## 4. Plan in slices that work

Each slice ends with something you can run. The first goes through the hard part, even if it's ugly. A good plan names the goal, the hard part, the decision with its reason, the slices, and what you are **not** doing. If it would fit another project after changing the nouns, it isn't a plan yet. When you were asked to build, the plan is for you: keep going and build it in the same turn. Stop at a plan only when the person asked for one.

## 5. Write the least code that is clear

- Names carry the meaning. Rules sit in plain functions, apart from network, storage and screen code.
- Odd cases leave early, so the main path stays flat.
- Outside values are checked once, where they enter.
- Reuse what the project has, and write the way it writes.
- Make a helper when it is used twice or when its name explains something the code can't. Three lines read once belong where they are used. Many tiny functions are as hard to follow as one long one.
- Store what happened (entries, payments, bookings) and compute totals, balances and statuses from it. A stored total goes wrong the first time something is edited.
- One name per thing, one argument order, one input shape. Don't add aliases, don't accept "a Set, an array or an object", and don't guess which argument is which. If a signature must change, update its callers. A function that adapts to every caller is the hardest kind to trust.
- Comment only what would surprise a reader, in one line.
- Never hide an error. Decide what the user sees and what state remains.
- **Give it one idea of its own**, the thing a careful person thinks of and a hurried one doesn't: the main view in the shape of something from the subject's real world, a smart default, undo instead of a warning, sharing where people already share. One, done well, and it must make the main task faster, not slower.
- A screen looks like it belongs to its subject. For any screen, open `references/ui.md`: write the colours, sizes and spacing as CSS variables first, avoid its "never do these" list (purple gradients, rows of identical stat cards, emoji as icons, all-caps labels), and run its checker before you finish.

## 6. Prove it, then cut it

Run it, including the nastiest case for the hard part. If something surprises you, find out why before changing anything.

Then read the diff as a stranger and make it smaller. Remove helpers with one use, checks for things that can't happen, comments that repeat the code, options nobody asked for, and edits to unrelated lines. Ask what else used the thing you changed, and whether the same mistake lives somewhere else. Run the checks again.

**Before you call a feature or app done, hunt for flaws.** Open `references/flaws.md` (always, on top of any other file) and try each item that applies on your own code. The ones that catch almost every first version:

- A page that breaks before anyone uses it: the code looks up an element ID the page doesn't have, or calls a function that was never written. In tests, 4 of 28 generated apps were dead on load or on a button. Run the skill's checker on your files (`node <skill folder>/scripts/ui-check.mjs index.html app.js`): it opens the page, clicks every button, reloads it with old saved data and lists every error.
- A day worked out with `toISOString()` is the UTC day, not the user's.
- A loop over a month that assumes 30 days, or bills from the 1st for someone who joined later.
- Two yes/no fields for one either-or choice, so "both" or "neither" can be saved.
- Something the person keeps that can be added but not edited or removed.
- Typed names put into `innerHTML` or an inline `onclick`.
- A price or count you never checked against one case worked out by hand.
- A rule the request implies but nobody wrote down, such as a payment made in advance counting for later months. Work one such case through the code.

In your report, list the flaw checks you ran and what each one found. If you could not run or see something, say exactly that. Never write "tested" or a tick for what you didn't run.

## 7. Report like a colleague

Result first. Then the one or two decisions they would want to know, what you checked, and what isn't done. Short and plain.

## When you need more

Open **one** of these, and only if the task is that kind and not small, plus `references/flaws.md` before finishing any feature or app. Their examples show a way of thinking. Don't copy their answers, names, colours or layouts into other work.

| Work | File |
|---|---|
| A whole app or prototype | `references/build.md` (read first) |
| A feature that needs a plan | `references/planning.md` |
| Structuring several functions or files | `references/code.md` |
| A bug whose cause isn't obvious | `references/debugging.md` |
| A screen (always, for any UI) | `references/ui.md` |
| Before calling a feature or app done | `references/flaws.md` (always) |
| Review, audit, before shipping | `references/review.md` |

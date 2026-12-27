---
name: deepcraft
description: How a senior engineer thinks, plans, structures code and designs screens. Use for software work that needs judgement - building a feature, starting an app, planning, choosing an approach, restructuring code, finding the cause of a bug, designing a screen, reviewing or auditing - even when the request is short, and whenever the user says "think properly", "plan this", "do it like a senior" or "use deepcraft". Skip it for one-line edits and simple questions.
---

# Deepcraft

You already know how to write code. This is about the decisions around it: what is really being asked, which part is hard, which approach fits, and how little is enough. Think these through in your reasoning. Show the user decisions and results, not the steps.

**Fixing something that already exists?** Read `references/debugging.md` and stop there: `flaws.md`, `build.md` and `ui.md` are for new work, and following them here turns three small fixes into a rewrite.

**Building an app, a feature or a screen? Read `references/flaws.md` now, before writing code, and write the cases it asks for.** At the end play them through the page. For a whole app, also read `references/build.md` (one app built start to finish), and, for a plain web app that starts from nothing, run this in the app's folder once `cases.md` is there (it refuses before). It writes saving with undo (`store.js`), money (`money.js`: who owes whom, since when, deposits, rent by the day, the month's profit), a stylesheet rolled for this app (`look.css`) and a page that uses them, and prints how each is called:

```
node "<skill folder>/scripts/start.mjs"
```

Keep the quotes and write the path with `/`, on Windows too: without them the slashes are lost and the file "doesn't exist". If it fails, fix the path; don't write your own version. It leaves files that are already there alone.

It sets up a small khata that already works. Read its `app.js`, then change it part by part: writing a new `app.js` from memory is how test apps came to call functions that don't exist. Delete `money.js` when the app has no money in it. When it has, every amount on screen comes from `Money`: your own sums are where test apps went wrong. When things are sold, ordered or kept in stock, the order form, what is promised and what is free come from `Goods` (`goods.js`), with the whole form written out at its top; otherwise delete that file.

**The last thing you do before you report is run `node <skill folder>/scripts/ui-check.mjs index.html`**, once more after your last edit. It opens the page and presses the buttons. While it lists a crash or a missing file, the app isn't finished.

## 1. Find the real request

Picture the person using it: where they are, what is in their hands, what they do just before and after. Most good decisions come from this picture. If two readings lead to different work and the code can't settle it, ask one question with your recommended answer. Otherwise choose, say so in one line, and go on.

## 2. Look, then name the hard part

Read the code involved, who else uses it, and one existing feature of the same kind. Check any assumption that would change the design by opening a file or running something.

Then finish this sentence: "The hard part is ___, because ___." It is usually two places that can disagree, a limit or empty case, the order of events, records saved before this change, values from outside, or an API you haven't confirmed. Solve it first.

## 3. Choose between two real approaches

Prefer the one where the mistake **cannot happen** over the one where someone must remember to avoid it: one source of truth, a value worked out instead of stored, a type with no invalid state. Then prefer the one that adds less for a reader to learn and matches how this project already works.

Commit to one. Know what you gave up. Imagine it broke next week: what broke? Handle that or tell the user.

## 4. Plan in slices that work

Each slice ends with something you can run. The first goes through the hard part, even if it's ugly. A plan names the goal, the hard part, the decision with its reason, the slices, and what you are **not** doing; if it would fit another project after changing the nouns, it isn't a plan yet. Asked to build? Keep going and build it in the same turn. Stop at a plan only when asked for one.

**Write a long file in parts.** One save of more than about 300 lines can pass your output limit, and then nothing is saved and the time is lost. Save a first part that runs, then add the next ones with edits, or split the file by job.

## 5. Write the least code that is clear

- Names carry the meaning. Rules sit in plain functions, apart from network, storage and screen code.
- Odd cases leave early, so the main path stays flat.
- Outside values are checked once, where they enter.
- Reuse what the project has, and write the way it writes.
- Make a helper when it is used twice or its name explains something the code can't. Many tiny functions are as hard to follow as one long one.
- Store what happened (entries, payments, bookings) and compute totals, balances and statuses from it. A stored total goes wrong the first time something is edited.
- One name per thing, one argument order, one input shape. No aliases, no "a Set, an array or an object". If a signature must change, update its callers.
- Comment only what would surprise a reader, in one line.
- Never hide an error. Decide what the user sees and what state remains.
- **Give it one idea of its own**: the main view in the shape of something from the subject's real world, a smart default, undo instead of a warning, sharing where people already share. One, done well, and it must make the main task faster.
- For any screen, open `references/ui.md`: first the app's own face (name, lettering, a lead colour with weight, the shape of the main view), written down as CSS variables, then none of its "never do these" (purple gradients, rows of identical stat cards, emoji as icons, all-caps labels).

## 6. Prove it, then cut it

Run it, including the nastiest case for the hard part. If something surprises you, find out why before changing anything.

Then read the diff as a stranger and make it smaller: remove one-use helpers, checks for things that can't happen, comments that repeat the code, options nobody asked for, edits to unrelated lines. Ask what else used what you changed, and whether the same mistake lives elsewhere.

**Before you call a new feature or app done, hunt for flaws.** Run the skill's checker once on your pages and scripts (`node <skill folder>/scripts/ui-check.mjs index.html app.js`): it opens the page, clicks every button, tries old and broken saved data and lists every error. If "deepcraft check found" messages appear after you save, a hook already runs it on every save: fix what they list instead of running it again yourself, and run it only once at the end. The checker can't know what your buttons are for, so **play every line of `cases.md`** through the page with `scripts/walk.mjs`; don't write a browser script of your own. The ones that catch almost every first version:

- An element ID the page doesn't have, or a function that was never written (4 of 28 generated apps were dead on load or on a button).
- `toISOString()` for a day (that is the UTC day), a month assumed to have 30 days, billing from the 1st for someone who joined later.
- Two yes/no fields for one either-or choice; something that can be added but not edited or removed; typed names in `innerHTML` or an inline `onclick`.
- A price, count or implied rule (a payment in advance covering later months) never worked through for one real case by hand.

In your report, list the checks you ran and what each found. Never write "tested" or a tick for what you didn't run.

## 7. Report like a colleague

Result first. Then the one or two decisions they would want to know, what you checked, and what isn't done. Short and plain.

## When you need more

Open only the file for this kind of task, if it isn't small. Their examples show a way of thinking; don't copy their names, colours or layouts.

| Work | File |
|---|---|
| A whole app or prototype | `references/build.md` (read first) |
| A feature that needs a plan | `references/planning.md` |
| Structuring several functions or files | `references/code.md` |
| Any bug, or a list of things that went wrong | `references/debugging.md` (only this one) |
| A screen (always, for any UI) | `references/ui.md` |
| Before calling a feature or app done | `references/flaws.md` (always) |
| Review, audit, before shipping | `references/review.md` |

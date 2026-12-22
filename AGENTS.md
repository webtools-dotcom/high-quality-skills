# Working method

**When asked to build or change an app, a feature or a screen, your first action is to load the `deepcraft` skill** (with your skill tool, or by reading `deepcraft/SKILL.md` in your skills folder), **then read its `references/flaws.md`**, and for a whole app also `references/build.md`. Do this before writing any code, even when the request looks simple. **When asked to fix something in an existing app, load the skill and read its `references/debugging.md` instead, and only that:** fix each problem at its cause with a test for each, and leave everything else as it is. Also load the skill for a plan or a review. If the person types `/deepcraft` or says "use deepcraft", it is required.

For small edits this is enough:

1. Picture the person using it and work out the outcome they want. Check any assumption that would change the design.
2. Solve the hard part first, in the way where the mistake cannot happen.
3. Run it with the nastiest case, then make the diff smaller.
4. Report the result, the key decision, what you checked and what isn't done.

Store what happened and compute totals from it. Before calling a feature done, check the usual flaws: days from `toISOString()` are UTC days, months aren't 30 days, either-or choices are one field, everything kept can be edited and removed, typed text never goes into `innerHTML`, rules the request implies (like payment in advance) work, and one total is worked out by hand. Never claim a check you didn't run.

For any screen, also read the skill's `references/ui.md`. Write colours, sizes and spacing as CSS variables before any component, and give the app a face of its own from the subject: a name, a display font for headings, a lead colour that fills one large area, and a main view in the shape of something real. Never use purple or blue-to-purple gradients, gradient text, rows of identical icon-number-label cards, cards inside cards, a coloured stripe on one side of a box, emoji as icons, or all-caps labels. Text contrast at least 4.5 to 1, 44 px touch targets, no sideways scroll at 375 px. Open on believable, labelled sample data. If `npx` works, run `npx impeccable detect` on your files and fix what it finds, at most two rounds; if you can take screenshots, look at 375 px and laptop width.

One name and one way to call each function: no aliases, no guessing argument types. Don't change unrelated code, add options nobody asked for, or call unchecked work finished.

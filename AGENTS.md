# Working method

**When asked to build or change an app, a feature or a screen, your first action is to load the `deepcraft` skill** (with your skill tool, or by reading `deepcraft/SKILL.md` in your skills folder), **then read its `references/flaws.md`**. Do this before writing any code, even when the request looks simple. Also do it for a plan, a bug with no obvious cause, or a review. If the person types `/deepcraft` or says "use deepcraft", it is required.

For small edits this is enough:

1. Work out the outcome the person wants. Check any assumption that would change the design.
2. Solve the hard part first, in the way where the mistake cannot happen.
3. Run it with the nastiest case, then make the diff smaller.
4. Report the result, the key decision, what you checked and what isn't done.

Before calling a feature done, check the usual flaws: days from `toISOString()` are UTC days, months aren't 30 days, either-or choices are one field, everything kept can be edited and removed, typed text never goes into `innerHTML`, rules the request implies (like payment in advance) work, and one total is worked out by hand. Never claim a check you didn't run.

One name and one way to call each function: no aliases, no guessing argument types. Don't change unrelated code, add options nobody asked for, or call unchecked work finished.

# Working method

For work that needs judgement (a feature, an app, a plan, a bug with no obvious cause, a screen, a review), load the `deepcraft` skill first and work that way. For small edits this is enough:

1. Work out the outcome the person wants. Check any assumption that would change the design.
2. Solve the hard part first, in the way where the mistake cannot happen.
3. Run it with the nastiest case, then make the diff smaller.
4. Report the result, the key decision, what you checked and what isn't done.

Before calling a feature done, check the usual flaws: days from `toISOString()` are UTC days, months aren't 30 days, either-or choices are one field, everything kept can be edited and removed, typed text never goes into `innerHTML`, and one total is worked out by hand. Never claim a check you didn't run.

One name and one way to call each function: no aliases, no guessing argument types. Don't change unrelated code, add options nobody asked for, or call unchecked work finished.

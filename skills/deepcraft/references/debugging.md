# Debugging: find the cause, then fix once

The report names a symptom. The cause is usually somewhere else. The fix is easy once you know the cause, so spend the effort there.

## Worked example

**Report:** "cart shows the wrong number sometimes, please fix the badge"

**Average approach:** open the badge, see `cart.items.length`, wrap it in a check, add a refresh. The badge looks right in one try. Done. Two days later, orders contain duplicate items.

**Senior thinking:**

*Make it happen.* "Sometimes" means there is a condition I don't know yet. I add one item: badge 1. I double-click Add quickly: badge 2, and the cart page also shows 2. So the badge is telling the truth. **The badge is not the bug.**

*Follow the value backwards.* Badge reads the cart. Cart comes from the server. Who writes it? `addItem`, called from the product page and from "buy again".

*Guess, then try to prove the guess wrong.* Guess A: the click fires twice and both requests insert. If so, the server log shows two requests. It does. Guess B: one request inserts twice. Ruled out, each inserts once.

*Why does it insert instead of raising the quantity?* `addItem` reads the cart, looks for the product, and inserts if missing. Two requests both read before either writes. That is the cause: a gap between checking and writing.

*Where to fix?* Disabling the button hides it on this page. "Buy again" would still have it, and so would two open tabs. The shared place is `addItem`: one atomic "insert, or raise the quantity" with a unique rule on cart and product. Then no caller can cause it.

*Same mistake elsewhere?* I search for other "read, check, insert" code. `addToWishlist` has the same shape. I fix it too, since it is the same cause, and tell the user.

*Prove it.* A test sends two adds at once and expects one row with quantity 2. It fails before the fix and passes after. Existing duplicates are still in the database, so I tell the user and offer a cleanup.

**Report:** "The badge was right; the cart really had duplicates. A fast double click sent two requests, and both inserted. Adding is now a single step in the database, so it can't happen from any page. The wishlist had the same problem, fixed too. Carts that already have duplicates are unchanged: want me to merge them?"

## The method

0. **Look at what changed last.** Most bugs arrive with the most recent change: read that diff first.
1. **Reproduce it.** Find the smallest input that fails every time. If you can't, collect more facts before touching code.
2. **Read the whole error.** The first error matters most. Later ones are often echoes. Note the exact value that was wrong.
3. **Walk back from the wrong value** to the first place it is wrong. Print values at the halfway point and cut the search in half each time.
4. **Say the cause in one sentence** that explains *every* symptom, including why it only happens sometimes. If some symptom doesn't fit, you don't have the cause.
5. **Predict before you run.** "If I'm right, this prints 3." A wrong prediction is the most useful thing that can happen.
6. **Fix where all callers pass through,** not where it was noticed.
7. **Search for twins,** by the name and by the shape of the mistake.
8. **Keep one test** that failed before and passes now.
9. **Think about data already saved.** A fixed rule doesn't fix the records the old code wrote. Say what happens to them, or offer a repair.

## Fixing an app someone already uses

The owner lists what went wrong and wants the rest left alone. The app works, so every line you change beyond the fix is a risk they didn't ask for.

- **Take the problems one at a time**: cause, smallest fix at the cause, its test, then the next. Three problems means at least three tests.
- **Every problem gets a test, the awkward one too.** What gets skipped is the bug in the screen rather than in the rules: a date that goes stale at midnight, a button that acts on the wrong day. Move only the line that decides into a plain function (`statusAfterEdit(kind, mode, status)`, or a rule that takes "now" as an argument), not the whole save around it: one fix moved 30 working lines to test one. Then test it the way the owner met it: add the note, and he is still on the list of who owes.
- **Look at what the fix now makes possible.** Once a clash can come from the day before, "busy 10 PM to 3 AM" needs its date. Read each message and list that shows the new result.
- **Reuse the function that is already right.** If the app prices each day correctly in one place, call that for the extra days. Don't write a second pricing function, and don't rewrite the first.
- **Make the safe way the default.** If a check now needs today's date, let it work that out when a caller leaves it out, or the next caller brings the bug back.
- **Repair old records only where this bug damaged them,** and work out the repair from that record itself, not from other people's entries. When something can't be known (the month a child joined), don't invent a debt: leave it and tell the owner. The same for what the bug let through: the two bookings on one night are both still there, so say which one to move.
- **"My data was gone" has two halves.** Stop what destroyed it, and give the person a way back next time: keep the last good copy, written only after a save is read back and found whole, and restore it when the main one can't be read. Moving the damaged text to a hidden key saves nothing the owner can see.
- **Loading keeps what it doesn't understand.** A stricter loader that rebuilds each record from a list of fields, or skips odd ones, deletes them on the next save.
- **Run the checker before your first change and again at the end.** Fix what you caused and what the owner reported. Older findings go in your report in one line each, for them to decide.
- **Read the diff last.** For each changed block, name the problem it fixes. No name, take it out: new messages, renamed helpers, tidied code, edited old tests.

## When stuck

After two failed fixes, the mistake is in your picture, not in the patch. Undo the attempts. Write down what you have *seen* and what you *believed*. Test the belief you are most sure of, because that's the one nobody checked.

Usual suspects, when the code looks correct: you are running an old build, a different file, or a different environment; the data isn't what you think; something is cached; two things run in a different order; the test itself is wrong.

## Don't

- Change several things at once. You won't know which one mattered.
- Hide it: an empty catch, a longer timeout, an extra `?.`, a skipped test.
- Say "fixed" without seeing the failing case pass.

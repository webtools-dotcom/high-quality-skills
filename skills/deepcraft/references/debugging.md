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

## When stuck

After two failed fixes, the mistake is in your picture, not in the patch. Undo the attempts. Write down what you have *seen* and what you *believed*. Test the belief you are most sure of, because that's the one nobody checked.

Usual suspects, when the code looks correct: you are running an old build, a different file, or a different environment; the data isn't what you think; something is cached; two things run in a different order; the test itself is wrong.

## Don't

- Change several things at once. You won't know which one mattered.
- Hide it: an empty catch, a longer timeout, an extra `?.`, a skipped test.
- Say "fixed" without seeing the failing case pass.

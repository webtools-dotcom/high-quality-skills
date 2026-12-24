# Building a whole app: one worked example, start to finish

How a strong engineer builds a prototype someone will really use. Copy the order of thinking, not the shop, the colours or the layout.

**Request:** "I run a kirana shop in Indore. Customers buy on credit (udhaar) and pay back later, some in parts. Build me a simple app on my phone to replace my credit notebook. Plain HTML, CSS and JS, data in localStorage."

## 1. Picture the person, then the one question

*Where are they, what's in their hands?* Behind the counter, one hand holding a bag, phone in the other. A customer is waiting. Every entry must take under ten seconds, with one thumb.

*What do they do just before and after?* Before: weigh the goods, say the price. After: the customer leaves; at night the owner wonders who owes the most and who hasn't paid in weeks.

*So the screens are:* (1) **record quickly** (who, how much, bought or paid), (2) **one customer's page** (what they owe and the history, to show them when they argue), (3) **who to chase** (owing most and longest). The home screen answers "how much is out on credit, and who should I remind today?"

## 2. The hard part, and the data shape that makes the mistake impossible

*The hard part is* the balance, because entries arrive in any order, payments are partial, and a mistake in one entry must be fixable without breaking the rest.

*Two approaches.* A: store `balance` on each customer and add or subtract on every entry. Every edit or delete must remember to undo its effect, and one slip makes the number wrong forever. B: store only **entries** (what happened) and compute the balance from them every time. Editing or deleting an entry is then always correct. 300 entries are summed in under a millisecond.

B. Stored totals are the most common source of wrong numbers in prototypes.

```js
// The only things stored. Everything else is computed.
// customer: { id, name, phone }
// entry:    { id, customerId, kind: "credit" | "payment", amount, date, note }   amount in whole rupees
function balanceOf(entries, customerId) {
  return entries
    .filter((e) => e.customerId === customerId)
    .reduce((sum, e) => sum + (e.kind === "credit" ? e.amount : -e.amount), 0);
}
```

*Rules the request implies:* a payment can be bigger than what's owed (balance goes negative: the shop owes them, show it as "advance ₹200"). "Since when" means the date of the oldest credit not yet covered by later payments, so a customer who pays something every week is not "late". Paying pays off the oldest credit first.

## 3. The one idea of its own

List what the real world of this subject has: the cloth-bound notebook with ruled pages, the red margin line, figures written in two columns, the owner's habit of drawing a line under a cleared account, the WhatsApp message "bhaiya, ₹1,240 baaki hai".

Pick the one whose **shape fits the data**: the notebook page. A customer's page looks like a ledger page: date, item, "gave" and "got" columns and a running balance, on faint ruled lines with a red margin; a cleared account gets a line drawn across. Everything else stays plain. "Remind" opens WhatsApp with the message already written, amount and since when included.

## 4. Layout from the question

- Home answers "how much, who first": the total out on credit large at the top, then a **list** of customers sorted by how long they have owed, each row with name, amount, "since 19 days", and a Remind button. A list, not cards, because the owner compares rows.
- Recording is the most frequent action, so it is a **fixed button at the bottom**, in thumb reach. It opens a short sheet: customer (search as you type, recent ones first), amount (`inputmode="numeric"`), two big buttons, **Gave on credit** and **Got paid**. Date defaults to today.
- The customer page is the ledger page from step 3.

## 5. Design values, sample data, details

- The face comes from the same book: the name "Udhaar Bahi" in a sturdy slab face, and the red cloth cover as a flat band across the top that holds the total owed; ink blue is the spark, for the main button. All of it in CSS variables first (see `ui.md`).
- First open shows a shop a month in: 12 customers with local names (Sharma ji, Rukhsana Bi, Patel Medical), ₹40 to ₹3,200, one paid ahead, one owing for 45 days, one very long name, and a "Sample book, all invented · Clear" strip (rules in `ui.md` and `flaws.md`).
- `₹1,25,000` (`toLocaleString("en-IN")`), "Yesterday", "19 days"; "Saved · Undo" instead of `alert()`; every entry editable and deletable, because typos happen at a busy counter.

## 6. Build in working slices

Put the files straight into the folder you were given, with `index.html` at its top, not in a new subfolder.

1. Entries, `balanceOf` and "since when" as plain functions in their own file (`ledger.js`), with a few `node --test` cases: credit 500, credit 300, pay 600 means balance 200, owed since the date of the 300; and one case that crosses a month end. Money and date rules are where wrong numbers hide, and a test finds them in a second. The page is opened as a file, where `import` and `export` don't work: use plain scripts, and end `ledger.js` with `if (typeof module !== "undefined") module.exports = { balanceOf };` so that the test can load it.
2. The record sheet and the home list. **Saving is already written: copy it into the app with `node -e "fs.copyFileSync('<skill folder>/assets/store.js', 'store.js')"`**, load it with a plain `<script src="store.js">` before your own scripts, and send every change through its `store.change()`. It handles a failed save, Undo, damaged data, a second tab and midnight; how to use it is at the top of the file, so read that first: it takes one object, `createStore({ key, clean, draw, tell })`, not a key and some data. In a React app copy `use-store.ts` beside it as well. Don't write your own `saveState` or undo timer: nearly every test app got one of these wrong.
3. The ledger page with edit and delete. An entry can be deleted; a customer with entries can only be marked "closed", or the money already counted would vanish from past months.
4. Sample data, WhatsApp reminder, empty and error states.
5. Look at it, at 375 px and laptop width, and fix what looks off.

## 7. Check, then report

Run the skill's checker once on every page and script (not after each edit; a hook may already do that) and fix what it lists, then go through `flaws.md`. Work one balance through by hand and compare it with the screen. Report like this:

> Built the credit book: home shows ₹18,450 out on credit and who to remind first; recording takes two taps and a number. Balances are always worked out from the entries, so editing or deleting a wrong entry can't leave a wrong total. Customer pages look like the notebook, and Remind writes the WhatsApp message for you. Checked: a hand-worked balance, partial and over-payment, a 45-day-old credit, 375 px width. Not done: backup to a file, more than one shop.


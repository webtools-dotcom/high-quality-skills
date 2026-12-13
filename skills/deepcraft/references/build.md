# Building a whole app: one worked example, start to finish

This is how a strong engineer builds a prototype someone will really use. Read it before any whole app. The subject here is one example; copy the order of thinking, not the shop, the colours or the layout.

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

Pick the one whose **shape fits the data**: the notebook page. A customer's page looks like a ledger page: date, item, a "gave" column and a "got" column, and a running balance, on faint ruled lines with a thin red margin. When the balance reaches zero, a line is drawn across, as the owner would. Everything else in the app stays plain. One idea, carried out well, beats five decorations.

The other real thing that fits is the reminder message, so "Remind" opens WhatsApp with the text already written in the owner's words, including the amount and since when.

## 4. Layout from the question

- Home answers "how much, who first": the total out on credit large at the top, then a **list** of customers sorted by how long they have owed, each row with name, amount, "since 19 days", and a Remind button. A list, not cards, because the owner compares rows.
- Recording is the most frequent action, so it is a **fixed button at the bottom**, in thumb reach. It opens a short sheet: customer (search as you type, recent ones first), amount (`inputmode="numeric"`), two big buttons, **Gave on credit** and **Got paid**. Date defaults to today.
- The customer page is the ledger page from step 3.

## 5. Design values first

The accent comes from the notebook: the red of the margin line, used only for the margin, the total owed and the main button. Paper-white background, ink-dark text, one system font with clear sizes. All of it goes into CSS variables before any component (see `ui.md`).

## 6. Open on believable sample data

On first open, show a shop that has been running for a month: 12 customers with local names (Sharma ji, Rukhsana Bi, Patel Medical), amounts from ₹40 to ₹3,200, one who paid more than owed, one owing for 45 days, one very long name. A strip at the top says "Sample data · Clear" and clearing it leaves a helpful empty state: "No customers yet. Tap Add entry when someone takes goods on credit." Never open on an empty form: the owner should see the idea working in the first second.

## 7. Details a careful person adds

- Amounts as people read them: `₹1,25,000` (`n.toLocaleString("en-IN")`), never `125000.00`.
- Dates as people say them: "Today", "Yesterday", "Fri 12 Dec", "19 days".
- After saving, the sheet closes, the row updates in place and a small bar says "Saved · Undo" for five seconds. No `alert()`, no "Are you sure?" for things that can be undone.
- Any entry can be edited or deleted from the ledger page, because typos happen at a busy counter.
- Names are always put into the page with `textContent`, never `innerHTML`.

## 8. Build in working slices

1. Entries, `balanceOf` and "since when" as plain functions in their own file (`ledger.js`), with a few `node --test` cases: credit 500, credit 300, pay 600 means balance 200, owed since the date of the 300; and one case that crosses a month end. Money and date rules are where wrong numbers hide, and a test finds them in a second.
2. The record sheet and the home list, saving to localStorage with a version number in the stored object.
3. The ledger page with edit and delete.
4. Sample data, WhatsApp reminder, empty and error states.
5. Look at it, at 375 px and laptop width, and fix what looks off.

## 9. Check, then report

Run the skill's checker on every page and script (`node <skill folder>/scripts/ui-check.mjs index.html app.js`) and fix every error it lists, then run `flaws.md`. Work one balance through by hand and compare it with the screen. Then report like this:

> Built the credit book: home shows ₹18,450 out on credit and who to remind first; recording takes two taps and a number. Balances are always worked out from the entries, so editing or deleting a wrong entry can't leave a wrong total. Customer pages look like the notebook, and Remind writes the WhatsApp message for you. Checked: a hand-worked balance, partial and over-payment, a 45-day-old credit, 375 px width. Not done: backup to a file, more than one shop.

## The pattern, for any app

1. Picture the person and their moment; find the one question.
2. Name the hard part; store what happened and compute the rest.
3. Write down the rules the request implies.
4. Pick one idea from the subject's real world whose shape fits the data.
5. Choose layout from the question, design values first.
6. Open on believable sample data.
7. Add the careful details.
8. Build in slices, check with a tool and by hand, report plainly.

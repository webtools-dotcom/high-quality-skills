# Flaw hunt: the bugs a careful reviewer finds later

Code that "works" in a first test usually still has these. Each comes with a way to catch it. Go through every one that applies to what you built, **try it on your own code**, fix what fails, and only then call it done. A clean read is not a check: run it, or trace one real value through by hand.

## 1. Dates and time

- **The day is in the user's time zone, not UTC.** `new Date().toISOString().slice(0, 10)` gives the UTC date. In India it returns yesterday until 5:30 in the morning, and turning a local midnight `Date` into a key this way puts every day one day early. Build day keys from local parts (`getFullYear`, `getMonth() + 1`, `getDate()`), or with `Intl.DateTimeFormat` and the place's time zone, and use the **same** function everywhere a day is written or compared.
  - Check: search for `toISOString`, `toJSON` and `new Date("YYYY-MM-DD")` (that last one parses as UTC midnight). For each, ask whether it turns a moment into a day.
- **Months have 28 to 31 days.** Loop over the real days (`new Date(year, month + 1, 0).getDate()`), never 30.
- **Edges of a period:** the 1st and the last day of the month, Sunday to Monday, 31 December to 1 January. Try one by hand.
- **When something starts and stops.** A customer, plan or member that joins on the 15th is not charged from the 1st. One that leaves stops counting. Past and future periods use the data as it was then.

## 2. Money and counts

- Work in whole units (paise, cents) or whole rupees, never floats that get rounded at the end.
- Every price rule in the request appears in the code exactly once, and each combination is covered. Write the bill for one real case by hand and compare it with what the code shows.
- A total on screen equals the sum of the rows under it.

## 3. Rules the request implies

Each sentence of the request carries rules nobody spelled out. "Flats can pay several months in advance" means a flat that paid three months ahead is **not** unpaid this month, and its balance can't go negative or vanish. "Customers can skip days" means a skip on a day already billed changes that bill. Money owed over time needs a start: store a start month for each member or customer (default: the month the app is first used), never a fixed date in the code, or everyone appears to owe for months they were never billed. "Paid for this month" means this month is covered by what they have paid in total, not that some payment is dated this month. Keep payments as entries and compute what each covers (see `code.md`, "Derive, don't store").

Write each implied rule as one line, then put one real case of it through your code by hand.

## 4. Data that can't make sense

- If the request has "A or B", store one field with two values, not two yes/no fields that allow both or neither. Same for "X, Y or both".
- Required fields are required in the form and checked in the code that saves. Phone numbers, amounts and dates are checked where they enter.
- Deleting something removes or handles what points to it.
- Saved data from an older version, a broken saved value, or another app's data under the same key doesn't crash the page. A `try` around `JSON.parse` is not enough: parsed data with the wrong shape (`null`, `[]`, `{}`) crashes later. Inside the `try`, take each field with a fallback (`customers: Array.isArray(d?.customers) ? d.customers : []`) and use a key named after the app (`tiffin.v1`). In tests of 18 generated apps, 13 crashed this way. And when saved data can't be read at all, don't replace it with sample data or an empty list and save over it: that deletes the person's records after one cut-off save. Leave it where it is (or copy it to another key first), show a message, and start from empty in memory. In tests, 13 of 20 generated apps lost data this way, one of them Opus's.
- A page kept open past midnight moves to the new day. A phone in a kitchen or at a front desk stays open for days, so "today" worked out once when the page loads keeps showing yesterday's counts and records new entries on the wrong day. Work out today's date each time it is used, and render again on `visibilitychange`. In tests, 7 of 24 generated apps kept yesterday's date.
- Sample data goes in once, on the very first open (keep a `seeded` flag), never "whenever the list is empty", or it comes back after Clear. Mark sample records (`sample: true`) so Clear removes only them and never what the person added, and hide the sample strip once real data exists. Sample records never count in real totals.

## 5. Everything the request asked for

List every noun and verb in the request and point to where each one works in the app. People expect to **add, see, change and remove** the things they keep, even if they only said "keep my customers". A missing "edit" is a flaw.

## 6. User text placed into the page

Names and notes typed by a person must not be put into `innerHTML` or an `onclick="..."` string as code. A name like `D'Souza` breaks an inline handler, and `<b>` changes the page. Use `textContent`, or escape the text, and attach handlers with `addEventListener` and an id in a `data-` attribute.

## 7. Every state, on a phone

Empty (first open), one item, very many items, a very long name, and a failed save. Each one looks intentional at 375 px wide, with no sideways scroll and tap targets of at least 44 px.

## 8. Leftovers

Variables that are computed and never used, functions nobody calls, a second copy of the same logic, a global `event` used inside a handler, and console logs. Delete them.

## 9. Claims

Your report says only what you actually ran or looked at. "Tested ✓" for something you didn't run is the worst flaw on this list, because it stops anyone from checking.

# Flaw hunt: the bugs a careful reviewer finds later

Code that "works" in a first test usually still has these. **Try each one that applies on your own code**, fix what fails, then call it done. A clean read is not a check: run it, or trace one real value through by hand.

## 1. Dates and time

- **The day is in the user's time zone, not UTC.** `new Date().toISOString().slice(0, 10)` gives the UTC date. In India it returns yesterday until 5:30 in the morning, and turning a local midnight `Date` into a key this way puts every day one day early. Build day keys from local parts (`getFullYear`, `getMonth() + 1`, `getDate()`), or with `Intl.DateTimeFormat` and the place's time zone, and use the **same** function everywhere a day is written or compared.
  - Check: search for `toISOString`, `toJSON` and `new Date("YYYY-MM-DD")` (that last one parses as UTC midnight). For each, ask whether it turns a moment into a day.
- **Months have 28 to 31 days.** Loop over the real days (`new Date(year, month + 1, 0).getDate()`), never 30.
- **Edges of a period:** the 1st and the last day of the month, Sunday to Monday, 31 December to 1 January. Try one by hand.
- **When something starts and stops.** Someone who joins in March owes nothing for February. Whether the joining month is charged in full or in part is the owner's choice: charge the normal monthly fee unless the request says otherwise, and never invent part fees. One that leaves stops counting. A yearly plan ends by its date, not when someone presses Cancel: one test app gave a free visit and a ₹1,650 part eleven months after the plan had ended. Past and future periods use the data as it was then. Someone who comes back starts again: the months away aren't billed, and the old payments and debts stay.

## 2. Money and counts

`assets/money.js` already does balances, "since when", deposits, rent by the day, months and typed amounts. Copy it, and read this list for what it can't know about your app.

- Totals are whole rupees or whole paise, never floats. **A price per piece can have paise:** a tablet costs ₹4.50, so keep unit prices in paise and round only the line total. One test app stored it as ₹5 and billed 20 tablets at ₹100 instead of ₹90.
- Every price rule in the request appears in the code exactly once, and each combination is covered. Write the bill for one real case by hand and compare it with what the code shows.
- A total on screen equals the sum of the rows under it.
- **Read typed amounts as people write them:** `1,500`, `₹1500`, `1500.00`. Stripping everything that isn't a digit turns `1500.00` into 150000 and `-500` into 500. Remove only `₹`, commas and spaces, then refuse what isn't a plain number. Below zero is refused; 0 is refused only where 0 makes no sense (a payment), and accepted for an extra charge or advance that can be nothing (one test app wouldn't take back a scooter with 0 typed as the fuel charge). A payment above what is owed asks once ("₹500 more than he owes. Keep it as paid ahead?") and is then saved: a flat refusal left one owner with ₹500 in the till that the book couldn't hold.
- **A second tap must not pay twice.** After a payment is saved, close the form or leave the amount empty. Don't refill it with what is still owed.
- **Debt outlives the record.** Someone who moved out, or a job that was handed over, with money still unpaid stays in the total owed and on the list of who owes, with a way to take the payment later. In one test app, moving a tenant out made their debt disappear. Marking her "left" says what is still open: "Anjali still owes ₹3,500", and keeps her on the list of who owes.
- **A new price counts from now on.** Changing a rent or a rate must not rewrite the months already billed. Keep a monthly rent with the month it starts from. **For anything handed out, sold or booked, copy the price onto the entry when it is written**, and read it from there ever after. Two test apps looked it up later: a price raised in the afternoon turned a morning load, counted and paid, from ₹1,120 into ₹1,400. What things cost you is the same: save the cost on the sale too, worked out from the stock that was there at that moment. An average over every purchase ever made is wrong as soon as an old lot is sold out, and buying dearer feed in December lowers November's profit. A rate typed for today has a date, wins over the rate of an earlier sale, and tomorrow says it is yesterday's. **The same for one booking:** each night or job keeps the price it was agreed at. Two test apps of four priced a booking again at today's rate when only the spelling of a village was corrected, or when a guest stayed one day longer. Only what is added takes today's price, and a price the app fills in is a field the person can change (one owner had agreed ₹30, and a swap put it back to ₹40). An auction or a bill that is settled keeps its own terms (instalment, members, percentage): in one test app adding a 21st member to a chit fund made every month already paid owe ₹84 more.
- **A price change has its own first day, and can be put right.** The form asks from which day, a past one too, because the owner writes it down days later. The changes are listed and each can be removed: in one test app a rent typed as 30 for 3 could never be taken out, and the contractor was billed ₹2,700 too much.
- **Money goes back, too.** A guest who paid for three nights and leaves after one is owed ₹5,600. Record the refund as its own entry with its date, or the month's income stays too high. A wrong payment can be corrected at every stage, before check-in as well, and so can a package sold to the wrong person or at ₹55,000 instead of ₹5,500. When a price drops below what was paid, offer the refund right there: refusing it left one baker no way out but to cancel the order.
- **Money comes and goes without a job.** Everyone money moves to or from has a page where a payment can always be written down, also when they owe nothing yet (₹5,000 before the job is fixed), and "Gave back" when they are ahead. Three of four test apps had one of the two missing, so a returned ₹300 was taken off the next bill as well.
- **Don't net one person's advance against another's debt.** "You owe the women" adds up only those who are owed; advances are a second figure. One test app said ₹5,510 when ₹6,305 had to be paid out.
- **Agreed is one number, what really came is another, and the bill follows the second.** 300 plates agreed, 340 eaten; 10 kg ordered, 9.4 kg on the scale. When the app writes down the real number, the same form says what the bill becomes and saves it with that, or offers the other choice right there ("charge 300 as agreed"). Two test apps kept the real number as a remark and the bill never moved.
- **Earned in the month it happens.** A booking for February written in December is owed from December and earned in February: `counts: b.day` on its bill (`screen.js` writes it when the record has a later `date`, `day` or `from`), and `Money.month` follows it.
- **A list that is cut short leads to the rest.** "55 more" opens all 55, with the same button on each; for free days use `monthView()`, because halls and rooms are booked months ahead, and 30 days in a row never reach February. A number that a list needs but the person may not want (plates, when the family brings its own cook) may stay 0 or empty.
- **"Earned" is what is left** after that machine's or shed's own costs. Show billed, costs and earned, and let the person open an earlier month: a bill entered late belongs there.
- **Every payment is its own entry with its own date**, the advance too. One "advance" number that gets edited can't say when money came in: ₹2,000 more in December, typed over November's ₹1,000, put it all in November. A date in the future is refused for money given or taken. When more than one person takes cash, the entry says who took it: one test app put an advance paid to the owner in a helper's pocket.
- **A settled period can still grow.** Pay a farmer on the 20th, and his evening milk comes after that. Work out what is due from the entries no payment has covered, not from a "settled" mark: one test app kept saying "Settled" and hid the extra ₹208.
- **The big number counts exactly what its words say.** "To finish today" leaves out what is already repaired. A row never says otherwise than the top of its page: one buyer was "Settled" above a sale that "owes ₹7,500". "Everyone is settled" is not said while a cart still has 100 pieces out that nobody counted, today or yesterday.

## 3. Rules the request implies

Each sentence of the request carries rules nobody spelled out. "Flats can pay several months in advance" means a flat that paid three months ahead is **not** unpaid this month, and its balance can't go negative or vanish. "Customers can skip days" means a skip on a day already billed changes that bill. Money owed over time needs a start: store a start month for each member or customer (default: the month the app is first used), never a fixed date in the code, or everyone appears to owe for months they were never billed. "Paid for this month" means this month is covered by what they have paid in total, not that some payment is dated this month. Keep payments as entries and compute what each covers (see `code.md`, "Derive, don't store").

**What counts is what happened, not what was planned.** Chairs that were due back yesterday and haven't come back are still out, so they can't be promised again today. Broken or lost pieces leave the stock as well as being charged. Work is late until it is marked done. A guest who should have left on Wednesday and hasn't checked out still has the room on Friday, and the bill runs to Friday.

**A promise is checked where it is made.** The form for an order, a booking or a hire says how much is really free ("30,000 in the yard, 25,000 promised, 5,000 free") while the number is typed, and refuses more or asks for a clear yes. A warning on another page comes too late: two test apps took the order and mentioned the shortage afterwards.

**Nobody owes for what he hasn't got.** An order of 20,000 bricks is no debt and nothing earned. Each trip writes its own bill, with its transport; the order shows sent, still to send, and the price agreed.

**The month that is running has a number too.** Next to the closed months stands what it comes to so far, for a customer, for a supplier and for a helper: on the 30th people ask what they have to pay, and a family that moves away wants its last bill. "Nothing owed to the depot" on the 26th, with 26 days of papers taken, was wrong.

**What follows a choice changes with it.** When the size changes, the price and the lorry follow, unless the person typed the price on this form; opening an old order to edit is not typing it. In one test app a 6,000 litre trip changed to 12,000 kept the smaller price and the smaller lorry.

**One per slot.** If there can be only one (a farmer's milk for this evening, a car's class at 9), choosing someone who already has it opens that entry instead of saving a second. Check it in the code that saves, because the general "Add" button reaches it without the list. In one test app the same farmer's milk went in twice and both were paid. A slot is a stretch of time, not a start minute: a lorry out from 9:00 to 10:00 can't take a 9:15 trip, and the driver can't be in two places either. A job that ends early gives its remaining days back, and one that runs over takes the next day: ask before it lands on another booking.

**Two kinds of entry that can meet must agree.** When a repair can fall inside a rental, or a freeze inside a plan, decide once whether that is allowed and run the same check from both sides. In one test app a repair could be logged over a running rental, and then the rental could not be edited; in another the repair was refused although the billing already skipped repair days. Something that belongs to one plan (a freeze, a payment) stays with that plan, not with whichever ends last. A payment is dated the day it was taken, not the day the plan starts.

**Edit, Undo and Reopen are saves too.** They go through the same checks as a new entry, and a lock ("guests fixed two days before") holds against them: in one test app moving the event date out, then changing the guests, got round it. In one test app a class was marked missed, the free hour was given to someone else, and Undo put the first class back: one car, two students. In another a payout of 2,000 could be edited to 20,000, more than was owed, because only the "new" form checked it. Lowering an amount needs the check too: a payment below what was refunded, a loan below what was paid back.

**Cancelling or deleting touches only what it names.** Follow what hangs on it, in both directions:
- Work already done stays owed. Cancelling a wedding after the first day must not wipe that day's wages (in one test app what the owner owed the crew fell from ₹24,000 to ₹5,500), and cancelling a package of 10 after 9 visits must not wipe the debt for those 9.
- What was saved together goes together. A visit deleted as a mistake leaves its "paid cash ₹800" behind as money that never came; remove both, or ask. Changing the person on it moves the payment too. A finished job that is reopened shows what was already paid, or "Paid in full" takes it twice.
- Two debts don't cancel out in silence. Rent paid ₹27,200 too much hid a ₹20,000 loan behind the word "Settled". Show each.
- What the person decided is stored. "Keep the advance" and "yes, more than 6 kg today" are answers: without a field for them, one test app listed the kept advance as money to give back for ever, and asked about the 6 kg again when only a phone number was corrected.
- Reopening doesn't bring back money that has left. A site was closed with ₹7,500 of the deposit handed back; Reopen deleted that entry, showed the full ₹10,000 as held, and the next close would have paid it out again. Take back the "closed" mark, keep the payments.
- A reminder is closed by doing that thing, not by any later visit: in one test app a fever visit hid the vaccination due next week.

**A job for everyone gets a button for everyone.** "Settle every farmer on the 10th" is one action with the total and a confirmation, as well as one by one.

**Steps in order.** When something moves through stages (cut, stitched, delivered), the button on each item offers exactly the next stage, with a way to go one back, **from the last stage too**: a job marked finished by mistake must be able to become a booking again, or the farmer owes ₹3,250 for ever. Its name and phone can still be corrected. Try it on a new item: an off-by-one here makes the whole app useless and no error appears. A stage can't be reached before what it needs is set: a trip with no lorry can't be delivered. The button says what it does ("Mark delivered"); the status is a quiet label, never the same word, or the owner can't tell done from not done.

Write each implied rule as one line, then put one real case of it through your code by hand.

## 4. Data that can't make sense

For a new app, `assets/store.js` in the skill folder already does the saving, undo, damaged data, second tab and midnight parts below. Copy it instead of writing them.

- If the request has "A or B", store one field with two values, not two yes/no fields that allow both or neither. Same for "X, Y or both".
- Required fields are required in the form and checked in the code that saves. Phone numbers, amounts and dates are checked where they enter. **A refused form saves nothing:** check every field, the first payment too, before writing anything. In one test app a first payment of 0 was refused after the student was already saved, so the seat stayed taken by a half-made record.
- **What has happened is written down, never refused.** Refuse only what can't be true (more crates sold than were brought). A buyer brings 3 rotten crates back after the farmer was paid in full: one test app refused to save it ("already been paid more than the crates now earn"), so the buyer was billed ₹900 too much. Save it, let the balance go the other way ("Ramesh owes you ₹846"), and take it off his next payment. How much of an advance comes off a payment is the owner's choice too.
- **The owner starts in the middle.** On the day the app is first used, 6 of the 30 cylinders are empty, 7 are out, and people already owe money. Adding a thing asks how it stands now, and adding a person asks what they owe already and since when. One test app called every new cylinder "Full", and only an invented, paid trip to the plant could change that.
- **A refusal has a way out that works.** "Already counted. Change the count first" was a dead end in one test app: the count could be changed but not removed, so a forgotten load of 40 pieces could never be added. Do what the message says and try again.
- **The same thing can come back.** A phone that was sold is bought back, a bike is hired twice in one day. "Already in the book" is checked only among what is here now. The latest of two entries with the same date is the one written last: one test app kept showing the morning's buyer and hid the evening's sale.
- **What comes back is worth what it was sold for.** Bad flowers delivered yesterday at ₹400 are taken off at ₹400, also when today's price is ₹700: the return form is opened from that delivery, or lists the deliveries, and takes the price from it. A delivery with a return on it is not removed alone, or the customer is left ₹800 ahead for flowers that never came.
- **The button that adds is always there,** not only while the list is empty. In one test app "Add a customer" was gone after the first temple, and 17 more could never be entered. Clear the sample book, then add two of everything.
- **A return undoes the whole deal,** also the old phone taken in part payment: ask whether it goes back or its value is paid out.
- **Every kind of entry can be put right,** not only payments: a give-out, a return, a sale, a cost. In one test app ₹400 a day typed for ₹40 stayed in the debt for good, because only payments had a Remove button.
- **Every entry can be reached.** A list that shows the latest 4 or 10 ends with "Show all". Otherwise ₹40,000 typed for ₹4,000 stays in the total and can't be found to correct it.
- **Someone or something with history is not deleted, it is marked left, closed or sold.** A worker with paid days, a farmer with payments, a machine with jobs: deleting them takes their money out of months already counted. In 4 of 8 test apps one tap on Delete lowered last month's income or wages. Allow Delete only for what has no entries yet (typed by mistake); otherwise the button says "Mark left", and the past stays as it was.
- Saved data from an older version, a broken value, or another app's data under the same key doesn't crash the page. A `try` around `JSON.parse` is not enough: data with the wrong shape (`null`, `[]`, `{}`) crashes later. Take each field with a fallback (`customers: Array.isArray(d?.customers) ? d.customers : []`) under a key named after the app (`tiffin.v1`). 13 of 18 generated apps crashed this way.
- Saved data that can't be read is never replaced with sample data or an empty list and saved over. Copy the raw text to another key first, show a message, then start from what can be read. The same for one value: a price that turns into 0 because it was saved as text is lost data too.
- Opening the page gives back exactly what was saved. Start from empty lists and fill them from the saved data, never start from the default list and add the saved one: in one test app every reload added the three starting lorries again (3, 6, 9) and lost the owner's edits.
- A page kept open past midnight moves to the new day. Work out today's date each time it is used and render again on `visibilitychange`, never once at load. The month on screen too: store `null` for "this month" and a month only when the person picks one, or on 1 January the income page still shows December (three test apps).
- A save that fails (storage full or blocked) is told to the person, and never shown as "Saved". Then close the form, or take the entry back out of memory and leave the form open. Doing neither saves it twice when the person taps Save again.
- The app may be open twice, and the older one saves its old copy over the new records. Load again on the `storage` event.
- **Sample data is one whole invented book, never mixed with the owner's.** On the very first open the state is that book with `sample: true` on the state itself, not on single records, and ids that start with `s-`. While it is set, a quiet line at the end of the page "Sample book, all invented · Clear" stays on every screen and above the form for a new entry. Clear puts an empty state in its place (prices and items too) through `store.change()`, so Undo brings it back, and it never returns by itself. If `store.added()` is above 0, the owner typed something into it, and Clear asks first: "Also removes the 3 things you added". (It counts every id without `s-`, people and items too; one app counted only sales, and Clear took 40 names without a word.) Don't write code that sorts sample records from real ones: one build rewrote that code eight times, and the apps that tried kept an invented debt of ₹60,560, or deleted the six carts the owner had just renamed as his own.

## 5. Everything the request asked for

List every noun and verb in the request and point to where each one works in the app. People expect to **add, see, change and remove** the things they keep, even if they only said "keep my customers". A missing "edit" is a flaw. **What was opened can also be put right, closed and paid back, weeks later and after it was used:** a price typed as 140 for 14 on a lot that is already in a room, a lot that comes out 100 kg lighter (the rest is lost, and the room is empty again), a package given up half way, a visit marked "didn't come" by mistake. Undo is not enough: it covers the last change only. Every one of eight test apps failed here. What can be booked for a later day can also be seen there: a "today" list alone hides tomorrow.

## 6. User text placed into the page

Names and notes typed by a person must not be put into `innerHTML` or an `onclick="..."` string as code. A name like `D'Souza` breaks an inline handler, and `<b>` changes the page. Use `textContent`, or escape the text, and attach handlers with `addEventListener` and an id in a `data-` attribute.

## 7. Every state, on a phone

Empty, one item, very many, a very long name, a failed save: each looks intentional at 375 px (see `ui.md`, craft rules).

**Never redraw a field while someone types in it.** Rebuilding the form on every key throws the cursor out and closes the phone's keyboard after one digit. Update only what depends on the field (the total, the free count). The same goes for a redraw when the page becomes visible again or after a refused form: what was typed stays.

**A new entry starts empty where it matters.** Who it is for and what was handed in are chosen by the person, never filled in with the first name on the list or one item already added: in a rush that saves a bundle to the wrong customer or bills a shirt nobody gave. Money received starts empty, never a suggested amount: one test app filled in 30% as an advance taken in cash. An empty amount is then refused on save, never read as 0, with a one-tap "Nothing paid" beside the box so that nobody has to type 0 on every order: in another, the desk took full cash, left the box blank, and the plan was saved as unpaid. A "Paid in full" button is fine too. Dates and the usual service can start filled. Enter in a small field (adding one item) must not save the whole form.

**A message must be reachable.** While a `<dialog>` is open with `showModal()`, everything outside it is covered and can't be tapped, so an Undo button there is dead. `keepAbove(bar)` in `store.js` moves the bar to the top of the open dialog when something changes there (give it no place of your own inside a dialog: at the bottom it covers Save); in React draw it inside the dialog, or close the dialog first. Build the message after the change it reports: an argument is worked out before the function runs, so in one test app a check-in toast built from a flag the save sets always said "check-in removed".

**An open dialog shows the new state.** If each change replaces the state object, a dialog that was handed the old one keeps showing a deleted ₹500 and pays out the wrong balance. Let it ask for the state each time it draws (`getState()`), never keep a copy.

**Undo covers what hurts, and only that.** Deleting an entry and recording a payment need it most, and are often done in a dialog, where a test app silently left it out. A new change ends the old Undo: putting back a snapshot from before it would wipe the new entry as well.

**Two people can share a name.** Pick by id and show what tells them apart (area, phone). Never take the first match of a typed name: two test families named Sharma, and the debt went to the wrong one.

## 8. Leftovers

Variables that are computed and never used, functions nobody calls, a second copy of the same logic, a global `event` used inside a handler, and console logs. Delete them.

## 9. Walk through it like the owner

Clicking every button shows that nothing crashes, not that the app does its job. Take each thing the request asks for and do it once, from start to finish, with the tool that comes with this skill (don't write a browser script of your own, it costs you thousands of words):

```
node <skill folder>/scripts/walk.mjs index.html "tap New order" "fill Customer = Asha Verma" "fill Price = 500" "fill Advance = 200" "tap Save" "see 300" "tap Mark cut in Asha Verma" "see Mark stitched" "reopen" "see Asha Verma"
```

It types key by key, checks that a finger can reach each button, and stops at the first step that fails, with what was on the screen. All its steps are listed at the top of the file (also `gone`, `day +1`, `shot`, `read`). Do at least: the main daily task, a part payment down to zero, each stage of anything that has stages, someone who paid too much and gets the rest back, and a price change right after an entry (the entry must keep its amount). Use numbers you worked out by hand in `see`.

## 10. Claims

Your report says only what you actually ran or looked at. "Tested" for something you didn't run is the worst flaw here, because it stops anyone from checking.

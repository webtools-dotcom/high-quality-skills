# From the request to an app that keeps its word

## Before any code: the cases

Take the request apart. For **every** thing it says to write down, to change or to see, write one line in `cases.md`, in the app's folder: what the person does, with real names and numbers, and what each screen must say afterwards. Work the numbers out by hand.

> 5. Sunita brings two blouses and a lehenga to stitch, ₹225 each and ₹2,600, and pays ₹1,000. → One slip says total ₹3,050, paid ₹1,000, to pay ₹2,050. She is on the list of who owes, with the day.
> 6. She fetches the blouses on Friday and the lehenga stays. → The blouses are gone from "to stitch", the lehenga isn't, and she still owes ₹2,050.
> 7. This month: her ₹3,050 and thread for ₹400. → Earned ₹2,650, although only ₹1,000 has come in. "Received ₹1,000" stands beside it under its own name.

Usually 10 to 16 lines. What the request asks to see is there word for word: "which van is out, where and since when" is a line whose answer has the van, the place and the time. Then add the ones people forget to ask for, where they apply:

- a wrong entry is corrected, and its bill follows; a mistaken one is deleted
- an order or booking is called off after an advance, and part of it is kept
- the plan was one number and what really came is another
- something is done in two parts, or paid in two parts
- several of the same thing and one of another, in one go
- 7 are on the shelf, 4 of them are promised, and somebody else wants 5
- the one pump, van or hall, or the last 10 people, are wanted by two at the same time
- the first day: 40 are on the shelf already, paid for long ago, and somebody owes from before
- what a rule of the owner decides (how much of an advance is kept, a discount): the form fills it in and the owner can change it, because he makes exceptions
- a price changes from today; what was agreed before stays
- it was forgotten and gets written down a week later, at the price of that day (`Money.rateOn`)
- the last day of a month, and the first of the next

**Earned is what was agreed less what it cost, paid or not; received is the money that came in.** Two words, two numbers, for the month and for one job or tour too. Test apps that called the money received "earned" told their owner a wrong profit.

**Then doubt them once**, under "## What if" at the end of the file; `start.mjs` asks the questions. You prove the app against these lines, so what they assume wrongly stays wrong: "a home takes buffalo milk", when it was morning and evening, each its own. The request decides over a line, always.

**After that the lines decide.** When a rule below, or an example in this skill, would make one of them come out differently, the line wins. Where a sentence of the request can be read two ways, show both numbers with their names ("total ₹3,050, paid ₹1,000, to pay ₹2,050") instead of choosing in silence.

At the end play every line through the real page and fix what comes out differently:

```
node "<skill folder>/scripts/walk.mjs" index.html "tap New order" "fill Customer = Sunita" "fill Paid now = 1000" "tap Save" "see 2,050" "reopen" "see Sunita"
```

It types and taps like a person and stops at the first step that fails, with what was on the screen (all steps are listed at the top of the file). Delete `cases.md` after that, and name in your report any line that doesn't hold.

## Money and counts

- Work balances out from the entries (`Money` does it). Every payment is its own entry with its own day and can be corrected.
- An order shows total, paid and still to pay from the moment it is saved.
- The price is copied onto the entry when it is written, so a new price never changes an old bill.
- The form that promises something from stock, or people, rooms or seats for a day, says how many are free, counting everything already promised, and warns when it is too many. It lets the person go on after a clear yes: they may know that more is coming.
- Money can be given back as well as taken. Somebody who has left or called off can still owe.
- "Who owes" names the person, the amount and since when. The month shows earned, spent and what is left, also for earlier months and for the running one so far.
- Read "1,500" and "₹1500" as people type them; refuse less than zero; accept 0 where nothing is a real answer (no fee, no food).

## Days

- A day is the day on the person's clock, never `toISOString()`. Work it out each time, because the page stays open past midnight.
- Months have 28 to 31 days. What starts or stops in the middle counts from that day, also when it is written down later, and a bill already made is put right or the person is told.

## Data

- Everything that can be added can be corrected and deleted; deleting takes along what belongs to it, or says what is in the way. Undo beats "Are you sure?".
- Two entries that can't both be true (the same hall twice, a goat sold twice, the same bill twice) are refused with a sentence that says why.
- Saved data that is broken or from an older version opens anyway, and is never overwritten (`store.js` does it).
- Typed words go through `esc()` before they become HTML.
- With 150 customers, choosing one needs a search field, not a long dropdown. A list that is cut short opens the whole list.

## Screens

- Every list has words for when it is empty. A refused form says in the form what is wrong, and keeps what was typed.
- The name of a button, a heading and a number say exactly what is counted.
- What needs doing today is on the first screen, with its button.

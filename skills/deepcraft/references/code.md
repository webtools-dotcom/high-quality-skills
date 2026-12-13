# Code: the same feature, average and senior

The examples are TypeScript. The ideas fit any language.

## 1. Rules apart from effects

**Task:** a student may borrow a book if they have fewer than 3 loans and nothing overdue.

Average:

```ts
export async function POST(req: Request) {
  try {
    const data = await req.json();
    const student = await db.students.find(data.studentId);
    if (student) {
      const loans = await db.loans.where({ studentId: data.studentId });
      let flag = true;
      let count = 0;
      for (const l of loans) {
        if (!l.returnedAt) {
          count++;
          if (new Date(l.dueDate) < new Date()) flag = false;
        }
      }
      if (flag && count < 3) {
        await db.loans.insert({ studentId: data.studentId, bookId: data.bookId });
        return Response.json({ success: true });
      } else {
        return Response.json({ success: false, message: "Cannot borrow" });
      }
    }
    return Response.json({ success: false, message: "Error" });
  } catch (e) {
    console.log(e);
    return Response.json({ success: false });
  }
}
```

It works. But the rule is buried in the middle, can't be tested without a database, the student never learns why they were refused, and every failure is a 200.

Senior:

```ts
// lib/borrowing.ts: the rule, with no database and no clock
const MAX_ACTIVE_LOANS = 3;

type Refusal = "too-many-loans" | "has-overdue";

export function borrowRefusal(loans: Loan[], now: Date): Refusal | null {
  const active = loans.filter((loan) => loan.returnedAt === null);

  if (active.some((loan) => loan.dueDate < now)) return "has-overdue";
  if (active.length >= MAX_ACTIVE_LOANS) return "too-many-loans";
  return null;
}
```

```ts
// app/api/loans/route.ts: only wiring
export async function POST(req: Request) {
  const body = BorrowRequest.safeParse(await req.json().catch(() => null));
  if (!body.success) return problem(400, "invalid-request");

  const { studentId, bookId } = body.data;
  const loans = await loansOf(studentId);

  const refusal = borrowRefusal(loans, new Date());
  if (refusal) return problem(409, refusal);

  return Response.json(await createLoan(studentId, bookId), { status: 201 });
}
```

What changed, and why it matters:

- The rule has a name and fits on one screen. A new rule is one new line.
- `now` is passed in, so "due exactly now" can be tested.
- It returns the reason, not `false`. The screen can say "Return *Dune* first".
- `active` is computed once and named, instead of a counter and a flag.
- Input is checked at the door. Unexpected errors reach the framework's handler instead of turning into a fake success.

## 2. Make the wrong state impossible

Average:

```ts
const [loading, setLoading] = useState(false);
const [error, setError] = useState("");
const [data, setData] = useState<Book[] | null>(null);
```

Three values allow eight combinations, and most make no sense. Loading with an error? Every handler must remember to reset the others, and one will forget.

Senior:

```ts
type BooksState =
  | { status: "loading" }
  | { status: "failed"; retry: () => void }
  | { status: "ready"; books: Book[] };
```

Now the type lists exactly the screens that exist, and the compiler tells you when you forgot one.

## 3. Derive, don't store

Average: `items`, `selectedItems`, `selectedCount` and `allSelected` are all state, kept in step by effects. One missed update and the screen lies.

Senior: store `items` and `selectedIds`. Compute the rest while rendering:

```ts
const selected = items.filter((item) => selectedIds.has(item.id));
const allSelected = items.length > 0 && selected.length === items.length;
```

Before adding state, ask: can I work this out from what I already have?

The same goes for money and time. Don't store `balance`, `monthsPaid` or `isPaid`. Store what happened, and compute the rest:

```js
// Stored: member { id, name, startMonth: "2026-04" }, payment { id, memberId, amount, date }
// Dues exist for each month from startMonth to this month. Payments pay the oldest month first;
// what is left over covers future months.
function monthStatus(member, payments, thisMonth, fee) {
  const months = monthsBetween(member.startMonth, thisMonth); // ["2026-04", ..., "2026-12"]
  let left = payments.filter((p) => p.memberId === member.id).reduce((s, p) => s + p.amount, 0);
  const status = months.map((month) => {
    const covered = left >= fee;
    if (covered) left -= fee;
    return { month, covered };
  });
  const unpaid = status.filter((m) => !m.covered).length;
  // `left` is a part payment toward the oldest unpaid month, or, if all are paid, money for months ahead.
  if (unpaid === 0) return { status, owed: 0, advance: left };
  return { status, owed: unpaid * fee - left, advance: 0 };
}
```

Worked by hand with a fee of 2,500 from October to December: 7,500 paid owes 0; 10,000 paid owes 0 with 2,500 ahead; 3,000 paid owes 4,500. Editing or deleting a payment is now always right, paying three months ahead marks the coming months as paid, and "since when" falls out of the first uncovered month. The start month is stored, never guessed: without it, the app bills from some arbitrary date and everyone appears to owe for years.

## 4. A component that says one thing

Average: a 300-line `Dashboard` that fetches, filters, formats dates and draws three sections, with conditions nested four deep.

Senior: the page reads like its own table of contents.

```tsx
export function LoansPage({ loans, now }: LoansPageProps) {
  const { overdue, dueSoon, later } = groupByUrgency(loans, now);

  if (loans.length === 0) return <NoLoansYet />;

  return (
    <main>
      {overdue.length > 0 && <OverdueNotice loans={overdue} />}
      <LoanList title="Due this week" loans={dueSoon} />
      <LoanList title="Later" loans={later} />
    </main>
  );
}
```

`groupByUrgency` is a plain function in its own file. `LoanList` is used twice, so it earned its existence. The notice is not a "generic alert with variants", because there is only one.

## 5. File layout

Group by what changes together. For a small app:

```
app/            routes and pages, thin
components/     shared pieces that two or more pages use
lib/            rules as plain functions, one topic per file
lib/borrowing.ts
lib/borrowing.test.ts
```

Avoid `utils.ts`, `helpers.ts` and `common/`. They have no topic, so everything ends up there. Avoid a folder that holds one file. In an existing project, its layout wins over this one.

## 6. Tests worth having

Test the rule where it can go wrong, through the function a caller would use. Name the test after the behaviour.

```ts
test("a book due right now is not overdue yet", () => {
  const loan = activeLoan({ dueDate: NOW });
  expect(borrowRefusal([loan], NOW)).toBeNull();
});
```

Work out the expected value yourself, from the rule. A test whose expected value was copied from the program's output proves only that the program does what it does. A test that mocks the thing it is testing proves nothing.

## 7. Don't split too far

The opposite mistake looks tidy and reads badly:

```ts
const total = calculateTotal(getLines(order));
// getLines -> normaliseLines -> toLine -> parseQty, each used once
```

The reader opens five functions to learn that a total is price times quantity. Write it where it is used:

```ts
const total = order.items.reduce((sum, i) => sum + i.price * i.qty, 0);
```

A useful test: cover the body and read only the name. If you would still have to open it to follow the caller, the helper isn't helping. `borrowRefusal` in section 1 passes, because the rule has a name people use.

## 8. One clear way to call it

Trying to fit every possible caller makes code nobody can trust:

```ts
export function holdTable(tablesOrId, maybeId) {
  const [tables, id] = typeof tablesOrId === "number" ? [defaultTables, tablesOrId] : [tablesOrId, maybeId];
  if (tables instanceof Set) tables.add(id);
  else if (Array.isArray(tables)) tables.push(id);
  else tables[id] = true;
}
export const reserveTable = holdTable;
export const blockTable = holdTable;
```

Every reader now has to learn three storage shapes, two argument orders and three names, and every bug has three places to hide. Pick one:

```ts
export function holdTable(heldTables: Set<number>, tableId: number) {
  heldTables.add(tableId);
}
```

If an existing signature has to change, change it and update the callers and tests. A second way to call the same thing is never cheaper than that.

## 9. A plain HTML app: one state, one render

Without a framework, code turns into scattered `getElementById` calls that each change a bit of the page, until the page and the data disagree. Keep one shape:

```js
const state = load();                 // one object: { version: 1, customers: [], entries: [] }

function update(change) {             // every user action goes through here
  change(state);
  save(state);
  render();
}

function render() {                   // builds the visible screen from state, every time
  const list = document.querySelector("#customers");
  list.replaceChildren(...rowsFor(state).map(customerRow));
}

function customerRow(row) {
  const li = document.createElement("li");
  li.textContent = row.name;          // typed text never goes through innerHTML
  return li;
}

document.addEventListener("click", (e) => {   // one listener; buttons carry data-action and data-id
  const button = e.target.closest("[data-action]");
  if (button?.dataset.action === "delete") update((s) => removeEntry(s, button.dataset.id));
});
```

- `load()` survives broken or old saved data: `try { JSON.parse(...) } catch { return fresh() }`, and checks `version`.
- Rules (`balanceOf`, `monthStatus`) are plain functions above, with no DOM, so they can be checked in Node.
- Sample data is one constant, used only by `fresh()`.

## 10. Last look before finishing

- Is there a shorter version that is just as clear? Write that one.
- Could a new person find the main rule in under a minute?
- Is any name vague: `data`, `info`, `item2`, `handle`, `process`, `manager`?
- Is the same condition written in two places?
- Is there a parameter, option, alias or file that nobody uses?
- Does each error say what happened and what to do next?

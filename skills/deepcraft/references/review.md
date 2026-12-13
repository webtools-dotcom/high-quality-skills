# Review and audit: report only what is true

A review with three real problems is worth more than one with thirty guesses. False findings cost the reader's time and then their trust.

## How to look

Go one file or one flow at a time, one kind of problem at a time. "Look for everything everywhere" finds style nits and misses the bug.

For each flow, follow a value from where it enters to where it is stored or shown, and ask:

1. **Wrong answer:** limits, empty, zero, duplicates, sorting, rounding, time zones, types that convert silently.
2. **Wrong moment:** two at once, double click, retry, reply arriving after the user left, failure halfway.
3. **Wrong person:** can user A reach user B's data by changing an id? Is it checked on the server?
4. **Outside values:** checked where they enter? Put into SQL, HTML, a shell command, a file path or a URL?
5. **Secrets:** in the repo, in browser code, in logs, in error text? Public by its name (`NEXT_PUBLIC_`, `VITE_`)?
6. **Limits:** size, rate and cost of anything a stranger can call, AI calls especially.
7. **Failure:** what does the user see, and is the data still right?
8. **Design:** two sources of truth, the same rule in two places, code nobody uses.

## Reviewing a whole app or prototype

Use it the way its person would, before reading the code. With realistic values, on a 375 px screen: add something, change it, delete it, come back tomorrow (change the date), pay early, pay late, pay part. Most flaws people find later are found this way in ten minutes: a missing edit, a total that doesn't match the rows, a "late" that isn't, a screen that breaks with a long name. Then list every noun and verb in the request and point to where each works. Then go through `flaws.md`. Then read the code with the list above.

## Confirm before reporting

Every finding needs: the exact input or steps, what happens, what should happen, and the line. Trigger it by running it when you can. Then try to prove yourself wrong: is it already prevented by a caller, a type, the framework or the database?

- Triggered it: **confirmed**.
- Followed the code fully but couldn't run it: **likely**, and say why it wasn't run.
- Only looks suspicious: leave it out, or ask it as a question.

## Worked example

Suspicion: "`/api/report?id=` has no login check."

*Prove it:* call it without a session. It returns 200 with someone's report. *Try to disprove:* is there middleware? Yes, but its pattern is `/app/*`, which doesn't cover `/api`. Confirmed. *Twins?* The other API routes are also outside the pattern, so this is one cause with six places, not six findings.

> **1. Anyone can read any report (confirmed).** `GET /api/report?id=12` returns the data with no session. `middleware.ts:8` only matches `/app/*`, so all six API routes are open. Fix: match `/api/*` too, and check that the report belongs to the user, because a logged-in user could still read other people's.

## How to report

Worst first. One short paragraph each: what happens to a real person, how to see it, where, and the fix. Then what you checked and found fine, and what you did not check. Keep taste out of it, or mark it as optional.

## Before shipping

- The build works from a clean copy, and the tests pass. You saw it.
- No secret in the repo or its history, or in the browser bundle.
- The live link opens in a private window on a phone.
- Errors are general for users and detailed in the server log.
- Everything the README claims is true in the code.
- Sample data is labelled as sample.

# Planning: from a vague request to a plan

Two worked examples. Copy the way of thinking, not the answers.

## Example 1: a feature in an existing app

**Request:** "add reminders to my library app so people return books on time"

**First thoughts an average answer has:** reminders means notifications, so add a notifications table, a cron job, an email service, user settings for frequency, and a bell icon. Five new things, none of them questioned.

**Senior thinking:**

*What is the outcome?* Books come back on time. Notifications are one way. The librarian doesn't care about a bell icon.

*What do I need to see?* How loans are stored. Whether the app has contact details. Whether anything already runs on a schedule. I look: loans have `dueDate` and `returnedAt`. Members have an email. There is a daily backup job.

*What was I assuming?* That emails are valid. I check: the field is optional, and a third of members have none. That changes the design. Email alone can't be the whole answer, so the app itself must also show what is due.

*What is the hard part?* Sending each reminder **once**. The job may run twice, crash halfway, or miss a day. Writing the email is easy.

*Two real options.*
A. Each run finds loans due in two days and emails them. Simple. But if the job misses a day, those people never hear. If it runs twice, they hear twice.
B. Record `remindedAt` on the loan. Each run takes loans due within two days, not returned, not yet reminded. A missed day repairs itself, and a second run finds nothing to do.

B, for one extra column. It makes the failure impossible instead of unlikely.

*Crash between sending and recording?* Then one person gets two emails. Recording first risks zero emails. Two is better than zero here. I choose send, then record, one loan at a time, and write that reason in the code.

*What will break next week?* A book renewed after its reminder: the due date moves but `remindedAt` stays set, so no second reminder. Renewing must clear it. I would have missed this without asking.

**The plan:**

> **Goal:** members hear about a book two days before it is due, once.
> **Hard part:** exactly one reminder when the job repeats, crashes or misses a day.
> **Decision:** a `remindedAt` column on loans. Runs inside the existing daily job, so there is nothing new to host.
> **Slice 1:** `loansNeedingReminder(loans, now)` as a plain function, with checks for returned, already reminded, overdue and missed-day cases.
> **Slice 2:** send and record in the daily job. Renewing clears `remindedAt`.
> **Slice 3:** a "due soon" line on the member's page, for the third who have no email.
> **Not doing:** per-user settings, SMS, a notification centre. Say if you want any.
> **To know:** if it crashes between sending and recording, one person can get a second email.

Notice: it is shorter than the average plan, and every line is about *this* app.

## Example 2: a new app from nothing

**Request:** "build me an app for my college fest, hackathon is in 5 hours"

*What is the outcome?* Two audiences: judges who see it for three minutes, and fest visitors in the story. The time limit is the real constraint, so the plan is mostly about what to leave out.

*What will be remembered?* One thing. I list what a fest has: schedule, stalls, crowds, registrations, lost friends. Everybody will build schedule plus registration. A live picture of which stall is crowded right now is something a visitor feels and a judge can see change on screen.

*Hard part?* Where the crowd data comes from. If that has no honest answer, the idea is decoration. Options: cameras (no), GPS (bad indoors), visitors tapping "long queue" (works today, gets better with people). Choose taps. One tap must be worth it, so tapping shows you the current waits.

*What can go wrong in the demo?* Empty app, no taps. So there must be labelled sample data and a way to make changes live from a second phone.

*Order by risk, not by layer:*

> **Hour 1:** tap on phone A changes the map on phone B. Ugly, real, deployed. *(If this fails there is still time to change the idea.)*
> **Hour 2:** the map screen looks right at phone size.
> **Hour 3:** waits fade as reports get old. This is the clever part, so explain it on screen.
> **Hour 4:** empty, offline and error states. Sample data behind a labelled switch.
> **Hour 5:** nothing new. Rehearse, README, fix what rehearsal breaks.
> **Cut:** login, admin panel, schedule, chat.

## Questions that improve any plan

- What is the smallest version that proves the idea is possible?
- What does this replace, and why would someone switch?
- If I had half the time, which half would I keep? Build that half first.
- Which decision is expensive to undo? Think longest there: data shape, public URLs, anything users save. Decide the rest quickly.
- What is the plan quietly assuming about people? ("They will fill this form every day." They won't.)

## Signs the plan is weak

- It would fit any project if you changed the nouns.
- The steps are layers (database, API, UI) instead of working slices.
- The hard part appears last, or not at all.
- It says "handle edge cases" without naming one.
- Nothing is marked as left out.

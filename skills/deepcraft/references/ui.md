# Screens: design with a reason

Generated screens look generic because every choice was the default, and every model has the same defaults. Taking the bad habits out is only half the work: a clean grey-white page in the system font is also a default. Work in this order: decide, give the app a face of its own, write it down as values, build with sample data, check with the tool and a screenshot.

## 1. Decide before you draw

Answer these in your plan, one line each:

1. **The one question** this screen answers. It gets the most size and the best position.
2. **The next action.** One main button. Others are quieter.
3. **Order of reading:** answer, reason, detail, settings.
4. **One idea that belongs to this subject** and would look odd in another app.
5. **What to remove.** If nobody would miss it, it goes.

### Worked example

**Request:** "make a dashboard for our hostel mess"

**Average result:** a sidebar, four stat cards in a row with icons, a purple gradient, a line chart, a table called "Recent Activity". It would suit any company on earth.

**Senior thinking:** the mess manager opens it at 10 in the morning, on a phone, about to tell the cook how much rice to make. So the screen answers **how many people will eat lunch today?** "**214** for lunch" goes at the top, large, with the reason under it: "38 fewer than last Tuesday, 2nd years have an exam". The main button is "Send to kitchen". Kilos to cook ("Rice 26 kg, dal 11 kg") beat a chart. One chart stays: predicted against actual this week, because trust comes from seeing it was right before. The colour comes from what a mess has (yellow dal, steel plates) and fills the band behind the number. Empty state: "Nobody has marked lunch yet. Usually they start by 9."

A big number is right when it **is** the answer, like 214 here. A row of big numbers in cards as decoration is the generic look.

### Layout comes from the question

| The screen's question | Layout that fits |
|---|---|
| How much or how many, right now? | One answer, large, with its reason under it; the breakdown as a short list below |
| Who or what needs action? | A list sorted by urgency, one action button on each row |
| Where does each thing stand? (seats, rooms, slots, flats) | A map in the real arrangement: a grid of floors, a day as rows of hours, a calendar |
| How did it change? | One chart, with the point that matters labelled in words |
| Compare items | A list or table with aligned numbers, not cards |
| How many of what, for whom? (papers by boy, boxes by size and day) | A cross table with totals at the edge |
| The same thing for everybody (who came today, who went on the trip, Saturday's wages) | One screen with a line for each person, filled in as it was last time, one tap to change a line, saved once. Never a form for each person (`picks` in `screen.js`) |
| Do one task | One short form, smart defaults, the main button in thumb reach |

Most apps have one main question per screen. Pick its row, and let the rest of the screen serve it.

## 2. Give it a face of its own

Clean is not enough: in a blind test, a tidy app with careful code was still said to look like "a generic template". Make these five choices before any code and write them as a comment at the top of the stylesheet. Each needs a reason from the subject.

**1. Five real things.** List five objects, documents, places, habits or signs from the subject's world. The other choices come from this list.

**2. The shape of the main view.** Pick the thing whose **shape fits the data** and build the main view in that shape: a parking lot as a grid of bays, a clinic queue as the token board ("Now seeing 27"), a bus pass that looks like the pass. It serves the question, never the other way round. Draw it properly: if it has ruled lines, columns or holes, they run through the whole view, not as a stripe on each row. Three or four things with a name and a button each (bays, rooms, machines) get the full width of a phone, one under the other: side by side their words touch the edges.

**3. A name and a mark.** The app has a name its owner would paint on the door, never "Class Register", "Dashboard" or "Tracker". Set it at the top in the display face, with a small SVG mark drawn from one of the five things. If the person gave a name, use it.

**4. Lettering.** Headings, the name and the big number get a display face; everything else stays in the system font. Choose it from how the subject really writes: a painted sign, a printed form, a timetable, a till receipt. The roll in step 5 gives you two rows to choose from, because models always take the narrow painted sign. These need no download:

| Feel | `font-family` |
|---|---|
| Painted sign, timetable, sport | `"Arial Narrow", "Avenir Next Condensed", "Roboto Condensed", sans-serif-condensed, sans-serif` at 700 |
| Printed book, school, law, old shop | `"Iowan Old Style", "Palatino Linotype", Palatino, "Noto Serif", serif` |
| Ledger, rubber stamp, newspaper (every model's favourite: only with a real reason) | `Rockwell, "Roboto Slab", "Noto Serif", Georgia, serif` at 700 |
| Modern shop, transport, technical | `"Century Gothic", "Avenir Next", Futura, "Noto Sans", sans-serif` at 600 |
| Friendly, children, food | `ui-rounded, "Arial Rounded MT Bold", Nunito, Quicksand, sans-serif` |
| Receipt, meter, token | `ui-monospace, Consolas, "Roboto Mono", monospace`, for numbers and codes only |

If the project may load fonts, one web font for the display face is fine; keep a stack from the table behind it.

**5. Colour with weight.** A colour that appears only on a button leaves the page grey. Choose a **lead** colour that fills one large area, flat, and a **spark**, clearly different from it, for the one thing to notice.

The first pair you think of is the one every model picks, and with that one forbidden, every model picks the same second one: six businesses in a row, from a gym to a homestay, came out in the same dark teal with a rust button. So the pair is rolled. **Run the script below before you write a colour**, find what in your five things has that colour, and use its values. Navy, maroon, dark green and dark teal are what it keeps you away from; the checker looks at the values, not the names. Purple, violet and plum are out whatever the reason. If the person has a colour of their own (a sign, a logo), theirs wins. So does the colour everyone already knows the thing by, when you can name it without thinking: a JCB is yellow, a post box is red. Then roll only for the spark and the rest; a JCB book in raspberry pink looks like someone else's app. Most trades have no such colour.

**Where the lead goes** decides the look even more than the colour does, and every model answers it the same way each time. So it is rolled, together with the colours, the lettering and the page. Run this once, before you write the stylesheet:

```
node "<skill folder>/scripts/pick.mjs" look.css
```

(`start.mjs` has done this already if you ran it.) It writes `look.css`: these values, and finished parts for what every app needs (the head with the answer, rows, tiles, forms in a dialog, chips, a ledger table, navigation, the laptop layout). The comment in it shows the HTML. Use those classes and load it before your own `style.css`: spacing, focus, touch sizes and contrast are already right in it, and hand-written ones are where test apps looked unfinished.

**What is left for you is what makes it this owner's app,** and look.css alone doesn't: the object from step 2 as the main thing under the answer (the yard with its stacks, the day as a row of hours, the slip he hands over), drawn in `style.css` with the same variables; the name and its mark; the words. A page that is only an answer and a list is the template again.

Keep what it gives you. If you can't run scripts, take the colours from the two things on your list that nobody would think of first, and divide today's day of the month by 5 and take the remainder: 0, the whole page is the lead with the list as a light sheet on it; 1, the main object itself is filled with it; 2, one solid block at the bottom holds the main action and the navigation; 3, only the answer, in very large figures without a box; 4, a band across the top, cut to a shape from the subject.

- The page background has the hue of the lead, never cream, plain grey or the pale mint that goes with everything. If the lead is brown, orange or yellow, its tint turns to cream, so take white.
- Colours for paid, late or full carry meaning, always beside a word. Keep them apart from lead and spark.

**Test it:** cover the name and change the words. If the screen would still suit another business, choose again.

### Write it down as values

`look.css` has them already: fill in the comment at its top, and use only its variables in your own `style.css`. Where you can't use it (a project with its own theme), write them yourself:

```css
/* Subject: …   Five things: …, …, …, …, …
   Shape: … because …   Lettering: … because …   Rolled pair: …   Lead: … because …   Spark: …   Where the lead goes: … */
:root {
  --lead: ; --on-lead: ; --spark: ; --on-spark: ;      /* from the subject */
  --bg: ; --surface: ; --text: ; --muted: ; --line: ;  /* tinted towards the lead */
  --good: ; --late: ;                                  /* only if the data has states */
  --display: ; --body: system-ui, sans-serif;
  /* 5 sizes: smallest 13px or more, body 16px, the answer at least 2.5 times body */
  /* spacing scale in steps of 4px; one radius that suits the subject (0 for a printed form, large for a toy shop) */
}
```

- Text needs a contrast of 4.5 to 1 or more on its background, also on the lead and the spark. White on a mid blue, green or orange usually fails; darken the colour.
- Size and weight make the order, not boxes. More space around a group than inside it. At most one soft shadow. A dark theme gets its own set under the same names.

### The first screen of a phone

- The first screen names people and things, not only counts: "Ramesh, 12 days late, ₹2,832 · Remind" instead of "1 late, ₹2,832".
- The name, the answer and the start of the main list all show without scrolling. Filters and dates take one line.
- Rows people scan and tap are 52 to 64 px high, so eight or more fit. Leave out text that repeats on every row, such as "Not marked".
- If something else needs attention today (money to chase, stock running out), show it under the answer in one line each, with its action.
- **A first screen that ends half way down has forgotten something.** Under the main list goes one short part for each other thing they asked to *see* (who owes most and since when, what is left of each kind, what this month earned), and each opens its own screen. A judge marked down a clean page that showed two sums and then nothing. **On a phone the first screen holds, in this order: what has to be done today, each with its button; who owes money, with the amount; the warnings (short, late, running out). Three or four lines each, the rest behind "all".** A wall of free kennels or a list of 25 workers above them was the judges' commonest complaint.
- **The big number is one the person acts on.** "208 copies to fetch", "₹40,700 to collect", "3 boxes to pack today". "122 of 124 half-days free" is large and says nothing.
- **One button on a row: the next step** ("Mark baked"). Edit, cancel, go back and message open when the row itself is tapped. One test app put five buttons on every order, so two orders filled the screen.
- Three to five screens: a bar at the bottom, where the thumb is, each with an icon and a word, and a count where something waits.

### The first screen of a laptop

A receptionist has it open all day and looks at it between two sentences. It is not the phone screen made wider: every judge preferred a plainer app that showed the whole day at once over ours, which showed half the morning in large boxes.

- **The whole day fits without scrolling**, or nearly: what is being compared side by side (therapists, rooms, lorries), morning and evening together, in rows of 32 to 44 px. Two short lines for each booking, one button for the next step, the rest behind a click on it.
- **What needs attention stays beside it**, in a narrow column that is always there: who owes, what is running out, each with its action.
- Name, navigation, date and main button share one line. The lead colour fills that line or the side column, not the whole page.
- Escape closes a dialog, Enter saves it, and the first field has the cursor.

## 3. Never do these

These are the marks of a generated screen. If one appears, replace it with something from the subject.

**Colour and surface**
- Purple, violet or blue-to-purple gradients; gradient text; gradient backgrounds on cards or headers.
- Neon cyan or acid green on near-black, unless the subject really is that.
- Glass blur panels, glowing shadows, a decorative background grid or blobs.
- More than a lead and a spark. Red and green only for real meaning, with a word beside them.
- A page that is all white and grey with one coloured button.

**Layout**
- Three or four identical cards in a row, each with an icon, a big number and a label.
- Cards inside cards. Everything in boxes. Everything centred.
- A coloured stripe down one side of a row or rounded box. A margin that belongs to the subject is one line through the whole view.
- The same radius and shadow on every element.

**Type and words**
- A small all-caps label above every heading, or all-caps labels in general.
- One word of a headline in a different colour.
- Emoji or symbols such as ✓ ★ → standing in for icons. Use real SVG icons or none.
- "Good evening, Sir", "Welcome back", "Recent activity", "No data available", "Submit". Say what it is and what happens: "Nobody has booked yet", "Book table".
- Numbers 01, 02, 03 on things that aren't steps.

**Motion**
- Every section sliding up on load, bouncing, or motion over 300 ms. Motion shows what changed, and respects reduced motion.

## 4. Craft rules

- **Phone first:** 375 px wide, no sideways scroll, touch targets at least 44 px (on a phone), inputs at 16 px or more so phones don't zoom.
- **Lines of text** up to about 70 characters.
- **Layout follows content:** a list beats cards when people compare. A table of things with many facts becomes rows on a phone, not a sideways scroll. **Counts that run two ways stay a table:** papers by delivery boy, sizes by day, rooms by half day, up to about five columns with one or two short words on top, and the totals at the edge (`.cross` in `look.css`). Judges preferred that table to ours, which said the same in sentences: "Sakal 4, Pudhari 2, Lokmat 1".
- **Access:** real buttons, links and labels. Visible keyboard focus. Contrast as above.
- **Every state:** loading that keeps the layout still, empty with a next step, an error that says what to do, one item, very many items, very long names.
- **Feels finished:** fewer things, each done well.

## 5. Open on believable sample data

A first-time user should see the idea working in one second. On first open, load a believable month of this person's life: local names, local currency, a mix of states (paid, late, ahead, a very long name), and as many rows as they said (40 farmers means 40: with 15 you won't notice that the list needs a search), with one quiet line, "Sample book, all invented · Clear", at the end of the page (`.sample`): at the top it was the first thing people saw in every test app. Clearing leaves an empty state that says what to do first. Sample data lives in one place, apart from the logic (how: `flaws.md`, section 4). Never open on an empty form or a grid of zeros.

## 6. Details a careful person adds

- Numbers as people read them: `n.toLocaleString("en-IN")` gives ₹1,25,000 in India; use the person's locale.
- Dates as people say them: "Today", "Fri 12 Dec", "3 days late".
- "Add" next to a day, a person or a room fills that in already: one test app put a cake added under Tomorrow on today.
- `inputmode="numeric"` for amounts, today as the default date otherwise, the last choice remembered.
- Undo for 5 seconds instead of "Are you sure?" or `alert()`; after an action, show the result in place.
- Share where people share: `navigator.share`, or a WhatsApp link `https://wa.me/?text=` with the message already written.

## 7. Check it with a tool, then with your eyes

A message starting "deepcraft check found" after you save means a hook ran the checker: fix what it lists. Otherwise run it yourself: `node <skill folder>/scripts/ui-check.mjs index.html app.js`. It finds the marks in section 3, low contrast and dead buttons, with line numbers. Fix the way something is drawn, not the idea behind it: a flagged stripe or cream page is a reason to draw the subject better, not to go back to plain grey. Run it again once, and report what is left. If it can't run, say so and search your code for `gradient`, `uppercase`, emoji and hex codes outside `:root`.

Then look. Keep browser profiles and throwaway test scripts in the system's temp folder, never in the project (one build left 116 MB behind). `walk.mjs` puts its pictures in `.shots` beside the page, which git ignores; delete that folder when you are done. Take a screenshot with the sample data at phone and laptop width: `node <skill folder>/scripts/walk.mjs index.html "shot phone" "wide" "shot laptop"` prints where the pictures are. Open them if you can see images, and answer in writing:

1. Where does the eye land first? It should be the answer to the screen's question.
2. Cover the name: would this screen suit another business? If yes, go back to section 2; name, lettering, colour or shape is still a default.
3. Can you see the lead colour and the display face at arm's length? Any mark from section 3?
4. Boxes inside boxes, labels touching fields, uneven gaps, cut-off text, a big empty area?

Fix what you find, take one more screenshot, and stop. If you can't see it, say the look has not been checked.

Get one complete, working version first, then improve it once. Endless polishing of a half-finished page helps nobody.

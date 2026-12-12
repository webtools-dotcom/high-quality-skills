# Screens: design with a reason

Generated screens look generic because every choice was the default. A good screen looks like it was made for one job.

## Worked example

**Request:** "make a dashboard for our hostel mess"

**Average result:** a sidebar, four stat cards in a row with icons, a purple gradient, a line chart, a table called "Recent Activity". It would suit any company on earth.

**Senior thinking:**

*Who opens this, when, holding what?* The mess manager, at 10 in the morning, on a phone, about to tell the cook how much rice to make. So the screen answers one question: **how many people will eat lunch today?**

*That answer is the screen.* "**214** for lunch" goes at the top, large. Under it, the reason: "38 fewer than last Tuesday, 2nd years have an exam". Everything else is smaller.

*What do they do next?* Tell the cook. So the main button is "Send to kitchen", not "Export".

*What shows the subject?* Meals are plates and quantities. Showing kilos to cook ("Rice 26 kg, dal 11 kg") is more useful than a chart, and no other dashboard has it. One chart stays: this week's predicted against actual, because trust in the number comes from seeing it was right before.

*Look.* It should come from the subject, so I list what a mess actually has: steel plates, yellow dal, a notice board by the door. One of those gives the accent, and it is used only for the number and the button. Another subject would give a completely different look. If two different apps come out with the same background and accent, I copied a habit instead of choosing.

*The other states.* No bookings yet: "Nobody has marked lunch yet. Usually they start by 9." Loading keeps the layout still. Offline shows the last number and when it was true.

## Decisions to make on purpose

1. **The one question** this screen answers. It gets the most size and the best position.
2. **The next action.** One main button. Others are quieter.
3. **Order of reading:** answer, reason, detail, settings.
4. **One idea that belongs to this subject** and would look odd in another app.
5. **What to remove.** If nobody would miss it, it goes.

## Make it feel finished

Focused is not the same as bare. A person should open the page and see the answer working straight away: their own data, or clearly labelled sample data with one click to clear it. Never open on an empty form. Then give the important parts weight: a confident heading, numbers set large in a good font, clear groups, careful spacing, small touches of depth. Fewer things, each done well, beats both a bare page and a crowded dashboard.

## Craft rules

- **Type:** one family, few sizes with clear jumps (for example 14, 16, 20, 32, 56). Weight and size make the order, not boxes. Text lines up to about 70 characters.
- **Space:** a fixed scale (4, 8, 12, 16, 24, 32, 48). Related things sit close, unrelated things far apart. More space around a group than inside it.
- **Colour:** neutrals plus one accent. The accent means "act here" or "this matters", and nothing else. Keep red and green for real meaning, with a word or icon beside them. Use named theme values, not scattered codes.
- **Layout:** let content decide. A list is better than cards when people compare. Don't put everything in boxes, and don't centre everything.
- **Motion:** only to show what changed or where something came from, under 300 ms. Respect reduced motion.
- **Words:** say what it is in the user's words. "Nobody has booked yet", not "No data available". Buttons say what happens: "Book table", not "Submit".
- **Phone first:** 375 px wide, no sideways scroll, touch targets at least 44 px, inputs at 16 px or more so phones don't zoom.
- **Access:** real buttons, links and labels. Visible keyboard focus. Text contrast of at least 4.5 to 1.
- **Every state:** loading, empty, error, one item, very many items, very long names.

## Signs it was generated

Purple to blue gradient. Three equal cards with icons. Emoji as icons. Everything rounded and shadowed the same. "Welcome back, John". Words like seamless and powerful. Fake numbers that never change. If you see one, replace it with something from the subject.

## Check it with your eyes

Open it and look, with real content in it, at 375 px and at laptop width, in light and dark if both exist. Look for boxes inside boxes, labels touching the field above, uneven gaps and cut-off text, and fix them before adding anything. Squint: the most important thing should still stand out. Use the keyboard once. If you can't open it, reread the styles for those same faults and say the look has not been checked.

Get one complete, working version first, then improve it once. Endless polishing of a half-finished page helps nobody.

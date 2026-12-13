# Screens: design with a reason

Generated screens look generic because every choice was the default, and every model has the same defaults. A good screen looks like it was made for one job. Work in this order: decide, write the design down as values, build, then check with a tool.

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

**Senior thinking:** the mess manager opens it at 10 in the morning, on a phone, about to tell the cook how much rice to make. So the screen answers **how many people will eat lunch today?** "**214** for lunch" goes at the top, large, with the reason under it: "38 fewer than last Tuesday, 2nd years have an exam". The main button is "Send to kitchen". Kilos to cook ("Rice 26 kg, dal 11 kg") beat a chart. One chart stays: predicted against actual this week, because trust comes from seeing it was right before. The accent comes from what a mess has (yellow dal, steel plates) and is used only for the number and the button. Empty state: "Nobody has marked lunch yet. Usually they start by 9."

A big number is right when it **is** the answer, like 214 here. A row of big numbers in cards as decoration is the generic look.

## 2. Write the design down as values

Before any component, put the design at the top of the stylesheet as CSS variables (or in the theme file the project already has), and use only these afterwards. A colour or size that isn't a variable is a mistake you can search for.

```css
:root {
  /* Subject: a hostel mess. Accent from yellow dal, used only for the answer and the main button. */
  --bg: #fbfaf7; --surface: #ffffff; --text: #1d1b16; --muted: #6b665c; --line: #e6e2d9;
  --accent: #9a6416; --accent-text: #ffffff;
  --font: system-ui, sans-serif;
  --step--1: 14px; --step-0: 16px; --step-1: 20px; --step-2: 28px; --step-3: 48px;
  --space-1: 4px; --space-2: 8px; --space-3: 12px; --space-4: 16px; --space-5: 24px; --space-6: 32px; --space-7: 48px;
  --radius: 8px;
}
```

This example is for one subject. Don't reuse its colours: choose new ones from yours.

- **4 to 6 colours**: background, surface, text, muted text, a line colour, one accent. Pick the accent from the subject and write the reason in a comment. A dark theme gets its own set under the same names.
- Text on background and text on the accent need a contrast of 4.5 to 1 or more. White on a mid blue, green or orange usually fails; darken the colour.
- **Type:** one family, four or five sizes with clear jumps. Size and weight make the order, not boxes.
- **Space:** only steps of the scale. More space around a group than inside it.
- **One radius**, and at most one soft shadow.

## 3. Never do these

These are the marks of a generated screen. If one appears, replace it with something from the subject.

**Colour and surface**
- Purple, violet or blue-to-purple gradients; gradient text; gradient backgrounds on cards or headers.
- Neon cyan or acid green on near-black, unless the subject really is that.
- Glass blur panels, glowing shadows, a decorative background grid or blobs.
- Two or more accent colours. Red and green only for real meaning, with a word beside them.

**Layout**
- Three or four identical cards in a row, each with an icon, a big number and a label.
- Cards inside cards. Everything in boxes. Everything centred.
- A coloured stripe down one side of a rounded box.
- The same radius and shadow on every element.

**Type and words**
- A small all-caps label above every heading, or all-caps labels in general.
- One word of a headline in a different colour.
- Emoji or symbols such as ✓ ★ → standing in for icons. Use real SVG icons or none.
- "Welcome back", "Recent activity", "No data available", "Submit". Say what it is and what happens: "Nobody has booked yet", "Book table".
- Numbers 01, 02, 03 on things that aren't steps.

**Motion**
- Every section sliding up on load, bouncing, or motion over 300 ms. Motion shows what changed, and respects reduced motion.

## 4. Craft rules

- **Phone first:** 375 px wide, no sideways scroll, touch targets at least 44 px, inputs at 16 px or more so phones don't zoom.
- **Lines of text** up to about 70 characters.
- **Layout follows content:** a list beats cards when people compare. A table on a phone becomes rows, not a sideways scroll.
- **Access:** real buttons, links and labels. Visible keyboard focus. Contrast as above.
- **Every state:** loading that keeps the layout still, empty with a next step, an error that says what to do, one item, very many items, very long names.
- **Feels finished:** open on real or clearly labelled sample data, never on an empty form. Fewer things, each done well.

## 5. Check it with a tool, then with your eyes

If you can run commands and `npx` works, run the free checker on the files you made:

```
npx impeccable detect index.html
```

It finds gradients, AI colours, side stripes, low contrast and more, with line numbers, without any AI model. Fix every finding, run it again, and stop after two rounds. Report what it found and what is left. If it can't run, say so, and search your own code for the marks in section 3 (`gradient`, `uppercase`, emoji, hex codes outside `:root`).

Then look: open it with real content at 375 px and at laptop width, in light and dark if both exist. Look for boxes inside boxes, labels touching the field above, uneven gaps and cut-off text. Squint: the answer should still stand out. Use the keyboard once. If you can't open it, say the look has not been checked.

Get one complete, working version first, then improve it once. Endless polishing of a half-finished page helps nobody.

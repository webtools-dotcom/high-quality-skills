#!/usr/bin/env node
// Rolls the design choices that every model otherwise makes the same way. Run it once per app:
//
//   node pick.mjs look.css
//
// It writes the roll as a stylesheet: this app's values and the shared part from assets/look.css (lists, buttons, dialogs,
// navigation, laptop layout). Without a file name it only prints the roll.
//
// Asked to choose, or to count letters in a name it chose itself, one model put the colour in a
// bottom bar in four apps out of four, with the same narrow lettering on a pale blue or mint page.
// Colour is rolled too: told which pairs to avoid, it gave six businesses in a row the same dark teal with rust.
// One pair, not a choice of two: offered burnt orange and anything else, it took burnt orange five times out of five.

import { existsSync, readFileSync, writeFileSync } from "node:fs";

const PLACES = [
  "The whole page is the lead colour; the content lies on it as one light sheet.",
  "The main object itself (the slip, the board, the page of the register) is filled with the lead, on a light page.",
  "The bottom: the main action and the navigation sit in one solid block of the lead, in thumb reach; the top stays light.",
  "The answer alone: very large figures in the lead colour straight on the page, no box or band behind them. The navigation stays light.",
  "A band across the top, cut to a shape from the subject (say which object it comes from), never a plain rectangle and never a row of scallops, which five apps in a row had. The navigation stays light.",
];
const LETTERING = ["Painted sign, timetable, sport", "Printed book, school, law, old shop", "Modern shop, transport, technical", "Friendly, children, food", "The system font, very large and very bold (800 or more)"];
const PAGES = [
  "White or almost white, with clear lines in a tint of the lead.",
  "A pale tint with the same hue as the lead (about 95% light).",
  "A tint you can clearly see, with the same hue as the lead (about 88% light), and white sheets on it.",
];

// name, hue from and to, saturation, lightness (0 = as light as white text allows), sparks that stand apart from it
const COLOURS = {
  tomato: ["tomato red", 6, 12, 0.72, 0, ["cobalt", "leaf", "ink"]],
  copper: ["burnt orange", 18, 24, 0.8, 0, ["cobalt", "leaf", "ink"]],
  raspberry: ["raspberry", 332, 338, 0.68, 0, ["leaf", "marigold", "cobalt"]],
  leaf: ["leaf green", 128, 142, 0.5, 0, ["raspberry", "marigold"]],
  moss: ["moss", 72, 84, 0.5, 0, ["cobalt", "raspberry", "ink"]],
  cobalt: ["bright cobalt", 220, 228, 0.72, 0, ["marigold", "lime", "raspberry"]],
  ink: ["ink black", 20, 40, 0.08, 0.12, ["tomato", "marigold", "lime", "sky"]],
  marigold: ["marigold, with dark text", 38, 44, 0.92, 0.58, ["raspberry", "cobalt", "tomato"]],
  lime: ["lime, with dark text", 72, 82, 0.65, 0.6, ["raspberry", "ink"]],
  coral: ["coral, with dark text", 8, 14, 0.85, 0.7, ["leaf", "ink"]],
  sky: ["sky blue, with dark text", 198, 206, 0.75, 0.72, ["tomato", "raspberry"]],
  rose: ["rose pink, with dark text", 342, 350, 0.75, 0.82, ["leaf", "ink", "cobalt"]],
};
const DARK = "#1a1816";
const toHex = (h, s, l) => "#" + [0, 8, 4].map((n) => { const k = (n + h / 30) % 12; return Math.round(255 * (l - s * Math.min(l, 1 - l) * Math.max(-1, Math.min(k - 3, 9 - k, 1)))).toString(16).padStart(2, "0"); }).join("");
const light = (hex) => hex.match(/\w\w/g).map((c) => parseInt(c, 16) / 255).map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)).reduce((a, c, i) => a + c * [0.2126, 0.7152, 0.0722][i], 0);
export const contrast = (a, b) => { const [x, y] = [light(a), light(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
function shade(key, random) {
  const [name, from, to, s, fixed] = COLOURS[key], h = from + random() * (to - from);
  let l = fixed || 0.6;
  while (!fixed && contrast(toHex(h, s, l), "#ffffff") < 5.2) l -= 0.01;
  const hex = toHex(h, s, l);
  return { name, hex, on: contrast(hex, "#ffffff") >= 4.5 ? "#ffffff" : DARK };
}

export function pick(random = Math.random) {
  const one = (list) => list[Math.floor(random() * list.length)];
  const place = one(PLACES), first = one(LETTERING);
  const keys = Object.keys(COLOURS).filter((k) => place !== PLACES[3] || !(COLOURS[k][4] > 0.5)); // pale figures on a light page can't be read
  const key = one(keys);
  return { place, lettering: [first, one(LETTERING.filter((l) => l !== first))], page: one(PAGES), lead: shade(key, random), spark: shade(one(COLOURS[key][5]), random) };
}

// ---- the roll as a stylesheet: values for this app, the shared part from assets/look.css, and where the lead goes ----
const FACES = [
  ['"Arial Narrow", "Avenir Next Condensed", "Roboto Condensed", sans-serif-condensed, sans-serif', 700],
  ['"Iowan Old Style", "Palatino Linotype", Palatino, "Noto Serif", serif', 700],
  ['"Century Gothic", "Avenir Next", Futura, "Noto Sans", sans-serif', 700],
  ['ui-rounded, "Arial Rounded MT Bold", Nunito, Quicksand, sans-serif', 700],
  ['system-ui, sans-serif', 850],
];
const hueOf = (hex) => { const [r, g, b] = hex.match(/\w\w/g).map((c) => parseInt(c, 16)), max = Math.max(r, g, b), d = max - Math.min(r, g, b); return !d ? 0 : 60 * (max === r ? ((g - b) / d + 6) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4); };
const CUTS = [
  "clip-path: polygon(0 0, 100% 0, 100% calc(100% - 28px), 0 100%); padding-bottom: 28px;",
  "border-radius: 0 0 50% 50% / 0 0 32px 32px; padding-bottom: 16px;",
  "border-radius: 0 0 36px 0;",
  "clip-path: polygon(0 0, 100% 0, 100% 100%, calc(50% + 18px) 100%, 50% calc(100% - 14px), calc(50% - 18px) 100%, 0 100%); padding-bottom: 14px;",
];
export function stylesheet(p, base, random = Math.random) {
  const place = PLACES.indexOf(p.place), page = PAGES.indexOf(p.page), h = hueOf(p.lead.hex), faded = p.lead.name === "ink black";
  const warm = h >= 14 && h <= 75, tone = (s, l) => toHex(h, faded ? s * 0.2 : s, l); // a warm tint turns to cream, so those pages are white
  const bg = warm || page === 0 ? "#ffffff" : page === 1 ? tone(0.5, 0.965) : tone(0.45, 0.91);
  // The lead as a colour for words: darker until it reads on the page and on the tint of a button.
  const tint = tone(warm ? 0.6 : 0.5, bg !== "#ffffff" && page === 2 ? 0.83 : 0.92); let l = 0.5, link = p.lead.hex;
  while (contrast(link, tint) < 4.8 || contrast(link, bg) < 4.8) link = tone(0.75, (l -= 0.01));
  const [one, two] = p.lettering.map((x) => FACES[LETTERING.indexOf(x)]);
  const round = [4, 10, 14, 26][Math.floor(random() * 4)], cut = CUTS[Math.floor(random() * CUTS.length)];
  const onLead = "background: var(--lead); color: var(--on-lead);";
  const inLead = (area) => `${area} { ${onLead} }
${area} small, ${area} h2 span { color: inherit; }
${area} button { background: color-mix(in srgb, var(--on-lead) 14%, var(--lead)); color: var(--on-lead); }
${area} button.quiet { background: none; }
${area} button.main { background: var(--on-lead); color: ${p.lead.on === "#ffffff" ? "var(--link)" : "#ffffff"}; }`;
  const where = [
    `html { background: var(--page); }
${inLead(".head")}
body { background: linear-gradient(var(--lead) 0 0) top / 100% 50dvh no-repeat var(--page); }
main { background: var(--page); border-radius: 24px 24px 0 0; padding-top: 28px; min-height: 60dvh; }
@media (min-width: 960px) { main { max-width: none; } }`,
    `/* Give class="object" to the main thing itself: the slip, the board, the page of the register. */
${inLead(".object")}
.object { padding: 20px; border-radius: calc(var(--round) + 6px); }
.object .tile { background: color-mix(in srgb, var(--on-lead) 10%, var(--lead)); color: var(--on-lead); box-shadow: none; }
.object .tile.busy { background: var(--on-lead); color: ${p.lead.on === "#ffffff" ? "var(--link)" : "#ffffff"}; }
.object .rows > li { border-color: color-mix(in srgb, var(--on-lead) 25%, var(--lead)); }
.object .rows > li::after { background: var(--on-lead) !important; }`,
    `.tabs { ${onLead} border-color: transparent; }
.tabs button { color: inherit; }
.tabs button[aria-current] { color: inherit; background: color-mix(in srgb, var(--on-lead) 18%, var(--lead)); }`,
    `.big { color: var(--link); font-size: clamp(64px, 23vw, 112px); }
@media (min-width: 960px) { .big { font-size: 104px; } }`,
    `${inLead(".head")}
.head { ${cut} }`,
  ][place];
  return `/* Rolled for this app by pick.mjs. Load it before your own style.css and change values here, in :root.
   Subject: …   Five things: …   The main view has the shape of: …
   Where the lead goes: ${p.place} */
:root {
  --lead: ${p.lead.hex}; --on-lead: ${p.lead.on}; /* ${p.lead.name} */
  --spark: ${p.spark.hex}; --on-spark: ${p.spark.on}; /* ${p.spark.name}: for the one thing to notice, never for every button */
  --page: ${bg}; --sheet: #ffffff; --field: #ffffff;
  --text: ${tone(0.25, 0.12)}; --muted: ${tone(0.12, 0.36)}; --line: ${tone(0.25, 0.86)}; --edge: ${tone(0.14, 0.55)};
  --tint: ${tint}; --link: ${link}; /* the lead for quiet buttons and for words */
  --good: #1c6b34; --good-tint: #ddf3e2; --late: #a82314; --late-tint: #fde4df; /* only for states, with a word */
  --display: ${one[0]}; --display-weight: ${one[1]};
  /* if this suits the subject better: --display: ${two[0]}; --display-weight: ${two[1]}; */
  --body: system-ui, -apple-system, "Segoe UI", Roboto, sans-serif;
  --round: ${round}px;
}

${base.trim()}

/* ---- where the lead goes ---- */
${where}
`;
}

if (/pick\.mjs$/.test(process.argv[1] ?? "")) {
  const rolled = pick(), { place, lettering, page, lead, spark } = rolled;
  const out = process.argv[2];
  if (out && existsSync(out)) { console.log(`${out} is already there. Change its values instead of rolling again.`); process.exit(1); }
  if (out) writeFileSync(out, stylesheet(rolled, readFileSync(new URL("../assets/look.css", import.meta.url), "utf8").replaceAll("\r", "")));
  const colour = `lead ${lead.name} (--lead: ${lead.hex}; --on-lead: ${lead.on}) with spark ${spark.name} (--spark: ${spark.hex}; --on-spark: ${spark.on})`;
  console.log(`${out ? `Wrote ${out}. Load it before your own style.css; the comment inside shows the HTML for its classes. Fill in the comment at its top.\n` : ""}Rolled for this app. Keep it; don't roll again for a nicer one.
Where the lead goes: ${place}
Lettering: the better one for this subject of: "${lettering[0]}" or "${lettering[1]}".
Page: ${page}
Colour: ${colour}
  You may move a shade a little. Moving it to teal, navy, maroon or dark green is not a little.
  A lead with dark text is for filled areas; words and figures on the page itself stay in the dark text colour.
If the person asked for something else, or one of these makes the app hard to use, change that one and say why.`);
}

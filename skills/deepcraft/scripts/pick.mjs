#!/usr/bin/env node
// Rolls the design choices that every model otherwise makes the same way. Run it once per app:
//
//   node pick.mjs
//
// Asked to choose, or to count letters in a name it chose itself, one model put the colour in a
// bottom bar in four apps out of four, with the same narrow lettering on a pale blue or mint page.
// Colour is rolled too: told which pairs to avoid, it gave six businesses in a row the same dark teal with rust.
// One pair, not a choice of two: offered burnt orange and anything else, it took burnt orange five times out of five.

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

if (/pick\.mjs$/.test(process.argv[1] ?? "")) {
  const { place, lettering, page, lead, spark } = pick();
  const colour = `lead ${lead.name} (--lead: ${lead.hex}; --on-lead: ${lead.on}) with spark ${spark.name} (--spark: ${spark.hex}; --on-spark: ${spark.on})`;
  console.log(`Rolled for this app. Keep it and write it in the stylesheet's comment; don't roll again for a nicer one.
Where the lead goes: ${place}
Lettering: the better one for this subject of: "${lettering[0]}" or "${lettering[1]}".
Page: ${page}
Colour: ${colour}
  You may move a shade a little. Moving it to teal, navy, maroon or dark green is not a little.
  A lead with dark text is for filled areas; words and figures on the page itself stay in the dark text colour.
If the person asked for something else, or one of these makes the app hard to use, change that one and say why.`);
}

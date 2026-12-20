#!/usr/bin/env node
// Rolls the design choices that every model otherwise makes the same way. Run it once per app:
//
//   node pick.mjs
//
// Asked to choose, or to count letters in a name it chose itself, one model put the colour in a
// bottom bar in four apps out of four, with the same narrow lettering on a pale blue or mint page.

const PLACES = [
  "The whole page is the lead colour; the content lies on it as one light sheet.",
  "The main object itself (the slip, the board, the page of the register) is filled with the lead, on a light page.",
  "The bottom: the main action and the navigation sit in one solid block of the lead, in thumb reach; the top stays light.",
  "The answer alone: very large figures in the lead colour straight on the page, no box or band behind them. The navigation stays light.",
  "A band across the top, cut to a shape from the subject (a scalloped awning, a torn edge, a tab), never a plain rectangle. The navigation stays light.",
];
const LETTERING = ["Painted sign, timetable, sport", "Printed book, school, law, old shop", "Modern shop, transport, technical", "Friendly, children, food", "The system font, very large and very bold (800 or more)"];
const PAGES = [
  "White or almost white, with clear lines in a tint of the lead.",
  "A pale tint with the same hue as the lead (about 95% light).",
  "A tint you can clearly see, with the same hue as the lead (about 88% light), and white sheets on it.",
];

export function pick(random = Math.random) {
  const one = (list) => list[Math.floor(random() * list.length)];
  const first = one(LETTERING);
  return { place: one(PLACES), lettering: [first, one(LETTERING.filter((l) => l !== first))], page: one(PAGES) };
}

if (/pick\.mjs$/.test(process.argv[1] ?? "")) {
  const { place, lettering, page } = pick();
  console.log(`Rolled for this app. Keep it and write it in the stylesheet's comment; don't roll again for a nicer one.
Where the lead goes: ${place}
Lettering: the better one for this subject of: "${lettering[0]}" or "${lettering[1]}".
Page: ${page}
If the person asked for something else, or one of these makes the app hard to use, change that one and say why.`);
}

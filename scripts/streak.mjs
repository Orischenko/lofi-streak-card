// Builds assets/streak.svg: the lofi artwork with your current commit streak lit up in the
// windows of the skyscraper. Private contributions are included when the token belongs to the
// profile owner. No dependencies.
import { readFile, writeFile } from "node:fs/promises";

const token = process.env.GH_TOKEN;
if (!token) {
  console.error("GH_TOKEN is not set");
  process.exit(1);
}

// ---- data --------------------------------------------------------------
const query = `{
  viewer {
    login
    contributionsCollection {
      contributionCalendar {
        weeks { contributionDays { date contributionCount } }
      }
    }
  }
}`;

const res = await fetch("https://api.github.com/graphql", {
  method: "POST",
  headers: { Authorization: `bearer ${token}`, "Content-Type": "application/json" },
  body: JSON.stringify({ query }),
});
const json = await res.json();
if (!res.ok || json.errors) {
  console.error(JSON.stringify(json.errors ?? json, null, 2));
  process.exit(1);
}

const { login } = json.data.viewer;
const days = json.data.viewer.contributionsCollection.contributionCalendar.weeks.flatMap((w) => w.contributionDays);

// ---- streaks -------------------------------------------------------------
let longest = 0;
let run = 0;
for (const d of days) {
  run = d.contributionCount > 0 ? run + 1 : 0;
  longest = Math.max(longest, run);
}

// Today without contributions does not break the streak until the day is over.
let i = days.length - 1;
if (i >= 0 && days[i].contributionCount === 0) i--;
let current = 0;
while (i >= 0 && days[i].contributionCount > 0) {
  current++;
  i--;
}

// ---- facade --------------------------------------------------------------
// The artwork paints a 9x7 grid of windows on the skyscraper, in perspective. The windows
// that spell the streak in a 3x5 pixel font light up. tl/tr/br/bl are the outer corners
// of the window grid on the 1692x442 card.
const GRID = { tl: [1324.8, 106.7], tr: [1569.8, 70.6], br: [1569.8, 280.0], bl: [1324.8, 281.0], cols: 9, rows: 7 };
const DIGITS = {
  0: ["111", "101", "101", "101", "111"], 1: ["010", "110", "010", "010", "111"],
  2: ["111", "001", "111", "100", "111"], 3: ["111", "001", "111", "001", "111"],
  4: ["101", "101", "111", "001", "001"], 5: ["111", "100", "111", "001", "111"],
  6: ["111", "100", "111", "101", "111"], 7: ["111", "001", "001", "010", "010"],
  8: ["111", "101", "111", "101", "111"], 9: ["111", "101", "111", "001", "111"],
};

// Maps (u, v) in the unit square onto the facade with a perspective transform, so windows
// further right come out wider, as they are painted.
const facade = (() => {
  const [[x0, y0], [x1, y1], [x2, y2], [x3, y3]] = [GRID.tl, GRID.tr, GRID.br, GRID.bl];
  const dx1 = x1 - x2, dx2 = x3 - x2, dx3 = x0 - x1 + x2 - x3;
  const dy1 = y1 - y2, dy2 = y3 - y2, dy3 = y0 - y1 + y2 - y3;
  const den = dx1 * dy2 - dx2 * dy1;
  const g = (dx3 * dy2 - dx2 * dy3) / den, h = (dx1 * dy3 - dx3 * dy1) / den;
  const a = x1 - x0 + g * x1, b = x3 - x0 + h * x3, d = y1 - y0 + g * y1, e = y3 - y0 + h * y3;
  return (u, v) => {
    const w = g * u + h * v + 1;
    return [(a * u + b * v + x0) / w, (d * u + e * v + y0) / w];
  };
})();

const windowPath = (c, r) => {
  const inset = 0.1; // the dark frame around each painted window
  const corners = [[c + inset, r + inset], [c + 1 - inset, r + inset], [c + 1 - inset, r + 1 - inset], [c + inset, r + 1 - inset]];
  return "M" + corners.map(([u, v]) => facade(u / GRID.cols, v / GRID.rows).map((x) => x.toFixed(1)).join(" ")).join("L") + "Z";
};

const litWindows = (n) => {
  const text = String(Math.min(n, 999));
  // Digits are 3 windows wide with a dark column between them. Three digits fill all 9
  // columns, so they touch and alternate shades instead.
  const gap = text.length * 4 - 1 <= GRID.cols ? 1 : 0;
  const left = Math.floor((GRID.cols - (text.length * (3 + gap) - gap)) / 2);
  const shades = [[], []];
  [...text].forEach((ch, k) =>
    DIGITS[ch].forEach((row, r) =>
      [...row].forEach((on, c) => on === "1" && shades[gap ? 0 : k % 2].push(windowPath(left + k * (3 + gap) + c, r + 1)))));
  return shades;
};

// ---- light show ------------------------------------------------------------
// Every CYCLE seconds the number goes dark for a few seconds and the windows play a short
// show. README images run no scripts, so the randomness happens here: each hourly build
// picks an effect and its timing, and the next build picks again.
const CYCLE = 30, SHOW = 21, LENGTH = 7;
let seed = Math.floor(Date.now() / 36e5) % 2147483646 + 1;
const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const EFFECTS = {
  sparkle: () => rnd() * (LENGTH - 1.2),
  wave: (c, r) => (c / (GRID.cols - 1)) * (LENGTH - 2) + r * 0.04,
  rain: (c, r) => (r / (GRID.rows - 1)) * (LENGTH - 2) + rnd() * 0.6,
  diagonal: (c, r) => ((c + r) / (GRID.cols + GRID.rows - 2)) * (LENGTH - 2),
};
const effect = Object.keys(EFFECTS)[Math.floor(rnd() * 4)];
const show = [];
for (let r = 0; r < GRID.rows - 1; r++)
  for (let c = 0; c < GRID.cols; c++)
    show.push(`<path d="${windowPath(c, r)}" style="animation-delay:${(SHOW + EFFECTS[effect](c, r)).toFixed(2)}s"/>`);
const pct = (t) => `${((t / CYCLE) * 100).toFixed(2)}%`;

// ---- card ----------------------------------------------------------------
const [main, alt] = litWindows(current);
const art = (await readFile(new URL("../assets/art.jpg", import.meta.url))).toString("base64");
const title = `${login}: current streak ${current} days, longest ${longest} days`;

const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1692 442" width="846" height="221" role="img" aria-label="${title}">
<title>${title}</title>
<defs><filter id="glow" x="-10%" y="-10%" width="120%" height="120%"><feGaussianBlur stdDeviation="5"/></filter></defs>
<style>
#number{animation:number ${CYCLE}s infinite}
#show path{opacity:0;animation:pop ${CYCLE}s infinite}
@keyframes number{0%,${pct(SHOW - 0.4)}{opacity:1}${pct(SHOW)},${pct(SHOW + LENGTH + 0.3)}{opacity:0}${pct(SHOW + LENGTH + 1)},100%{opacity:1}}
@keyframes pop{0%{opacity:0}${pct(0.15)},${pct(0.9)}{opacity:1}${pct(1.3)},100%{opacity:0}}
@media (prefers-reduced-motion:reduce){#number,#show path{animation:none}}
</style>
<image width="1692" height="442" href="data:image/jpeg;base64,${art}"/>
<g stroke-linejoin="round" stroke-width="3">
<g id="number">
<path d="${main.join("") + alt.join("")}" fill="#4dff2e" stroke="#4dff2e" filter="url(#glow)" opacity=".85"/>
<path d="${main.join("")}" fill="#8dff6a" stroke="#8dff6a"/>
${alt.length ? `<path d="${alt.join("")}" fill="#c4ff9e" stroke="#c4ff9e"/>` : ""}
</g>
<g id="show" fill="#b8ff8f" stroke="#b8ff8f">${show.join("")}</g>
</g>
</svg>
`;

await writeFile(new URL("../assets/streak.svg", import.meta.url), svg);
console.log(`current ${current}, longest ${longest}, light show: ${effect}`);

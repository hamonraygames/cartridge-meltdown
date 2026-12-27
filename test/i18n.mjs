// Every sentence the game can show must exist in every language: node test/i18n.mjs [list]
import { readFileSync, readdirSync } from "node:fs";
import "./headless.mjs";

const at = (path) => new URL(`../${path}`, import.meta.url);
const config = await import("../src/config.js");
const { SLOTS, ITEMS, NEEDS } = await import("../src/wardrobe.js");
const { REGIONS } = await import("../src/regions.js");
const { LANGUAGES, keyOf } = await import("../src/i18n.js");

const { ERAS, GOALS, PERKS, PRIZES, WEAPONS, COMBOS, COSTUMES, DAILY_TWISTS, MEAL_WORDS } = config;
const texts = [
  "BEST 1", "WORLD 1", "ROUND 1", "SKIP: +1 FRUIT", "Album page done!", // put together in the code
  ...config.SHAPE_TIERS.slice(1).flatMap((shape) => [shape.name, shape.blast]),
  ...ERAS.flatMap((e) => [e.name, e.bossName]), ...GOALS.map((g) => g.text), ...PERKS.flatMap((p) => [p.name, p.hint]),
  ...PRIZES.flatMap((p) => [p.name, p.note]), ...config.ITEMS.map((i) => i.name), ...WEAPONS.map((w) => w.name), ...Object.values(COMBOS).map((c) => c.name),
  ...COSTUMES.flatMap((c) => [c.name, c.hint]), ...DAILY_TWISTS.map((d) => d.name), ...MEAL_WORDS, ...config.STYLE_RANKS.map((r) => r.name),
  ...REGIONS.flatMap((r) => [...r.costumes, ...(r.items || [])]).flatMap((k) => [k.name, k.hint]),
  ...config.STICKERS.flat().map(([, name]) => name), ...SLOTS.map((s) => s.name), ...ITEMS.map((i) => i.name), ...Object.values(NEEDS).map(([, text]) => text)
];
// Shouted words in the code: capitals only, and not the name of a state.
const SKIP = /^(TITLE|PLAYING|GAMEOVER|ENTER|HOLD|EXIT|SWOOP|SNAKE|LOOT|DASH|GAME|SHOWTIME|ATTACK|RECOVERY|NONE|SPACE|ZYX|ERA_SHIFT|OVERDRIVE_LOOP|SPAWN_\w+|LAST CORNER.*|[A-Z]|.*CAMP:.*|__.*)$/;
for (const file of ["Game.js", ...["systems", "ui", "render"].flatMap((d) => readdirSync(at(`src/${d}`)).filter((f) => f.endsWith(".js")).map((f) => `${d}/${f}`))]) {
  const code = readFileSync(at(`src/${file}`), "utf8").replace(/^\s*(\/\/|\/?\*).*$/gm, "").replace(/ \/\/ .*$/gm, "");
  for (const [, text] of code.matchAll(/"((?:[^"\\\n]|\\.)*)"/g)) if (/\p{Lu}/u.test(text) && !/\p{Ll}|[<>#$]/u.test(text) && !SKIP.test(text)) texts.push(text);
  for (const [, text] of code.matchAll(/\bt\("((?:[^"\\\n]|\\.)*)"/g)) texts.push(text);
}
for (const [, block] of readFileSync(at("src/systems/Funny.js"), "utf8").matchAll(/const REVIEWS = \[([^]*?)\n\];/g)) for (const [, text] of block.matchAll(/"([^"]+)"/g)) texts.push(text);
for (const [, block] of readFileSync(at("src/systems/Memes.js"), "utf8").matchAll(/const STORIES = \[([^]*?)\n\];/g)) for (const [, text] of block.matchAll(/"([^"]+)"/g)) texts.push(text);
for (const [, text, label] of readFileSync(at("index.html"), "utf8").matchAll(/data-t>([^<]+)<|aria-label="([^"]+)"/g)) texts.push(text || label);

const keys = [...new Set(texts.filter(Boolean).map(keyOf))];
if (process.argv[2] === "list") {
  console.log(keys.map((k, i) => `${i}|${k}`).join("\n"));
  process.exit(0);
}
let bad = 0;
for (const lang of Object.keys(LANGUAGES)) {
  if (lang === "en") continue;
  const { default: words } = await import(`../src/i18n/${lang}.js`);
  const missing = keys.filter((k) => !words[k] && !words[k.toUpperCase()]);
  const count = (text, sign) => text.split(sign).length;
  const broken = keys.filter((k) => words[k] && ["#", "{}"].some((sign) => count(k, sign) !== count(words[k], sign)));
  const unused = Object.keys(words).filter((k) => !keys.includes(k));
  bad += missing.length + broken.length;
  if (missing.length + broken.length + unused.length) console.log(lang, { missing, broken, unused });
}
console.log(bad ? `${bad} TEXTS TO FIX` : `${keys.length} texts in ${Object.keys(LANGUAGES).length} languages`);
process.exit(bad ? 1 : 0);

// Where you are changes what you meet first, never what you can meet, and nothing at all in the daily run: node test/regions.mjs
import assert from "node:assert";
import { tick } from "./headless.mjs";

const { Game } = await import("../src/Game.js");
const { REGIONS, homeRegion } = await import("../src/regions.js");
const zone = Intl.DateTimeFormat;
const device = (language, timeZone) => {
  Object.defineProperty(globalThis, "navigator", { value: { language }, configurable: true });
  Intl.DateTimeFormat = () => ({ resolvedOptions: () => ({ timeZone }) });
};
const homeOf = (id) => REGIONS.find((r) => r.costumes.some((c) => c.id === id));

for (const [language, timeZone, chosen, id] of [
  ["fa-IR", "Europe/Berlin", "en", "luti"], ["en-US", "Asia/Tehran", "en", "luti"], ["en-US", "Europe/Berlin", "fa", "luti"], ["fa", "America/Toronto", "fa", "luti"], ["de-DE", "Europe/Berlin", "ru", "dolls"],
  ["es-MX", "", "en", "pinata"], ["hi-IN", "", "en", "dhol"], ["zh-CN", "", "en", "dragon"], ["ja", "Asia/Tokyo", "ja", "samurai"], ["de-DE", "Europe/Berlin", "de", null]
]) {
  device(language, timeZone);
  assert.equal(homeRegion(chosen), id ? homeOf(id) : null, `${language} ${timeZone} ${chosen}`);
}

const kinds = REGIONS.flatMap((r) => [...r.costumes, ...(r.items || [])]);
const regional = kinds.filter((k) => !["samurai", "ninja", "cowboy", "viking", "chef", "lucky"].includes(k.id));
function drops(game, n) {
  const got = [];
  for (let i = 0; i < n; i++) {
    game.pickups.list.length = 0;
    game.state.player.tier = 4;
    if (i % 2) game.pickups.spawnCostume();
    else game.pickups.spawnItem();
    got.push(game.pickups.list[0].kind);
  }
  return got;
}

const daily = [];
for (const place of [["fa-IR", "Asia/Tehran"], ["de-DE", "Europe/Berlin"]]) {
  device(...place);
  const game = new Game({}, {});
  game.startRun();
  const got = drops(game, 3000);
  for (const k of regional) assert(got.includes(k), `everyone can get ${k.id}: ${place}`);
  game.startRun(true);
  assert.notEqual(game.director.seed, null);
  daily.push(drops(game, 400).map((k) => k.id).join());
  assert(!regional.some((k) => daily.at(-1).split(",").includes(k.id)), "nothing regional in the daily run");
}
assert.equal(daily[0], daily[1], "the daily run is the same everywhere");

device("fa-IR", "Asia/Tehran");
const game = new Game({}, {});
game.startRun();
const seen = drops(game, 2000).filter((k) => regional.includes(k));
const { costumes, items } = homeOf("luti");
assert(seen.filter((k) => [...costumes, ...items].includes(k)).length > seen.length * 0.6, "mostly things from home");
Intl.DateTimeFormat = zone;

// Every one of them survives a long, busy fight.
for (const kind of regional) {
  game.startRun();
  const s = game.state;
  for (let i = 0; i < 60 * 40; i++) {
    tick();
    s.player.invuln = Math.max(s.player.invuln, i % 300 ? 0.1 : 0);
    s.player.tier = 4;
    if (i % 900 === 200) game.pickups.takeItem(kind);
    if (i % 19 === 0) game.onTap();
    game.updateFrame(1 / 60);
  }
  assert(Number.isFinite(s.run.score) && s.player.props.length < 9, kind.id);
}
console.log(`${regional.length} regional power-ups, ${REGIONS.length} regions: fine`);
process.exit(0);

// The two doors after a boss must lead to different worlds, and in a daily run to the same pair for everyone: node test/doors.mjs
import "./headless.mjs";
const { ERAS, STAGES } = await import("../src/config.js");
const { Game } = await import("../src/Game.js");

const NEW = ERAS.map(({ id }) => id).slice(4);
const SAVES = { new: {}, old: { 0: 9, 1: 5, 2: 4, 3: 2 }, full: { 0: 9, 1: 3, 2: 3, 3: 3, 4: 3, ...Object.fromEntries(NEW.map((id) => [id, 3])) } };
let bad = 0, checked = 0;

// Walks through the doors of one run and returns what they offered.
function walk(worlds, seed, loading) {
  for (const id of NEW) ERAS[id].loading = loading;
  const game = new Game({}, {});
  const { state: s, director, pickups } = game;
  game.startRun();
  director.seed = seed;
  s.meta.data.worlds = { ...worlds };
  const offers = [];
  while (director.stage < STAGES - 2) {
    pickups.spawnDoors(true);
    const { top, bottom } = s.encounter.doors;
    offers.push(`${top.world} or ${bottom.world}`);
    checked++;
    if (top.world === bottom.world) bad++;
    pickups.enterWorld((seed ?? Math.floor(Math.random() * 2)) % 2 ? top.world : bottom.world);
  }
  return offers.join(", then ");
}

for (const [name, worlds] of Object.entries(SAVES)) for (const loading of [false, true]) {
  const seen = new Set(Array.from({ length: 2000 }, () => walk(worlds, null, loading)));
  console.log(`${name} save${loading ? ", new worlds not loaded" : ""}: ${seen.size} different routes offered`);
}
for (let day = 0; day < 1000; day++) {
  if (new Set(Object.values(SAVES).map((worlds) => walk(worlds, (20000 + day) * 10007, false))).size > 1) bad++;
}
console.log(bad ? `${bad} doors are wrong` : `all ${checked} pairs of doors are fine`);
process.exit(bad ? 1 : 0);

// The rules that keep it hard but fair: node test/fair.mjs
import assert from "node:assert";
import { tick } from "./headless.mjs";

const { Game } = await import("../src/Game.js");
const { STAGES, TOP_BOUND, BOTTOM_BOUND, SHAPE_TIERS } = await import("../src/config.js");
const { COLUMN, SWIM } = await import("../src/systems/Obstacles.js");
const FULL = SHAPE_TIERS.length - 1;
const STEP = 1 / 60;

function newGame(stage = 1) {
  const game = new Game({}, {});
  game.startRun();
  game.obstacles.reset();
  game.director.route.splice(0, 9, ...Array(stage).fill(0), 1);
  Object.assign(game.director, { graceTimer: 0, waveDelayTimer: 1e9 });
  return game;
}
function run(game, frames, each = () => {}) {
  for (let i = 0; i < frames; i++) {
    tick();
    each(i);
    game.updateFrame(STEP);
  }
}

// Follows every place the ship could be. As long as one is left, the course can be passed.
function passable({ columns, speed, hurtR, playerSpeed, wet }) {
  let states = new Map([["start", { y: 270, v: wet ? 0 : 1 }]]);
  const last = columns.at(-1).x + 200;
  for (let far = 0; far < last; far += speed * STEP) {
    const near = columns.filter((c) => Math.abs(c.x - far - 215) < COLUMN.wide + hurtR);
    const next = new Map();
    for (const { y, v } of states.values()) for (const tap of [false, true]) {
      const turned = wet ? (tap ? SWIM.stroke : Math.min(SWIM.fastest, v + SWIM.sink * STEP)) : tap ? -v : v;
      const to = Math.max(TOP_BOUND, Math.min(BOTTOM_BOUND, y + turned * (wet ? 1 : playerSpeed) * STEP));
      if (near.some((c) => Math.abs(to - c.gap) > c.half - hurtR)) continue;
      next.set(`${Math.round(to / 2)}|${wet ? Math.round(turned / 20) : turned}`, { y: to, v: turned });
    }
    states = next;
    if (!states.size) return false;
  }
  return true;
}
for (let stage = 0; stage < STAGES; stage++) for (const kind of ["dodge", "tide"]) for (let i = 0; i < 12; i++) {
  const game = newGame(stage);
  const { player: p, hazards, encounter } = game.state;
  Object.assign(p, { tier: FULL, comfort: 99 }); // as tight as it gets
  game.updateFrame(STEP);
  game.obstacles.start({ kind });
  game.obstacles.build(encounter.gauntlet);
  const course = { columns: hazards.columns, speed: encounter.gauntlet.speed, hurtR: p.hurtR, playerSpeed: game.director.playerSpeed, wet: kind === "tide" };
  assert(passable(course), `a ${kind} course in world ${stage + 1} cannot be passed`);
}

// The gun: hammering overheats it, 3.5 taps a second does not.
for (const [every, hot] of [[8, true], [17, false]]) {
  const game = newGame();
  let overheated = false;
  run(game, 900, (i) => {
    game.state.player.invuln = 1;
    if (i % every === 0) game.onTap();
    overheated ||= game.state.player.overheat > 0;
  });
  assert.equal(overheated, hot, `a tap every ${every} frames`);
}

// Whoever stays on one spot is chased off it. Whoever flies about is not.
for (const [every, chased] of [[8, true], [45, false]]) {
  const game = newGame();
  let rolled = false;
  run(game, 400, (i) => {
    game.state.player.invuln = 1;
    if (i % every === 0) game.onTap();
    rolled ||= game.state.hazards.rollers.length > 0;
  });
  assert.equal(rolled, chased, `camping with a tap every ${every} frames`);
}

// No burst skips a third of a boss.
{
  const game = newGame();
  const { encounter, player } = game.state;
  game.encounters.executeCommand(game.director._bossCommand("rex_cluck", 100, 0, {}));
  const seen = [];
  run(game, 900, () => {
    player.invuln = 1;
    const { boss } = encounter;
    if (!boss || boss.hp <= 0 || boss.x > boss.targetX) return;
    boss.trick = null;
    if (!seen.includes(Math.round(boss.hp))) seen.push(Math.round(boss.hp));
    boss.hp -= 1000;
  });
  assert.deepEqual(seen, [100, 66, 33], "it stops at both gates");
}

// At full shape: no hearts, no shields. In hardcore a laser goes through the shield.
{
  const game = newGame();
  const { player: p, entities } = game.state;
  p.tier = FULL;
  for (let i = 0; i < 300; i++) game.pickups.spawnItem();
  assert(!entities.pickups.some((k) => ["life", "shield"].includes(k.kind?.id)), "no hearts or shields at full shape");
  Object.assign(p, { comfort: 99, hasBubble: true, invuln: 0 });
  game.combat.damagePlayer(true);
  assert(p.tier === FULL - 1 && !p.hasBubble, "a laser costs the shield and a corner");
  Object.assign(p, { tier: FULL, comfort: 99, invuln: 0 });
  game.combat.damagePlayer(true);
  assert.equal(p.tier, FULL - 2, "or two corners");
}

// The risky ball: good inside the ring, spoiled by an early tap, harmless when dodged.
{
  const game = newGame();
  const { player: p, entities } = game.state;
  const ball = (far) => {
    entities.pickups.length = 0;
    game.pickups.spawnRisk();
    Object.assign(entities.pickups[0], { x: p.x + far, y: p.y, baseY: p.y });
    return entities.pickups[0];
  };
  ball(60);
  assert(game.pickups.tapRisk() && !entities.pickups.some((k) => k.type === "risk"), "tapped in time");
  const early = ball(130);
  assert(!game.pickups.tapRisk() && early.spoiled, "tapped too early");
  early.x = p.x + 50;
  assert(!game.pickups.tapRisk(), "and then it is too late");
  Object.assign(p, { tier: 4, hasBubble: true, invuln: 0 });
  game.combat.backfire();
  assert(p.tier === 0 && !p.hasBubble, "a miss leaves one corner");
}

// Five snacks make a giant.
{
  const game = newGame();
  const { player: p } = game.state;
  for (let i = 1; i <= 5; i++) {
    game.pickups.spawnMeal(p.x, p.y, 0);
    p.invuln = 1;
    run(game, 12, () => { for (const k of game.state.entities.pickups) Object.assign(k, { x: p.x, y: p.y }); });
    assert.equal(p.overdriveTimer > 0, i === 5, `after ${i} snacks`);
  }
}
console.log("hard but fair");
process.exit(0);

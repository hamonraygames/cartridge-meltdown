// Plays the real game without a screen, to check difficulty: node test/bot.mjs [runs] [bot] [worlds]
// worlds: the ids of the two in the middle, like 4,1. Without it they are drawn like in the game.
//   beat    taps on a fixed beat and never looks. It must not get far.
//   mash    hammers the button and never looks. It must get even less far.
//   novice  a first-timer: slow, distracted.
//   casual  sees danger late and sometimes ignores it.
//   good    sees danger early. It must be able to finish.
import { tick } from "./headless.mjs";

const { Game } = await import("../src/Game.js");
const { TOP_BOUND, BOTTOM_BOUND } = await import("../src/config.js");
const { predictPlayerY } = await import("../src/director/EvilGenius.js");
const { COLUMN } = await import("../src/systems/Obstacles.js");
const { RESCUE_WINDOW } = await import("../src/systems/CombatSystem.js");

const PLANS = [[], [0], [0.12], [0.24], [0.4], [0, 0.3], [0, 0.55], [0.12, 0.5], [0.24, 0.6]];

// Where the ship is after t seconds if it flips at the planned times.
function shipY(game, plan, t) {
  const { player: p } = game.state;
  const speed = game.director.playerSpeed;
  let y = p.y, dir = p.dir, at = 0;
  for (const flip of [...plan.filter((f) => f < t), t]) {
    const span = flip - at;
    const next = predictPlayerY(y, dir, span, speed, TOP_BOUND, BOTTOM_BOUND);
    const raw = y + dir * speed * span;
    if (raw < TOP_BOUND || raw > BOTTOM_BOUND) dir = -dir;
    y = next;
    dir = -dir;
    at = flip;
  }
  return y;
}

function rate(game, plan, horizon) {
  const { player: p, entities, hazards, encounter } = game.state;
  let score = plan[0] === 0 ? 4 : plan.length ? 2 : 0; // shooting is good
  if (plan[0] === 0 && (p.overheat > 0 || p.heat > 3.6)) score -= 8;
  for (let t = 0.03; t <= horizon; t += 0.05) {
    const y = shipY(game, plan, t);
    const hit = (x, by, r) => Math.hypot(x - p.x, by - y) < r + p.hurtR + 5;
    const danger =
      entities.enemyBullets.some((b) => !b.isParryOrb && hit(b.x + b.vx * t, b.waveAmp ? b.baseY + Math.sin(b.wavePhase + t * b.waveFreq) * b.waveAmp : b.y + b.vy * t + (b.ay || 0) * t * t / 2, b.r)) ||
      entities.enemies.some((e) => (e.x < 480 || e.stage === "DASH") && hit(e.x + e.exitVx * t, e.vy ? e.y + e.vy * t : e.stage === "SNAKE" ? e.slotY + Math.sin((960 - e.x - e.exitVx * t) * 0.0098) * e.waveAmp : e.y, e.r)) ||
      hazards.lasers.some((l) => t > l.telegraph && t < l.telegraph + l.duration + 0.05 && Math.abs(l.y - y) < 28) ||
      hazards.sweepingGates.some((g) => t > g.telegraph && t < g.telegraph + g.duration &&
        [-1, 1].some((k) => Math.abs(g.centerY + g.sweepVy * (t - Math.max(0, g.telegraph)) + k * g.halfGap - y) < 28));
    const { gauntlet } = encounter;
    const blocked =
      hazards.rollers.some((k) => hit(k.x + Math.max(0, t - k.warn) * 620, k.y, k.r)) ||
      hazards.columns.some((c) => Math.abs(c.x - gauntlet.speed * t - p.x) < COLUMN.wide + p.hurtR && Math.abs(y - c.gap) > c.half - p.hurtR - 5) ||
      entities.pickups.some((k) => k.type === "risk" && hit(k.x + k.vx * t, k.y, k.r));
    if (danger || blocked) return score - 1000 + t * 300;
  }
  const y = shipY(game, plan, 0.3);
  const column = hazards.columns.find((c) => c.x > p.x);
  const target = column ? { y: column.gap } : encounter.boss || entities.enemies[0];
  if (target) score -= Math.abs(target.y - y) * 0.012;
  for (const k of [...entities.pickups.filter((q) => q.type !== "risk"), ...entities.enemyBullets.filter((b) => b.isParryOrb)]) {
    const t = (k.x - p.x) / Math.max(1, -k.vx);
    if (t > 0 && t < horizon && Math.abs(shipY(game, plan, t) - k.y) < 34) score += 5;
  }
  return score;
}

// Whether staying on this course for a while is safe, and somebody stands on the row.
function maySmash(game) {
  const { player: p, entities, encounter: { boss } } = game.state;
  if (game.smash.busy || p.dash || rate(game, [], 0.9) < -50) return false;
  const y = shipY(game, [], 0.4);
  return (boss && Math.abs(boss.y - y) < boss.r) || entities.enemies.some((e) => e.stage === "HOLD" && Math.abs(e.y - y) < 40);
}

const BOTS = {
  beat: { every: 20 },
  mash: { every: 8 },
  novice: { think: 16, horizon: 0.45, lapse: 0.5, rescue: 0.2 },
  casual: { think: 13, horizon: 0.62, lapse: 0.3, rescue: 0.4, smash: 0.1, late: 0.2 },
  good: { think: 5, horizon: 1.0, lapse: 0.03, rescue: 0.85, smash: 0.12, late: 0.05 }
};

function play(bot, limit, middle) {
  const game = new Game({}, {});
  const s = game.state;
  const { director } = game;
  if (middle) director.nextWorlds = () => Array(2).fill([...middle, 3, 0][director.stage]);
  game.startRun();
  const log = { sec: 0, giants: 0, hits: 0, quiet: 0, marks: [] };
  let frames = 0, letGo = 0, planned = null, wasGiant = false, tier = s.player.tier, bossAt = null, world = -1;
  while (s.phase === "PLAYING" && frames < limit * 60 && !game.director.loopCount) {
    tick();
    if (s.combat.rescue) {
      const skill = bot.rescue ?? 0;
      if (bot.every ? frames % bot.every === 0 : s.combat.rescue.left < RESCUE_WINDOW - 0.1 && Math.random() < skill * 0.12) game.onTap();
    } else if (bot.every) {
      if (frames % bot.every === 0) game.onTap();
    } else if (s.encounter.boss?.trick && !s.encounter.boss.dying) {
      const t = s.encounter.boss.trick;
      const slip = Math.random() < bot.lapse;
      const { player: p } = s;
      const hold = t.kind === "box" ? !(t.open > 0 && t.open < 0.8) : t.kind === "float" ? (() => {
        const gate = t.gates.find((g) => !g.done && g.x > p.x - 40);
        return gate && p.y + t.vy * 0.12 > gate.gap + 12;
      })() : false;
      if (["box", "float"].includes(t.kind) && frames % 4 === 0 && !slip && !!hold !== p.holding) game.smash.hold(!!hold);
      if (t.kind === "mash" && frames % 13 === 0) game.onTap();
      else if (t.kind === "egg" && t.dir < 0 && t.x - s.player.x < 72 && frames % 4 === 0 && !slip) game.onTap();
      else if (t.kind === "pump" && frames % 14 === 0 && (t.air < 0.76 || slip)) game.onTap();
      else if (t.kind === "knock" && t.yours && t.times.some((time, i) => !t.dots[i] && Math.abs(time - t.at) < 0.06) && !(slip && Math.random() < 0.3)) game.onTap();
      else if (t.kind === "jars" && t.light >= 0 && t.wait < 0.4 && frames % 20 === 0 && (t.light === t.spots[t.egg]) !== slip) game.onTap();
      else if (t.kind === "stack" && !t.drop && Math.abs(t.x) < 25 && Math.random() < 0.4) game.onTap();
      else if (t.kind === "pet" && frames % 14 === 0 && (t.mood === "calm" || (slip && Math.random() < 0.3))) game.onTap();
      else if (t.kind === "tower" && t.lean * t.push > (slip ? 0.6 : 0.3) && frames % 6 === 0) game.onTap();
      else if (t.kind === "whirl" && !t.tapped && t.since > 0.45 && frames % 10 === 0 && (t.angle === Math.PI) !== (slip && Math.random() < 0.3)) game.onTap();
      else if (t.kind === "stare" && slip && frames % 120 === 0) game.onTap();
    } else if (game.obstacles.swimming) {
      const next = s.hazards.columns.find((c) => c.x > s.player.x - 40);
      if (frames % Math.min(8, bot.think) === 0 && Math.random() > bot.lapse * 0.5 && s.player.y + s.player.vy * 0.12 > (next?.gap ?? 270) + 22) game.onTap();
    } else if (s.player.holding) {
      if (s.player.held > letGo) game.smash.hold(false);
    } else if (bot.smash && frames % bot.think === 0 && Math.random() < bot.smash && maySmash(game)) {
      game.smash.hold(true);
      game.onTap();
      letGo = 0.8 + (Math.random() - 0.3) * bot.late * 2;
    } else if (frames % bot.think === 0) {
      planned = null;
      if (Math.random() >= bot.lapse) {
        const rated = PLANS.map((plan) => [rate(game, plan, bot.horizon), plan]);
        rated.sort((a, b) => b[0] - a[0]);
        planned = rated[0][1][0] === 0;
        if (planned) game.onTap();
      }
    }
    game.updateFrame(1 / 60);
    frames++;
    const giant = s.player.overdriveTimer > 0;
    if (giant && !wasGiant) log.giants++;
    wasGiant = giant;
    if (s.player.tier < tier) log.hits++;
    tier = s.player.tier;
    if (!s.entities.enemies.length && !s.encounter.boss && !s.hazards.swoopWarnings.length && !s.entities.pickups.length) log.quiet++;
    if (s.encounter.boss && bossAt === null) bossAt = frames;
    if (!s.encounter.boss && bossAt !== null) {
      log.marks.push(`boss ${Math.round((frames - bossAt) / 60)}s`);
      bossAt = null;
    }
    if (s.era.id !== world) log.marks.push(`W${(world = s.era.id)}@${Math.round(frames / 60)}s`);
  }
  const beaten = game.director.loopCount > 0;
  return { ...log, sec: Math.round(frames / 60), beaten, world: beaten ? 5 : director.stage + 1, beat: s.encounter.beatIndex, score: Math.round(s.run.score),
    fruit: s.run.fruit, doors: s.run.doors, coins: s.run.perfectFlips, smashes: s.run.smashes, dizzy: s.run.dizzied, juggle: s.run.bestJuggle, counters: s.run.counters, uppercuts: s.run.uppercuts, kicks: s.run.kicks, rescues: s.run.rescues, quiet: Math.round((log.quiet / frames) * 100) };
}

const runs = Number(process.argv[2] || 20);
const only = process.argv[3];
const middle = process.argv[4]?.split(",").map(Number);
for (const [name, bot] of Object.entries(BOTS)) {
  if (only && only !== "all" && only !== name) continue;
  const all = Array.from({ length: runs }, () => play(bot, 900, middle));
  const mid = (key) => all.map((r) => r[key]).sort((a, b) => a - b)[Math.floor(runs / 2)];
  const worlds = [1, 2, 3, 4, 5].map((w) => all.filter((r) => r.world === w).length);
  console.log(`${name.padEnd(7)} ended in world ${worlds.slice(0, 4).join("/")}, beat the game ${worlds[4]}/${runs} | median ${mid("sec")}s, score ${mid("score")}, ` +
    `hits ${mid("hits")}, giants ${mid("giants")}, coins ${mid("coins")}, fruit ${mid("fruit")}, doors ${mid("doors")}, saves ${mid("rescues")}, smashes ${mid("smashes")}, dizzy ${mid("dizzy")}, juggle ${mid("juggle")}, counters ${mid("counters")}, uppercuts ${mid("uppercuts")}, kicks ${mid("kicks")}, quiet ${mid("quiet")}%`);
  if (process.argv.includes("-v")) console.log(all[0].marks.join(" "));
}

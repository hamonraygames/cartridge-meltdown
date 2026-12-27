// The one thing that sets each special enemy apart. Runs every step while it holds its place.
import { TOP_BOUND, BOTTOM_BOUND, MAX_ENEMIES, random } from "../config.js";

const SIGHT_LOCK = 0.55; // seconds between the last look and the shot
const inside = (y, edge = 24) => Math.max(TOP_BOUND + edge, Math.min(BOTTOM_BOUND - edge, y));

// One more enemy in the middle of a wave or a boss fight.
export function spawnMinion({ state: s }, minion) {
  const { enemies } = s.entities;
  if (enemies.length >= MAX_ENEMIES) return;
  const formation = s.encounter.activeFormations.get(minion.formationId);
  if (formation) formation.remaining++;
  enemies.push({
    formationId: 0, pattern: "minion", maxHp: minion.hp, slotX: 0, slotY: minion.y, stage: "HOLD", holdTimer: 9, phase: 0, shootTimer: Infinity,
    fireInterval: Infinity, bulletSpeed: 0, waveAmp: 0, waveFreq: 0, exitVx: 0, hitFlash: 0, knockX: 0, squash: 1, ...minion
  });
}

export function spawnBat(ctx, bat) {
  spawnMinion(ctx, { archetype: "bat", stage: "SWOOP", slotY: inside(bat.y, 70), waveAmp: 58, waveFreq: 2.6, exitVx: -215, ...bat });
  ctx.sfx.squeak();
}

// A spike in a high arc that lands on you, or shorter or further with another `reach`.
export function lob({ state: { player: p }, combat }, x, y, reach = 1, look = { r: 7.6 }, gravity = 420) {
  const time = 1.6;
  combat.addEnemyBullet({ x, y, vx: ((p.x - x) / time) * reach, vy: (p.y - y) / time - (gravity * time) / 2, ay: gravity, ...look });
}

// One bead of a wiggly noodle.
export function noodle({ combat }, x, y, speed) {
  combat.addEnemyBullet({ x, y, baseY: y, vx: -speed, vy: 0, waveAmp: 38, waveFreq: 4.4, wavePhase: 0, r: 7.2 });
}

// Enemies that are not done when they are knocked out. Return true to keep it in the game.
export const LAST_WORDS = {
  holly(e, { fx, sfx }) {
    if (e.real) {
      if (e.real.hp > 0) fx.spawnPopup(e.x, e.y - 30, "NOT ME!", "#6ff2ff", 26);
      sfx.nope();
    }
    return false;
  },

  switcheroo(e, { state: { feedback }, fx, sfx }) {
    feedback.flipped = !feedback.flipped;
    sfx.worldFlip();
    fx.triggerSlowMo(0.8, 0.45);
    fx.spawnPopup(480, 200, feedback.flipped ? "AH, MUCH BETTER" : "OH NO, NOT AGAIN", "#ffd98a", 62);
    return false;
  },

  // Falls apart, then pulls itself together. Only once.
  bones(e, { fx, sfx }) {
    if (e.heap !== undefined || e.roped) return false;
    e.heap = 1.9;
    e.hp = e.maxHp * 0.6;
    e.launch = null;
    e.cut = false;
    e.bowled = 0;
    e.squash = 1;
    e.stage = "HOLD";
    e.holdTimer = Math.max(6, e.holdTimer);
    fx.spawnParticles(e.x, e.y, "#fff3d6", 14, 240);
    sfx.rattle();
    return true;
  }
};

export const MOVES = {
  // Shots bounce off while it hides.
  shelly(e, dt, { state: s }) {
    e.closed = s.combat.freeze <= 0 && Math.sin(e.phase * 0.85) > 0.05;
    if (e.closed) e.shootTimer = Math.max(e.shootTimer, 0.35);
  },

  // Three high: when one goes, the others drop.
  tiki(e, dt, { state: s }) {
    const below = s.entities.enemies.filter((o) => o.formationId === e.formationId && o.stack === e.stack && o.floor < e.floor).length;
    e.y += (e.slotY + (e.floor - below) * e.r * 1.7 - e.y) * Math.min(1, dt * 9);
    e.x = e.slotX + Math.sin(s.run.runTime * 1.4 + e.stack * 2) * 26;
  },

  jelly(e, dt) {
    e.y = inside(e.slotY + Math.sin(e.phase * 0.8) * 60, 20);
    e.x -= 14 * dt;
  },

  // Lines up with you, then rockets across.
  penguin(e, dt, { state: s, sfx, director }) {
    if (e.shootTimer < 0.9) e.y += (s.player.y - e.y) * Math.min(1, dt * 5);
    if (e.shootTimer < 0.25 && !e.warned) {
      e.warned = true;
      sfx.laserWarn();
    }
    if (e.shootTimer - dt <= 0) {
      e.stage = "DASH";
      e.exitVx = -(560 + director.stage * 25);
      sfx.zap();
    }
  },

  // Jumps to another row.
  glitch(e, dt, { fx, sfx }) {
    e.jump = (e.jump ?? 1.2) - dt;
    if (e.jump > 0) return;
    e.jump = 1.5;
    fx.spawnRing(e.x, e.y, 6, 46, "#19e6a0", 0.25);
    e.y = e.slotY = TOP_BOUND + 30 + random() * (BOTTOM_BOUND - TOP_BOUND - 60);
    fx.spawnRing(e.x, e.y, 46, 8, "#ff2a85", 0.25);
    fx.spawnParticles(e.x, e.y, "#19e6a0", 8, 160);
    e.shootTimer = Math.max(e.shootTimer, 0.4);
    sfx.starChange(3);
  },

  // Lobs bombs.
  gift(e, dt, { combat }) {
    if (e.shootTimer - dt > 0) return;
    e.shootTimer = e.fireInterval;
    combat.addEnemyBullet({ x: e.x - 20, y: e.y - 10, vx: -e.bulletSpeed * 0.8, vy: 0, r: 13, hp: 6, shootable: true, isClusterBomb: true, splitX: 400 + random() * 90 });
  },

  // Every hit makes it shoot off to another row.
  soap(e, dt, { fx, sfx }) {
    if (e.hp < (e.lastHp ?? e.hp)) {
      e.slip = (e.slip > 0 ? -1 : 1) * 620;
      sfx.slip();
    }
    e.lastHp = e.hp;
    e.slip = (e.slip || 60) * 0.22 ** dt;
    e.y += e.slip * dt;
    if (e.y !== inside(e.y)) e.slip = -e.slip;
    e.y = inside(e.y);
    if (Math.abs(e.slip) > 200) fx.spawnParticles(e.x, e.y, "#ffffff", 1, 60);
  },

  // Blows a bubble around a friend. The bubble takes one hit.
  puffin(e, dt, { state: s, fx, sfx }) {
    e.y = inside(e.slotY + Math.sin(e.phase * 0.6) * 40);
    e.blow = (e.blow ?? 0.6) - dt;
    if (e.blow > 0) return;
    e.blow = 1.5;
    const [friend] = s.entities.enemies.filter((o) => o.archetype !== "puffin" && !o.bubbled && !o.isBloater && o.stage === "HOLD")
      .sort((a, b) => Math.hypot(a.x - e.x, a.y - e.y) - Math.hypot(b.x - e.x, b.y - e.y));
    if (!friend) return;
    friend.bubbled = true;
    e.squash = 1;
    fx.spawnRing(friend.x, friend.y, 4, friend.r * 1.7, "#bff4ff", 0.3);
    sfx.bubble();
  },

  // Sticks to the ceiling or the floor and leaps across, with a spike along the wall where it lands.
  plunger(e, dt, { sfx, combat }) {
    e.side ??= e.y < (TOP_BOUND + BOTTOM_BOUND) / 2 ? -1 : 1;
    const wall = e.side < 0 ? TOP_BOUND + e.r : BOTTOM_BOUND - e.r;
    const away = wall - e.y;
    e.y += Math.sign(away) * Math.min(Math.abs(away), 900 * dt);
    if (away !== 0 && e.y === wall) {
      e.squash = 1.4;
      e.leap = 1.5;
      sfx.plop();
      combat.addEnemyBullet({ x: e.x - 18, y: e.y, vx: -e.bulletSpeed, vy: 0, r: 7.2 });
    }
    if ((e.leap = (e.leap ?? 1) - dt) <= 0) {
      e.side = -e.side;
      e.leap = Infinity;
      sfx.pop(3);
    }
  },

  // A heap of bones: shots bounce off until it stands up again.
  bones(e, dt, { fx, sfx }) {
    e.closed = e.heap > 0;
    if (!e.closed) return;
    e.heap -= dt;
    e.shootTimer = Math.max(e.shootTimer, 0.7);
    if (e.heap > 0) return;
    e.squash = 1.4;
    fx.spawnRing(e.x, e.y, 6, 60, "#7dff6a", 0.3);
    sfx.rattle(1);
  },

  // Hangs from the ceiling, drops down its thread to where you are, shoots and climbs back.
  spider(e, dt, { state: s, sfx, combat }) {
    const top = TOP_BOUND + 14;
    e.wait = (e.wait ?? 0.4 + e.phase * 0.35) - dt;
    if (e.wait <= 0) {
      e.dropping = !e.dropping;
      e.wait = e.dropping ? 1.5 : 1.3;
      e.goal = e.dropping ? inside(s.player.y) : top;
      e.loaded = e.dropping;
      if (e.dropping) sfx.slip();
    }
    e.y += ((e.goal ?? top) - e.y) * Math.min(1, dt * (e.dropping ? 6 : 2.4));
    if (e.loaded && e.wait < 0.85) {
      e.loaded = false;
      e.squash = 1;
      combat.addEnemyBullet({ x: e.x - 18, y: e.y, vx: -e.bulletSpeed, vy: 0, r: 7.2 });
    }
  },

  // Cooks up bats until you knock it over.
  cauldron(e, dt, ctx) {
    e.y = e.slotY + Math.sin(e.phase * 0.5) * 26;
    e.cook = (e.cook ?? 1) - dt;
    if (e.cook > 0) return;
    e.cook = 2.1;
    e.squash = 1.5;
    ctx.fx.spawnParticles(e.x, e.y - e.r, "#7dff4a", 10, 170);
    spawnBat(ctx, { x: e.x, y: e.y - e.r, hp: e.maxHp * 0.1, r: 15, formationId: e.formationId });
  },

  // Rolls its ball all the way across, bouncing off the ceiling and the floor.
  scarab(e, dt, { fx, sfx }) {
    e.holdTimer = 9;
    e.exitVx = -125;
    e.vy ??= (Math.round(e.phase * 10) % 2 ? 1 : -1) * 215;
    e.x += e.exitVx * dt;
    e.y += e.vy * dt;
    if (e.y === inside(e.y)) return;
    e.y = inside(e.y);
    e.vy = -e.vy;
    e.squash = 1.2;
    fx.spawnParticles(e.x, e.y, "#ffd98a", 6, 130);
    sfx.plop();
  },

  // Pops up out of the sand somewhere else, spits and ducks again.
  cobra(e, dt, { state: s, fx, sfx, combat }) {
    const under = BOTTOM_BOUND + 110;
    e.wait = (e.wait ?? 0.2 + e.phase * 0.25) - dt;
    if (e.wait <= 0) {
      e.up = !e.up;
      e.wait = e.up ? 2 : 1.2;
      e.loaded = e.up;
      e.goal = e.up ? inside(s.player.y + (random() - 0.5) * 120, 50) : under;
      if (e.up) {
        e.x = 520 + random() * 300;
        sfx.spit();
      }
    }
    // Sand flies where it is about to come up.
    if (e.up && e.y > BOTTOM_BOUND - 30) fx.spawnParticles(e.x, BOTTOM_BOUND + 20, "#ffd98a", 2, 190);
    e.y += ((e.goal ?? under) - e.y) * Math.min(1, dt * 5);
    if (!e.loaded || e.wait > 1.1) return;
    e.loaded = false;
    e.squash = 1.2;
    for (const vy of [-70, 0, 70]) combat.addEnemyBullet({ x: e.x - 24, y: e.y, vx: -e.bulletSpeed, vy, r: 7.2 });
  },

  // A line shows where it aims. When the line stops moving, move away.
  sphinx(e, dt, { state: s, fx, sfx, combat }) {
    e.y = e.slotY + Math.sin(e.phase * 0.5) * 12;
    e.wait = (e.wait ?? 1.6 + e.phase * 0.5) - dt;
    if (e.wait > SIGHT_LOCK) {
      e.aimY ??= e.y;
      e.aimX = s.player.x;
      e.aimY += (s.player.y - e.aimY) * Math.min(1, dt * 5);
    } else if (!e.locked) {
      e.locked = true;
      sfx.laserWarn();
    }
    if (e.wait > 0) return;
    e.wait = 2.6;
    e.locked = false;
    const angle = Math.atan2(e.aimY - e.y, e.aimX - e.x);
    e.squash = 1.4;
    e.knockX = 18;
    combat.addEnemyBullet({ x: e.x - 30, y: e.y, vx: Math.cos(angle) * 760, vy: Math.sin(angle) * 760, r: 8 });
    fx.spawnRing(e.x - 30, e.y, 6, 40, "#ff3b5c", 0.2);
    sfx.zap();
  },

  // Winds up, then loops out to your side of the field and back.
  donut(e, dt, { sfx }) {
    e.wait = (e.wait ?? 0.8 + e.phase * 0.75) - dt;
    if (e.wait > 0) {
      if (e.wait < 0.6) e.x = e.slotX + (0.6 - e.wait) * 60;
      return;
    }
    if (!e.loop) sfx.slip();
    e.loop = (e.loop || 0) + dt / 2.5;
    const turn = e.loop * Math.PI * 2;
    e.x = e.slotX + 36 * (1 - e.loop) - (1 - Math.cos(turn)) * 265;
    e.y = e.slotY + Math.sin(turn) * (e.slotY < (TOP_BOUND + BOTTOM_BOUND) / 2 ? 120 : -120);
    if (e.loop < 1) return;
    e.loop = 0;
    e.wait = 2.4;
    e.y = e.slotY;
  },

  // Throws kernels in a high arc that comes down on you.
  popcorn(e, dt, ctx) {
    e.y = e.slotY + Math.sin(e.phase * 0.6) * 18;
    e.wait = (e.wait ?? 0.8 + e.phase * 0.4) - dt;
    if (e.wait > 0) return;
    e.wait = 2.5;
    e.squash = 1.6;
    for (const reach of [0.75, 1, 1.25]) lob(ctx, e.x, e.y - e.r, reach);
    ctx.sfx.pop(4);
  },

  // Rises and rises. Full size, it bursts.
  dough(e, dt, { fx, sfx, combat }) {
    e.small ??= e.r;
    e.y = e.slotY + Math.sin(e.phase * 0.5) * 16;
    e.r += e.small * 0.19 * dt;
    if (e.r < e.small * 2.1) return;
    e.r = e.small;
    e.squash = 1.6;
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2;
      combat.addEnemyBullet({ x: e.x, y: e.y, vx: Math.cos(a) * 175, vy: Math.sin(a) * 175, r: 7.2 });
    }
    fx.spawnRing(e.x, e.y, 20, 120, "#ffe2ad", 0.3);
    sfx.juiceSplat(1);
  },

  // Shut, shots bounce off. Open, it plays a burst that sweeps up or down.
  violin(e, dt, { state: s, combat, sfx }) {
    e.y = e.slotY + Math.sin(e.phase * 0.5) * 20;
    e.wait = (e.wait ?? 0.9 + e.phase * 0.35) - dt;
    if (e.wait <= 0) {
      e.playing = !e.playing;
      e.wait = e.playing ? 2 : 1.3;
      e.notes = 0;
    }
    e.closed = !e.playing && s.combat.freeze <= 0;
    if (!e.playing || e.notes >= 6 || e.wait > 1.6 - e.notes * 0.13) return;
    const sweep = (e.notes - 2.5) * (e.phase % 2 < 1 ? 34 : -34);
    combat.addEnemyBullet({ x: e.x - 34, y: e.y, vx: -e.bulletSpeed, vy: sweep, r: 7.2 });
    e.squash = 0.6;
    sfx.pluck(e.notes++);
  },

  // Points at you, and the laser takes the hint.
  stool_pigeon(e, dt, { state: s, encounters, sfx }) {
    e.y = e.slotY + Math.sin(e.phase * 0.6) * 24;
    e.wait = (e.wait ?? 0.8 + e.phase * 0.8) - dt;
    if (e.wait > 0) return;
    e.wait = 3.3;
    e.squash = 1.5;
    encounters.addLaser(inside(s.player.y), 1, 0.35);
    sfx.tattle();
  },

  al_dente(e, dt, ctx) {
    e.y = e.slotY + Math.sin(e.phase * 0.5) * 22;
    e.wait = (e.wait ?? 0.8 + e.phase * 0.7) - dt;
    if (e.wait > 0) return;
    e.beads = (e.beads || 0) + 1;
    if (e.beads === 1) {
      e.row = e.y;
      e.squash = 1.4;
      ctx.sfx.slurp();
    }
    noodle(ctx, e.x - 30, e.row, e.bulletSpeed);
    e.wait = 0.11;
    if (e.beads < 8) return;
    e.beads = 0;
    e.wait = 2.6;
  },

  // Every hit knocks it back into the air.
  meatball(e, dt, { fx, sfx }) {
    e.holdTimer = 9;
    if (e.vy === undefined) Object.assign(e, { vy: 0, vx: -120, hop: Math.round(e.phase * 10) });
    if (e.hp < (e.lastHp ?? e.hp)) {
      e.vx = 90;
      e.vy = -330;
    }
    e.lastHp = e.hp;
    e.vx += (-125 - e.vx) * Math.min(1, dt * 1.8);
    e.vy += 900 * dt;
    e.x = Math.min(860, e.x + e.vx * dt);
    e.y += e.vy * dt;
    e.exitVx = e.vx;
    e.spin = (e.spin || 0) + e.vx * dt * 0.03;
    if (e.y < BOTTOM_BOUND - e.r) return;
    e.y = BOTTOM_BOUND - e.r;
    e.vy = -[560, 740, 640][e.hop++ % 3];
    e.squash = 1.5;
    fx.spawnParticles(e.x, e.y + e.r, "#e63a2a", 6, 150);
    sfx.boing();
  },

  // Half its air is gone: off it goes.
  twisty(e, dt, { sfx }) {
    e.y = e.slotY + Math.sin(e.phase * 0.7) * 34;
    if (e.hp > e.maxHp * 0.55 && e.holdTimer > 0.1) return;
    Object.assign(e, { stage: "SWOOP", slotY: inside(e.y, 80), phase: 0, waveAmp: 70, waveFreq: 9, exitVx: -240 });
    sfx.raspberry();
  },

  seal(e, dt, { combat, sfx }) {
    e.y = e.slotY + Math.sin(e.phase * 0.5) * 20;
    e.wait = (e.wait ?? 0.9 + e.phase * 0.7) - dt;
    if (e.wait > 0) return;
    e.wait = 2.5;
    e.squash = 1.4;
    combat.addEnemyBullet({ x: e.x - 24, y: e.y - e.r * 1.5, vx: -e.bulletSpeed, vy: random() < 0.5 ? 215 : -215, r: 14, bouncesLeft: 6, model: "beach_ball" });
    sfx.arf();
  },

  kaboomer(e, dt, ctx) {
    const { state: s, fx, sfx } = ctx;
    e.wait = (e.wait ?? 1.4 + e.phase * 0.9) - dt;
    if (e.wait > 0.5) e.y += (inside(s.player.y, 40) - e.y) * Math.min(1, dt * 1.6);
    else if (!e.lit) {
      e.lit = true;
      sfx.laserWarn();
    }
    if (e.wait > 0) return;
    e.wait = 2.5;
    e.lit = false;
    e.squash = 1.6;
    e.knockX = 26;
    spawnMinion(ctx, { archetype: "giggles", stage: "SWOOP", x: e.x - 40, y: e.y, hp: e.maxHp * 0.25, r: 18, exitVx: -430, formationId: e.formationId });
    fx.spawnRing(e.x - 40, e.y, 8, 70, "#ffd23f", 0.25);
    fx.spawnParticles(e.x - 40, e.y, "#ffffff", 12, 220);
    sfx.bigBoom(1);
    sfx.whee();
  },

  pie_eyes(e, dt, { state: s, combat, sfx }) {
    e.y = e.slotY + Math.sin(e.phase * 0.6) * 22;
    e.wait = (e.wait ?? 0.9 + e.phase * 0.6) - dt;
    if (e.wait > 0) return;
    e.pies ||= 3;
    const speed = e.bulletSpeed * 1.25;
    combat.addEnemyBullet({ x: e.x - 20, y: e.y - 20, vx: -speed, vy: (s.player.y - e.y + 20) * speed / (e.x - 20 - s.player.x), r: 12, model: "pie" });
    e.squash = 1;
    e.wait = --e.pies ? 0.55 : 2.4;
    sfx.slip();
  },

  switcheroo(e) {
    e.y = e.slotY + Math.sin(e.phase * 0.8) * 30;
  },

  // Seven ticks from up to down, one spike each. hand: 0 is straight at your side.
  cuckoo(e, dt, { combat, sfx }) {
    e.y = e.slotY + Math.sin(e.phase * 0.4) * 14;
    e.wait = (e.wait ?? 0.8 + e.phase * 0.5) - dt;
    if (e.wait > 0) return;
    e.tick = ((e.tick ?? -1) + 1) % 8;
    e.wait = 0.34;
    e.squash = 0.7;
    if (e.tick === 7) {
      e.wait = 1.5;
      sfx.cuckoo();
      return;
    }
    e.hand = (e.tick - 3) * 0.24;
    combat.addEnemyBullet({ x: e.x - Math.cos(e.hand) * 34, y: e.y + Math.sin(e.hand) * 34, vx: -Math.cos(e.hand) * e.bulletSpeed, vy: Math.sin(e.hand) * e.bulletSpeed, r: 7.2 });
    sfx.tick(e.tick % 2);
  },

  moth(e, dt, { state: s }) {
    e.holdTimer = 9;
    e.x -= 62 * dt;
    e.apart ??= (e.slotY - (TOP_BOUND + BOTTOM_BOUND) / 2) * 0.6;
    e.slotY += (s.player.y + e.apart - e.slotY) * Math.min(1, dt * 0.9);
    e.y = inside(e.slotY + Math.sin(e.phase * 2.6) * 34);
    e.exitVx = -62;
    if (e.x < s.player.x + 30) Object.assign(e, { stage: "EXIT", exitVx: -200 });
  },

  snorer(e, dt, { combat, sfx }) {
    e.y = e.slotY + Math.sin(e.phase * 0.5) * 16;
    if (e.hp < e.maxHp * 0.5 && e.holdTimer > 0.1) {
      Object.assign(e, { stage: "SWOOP", slotY: inside(e.y, 80), phase: 0, waveAmp: 46, waveFreq: 5, exitVx: -215, squash: 1.6 });
      sfx.growl();
      return;
    }
    e.wait = (e.wait ?? 0.7 + e.phase * 0.7) - dt;
    if (e.wait > 0) return;
    e.wait = 2.2;
    e.squash = 1;
    combat.addEnemyBullet({ x: e.x - 30, y: e.y, baseY: e.y, vx: -e.bulletSpeed * 0.7, vy: 0, waveAmp: 44, waveFreq: 2.4, wavePhase: 0, r: 13, model: "zed" });
    sfx.batSnore();
  },

  // Shots bounce off its gloves, but not while one of them is out. A smash goes through.
  southpaw(e, dt, { state: s, combat, sfx }) {
    const { enemyBullets } = s.entities;
    e.y = e.slotY + Math.sin(e.phase * 0.5) * 18;
    e.wait = (e.wait ?? 0.9 + e.phase * 0.5) - dt;
    if (e.fist) {
      e.fist.vx += 600 * dt;
      const i = enemyBullets.indexOf(e.fist);
      if (i < 0 || e.fist.x > e.x - 20) {
        if (i >= 0) enemyBullets.splice(i, 1);
        e.fist = null;
        e.wait = 1.7;
        e.squash = 0.8;
        sfx.plop();
      }
    } else if (e.wait < 0.5) {
      e.slotY += (inside(s.player.y, 40) - e.slotY) * Math.min(1, dt * 4);
      if (!e.ready) sfx.laserWarn();
      e.ready = true;
    }
    e.closed = !e.fist && e.wait > 0.5 && s.combat.freeze <= 0;
    if (e.fist || e.wait > 0) return;
    const fist = { x: e.x - 40, y: e.y, vx: -790, vy: 0, r: 16, model: "fist", still: true };
    e.ready = false;
    e.wait = 1;
    if (combat.addEnemyBullet(fist)) e.fist = fist;
    e.squash = 1.4;
    sfx.smashGo();
  },

  // Every hit sets it swinging. At the end of a swing it loses some stuffing.
  punchbag(e, dt, { combat, sfx }) {
    e.bowls = 8;
    e.swing ??= -0.5;
    e.push ??= 0;
    if (e.hp < (e.lastHp ?? e.hp)) {
      e.push += 0.9;
      sfx.bowl(1);
    }
    e.lastHp = e.hp;
    const before = e.push;
    e.push = Math.max(-3.4, Math.min(3.4, e.push - e.swing * 7 * dt));
    e.swing += e.push * dt;
    e.x = e.slotX + Math.sin(e.swing) * 170;
    e.y = e.slotY - (1 - Math.cos(e.swing)) * 170;
    if (before >= 0 || e.push < 0 || e.swing > -0.3) return;
    e.squash = 1;
    for (const vy of [-75, 0, 75]) combat.addEnemyBullet({ x: e.x - 24, y: e.y, vx: -e.bulletSpeed, vy, r: 7.2 });
  },

  lifter(e, dt, ctx) {
    e.y = e.slotY + Math.sin(e.phase * 0.5) * 16;
    e.wait = (e.wait ?? 0.9 + e.phase * 0.5) - dt;
    if (e.wait > 0) return;
    e.wait = 2.7;
    e.squash = 1.8;
    lob(ctx, e.x, e.y - e.r * 1.3, 1, { r: 17, model: "barbell" });
    ctx.sfx.grunt();
  },

  ref_hen(e, dt, { state: s, combat, fx, sfx }) {
    e.y = e.slotY + Math.sin(e.phase * 0.6) * 24;
    e.wait = (e.wait ?? 0.8 + e.phase * 0.35) - dt;
    if (e.wait > 0) return;
    e.count = (e.count || 0) + 1;
    e.squash = 1;
    if (e.count <= 3) {
      e.wait = 0.6;
      fx.spawnPopup(e.x, e.y - e.r * 1.7, `${e.count}!`, "#ffffff", 26 + e.count * 6);
      sfx.countUp(e.count);
      return;
    }
    e.count = 0;
    e.wait = 1.8;
    const speed = 470;
    combat.addEnemyBullet({ x: e.x - 26, y: e.y, vx: -speed, vy: ((s.player.y - e.y) * speed) / (e.x - 26 - s.player.x), r: 13, model: "red_card" });
    sfx.whistle();
  },

  // Floats in a straight line until something bumps her.
  space_cow(e, dt, { state: s, sfx }) {
    if (e.vx === undefined) Object.assign(e, { vx: Math.cos(e.phase * 2) * 55, vy: Math.sin(e.phase * 2) * 70 });
    if (e.hp < (e.lastHp ?? e.hp)) {
      e.vx = Math.min(230, e.vx + 90);
      e.vy = Math.max(-260, Math.min(260, e.vy + (e.y > s.player.y ? 60 : -60)));
      if (!(e.quiet > 0)) sfx.moo();
      e.quiet = 0.7;
    }
    e.quiet -= dt;
    e.lastHp = e.hp;
    e.x += e.vx * dt;
    e.y += e.vy * dt;
    if (e.x < 500 || e.x > 850) {
      e.x = Math.max(500, Math.min(850, e.x));
      e.vx = -e.vx * 0.6;
    }
    if (e.y !== inside(e.y, 30)) {
      e.y = inside(e.y, 30);
      e.vy = -e.vy;
      e.squash = 1;
    }
    e.spin = (e.spin || 0) + e.vy * dt * 0.012;
  },

  // Lines up with you, then pulls you to its row and fires along it.
  beamer(e, dt, { state: s, combat, sfx }) {
    const p = s.player;
    e.wait = (e.wait ?? 1 + e.phase * 0.8) - dt;
    if (e.beam > 0) {
      e.beam -= dt;
      if (!p.dash && p.giant < 0.05 && !s.combat.rescue) p.y += Math.max(-95, Math.min(95, (e.y - p.y) * 3)) * dt;
      if (e.beam < 0.75 && e.loaded) {
        e.loaded = false;
        e.squash = 1.2;
        combat.addEnemyBullet({ x: e.x - 40, y: e.y, vx: -e.bulletSpeed * 1.7, vy: 0, r: 9 });
        sfx.zap();
      }
      return;
    }
    e.y = e.slotY + Math.sin(e.phase * 0.7) * 26;
    if (e.wait > 0) return;
    Object.assign(e, { beam: 1.6, wait: 4.2, loaded: true });
    sfx.beam();
  },

  // Three of them trade places. Only the real one shoots.
  holly(e, dt, ctx) {
    if (e.real) {
      if (e.real.hp <= 0 || !ctx.state.entities.enemies.includes(e.real)) e.hp = 0;
      e.shootTimer = Infinity;
    } else if (!e.trio) {
      e.trio = [e];
      for (const side of [-1, 1]) {
        spawnMinion(ctx, { archetype: "holly", real: e, x: e.x + 40, y: inside(e.y + side * 60, 30), hp: e.maxHp * 0.5, r: e.r, phase: e.phase + side, holdTimer: e.holdTimer, exitVx: e.exitVx, formationId: e.formationId });
        const twin = ctx.state.entities.enemies.at(-1);
        if (twin.real === e) e.trio.push(twin);
      }
    }
    if (e.trio && (e.wait = (e.wait ?? 0) - dt) <= 0) {
      e.wait = 2.3;
      e.shift = (e.shift || 0) + 1 + Math.floor(random() * 2);
      e.trio.forEach((one, i) => { one.spot = [[0, 0], [60, -78], [60, 78]][(i + e.shift) % 3]; });
      ctx.sfx.starChange(5);
    }
    const [dx, dy] = e.spot || [0, 0];
    const home = e.real || e;
    e.x += (home.slotX + dx - e.x) * Math.min(1, dt * 6);
    e.y += (inside(home.slotY + dy, 26) - e.y) * Math.min(1, dt * 6);
  },

  // Your shots curve into it. When it has had enough, it burps.
  gulp(e, dt, { state: s, combat, sfx, fx }) {
    e.y = e.slotY + Math.sin(e.phase * 0.4) * 60;
    for (const b of s.entities.playerBullets) {
      const far = Math.hypot(e.x - b.x, e.y - b.y);
      if (far < 260 && b.x < e.x) b.vy += ((e.y - b.y) / far) * 2600 * dt;
    }
    e.wait = (e.wait ?? 2 + e.phase * 0.4) - dt;
    if (e.wait > 0) return;
    e.wait = 2.9;
    e.squash = 1.8;
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2 + e.phase;
      combat.addEnemyBullet({ x: e.x, y: e.y, vx: Math.cos(a) * 180, vy: Math.sin(a) * 180, r: 7.2 });
    }
    fx.spawnRing(e.x, e.y, 90, 10, "#ff9a3c", 0.3);
    sfx.raspberry();
  }
};

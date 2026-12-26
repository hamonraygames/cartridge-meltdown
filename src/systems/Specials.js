// The one thing that sets each special enemy apart. Runs every step while it holds its place.
import { TOP_BOUND, BOTTOM_BOUND, random } from "../config.js";

const inside = (y, edge = 24) => Math.max(TOP_BOUND + edge, Math.min(BOTTOM_BOUND - edge, y));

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
  }
};

// Once in every world the flock plays an old game with you, with your usual button.
//   march    they step sideways in a block, then closer; the fewer are left, the faster they go
//   wall     crates slide at you: shoot them, the ones above drop, clear a stack for a LINE!
//   glutton  a fat hen eats your fruit trail; every hit shakes some out of it
import { GAME_W, TOP_BOUND, BOTTOM_BOUND, random } from "../config.js";

export const FLOCK_GAMES = ["march", "wall", "glutton"];
const MARCH = { columns: 4, rows: 4, gap: 62, x: 690, step: 27, closer: 44, home: 330 };
export const CRATE = 72;
const WALL = { columns: 3, rows: 5, rush: 420, from: 600, speed: 46, push: 70 };
const GLUTTON = { x: 500, bites: 26, size: 34, grow: 1.6 };

export class FlockGames {
  constructor(ctx) {
    this.ctx = ctx;
    this.game = null;
  }

  start({ game, formationId, archetype, hp, size }) {
    const { state: s } = this.ctx;
    const birds = this[game]({ hp, size });
    for (const bird of birds) {
      s.entities.enemies.push({ formationId, pattern: game, archetype, stage: "GAME", slotX: 0, slotY: bird.y, hp, maxHp: bird.hp || hp, r: 22 * size, holdTimer: 0,
        phase: random() * 6, shootTimer: Infinity, fireInterval: Infinity, bulletSpeed: 0, exitVx: 0, hitFlash: 0, knockX: 0, squash: 0, ...bird });
    }
    s.encounter.activeFormations.set(formationId, { remaining: birds.length, escaped: false });
  }

  shout(text, color, size = 70) {
    this.ctx.fx.spawnPopup(GAME_W / 2, 270 * 0.62, text, color, size);
  }

  update(dt) {
    const { game } = this;
    if (!game) return;
    const birds = this.ctx.state.entities.enemies.filter((e) => e.pattern === game.kind && e.stage === "GAME" && e.hp > 0);
    if (birds.length) this[`${game.kind}Step`](birds, dt);
    else this.game = null;
  }

  leave(birds, speed) {
    this.game = null;
    for (const e of birds) Object.assign(e, { stage: "EXIT", exitVx: speed });
  }

  march({ hp }) {
    const { columns, rows, gap, x, home } = MARCH;
    this.game = { kind: "march", wait: 1.1, way: 1, row: 1, count: 0, all: columns * rows, home };
    this.shout("LEFT! RIGHT! LEFT!", "#ffd23f", 62);
    return Array.from({ length: columns * rows }, (_, i) => {
      const at = { x: x + Math.floor(i / rows) * gap, y: TOP_BOUND + 60 + (i % rows) * gap };
      return { hp: hp * 6, x: at.x + 380, y: at.y, slotX: at.x, slotY: at.y };
    });
  }

  marchStep(birds, dt) {
    const { sfx, combat, director } = this.ctx;
    const { game } = this;
    for (const e of birds) {
      e.x += (e.slotX - e.x) * Math.min(1, dt * 14);
      e.y += (e.slotY - e.y) * Math.min(1, dt * 14);
    }
    game.wait -= dt;
    if (game.wait > 0) return;
    game.wait = 0.13 + 0.36 * (birds.length / game.all);
    sfx.knock(game.count++ % 2 ? 0 : 4, 0.7);
    const ys = birds.map((e) => e.slotY);
    const turn = game.way > 0 ? Math.max(...ys) + MARCH.step > BOTTOM_BOUND - 24 : Math.min(...ys) - MARCH.step < TOP_BOUND + 24;
    if (turn) game.way = -game.way;
    for (const e of birds) {
      if (turn) e.slotX -= MARCH.closer;
      else e.slotY += game.way * MARCH.step;
      e.squash = 0.7;
    }
    const front = birds.reduce((a, b) => (b.slotX < a.slotX ? b : a));
    if (front.slotX < game.home) {
      this.shout("CHAAARGE!", "#ff5c77");
      return this.leave(birds, -430);
    }
    if (game.count % 4) return;
    const shooter = birds[Math.floor(random() * birds.length)];
    combat.addEnemyBullet({ x: shooter.x - 20, y: shooter.y, vx: -(190 + director.stage * 15), vy: 0, r: 7.6 });
  }

  wall({ hp }) {
    this.game = { kind: "wall", stacks: WALL.columns, arrived: false };
    this.shout("BUILDING SITE!", "#ffb45f");
    return Array.from({ length: WALL.columns * WALL.rows }, (_, i) => {
      const stack = Math.floor(i / WALL.rows), floor = i % WALL.rows;
      return { crate: true, stack, floor, r: CRATE / 2 - 2, hp: hp * 5.5, x: GAME_W + 60 + stack * CRATE, y: BOTTOM_BOUND + 10 - (floor + 0.5) * CRATE, phase: 0 };
    });
  }

  wallStep(birds, dt) {
    const { state: s, sfx, fx, pickups, game: main } = this.ctx;
    if (!this.game.arrived && birds.some((e) => e.x < WALL.from)) {
      this.game.arrived = true;
      sfx.knock(0);
      fx.triggerShake(0.25, 8);
    }
    for (const e of birds) {
      const below = birds.filter((o) => o.stack === e.stack && o.floor < e.floor).length;
      const rest = BOTTOM_BOUND + 10 - (below + 0.5) * CRATE;
      e.x -= (this.game.arrived ? WALL.speed : WALL.rush) * dt;
      if (e.y < rest - 1) {
        e.fall = (e.fall || 0) + 1900 * dt;
        e.y = Math.min(rest, e.y + e.fall * dt);
        if (e.y === rest) {
          e.fall = 0;
          e.squash = 0.8;
          sfx.knock(below, 0.6);
        }
      }
    }
    const stacks = new Set(birds.map((e) => e.stack)).size;
    if (stacks < this.game.stacks) {
      this.game.stacks = stacks;
      for (const e of birds) e.x += WALL.push;
      this.shout("LINE!", "#ffe047", 84);
      sfx.strike();
      fx.triggerShake(0.3, 9);
      main.addScore(2500);
      pickups.spawnBurst(s.player.x + 330, 270, 6, 1);
    }
    if (birds.some((e) => e.x < 40)) this.leave(birds, -200);
  }

  glutton({ hp }) {
    this.game = { kind: "glutton", bites: 0, last: Infinity, idle: 2 };
    this.ctx.pickups.spawnTrail(GLUTTON.bites);
    this.shout("HEY! MY FRUIT!", "#ff8fc4");
    this.ctx.sfx.sneer();
    return [{ x: GAME_W + 70, y: 270, r: GLUTTON.size, hp: hp * 26, fat: true }];
  }

  gluttonStep([hen], dt) {
    const { state: s, sfx, fx, pickups, combat } = this.ctx;
    const { game } = this;
    const { pickups: list } = s.entities;
    if (hen.hp < game.last - 0.1 && game.last < Infinity && game.bites > 0) {
      game.bites--;
      pickups.spawnBurst(hen.x - hen.r, hen.y, 1);
      sfx.plop();
    }
    game.last = hen.hp;
    const next = list.filter((k) => k.trail && k.x > hen.x - 10).sort((a, b) => a.x - b.x)[0];
    hen.x += (GLUTTON.x - hen.x) * Math.min(1, dt * 3);
    if (next && next.x < hen.x + 260) hen.y += (next.y - hen.y) * Math.min(1, dt * 7);
    hen.r += (GLUTTON.size + game.bites * GLUTTON.grow - hen.r) * Math.min(1, dt * 8);
    const caught = list.findIndex((k) => k.trail && Math.hypot(k.x - hen.x, k.y - hen.y) < hen.r + 8);
    if (caught >= 0) {
      const [fruit] = list.splice(caught, 1);
      fruit.trail.missed = true;
      hen.squash = 1;
      sfx.chew();
      if (++game.bites % 4 === 0) {
        fx.spawnPopup(hen.x, hen.y - hen.r - 16, "NOM!", "#ffd9a0", 30);
        combat.addEnemyBullet({ x: hen.x - hen.r, y: hen.y, vx: -230, vy: (s.player.y - hen.y) * 0.5, r: 8 });
      }
    }
    if (list.some((k) => k.trail)) game.idle = 2;
    else if ((game.idle -= dt) <= 0) {
      this.shout("SHE ATE IT ALL!", "#ff5c77", 60);
      hen.launch = null;
      hen.stage = "LOOT";
      this.game = null;
    }
  }

  // She was the last one in the game, so she gives it all back.
  onKnockOut(e) {
    const { fx, sfx, pickups } = this.ctx;
    if (!e.fat) return;
    pickups.spawnBurst(e.x, e.y, 8 + (this.game?.bites || 0), 2);
    sfx.burp();
    fx.spawnPopup(e.x, e.y - 60, "BLEEEURGH!", "#b8f08a", 56);
    fx.triggerSlowMo(0.35, 0.4);
  }
}

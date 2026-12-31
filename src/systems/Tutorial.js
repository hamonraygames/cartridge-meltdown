// The first run opens with a short film you can play: the last boss steals your snack, and every trick of his teaches one of yours.
import { GAME_W, TOP_BOUND, BOTTOM_BOUND, PLAYER_X, FRUITS } from "../config.js";
import { RISK } from "./PickupSystem.js";
import { predictPlayerY } from "../director/EvilGenius.js";

const DONE_KEY = "lastCorner_tutorialDone";
const FLOOR = 470;
const HOP = 0.46; // seconds
const SPIKE_SPEED = 300;
const COIN_SPEED = 420;
const NEAR = 50; // time stops when the spike is this close
const CHICK = 21;
export const AWAY = 1.5; // how far the boss turns to look the other way
export const AT_YOU = -0.7;
// How each of the three chicks flies off.
const FLIGHTS = [{ vx: 700, vy: -330 }, { vx: 300, vy: -640 }, { vx: 940, vy: -170 }];
let doneThisVisit = false; // still works when site storage is blocked

export function tutorialDone() {
  try {
    return doneThisVisit || localStorage.getItem(DONE_KEY) === "1";
  } catch (_) {
    return doneThisVisit;
  }
}

export function setTutorialDone(done) {
  doneThisVisit = done;
  try {
    if (done) localStorage.setItem(DONE_KEY, "1");
    else localStorage.removeItem(DONE_KEY);
  } catch (_) {
    /* doneThisVisit covers it */
  }
}

export const STEP = { play: 0, ambush: 1, dodge: 2, gold: 3, shoot: 4, smash: 5, risk: 6, taunt: 7 };
export const PROUD_TIER = 3; // the hero opens the film big and yellow, until the first hit
export const LESSON_SPEED = 150; // the ship is slower while you learn
const PATIENCE = 14; // seconds before the smash lesson lets you go without a smash

// What to do right now, or null while there is nothing to do.
export function lessonText({ step, spawned, frozen, tapped, wait }, p) {
  if (step === STEP.dodge && frozen) return "TAP TO DODGE!";
  if (!spawned || tapped || wait < 0.9) return null;
  if (step === STEP.shoot) return "TAP TO SHOOT!";
  if (step === STEP.risk) return "TAP RIGHT BEFORE IT HITS!";
  return step === STEP.smash && !p.charge ? "HOLD, THEN LET GO!" : null;
}

// Rows of chicks for the last lesson.
const CROWD = Array.from({ length: 25 }, (_, i) => ({ x: 590 + (i % 5) * 72, y: 140 + Math.floor(i / 5) * 72 }));
const RISK_SPEED = 290;
const RISK_TRIES = 3;

export const newVillain = (x, y, yaw, r = 58) => ({ bossType: "perfect_circle", x, y, r, beat: "ATTACK", phase: 0, hitFlash: 0, squash: 0, air: 0, spin: 0, pose: { yaw } });

const FRESH = { beat: 0, wait: 0, frozen: false, tapped: false, hit: false, spawned: false };
export const createTutorial = () => ({
  step: STEP.play, ...FRESH,
  tries: 0,
  life: false, // the life bar is on screen
  hush: false, // the band holds its breath
  focus: null, // what the camera leans in on
  villain: null,
  say: null,
  hops: 0,
  snack: { model: FRUITS[0].model, x: -60, y: FLOOR, rot: 0, stolen: false }
});

export class Tutorial {
  constructor(ctx) {
    this.ctx = ctx;
  }

  // Until the first hit the hero only plays: no rail, no shots.
  get puppet() {
    const t = this.ctx.state.tutorial;
    return !!t && (t.step === STEP.play || (t.step === STEP.ambush && !t.hit));
  }

  /** Returns true when the tap was only for fun. */
  onTap() {
    const { state: s, sfx } = this.ctx;
    const t = s.tutorial;
    if (this.puppet) {
      s.player.flipAnim = 1;
      s.player.squash = 0.34;
      sfx.dodgeSnap();
      return true;
    }
    if (t.frozen) t.tapped = t.step === STEP.dodge;
    t.frozen = false;
    return false;
  }

  next() {
    const t = this.ctx.state.tutorial;
    Object.assign(t, FRESH, { step: t.step + 1 });
  }

  beat(n) {
    Object.assign(this.ctx.state.tutorial, { beat: n, wait: 0 });
  }

  // The run goes on from here, with what every run starts with. Spikes left in the air turn into fruit.
  finish() {
    const { state: s, combat, encounters, game, pickups, fx, sfx } = this.ctx;
    if (!s.tutorial) return;
    s.tutorial = null;
    s.entities.pickups.length = 0;
    s.player.look = 0;
    for (const b of s.entities.enemyBullets) pickups.spawnBurst(b.x, b.y, 1);
    game.clearEnemyThreats();
    for (const e of s.entities.enemies) encounters.launch(e, 500, -200);
    s.player.tier = 1; // skipped before the hit
    combat.grantBubble();
    pickups.spawnPresent();
    game.showCard();
    fx.triggerShake(0.36, 9);
    fx.triggerEdgeFlash(s.era.accent, 0.36);
    sfx.cartridgeSlam();
  }

  // Where the ship will be when something flying at `speed` reaches it.
  meetY(fromX, speed) {
    const { player: p } = this.ctx.state;
    return predictPlayerY(p.y, p.dir, (fromX - p.x) / speed, this.ctx.director.playerSpeed, TOP_BOUND, BOTTOM_BOUND);
  }

  // ---- The cast ----

  enter(x, y) {
    this.ctx.state.tutorial.villain = newVillain(x, y, AT_YOU);
  }

  throwSpike(vx, r) {
    const { state: s, combat, fx, sfx } = this.ctx;
    const v = s.tutorial.villain;
    const x = v ? v.x - v.r : GAME_W, y = v ? v.y : this.meetY(GAME_W, SPIKE_SPEED);
    if (v) {
      v.squash = -0.9;
      v.tiltV = -9;
      fx.spawnRing(x, y, 10, 90, "#ff2a4d", 0.3);
    }
    sfx.spit();
    const thrown = combat.addEnemyBullet({ x, y, vx, vy: 0, r });
    s.entities.enemyBullets.at(-1).grazed = true; // no praise for these: a big one comes with the dodge
    return thrown;
  }

  chicks(slots, hp) {
    slots.forEach((slotX, i) => {
      this.ctx.state.entities.enemies.push({
        formationId: -1, pattern: "tutorial", archetype: "chick", x: GAME_W + 60 + i * 60, y: 270, row: this.ctx.state.player.y, slotX, slotY: 270,
        r: CHICK, hp, maxHp: hp, stage: "HOLD", holdTimer: Infinity, phase: i * 0.5, shootTimer: Infinity, fireInterval: Infinity,
        bulletSpeed: 0, exitVx: -200, hitFlash: 0, knockX: 0, squash: 0, launch: hp === 1 ? { vx: 330, vy: -560 } : undefined
      });
    });
    Object.assign(this.ctx.state.tutorial, { spawned: true, wait: 0 });
    this.ctx.sfx.eep();
  }

  // They hop into place and stay on your row, so only the button matters.
  moveChicks(dt) {
    const { player: p, entities: { enemies } } = this.ctx.state;
    for (const e of enemies) {
      e.x += (e.slotX - e.x) * Math.min(1, dt * 5);
      e.row += ((e.stays ?? p.y) - e.row) * Math.min(1, dt * 9);
      e.y = e.row - Math.abs(Math.sin(e.phase * 2.2)) * 11;
    }
  }

  // Hops along with the snack bouncing on its head, a note for every bounce.
  playAround(dt) {
    const { state: s, sfx, fx } = this.ctx;
    const { tutorial: t, player: p } = s;
    const { snack } = t;
    p.trail.push({ x: p.x, y: p.y, dir: 0 });
    if (p.trail.length > 7) p.trail.shift();
    p.flipAnim = Math.max(0, p.flipAnim - dt * 5.8);
    if (snack.stolen) {
      p.y += (FLOOR - p.y) * Math.min(1, dt * 14);
      return;
    }
    const before = Math.floor(t.hops);
    t.hops += dt / HOP;
    p.x = Math.min(PLAYER_X, -50 + (t.hops * (PLAYER_X + 50)) / 4);
    const high = 4 * (t.hops % 1) * (1 - (t.hops % 1));
    p.y = FLOOR - high * 34;
    p.look = Math.sin(t.hops * 1.7) * 0.6;
    Object.assign(snack, { x: p.x + 3, y: FLOOR - 44 - high * 130, rot: t.hops * 3 });
    if (Math.floor(t.hops) === before) return;
    p.squash = -0.3;
    sfx.fruit(before);
    fx.spawnParticles(p.x, FLOOR + 22, "#ffffff", 5, 110);
  }

  // ---- The story ----

  update(dt) {
    const { state: s } = this.ctx;
    const { tutorial: t } = s;
    if (t.frozen) return;
    t.wait += dt;
    if (this.puppet) this.playAround(dt);
    this.moveChicks(dt);
    this[Object.keys(STEP)[t.step]](dt);
    const { villain: v, snack } = t;
    if (!v) return;
    v.phase += dt;
    if (snack.stolen) Object.assign(snack, { x: v.x - 6, y: v.y - v.r * 2 - Math.abs(Math.sin(v.phase * 5)) * 9, rot: Math.sin(v.phase * 4) * 0.4 });
  }

  play() {
    if (this.ctx.state.tutorial.hops > 6) this.next();
  }

  ambush(dt) {
    const { state: s, sfx, fx } = this.ctx;
    const { tutorial: t, player: p } = s;
    if (!t.villain) {
      this.enter(-170, 335);
      t.villain.pose.yaw = AWAY;
      sfx.spinKick();
    }
    const v = t.villain;
    if (t.beat === 0) {
      v.x += 1500 * dt;
      if (!t.snack.stolen && v.x > p.x) {
        t.snack.stolen = true;
        p.flipAnim = 1;
        p.squash = 0.5;
        p.tiltV = 14;
        p.look = 0.3;
        fx.spawnParticles(p.x, p.y - 60, "#ffffff", 14, 300, 200);
        fx.triggerShake(0.2, 7);
      }
      if (v.x < 690) return;
      v.x = 690;
      v.squash = 0.9;
      v.tiltV = 12;
      t.hush = true;
      sfx.scratch();
      fx.spawnParticles(v.x + 40, v.y + v.r, "#ffffff", 14, 220, 160);
      this.beat(1);
    } else if (t.beat === 1) {
      // Slowly looks round, straight at you.
      if (t.wait < 0.4) return;
      if (!t.focus) {
        t.focus = v;
        sfx.gasp();
        fx.spawnPopup(p.x, p.y - 62, "!", "#ffe047", 54);
        p.squash = 0.4;
      }
      v.pose.yaw += (AT_YOU - v.pose.yaw) * Math.min(1, dt * 9);
      if (t.wait > 1.4) this.beat(2);
    } else if (t.beat === 2) {
      v.squash = Math.min(0.9, t.wait * 2.4);
      if (t.wait < 0.4) return;
      t.focus = null;
      t.hush = false;
      this.throwSpike(-520, 15);
      this.beat(3);
    } else if (!t.hit) {
      const [spike] = s.entities.enemyBullets;
      if (spike) spike.y += (p.y - spike.y) * Math.min(1, dt * 7); // this one always gets you
      else this.throwSpike(-520, 15);
    } else {
      t.life = true;
      if (t.beat === 3 && t.wait > 0.7) {
        sfx.sneer();
        v.tiltV = 16;
        t.beat = 4;
      }
      if (t.wait > 1.5) this.next();
    }
  }

  dodge(dt) {
    const { state: s, sfx, fx } = this.ctx;
    const { tutorial: t, player: p } = s;
    const v = t.villain;
    if (v) {
      v.pose.yaw += (AWAY - v.pose.yaw) * Math.min(1, dt * 7);
      v.x += (t.spawned ? 620 : 150) * dt;
      if (v.x > GAME_W + 170) t.villain = null;
    }
    const [spike] = s.entities.enemyBullets;
    if (!t.spawned) {
      if (t.wait > 0.45) t.spawned = this.throwSpike(-SPIKE_SPEED, 14);
    } else if (!spike) {
      if (t.tapped && !t.hit) this.next();
      else Object.assign(t, FRESH);
    } else if (!t.tapped) {
      // Stays on a collision course however often you tap.
      spike.y += (this.meetY(spike.x, SPIKE_SPEED) - spike.y) * Math.min(1, dt * 6);
      if (spike.x - p.x > NEAR) return;
      spike.x = p.x + NEAR;
      // Not right after a wall bounce: a flip there would come straight back.
      if ((p.dir > 0 ? p.y - TOP_BOUND : BOTTOM_BOUND - p.y) < 45) return;
      spike.y = this.meetY(spike.x, SPIKE_SPEED);
      t.frozen = true;
    } else if (t.beat === 0) {
      t.beat = 1;
      fx.triggerSlowMo(0.45, 0.4);
    } else if (t.beat === 1 && !t.hit && spike.x < p.x - 20) {
      t.beat = 2;
      sfx.graze();
      fx.spawnGrazeArc(p.x, p.y, spike.x, spike.y, true);
      fx.spawnPopup(p.x + 130, Math.max(120, p.y - 30), "CLOSE!", "#8ff0ff", 48);
    }
  }

  // Red hurts, gold is yours. It needs no words: it flies right to you.
  gold(dt) {
    const { state: s, combat } = this.ctx;
    const { tutorial: t, player: p } = s;
    const [coin] = s.entities.enemyBullets;
    if (!t.spawned) {
      if (t.wait > 0.25) t.spawned = combat.addEnemyBullet({ x: GAME_W, y: p.y, vx: -COIN_SPEED, vy: 0, r: 13, isParryOrb: true });
    } else if (coin) {
      coin.y += (p.y - coin.y) * Math.min(1, dt * 9);
    } else if (t.beat === 0) {
      this.beat(1);
    } else if (t.wait > 0.8) {
      this.next();
    }
  }

  shoot() {
    const { state: s, sfx, fx } = this.ctx;
    const { tutorial: t, player: p } = s;
    const [chick] = s.entities.enemies;
    if (!t.spawned) {
      p.jam = 0.1; // no shots before there is something to see
      if (t.wait > 0.25) this.chicks([690], 1);
    } else if (chick) {
      if (t.wait < 0.9) p.jam = 0.1;
      else if (t.beat === 0) {
        t.beat = 1;
        t.frozen = true;
        p.jam = 0;
      }
      t.last = { x: chick.x, y: chick.y };
      for (const b of s.entities.playerBullets) b.homing = 14; // the first shot never misses
    } else if (!t.tapped) {
      Object.assign(t, { tapped: true, wait: 0 });
      const { x, y } = t.last;
      fx.spawnImpact(x, y, 58, "#ffe047");
      fx.spawnPopup(x + 10, y - 50, "BONK!", "#ffe047", 46);
      fx.spawnParticles(x, y, "#ffd84a", 26, 340, 120);
      fx.triggerShake(0.18, 8);
      s.feedback.hitstop = 0.08;
      sfx.bonk();
    } else if (t.wait > 0.75) {
      this.next();
    }
  }

  smash() {
    const { state: s, sfx, fx, encounters } = this.ctx;
    const { tutorial: t, player: p } = s;
    const { enemies } = s.entities;
    if (!t.spawned) return this.chicks([520, 610, 700], 20);
    if (t.beat === 0) {
      if (p.dash?.hits || (t.tapped && !p.dash) || (t.wait > PATIENCE && !p.holding)) return this.beat(1);
      t.tapped = !!p.dash;
      if (!t.tapped) for (const e of enemies) e.hp = e.maxHp; // taps do not count
    } else if (enemies.length) {
      // One after the other, like dominoes.
      if (t.wait < 0.09) return;
      const n = 3 - enemies.length;
      const first = enemies.reduce((a, b) => (a.x < b.x ? a : b));
      first.smashed = true;
      first.bowled = n;
      fx.spawnImpact(first.x, first.y, 50 + n * 8, "#ffe047");
      encounters.launch(first, FLIGHTS[n].vx, FLIGHTS[n].vy);
      this.beat(1);
    } else if (t.beat === 1) {
      fx.spawnPopup(GAME_W / 2 + 60, 190, "STRIKE!", "#ff5fd2", 78);
      fx.triggerSlowMo(0.3, 0.4);
      fx.triggerShake(0.4, 12);
      sfx.strike();
      this.beat(2);
    } else if (t.wait > 0.9 && !p.dash) {
      this.next();
    }
  }

  // One ball, a crowd, and one right moment. A miss brings the next ball.
  risk(dt) {
    const { state: s, combat, encounters, fx, sfx } = this.ctx;
    const { tutorial: t, player: p, entities: { enemies, pickups } } = s;
    if (!t.spawned) {
      this.chicks(CROWD.map(({ x }) => x), 60);
      enemies.forEach((e, i) => Object.assign(e, { x: GAME_W + 60 + (i % 5) * 60, row: CROWD[i].y, stays: CROWD[i].y }));
      return;
    }
    const at = pickups.findIndex((k) => k.type === "risk");
    const ball = pickups[at];
    if (t.beat === 1) {
      if (t.wait > 1.3) this.next();
    } else if (!enemies.length) {
      fx.spawnPopup(GAME_W / 2, 330, "HIGH RISK, HIGH REWARD, BABY!", "#ffe047", 50);
      this.beat(1);
    } else if (t.tries === RISK_TRIES) {
      for (const e of [...enemies]) encounters.launch(e, 500, -200);
      this.beat(1);
    } else if (!ball) {
      if (t.wait < 0.9) return;
      pickups.push({ type: "risk", x: GAME_W + 30, y: p.y, vx: 0, vy: 0, r: RISK.r, phase: 0 });
      sfx.laserWarn();
    } else {
      for (const e of enemies) e.hp = e.maxHp; // only the ball counts
      const far = Math.hypot(ball.x - p.x, ball.y - p.y);
      ball.x -= RISK_SPEED * (far < RISK.ring + 15 ? 0.45 : 1) * dt;
      ball.y += (p.y - ball.y) * Math.min(1, dt * 9);
      if (far > ball.r + p.hurtR) return;
      pickups.splice(at, 1);
      combat.backfire();
      t.tries++;
      this.beat(0);
    }
  }

  taunt(dt) {
    const { state: s, sfx, fx, combat, game } = this.ctx;
    const { tutorial: t } = s;
    if (!t.villain) this.enter(GAME_W + 150, 290);
    const v = t.villain;
    this.shrugOff(v);
    if (t.beat < 4) {
      v.x += (700 - v.x) * Math.min(1, dt * 7);
      t.focus = t.beat ? v : null;
    }
    const at = (n, time) => t.beat === n && t.wait > time;
    if (at(0, 0.5)) {
      t.say = "CATCH ME IF YOU CAN, LOSER!";
      sfx.sneer();
      v.tiltV = 14;
      this.beat(1);
    } else if (at(1, 1.1)) {
      t.snack = { stolen: false };
      sfx.chew();
      v.squash = -0.8;
      fx.spawnParticles(v.x - 10, v.y - v.r, FRUITS[0].color, 18, 220);
      this.beat(2);
    } else if (at(2, 0.55)) {
      sfx.raspberry();
      v.squash = 0.8;
      v.tiltV = -16;
      this.beat(3);
    } else if (at(3, 0.75)) {
      t.say = t.focus = null;
      this.beat(4);
    } else if (t.beat === 4) {
      // Leans back, then he is gone.
      v.x -= 150 * dt;
      v.squash = 0.6;
      v.pose.yaw += (AWAY - v.pose.yaw) * Math.min(1, dt * 9);
      if (t.wait < 0.4) return;
      t.next = v.x;
      s.background.rush = 1500;
      sfx.spinKick();
      fx.triggerShake(0.3, 9);
      this.beat(5);
    } else if (t.beat === 5) {
      v.x += 1300 * dt;
      while (t.next < Math.min(v.x, GAME_W)) {
        combat.addEnemyBullet({ x: t.next, y: v.y + Math.sin(t.next * 0.03) * 34, vx: 0, vy: 0, r: 12 });
        t.next += 34;
      }
      if (v.x < GAME_W + 260) return;
      this.finish();
      game.toast("hero_3", "BIRDS GIVE CORNERS BACK!", 0);
    }
  }

  // Your shots bounce off. Not yet!
  shrugOff(v) {
    const { state: { entities: { playerBullets } }, sfx, fx } = this.ctx;
    for (let i = playerBullets.length - 1; i >= 0; i--) {
      const b = playerBullets[i];
      if (Math.hypot(b.x - v.x, b.y - v.y) > v.r + b.r) continue;
      playerBullets.splice(i, 1);
      sfx.shieldClink();
      fx.spawnParticles(b.x, b.y, "#d8c8ff", 3, 200);
    }
  }
}

// The first run opens with one small lesson per rule, then simply goes on. Time freezes when it is your turn.
import { GAME_W, TOP_BOUND, BOTTOM_BOUND, PARRY_RADIUS } from "../config.js";
import { predictPlayerY } from "../director/EvilGenius.js";

const DONE_KEY = "lastCorner_tutorialDone";
const MIDDLE = 270;
const SPIKE_SPEED = 300;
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

export const STEP = { flip: 0, dodge: 1, shoot: 2, hit: 3, gold: 4, smash: 5, done: 6 };
export const LESSON_SPEED = 150; // the ship is slower while you learn
const PATIENCE = 14; // seconds before the smash lesson lets you go without a smash

// What to do right now, or null while there is nothing to do.
export function lessonText({ step, spawned, frozen, tapped, wait }, p) {
  if (step === STEP.flip) return wait > 0 ? "TAP TO TURN!" : null;
  if (step === STEP.shoot && spawned) return "TAP TO SHOOT!";
  if (step === STEP.smash && spawned && !tapped && !p.charge) return "HOLD, THEN LET GO!";
  if (!frozen) return null;
  return { [STEP.dodge]: "TAP TO DODGE!", [STEP.hit]: "A HIT COSTS A CORNER!", [STEP.gold]: "TAP TO CATCH GOLD!" }[step];
}

// The first lesson waits for the name of the world to leave.
export const createTutorial = () => ({ step: 0, flips: 0, frozen: false, tapped: false, hit: false, spawned: false, wait: -2.2 });

export class Tutorial {
  constructor(ctx) {
    this.ctx = ctx;
  }

  onTap() {
    const t = this.ctx.state.tutorial;
    if (t.wait > 0) t.flips++;
    if (t.frozen) t.tapped = true;
    t.frozen = false;
  }

  next() {
    const t = this.ctx.state.tutorial;
    Object.assign(t, { step: t.step + 1, frozen: false, tapped: false, hit: false, spawned: false, wait: 0 });
    this.ctx.sfx.shapeUp();
  }

  // The run goes on from here, with what every run starts with.
  finish() {
    const { state: s, combat, encounters, game, pickups } = this.ctx;
    if (!s.tutorial) return;
    s.tutorial = null;
    game.clearEnemyThreats();
    for (const e of s.entities.enemies) encounters.launch(e, 500, -200);
    if (s.player.tier === 0) combat.gainTier();
    combat.grantBubble();
    pickups.spawnPresent();
  }

  // Three in a row on your line.
  flock() {
    for (const x of [600, 690, 780]) this.dodo(x, 20, GAME_W + x - 560);
  }

  // Where the ship will be when something flying at `speed` reaches it.
  meetY(fromX, speed) {
    const { player: p } = this.ctx.state;
    return predictPlayerY(p.y, p.dir, (fromX - p.x) / speed, this.ctx.director.playerSpeed, TOP_BOUND, BOTTOM_BOUND);
  }

  dodo(slotX, hp, startX) {
    this.ctx.state.entities.enemies.push({
      formationId: -1, pattern: "tutorial", archetype: "clay_dodo", x: startX, y: MIDDLE, slotX, slotY: MIDDLE,
      r: 26, hp, maxHp: hp, stage: "ENTER", holdTimer: Infinity, phase: 0, shootTimer: Infinity, fireInterval: Infinity,
      bulletSpeed: 0, exitVx: -200, hitFlash: 0, knockX: 0, squash: 0
    });
  }

  update(dt) {
    const s = this.ctx.state;
    const { tutorial: t, player: p } = s;
    const { enemies, enemyBullets } = s.entities;
    if (t.frozen) return;

    // A short breather between steps.
    t.wait += dt;
    if (t.wait < 0.8) return;

    if (t.step === STEP.flip) {
      if (t.flips >= 2) this.next();
    } else if (t.step === STEP.dodge) {
      const [spike] = enemyBullets;
      if (!t.spawned) {
        t.spawned = this.ctx.combat.addEnemyBullet({ x: GAME_W, y: this.meetY(GAME_W, SPIKE_SPEED), vx: -SPIKE_SPEED, vy: 0, r: 11 });
      } else if (spike) {
        if (!t.tapped) {
          // Stays on a collision course however often you tap.
          spike.y += (this.meetY(spike.x, SPIKE_SPEED) - spike.y) * Math.min(1, dt * 6);
          // Not right after a wall bounce: a flip there would come straight back.
          const room = p.dir > 0 ? p.y - TOP_BOUND : BOTTOM_BOUND - p.y;
          if (spike.x - p.x < 115 && room > 40) {
            spike.y = this.meetY(spike.x, SPIKE_SPEED);
            t.frozen = true;
          }
        }
      } else if (t.tapped && !t.hit) {
        this.next();
      } else {
        Object.assign(t, { spawned: false, tapped: false, hit: false });
      }
    } else if (t.step === STEP.shoot) {
      if (!t.spawned) {
        this.dodo(640, 3, GAME_W + 40);
        t.spawned = true;
      } else if (!enemies.length) {
        this.next();
      }
    } else if (t.step === STEP.hit) {
      const [spike] = enemyBullets;
      if (t.tapped) {
        this.next();
      } else if (t.hit) {
        // Lets the lost corner fly off first.
        if (t.wait > 0.7) t.frozen = true;
      } else if (!spike) {
        this.ctx.combat.addEnemyBullet({ x: GAME_W, y: p.y, vx: -260, vy: 0, r: 13 });
      } else {
        spike.y += (p.y - spike.y) * Math.min(1, dt * 20); // this one always gets you
      }
    } else if (t.step === STEP.gold) {
      const orb = enemyBullets.find((b) => b.isParryOrb);
      if (!enemies.length && !t.tapped) this.flock();
      if (!t.spawned) {
        p.parryBubbleProgress = 2; // one more makes the shield
        t.spawned = this.ctx.combat.addEnemyBullet({ x: 540, y: p.y, vx: -200, vy: 0, r: 12, isParryOrb: true });
      } else if (orb) {
        if (!t.tapped) {
          // Coin and dodos line up with you, so only the timing matters.
          orb.y += (p.y - orb.y) * Math.min(1, dt * 8);
          for (const e of enemies) e.y += (orb.y - e.y) * Math.min(1, dt * 10);
          if (Math.hypot(orb.x - p.x, orb.y - p.y) < PARRY_RADIUS - 4) t.frozen = true;
        }
      } else if (t.tapped && !t.hit) {
        this.next();
      } else {
        Object.assign(t, { spawned: false, tapped: false, hit: false });
      }
    } else if (t.step === STEP.smash) {
      // They stand on your row, and shots do nothing.
      if (!t.spawned && !enemies.length) this.flock();
      t.spawned = true;
      if (p.dash) t.tapped = true;
      else if (!t.tapped) for (const e of enemies) {
        e.hp = e.maxHp;
        e.y += (p.y - e.y) * Math.min(1, dt * 10);
      }
      if (!p.dash && (t.tapped || (t.wait > PATIENCE && !p.holding))) {
        if (p.tier === 0) this.ctx.combat.gainTier();
        this.next();
      }
    } else if (t.wait > 1.6) {
      this.finish();
      this.ctx.game.toast("hero_3", "BIRDS GIVE CORNERS BACK!", 0);
    }
  }
}

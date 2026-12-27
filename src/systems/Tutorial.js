// Practice by doing: time freezes at the right moment until you tap. No sentences, no damage.
import { GAME_W, TOP_BOUND, BOTTOM_BOUND, PARRY_RADIUS } from "../config.js";
import { predictPlayerY } from "../director/EvilGenius.js";

const DONE_KEY = "lastCorner_tutorialDone";
const MIDDLE = 270;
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

// steps: 0 flip, 1 dodge a spike, 2 shoot a dodo, 3 flip into gold, 4 hold and smash, 5 finish
export const createTutorial = () => ({ step: 0, flips: 0, frozen: false, tapped: false, hit: false, spawned: false, wait: 0 });

export class Tutorial {
  constructor(ctx) {
    this.ctx = ctx;
  }

  onTap() {
    const t = this.ctx.state.tutorial;
    t.flips++;
    if (t.frozen) t.tapped = true;
    t.frozen = false;
  }

  next() {
    const t = this.ctx.state.tutorial;
    Object.assign(t, { step: t.step + 1, frozen: false, tapped: false, hit: false, spawned: false, wait: 0 });
    this.ctx.sfx.shapeUp();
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

    if (t.step === 0) {
      if (t.flips >= 2) this.next();
    } else if (t.step === 1) {
      const [spike] = enemyBullets;
      if (!t.spawned) {
        t.spawned = this.ctx.combat.addEnemyBullet({ x: GAME_W, y: this.meetY(GAME_W, 200), vx: -200, vy: 0, r: 11 });
      } else if (spike) {
        if (!t.tapped) {
          // Stays on a collision course however often you tap.
          spike.y += (this.meetY(spike.x, 200) - spike.y) * Math.min(1, dt * 6);
          // Not right after a wall bounce: a flip there would come straight back.
          const room = p.dir > 0 ? p.y - TOP_BOUND : BOTTOM_BOUND - p.y;
          if (spike.x - p.x < 115 && room > 40) {
            spike.y = this.meetY(spike.x, 200);
            t.frozen = true;
          }
        }
      } else if (t.tapped && !t.hit) {
        this.next();
      } else {
        Object.assign(t, { spawned: false, tapped: false, hit: false });
      }
    } else if (t.step === 2) {
      if (!t.spawned) {
        this.dodo(640, 3, GAME_W + 40);
        t.spawned = true;
      } else if (!enemies.length) {
        this.next();
      }
    } else if (t.step === 3) {
      const orb = enemyBullets.find((b) => b.isParryOrb);
      if (!enemies.length && !t.tapped) for (const x of [600, 690, 780]) this.dodo(x, 30, GAME_W + x - 560);
      if (!t.spawned) {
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
    } else if (t.step === 4) {
      // They stand on your row, and shots do nothing.
      if (!t.spawned && !enemies.length) for (const x of [600, 690, 780]) this.dodo(x, 30, GAME_W + x - 560);
      t.spawned = true;
      if (p.dash) t.tapped = true;
      else if (!t.tapped) for (const e of enemies) {
        e.hp = e.maxHp;
        e.y += (p.y - e.y) * Math.min(1, dt * 10);
      }
      if (t.tapped && !p.dash) {
        if (enemies.length) for (const e of enemies.splice(0)) this.ctx.fx.spawnParticles(e.x, e.y, "#ffffff", 12, 200);
        this.next();
      }
    } else if (t.wait > 1.8) {
      setTutorialDone(true);
      this.ctx.game.startRun();
    }
  }
}

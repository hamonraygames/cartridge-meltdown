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

// steps: 0 flip, 1 dodge a spike, 2 shoot a dodo, 3 flip into gold, 4 finish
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
        const y = this.meetY(GAME_W, 200);
        // Only when a flip leads to open space instead of bouncing back off a wall.
        const goingDown = predictPlayerY(p.y, p.dir, (GAME_W - p.x) / 200 + 0.02, this.ctx.director.playerSpeed, TOP_BOUND, BOTTOM_BOUND) > y;
        if (goingDown ? y > 300 && y < 460 : y < 270 && y > 110) {
          t.spawned = this.ctx.combat.addEnemyBullet({ x: GAME_W, y, vx: -200, vy: 0, r: 11 });
        }
      } else if (spike) {
        if (!t.tapped && spike.x - p.x < 115) t.frozen = true;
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
      if (!enemies.length && !t.tapped) for (const x of [600, 690, 780]) this.dodo(x, 45, GAME_W + x - 560);
      if (!t.spawned) {
        // Launched so ship and orb meet in the middle, in front of the row of dodos.
        if (Math.abs(this.meetY(540, 200) - MIDDLE) < 8) {
          t.spawned = this.ctx.combat.addEnemyBullet({ x: 540, y: MIDDLE, vx: -200, vy: 0, r: 12, isParryOrb: true });
        }
      } else if (orb) {
        if (!t.tapped && Math.hypot(orb.x - p.x, orb.y - p.y) < PARRY_RADIUS - 4) t.frozen = true;
      } else if (t.tapped && !t.hit) {
        this.next();
      } else {
        Object.assign(t, { spawned: false, tapped: false, hit: false });
      }
    } else if (t.wait > 1.8) {
      setTutorialDone(true);
      this.ctx.game.startRun();
    }
  }
}

// One button, a different job for each boss. (The DJ's trick, the world flip, lives in updateBoss.)
//   egg    time it: bat the egg back until the boss misses
//   stare  hold still: any tap while it watches gets you shot
//   mash   go wild: break the Perfect Circle
import { GAME_W, GAME_H, PARRY_RADIUS } from "../config.js";

const EGG_RETURNS = 4;
const STARE_WARN = 1.1;
const STARE_WATCH = 2;
const MASH_TAPS = 18;
const MASH_TIME = 6;

export class BossTricks {
  constructor(ctx) {
    this.ctx = ctx;
  }

  get trick() {
    const { boss } = this.ctx.state.encounter;
    return boss && !boss.dying ? boss.trick : null;
  }

  shout(text, color, size = 74) {
    this.ctx.fx.spawnPopup(GAME_W / 2, GAME_H * 0.32, text, color, size);
  }

  // The boss reached half health.
  onPhaseBreak(boss) {
    if (boss.bossType === "rex_cluck") this.startEgg(boss);
    if (boss.bossType === "mecha_rooster") boss.stareNext = true;
  }

  // The boss is about to start a new attack. Returns true if it does a trick instead.
  onShowtimeEnd(boss) {
    if (!boss.stareNext || this.ctx.state.player.overdriveTimer > 0) return false;
    boss.stareNext = false;
    boss.stareIn = 2; // attacks until it tries again
    boss.trick = { kind: "stare", left: STARE_WARN + STARE_WATCH, watching: false };
    this.ctx.game.clearEnemyThreats();
    this.ctx.sfx.stareWarn();
    this.shout("DON'T TAP!", "#ff3b5c");
    return true;
  }

  // The last hit on the Perfect Circle. Returns true if the fight is not over yet.
  onLastHit(boss) {
    if (boss.bossType !== "perfect_circle" || boss.broken) return false;
    const { state: s, fx, sfx, game } = this.ctx;
    boss.hp = 1;
    if (boss.trick?.kind === "mash") return true; // shots that were still in the air
    boss.trick = { kind: "mash", taps: 0, need: MASH_TAPS, left: MASH_TIME };
    s.player.overdriveTimer = 0;
    game.clearEnemyThreats();
    sfx.giant();
    fx.triggerSlowMo(0.5, 0.3);
    this.shout("BREAK IT!", "#ffe047", 84);
    return true;
  }

  startEgg(boss) {
    boss.trick = { kind: "egg", x: boss.x - 70, y: boss.y, speed: 330, dir: -1, returns: 0, need: EGG_RETURNS + Math.min(3, boss.loop), spin: 0 };
    this.ctx.sfx.eggHit(0);
    this.shout("EGG TENNIS!", "#fff1d0", 70);
  }

  /** Returns true when the tap was used up and must not flip the ship. */
  onTap() {
    const t = this.trick;
    if (!t) return false;
    const { state: s, fx, sfx, combat } = this.ctx;
    const p = s.player;
    if (t.kind === "egg" && t.dir < 0 && Math.hypot(t.x - p.x, t.y - p.y) < PARRY_RADIUS + 46) {
      this.returnEgg(t);
    } else if (t.kind === "stare" && t.watching) {
      s.encounter.boss.trick = null;
      this.shout("SAW YOU!", "#ff3b5c");
      sfx.laserFire();
      p.invuln = 0;
      combat.damagePlayer();
    } else if (t.kind === "mash") {
      this.mash(t);
      return true;
    }
    return false;
  }

  returnEgg(t) {
    const { fx, sfx, game } = this.ctx;
    t.dir = 1;
    t.returns++;
    t.speed *= 1.2;
    game.addScore(400 * t.returns);
    sfx.eggHit(t.returns);
    fx.triggerShake(0.16, 7);
    fx.triggerSlowMo(0.12, 0.4);
    fx.spawnRing(t.x, t.y, 14, 110, "#fff1d0", 0.3);
    fx.spawnPopup(t.x + 60, t.y - 50, `${t.returns}!`, "#ffe047", 30 + t.returns * 5);
  }

  mash(t) {
    const { state: s, fx, sfx, game } = this.ctx;
    const { boss } = s.encounter;
    t.taps++;
    boss.squash = 1.2;
    boss.hitFlash = 0.06;
    s.player.x -= 34;
    game.addScore(300);
    sfx.mash(t.taps / t.need);
    fx.triggerShake(0.14, 5 + t.taps * 0.6);
    fx.spawnBrokenPolygonShards(boss.x - boss.r * 0.7, boss.y, t.taps % 2 ? "#ffcf3f" : "#b678ff", 3);
    fx.spawnParticles(boss.x - boss.r * 0.7, boss.y, "#ffffff", 6, 280);
    if (t.taps < t.need) return;
    boss.trick = null;
    boss.broken = true;
    boss.hp = 0;
    game.addScore(Math.round(t.left * 2000));
  }

  /** Returns true while the trick replaces the boss's normal attacks. */
  update(boss, dt) {
    const t = this.trick;
    if (!t) return false;
    if (t.kind === "egg") this.updateEgg(boss, t, dt);
    else if (t.kind === "stare") this.updateStare(boss, t, dt);
    else this.updateMash(boss, t, dt);
    return true;
  }

  updateEgg(boss, t, dt) {
    const { state: s, combat, fx, sfx, pickups } = this.ctx;
    const p = s.player;
    const goal = t.dir < 0 ? p : boss;
    t.x += t.dir * t.speed * dt;
    // It always finds you, so only the timing matters.
    t.y += (goal.y - t.y) * Math.min(1, dt * 7);
    t.spin += t.dir * t.speed * 0.012 * dt;

    if (t.dir < 0 && p.overdriveTimer > 0 && t.x < p.x + 110) {
      this.returnEgg(t);
    } else if (t.dir < 0 && t.x < p.x + 24) {
      boss.trick = null;
      fx.spawnJuiceSplatter(p.x, p.y, "#ffd23f");
      sfx.juiceSplat(1);
      combat.damagePlayer();
    } else if (t.dir > 0 && t.x > boss.x - boss.r) {
      boss.squash = 1.4;
      if (t.returns < t.need) {
        t.dir = -1;
        sfx.eggHit(t.returns);
        fx.triggerShake(0.1, 5);
        return;
      }
      boss.trick = null;
      boss.hp -= boss.maxHp * 0.3;
      boss.hitFlash = 0.25;
      boss.beat = "RECOVERY";
      boss.beatTimer = 2.4;
      s.feedback.hitstop = 0.12;
      sfx.bigBoom(4);
      sfx.strike();
      fx.triggerShake(0.6, 15);
      fx.spawnJuiceSplatter(boss.x, boss.y, "#ffd23f");
      fx.spawnJuiceSplatter(boss.x - 40, boss.y + 40, "#fff1d0");
      fx.spawnRing(boss.x, boss.y, 20, 320, "#ffd23f", 0.5);
      pickups.spawnBurst(boss.x - 60, boss.y, 12);
      this.shout("OMELETTE!", "#ffd23f", 82);
      this.ctx.game.addScore(4000);
    }
  }

  updateStare(boss, t, dt) {
    t.left -= dt;
    if (!t.watching && t.left <= STARE_WATCH) {
      t.watching = true;
      this.ctx.sfx.stare();
    }
    // A gun pod broken by a late shot drops a coin; nothing may force a tap now.
    if (t.watching) this.ctx.game.clearEnemyThreats();
    if (t.left > 0) return;
    boss.trick = null;
    boss.beat = "RECOVERY";
    boss.beatTimer = 2.6;
    this.ctx.sfx.shapeUp();
    this.ctx.game.addScore(2500);
    this.ctx.pickups.spawnBurst(boss.x - 60, boss.y, 8);
    this.shout("NICE NERVES!", "#52ff9c", 64);
  }

  updateMash(boss, t, dt) {
    const { state: s, sfx } = this.ctx;
    const p = s.player;
    boss.hp = 1;
    boss.y += (GAME_H / 2 - boss.y) * Math.min(1, dt * 5);
    p.x += (boss.x - 165 - p.x) * Math.min(1, dt * 9);
    p.y += (boss.y - p.y) * Math.min(1, dt * 9);
    p.giant += (0.45 - p.giant) * Math.min(1, dt * 6);
    t.left -= dt;
    if (t.left > 0) return;
    // Too slow: it pulls itself together and you try again.
    boss.trick = null;
    boss.hp = boss.maxHp * 0.18;
    boss.beat = "SHOWTIME";
    boss.beatTimer = 1;
    p.invuln = 1.5;
    sfx.worldFlip();
    this.shout("IT HEALED!", "#ff5fd2", 64);
  }
}

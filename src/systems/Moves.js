// Moves hidden in the rhythm of the one button.
//   tap, tap, hold          uppercut: the smash lifts everyone above and below what it hits
//   three quick taps, rest  spin kick: sends the spikes around you back
//   flip at the last moment counter: the spike goes back and the same tap fires a huge shot
import { GAME_H, isEnemyVulnerable } from "../config.js";
import { SLOWED } from "./Smash.js";

const QUICK = 0.22; // seconds between taps that belong together
const KICK = { reach: 135, rest: 2.5 };
const LAST_MOMENT = 0.17; // seconds before the hit
const COUNTER_REST = 0.7;
const MISSED = 0.5; // seconds a tap at nothing rules out a counter, so mashing never finds one

export const createMoves = () => ({ taps: 0, since: 9, kickRest: 0, counterRest: 0, kick: 0 });

export class Moves {
  constructor(ctx) {
    this.ctx = ctx;
  }

  onTap() {
    const { moves } = this.ctx.state.player;
    moves.taps = moves.since < QUICK ? moves.taps + 1 : 1;
    moves.since = 0;
  }

  update(dt) {
    const { player: p, tutorial } = this.ctx.state;
    const { moves } = p;
    moves.since += dt;
    moves.kick = Math.max(0, moves.kick - dt * 2.6);
    moves.kickRest -= dt;
    moves.counterRest -= dt;
    const free = !tutorial && !p.jam && !p.holding && !p.dash && p.giant < 0.05 && !p.weapon?.head;
    if (moves.taps === 3 && moves.since > QUICK && moves.kickRest <= 0 && free && this.kickable) this.kick();
    if (moves.since > QUICK && !p.holding) moves.taps = 0;
  }

  near(x, y, r = 0) {
    const { player: p } = this.ctx.state;
    return Math.hypot(x - p.x, y - p.y) < KICK.reach + r;
  }

  // Fast tapping with nobody around is just fast tapping.
  get kickable() {
    const { entities, encounter: { boss } } = this.ctx.state;
    return entities.enemyBullets.some((b) => !b.isParryOrb && this.near(b.x, b.y, b.r))
      || entities.enemies.some((e) => isEnemyVulnerable(e) && this.near(e.x, e.y, e.r))
      || (!!boss && !boss.dying && this.near(boss.x, boss.y, boss.r));
  }

  get uppercut() {
    return !this.ctx.state.tutorial && this.ctx.state.player.moves.taps === 3;
  }

  // A run counts them all, the saved game only needs to know you have found it.
  found(what) {
    const { state: s, game } = this.ctx;
    s.run[what]++;
    if (!s.meta.data.counts[what]) game.count(what);
  }

  // Sends a spike back to where it came from.
  sendBack(b, dmg) {
    this.ctx.combat.addPlayerBullet(b.x, b.y, 950, 0, dmg, 9, "#ffe047", "blast", true, 4);
    this.ctx.fx.spawnParticles(b.x, b.y, "#ffe047", 6, 220);
  }

  kick() {
    const { state: s, combat, fx, sfx, game } = this.ctx;
    const { player: p } = s;
    p.moves.kick = 1;
    p.moves.kickRest = KICK.rest;
    p.invuln = Math.max(p.invuln, 0.12);
    this.found("kicks");
    const spikes = s.entities.enemyBullets;
    for (let i = spikes.length - 1; i >= 0; i--) {
      const b = spikes[i];
      if (b.isParryOrb || !this.near(b.x, b.y, b.r)) continue;
      spikes.splice(i, 1);
      this.sendBack(b, 5 + p.tier);
      game.addScore(150);
    }
    combat.hitAll((x, y, r) => this.near(x, y, r), 8 + p.tier * 2, "#8dff8a");
    sfx.spinKick();
    fx.triggerShake(0.16, 7);
    fx.spawnRing(p.x, p.y, 20, KICK.reach, "#8dff8a", 0.3);
    fx.spawnPopup(p.x + 70, p.y - 52, "SPIN KICK!", "#8dff8a", 34);
  }

  // The spike that would have hit you a blink from now.
  threat() {
    const { state: s, director } = this.ctx;
    const { player: p } = s;
    const speed = p.dir * director.playerSpeed * (p.charge ? SLOWED : 1);
    return s.entities.enemyBullets.find((b) => {
      if (b.isParryOrb) return false;
      const x = b.x - p.x, y = b.y - p.y, vx = b.vx, vy = (b.vy || 0) - speed;
      const t = Math.max(0, Math.min(LAST_MOMENT, -(x * vx + y * vy) / (vx * vx + vy * vy)));
      return Math.hypot(x + vx * t, y + vy * t) < b.r + p.hurtR;
    });
  }

  /** Returns true if this tap came at the very last moment. */
  counter() {
    const { state: s, combat, fx, sfx, game } = this.ctx;
    const { player: p } = s;
    if (s.tutorial || p.invuln > 0 || p.dash || p.giant > 0.05 || p.moves.counterRest > 0) return false;
    const spike = this.threat();
    if (!spike) {
      p.moves.counterRest = MISSED;
      return false;
    }
    const spikes = s.entities.enemyBullets;
    spikes.splice(spikes.indexOf(spike), 1);
    this.sendBack(spike, 9 + p.tier * 2);
    p.moves.counterRest = COUNTER_REST;
    this.found("counters");
    game.addScore(1000);
    s.feedback.hitstop = 0.08;
    fx.triggerSlowMo(0.5, 0.35);
    fx.triggerEdgeFlash("#8ff0ff", 0.3);
    fx.spawnRing(p.x, p.y, 14, 170, "#8ff0ff", 0.4);
    fx.spawnImpact(spike.x, spike.y, 46, "#8ff0ff");
    fx.spawnPopup(p.x + 150, Math.max(110, Math.min(GAME_H - 90, p.y - 40)), "COUNTER!", "#8ff0ff", 52);
    sfx.counter();
    return true;
  }
}

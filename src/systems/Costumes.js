// Costumes sit in the weapon slot, but change what your one button does.
//   commando  a big gun fires by itself; a tap still fires your own shot
//   samurai   a tap dashes along the row and cuts everything on it, spikes too
//   ninja     a tap throws kunai that stick, then burst
import { GAME_W } from "../config.js";

const GUN_REST = 0.09;
const BLADE = 62; // half the height of a cut
const SLASH_TIME = 0.24;
const KUNAI_BURST = 66;

export class Costumes {
  constructor(ctx) {
    this.ctx = ctx;
  }

  // Puts any weapon in the slot, costume or not.
  arm(weapon) {
    const p = this.ctx.state.player;
    this.disarm();
    p.weapon = weapon;
    p.weaponTimer = weapon.time;
    p.armAim = p.armRest = p.armFlash = 0;
    if (weapon.head) this.ctx.game.toast(weapon.model, weapon.hint, 0);
  }

  // The headgear flies off.
  disarm() {
    const { state: s, fx, sfx } = this.ctx;
    const p = s.player;
    const old = p.weapon;
    p.weapon = null;
    if (!old?.head) return;
    s.entities.tumblers.push({ archetype: old.head, x: p.x, y: p.y - 24, vx: -90, vy: -420, r: p.visualR * (1 + p.giant * 3.2), rot: 0, spin: -8, hits: 0, power: 0, chain: 0, age: 0 });
    sfx.costumeOff();
    fx.spawnRing(p.x, p.y, 10, 90, old.color, 0.35);
    fx.spawnParticles(p.x, p.y, "#ffffff", 18, 200);
  }

  update(dt) {
    const p = this.ctx.state.player;
    if (p.weaponTimer > 0) {
      p.weaponTimer -= dt;
      if (p.weaponTimer <= 0) this.disarm();
    }
    p.armFlash = Math.max(0, p.armFlash - dt * 14);
    if (p.slash && (p.slash.left -= dt) <= 0) p.slash = null;
    if (p.weapon?.id === "commando") this.fireGun(dt);
    this.updateKunai(dt);
  }

  fireGun(dt) {
    const { state: s, combat, fx, sfx } = this.ctx;
    const p = s.player;
    p.armRest -= dt;
    // Boss tricks are won with the button, so the gun waits.
    const target = s.encounter.boss?.trick ? null : combat.findNearestTargetAhead(p.x, p.y, 760);
    const turn = (target ? Math.atan2(target.y - p.y, target.x - p.x) : 0) - p.armAim;
    p.armAim += turn * Math.min(1, dt * 16);
    if (!target || p.armRest > 0 || Math.abs(turn) > 0.3) return;
    p.armRest = GUN_REST;
    p.armFlash = 1;
    const big = 1 + p.giant * 3.2;
    const a = p.armAim + (Math.random() - 0.5) * 0.08;
    combat.addPlayerBullet(p.x + Math.cos(a) * 44 * big, p.y + 9 * big + Math.sin(a) * 44 * big, Math.cos(a) * 1250, Math.sin(a) * 1250,
      1.1 + p.tier * 0.2, 5, "#ffd23f", "tracer", false, 0, 0.3);
    fx.spawnShell(p.x + 4, p.y + 4);
    sfx.gunShot();
  }

  // The hero is at the far end of the cut at once, then slides back (see recoilX).
  slash() {
    const { state: s, combat, fx, sfx, game } = this.ctx;
    const p = s.player;
    const { boss } = s.encounter;
    const inRow = (x, y, r) => x > p.x - 30 && Math.abs(y - p.y) < BLADE + r;
    const hits = combat.hitAll(inRow, 17 + p.tier * 4, "#dff6ff");
    for (const { e } of hits) {
      if (!e || e.hp > 0) continue;
      e.cut = true;
      e.launch = { vx: 240, vy: -160 };
    }
    const spikes = s.entities.enemyBullets;
    for (let i = spikes.length - 1; i >= 0; i--) {
      const b = spikes[i];
      if (b.isParryOrb || !inRow(b.x, b.y, -14)) continue;
      spikes.splice(i, 1);
      fx.spawnParticles(b.x, b.y, "#ff5c77", 6, 180);
      game.addScore(40);
    }
    const end = hits.some((h) => h.stops) ? boss.x - boss.r - 50 : Math.min(GAME_W - 60, Math.max(p.x + 230, ...hits.map((h) => h.x + 40)));
    p.recoilX = p.x - end;
    p.slash = { left: SLASH_TIME, from: p.x, y: p.y };
    p.burstCooldown = 0.34;
    sfx.slash(hits.length);
    if (!hits.length) return;
    s.feedback.hitstop = 0.07;
    fx.triggerShake(0.14, 7);
  }

  throwKunai(tilt) {
    const { state: s, combat, sfx } = this.ctx;
    const p = s.player;
    for (let i = -2; i <= 2; i++) {
      const a = tilt + i * 0.15;
      combat.addPlayerBullet(p.x + 22, p.y, Math.cos(a) * 1100, Math.sin(a) * 1100, 1 + p.tier * 0.2, 9, "#c9d2ff", "kunai", false, 2.4, 0.5);
    }
    p.armFlash = 1;
    sfx.throwKunai();
  }

  stick(b, target) {
    const { kunai } = this.ctx.state.player;
    kunai.push({ target, dx: b.x - target.x, dy: b.y - target.y, x: b.x, y: b.y, rot: Math.atan2(b.vy, b.vx), fuse: 0.4 + (kunai.length % 5) * 0.06 });
    this.ctx.sfx.stick();
  }

  updateKunai(dt) {
    const { state: s, combat, fx, sfx } = this.ctx;
    const p = s.player;
    for (let i = p.kunai.length - 1; i >= 0; i--) {
      const k = p.kunai[i];
      k.fuse -= dt;
      if (k.target.hp > 0) {
        k.x = k.target.x + k.dx;
        k.y = k.target.y + k.dy;
      } else {
        k.fuse = Math.min(k.fuse, 0.08); // one burst sets off the next
      }
      if (k.fuse > 0) continue;
      p.kunai.splice(i, 1);
      combat.hitAll((x, y, r) => Math.hypot(x - k.x, y - k.y) < KUNAI_BURST + r * 0.5, 2.8 + p.tier * 0.6, "#b9a4ff");
      sfx.kunaiBurst();
      fx.triggerShake(0.08, 4);
      fx.spawnRing(k.x, k.y, 8, KUNAI_BURST, "#a78bff", 0.26);
      fx.spawnParticles(k.x, k.y, "#ffe9a0", 8, 260);
    }
  }
}

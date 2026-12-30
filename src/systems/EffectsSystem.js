/**
 * LAST CORNER: SHAPE UP! — systems/EffectsSystem.js
 * ---------------------------------------------------------------------------
 * Owns every pure-visual collection (particles, rings, splatters, shards,
 * dodge ripples, graze arcs, floating text) plus the screen-feel feedback
 * state (shake, edge flash, slow-mo, hitstop is owned by Game).
 *
 * Rules:
 *  - All visual randomness (e.g. the graze-arc lightning midpoint) is
 *    generated HERE, at spawn/update time — never during rendering.
 *  - Every collection is hard-capped at its boundary.
 * ---------------------------------------------------------------------------
 */
import {
  GAME_W,
  GAME_H,
  isEnemyVulnerable,
  MAX_PARTICLES,
  MAX_RINGS,
  MAX_SPLATTERS,
  MAX_BROKEN_SHARDS,
  MAX_DODGE_RIPPLES,
  MAX_GRAZE_ARCS
} from "../config.js";
import { CALM, JELLY, STIFF, SCENERY, shudder } from "./springs.js";

const SHED_TIME = 0.9; // seconds snow falls from the trees

// The HUD's shape meter, in playfield pixels.
const REWARD_X = 90;
const REWARD_Y = 58;

export class EffectsSystem {
  /** @param {import("../Game.js").GameContext} ctx shared game context */
  constructor(ctx) {
    this.ctx = ctx;
  }

  // -------------------------------------------------------------------
  // Screen-feel feedback triggers
  // -------------------------------------------------------------------
  triggerShake(duration, mag) {
    const fb = this.ctx.state.feedback;
    const { shake } = this.ctx.state.meta.data;
    if (mag > 5) this.ctx.game.buzz(mag * 4);
    if (!shake) return;
    if (CALM) mag *= 0.25;
    fb.shakeTime = Math.max(fb.shakeTime, duration);
    fb.shakeMag = Math.max(fb.shakeMag, mag);
  }

  triggerEdgeFlash(color, duration = 0.28) {
    const fb = this.ctx.state.feedback;
    fb.edgeFlashColor = color;
    fb.edgeFlashTimer = Math.max(fb.edgeFlashTimer, duration);
  }

  triggerSlowMo(duration, scale) {
    const fb = this.ctx.state.feedback;
    if (duration > fb.slowMoTimer || scale < fb.slowMoScale) {
      fb.slowMoTimer = Math.max(fb.slowMoTimer, duration);
      fb.slowMoScale = Math.min(fb.slowMoScale, scale);
    }
  }

  // -------------------------------------------------------------------
  // Wobbles
  // -------------------------------------------------------------------
  // A shot jiggles what it hits: harder for a bigger shot, tipped by where it lands.
  jiggle(thing, shot) {
    thing.squash = 0.7 + Math.min(0.9, shot.dmg * 0.1);
    thing.squashV = 0;
    thing.tiltV = ((thing.y - shot.y) / thing.r) * 7;
    shudder(this.ctx.state.entities.enemies, thing.x, thing.y, 50);
  }

  /** Everything around feels a blast; a big one also shakes the scenery. */
  blast(x, y, reach) {
    const { entities, background: bg, meta } = this.ctx.state;
    shudder(entities.enemies, x, y, reach);
    shudder(entities.enemyBullets, x, y, reach);
    shudder(entities.pickups, x, y, reach);
    if (reach < 90 || CALM || !meta.data.shake) return;
    shudder(bg.sway, x, GAME_H / 2, reach * 3);
    if (bg.shed <= 0) bg.shed = SHED_TIME;
  }

  updateWobbles(dt) {
    const { player: p, entities, encounter, tutorial, background: bg } = this.ctx.state;
    const boss = encounter.boss || tutorial?.villain;
    for (const material of [JELLY, STIFF, SCENERY]) material.prepare(dt);
    JELLY.move(p);
    JELLY.move(p.hat);
    for (const e of entities.enemies) (e.closed || !isEnemyVulnerable(e) ? STIFF : JELLY).move(e);
    for (const b of entities.enemyBullets) JELLY.move(b);
    for (const k of entities.pickups) JELLY.move(k);
    for (const column of bg.sway) SCENERY.move(column);
    if (bg.shed > 0) bg.shed -= dt;
    if (!boss) return;
    (boss.beat === "SHOWTIME" ? STIFF : JELLY).move(boss);
    for (const w of boss.wings || []) {
      w.tiltV = (w.tiltV || 0) + (boss.squashV || 0) * dt * 6; // the pods hang on the body
      JELLY.move(w);
    }
  }

  // Green sparks that fly from a kill into the shape meter.
  spawnReward(x, y, count) {
    const rewards = this.ctx.state.effects.rewards;
    for (let i = 0; i < count && rewards.length < 40; i++) {
      const a = Math.random() * Math.PI * 2;
      rewards.push({ x, y, fromX: x + Math.cos(a) * 30, fromY: y + Math.sin(a) * 30, t: -i * 0.04 });
    }
  }

  // -------------------------------------------------------------------
  // Spawners (all capped)
  // -------------------------------------------------------------------
  spawnRing(x, y, startR, endR, color, life = 0.35) {
    const rings = this.ctx.state.effects.rings;
    if (rings.length >= MAX_RINGS) rings.shift();
    this.blast(x, y, endR);
    rings.push({ x, y, r: startR, startR, endR, color, life, maxLife: life });
  }

  spawnParticles(x, y, color, count, speed = 180, biasVx = 0) {
    const particles = this.ctx.state.effects.particles;
    count = Math.min(count, MAX_PARTICLES - particles.length);
    if (count <= 0) return;

    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = speed * (0.35 + Math.random() * 0.85);
      particles.push({
        x,
        y,
        vx: Math.cos(a) * sp + biasVx,
        vy: Math.sin(a) * sp,
        life: 0.22 + Math.random() * 0.32,
        maxLife: 0.55,
        size: 2.5 + Math.random() * 4,
        color
      });
    }
  }

  spawnJuiceSplatter(x, y, color) {
    const splatters = this.ctx.state.effects.splatters;
    if (splatters.length >= MAX_SPLATTERS) splatters.shift();
    const blobs = [];
    const blobCount = 12;
    for (let i = 0; i < blobCount; i++) {
      const a = (i / blobCount) * Math.PI * 2 + Math.random() * 0.35;
      const dist = 18 + Math.random() * 68;
      blobs.push({
        dx: Math.cos(a) * dist,
        dy: Math.sin(a) * dist,
        r: 12 + Math.random() * 24
      });
    }
    splatters.push({ x, y, color, blobs, life: 7.5, maxLife: 7.5 });
  }

  spawnBrokenPolygonShards(x, y, color, count = 8) {
    const shards = this.ctx.state.effects.brokenShards;
    for (let i = 0; i < count; i++) {
      if (shards.length >= MAX_BROKEN_SHARDS) shards.shift();
      const a = Math.random() * Math.PI * 2;
      const sp = 140 + Math.random() * 190;
      shards.push({
        x,
        y,
        vx: Math.cos(a) * sp - 45,
        vy: Math.sin(a) * sp - 110,
        rot: Math.random() * Math.PI * 2,
        vRot: (Math.random() - 0.5) * 14,
        size: 6 + Math.random() * 7,
        color,
        life: 1.05,
        maxLife: 1.05
      });
    }
  }

  // The corner a hit has cost you.
  spawnLostCorner(x, y) {
    const shards = this.ctx.state.effects.brokenShards;
    if (shards.length >= MAX_BROKEN_SHARDS) shards.shift();
    shards.push({ x, y, vx: -40, vy: -460, rot: 0, vRot: -11, size: 26, corner: true, life: 1.5, maxLife: 1.5 });
  }

  // An empty case, thrown out of the commando's gun.
  spawnShell(x, y) {
    const shards = this.ctx.state.effects.brokenShards;
    if (shards.length >= MAX_BROKEN_SHARDS) shards.shift();
    shards.push({ x, y, vx: -60 - Math.random() * 120, vy: -200 - Math.random() * 120, rot: 0, vRot: 18, size: 7, shell: true, color: "#ffc93a", life: 0.7, maxLife: 0.7 });
  }

  // Floating words and numbers.
  spawnPopup(x, y, text, color, size) {
    const popups = this.ctx.state.effects.popups;
    if (popups.length >= 24) popups.shift();
    const life = size > 30 ? 1.1 : 0.7;
    popups.push({ x, y, text, color, size, life, maxLife: life });
  }

  // A comic-book star where a punch lands.
  spawnImpact(x, y, size, color) {
    const { impacts } = this.ctx.state.effects;
    if (impacts.length >= 12) impacts.shift();
    impacts.push({ x, y, size, color, rot: Math.random() * 6, life: 0.26, maxLife: 0.26 });
  }

  spawnDodgeRipple(x, y, dir, isWall = false) {
    const ripples = this.ctx.state.effects.dodgeRipples;
    if (ripples.length >= MAX_DODGE_RIPPLES) ripples.shift();
    ripples.push({
      x,
      y,
      dir,
      isWall,
      life: isWall ? 0.24 : 0.26,
      maxLife: isWall ? 0.24 : 0.26
    });
  }

  spawnGrazeArc(x1, y1, x2, y2, fromShip = false) {
    const arcs = this.ctx.state.effects.grazeArcs;
    if (arcs.length >= MAX_GRAZE_ARCS) arcs.shift();
    arcs.push({
      x1,
      y1,
      x2,
      y2,
      fromShip,
      life: 0.16,
      maxLife: 0.16
    });
  }

  // -------------------------------------------------------------------
  // Per-frame FX lifetime updates (real time — also runs on game over)
  // -------------------------------------------------------------------
  update(dt) {
    const fx = this.ctx.state.effects;
    this.updateWobbles(dt);

    for (let i = fx.rewards.length - 1; i >= 0; i--) {
      const r = fx.rewards[i];
      r.t += dt;
      const k = Math.min(1, Math.max(0, r.t / 0.65)) ** 2;
      r.x = r.fromX + (REWARD_X - r.fromX) * k;
      r.y = r.fromY + (REWARD_Y - r.fromY) * k;
      if (k === 1) fx.rewards.splice(i, 1);
    }
    for (let i = fx.popups.length - 1; i >= 0; i--) {
      const p = fx.popups[i];
      p.life -= dt;
      p.y -= dt * 34;
      if (p.life <= 0) fx.popups.splice(i, 1);
    }
    for (let i = fx.impacts.length - 1; i >= 0; i--) {
      if ((fx.impacts[i].life -= dt) <= 0) fx.impacts.splice(i, 1);
    }
    for (let i = fx.particles.length - 1; i >= 0; i--) {
      const p = fx.particles[i];
      p.life -= dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= 0.94;
      p.vy *= 0.94;
      if (p.life <= 0) fx.particles.splice(i, 1);
    }
    for (let i = fx.brokenShards.length - 1; i >= 0; i--) {
      const s = fx.brokenShards[i];
      s.life -= dt;
      s.vy += 580 * dt;
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.rot += s.vRot * dt;
      if (s.life <= 0) fx.brokenShards.splice(i, 1);
    }
    for (let i = fx.splatters.length - 1; i >= 0; i--) {
      fx.splatters[i].life -= dt;
      if (fx.splatters[i].life <= 0) fx.splatters.splice(i, 1);
    }
    for (let i = fx.dodgeRipples.length - 1; i >= 0; i--) {
      fx.dodgeRipples[i].life -= dt;
      if (fx.dodgeRipples[i].life <= 0) fx.dodgeRipples.splice(i, 1);
    }
    for (let i = fx.grazeArcs.length - 1; i >= 0; i--) {
      fx.grazeArcs[i].life -= dt;
      if (fx.grazeArcs[i].life <= 0) fx.grazeArcs.splice(i, 1);
    }
    for (let i = fx.rings.length - 1; i >= 0; i--) {
      const r = fx.rings[i];
      r.life -= dt;
      const t = 1 - Math.max(0, r.life / r.maxLife);
      r.r = r.startR + (r.endR - r.startR) * t;
      if (r.life <= 0) fx.rings.splice(i, 1);
    }
  }
}

/** Horizontal center of the play field — convenience for centered callouts. */
export const FIELD_CENTER_X = GAME_W * 0.5;

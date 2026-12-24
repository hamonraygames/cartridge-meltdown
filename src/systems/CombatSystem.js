/**
 * LAST CORNER: SHAPE UP! — systems/CombatSystem.js
 * ---------------------------------------------------------------------------
 * Owns the player: rail movement, weapons, both projectile pools, the
 * legendary perfect-flip parry, damage/bubble handling and progression
 * (momentum, overdrive, shape tiers).
 *
 * Correctness fixes carried into this module:
 *  - addEnemyBullet() REFUSES new bullets at the cap instead of shift()ing.
 *    The old shift() ran while the same array was being reverse-iterated by
 *    the cluster-bomb split, re-visiting bullets and corrupting the loop.
 *  - The post-hit "pendingBulletClear" compacts the enemy-bullet array
 *    IN PLACE so every system keeps a valid reference to the same array.
 * ---------------------------------------------------------------------------
 */
import {
  GAME_W,
  GAME_H,
  PLAYER_X,
  PLAYER_SPEED,
  TOP_BOUND,
  BOTTOM_BOUND,
  PARRY_RADIUS,
  GRAZE_PAD,
  MAX_PLAYER_BULLETS,
  MAX_ENEMY_BULLETS,
  MAX_PLAYER_BEAMS,
  SHAPE_TIERS,
  STYLE_RANKS,
  isEnemyVulnerable,
  getEdgeAimTilt,
  pickQuip
} from "../config.js";

/** Creates the fresh player object used at the start of every run. */
export function createPlayer() {
  return {
    x: PLAYER_X,
    y: GAME_H * 0.5,
    dir: -1,
    hurtR: 9.5,
    visualR: 18,
    tier: 1,
    tierKills: 0,
    momentum: 0,
    overdriveTimer: 0,
    invuln: 0,
    fireTimer: 0,
    burstCooldown: 0,
    flipAnim: 0,
    squashX: 1,
    squashY: 1,
    trailFlashTimer: 0,
    recoilX: 0,
    muzzleFlash: 0,
    trail: [],
    heatPips: 0,
    heatDecayTimer: 0,
    lastFlipTime: -10,
    hotTapCounter: 0,
    hasBubble: false,
    parryBubbleProgress: 0,
    // Pre-rendered visual randomness (updated in updatePlayer, read by Renderer)
    exhaustJit: 0
  };
}

export class CombatSystem {
  /** @param {import("../Game.js").GameContext} ctx shared game context */
  constructor(ctx) {
    this.ctx = ctx;
  }

  // ===================================================================
  // EDGE-CAMP DETECTION (feeds the director's anti-camping lasers)
  // ===================================================================
  updateEdgeCamp(dt) {
    const s = this.ctx.state;
    const p = s.player;
    const nearTop = p.y < TOP_BOUND + 70;
    const nearBottom = p.y > BOTTOM_BOUND - 70;
    if (nearTop || nearBottom) {
      s.combat.edgeCampTimer += dt;
      s.combat.edgeCampSide = nearTop ? -1 : 1;
    } else {
      s.combat.edgeCampTimer = Math.max(0, s.combat.edgeCampTimer - dt * 2.2);
      if (s.combat.edgeCampTimer === 0) s.combat.edgeCampSide = 0;
    }
    s.combat.activeCampSide = s.combat.edgeCampTimer >= 1.8 ? s.combat.edgeCampSide : 0;
  }

  // ===================================================================
  // PLAYER RAIL MOVEMENT (fixed-step simulation)
  // ===================================================================
  updatePlayer(dt, rawStep) {
    const s = this.ctx.state;
    const p = s.player;
    const fx = this.ctx.fx;
    const sfx = this.ctx.sfx;

    p.trail.push({ x: p.x - p.recoilX, y: p.y, dir: p.dir });
    if (p.trail.length > 7) p.trail.shift();

    p.y += p.dir * PLAYER_SPEED * dt;

    if (p.y <= TOP_BOUND) {
      p.y = TOP_BOUND;
      p.dir = 1;
      p.flipAnim = 0.7;
      p.squashX = 1.36;
      p.squashY = 0.64;
      sfx.wallBounce();
      fx.spawnDodgeRipple(p.x, TOP_BOUND - 6, -1, true);
      fx.spawnParticles(p.x, TOP_BOUND - 8, "#4ef2ff", 7, 130);
    } else if (p.y >= BOTTOM_BOUND) {
      p.y = BOTTOM_BOUND;
      p.dir = -1;
      p.flipAnim = 0.7;
      p.squashX = 1.36;
      p.squashY = 0.64;
      sfx.wallBounce();
      fx.spawnDodgeRipple(p.x, BOTTOM_BOUND + 6, 1, true);
      fx.spawnParticles(p.x, BOTTOM_BOUND + 8, "#4ef2ff", 7, 130);
    }

    p.squashX += (1 - p.squashX) * Math.min(1, rawStep * 22);
    p.squashY += (1 - p.squashY) * Math.min(1, rawStep * 22);
    p.recoilX *= Math.pow(0.001, rawStep);
    if (p.trailFlashTimer > 0) p.trailFlashTimer = Math.max(0, p.trailFlashTimer - rawStep);
    if (p.muzzleFlash > 0) p.muzzleFlash = Math.max(0, p.muzzleFlash - rawStep * 12);
    if (p.flipAnim > 0) p.flipAnim = Math.max(0, p.flipAnim - rawStep * 5.8);
    if (p.burstCooldown > 0) p.burstCooldown -= rawStep;
    if (p.invuln > 0) p.invuln -= dt;

    // Exhaust-flame jitter is decided here, in the simulation, so the
    // renderer stays free of Math.random().
    p.exhaustJit = Math.random() * 7;

    // Light continuous sidearm (auto-fire)
    p.fireTimer -= dt;
    if (p.fireTimer <= 0) {
      const rateMult = p.overdriveTimer > 0 ? 0.72 : 1;
      p.fireTimer = SHAPE_TIERS[p.tier].autoRate * rateMult;
      this.fireLightSidearm();
    }
  }

  // ===================================================================
  // ONE-BUTTON INPUT: SNAP-SQUASH DODGE JUICE + LEGENDARY PERFECT FLIP
  // ===================================================================
  handleTap() {
    const s = this.ctx.state;
    const p = s.player;
    const fx = this.ctx.fx;
    const sfx = this.ctx.sfx;

    const perfectParry = this.tryPerfectFlipParry();

    const oldDir = p.dir;
    p.dir *= -1;
    p.flipAnim = 1.0;
    p.squashX = 1.34;
    p.squashY = 0.66;
    fx.spawnDodgeRipple(p.x, p.y, oldDir, false);

    if (!perfectParry) {
      const eBullets = s.entities.enemyBullets;
      for (let i = 0; i < eBullets.length; i++) {
        const b = eBullets[i];
        const d = Math.hypot(b.x - p.x, b.y - p.y);
        if (d < PARRY_RADIUS + 26) {
          fx.spawnGrazeArc(p.x, p.y, b.x, b.y);
          p.trailFlashTimer = 0.16;
          break;
        }
      }
    }

    if (p.burstCooldown <= 0) {
      p.burstCooldown = 0.21;

      const nowSec = performance.now() / 1000;
      if (nowSec - p.lastFlipTime <= 0.58) {
        p.heatPips = Math.min(5, p.heatPips + 1);
      } else {
        p.heatPips = Math.max(1, p.heatPips - 1);
      }
      p.lastFlipTime = nowSec;
      p.heatDecayTimer = 0.72;

      let superheated = false;
      if (p.heatPips >= 5) {
        p.hotTapCounter++;
        if (p.hotTapCounter >= 6) {
          p.hotTapCounter = 0;
          superheated = true;
        }
      } else {
        p.hotTapCounter = 0;
      }

      this.fireShapeBlast(superheated);
    } else if (!perfectParry) {
      sfx.dodgeSnap();
    }
  }

  tryPerfectFlipParry() {
    const s = this.ctx.state;
    const p = s.player;
    const eBullets = s.entities.enemyBullets;
    const fx = this.ctx.fx;
    const sfx = this.ctx.sfx;

    let caught = 0;
    let reflected = 0;
    let parriedGoldOrb = false;

    for (let i = eBullets.length - 1; i >= 0; i--) {
      const b = eBullets[i];
      const distance = Math.hypot(b.x - p.x, b.y - p.y);
      if (distance > PARRY_RADIUS) continue;

      if (b.isParryOrb) parriedGoldOrb = true;
      eBullets.splice(i, 1);
      caught++;

      if (reflected < 4 && !b.isParryOrb) {
        const tilt = getEdgeAimTilt(p) + (reflected - 1.5) * 0.08;
        this.addPlayerBullet(
          b.x,
          b.y,
          Math.cos(tilt) * 980,
          Math.sin(tilt) * 980,
          7.4 + p.tier * 1.15,
          8.5,
          "#ffe047",
          "parry",
          true,
          4.4
        );
        reflected++;
      }
    }

    if (caught === 0) return false;

    s.run.perfectFlips++;
    s.combat.comboChain++;
    s.combat.comboChainTimer = 2.1;

    // Climb escalating Parry Style Rank (SHARP! -> STYLISH! -> SURGICAL! -> MATH GOD!)
    s.combat.parryStyleRank = Math.min(4, s.combat.parryStyleRank + 1);
    s.combat.peakStyleRank = Math.max(s.combat.peakStyleRank, s.combat.parryStyleRank);
    const style = STYLE_RANKS[s.combat.parryStyleRank];

    // Activate anime-style micro-spotlight + speed lines + slow-mo!
    fx.triggerSlowMo(0.28, 0.35);
    s.combat.parrySpotlightTimer = 0.28;
    s.combat.parrySpotX = p.x;
    s.combat.parrySpotY = p.y;

    if (parriedGoldOrb) {
      this.ctx.game.addScore(500);
      this.gainMomentum(42);
      this.advanceShapeProgress(2);
      this.fireCounterLaser(p.y);
      this.grantBubble("GOLD PARRY — BUBBLE!");
    } else {
      this.ctx.game.addScore(190 * caught);
      s.feedback.hitstop = 0.048;
      this.gainMomentum(Math.min(34, 18 + caught * 4));
      this.advanceShapeProgress(1);
      sfx.perfectFlip(s.combat.parryStyleRank);
      fx.triggerShake(0.12, 5.4);
      fx.triggerEdgeFlash(style.color, 0.22);
      fx.spawnRing(p.x, p.y, 14, 92, "#ffe047", 0.28);
      fx.spawnRing(p.x, p.y, 8, 62, style.color, 0.22);
      fx.spawnParticles(p.x, p.y, "#ffe047", 16, 245);
      fx.spawnFloatText(p.x + 18, p.y - 36, `${style.name} ${pickQuip("parry")}`, style.color, 19);

      if (!p.hasBubble) {
        p.parryBubbleProgress++;
        if (p.parryBubbleProgress >= 3) {
          this.grantBubble("3x PARRY — BUBBLE!");
        }
      }
    }

    return true;
  }

  grantBubble(reasonText) {
    const s = this.ctx.state;
    const p = s.player;
    if (p.hasBubble) return;
    p.hasBubble = true;
    p.parryBubbleProgress = 0;
    this.ctx.sfx.bubbleGain();
    this.ctx.fx.spawnRing(p.x, p.y, 12, 68, "#38f9ff", 0.32);
    this.ctx.fx.spawnFloatText(p.x + 15, p.y - 54, reasonText || "SHIELD BUBBLE UP!", "#38f9ff", 15);
  }

  /** Gold-orb parry reward: a full-width counter-laser that shreds the row. */
  fireCounterLaser(y) {
    const s = this.ctx.state;
    const p = s.player;
    const beams = s.hazards.playerBeams;
    const fx = this.ctx.fx;

    // Visual beam (capped); the damage below always applies.
    if (beams.length < MAX_PLAYER_BEAMS) {
      beams.push({ y, life: 0.38, maxLife: 0.38 });
    }
    this.ctx.sfx.counterLaser();
    s.feedback.hitstop = 0.08;
    fx.triggerSlowMo(0.28, 0.35);
    s.combat.parrySpotlightTimer = 0.3;
    s.combat.parrySpotX = p.x;
    s.combat.parrySpotY = y;
    fx.triggerShake(0.32, 11);
    fx.triggerEdgeFlash("#ffe600", 0.32);
    fx.spawnRing(p.x, y, 16, 134, "#ffe600", 0.34);
    fx.spawnFloatText(p.x + 88, y - 28, `MEGA COUNTER! ${pickQuip("parry")}`, "#ffe600", 20);

    const beamDmg = 50 + p.tier * 7;

    const enemies = s.entities.enemies;
    for (let i = 0; i < enemies.length; i++) {
      const e = enemies[i];
      if (!isEnemyVulnerable(e)) continue;
      if (e.x > p.x - 10 && Math.abs(e.y - y) < e.r + 32) {
        e.hp -= beamDmg;
        e.hitFlash = 0.14;
        e.knockX = 18;
        e.squash = 1.0;
        fx.spawnParticles(e.x, e.y, "#ffe600", 12, 240, 120);
      }
    }

    const boss = s.encounter.boss;
    if (boss && !boss.dying) {
      if (boss.wings) {
        for (const w of boss.wings) {
          if (!w.destroyed && Math.abs(boss.y + w.dy - y) < w.r + 30) {
            this.ctx.encounters.damageBossWing(w, beamDmg * 0.85, boss.x + w.dx, boss.y + w.dy, "#ffe600");
          }
        }
      }
      if (Math.abs(boss.y - y) < boss.r + 34) {
        boss.hp -= beamDmg;
        boss.hitFlash = 0.16;
        boss.squash = 1.0;
        this.ctx.game.addScore(650);
        fx.spawnParticles(boss.x - boss.r * 0.5, y, "#ffe600", 20, 280, 120);
      }
    }
  }

  // ===================================================================
  // DAMAGE / HURT FEEDBACK
  // ===================================================================
  damagePlayer() {
    const s = this.ctx.state;
    const p = s.player;
    const fx = this.ctx.fx;
    const sfx = this.ctx.sfx;

    if (p.invuln > 0) return;

    if (p.hasBubble) {
      p.hasBubble = false;
      p.invuln = 1.2;
      s.combat.pendingBulletClear = true;
      s.feedback.hitstop = 0.07;
      fx.triggerSlowMo(0.24, 0.42);
      sfx.bubblePop();
      fx.triggerShake(0.24, 8);
      fx.triggerEdgeFlash("#38f9ff", 0.32);
      fx.spawnRing(p.x, p.y, 14, 240, "#38f9ff", 0.35);
      fx.spawnParticles(p.x, p.y, "#38f9ff", 28, 290);
      fx.spawnFloatText(p.x + 20, p.y - 34, pickQuip("bubble"), "#38f9ff", 20);
      return;
    }

    sfx.heavyHurt();
    s.feedback.hitstop = 0.13;
    fx.triggerSlowMo(0.32, 0.4);
    s.feedback.rgbGlitchTimer = 0.32;
    fx.triggerShake(0.4, 14);
    fx.triggerEdgeFlash("#ff2a55", 0.42);
    s.combat.comboChain = 0;
    s.run.noHitMult = 1;
    s.combat.parryStyleRank = Math.max(0, s.combat.parryStyleRank - 1);
    p.heatPips = 0;

    fx.spawnBrokenPolygonShards(p.x, p.y, SHAPE_TIERS[p.tier].color, 10);

    if (p.tier > 0) {
      p.tier -= 1;
      p.tierKills = 0;
      p.momentum = Math.max(0, p.momentum - 45);
      p.overdriveTimer = 0;
      p.invuln = 1.5;
      s.combat.pendingBulletClear = true;

      fx.spawnRing(p.x, p.y, 12, 235, "#ff3b6b", 0.35);
      fx.spawnParticles(p.x, p.y, "#ff5c77", 28, 280);
      fx.spawnFloatText(
        p.x + 16,
        p.y - 30,
        p.tier === 0 ? "LAST CORNER!! 1 HIT LEFT!" : pickQuip("hurt"),
        p.tier === 0 ? "#ff3b6b" : "#ffe047",
        20
      );
    } else {
      fx.spawnBrokenPolygonShards(p.x, p.y, "#ff3b6b", 16);
      fx.spawnParticles(p.x, p.y, "#ff3b6b", 48, 350);
      this.ctx.game.enterGameOver();
    }
  }

  // ===================================================================
  // PROGRESSION & OVERDRIVE
  // ===================================================================
  gainMomentum(amount) {
    const p = this.ctx.state.player;
    if (p.overdriveTimer > 0) {
      p.overdriveTimer = Math.min(7.5, p.overdriveTimer + amount * 0.025);
      return;
    }

    p.momentum = Math.min(100, p.momentum + amount);

    if (p.momentum >= 100) {
      const s = this.ctx.state;
      const fx = this.ctx.fx;
      p.momentum = 0;
      p.overdriveTimer = 5.6;

      this.ctx.sfx.shapeUp();
      fx.triggerShake(0.22, 6);
      fx.triggerEdgeFlash("#ffe047", 0.3);
      fx.spawnRing(p.x, p.y, 12, 120, "#ffe047", 0.4);
      fx.spawnParticles(p.x, p.y, "#ffe047", 20, 240);
      fx.spawnFloatText(p.x + 15, p.y - 34, "OVERDRIVE!", "#ffe047", 22);
    }
  }

  advanceShapeProgress(points) {
    const s = this.ctx.state;
    const p = s.player;
    if (p.tier >= SHAPE_TIERS.length - 1) return;

    p.tierKills += points;
    const required = SHAPE_TIERS[p.tier].killsToNext;

    if (p.tierKills >= required) {
      const fx = this.ctx.fx;
      p.tierKills = 0;
      p.tier++;
      s.run.peakTier = Math.max(s.run.peakTier, p.tier);

      this.ctx.sfx.shapeUp();
      fx.triggerShake(0.18, 5);
      fx.triggerEdgeFlash(SHAPE_TIERS[p.tier].color, 0.25);
      fx.spawnRing(p.x, p.y, 12, 95, SHAPE_TIERS[p.tier].color, 0.35);
      fx.spawnParticles(p.x, p.y, SHAPE_TIERS[p.tier].color, 18, 220);
      fx.spawnFloatText(
        p.x + 22,
        p.y - 30,
        `SHAPE UP! ${SHAPE_TIERS[p.tier].blast}!`,
        SHAPE_TIERS[p.tier].color,
        18
      );
    }
  }

  awardKillProgress(isHeavy = false) {
    this.gainMomentum(isHeavy ? 24 : 9);
    this.advanceShapeProgress(isHeavy ? 2 : 1);
  }

  // ===================================================================
  // WEAPONS
  // ===================================================================
  addPlayerBullet(x, y, vx, vy, dmg, r, color, kind = "auto", pierce = false, homing = 0, knockMult = 1.0) {
    const pBullets = this.ctx.state.entities.playerBullets;
    // Safe: player bullets are never added while pBullets is being iterated.
    if (pBullets.length >= MAX_PLAYER_BULLETS) pBullets.shift();
    const p = this.ctx.state.player;
    const mult = p && p.overdriveTimer > 0 ? 1.35 : 1;
    pBullets.push({
      x,
      y,
      vx,
      vy,
      speed: Math.hypot(vx, vy),
      dmg: dmg * mult,
      r,
      color,
      kind,
      pierce,
      homing,
      knockMult
    });
  }

  /**
   * Capacity policy for enemy bullets: when the pool is full the new bullet
   * is REFUSED. Never shift() here — this can be called from inside the
   * reverse iteration in updateEnemyProjectiles (cluster-bomb split), where
   * a shift() would slide the whole array under the loop index.
   */
  addEnemyBullet(bullet) {
    const eBullets = this.ctx.state.entities.enemyBullets;
    if (eBullets.length >= MAX_ENEMY_BULLETS) {
      return false;
    }
    bullet.grazed = false;
    eBullets.push(bullet);
    return true;
  }

  fireLightSidearm() {
    const p = this.ctx.state.player;
    const t = p.tier;
    const bx = p.x + 18;
    const by = p.y;
    const tilt = getEdgeAimTilt(p);
    this.ctx.sfx.lightShoot(t);

    if (t <= 1) {
      for (const a of [-0.14, 0.14]) {
        const ang = a + tilt;
        this.addPlayerBullet(bx, by, Math.cos(ang) * 820, Math.sin(ang) * 820, 0.42, 3.0, "#4ef2ff", "auto");
      }
    } else if (t === 2) {
      for (const a of [-0.2, 0, 0.2]) {
        const ang = a + tilt;
        this.addPlayerBullet(bx, by, Math.cos(ang) * 840, Math.sin(ang) * 840, 0.38, 3.0, "#52ff9c", "auto");
      }
    } else if (t === 3) {
      for (const a of [-0.25, -0.08, 0.08, 0.25]) {
        const ang = a + tilt;
        this.addPlayerBullet(bx, by, Math.cos(ang) * 860, Math.sin(ang) * 860, 0.36, 2.8, "#ffe047", "auto");
      }
    } else if (t === 4) {
      for (const a of [-0.3, -0.13, 0, 0.13, 0.3]) {
        const ang = a + tilt;
        this.addPlayerBullet(bx, by, Math.cos(ang) * 880, Math.sin(ang) * 880, 0.38, 2.9, "#d4a6ff", "auto");
      }
    } else {
      for (const a of [-0.34, -0.17, -0.05, 0.05, 0.17, 0.34]) {
        const ang = a + tilt;
        this.addPlayerBullet(bx, by, Math.cos(ang) * 900, Math.sin(ang) * 900, 0.38, 2.9, "#8bf7ff", "auto");
      }
    }
  }

  fireShapeBlast(superheated = false) {
    const p = this.ctx.state.player;
    const t = p.tier;
    const bx = p.x + 22;
    const by = p.y;
    const tilt = getEdgeAimTilt(p);
    const fx = this.ctx.fx;

    this.ctx.sfx.flipBlast(t, superheated);
    p.recoilX = superheated ? 16 : 11;
    p.muzzleFlash = superheated ? 1.4 : 1.0;
    fx.triggerShake(superheated ? 0.12 : 0.08, superheated ? 5.8 : 3.4 + t * 0.35);
    fx.spawnRing(
      p.x + 6,
      p.y,
      10,
      superheated ? 76 : 44 + t * 4,
      superheated ? "#00e5ff" : SHAPE_TIERS[t].color,
      0.24
    );
    fx.spawnParticles(p.x - 12, p.y, superheated ? "#00e5ff" : "#4ef2ff", superheated ? 12 : 7, 195);

    if (superheated) {
      const wideAngles = [-0.6, -0.4, -0.2, 0, 0.2, 0.4, 0.6];
      for (let i = 0; i < wideAngles.length; i++) {
        const a = wideAngles[i] + tilt;
        const isEdge = i === 0 || i === wideAngles.length - 1;
        this.addPlayerBullet(
          bx + 6,
          by,
          Math.cos(a) * 1040,
          Math.sin(a) * 1040,
          2.6 + t * 0.45,
          7.4,
          i === 3 ? "#ffffff" : "#00e5ff",
          "lance",
          true,
          isEdge ? 2.4 : 0,
          1.5
        );
      }
      return;
    }

    const fireFan = (angles, speed, dmg, r, color, kind, pierceCenter, edgeHoming) => {
      for (let i = 0; i < angles.length; i++) {
        const a = angles[i] + tilt;
        const isEdge = i === 0 || i === angles.length - 1;
        const isCenter = Math.abs(angles[i]) < 0.08;
        this.addPlayerBullet(
          bx,
          by,
          Math.cos(a) * speed,
          Math.sin(a) * speed,
          dmg,
          r,
          color,
          kind,
          pierceCenter && isCenter,
          isEdge ? edgeHoming : 0,
          1.0
        );
      }
    };

    if (t === 0) {
      fireFan([-0.3, 0, 0.3], 900, 1.9, 5.5, "#ff7a90", "blast", false, 1.6);
    } else if (t === 1) {
      fireFan([-0.36, -0.12, 0.12, 0.36], 900, 2.0, 6.0, "#ffe047", "blast", false, 1.6);
    } else if (t === 2) {
      for (const a of [-0.07, 0.07]) {
        const ang = a + tilt;
        this.addPlayerBullet(bx + 4, by, Math.cos(ang) * 980, Math.sin(ang) * 980, 2.4, 6.2, "#52ff9c", "lance", true, 0);
      }
      fireFan([-0.44, -0.22, 0.22, 0.44], 880, 1.7, 5.4, "#ffe047", "blast", false, 1.8);
    } else if (t === 3) {
      fireFan([-0.5, -0.32, -0.16, 0, 0.16, 0.32, 0.5], 910, 1.95, 6.2, "#ffe047", "blast", true, 1.8);
    } else if (t === 4) {
      this.addPlayerBullet(bx + 8, by, Math.cos(tilt) * 1060, Math.sin(tilt) * 1060, 4.8, 8.2, "#d8b4ff", "lance", true, 0);
      fireFan([-0.54, -0.34, -0.16, 0.16, 0.34, 0.54], 920, 1.95, 6.0, "#ffe047", "blast", false, 2.0);
    } else {
      for (const a of [-0.18, 0, 0.18]) {
        const ang = a + tilt;
        this.addPlayerBullet(
          bx + 10,
          by,
          Math.cos(ang) * 1080,
          Math.sin(ang) * 1080,
          3.6,
          7.8,
          a === 0 ? "#ffe047" : "#ffffff",
          "lance",
          true,
          0
        );
      }
      fireFan([-0.6, -0.42, -0.26, 0.26, 0.42, 0.6], 940, 1.85, 5.8, "#4ef2ff", "blast", false, 2.2);
    }
  }

  findNearestTargetAhead(bx, by) {
    const s = this.ctx.state;
    const boss = s.encounter.boss;
    const enemies = s.entities.enemies;
    let best = null;
    let bestDist = 520;
    if (boss && !boss.dying && boss.x > bx - 10) {
      if (boss.wings) {
        for (const w of boss.wings) {
          if (w.destroyed) continue;
          const wx = boss.x + w.dx;
          const wy = boss.y + w.dy;
          const d = Math.hypot(wx - bx, wy - by);
          if (d < bestDist) {
            bestDist = d;
            best = { x: wx, y: wy };
          }
        }
      }
      const d = Math.hypot(boss.x - bx, boss.y - by);
      if (d < bestDist) {
        bestDist = d;
        best = boss;
      }
    }
    for (let i = 0; i < enemies.length; i++) {
      const e = enemies[i];
      if (!isEnemyVulnerable(e) || e.x <= bx - 10) continue;
      const d = Math.hypot(e.x - bx, e.y - by);
      if (d < bestDist) {
        bestDist = d;
        best = e;
      }
    }
    return best;
  }

  // ===================================================================
  // PLAYER PROJECTILES (homing edge shots, shootable-bullet interception)
  // ===================================================================
  updatePlayerProjectiles(dt) {
    const s = this.ctx.state;
    const pBullets = s.entities.playerBullets;
    const eBullets = s.entities.enemyBullets;
    const fx = this.ctx.fx;

    for (let i = pBullets.length - 1; i >= 0; i--) {
      const b = pBullets[i];
      if (b.homing > 0) {
        const target = this.findNearestTargetAhead(b.x, b.y);
        if (target) {
          const desired = Math.atan2(target.y - b.y, target.x - b.x);
          let cur = Math.atan2(b.vy, b.vx);
          let diff = desired - cur;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          const maxTurn = b.homing * dt;
          cur += Math.max(-maxTurn, Math.min(maxTurn, diff));
          b.vx = Math.cos(cur) * b.speed;
          b.vy = Math.sin(cur) * b.speed;
        }
      }
      b.x += b.vx * dt;
      b.y += b.vy * dt;

      let consumed = false;
      for (let k = eBullets.length - 1; k >= 0; k--) {
        const eb = eBullets[k];
        if (!eb.shootable) continue;
        if (Math.hypot(b.x - eb.x, b.y - eb.y) < eb.r + b.r + 3) {
          eb.hp -= b.dmg;
          eb.hitFlash = 0.08;
          fx.spawnParticles(b.x, b.y, "#ffe047", 3, 120);
          if (!b.pierce) {
            pBullets.splice(i, 1);
            consumed = true;
          }
          if (eb.hp <= 0) {
            this.ctx.game.addScore(eb.isClusterBomb ? 350 : 180);
            this.gainMomentum(eb.isClusterBomb ? 18 : 10);
            this.ctx.sfx.pop(s.combat.comboChain);
            fx.spawnRing(eb.x, eb.y, 6, eb.isClusterBomb ? 58 : 34, "#ffe047", 0.24);
            fx.spawnParticles(eb.x, eb.y, "#ff9f1c", 12, 200);
            if (eb.isClusterBomb) fx.spawnFloatText(eb.x, eb.y - 16, "DEFUSED!", "#52ff9c", 15);
            eBullets.splice(k, 1);
          }
          if (consumed) break;
        }
      }
      if (consumed) continue;

      if (b.x > GAME_W + 35 || b.y < -35 || b.y > GAME_H + 35) pBullets.splice(i, 1);
    }
  }

  // ===================================================================
  // ENEMY PROJECTILES (seekers, ricochets, cluster bombs, grazing)
  // ===================================================================
  updateEnemyProjectiles(dt, rawStep) {
    const s = this.ctx.state;
    const p = s.player;
    const eBullets = s.entities.enemyBullets;
    const fx = this.ctx.fx;
    const sfx = this.ctx.sfx;

    for (let i = eBullets.length - 1; i >= 0; i--) {
      const b = eBullets[i];
      if (!b) continue;
      if (b.hitFlash > 0) b.hitFlash -= rawStep;

      if (b.isSeeker && b.x > p.x + 70) {
        const desired = Math.atan2(p.y - b.y, p.x - b.x);
        let cur = Math.atan2(b.vy, b.vx);
        let diff = desired - cur;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        const maxTurn = 1.65 * dt;
        cur += Math.max(-maxTurn, Math.min(maxTurn, diff));
        const sp = Math.hypot(b.vx, b.vy);
        b.vx = Math.cos(cur) * sp;
        b.vy = Math.sin(cur) * sp;
      }

      b.x += b.vx * dt;
      if (b.waveAmp) {
        b.wavePhase += dt * b.waveFreq;
        b.y = b.baseY + Math.sin(b.wavePhase) * b.waveAmp;
      } else {
        b.y += b.vy * dt;
      }

      if (b.bouncesLeft > 0) {
        if (b.y <= TOP_BOUND + 6 && b.vy < 0) {
          b.y = TOP_BOUND + 6;
          b.vy = -b.vy;
          b.bouncesLeft--;
          sfx.ricochet();
          fx.spawnRing(b.x, b.y, 4, 28, "#38f9ff", 0.2);
        } else if (b.y >= BOTTOM_BOUND - 6 && b.vy > 0) {
          b.y = BOTTOM_BOUND - 6;
          b.vy = -b.vy;
          b.bouncesLeft--;
          sfx.ricochet();
          fx.spawnRing(b.x, b.y, 4, 28, "#38f9ff", 0.2);
        }
      }

      if (b.isClusterBomb && b.x <= b.splitX) {
        const cx = b.x;
        const cy = b.y;
        eBullets.splice(i, 1);
        sfx.pop(4);
        fx.spawnRing(cx, cy, 8, 65, "#ff9f1c", 0.28);
        fx.spawnParticles(cx, cy, "#ff9f1c", 14, 190);
        for (let k = 0; k < 6; k++) {
          const a = ((k * Math.PI * 2) / 6) + 0.25;
          // May be refused at the cap — existing threats are never disturbed.
          this.addEnemyBullet({
            x: cx,
            y: cy,
            vx: Math.cos(a) * 195,
            vy: Math.sin(a) * 195,
            r: k === 0 ? 10 : 7.5,
            isParryOrb: k === 0
          });
        }
        continue;
      }

      const dist = Math.hypot(b.x - p.x, b.y - p.y);
      const hitDist = b.r + p.hurtR;

      if (dist < hitDist) {
        eBullets.splice(i, 1);
        this.damagePlayer();
        if (s.phase !== "PLAYING") return;
        continue;
      }

      if (!b.grazed && p.invuln <= 0 && dist < hitDist + GRAZE_PAD) {
        b.grazed = true;
        s.run.grazes++;
        this.ctx.game.addScore(60);
        this.gainMomentum(6.5);
        sfx.graze();
        p.trailFlashTimer = 0.16;
        fx.spawnGrazeArc(p.x, p.y, b.x, b.y);
        fx.spawnParticles((p.x + b.x) * 0.5, (p.y + b.y) * 0.5, "#38f9ff", 5, 165);
      }

      if (b.x < -38 || b.x > GAME_W + 38 || b.y < -38 || b.y > GAME_H + 38) {
        eBullets.splice(i, 1);
      }
    }

    // Post-hit clear: compact IN PLACE so the shared array reference stays
    // valid across all systems (the old code replaced the array).
    if (s.combat.pendingBulletClear) {
      s.combat.pendingBulletClear = false;
      let w = 0;
      for (let i = 0; i < eBullets.length; i++) {
        const b = eBullets[i];
        if (Math.hypot(b.x - p.x, b.y - p.y) > 230) {
          eBullets[w++] = b;
        }
      }
      eBullets.length = w;
    }
  }

  // ===================================================================
  // COUNTER-LASER BEAMS (cosmetic lifetimes — real time, frame level)
  // ===================================================================
  updatePlayerBeams(realDt) {
    const beams = this.ctx.state.hazards.playerBeams;
    for (let i = beams.length - 1; i >= 0; i--) {
      beams[i].life -= realDt;
      if (beams[i].life <= 0) beams.splice(i, 1);
    }
  }
}

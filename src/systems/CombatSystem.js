/**
 * LAST CORNER: SHAPE UP! — systems/CombatSystem.js
 * ---------------------------------------------------------------------------
 * Owns the player: rail movement, weapons, both projectile pools, the gold
 * coins, damage/bubble handling, the LAST CORNER rescue and progression
 * (giant mode, shape tiers).
 *
 * Correctness fixes carried into this module:
 *  - addEnemyBullet() REFUSES new bullets at the cap instead of shift()ing.
 *    The old shift() ran while the same array was being reverse-iterated by
 *    the cluster-bomb split, re-visiting bullets and corrupting the loop.
 *  - The post-hit "pendingBulletClear" compacts the enemy-bullet array
 *    IN PLACE so every system keeps a valid reference to the same array.
 * ---------------------------------------------------------------------------
 */
import { createMoves } from "./Moves.js";
import {
  GAME_W,
  GAME_H,
  PLAYER_X,
  TOP_BOUND,
  BOTTOM_BOUND,
  GRAZE_PAD,
  MAX_PLAYER_BULLETS,
  MAX_ENEMY_BULLETS,
  MAX_PLAYER_BEAMS,
  SHAPE_TIERS,
  STYLE_RANKS,
  isEnemyVulnerable,
  getEdgeAimTilt,
  mirrorY,
  FREEZE_TIME,
  random
} from "../config.js";
import { SLOWED } from "./Smash.js";
import { STEP } from "./Tutorial.js";

export const GIANT_TIME = 4;
/** Snacks until you turn giant. */
export const bellySize = (p) => Math.max(3, 5 - (p.perks.titan || 0));
// Every tap warms the gun, and it cools by `cool` a second: up to about 3.7 taps a second are fine.
export const HEAT = { limit: 5, cool: 3.7, time: 1.5, again: 0.6 };
export const GLIDE = 0.4; // seconds without a tap that charge the next shot
const HARDCORE = { tier: 4, after: 12, rise: 6 }; // so many seconds up there and the game bites back
const REGROW = [20, 15, 11]; // seconds until a lost shield is back
const COIN_REACH = 26; // catching gold is generous
const BOOM_REST = 1.6; // seconds between two wall booms
const GIANT_X = 520; // how far off its rail the giant charges
// The LAST CORNER ring takes this long to close; a tap saves you once it is inside the window.
export const RESCUE_TIME = 1.25;
export const RESCUE_WINDOW = 0.42;

/** A buddy trails a little behind the ship. */
export function buddySpot(p, i) {
  const lag = p.trail[Math.max(0, 3 - i * 3)] || p;
  return { x: p.x - (38 + i * 28) * (1 + p.giant * 2), y: lag.y - lag.dir * 8 };
}
const SAW_PULL = 2.1; // brings a saw back to your row just as it reaches you

/** Creates the fresh player object used at the start of every run. */
export function createPlayer() {
  return {
    x: PLAYER_X,
    y: GAME_H * 0.5,
    dir: -1,
    hurtR: 9.5,
    visualR: 18,
    grown: 0, // 1 when it has just grown a corner, then down to 0
    tier: 1,
    tierKills: 0,
    overdriveTimer: 0,
    invuln: 0,
    burstCooldown: 0,
    flipAnim: 0,
    squash: 0, // above 0: tall and thin, see springs.js
    look: 0, // turns the head
    hat: {}, // hat and eyes lag behind
    trailFlashTimer: 0,
    recoilX: 0,
    muzzleFlash: 0,
    trail: [],
    heat: 0,
    overheat: 0, // seconds left of a gun that only sputters
    glided: 0, // seconds since the last tap
    jam: 0, // seconds left without a gun
    vy: 0, // only under water
    comfort: 0, // seconds near full shape
    hasBubble: false,
    parryBubbleProgress: 0,
    giant: 0, // 0..1, eased while overdriveTimer runs
    giantHitTimer: 0,
    weapon: null,
    weaponTimer: 0,
    armAim: 0, // where a costume's gun points
    armRest: 0,
    armFlash: 0,
    slash: null, // { left, from, y } while a cut is on screen
    full: 0, // snacks eaten
    pianos: [], // on their way down
    pianosDropped: 0,
    rainbow: null, // { left, x, arc }
    kunai: [], // stuck in someone, about to burst
    props: [], // see Regional.js
    boasts: 0,
    holding: false, // the button is down: see Smash.js
    held: 0,
    charge: 0, // 0..1
    dash: null, // set while the ship is off its rail
    smashRest: 0,
    moves: createMoves(),
    cracks: 0,
    beats: 0,
    tahdig: { left: 0, bites: 0 }, // seconds and hits left of a crisp shield
    roped: null, // the enemy on the cowboy's rope
    ropeEnd: null, // { x, y, left } a rope that caught nobody
    magnet: 0, // seconds left of fruit flying to you
    double: 0, // seconds left of double score
    slow: 0, // seconds left of slow motion
    perks: {}, // perk id -> how many times it was picked
    regrow: 0,
    boomRest: 0,
    groove: 0, // taps on the beat in a row
    rescues: 1, // LAST CORNER chances left; each boss gives one back
    // Pre-rendered visual randomness (updated in updatePlayer, read by Renderer)
    exhaustJit: 0
  };
}

const GROOVE = 8;
const BEAT_SLACK = 0.2; // of a beat, early or late
const CONFETTI = ["#ff5c9a", "#ffd23f", "#5fe0ff", "#8dff7a", "#c79bff"];

export class CombatSystem {
  /** @param {import("../Game.js").GameContext} ctx shared game context */
  constructor(ctx) {
    this.ctx = ctx;
  }

  perk(id) {
    return this.ctx.state.player.perks[id] || 0;
  }

  get fullHull() {
    return this.ctx.state.player.tier === SHAPE_TIERS.length - 1;
  }

  // From -1, when you are nearly out of corners, to 1, when you have had plenty for a while.
  get mood() {
    const { state: s } = this.ctx;
    const { tier, comfort } = s.player;
    if (s.tutorial) return 0;
    return tier < 2 ? -1 : Math.max(0, Math.min(1, (comfort - HARDCORE.after) / HARDCORE.rise));
  }

  updateMood(dt) {
    const { state: { player: p }, director, fx, sfx } = this.ctx;
    const before = this.mood;
    p.comfort = p.tier >= HARDCORE.tier ? p.comfort + dt : 0;
    director.mood = this.mood;
    if (before > 0 || this.mood <= 0) return;
    fx.spawnPopup(GAME_W / 2, 150, "TOO EASY? HARDCORE!", "#ff5c77", 56);
    fx.triggerEdgeFlash("#ff2a55", 0.4);
    sfx.roar();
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

    this.ctx.costumes.update(dt);
    this.ctx.regional.update(dt);
    p.recoilX *= Math.pow(0.001, rawStep);
    if (s.encounter.boss?.trick?.steers) { // BossTricks steers
      p.dash = null;
      p.charge = 0;
      return;
    }

    p.trail.push({ x: p.x - p.recoilX, y: p.y, dir: p.dir });
    if (p.trail.length > 7) p.trail.shift();

    this.ctx.moves.update(rawStep);
    if (this.ctx.smash.update(dt)) return;
    this.coolDown(dt);
    if (this.ctx.obstacles.swimming) this.ctx.obstacles.swim(dt);
    else p.y += p.dir * this.ctx.director.playerSpeed * (p.charge ? SLOWED : 1) * dt;
    this.updateGiant(dt);

    p.hurtR = 9.5 * 0.82 ** this.perk("tiny");
    p.visualR = 18 * 0.85 ** this.perk("tiny");
    p.boomRest -= dt;
    p.regrow = p.hasBubble || !this.perk("armor") ? 0 : p.regrow + dt;
    if (p.regrow > REGROW[this.perk("armor") - 1]) this.grantBubble();

    if (p.y <= TOP_BOUND || p.y >= BOTTOM_BOUND) this.wallBoom();
    if (p.y <= TOP_BOUND) {
      p.y = TOP_BOUND;
      p.dir = 1;
      p.flipAnim = 0.7;
      p.squash = -0.34;
      this.lagBehind(p);
      sfx.wallBounce();
      fx.spawnDodgeRipple(p.x, TOP_BOUND - 6, -1, true);
      fx.spawnParticles(p.x, TOP_BOUND - 8, "#4ef2ff", 7, 130);
    } else if (p.y >= BOTTOM_BOUND) {
      p.y = BOTTOM_BOUND;
      p.dir = -1;
      p.flipAnim = 0.7;
      p.squash = -0.34;
      this.lagBehind(p);
      sfx.wallBounce();
      fx.spawnDodgeRipple(p.x, BOTTOM_BOUND + 6, 1, true);
      fx.spawnParticles(p.x, BOTTOM_BOUND + 8, "#4ef2ff", 7, 130);
    }

    if (p.trailFlashTimer > 0) p.trailFlashTimer = Math.max(0, p.trailFlashTimer - rawStep);
    if (p.muzzleFlash > 0) p.muzzleFlash = Math.max(0, p.muzzleFlash - rawStep * 12);
    if (p.flipAnim > 0) p.flipAnim = Math.max(0, p.flipAnim - rawStep * 5.8);
    if (p.burstCooldown > 0) p.burstCooldown -= rawStep;
    if (p.invuln > 0) p.invuln -= dt;

    // Exhaust-flame jitter is decided here, in the simulation, so the
    // renderer stays free of Math.random().
    p.exhaustJit = Math.random() * 7;
  }

  coolDown(dt) {
    const { player: p } = this.ctx.state;
    p.glided += dt;
    p.jam = Math.max(0, p.jam - dt);
    if (p.overheat <= 0) p.heat = Math.max(0, p.heat - HEAT.cool * dt);
    else if ((p.overheat -= dt) <= 0) p.heat = p.overheat = 0;
  }

  // Too many taps and the gun needs a rest. Tapping on makes it wait longer.
  warmUp() {
    const { state: { player: p }, fx, sfx, game, memes } = this.ctx;
    if (p.overheat > 0) {
      p.overheat = Math.max(p.overheat, HEAT.again);
      return;
    }
    if (++p.heat < HEAT.limit) return;
    p.heat = HEAT.limit;
    p.overheat = HEAT.time;
    sfx.deflate();
    fx.spawnParticles(p.x + 20, p.y, "#cfc8e6", 18, 150);
    fx.spawnPopup(p.x + 120, p.y - 30, "TOO HOT!", "#ff7a3c", 40);
    if (memes.once("overheat")) game.toast("flame", "GLIDE TO COOL DOWN AND CHARGE", 0);
  }

  // The body has turned; the nose, hat and eyes follow.
  lagBehind(p) {
    p.tilt = -p.dir * 0.28;
    p.hat.squashV = p.dir * 11;
    p.hat.tiltV = -p.dir * 9;
  }

  // Bouncing off a wall pops the spikes around you.
  wallBoom() {
    const { state: s, fx, sfx, pickups } = this.ctx;
    const p = s.player;
    if (!this.perk("boom") || p.boomRest > 0) return;
    p.boomRest = BOOM_REST;
    const reach = 90 + 55 * this.perk("boom");
    const spikes = s.entities.enemyBullets;
    for (let i = spikes.length - 1; i >= 0; i--) {
      const b = spikes[i];
      if (b.isParryOrb || Math.hypot(b.x - p.x, b.y - p.y) > reach) continue;
      spikes.splice(i, 1);
      pickups.spawnBurst(b.x, b.y, 1);
    }
    sfx.pop(2);
    fx.spawnRing(p.x, p.y, 16, reach, "#ff7a3c", 0.35);
    fx.triggerShake(0.12, 5);
  }

  // A knock-out jumps to the nearest enemies as lightning.
  zapFrom(from) {
    const { state: s, fx, sfx } = this.ctx;
    const near = s.entities.enemies
      .filter((e) => e.hp > 0 && !e.closed && isEnemyVulnerable(e) && Math.hypot(e.x - from.x, e.y - from.y) < 210)
      .sort((a, b) => Math.hypot(a.x - from.x, a.y - from.y) - Math.hypot(b.x - from.x, b.y - from.y))
      .slice(0, this.perk("zap"));
    if (!near.length) return;
    sfx.zap();
    for (const e of near) {
      e.hp -= 4 + s.player.tier;
      if (e.hp <= 0) e.bowled = (from.bowled || 0) + 1; // lightning counts as bowling
      e.hitFlash = 0.12;
      fx.spawnGrazeArc(from.x, from.y, e.x, e.y);
      fx.spawnParticles(e.x, e.y, "#ffe14a", 5, 200);
    }
  }

  // ===================================================================
  // ONE-BUTTON INPUT: SNAP-SQUASH DODGE JUICE
  // ===================================================================
  handleTap() {
    const s = this.ctx.state;
    const p = s.player;
    const fx = this.ctx.fx;
    const sfx = this.ctx.sfx;

    if (this.ctx.obstacles.onTap()) return;
    this.ctx.moves.onTap();
    const stowed = p.jam > 0;
    const counter = !stowed && this.ctx.moves.counter();
    const charged = p.glided >= GLIDE;
    p.glided = 0;

    const oldDir = p.dir;
    p.dir *= -1;
    p.flipAnim = 1.0;
    p.squash = 0.34;
    this.lagBehind(p);
    fx.spawnDodgeRipple(p.x, p.y, oldDir, false);

    if (stowed) {
      sfx.dodgeSnap();
      return;
    }
    this.warmUp();
    if (p.overheat > 0 && !counter) {
      this.sputter();
    } else if (p.burstCooldown <= 0 || counter) {
      p.burstCooldown = 0.21;

      this.keepGroove();
      const before = new Set(s.entities.playerBullets);
      this.fireShapeBlast(p.groove >= GROOVE);
      if (counter && p.weapon && p.weapon.id !== "twin") this.fireShape(p.x + 22, p.y, getEdgeAimTilt({ y: p.y })); // many weapons fire no bullets
      const [dmg, size] = counter ? [2.2, 1.9] : charged ? [1.4, 1.25] : [1, 1];
      for (const b of s.entities.playerBullets) if (!before.has(b)) {
        b.dmg *= dmg;
        b.r *= size;
        b.pierce ||= counter;
      }
    } else {
      sfx.dodgeSnap();
    }
  }

  // All an overheated gun has left.
  sputter() {
    const { state: { player: p }, sfx, fx } = this.ctx;
    if (p.burstCooldown > 0) return;
    p.burstCooldown = 0.21;
    this.addPlayerBullet(p.x + 22, p.y, 620, 0, 0.6, 4, "#b8a99a", "spark");
    fx.spawnParticles(p.x + 26, p.y, "#cfc8e6", 3, 90);
    sfx.dodgeSnap();
  }

  // A bonus for tapping along with the kick drum. Without music the beat stands still at a half.
  keepGroove() {
    const { state: s, fx, sfx, game } = this.ctx;
    const p = s.player;
    const off = Math.abs(sfx.beat - Math.round(sfx.beat));
    if (off > BEAT_SLACK) {
      p.groove = 0;
      return;
    }
    p.groove++;
    if (p.groove < 3) return;
    sfx.fruit(p.groove);
    game.addScore(50 * Math.min(p.groove, 20));
    fx.spawnRing(p.x, p.y, 20, 70, "#ff8ad8", 0.25);
    if (p.groove === GROOVE) fx.spawnPopup(p.x + 150, p.y, "GROOVY!", "#ff8ad8", 44);
    else fx.spawnPopup(p.x + 40, p.y - 40, "♪", "#ff8ad8", 26);
  }

  // Gold is a prize: touching it is enough. Red spikes have to be dodged.
  catchCoins(coins) {
    const { state: s, fx } = this.ctx;
    const p = s.player;
    const caught = coins.length;
    if (coins.includes("gem")) this.grantBubble();
    if (coins.includes("ice")) this.freeze();

    s.run.perfectFlips += caught;
    s.combat.parryStyleRank = Math.min(4, s.combat.parryStyleRank + 1);
    s.combat.peakStyleRank = Math.max(s.combat.peakStyleRank, s.combat.parryStyleRank);
    const style = STYLE_RANKS[s.combat.parryStyleRank];
    fx.spawnPopup(p.x + 90, p.y - 34, style.name, style.color, 26);
    this.ctx.sfx.perfectFlip(s.combat.parryStyleRank);

    this.ctx.game.addScore(500 * caught);
    this.advanceShapeProgress(1);
    this.fireThunder(p.y);
    if (this.fullHull) return;
    p.parryBubbleProgress += caught;
    if (p.parryBubbleProgress >= 3) this.grantBubble();
  }

  grantBubble() {
    const s = this.ctx.state;
    const p = s.player;
    if (p.hasBubble) return;
    p.hasBubble = true;
    p.parryBubbleProgress = 0;
    this.ctx.sfx.bubbleGain();
    this.ctx.fx.spawnRing(p.x, p.y, 12, 68, "#38f9ff", 0.32);
  }

  // Ice coin: every spike is gone and the flock stands still.
  freeze() {
    const { state: s, fx, sfx, game } = this.ctx;
    s.combat.freeze = FREEZE_TIME;
    game.clearEnemyThreats();
    for (const e of s.entities.enemies) fx.spawnRing(e.x, e.y, 6, e.r + 20, "#bff2ff", 0.4);
    fx.triggerEdgeFlash("#8fe6ff", 0.4);
    fx.spawnPopup(GAME_W / 2, GAME_H * 0.32, "FREEZE!", "#bff2ff", 64);
    sfx.freeze();
  }

  /** Gold coin reward: lightning that shreds the whole row. */
  fireThunder(y) {
    const s = this.ctx.state;
    const p = s.player;
    const fx = this.ctx.fx;

    this.ctx.sfx.thunder();
    s.feedback.hitstop = 0.08;
    fx.triggerSlowMo(0.28, 0.35);
    s.combat.parrySpotlightTimer = 0.3;
    s.combat.parrySpotX = p.x;
    s.combat.parrySpotY = y;
    fx.triggerShake(0.32, 11);
    fx.triggerEdgeFlash("#ffe600", 0.32);
    fx.spawnRing(p.x, y, 16, 134, "#ffe600", 0.34);
    this.beam(y, 32 + p.tier * 6, "#ffe600", 32, 0.5);
  }

  /** Hits everything on the ship's row at once. A boss only feels its share of it. */
  beam(y, dmg, color, half, bossShare = 1) {
    const { player: p, hazards } = this.ctx.state;
    const hits = this.hitAll((x, ey, r) => x > p.x - 10 && Math.abs(ey - y) < r + half, dmg, color, bossShare);
    // Visual beam (capped); the lightning runs through the hits.
    if (hazards.playerBeams.length < MAX_PLAYER_BEAMS) hazards.playerBeams.push({ y, color, hits, life: 0.3, maxLife: 0.3 });
  }

  /** Hurts everything that is inside(x, y, r), and says what it hit. */
  hitAll(inside, dmg, color, bossShare = 1) {
    const s = this.ctx.state;
    const fx = this.ctx.fx;
    const hits = [];
    for (const e of s.entities.enemies) {
      if (!isEnemyVulnerable(e) || !inside(e.x, e.y, e.r)) continue;
      e.hp -= dmg;
      e.hitFlash = 0.14;
      e.knockX = 18;
      e.squash = 1.0;
      hits.push({ x: e.x, y: e.y, e });
      fx.spawnParticles(e.x, e.y, color, 8, 240, 120);
    }

    for (const k of s.entities.pickups) {
      if (k.type === "star" && inside(k.x, k.y, k.r)) this.ctx.pickups.changeStar(k);
    }

    const boss = s.encounter.boss;
    if (!boss || boss.dying) return hits;
    const mult = (boss.beat === "SHOWTIME" ? 0.35 : 1) * bossShare;
    for (const w of boss.wings || []) {
      if (!w.destroyed && inside(boss.x + w.dx, boss.y + w.dy, w.r)) {
        this.ctx.encounters.damageBossWing(w, dmg * mult, boss.x + w.dx, boss.y + w.dy, color);
        hits.push({ x: boss.x + w.dx, y: boss.y + w.dy });
      }
    }
    if (inside(boss.x, boss.y, boss.r)) {
      boss.hp -= dmg * mult;
      hits.push({ x: boss.x - boss.r * 0.5, y: boss.y, stops: true });
      boss.hitFlash = 0.16;
      boss.squash = 1.0;
      this.ctx.game.addScore(200);
      fx.spawnParticles(boss.x - boss.r * 0.5, boss.y, color, 14, 280, 120);
    }
    return hits;
  }

  // ===================================================================
  // DAMAGE / HURT FEEDBACK
  // ===================================================================
  // heavy: what you saw coming. In hardcore it goes through your shield, or takes two corners.
  damagePlayer(heavy = false) {
    const s = this.ctx.state;
    const p = s.player;
    const fx = this.ctx.fx;
    const sfx = this.ctx.sfx;

    if (p.invuln > 0 || p.overdriveTimer > 0 || p.dash || s.combat.rescue || s.memes.cut) return;

    if (s.tutorial) {
      s.tutorial.hit = true;
      s.tutorial.wait = 0;
    }
    if (s.tutorial && s.tutorial.step !== STEP.ambush) {
      p.invuln = 0.8;
      sfx.heavyHurt();
      fx.triggerEdgeFlash("#ff2a55", 0.3);
      return;
    }

    if (this.ctx.regional.biteTahdig()) return;

    const saved = (p.hasBubble && !(heavy && this.mood > 0)) || (p.tier === 0 && p.rescues > 0);
    this.ctx.memes.onHurt(saved ? 0 : s.run.noHitMult);
    p.squash = -0.34;
    const twice = heavy && this.mood > 0;
    const shielded = p.hasBubble;
    p.hasBubble = false;
    if (shielded && !twice) {
      p.invuln = 1.2;
      s.combat.pendingBulletClear = true;
      s.feedback.hitstop = 0.07;
      fx.triggerSlowMo(0.24, 0.42);
      sfx.bubblePop();
      if (this.ctx.memes.once("bruh")) fx.spawnPopup(p.x + 90, p.y, "BRUH.", "#ffffff", 40);
      fx.triggerShake(0.24, 8);
      fx.triggerEdgeFlash("#38f9ff", 0.32);
      fx.spawnRing(p.x, p.y, 14, 240, "#38f9ff", 0.35);
      fx.spawnParticles(p.x, p.y, "#38f9ff", 28, 290);
      return;
    }

    if (p.tier === 0 && p.rescues > 0) {
      p.rescues--;
      p.recoilX = 0; // the camera zooms in on the rail
      s.combat.rescue = { left: RESCUE_TIME };
      sfx.lastCorner();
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

    fx.spawnBrokenPolygonShards(p.x, p.y, SHAPE_TIERS[p.tier].color, 10);
    if (sfx.hero) fx.spawnParticles(p.x, p.y, sfx.hero.crumbs, 16, 240);

    if (p.tier > 0) {
      fx.spawnLostCorner(p.x, p.y);
      if (s.tutorial) fx.spawnPopup(p.x + 190, p.y - 70, "HIT! -1 LIFE", "#ff5c77", 58);
      const lost = twice && !shielded ? 2 : 1;
      if (!s.tutorial) fx.spawnPopup(p.x + 80, p.y - 46, lost > 1 ? "-2 CORNERS!" : "-1 CORNER!", "#ff5c77", 34);
      p.tier = s.tutorial ? 1 : Math.max(0, p.tier - lost);
      p.tierKills = 0;
      p.comfort = 0;
      p.invuln = 1.5;
      s.combat.pendingBulletClear = true;

      fx.spawnRing(p.x, p.y, 12, 235, "#ff3b6b", 0.35);
      fx.spawnParticles(p.x, p.y, "#ff5c77", 28, 280);
    } else if (!this.ctx.memes.tellStory()) {
      this.die();
    }
  }

  die() {
    const { state: { player: p }, fx, game } = this.ctx;
    fx.spawnBrokenPolygonShards(p.x, p.y, "#ff3b6b", 16);
    fx.spawnParticles(p.x, p.y, "#ff3b6b", 48, 350);
    game.enterGameOver();
  }

  // ===================================================================
  // PROGRESSION & OVERDRIVE
  // ===================================================================
  goGiant() {
    const { state: { player: p }, fx } = this.ctx;
    p.full = 0;
    p.overdriveTimer = GIANT_TIME + this.perk("titan");
    this.ctx.state.run.giants++;
    this.ctx.sfx.giant();
    this.ctx.state.feedback.hitstop = 0.12;
    fx.triggerSlowMo(0.35, 0.35);
    fx.triggerShake(0.5, 11);
    fx.triggerEdgeFlash("#ffe047", 0.4);
    fx.spawnRing(p.x, p.y, 12, 260, "#ffe047", 0.5);
    fx.spawnParticles(p.x, p.y, "#ffe047", 34, 340);
    fx.spawnPopup(GAME_W / 2, GAME_H * 0.36, "GIANT!", "#ffe047", 84);
  }

  // GIANT: leaves the rail, bowls over the flock and turns spikes into fruit.
  updateGiant(dt) {
    const s = this.ctx.state;
    const p = s.player;
    const { fx, sfx, encounters, pickups } = this.ctx;
    const on = p.overdriveTimer > 0;
    // Heads home while there is still time to be invincible.
    const charging = p.overdriveTimer > 0.8;
    p.giant += ((charging ? 1 : 0) - p.giant) * Math.min(1, dt * (charging ? 5 : 6));
    if (!p.dash) p.x += ((charging ? GIANT_X : PLAYER_X) - p.x) * Math.min(1, dt * (charging ? 1.7 : 5));
    if (!on) {
      if (p.giant < 0.01) p.giant = 0;
      return;
    }
    // Never blinks out of giant mode into a spike.
    if (p.overdriveTimer < 0.1) p.invuln = Math.max(p.invuln, 1);

    const reach = 22 + p.giant * 70;
    p.giantHitTimer -= dt;
    for (const e of s.entities.enemies) {
      if (e.hp > 0 && Math.hypot(e.x - p.x, e.y - p.y) < reach + e.r) {
        encounters.launch(e, 620 + Math.random() * 260, (e.y - p.y) * 5);
        fx.triggerShake(0.16, 9);
      }
    }
    const bullets = s.entities.enemyBullets;
    for (let i = bullets.length - 1; i >= 0; i--) {
      const b = bullets[i];
      if (Math.hypot(b.x - p.x, b.y - p.y) > reach + b.r) continue;
      bullets.splice(i, 1);
      pickups.spawnBurst(b.x, b.y, 1);
    }
    const boss = s.encounter.boss;
    if (boss && !boss.dying && p.giantHitTimer <= 0 && Math.hypot(boss.x - p.x, boss.y - p.y) < reach + boss.r + 26) {
      p.giantHitTimer = 0.28;
      p.x -= 95;
      boss.hp -= 11 + p.tier * 2;
      boss.hitFlash = 0.12;
      boss.squash = 1.4;
      s.feedback.hitstop = 0.05;
      sfx.wingBreak();
      fx.triggerShake(0.25, 12);
      fx.spawnRing(p.x + reach, p.y, 10, 130, "#ffe047", 0.3);
      fx.spawnParticles(p.x + reach, p.y, "#ffe047", 16, 300);
      pickups.spawnBurst(p.x + reach, p.y, 2);
    }
  }

  // ===================================================================
  // LAST CORNER: one well-timed tap survives the final hit
  // ===================================================================
  updateRescue(realDt) {
    const s = this.ctx.state;
    s.combat.rescue.left -= realDt;
    if (s.combat.rescue.left <= 0) this.failRescue();
  }

  tapRescue() {
    const { state: s, fx, sfx } = this.ctx;
    // Panic taps right after the hit are forgiven.
    if (RESCUE_TIME - s.combat.rescue.left < 0.45) return;
    if (s.combat.rescue.left > RESCUE_WINDOW) return this.failRescue();

    s.combat.rescue = null;
    s.run.rescues++;
    this.revive();
    this.ctx.game.addScore(5000);
    sfx.rescued();
    fx.spawnPopup(GAME_W / 2, GAME_H * 0.36, "SAVED!", "#52ff9c", 84);
  }

  revive() {
    const p = this.ctx.state.player;
    p.tier = 1;
    p.tierKills = 0;
    p.invuln = 2.4;
    this.blastAll();
  }

  // Clears the screen: spikes become fruit and the whole flock goes flying.
  blastAll() {
    const { state: s, fx, sfx, encounters, pickups } = this.ctx;
    const p = s.player;
    for (const b of s.entities.enemyBullets) pickups.spawnBurst(b.x, b.y, 1);
    this.ctx.game.clearEnemyThreats();
    for (const e of s.entities.enemies) encounters.launch(e, 500 + Math.random() * 400, (e.y - p.y) * 3);
    const boss = s.encounter.boss;
    if (boss && !boss.dying) {
      boss.hp = Math.max(1, boss.hp - boss.maxHp * 0.12);
      boss.hitFlash = 0.2;
      boss.squash = 1.4;
    }
    sfx.bigBoom(5);
    s.feedback.hitstop = 0.1;
    fx.triggerSlowMo(0.7, 0.3);
    fx.triggerShake(0.7, 16);
    fx.triggerEdgeFlash("#ffffff", 0.5);
    for (const [r, life] of [[320, 0.4], [640, 0.6], [1000, 0.8]]) fx.spawnRing(p.x, p.y, 20, r, "#ffe047", life);
    fx.spawnParticles(p.x, p.y, "#ffe047", 60, 520);
  }

  // The risky ball, tapped in time: nobody is left standing.
  unleash() {
    const { state: { player: p }, fx, sfx, game } = this.ctx;
    this.blastAll();
    game.addScore(6000);
    sfx.strike();
    for (const y of [130, 270, 410]) this.beam(y, 60, "#ff5fd2", 70, 0.3);
    fx.spawnPopup(GAME_W / 2, 190, "MAYHEM!", "#ff5fd2", 88);
    fx.spawnParticles(p.x, p.y, "#ff5fd2", 40, 560);
  }

  // The risky ball, not tapped in time: one corner is all you keep.
  backfire() {
    const { state: { player: p }, fx } = this.ctx;
    p.hasBubble = false;
    p.invuln = 0;
    p.tier = Math.min(1, p.tier);
    fx.spawnPopup(GAME_W / 2, 190, "KABLOOEY!", "#ff5c77", 80);
    this.damagePlayer();
  }

  failRescue() {
    this.ctx.state.combat.rescue = null;
    this.damagePlayer();
  }

  advanceShapeProgress(points) {
    const s = this.ctx.state;
    const p = s.player;
    if (p.tier >= SHAPE_TIERS.length - 1) return;

    p.tierKills += points;
    if (p.tierKills >= SHAPE_TIERS[p.tier].killsToNext) this.gainTier();
  }

  // One more corner: a stronger shot and one more life.
  gainTier() {
    const { state: s, fx, sfx } = this.ctx;
    const p = s.player;
    if (p.tier >= SHAPE_TIERS.length - 1) return;
    p.tierKills = 0;
    p.tier++;
    s.run.peakTier = Math.max(s.run.peakTier, p.tier);
    p.grown = 1;
    const { name, blast, color } = SHAPE_TIERS[p.tier];
    const y = Math.max(130, Math.min(GAME_H - 120, p.y));
    s.feedback.hitstop = 0.16;
    sfx.grow(p.tier);
    fx.triggerSlowMo(0.45, 0.35);
    fx.triggerShake(0.3, 9);
    fx.triggerEdgeFlash(color, 0.35);
    fx.spawnPopup(p.x + 210, y - 14, name, color, 58);
    fx.spawnPopup(p.x + 210, y + 32, blast, "#ffffff", 34);
    for (const [size, life] of [[110, 0.3], [230, 0.5]]) fx.spawnRing(p.x, p.y, 14, size, color, life);
    fx.spawnParticles(p.x, p.y, color, 26, 320);
  }

  awardKillProgress(isHeavy = false) {
    if (this.ctx.state.tutorial) return;
    this.advanceShapeProgress(isHeavy ? 2 : 1);
  }

  // ===================================================================
  // WEAPONS
  // ===================================================================
  addPlayerBullet(x, y, vx, vy, dmg, r, color, kind = "blast", pierce = false, homing = 0, knockMult = 1.0) {
    const pBullets = this.ctx.state.entities.playerBullets;
    // Safe: player bullets are never added while pBullets is being iterated.
    if (pBullets.length >= MAX_PLAYER_BULLETS) pBullets.shift();
    pBullets.push({
      x,
      y,
      vx,
      vy,
      speed: Math.hypot(vx, vy),
      dmg,
      r,
      color,
      kind,
      pierce,
      homing,
      knockMult,
      blast: 0
    });
    return pBullets[pBullets.length - 1];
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
    if (!bullet.shootable && !bullet.isRicochet && Math.random() < this.perk("golden") * 0.07) bullet.isParryOrb = true;
    const { mood } = this;
    const rush = (1 + this.perk("danger") * 0.1) * (1 + mood * (mood > 0 ? 0.18 : 0.1));
    bullet.vx *= rush;
    bullet.vy *= rush;
    if (bullet.isParryOrb) {
      const luck = this.ctx.state.tutorial ? 1 : random();
      bullet.coin = luck < 0.14 && !this.fullHull ? "gem" : luck < 0.32 ? "ice" : "star";
    }
    eBullets.push(bullet);
    return true;
  }

  fireShapeBlast(superheated = false, y = this.ctx.state.player.y, copy = false) {
    const p = this.ctx.state.player;
    const t = p.tier;
    const bx = p.x + 22;
    const by = y;
    const tilt = getEdgeAimTilt({ y });
    const twin = p.weapon?.id === "twin";
    superheated ||= twin && !!p.weapon.perk;
    for (let i = 0; !copy && i < this.perk("buddy"); i++) {
      const spot = buddySpot(p, i);
      this.addPlayerBullet(spot.x + 16, spot.y, 900, 0, 1.6 + t * 0.4, 6, "#ffcf3f", "spread", false, 3);
    }
    if (p.weapon?.tap) {
      const { costumes, regional } = this.ctx;
      (regional[p.weapon.tap] ? regional : costumes)[p.weapon.tap](tilt);
      return;
    }
    if (twin && !copy) this.fireShapeBlast(superheated, mirrorY(y), true);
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

    if (p.weapon && !p.weapon.head && !twin) {
      this[p.weapon.perk ? "fireCombo" : "fireWeapon"](p.weapon, bx, by, tilt);
      return;
    }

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
    this.fireShape(bx, by, tilt);
  }

  // Every shape has its own shot, see shapeShot() in Scene3D.js for the looks.
  fireShape(bx, by, tilt) {
    const t = this.ctx.state.player.tier;
    const { color } = SHAPE_TIERS[t];
    const fire = (angle, speed, dmg, r, kind, pierce = false, homing = 0, knock = 1) =>
      this.addPlayerBullet(bx, by, Math.cos(angle + tilt) * speed, Math.sin(angle + tilt) * speed, dmg, r, color, kind, pierce, homing, knock);
    if (t === 0) {
      for (const a of [-0.3, 0, 0.3]) fire(a, 900, 1.9, 5.5, "spark", false, a && 1.6);
    } else if (t === 1) {
      for (const a of [-0.33, -0.11, 0.11, 0.33]) fire(a, 1250, 2, 6, "dart", false, 1.8);
    } else if (t === 2) {
      fire(0, 660, 6.5, 17, "block", true, 0, 3).met = new Set();
      for (const a of [-0.27, 0.27]) fire(a, 800, 2.4, 9, "block", false, 1.8, 2);
    } else if (t === 3) {
      for (let i = -3; i <= 3; i++) fire(i * 0.17, 860, 2, 8, "wave", i === 0);
    } else if (t === 4) {
      for (const a of [-0.2, 0.2]) fire(a, 1200, 3.4, 13, "saw", true).met = new Set();
      fire(0, 1060, 4.4, 8, "saw", true);
      for (const a of [-0.5, 0.5]) fire(a, 920, 2, 7, "saw", false, 2);
    } else {
      for (const a of [-0.18, 0, 0.18]) fire(a, 1080, 3.6, 9, "nova", true);
      for (const a of [-0.6, -0.42, -0.26, 0.26, 0.42, 0.6]) fire(a, 940, 1.85, 6, "nova", false, 2.6);
    }
  }

  findNearestTargetAhead(bx, by, reach = 520) {
    const s = this.ctx.state;
    const boss = s.encounter.boss;
    const enemies = s.entities.enemies;
    let best = null;
    let bestDist = reach;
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

  // The weapons with their upgrade.
  fireCombo({ id, color }, x, y, tilt) {
    const t = this.ctx.state.player.tier;
    const { fx, sfx } = this.ctx;
    const fire = (angle, speed, dmg, r, ...rest) =>
      this.addPlayerBullet(x, y, Math.cos(angle) * speed, Math.sin(angle) * speed, dmg, r, color, id, ...rest);
    if (id === "spread") {
      for (let i = -7; i <= 7; i++) Object.assign(fire(tilt + i * 0.16, 900, 3 + t * 0.4, 9), { bounces: 2, color: CONFETTI[(i + 7) % CONFETTI.length] });
    } else if (id === "thunder") {
      sfx.thunder();
      this.beam(y, 9 + t * 2, color, 30);
      for (const hit of this.hitAll((ex) => ex < GAME_W, 3 + t, color)) fx.spawnGrazeArc(hit.x + 30, -20, hit.x, hit.y);
    } else if (id === "rocket") {
      fire(tilt, 700, 14 + t * 2, 24, false, 4, 3).blast = 230;
    } else if (id === "boomerang") {
      for (const a of [-0.5, -0.17, 0.17, 0.5]) fire(tilt + a, 1340, 8 + t, 20, true).midas = true;
    } else {
      fire(tilt, 520, 8 + t, 84, true, 0, 3);
      fx.triggerShake(0.15, 6);
    }
  }

  fireWeapon({ id, color }, x, y, tilt) {
    const t = this.ctx.state.player.tier;
    const fire = (angle, speed, dmg, r, ...rest) =>
      this.addPlayerBullet(x, y, Math.cos(angle) * speed, Math.sin(angle) * speed, dmg, r, color, id, ...rest);
    if (id === "spread") {
      for (let i = -4; i <= 4; i++) fire(tilt + i * 0.13, 960, 3 + t * 0.4, 7);
    } else if (id === "thunder") {
      this.ctx.sfx.zap();
      this.beam(y, 9 + t * 2, color, 24);
    } else if (id === "rocket") {
      for (const a of [-0.55, 0, 0.55]) fire(tilt + a, 620, 7 + t, 9, false, 5.5, 2).blast = 95;
    } else if (id === "boomerang") {
      for (const a of [-0.24, 0.24]) fire(tilt + a, 1340, 8 + t, 17, true);
    } else {
      fire(tilt, 520, 6 + t, 30, true, 0, 2);
    }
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
        const target = b.prey?.hp > 0 ? b.prey : this.findNearestTargetAhead(b.x, b.y);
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
      if (b.kind === "boomerang") b.vx -= 1350 * dt; // comes back
      if (b.met && b.kind === "saw") {
        const out = b.vx > 0;
        b.vx -= 1080 * dt;
        b.vy += (s.player.y - b.y) * SAW_PULL * dt; // swings out and back to you
        if (out && b.vx <= 0) b.met.clear(); // cuts them again on its way home
      }
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      if (b.bounces && (b.y - TOP_BOUND) * (b.y - BOTTOM_BOUND) > 0) {
        b.bounces--;
        b.vy = -b.vy;
        b.y += b.vy * dt * 2;
      }

      let consumed = false;
      for (let k = eBullets.length - 1; k >= 0; k--) {
        const eb = eBullets[k];
        if (!eb.shootable && b.kind !== "sonic" && b.kind !== "longship") continue;
        if (Math.hypot(b.x - eb.x, b.y - eb.y) < eb.r + b.r + 3) {
          if (!eb.shootable) {
            if (eb.isParryOrb) continue;
            fx.spawnParticles(eb.x, eb.y, b.color, 6, 160);
            this.ctx.game.addScore(40);
            eBullets.splice(k, 1);
            continue;
          }
          eb.hp -= b.dmg;
          eb.hitFlash = 0.08;
          fx.spawnParticles(b.x, b.y, "#ffe047", 3, 120);
          if (!b.pierce) {
            this.explode(b);
            pBullets.splice(i, 1);
            consumed = true;
          }
          if (eb.hp <= 0) {
            this.ctx.game.addScore(eb.isClusterBomb ? 350 : 180);
            this.ctx.sfx.pop(s.combat.comboChain);
            fx.spawnRing(eb.x, eb.y, 6, eb.isClusterBomb ? 58 : 34, "#ffe047", 0.24);
            fx.spawnParticles(eb.x, eb.y, "#ff9f1c", 12, 200);
            eBullets.splice(k, 1);
          }
          if (consumed) break;
        }
      }
      if (consumed) continue;

      if (b.x > GAME_W + 35 || b.x < -35 || (!b.met && (b.y < -35 || b.y > GAME_H + 35))) pBullets.splice(i, 1);
    }
  }

  // Rockets hurt everything around the hit; kunai stick to what they hit.
  explode(b, target = null) {
    if (target) this.ctx.costumes.onHit(b, target);
    if (b.midas && Math.random() < 0.3) this.ctx.pickups.spawnBurst(b.x, b.y, 1);
    if (!b.blast) return;
    const { fx, sfx, state: s } = this.ctx;
    sfx.bigBoom(4);
    fx.triggerShake(0.12, 6);
    fx.spawnRing(b.x, b.y, 10, b.blast, b.color, 0.28);
    fx.spawnParticles(b.x, b.y, "#ffb12e", 12, 260);
    for (const e of s.entities.enemies) {
      if (e.closed || Math.hypot(e.x - b.x, e.y - b.y) > b.blast) continue;
      e.hp -= b.dmg;
      e.hitFlash = 0.1;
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
      if (b.pull) b.vx += b.pull * dt;
      if (b.waveAmp) {
        b.wavePhase += dt * b.waveFreq;
        b.y = b.baseY + Math.sin(b.wavePhase) * b.waveAmp;
      } else {
        if (b.ay) b.vy += b.ay * dt;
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
      if (b.isParryOrb && dist < b.r + COIN_REACH) {
        eBullets.splice(i, 1);
        this.catchCoins([b.coin]);
        continue;
      }
      const hitDist = b.r + p.hurtR;

      if (dist < hitDist) {
        eBullets.splice(i, 1);
        this.damagePlayer();
        if (s.phase !== "PLAYING") return;
        continue;
      }

      if (!b.grazed && !b.isParryOrb && p.invuln <= 0 && dist < hitDist + GRAZE_PAD) {
        b.grazed = true;
        s.run.grazes++;
        this.ctx.game.addScore(100);
        fx.spawnPopup(p.x - 46, p.y - 24, "CLOSE!", "#8ff0ff", 13);
        sfx.graze();
        p.trailFlashTimer = 0.16;
        fx.spawnGrazeArc(p.x, p.y, b.x, b.y, true);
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
  // LIGHTNING (cosmetic lifetimes — real time, frame level)
  // ===================================================================
  updatePlayerBeams(realDt) {
    const beams = this.ctx.state.hazards.playerBeams;
    for (let i = beams.length - 1; i >= 0; i--) {
      beams[i].life -= realDt;
      if (beams[i].life <= 0) beams.splice(i, 1);
    }
  }
}

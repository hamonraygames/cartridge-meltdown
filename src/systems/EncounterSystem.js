/**
 * LAST CORNER: SHAPE UP! — systems/EncounterSystem.js
 * ---------------------------------------------------------------------------
 * Owns everything the Evil Genius throws at the player: formations, swoop
 * ambushes, ordinary enemy behaviour, all four bosses, telegraphed lasers
 * and sweeping gates. Executes the director's commands.
 *
 * Correctness fixes carried into this module:
 *  - [A] A swoop warning that fails to spawn because the enemy cap is full
 *    now decrements its formation (as an ESCAPE). Previously the formation
 *    stayed in activeFormations forever and its wave-clear became
 *    unobtainable.
 *  - [C] Wave-clear now bumps the no-hit multiplier BEFORE awarding the
 *    score, so the floating "+N" text equals the points actually granted.
 *  - [D] The rex_cluck anti-camping laser aims at the player's real
 *    position (clamped inside the collision envelope). The old fixed
 *    TOP_BOUND+26 / BOTTOM_BOUND-26 placement missed a wall-hugger by
 *    3.5 px and never punished camping.
 *  - The victory banner now shows the real bonus (including the loop
 *    multiplier) instead of a fixed 4500 * streak.
 *  - swoopWarnings / lasers / sweepingGates are hard-capped.
 * ---------------------------------------------------------------------------
 */
import { startDeath, updateDeath } from "./BossDeaths.js";
import { MIDS } from "./MidBosses.js";
import { LAST_WORDS, lob, MOVES, noodle, spawnBat, spawnMinion } from "./Specials.js";
import {
  MEAL_EVERY,
  GAME_W,
  GAME_H,
  BOSS_TARGET_X,
  TOP_BOUND,
  BOTTOM_BOUND,
  MAX_ENEMIES,
  MAX_SWOOP_WARNINGS,
  MAX_LASERS,
  MAX_SWEEPING_GATES,
  JUICE_COLORS,
  JELLY_COLORS,
  SHAPE_TIERS,
  SPECIALS,
  isEnemyVulnerable,
  random
} from "../config.js";

const GATES = [0.66, 0.33];
const SHIFT_TIME = 0.9;

// In this order, each at most twice a run, until you have done it.
const LESSONS = [
  ["smashes", "hero_3", "NEW: HOLD, THEN LET GO!"],
  ["counters", "hero_4", "NEW: FLIP AT THE LAST MOMENT!"],
  ["uppercuts", "hero_5", "NEW: TAP, TAP, HOLD!"],
  ["kicks", "hero_6", "NEW: 3 QUICK TAPS!"]
];

export class EncounterSystem {
  /** @param {import("../Game.js").GameContext} ctx shared game context */
  constructor(ctx) {
    this.ctx = ctx;
  }

  get boss() {
    return this.ctx.state.encounter.boss;
  }

  getAliveWings() {
    const boss = this.boss;
    if (!boss || !boss.wings) return [];
    return boss.wings.filter((w) => !w.destroyed);
  }

  // ===================================================================
  // DIRECTOR COMMAND EXECUTION
  // ===================================================================
  executeCommand(cmd) {
    const s = this.ctx.state;
    const game = this.ctx.game;
    const fx = this.ctx.fx;
    const sfx = this.ctx.sfx;

    if (cmd.type === "ERA_SHIFT") {
      s.run.highestStage = Math.max(s.run.highestStage, this.ctx.director.stage);
      s.era = cmd.era;
      game.clearEnemyThreats();
      s.feedback.hitstop = 0.08;
      fx.triggerShake(0.36, 9);
      fx.triggerEdgeFlash(cmd.era.accent, 0.36);
      fx.spawnRing(GAME_W * 0.5, GAME_H * 0.5, 20, 620, cmd.era.accent, 0.5);
      game.showCard();
      sfx.cartridgeSlam();
    } else if (cmd.type === "OVERDRIVE_LOOP") {
      s.era = cmd.era;
      s.run.loop = cmd.loop;
      fx.spawnPopup(GAME_W / 2, GAME_H * 0.7, "HE WILL BE BACK!", "#ffe047", 61);
      game.clearEnemyThreats();
      fx.triggerShake(0.42, 10);
      fx.triggerEdgeFlash("#ffe600", 0.4);
      fx.spawnRing(GAME_W * 0.5, GAME_H * 0.5, 20, 620, "#ffe600", 0.5);
      game.showCard();
      sfx.shapeUp();
    } else if (cmd.type === "SPAWN_FORMATION") {
      this.spawnFormation(cmd);
    } else if (cmd.type === "SPAWN_SWOOP_AMBUSH") {
      this.spawnSwoopAmbush(cmd);
    } else if (cmd.type === "SPAWN_SNAKE") {
      this.spawnSnake(cmd);
    } else if (cmd.type === "SPAWN_GAME") {
      this.ctx.flock.start(cmd);
    } else if (cmd.type === "SPAWN_GAUNTLET") {
      this.ctx.obstacles.start(cmd);
    } else if (cmd.type === "SPAWN_JAM") {
      this.ctx.obstacles.jam();
    } else if (cmd.type === "SPAWN_RISK") {
      this.ctx.pickups.spawnRisk();
    } else if (cmd.type === "SPAWN_BANDIT") {
      this.spawnBandit(cmd);
    } else if (cmd.type === "SPAWN_LASER") {
      if (cmd.antiCamp) s.combat.edgeCampTimer = 0;
      sfx.laserWarn();
      this.addLaser(cmd.y, cmd.telegraph, cmd.duration);
    } else if (cmd.type === "SPAWN_BOSS") {
      s.entities.enemies.length = 0;
      s.hazards.swoopWarnings.length = 0;
      s.encounter.activeFormations.clear();
      game.clearEnemyThreats();

      const mid = cmd.mid && MIDS[cmd.bossType];
      const r = mid?.r || (cmd.bossType === "rex_cluck" ? 64 : 68);
      const slots = mid ? mid.wings?.(r) : cmd.hasWings ? [{ dx: -16, dy: -r - 14 }, { dx: -16, dy: r + 14 }] : null;
      const wings = slots && slots.map((slot) => {
        const hp = cmd.wingHp * (slot.hp || 1);
        return { ...slot, r: 23, hp, maxHp: hp, destroyed: false, hitFlash: 0 };
      });

      s.feedback.flipped = false;
      s.encounter.boss = {
        bossType: cmd.bossType,
        name: cmd.bossName,
        mid: !!cmd.mid,
        x: GAME_W + 115,
        targetX: BOSS_TARGET_X,
        y: GAME_H * 0.5,
        r,
        hp: cmd.hp,
        maxHp: cmd.hp,
        gates: [...GATES],
        shift: 0,
        wings,
        phase: 0,
        phaseBroken: false,
        dying: false,
        hitFlash: 0,
        squash: 0,
        loop: cmd.loop,
        pace: cmd.pace,
        beat: "SHOWTIME",
        beatTimer: 0.9,
        patternIndex: 0,
        trick: null, // see BossTricks
        air: 0,
        spin: 0,
        attackStepTimer: 0,
        attackTick: 0,
        wallGapY: GAME_H * 0.5,
        zipperPhase: 0
      };

      fx.triggerEdgeFlash(s.era.accent, 0.34);
      fx.triggerShake(0.4, 9);
      sfx.cartridgeSlam();
      sfx.roar();
      if (mid) fx.spawnPopup(GAME_W / 2, GAME_H * 0.3, mid.name, "#ffe047", 62);
      else game.showCard(true);
    }
  }

  // ===================================================================
  // CAPPED HAZARD SPAWNERS (collection-boundary policy)
  // ===================================================================
  addLaser(y, telegraph, duration) {
    const lasers = this.ctx.state.hazards.lasers;
    if (lasers.length >= MAX_LASERS) return false; // preserve existing threats
    lasers.push({
      y,
      telegraph,
      maxTelegraph: telegraph,
      duration,
      fired: false
    });
    return true;
  }

  addSweepingGate(gate) {
    const gates = this.ctx.state.hazards.sweepingGates;
    if (gates.length >= MAX_SWEEPING_GATES) return false;
    gates.push(gate);
    return true;
  }

  // ===================================================================
  // FORMATIONS & SWOOPERS
  // ===================================================================
  spawnFormation(cmd) {
    const s = this.ctx.state;
    const fid = cmd.formationId;
    const enemies = s.entities.enemies;
    const spawned = [];

    const makeEnemy = (opts) => {
      if (enemies.length + spawned.length >= MAX_ENEMIES) return;
      spawned.push({
        formationId: fid,
        pattern: cmd.pattern,
        archetype: opts.archetype || cmd.archetype,
        tint: opts.tint,
        stack: opts.stack,
        floor: opts.floor,
        x: opts.startX,
        y: opts.startY,
        slotX: opts.slotX,
        slotY: opts.slotY,
        r: (opts.r || 18) * cmd.size,
        hp: opts.hp || cmd.hp,
        maxHp: opts.hp || cmd.hp,
        stage: opts.stage || "ENTER",
        holdTimer: cmd.holdTime,
        phase: opts.phase || 0,
        shootTimer: opts.shootDelay,
        fireInterval: cmd.fireInterval,
        bulletSpeed: cmd.bulletSpeed,
        isParryShooter: opts.isParryShooter || false,
        isWheelCore: opts.isWheelCore || false,
        isBloater: opts.isBloater || false,
        juiceColor: opts.juiceColor || "#72ff47",
        wheelCoreId: opts.wheelCoreId || 0,
        orbitAngle: opts.orbitAngle || 0,
        orbitRadius: opts.orbitRadius || 0,
        exitVx: opts.exitVx || -245,
        hitFlash: 0,
        knockX: 0,
        squash: 0
      });
    };

    if (cmd.pattern === "line") {
      const gap = Math.min(96, 390 / cmd.count);
      for (let i = 0; i < cmd.count; i++) {
        const y = GAME_H * 0.5 + (i - (cmd.count - 1) / 2) * gap;
        makeEnemy({
          startX: GAME_W + 60 + i * 34,
          startY: y,
          slotX: i % 2 ? 735 : 680,
          slotY: y,
          phase: i * 0.6,
          shootDelay: 1.1 + i * 0.5
        });
      }
    } else if (cmd.pattern === "firing_line") {
      const topToBot = random() < 0.5;
      const span = BOTTOM_BOUND - TOP_BOUND - 76;
      for (let i = 0; i < 5; i++) {
        const y = TOP_BOUND + 38 + (i / 4) * span;
        const order = topToBot ? i : 4 - i;
        makeEnemy({
          startX: GAME_W + 65 + order * 36,
          startY: y,
          slotX: 675,
          slotY: y,
          phase: i * 0.4,
          shootDelay: 0.4 + order * 0.18,
          isParryShooter: i === 2
        });
      }
      for (let i = 0; i < 4; i++) {
        const y = TOP_BOUND + 72 + (i / 3) * (span - 68);
        makeEnemy({
          startX: GAME_W + 145 + i * 32,
          startY: y,
          slotX: 775,
          slotY: y,
          phase: i * 0.5 + 1,
          shootDelay: 0.75 + i * 0.22
        });
      }
    } else if (cmd.pattern === "v_wedge") {
      const slots = [
        { dx: -95, dy: 0 },
        { dx: -45, dy: -58 },
        { dx: -45, dy: 58 },
        { dx: 12, dy: -115 },
        { dx: 12, dy: 115 },
        { dx: 68, dy: -162 },
        { dx: 68, dy: 0 },
        { dx: 68, dy: 162 }
      ];
      for (let i = 0; i < Math.min(cmd.count || 8, slots.length); i++) {
        const sl = slots[i];
        const sy = Math.max(TOP_BOUND + 26, Math.min(BOTTOM_BOUND - 26, GAME_H * 0.5 + sl.dy));
        makeEnemy({
          startX: GAME_W + 95 + sl.dx,
          startY: sy,
          slotX: 735 + sl.dx,
          slotY: sy,
          phase: 0,
          shootDelay: 0.6 + (i % 3) * 0.25,
          isParryShooter: i === 0 || i === 6
        });
      }
    } else if (cmd.pattern === "orbit_wheel") {
      const cx = 735;
      const cy = GAME_H * 0.5;
      makeEnemy({
        archetype: cmd.coreArchetype,
        startX: GAME_W + 95,
        startY: cy,
        slotX: cx,
        slotY: cy,
        r: 26,
        hp: cmd.coreHp,
        shootDelay: 0.9,
        isWheelCore: true,
        wheelCoreId: fid,
        isParryShooter: true
      });
      const ringCount = 8;
      for (let i = 0; i < ringCount; i++) {
        const ang = (i * Math.PI * 2) / ringCount;
        makeEnemy({
          startX: GAME_W + 95 + Math.cos(ang) * 92,
          startY: cy + Math.sin(ang) * 92,
          slotX: cx,
          slotY: cy,
          r: 17,
          shootDelay: 0.8 + (i % 4) * 0.28,
          wheelCoreId: fid,
          orbitAngle: ang,
          orbitRadius: 92
        });
      }
    } else if (cmd.pattern === "pincer_split") {
      for (let i = 0; i < 4; i++) {
        const sx = 615 + i * 70;
        makeEnemy({
          startX: GAME_W + 60 + i * 70,
          startY: TOP_BOUND + 26,
          slotX: sx,
          slotY: TOP_BOUND + 26,
          shootDelay: 0.5 + i * 0.22,
          isParryShooter: i === 1
        });
        makeEnemy({
          startX: GAME_W + 60 + i * 70,
          startY: BOTTOM_BOUND - 26,
          slotX: sx,
          slotY: BOTTOM_BOUND - 26,
          shootDelay: 0.62 + i * 0.22,
          isParryShooter: i === 2
        });
      }
    }

    const bloaterSlots = [
      { x: 640, y: GAME_H * 0.36 },
      { x: 710, y: GAME_H * 0.66 }
    ];
    // Only some of the squad shoots, and only some of those drop gold.
    const step = spawned.length / Math.max(1, cmd.shooters);
    const armed = new Set(Array.from({ length: cmd.shooters }, (_, i) => spawned[Math.floor((i + 0.5) * step)]));
    let golden = cmd.gold;
    for (const e of spawned) {
      if (!armed.has(e)) e.shootTimer = Infinity;
      e.isParryShooter = armed.has(e) && golden-- > 0;
    }
    for (let b = 0; b < cmd.bloaters; b++) {
      const slot = bloaterSlots[b];
      makeEnemy({
        archetype: "juice_bloater",
        startX: GAME_W + 90 + b * 95,
        startY: slot.y,
        slotX: slot.x,
        slotY: slot.y,
        r: 24,
        hp: cmd.bloaterHp,
        shootDelay: 99,
        isBloater: true,
        juiceColor: JUICE_COLORS[Math.floor(Math.random() * JUICE_COLORS.length)],
        phase: Math.random() * 6
      });
    }

    this.addCast(cmd, makeEnemy);
    this.teach();

    if (spawned.length > 0) {
      // Register with the count that ACTUALLY spawned — never cmd count —
      // so the formation can always complete.
      s.encounter.activeFormations.set(fid, { remaining: spawned.length, escaped: false });
      for (const e of spawned) enemies.push(e);
    }
  }

  teach() {
    const { state: s, director, game } = this.ctx;
    if (director.beatIndex % 2 === 0 || s.run.learning) return;
    const { taught } = s.run;
    const lesson = LESSONS.find(([what]) => !s.meta.data.counts[what] && !s.run[what] && (taught[what] || 0) < 2 && !(what === "kicks" && s.player.weapon?.head));
    if (!lesson) return;
    const [what, icon, text] = lesson;
    taught[what] = (taught[what] || 0) + 1;
    game.toast(icon, text, 0);
  }

  // Special enemies: spread out alone, or lined up behind a formation.
  addCast({ cast, pattern, hp, size }, makeEnemy) {
    const kinds = Object.entries(cast).flatMap(([kind, n]) => Array(n).fill(kind));
    kinds.forEach((kind, i) => {
      const { hp: tough, r, shoots, apart } = SPECIALS[kind];
      const tint = JELLY_COLORS[i % JELLY_COLORS.length];
      const stack = kind === "tiki" ? Math.floor(i / 3) : undefined;
      const x = apart ? 540 + i * apart : stack === undefined ? (pattern === "cast" ? 660 + (i % 2) * 95 : 830) : 640 + stack * 130;
      const y = stack === undefined ? TOP_BOUND + ((i + 0.5) / kinds.length) * (BOTTOM_BOUND - TOP_BOUND) : BOTTOM_BOUND - 40 - (i % 3) * r * size * 1.7;
      makeEnemy({ archetype: kind, tint, stack, floor: i % 3, startX: GAME_W + 60 + i * 40, startY: y, slotX: x, slotY: y, r, hp: hp * tough, phase: i * 1.3, shootDelay: kind === "penguin" ? 1 + i * 0.95 : shoots ? 1 + i * 0.4 : Infinity, isParryShooter: shoots && i % 2 === 0 });
    });
  }

  // Not part of the wave: it only wants to get away with the fruit.
  spawnBandit({ hp, size }) {
    const { r, hp: tough } = SPECIALS.bandit;
    this.ctx.state.entities.enemies.push({ formationId: 0, pattern: "bandit", archetype: "bandit", x: GAME_W + 40, y: GAME_H / 2, slotX: 540, slotY: GAME_H / 2,
      r: r * size, hp: hp * tough, maxHp: hp * tough, stage: "LOOT", holdTimer: 7, phase: 0, shootTimer: Infinity, fireInterval: Infinity, bulletSpeed: 0,
      exitVx: 0, hitFlash: 0, knockX: 0, squash: 0 });
    this.ctx.sfx.sneer();
  }

  // Half a jelly is still a jelly.
  splitJelly(e) {
    const { enemies } = this.ctx.state.entities;
    const formation = this.ctx.state.encounter.activeFormations.get(e.formationId);
    if (e.small || !formation || enemies.length + 2 > MAX_ENEMIES) return;
    for (const side of [-1, 1]) {
      const y = Math.max(TOP_BOUND + 24, Math.min(BOTTOM_BOUND - 24, e.y + side * 52));
      enemies.push({ ...e, small: true, launch: null, cut: false, roped: false, bowled: 0, x: Math.max(430, e.x + 14), y, slotY: y, r: e.r * 0.66, hp: e.maxHp * 0.4, maxHp: e.maxHp * 0.4,
        phase: e.phase + side, hitFlash: 0, knockX: 12, squash: 1, stage: "HOLD", holdTimer: Math.max(4, e.holdTimer) });
      formation.remaining++;
    }
    this.ctx.sfx.juiceSplat(1);
    this.ctx.fx.spawnJuiceSplatter(e.x, e.y, e.tint);
  }

  spawnSwoopAmbush(cmd) {
    const s = this.ctx.state;
    const warnings = s.hazards.swoopWarnings;
    const fid = cmd.formationId;

    let queued = 0;
    for (let i = 0; i < cmd.count; i++) {
      if (warnings.length >= MAX_SWOOP_WARNINGS) break; // refuse, never drop silently
      const y = TOP_BOUND + 45 + random() * (BOTTOM_BOUND - TOP_BOUND - 90);
      warnings.push({
        formationId: fid,
        y,
        delay: 0.12 + i * cmd.gap,
        warnTimer: cmd.warn,
        archetype: cmd.archetype,
        hp: cmd.hp,
        speed: cmd.speed,
        size: cmd.size,
        phase: random() * 6,
        waveAmp: 42 + random() * 35,
        waveFreq: 4.5 + random() * 2
      });
      queued++;
    }

    if (queued > 0) {
      s.encounter.activeFormations.set(fid, { remaining: queued, escaped: false });
    }
  }

  // A conga line that weaves across the whole field, straight over the rail.
  spawnSnake(cmd) {
    const { enemies } = this.ctx.state.entities;
    const count = Math.min(cmd.count, MAX_ENEMIES - enemies.length);
    const flip = random() < 0.5 ? -1 : 1;
    for (let i = 0; i < count; i++) {
      enemies.push({
        formationId: cmd.formationId, pattern: "snake", archetype: cmd.archetype, x: GAME_W + 30 + i * 46, y: GAME_H / 2,
        slotX: 0, slotY: GAME_H * 0.52, r: 18 * cmd.size, hp: cmd.hp, maxHp: cmd.hp, stage: "SNAKE", holdTimer: 0,
        phase: i * 0.4, shootTimer: Infinity, fireInterval: Infinity, bulletSpeed: 0, waveAmp: 168 * flip, waveFreq: 0,
        exitVx: -cmd.speed, hitFlash: 0, knockX: 0, squash: 0
      });
    }
    if (count > 0) this.ctx.state.encounter.activeFormations.set(cmd.formationId, { remaining: count, escaped: false });
  }

  // Sends an enemy flying: it dies, tumbles and bowls over whoever it hits.
  launch(e, vx, vy) {
    if (e.hp > 0) e.hp = 0;
    e.launch = { vx, vy };
  }

  updateTumblers(dt) {
    const { tumblers, enemies } = this.ctx.state.entities;
    for (let i = tumblers.length - 1; i >= 0; i--) {
      const t = tumblers[i];
      t.age += dt;
      this.ctx.smash.juggle(t, dt);
      t.vy += 900 * dt;
      t.x += t.vx * dt;
      t.y += t.vy * dt;
      t.rot += t.spin * dt;
      for (const e of enemies) {
        if (t.hits <= 0) break;
        if (e.hp <= 0 || !isEnemyVulnerable(e) || Math.hypot(e.x - t.x, e.y - t.y) > e.r + t.r) continue;
        t.hits--;
        e.hp -= t.power;
        e.hitFlash = 0.1;
        e.squash = 1;
        t.vx *= 0.8;
        if (e.hp <= 0) {
          e.launch = { vx: t.vx * 0.9 + 60, vy: (e.y - t.y) * 9 - 60 };
          e.bowled = t.chain + 1;
        }
      }
      if (t.y > GAME_H + 90 || t.x > GAME_W + 160 || t.age > 3) tumblers.splice(i, 1);
    }
  }

  /** Takes the formation id directly — it never needed the whole enemy. */
  registerFormationMemberGone(formationId, wasKilled) {
    const s = this.ctx.state;
    const f = s.encounter.activeFormations.get(formationId);
    if (!f) return;
    if (!wasKilled) f.escaped = true;
    f.remaining--;
    if (f.remaining <= 0) {
      s.encounter.activeFormations.delete(formationId);
      if (!f.escaped) {
        s.run.waveClears++;
        // FIX [C]: bump the multiplier FIRST, then award, so the announced
        // bonus matches the score actually granted by addScore().
        this.ctx.game.bumpNoHitMultiplier();
        this.ctx.game.addScore(1000);
        this.ctx.director.rewardWave(this.ctx.pickups);
        this.ctx.sfx.waveClear();
        this.ctx.fx.triggerEdgeFlash("#52ff9c", 0.22);
      }
    }
  }

  updateSwoopWarnings(dt) {
    const s = this.ctx.state;
    const warnings = s.hazards.swoopWarnings;
    const enemies = s.entities.enemies;

    for (let i = warnings.length - 1; i >= 0; i--) {
      const w = warnings[i];
      if (w.delay > 0) {
        w.delay -= dt;
        continue;
      }
      w.warnTimer -= dt;
      if (w.warnTimer <= 0) {
        if (enemies.length < MAX_ENEMIES) {
          enemies.push({
            formationId: w.formationId,
            pattern: "swooper",
            archetype: w.archetype,
            x: GAME_W + 24,
            y: w.y,
            slotX: 0,
            slotY: w.y,
            r: 18 * w.size,
            hp: w.hp,
            maxHp: w.hp,
            stage: "SWOOP",
            holdTimer: 0,
            phase: w.phase,
            shootTimer: 99,
            fireInterval: 99,
            bulletSpeed: 0,
            waveAmp: w.waveAmp,
            waveFreq: w.waveFreq,
            exitVx: -w.speed,
            hitFlash: 0,
            knockX: 0,
            squash: 0
          });
        } else {
          // FIX [A]: no room to spawn — this member "escapes" instead of
          // vanishing, so the formation can still complete (or correctly
          // forfeit its wave-clear) instead of hanging forever.
          this.registerFormationMemberGone(w.formationId, false);
        }
        warnings.splice(i, 1);
      }
    }
  }

  // ===================================================================
  // ORDINARY ENEMIES
  // ===================================================================
  updateEnemies(dt, rawStep) {
    const s = this.ctx.state;
    const p = s.player;
    const enemies = s.entities.enemies;
    const pBullets = s.entities.playerBullets;
    const fx = this.ctx.fx;
    const sfx = this.ctx.sfx;
    const combat = this.ctx.combat;

    this.updateTumblers(dt);
    if (s.combat.freeze > 0) {
      s.combat.freeze -= dt;
      dt = 0;
    }

    this.ctx.flock.update(dt);

    for (let i = enemies.length - 1; i >= 0; i--) {
      const e = enemies[i];
      e.phase += dt * 3.1;
      if (e.hitFlash > 0) e.hitFlash -= rawStep;
      e.knockX *= Math.pow(0.002, rawStep);

      if (e.stage === "SWOOP") {
        e.x += e.exitVx * dt;
        e.y = Math.max(TOP_BOUND + 12, Math.min(BOTTOM_BOUND - 12, e.slotY + Math.sin(e.phase * e.waveFreq * 0.4) * e.waveAmp));
      } else if (e.stage === "LOOT") {
        e.holdTimer -= dt;
        const away = e.holdTimer <= 0;
        e.x += away ? 380 * dt : (e.slotX - e.x) * Math.min(1, dt * 2.4);
        e.y = e.slotY + Math.sin(e.phase * 0.75) * 165;
      } else if (e.stage === "SNAKE") {
        e.x += e.exitVx * dt;
        e.y = e.slotY + Math.sin((GAME_W - e.x) * 0.0098) * e.waveAmp;
      } else if (e.stage === "ENTER") {
        let tx = e.slotX;
        let ty = e.slotY;
        if (e.orbitRadius > 0) {
          e.orbitAngle += dt * 1.45;
          tx = e.slotX + Math.cos(e.orbitAngle) * e.orbitRadius;
          ty = e.slotY + Math.sin(e.orbitAngle) * e.orbitRadius;
        }
        // Pulls harder over time, or it would never catch up with a slot that moves.
        e.age = (e.age || 0) + dt;
        const pull = Math.min(1, dt * (7.2 + e.age * 8));
        e.x += (tx - e.x) * pull;
        e.y += (ty - e.y) * pull;
        if (Math.hypot(tx - e.x, ty - e.y) < 10) {
          e.stage = "HOLD";
          fx.spawnRing(e.x, e.y, 4, e.r + 12, "#ffffff", 0.16);
        }
      } else if (e.stage === "HOLD") {
        e.holdTimer -= dt;
        if (e.isBloater) {
          e.x -= 28 * dt;
          e.y = Math.max(TOP_BOUND + 26, Math.min(BOTTOM_BOUND - 26, e.slotY + Math.sin(e.phase * 1.2) * 38));
        } else if (e.orbitRadius > 0) {
          e.orbitAngle += dt * 1.6;
          e.x = e.slotX + Math.cos(e.orbitAngle) * e.orbitRadius;
          e.y = e.slotY + Math.sin(e.orbitAngle) * e.orbitRadius;
        } else if (MOVES[e.archetype] && !e.isWheelCore) {
          MOVES[e.archetype](e, dt, this.ctx);
        } else if (e.pattern === "v_wedge") {
          e.y = e.slotY + Math.sin(e.phase * 0.7) * 48;
        } else if (e.pattern === "firing_line") {
          e.x = e.slotX + Math.sin(e.phase * 1.1) * 14;
        } else if (e.isWheelCore) {
          e.y = e.slotY + Math.sin(e.phase * 0.8) * 14;
        }
        if (e.holdTimer <= 0 && e.stage === "HOLD") e.stage = "EXIT";
      } else {
        e.x += e.exitVx * dt;
      }

      if (e.stage === "HOLD" && !e.isBloater) {
        e.shootTimer -= dt;
        if (e.shootTimer <= 0) {
          e.shootTimer = e.fireInterval;
          this.fireFormationBullet(e);
        }
      }

      if (isEnemyVulnerable(e)) {
        for (let j = pBullets.length - 1; j >= 0; j--) {
          const b = pBullets[j];
          if (b.from === e || b.met?.has(e)) continue;
          const ex = e.x + e.knockX;
          if (Math.hypot(b.x - ex, b.y - e.y) < e.r + b.r) {
            if (e.closed && b.kind !== "longship") {
              // Bounces off the shell.
              e.squash = 0.5;
              sfx.shieldClink();
              fx.spawnParticles(b.x, b.y, "#d8ffd0", 3, 200);
              combat.explode(b);
              pBullets.splice(j, 1);
              continue;
            }
            if (e.bubbled && b.kind !== "longship") {
              e.bubbled = false;
              sfx.bubblePop();
              fx.spawnRing(e.x, e.y, e.r, e.r * 2.2, "#bff4ff", 0.25);
              fx.spawnParticles(e.x, e.y, "#bff4ff", 8, 190);
              pBullets.splice(j, 1);
              continue;
            }
            e.hp -= b.dmg;
            e.hitFlash = 0.08;
            e.knockX = Math.min(24, e.knockX + 8.5 * (b.knockMult || 1));
            fx.jiggle(e, b);
            fx.spawnParticles(b.x, b.y, b.color, 4, 170, 100);
            combat.explode(b, e);
            if (b.met) b.met.add(e);
            else if (!b.pierce) pBullets.splice(j, 1);
            else if (!["sonic", "boomerang", "longship"].includes(b.kind)) b.pierce = false;
            if (e.hp <= 0) {
              e.launch ||= { vx: 330 + b.dmg * 14, vy: (e.y - b.y) * 13 - 130 };
              break;
            }
          }
        }
      }

      if (e.hp <= 0 && !LAST_WORDS[e.archetype]?.(e, this.ctx)) {
        s.run.kills++;
        s.run.beaten[e.archetype] = (s.run.beaten[e.archetype] || 0) + 1;
        s.combat.comboChain++;
        s.combat.comboChainTimer = 2.0;

        if (e.isBloater) {
          s.combat.juiceChainCount++;
          s.combat.juiceChainTimer = 0.9;
          this.ctx.game.addScore(350 * s.combat.juiceChainCount);
          s.feedback.hitstop = 0.06;
          sfx.juiceSplat(s.combat.juiceChainCount);
          fx.triggerShake(0.2, 8.0);
          fx.spawnJuiceSplatter(e.x, e.y, e.juiceColor);
          fx.spawnRing(e.x, e.y, 12, 155, e.juiceColor, 0.34);
          fx.spawnRing(e.x, e.y, 6, 95, "#ffffff", 0.24);
          fx.spawnParticles(e.x, e.y, e.juiceColor, 34, 300);

          for (let k = 0; k < enemies.length; k++) {
            const other = enemies[k];
            if (other === e || other.hp <= 0) continue;
            const d = Math.hypot(other.x - e.x, other.y - e.y);
            if (d <= 155) {
              other.hp -= 14;
              other.hitFlash = 0.14;
              other.knockX = Math.min(28, other.knockX + 18);
              other.squash = 1.0;
              fx.spawnParticles(other.x, other.y, e.juiceColor, 6, 200);
            }
          }

          const seedCount = 13;
          for (let k = 0; k < seedCount; k++) {
            const a = (k * Math.PI * 2) / seedCount + Math.random() * 0.18;
            combat.addPlayerBullet(e.x, e.y, Math.cos(a) * 680, Math.sin(a) * 680, 5.0, 6.5, e.juiceColor, "blast", true, 4.0, 1.4);
          }
        } else {
          const bowled = e.bowled || 0;
          const points = (e.isWheelCore ? 450 : 120) * (bowled + 1);
          const won = this.ctx.game.addScore(points);
          sfx.pop(s.combat.comboChain);
          if (bowled) {
            sfx.bowl(bowled);
            fx.spawnPopup(e.x, e.y - 20, `+${won}`, "#ffe047", 17 + Math.min(14, bowled * 3));
            if (++s.combat.strike === 5) {
              s.run.strikes++;
              fx.spawnPopup(e.x - 40, e.y - 60, "STRIKE!", "#ff5fd2", 46);
              fx.triggerSlowMo(0.3, 0.4);
              fx.blast(e.x, e.y, 200);
              this.ctx.game.addScore(2000);
              sfx.strike();
              if (this.ctx.memes.once("strike")) this.ctx.memes.wearShades();
            }
          } else {
            s.combat.strike = 0;
          }
          fx.triggerShake(0.065, e.isWheelCore ? 5.5 : 2.8);
          fx.spawnRing(e.x, e.y, 6, e.isWheelCore ? 95 : 36, e.isWheelCore ? "#ffe047" : "#ff9f1c", 0.24);
          fx.spawnParticles(e.x, e.y, e.isWheelCore ? "#ffe047" : "#ff9f1c", e.isWheelCore ? 20 : 10, 215);
        }

        if (e.isWheelCore) {
          for (let k = 0; k < enemies.length; k++) {
            const other = enemies[k];
            if (other !== e && other.wheelCoreId === e.wheelCoreId) {
              other.hp = 0;
              fx.spawnRing(other.x, other.y, 6, 48, "#ffe047", 0.25);
            }
          }
        }

        if (s.run.kills % MEAL_EVERY === 0 && !s.tutorial && !e.isBloater && !e.roped) {
          this.ctx.pickups.spawnMeal(e.x, e.y);
        } else if (!e.isBloater && s.entities.tumblers.length < 26) {
          const { vx, vy } = e.launch || { vx: 260 + Math.random() * 160, vy: -160 - Math.random() * 160 };
          // The samurai leaves two halves.
          for (const half of e.cut ? [1, -1] : [0]) {
            const t = { archetype: e.archetype, tint: e.tint, half, x: e.x, y: e.y - half * 6, vx: vx + half * 60, vy: Math.max(-560, Math.min(460, vy - half * 190)), r: e.crate ? 22 : e.r,
              rot: 0, spin: (half || 1) * (6 + Math.random() * 9), hits: half ? 1 : e.slipped ? 5 : e.bowls || 2, power: 9 + s.player.tier * 1.5, chain: e.bowled || 0, age: 0, smashed: e.smashed };
            if (e.roped && s.player.weapon?.id === "cowboy") s.player.roped = t;
            else s.entities.tumblers.push(t);
          }
        }
        if (e.isBloater) this.ctx.pickups.spawnBurst(e.x, e.y, 5);
        if (e.archetype === "gift") this.ctx.pickups.spawnBurst(e.x, e.y, 6);
        if (e.archetype === "jelly") this.splitJelly(e);
        this.ctx.flock.onKnockOut(e);
        this.ctx.memes.onKnockOut(e);
        if (e.archetype === "bandit") {
          this.ctx.pickups.spawnBurst(e.x, e.y, 14, 3);
          this.ctx.pickups.spawnCapsule(e.x, e.y);
          this.ctx.game.addScore(3000);
          s.run.busted++;
          fx.spawnPopup(e.x, e.y - 50, "BUSTED!", "#ffcf3f", 44);
          fx.triggerSlowMo(0.3, 0.4);
          sfx.strike();
        }
        combat.awardKillProgress(e.isWheelCore || e.isBloater);
        combat.zapFrom(e);
        fx.spawnReward(e.x, e.y, e.isWheelCore || e.isBloater ? 3 : 1);
        this.registerFormationMemberGone(e.formationId, true);
        enemies.splice(i, 1);
        continue;
      }

      if (Math.hypot(e.x + e.knockX - p.x, e.y - p.y) < e.r + p.hurtR - 3) {
        if (e.kevin) this.ctx.memes.bump(e);
        else combat.damagePlayer();
        if (s.phase !== "PLAYING") return;
      }

      if (e.x < -115 || (e.stage === "LOOT" && e.holdTimer <= 0 && e.x > GAME_W + 60)) {
        this.registerFormationMemberGone(e.formationId, !!(e.kevin || e.nope));
        enemies.splice(i, 1);
      }
    }
  }

  fireFormationBullet(e) {
    const p = this.ctx.state.player;
    const isGold = e.isParryShooter && random() < 0.55;
    // Every so often a spike is aimed at where you are, so hovering on the spot does not work.
    const aim = !isGold && this.ctx.director.aimedShot() ? ((p.y - e.y) / Math.max(200, e.x - p.x)) * e.bulletSpeed : 0;
    if (e.isWheelCore && e.archetype === "mirror_ball") {
      for (let k = 0; k < 6; k++) {
        const a = e.phase + (k * Math.PI * 2) / 6;
        this.ctx.combat.addEnemyBullet({
          x: e.x,
          y: e.y,
          vx: Math.cos(a) * 168,
          vy: Math.sin(a) * 168,
          r: k === 0 ? 10 : 7.2,
          isParryOrb: k === 0
        });
      }
      return;
    }

    if (e.archetype === "santa_chicken" && !aim) {
      this.ctx.combat.addEnemyBullet({
        x: e.x - 14,
        y: e.y,
        baseY: e.y,
        vx: -e.bulletSpeed,
        vy: 0,
        waveAmp: 18,
        waveFreq: 4.0,
        wavePhase: e.phase,
        r: isGold ? 10 : 7.2,
        isParryOrb: isGold
      });
    } else {
      this.ctx.combat.addEnemyBullet({
        x: e.x - 14,
        y: e.y,
        vx: -e.bulletSpeed,
        vy: aim,
        r: isGold ? 10 : 7.2,
        isParryOrb: isGold
      });
    }
  }

  // ===================================================================
  // LASERS & SWEEPING GATES
  // ===================================================================
  updateLasers(dt) {
    const s = this.ctx.state;
    const p = s.player;
    const lasers = s.hazards.lasers;
    const fx = this.ctx.fx;

    for (let i = lasers.length - 1; i >= 0; i--) {
      const l = lasers[i];
      if (l.telegraph > 0) {
        l.telegraph -= dt;
        if (l.telegraph <= 0 && !l.fired) {
          l.fired = true;
          this.ctx.sfx.laserFire();
          fx.triggerShake(0.16, 5.2);
          fx.triggerEdgeFlash("#ff2a85", 0.14);
          fx.blast(GAME_W, l.y, 120);
        }
      } else {
        l.duration -= dt;
        if (Math.abs(p.y - l.y) < 13 + p.hurtR) {
          this.ctx.combat.damagePlayer(true);
          if (s.phase !== "PLAYING") return;
        }
        if (l.duration <= 0) lasers.splice(i, 1);
      }
    }
  }

  updateSweepingGates(dt) {
    const s = this.ctx.state;
    const p = s.player;
    const gates = s.hazards.sweepingGates;
    const fx = this.ctx.fx;

    for (let i = gates.length - 1; i >= 0; i--) {
      const g = gates[i];
      if (g.telegraph > 0) {
        g.telegraph -= dt;
        if (g.telegraph <= 0 && !g.fired) {
          g.fired = true;
          this.ctx.sfx.laserFire();
          fx.triggerShake(0.16, 5.0);
        }
      } else {
        g.duration -= dt;
        g.centerY += g.sweepVy * dt;
        if (g.centerY - g.halfGap < TOP_BOUND + 12) g.sweepVy = Math.abs(g.sweepVy);
        if (g.centerY + g.halfGap > BOTTOM_BOUND - 12) g.sweepVy = -Math.abs(g.sweepVy);

        const yTop = g.centerY - g.halfGap;
        const yBot = g.centerY + g.halfGap;
        if (Math.abs(p.y - yTop) < 12 + p.hurtR || Math.abs(p.y - yBot) < 12 + p.hurtR) {
          this.ctx.combat.damagePlayer(true);
          if (s.phase !== "PLAYING") return;
        }
        if (g.duration <= 0) gates.splice(i, 1);
      }
    }
  }

  // ===================================================================
  // BOSSES + DESTROYABLE WINGS + 2.2 s MELTDOWN
  // ===================================================================
  damageBossWing(wing, dmg, hitX, hitY, sparkColor) {
    const s = this.ctx.state;
    const boss = s.encounter.boss;
    const fx = this.ctx.fx;
    if (!boss || !wing || wing.destroyed) return;
    wing.hp -= dmg;
    wing.hitFlash = 0.08;
    wing.squash = 1;
    fx.spawnParticles(hitX, hitY, sparkColor, 4, 165, 90);
    if (wing.hp <= 0) {
      wing.destroyed = true;
      wing.hp = 0;
      s.run.wingsDestroyed++;
      this.ctx.game.addScore(1500);
      boss.hp = Math.max(1, boss.hp - boss.maxHp * (boss.mid ? 0.17 : 0.12));
      boss.hitFlash = 0.15;
      boss.squash = 1.0;

      const wx = boss.x + wing.dx;
      const wy = boss.y + wing.dy;
      s.feedback.hitstop = 0.1;
      this.ctx.sfx.wingBreak();
      fx.triggerShake(0.35, 10);
      fx.triggerEdgeFlash("#ffe600", 0.28);
      fx.spawnRing(wx, wy, 10, 125, "#ffe600", 0.38);
      fx.spawnParticles(wx, wy, "#ff9f1c", 28, 280);
      fx.spawnBrokenPolygonShards(wx, wy, "#ffe600", 9);
      s.entities.tumblers.push({ archetype: wing.out || "pod", x: wx, y: wy, vx: 60 + Math.random() * 120, vy: -330, r: wing.r, rot: 0, spin: 9, hits: 0, power: 0, chain: 0, age: 0 });
      this.ctx.pickups.spawnBurst(wx, wy, 4);
      if (boss.mid) MIDS[boss.bossType].onWing?.(this.ctx, boss);

      this.ctx.combat.addEnemyBullet({
        x: wx - 24,
        y: Math.max(TOP_BOUND + 24, Math.min(BOTTOM_BOUND - 24, wy)),
        vx: -195,
        vy: 0,
        r: 11,
        isParryOrb: true
      });
    }
  }

  // No burst takes more than a third of a boss: it shrugs off the rest and starts its next attack.
  holdGate(boss) {
    const { fx, sfx, memes } = this.ctx;
    if (boss.shift > 0) boss.hp = Math.max(boss.hp, boss.shiftHp);
    if (boss.shift > 0 || !(boss.hp < boss.maxHp * boss.gates[0])) return;
    boss.hp = boss.shiftHp = boss.maxHp * boss.gates.shift();
    boss.shift = SHIFT_TIME;
    boss.hitFlash = 0.12;
    sfx.shatter();
    fx.triggerShake(0.25, 9);
    fx.spawnRing(boss.x, boss.y, boss.r, boss.r + 120, "#4ef2ff", 0.4);
    if (memes.once("gate")) fx.spawnPopup(boss.x - 60, boss.y - boss.r - 40, "NOT SO FAST!", "#8fe8ff", 40);
    if (boss.dizzy || boss.trick) return;
    boss.beat = "SHOWTIME";
    boss.beatTimer = SHIFT_TIME;
  }

  updateBoss(dt, rawStep, activeCampSide) {
    const s = this.ctx.state;
    const boss = s.encounter.boss;
    const p = s.player;
    const pBullets = s.entities.playerBullets;
    const fx = this.ctx.fx;
    const sfx = this.ctx.sfx;
    const combat = this.ctx.combat;

    if (!boss) return;
    if (s.combat.freeze > 0) dt = 0;

    if (boss.dying) {
      if (updateDeath(boss, rawStep, this.ctx)) {
        s.player.rescues = 1;
        s.encounter.boss = null;
        if (boss.mid) {
          this.ctx.director.onMidBossDown();
          this.ctx.pickups.spawnStar();
          this.ctx.pickups.spawnDoors();
          this.ctx.pickups.spawnToken(boss.x, boss.y);
          return;
        }
        this.ctx.pickups.spawnCapsule(boss.x, boss.y, true);
        this.ctx.pickups.spawnDoors(true);
      }
      return;
    }

    boss.phase += dt;
    boss.shift -= dt;
    this.holdGate(boss);
    if (boss.hitFlash > 0) boss.hitFlash -= rawStep;
    if (boss.wings) {
      for (const w of boss.wings) {
        if (w.hitFlash > 0) w.hitFlash -= rawStep;
      }
    }

    if (!boss.phaseBroken && boss.hp <= boss.maxHp * 0.5 && boss.hp > 0) {
      boss.phaseBroken = true;
      this.ctx.game.bumpNoHitMultiplier();
      s.feedback.hitstop = 0.14;
      sfx.phaseBreak();
      fx.triggerShake(0.45, 12);
      fx.triggerEdgeFlash("#ffe600", 0.35);
      this.ctx.game.clearEnemyThreats();
      fx.spawnRing(boss.x, boss.y, boss.r * 0.6, boss.r + 140, "#ffe600", 0.45);
      fx.spawnParticles(boss.x, boss.y, "#ffe600", 30, 290);
      boss.beat = "SHOWTIME";
      boss.dizzy = false;
      boss.beatTimer = 0.8;
      this.ctx.tricks.onPhaseBreak(boss);
    }
    const busy = this.ctx.tricks.update(boss, dt);

    const paceMult = boss.pace * (boss.phaseBroken ? 1.18 : 1.0) * (1 + boss.loop * 0.12);

    if (boss.x > boss.targetX) {
      boss.x -= 170 * dt;
    } else if (!boss.dizzy && (!busy || boss.trick?.kind === "egg")) {
      if (boss.mid && MIDS[boss.bossType].move) {
        MIDS[boss.bossType].move(boss, dt, this.ctx);
      } else {
        const moveSpeed = boss.beat === "RECOVERY" ? 0.35 : 0.9 * paceMult;
        const amp = boss.wings ? 76 : 90;
        boss.y = GAME_H * 0.5 + Math.sin(boss.phase * moveSpeed) * amp;
      }
    }

    if (!busy && boss.x <= boss.targetX + 20) {
      if (boss.beat === "SHOWTIME") {
        boss.beatTimer -= dt;
        if (boss.beatTimer <= 0 && !this.ctx.tricks.onShowtimeEnd(boss)) {
          boss.beat = "ATTACK";
          boss.beatTimer = 3.5;
          boss.attackStepTimer = 0.2;
          boss.attackTick = 0;
          boss.wallGapY = TOP_BOUND + 90 + Math.random() * (BOTTOM_BOUND - TOP_BOUND - 180);
          boss.zipperPhase = 0;
        }
      } else if (boss.beat === "ATTACK") {
        boss.beatTimer -= dt;
        boss.attackStepTimer -= dt;

        if (boss.attackStepTimer <= 0) {
          this.runBossPatternStep(paceMult, activeCampSide);
          boss.attackTick++;
        }

        if (boss.beatTimer <= 0) {
          boss.beat = "RECOVERY";
          boss.beatTimer = boss.phaseBroken ? 1.1 : 1.3;
          if (boss.trickIn > 0 && --boss.trickIn === 0) boss.trickNext = true;
          fx.spawnRing(boss.x, boss.y, boss.r, boss.r + 65, "#4ef2ff", 0.35);
        }
      } else {
        boss.beatTimer -= dt;
        if (boss.beatTimer <= 0) {
          boss.beat = "SHOWTIME";
          boss.dizzy = false;
          boss.beatTimer = boss.phaseBroken ? 0.72 : 0.88;
          boss.patternIndex++;
        }
      }
    }

    for (let j = pBullets.length - 1; j >= 0; j--) {
      const b = pBullets[j];
      let dmgMult = 1.0;
      let sparkColor = "#ffe047";
      if (boss.beat === "SHOWTIME") {
        dmgMult = 0.2;
        sparkColor = "#4ef2ff";
      } else if (boss.beat === "RECOVERY") {
        dmgMult = 1.5;
        sparkColor = "#ffe600";
      }

      let hitWing = false;
      if (boss.wings && boss.x <= boss.targetX + 40) {
        for (const w of boss.wings) {
          if (w.destroyed) continue;
          const wx = boss.x + w.dx;
          const wy = boss.y + w.dy;
          if (Math.hypot(b.x - wx, b.y - wy) < w.r + b.r) {
            if (boss.beat === "SHOWTIME") sfx.shieldClink();
            else if (boss.beat === "RECOVERY") sfx.critHit();
            this.damageBossWing(w, b.dmg * dmgMult, b.x, b.y, sparkColor);
            this.ctx.game.addScore(18);
            combat.explode(b, boss);
            if (!b.pierce) {
              pBullets.splice(j, 1);
              hitWing = true;
            } else {
              b.pierce = false;
            }
            break;
          }
        }
      }
      if (hitWing) continue;

      if (b.from !== boss && Math.hypot(b.x - boss.x, b.y - boss.y) < boss.r + b.r) {
        if (boss.beat === "SHOWTIME") sfx.shieldClink();
        else if (boss.beat === "RECOVERY") sfx.critHit();
        boss.hp -= b.dmg * dmgMult;
        boss.hitFlash = 0.05;
        boss.squash = boss.beat === "SHOWTIME" ? 0.35 : 0.7;
        boss.tiltV = ((boss.y - b.y) / boss.r) * 4;
        this.ctx.game.addScore(boss.beat === "RECOVERY" ? 24 : 12);
        fx.spawnParticles(b.x, b.y, sparkColor, 4, 150, 90);
        combat.explode(b, boss);
        pBullets.splice(j, 1);
      }
    }

    // The DJ's second half: the whole world turns upside down.
    if (boss.bossType === "dj_mirror" && boss.phaseBroken && !s.feedback.flipped) {
      s.feedback.flipped = true;
      sfx.worldFlip();
      fx.spawnPopup(GAME_W / 2, GAME_H * 0.4, "FLIP!", "#38f9ff", 90);
      fx.triggerSlowMo(0.8, 0.45);
    }

    if (Math.hypot(boss.x - p.x, boss.y - p.y) < boss.r + p.hurtR) {
      this.ctx.combat.damagePlayer(true);
      if (s.phase !== "PLAYING") return;
    }

    this.holdGate(boss);
    if (boss.hp <= 0 && !this.ctx.tricks.onLastHit(boss)) {
      boss.hp = 0;
      s.feedback.flipped = false;
      if (!boss.mid) s.run.bossesCracked++;
      s.run.kills++;
      s.run.beaten[boss.bossType] = (s.run.beaten[boss.bossType] || 0) + 1;
      // Bump before awarding (same policy as wave clears) and remember the
      // real bonus — including the loop multiplier — for the banner, which
      // previously displayed a fixed 4500 * streak.
      this.ctx.game.bumpNoHitMultiplier();
      const baseBonus = (boss.mid ? 2500 : 4500) * (boss.loop + 1);
      this.ctx.game.addScore(baseBonus);

      this.ctx.game.clearEnemyThreats();
      this.ctx.combat.awardKillProgress(true);
      startDeath(boss, this.ctx);
    }
  }

  runBossPatternStep(paceMult, activeCampSide) {
    const s = this.ctx.state;
    const boss = s.encounter.boss;
    const p = s.player;
    const t = boss.bossType;
    const patternIdx = boss.patternIndex;
    const sfx = this.ctx.sfx;
    const combat = this.ctx.combat;

    const speedBase = (222 + boss.loop * 20) * boss.pace * (boss.phaseBroken ? 1.1 : 1.0);
    const liveWings = this.getAliveWings();

    const spawnHomingSeeker = (x, y, speed) => {
      combat.addEnemyBullet({
        x,
        y,
        vx: -speed,
        vy: 0,
        r: 11,
        isSeeker: true,
        shootable: true,
        hp: 3.5,
        hitFlash: 0
      });
    };

    const fireBulletWall = (speed, gapHalf = 64, withSeeker = false, spacing = 46) => {
      gapHalf -= combat.mood * 6;
      boss.wallGapY += (random() < 0.5 ? -1 : 1) * 76;
      boss.wallGapY = Math.max(TOP_BOUND + 76, Math.min(BOTTOM_BOUND - 76, boss.wallGapY));
      for (let y = TOP_BOUND + 18; y <= BOTTOM_BOUND - 18; y += spacing) {
        if (Math.abs(y - boss.wallGapY) < gapHalf) continue;
        combat.addEnemyBullet({ x: boss.x - 40, y, vx: -speed, vy: 0, r: 7.8 });
      }
      if (boss.attackTick % 2 === 1) {
        combat.addEnemyBullet({ x: boss.x - 40, y: boss.wallGapY, vx: -speed * 0.85, vy: 0, r: 10.5, isParryOrb: true });
      } else if (withSeeker) {
        spawnHomingSeeker(boss.x - 44, boss.wallGapY, speed * 0.88);
      }
    };

    const spawnClusterBomb = (y) => {
      combat.addEnemyBullet({
        x: boss.x - 48,
        y,
        vx: -145,
        vy: 0,
        r: 17,
        isClusterBomb: true,
        shootable: true,
        hp: 9.5,
        splitX: 435,
        hitFlash: 0
      });
    };

    const spawnRicochetPair = () => {
      const sp = speedBase * 0.95;
      combat.addEnemyBullet({ x: boss.x - 36, y: boss.y - 16, vx: -sp * 0.82, vy: -sp * 0.58, r: 9, bouncesLeft: 1, isRicochet: true });
      combat.addEnemyBullet({ x: boss.x - 36, y: boss.y + 16, vx: -sp * 0.82, vy: sp * 0.58, r: 9, bouncesLeft: 1, isRicochet: true });
      if (boss.attackTick % 2 === 1) {
        combat.addEnemyBullet({ x: boss.x - 42, y: boss.y, vx: -sp * 0.86, vy: 0, r: 10.5, isParryOrb: true });
      }
    };

    const spawnSweepingGate = (gapBonus = 0) => {
      const startHigh = boss.attackTick % 2 === 0;
      const startY = startHigh ? TOP_BOUND + 115 : BOTTOM_BOUND - 115;
      const sweepVy = (startHigh ? 92 : -92) * (boss.phaseBroken ? 1.15 : 1.0);
      const tele = Math.max(0.62, 0.88 / paceMult);
      sfx.laserWarn();
      this.addSweepingGate({
        centerY: startY,
        halfGap: 88 + gapBonus - combat.mood * 8,
        sweepVy,
        telegraph: tele,
        maxTelegraph: tele,
        duration: 2.25,
        fired: false
      });
      combat.addEnemyBullet({ x: boss.x - 46, y: startY, vx: -speedBase * 0.82, vy: 0, r: 10.5, isParryOrb: true });
    };

    if (boss.mid) {
      boss.attackStepTimer = MIDS[t].attack(this.ctx, boss, speedBase, boss.attackTick) / paceMult;
    } else if (t === "rex_cluck") {
      if (patternIdx % 2 === 0) {
        // First time you meet this boss: thinner walls, further apart, and no missiles.
        const gentle = boss.loop === 0;
        boss.attackStepTimer = (gentle ? 1.25 : 0.78) / paceMult;
        fireBulletWall(speedBase * 0.9, gentle ? 92 : 68, !gentle, gentle ? 72 : 46);
      } else {
        boss.attackStepTimer = 1.25 / paceMult;
        spawnClusterBomb(boss.y);
        // FIX [D]: aim the anti-camp laser at the player's ACTUAL position,
        // clamped 4 px inside the bounds — well within the 13 + hurtR
        // collision envelope. The old TOP_BOUND+26 placement missed a
        // wall-hugger (hurtR 9.5 => 22.5 px reach) by 3.5 px, so camping
        // the edge was never actually punished.
        const targetY =
          activeCampSide !== 0
            ? Math.max(TOP_BOUND + 4, Math.min(BOTTOM_BOUND - 4, p.y))
            : Math.max(TOP_BOUND + 24, Math.min(BOTTOM_BOUND - 24, p.y));
        if (activeCampSide !== 0) s.combat.edgeCampTimer = 0;
        const tele = Math.max(0.58, 0.86 / paceMult);
        sfx.laserWarn();
        this.addLaser(targetY, tele, 0.38);
      }
    } else if (t === "dj_mirror") {
      if (patternIdx % 2 === 0) {
        boss.attackStepTimer = 0.86 / paceMult;
        spawnRicochetPair();
      } else {
        boss.attackStepTimer = 3.6;
        spawnSweepingGate(0);
      }
    } else if (t === "admiral") {
      if (patternIdx % 2 === 0) {
        // Rows of spikes that roll like waves.
        boss.attackStepTimer = 0.78 / paceMult;
        const odd = boss.attackTick % 2;
        const rows = odd ? [172, 304, 436] : [106, 238, 370, 482];
        rows.forEach((y, i) => {
          const gold = i === 1 && boss.attackTick % 3 === 2;
          combat.addEnemyBullet({ x: boss.x - 50, y, baseY: y, vx: -speedBase * 0.86, vy: 0, waveAmp: 24, waveFreq: 3.4, wavePhase: odd * 2, r: gold ? 10.5 : 8, isParryOrb: gold });
        });
      } else {
        boss.attackStepTimer = 1.2 / paceMult;
        spawnClusterBomb(TOP_BOUND + 90 + random() * (BOTTOM_BOUND - TOP_BOUND - 180));
        const aim = Math.atan2(p.y - boss.y, p.x - boss.x);
        for (const turn of [-0.18, 0, 0.18]) {
          combat.addEnemyBullet({ x: boss.x - 60, y: boss.y, vx: Math.cos(aim + turn) * speedBase, vy: Math.sin(aim + turn) * speedBase, r: 8 });
        }
      }
    } else if (t === "hoo_door") {
      if (patternIdx % 2 === 0) {
        // Hoots: a column of spikes with an opening that wanders up and down.
        boss.attackStepTimer = 1.15 / paceMult;
        const gap = GAME_H / 2 + Math.sin(boss.attackTick * 1.9 + boss.loop) * 130;
        for (let y = TOP_BOUND + 14; y < BOTTOM_BOUND; y += 44) {
          if (Math.abs(y - gap) > 72) combat.addEnemyBullet({ x: boss.x - 50, y, vx: -speedBase * 0.9, vy: 0, r: 8 });
        }
        if (boss.attackTick % 2) combat.addEnemyBullet({ x: boss.x - 50, y: gap, vx: -speedBase * 0.9, vy: 0, r: 10.5, isParryOrb: true });
        sfx.hoot();
      } else {
        // The letter box is full of bats.
        boss.attackStepTimer = 0.72 / paceMult;
        spawnBat(this.ctx, { x: boss.x - 40, y: boss.attackTick % 2 ? p.y : TOP_BOUND + 70 + random() * 300, hp: 1, r: 17 });
        for (const drift of boss.attackTick % 2 ? [-60, 60] : [0]) {
          combat.addEnemyBullet({ x: boss.x - 60, y: boss.y, vx: -speedBase, vy: ((p.y - boss.y) / (boss.x - p.x)) * speedBase + drift, r: 8 });
        }
      }
    } else if (t === "pharaoh") {
      if (patternIdx % 2 === 0) {
        // Flying pyramids, right at you.
        boss.attackStepTimer = 1.05 / paceMult;
        const top = Math.max(TOP_BOUND + 90, Math.min(BOTTOM_BOUND - 90, p.y));
        for (let row = 0; row < 4; row++) {
          for (let k = -row; k <= row; k += 2) {
            const gold = row === 2 && k === 0;
            combat.addEnemyBullet({ x: boss.x - 60 + row * 32, y: top + k * 21, vx: -speedBase, vy: 0, r: gold ? 10.5 : 8, isParryOrb: gold });
          }
        }
      } else {
        boss.attackStepTimer = 1.7 / paceMult;
        spawnMinion(this.ctx, { archetype: "scarab", x: boss.x - 40, y: boss.y, hp: 9, r: 22, vy: boss.attackTick % 2 ? 215 : -215 });
        const aim = Math.atan2(p.y - boss.y, p.x - boss.x);
        for (const turn of [-0.2, 0, 0.2]) {
          combat.addEnemyBullet({ x: boss.x - 60, y: boss.y, vx: Math.cos(aim + turn) * speedBase, vy: Math.sin(aim + turn) * speedBase, r: 8 });
        }
      }
    } else if (t === "chef") {
      if (patternIdx % 2 === 0) {
        // Rings of spikes, donut style, right at you: go around them.
        boss.attackStepTimer = 0.9 / paceMult;
        const y = Math.max(TOP_BOUND + 70, Math.min(BOTTOM_BOUND - 70, p.y));
        for (let i = 0; i < 10; i++) {
          const a = (i / 10) * Math.PI * 2;
          combat.addEnemyBullet({ x: boss.x - 90 + Math.cos(a) * 62, y: y + Math.sin(a) * 62, vx: -speedBase * 0.95, vy: 0, r: 8 });
        }
        combat.addEnemyBullet({ x: boss.x - 90, y, vx: -speedBase * 0.95, vy: 0, r: 10.5, isParryOrb: true });
      } else {
        // Cookies in the air.
        boss.attackStepTimer = 0.75 / paceMult;
        for (const reach of boss.attackTick % 2 ? [0.7, 1, 1.3] : [0.85, 1.15]) lob(this.ctx, boss.x - 40, boss.y - 60, reach);
        sfx.pop(2);
      }
    } else if (t === "don") {
      if (patternIdx % 2 === 0) {
        // Spaghetti for everyone: a noodle on your row, then one above and one below it.
        boss.attackStepTimer = 0.13;
        const step = boss.attackTick % 10;
        if (step === 0) {
          boss.rows = boss.attackTick % 20 ? [-115, 115] : [0];
          boss.rowY = Math.max(TOP_BOUND + 60, Math.min(BOTTOM_BOUND - 60, p.y));
          sfx.slurp();
        }
        if (step < 7) for (const dy of boss.rows) noodle(this.ctx, boss.x - 60, boss.rowY + dy, speedBase * 0.95);
        if (step === 8) combat.addEnemyBullet({ x: boss.x - 60, y: boss.y, vx: -speedBase * 0.9, vy: 0, r: 10.5, isParryOrb: true });
      } else {
        // Meatballs, and the boys come out to help.
        boss.attackStepTimer = 1 / paceMult;
        for (const reach of boss.attackTick % 2 ? [0.7, 1.25] : [1]) lob(this.ctx, boss.x - 40, boss.y - 60, reach, { r: 14, model: "meatball" });
        if (boss.attackTick % 2) {
          spawnMinion(this.ctx, { archetype: "wiseguy", stage: "SWOOP", x: boss.x + 120, y: p.y, hp: 1, r: 18, waveAmp: 40, waveFreq: 2.6, exitVx: -230 });
        }
        sfx.boing();
      }
    } else if (t === "honkleberry") {
      if (patternIdx % 2 === 0) {
        // Everybody out! A clown on your row, and bouncing balls.
        boss.attackStepTimer = 0.85 / paceMult;
        if (boss.attackTick % 2 === 0) {
          spawnMinion(this.ctx, { archetype: "giggles", stage: "SWOOP", x: boss.x - 40, y: p.y, hp: 1, r: 18, waveAmp: 30, waveFreq: 3, exitVx: -260 });
          sfx.whee();
        } else {
          for (const vy of [-215, 215]) combat.addEnemyBullet({ x: boss.x - 60, y: boss.y - 40, vx: -speedBase * 0.9, vy, r: 14, bouncesLeft: 6, model: "beach_ball" });
          sfx.honk();
        }
      } else {
        // Pie fight.
        boss.attackStepTimer = 0.8 / paceMult;
        const slope = (p.y - boss.y) / (boss.x - 60 - p.x);
        for (const dy of boss.attackTick % 2 ? [-0.24, 0.24] : [0]) {
          combat.addEnemyBullet({ x: boss.x - 60, y: boss.y, vx: -speedBase * 1.1, vy: (slope + dy) * speedBase * 1.1, r: 12, model: "pie" });
        }
        if (boss.attackTick % 4 === 3) combat.addEnemyBullet({ x: boss.x - 60, y: boss.y, vx: -speedBase * 0.9, vy: 0, r: 10.5, isParryOrb: true });
        sfx.slip();
      }
    } else if (t === "lord_doze") {
      if (patternIdx % 2 === 0) {
        // He snores in his sleep: Zs that weave past each other.
        boss.attackStepTimer = 0.95 / paceMult;
        const odd = boss.attackTick % 2;
        for (const y of odd ? [190, 380] : [100, 285, 470]) {
          combat.addEnemyBullet({ x: boss.x - 60, y, baseY: y, vx: -speedBase * 0.8, vy: 0, waveAmp: 38, waveFreq: 2.6, wavePhase: odd * Math.PI, r: 13, model: "zed" });
        }
        if (odd) combat.addEnemyBullet({ x: boss.x - 60, y: 285, vx: -speedBase * 0.8, vy: 0, r: 10.5, isParryOrb: true });
        sfx.batSnore();
      } else {
        // A pillow fight. In this house things fall up.
        boss.attackStepTimer = 0.95 / paceMult;
        for (const reach of boss.attackTick % 2 ? [0.7, 1.25] : [1]) lob(this.ctx, boss.x - 40, boss.y + 40, reach, { r: 14, model: "pillow" }, -420);
        if (boss.attackTick % 2) spawnMinion(this.ctx, { archetype: "moth", x: boss.x - 60, y: boss.y, hp: 1, r: 18, exitVx: -62 });
        sfx.slip();
      }
    } else if (t === "big_pecks") {
      if (patternIdx % 2 === 0) {
        // Left, right, left, right: at you, then where you were going.
        const punch = boss.attackTick % 4;
        boss.attackStepTimer = (punch === 3 ? 0.85 : 0.42) / paceMult;
        const lead = [0, 85, 0, -85][punch] * p.dir;
        const y = Math.max(TOP_BOUND + 30, Math.min(BOTTOM_BOUND - 30, p.y + lead));
        combat.addEnemyBullet({ x: boss.x - 70, y, vx: -speedBase * 1.45, vy: 0, r: 16, model: "fist", still: true });
        if (punch === 3) combat.addEnemyBullet({ x: boss.x - 60, y: boss.y, vx: -speedBase * 0.9, vy: 0, r: 10.5, isParryOrb: true });
        boss.squash = 0.8;
        sfx.smashGo();
      } else {
        // Weights, and a friend from the gym.
        boss.attackStepTimer = 1 / paceMult;
        for (const reach of boss.attackTick % 2 ? [0.7, 1.3] : [1]) lob(this.ctx, boss.x - 40, boss.y - 60, reach, { r: 17, model: "barbell" });
        if (boss.attackTick % 2) spawnMinion(this.ctx, { archetype: "jabber", stage: "SWOOP", x: boss.x + 100, y: p.y, hp: 1, r: 18, waveAmp: 30, waveFreq: 3, exitVx: -270 });
        sfx.grunt();
      }
    } else if (t === "overlord_omelet") {
      if (patternIdx % 2 === 0) {
        // Potatoes from outer space, with room for you between them.
        boss.attackStepTimer = 0.95 / paceMult;
        const gap = GAME_H / 2 + Math.sin(boss.attackTick * 1.7 + boss.loop) * 140;
        for (const y of [100, 210, 320, 430]) {
          const row = y + (boss.attackTick % 2) * 40;
          if (Math.abs(row - gap) > 70) combat.addEnemyBullet({ x: boss.x - 40 + ((row * 7) % 50), y: row, vx: -speedBase * 0.85, vy: ((row * 3) % 5 - 2) * 9, r: 18, model: "spud" });
        }
        if (boss.attackTick % 2) combat.addEnemyBullet({ x: boss.x - 50, y: gap, vx: -speedBase * 0.85, vy: 0, r: 10.5, isParryOrb: true });
        sfx.slip();
      } else {
        // Two arms of spikes that sweep across each other.
        boss.attackStepTimer = 0.17 / paceMult;
        const sweep = Math.sin(boss.attackTick * 0.26) * 0.62;
        for (const a of [sweep, -sweep]) combat.addEnemyBullet({ x: boss.x - 60, y: boss.y, vx: -Math.cos(a) * speedBase, vy: Math.sin(a) * speedBase, r: 7.2 });
        if (boss.attackTick % 9 === 0) sfx.beam();
        if (boss.attackTick % 14 === 13) spawnMinion(this.ctx, { archetype: "zorp", stage: "SWOOP", x: boss.x + 100, y: p.y, hp: 1, r: 18, waveAmp: 50, waveFreq: 3, exitVx: -230 });
      }
    } else if (t === "mecha_rooster") {
      if (patternIdx % 2 === 0) {
        boss.attackStepTimer = 0.74 / paceMult;
        fireBulletWall(speedBase * 0.98, 62, false);
        if (liveWings.length > 0 && boss.attackTick % 2 === 0) {
          const w = liveWings[boss.attackTick % liveWings.length];
          spawnHomingSeeker(boss.x + w.dx - 16, boss.y + w.dy, speedBase * 0.9);
        }
      } else {
        boss.attackStepTimer = 1.15 / paceMult;
        if (boss.attackTick % 2 === 0) {
          spawnClusterBomb(GAME_H * 0.5 + (Math.random() - 0.5) * 140);
        } else if (liveWings.length > 0) {
          for (const w of liveWings) {
            spawnHomingSeeker(boss.x + w.dx - 16, boss.y + w.dy, speedBase * 0.92);
          }
        } else {
          combat.addEnemyBullet({ x: boss.x - 42, y: boss.y, vx: -speedBase * 0.85, vy: 0, r: 10.5, isParryOrb: true });
        }
      }
    } else {
      const mode = patternIdx % 4;
      if (mode === 0) {
        boss.attackStepTimer = 0.27;
        boss.zipperPhase += 0.32;
        const riverCenter = GAME_H * 0.5 + Math.sin(boss.zipperPhase) * 92;
        const riverHalf = boss.phaseBroken ? 74 : 84;
        const topY = Math.max(TOP_BOUND + 12, riverCenter - riverHalf);
        const botY = Math.min(BOTTOM_BOUND - 12, riverCenter + riverHalf);
        combat.addEnemyBullet({ x: boss.x - 40, y: topY, vx: -speedBase, vy: 0, r: 8 });
        combat.addEnemyBullet({ x: boss.x - 40, y: botY, vx: -speedBase, vy: 0, r: 8 });
        if (boss.attackTick % 5 === 2) {
          combat.addEnemyBullet({ x: boss.x - 40, y: riverCenter, vx: -speedBase * 0.88, vy: 0, r: 10.5, isParryOrb: true });
        }
      } else if (mode === 1) {
        boss.attackStepTimer = 0.88 / paceMult;
        spawnRicochetPair();
        if (liveWings.length > 0 && boss.attackTick % 2 === 0) {
          const w = liveWings[boss.attackTick % liveWings.length];
          spawnHomingSeeker(boss.x + w.dx - 16, boss.y + w.dy, speedBase * 0.9);
        }
      } else if (mode === 2) {
        boss.attackStepTimer = 3.6;
        const bonusGap = (2 - liveWings.length) * 14;
        spawnSweepingGate(bonusGap);
      } else {
        boss.attackStepTimer = 0.72 / paceMult;
        const odd = boss.attackTick % 2 === 1;
        let idx = 0;
        for (let y = TOP_BOUND + 24; y <= BOTTOM_BOUND - 24; y += 54) {
          if ((idx % 2 === 1) === odd) {
            const isGold = idx === 3;
            combat.addEnemyBullet({
              x: boss.x - 40,
              y,
              vx: -speedBase * 0.94,
              vy: 0,
              r: isGold ? 10.5 : 8,
              isParryOrb: isGold
            });
          }
          idx++;
        }
        if (boss.attackTick === 1 && liveWings.length > 0) spawnClusterBomb(GAME_H * 0.5);
      }
    }
  }
}

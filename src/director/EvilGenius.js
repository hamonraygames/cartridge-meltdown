/**
 * LAST CORNER: SHAPE UP! — director/EvilGenius.js
 * ---------------------------------------------------------------------------
 * THE EVIL GENIUS — formation, ambush & 4-boss choreographer.
 *  - Meatier 8-10 enemy formations + warp-in staging (zero offscreen kills)
 *  - 2 Juice Bloaters inside formations for AoE chain reactions
 *  - Anti-Edge-Camping Lasers (>1.8 s wall hide)
 *  - Destroyable Armored Wings on Mecha-Santa Rooster & The Perfect Circle
 *
 * Era data lives in config.js (single authoritative source); the director
 * imports it from there. No more window.GAME_ERAS global.
 * ---------------------------------------------------------------------------
 */
import { ERAS } from "../config.js";

// Each world adds one thing at a time, then builds up to its boss.
// every: seconds between an enemy's shots. bullet: shot speed. hold: seconds on screen.
export const WAVES = [
  [
    { pattern: "line", count: 3, shooters: 0, bloaters: 0, gold: 0, hold: 16 },
    { pattern: "line", count: 4, shooters: 1, bloaters: 0, gold: 0, every: 2.6, bullet: 130, hold: 16 },
    { pattern: "line", count: 4, shooters: 2, bloaters: 1, gold: 1, every: 2.5, bullet: 145, hold: 13 },
    { pattern: "line", count: 5, shooters: 2, bloaters: 1, gold: 1, every: 2.3, bullet: 150, hold: 13 },
    { pattern: "v_wedge", count: 5, shooters: 3, bloaters: 1, gold: 1, every: 2.2, bullet: 160, hold: 11 },
    { pattern: "swoop", count: 4, speed: 230, gap: 0.8, warn: 0.9 },
    { pattern: "line", count: 6, shooters: 4, bloaters: 1, gold: 1, every: 2.1, bullet: 172, hold: 11 },
    { pattern: "firing_line", shooters: 5, bloaters: 1, gold: 1, every: 2, bullet: 185, hold: 9 }
  ],
  [
    { pattern: "line", count: 5, shooters: 3, bloaters: 1, gold: 1, every: 2.2, bullet: 170, hold: 10 },
    { pattern: "swoop", count: 5, speed: 260, gap: 0.6, warn: 0.75 },
    { pattern: "orbit_wheel", shooters: 5, bloaters: 1, gold: 1, every: 2, bullet: 185, hold: 9 },
    { pattern: "pincer_split", shooters: 6, bloaters: 2, gold: 2, every: 1.7, bullet: 205, hold: 7 }
  ],
  [
    { pattern: "v_wedge", shooters: 5, bloaters: 1, gold: 2, every: 1.9, bullet: 190, hold: 8 },
    { pattern: "swoop", count: 7, speed: 290, gap: 0.45, warn: 0.6 },
    { pattern: "firing_line", shooters: 7, bloaters: 2, gold: 2, every: 1.6, bullet: 215, hold: 6.5 },
    { pattern: "orbit_wheel", shooters: 7, bloaters: 2, gold: 2, every: 1.4, bullet: 230, hold: 5.5 }
  ],
  [
    { pattern: "pincer_split", shooters: 6, bloaters: 2, gold: 2, every: 1.6, bullet: 215, hold: 6 },
    { pattern: "swoop", count: 8, speed: 330, gap: 0.3, warn: 0.48 },
    { pattern: "v_wedge", shooters: 8, bloaters: 2, gold: 2, every: 1.2, bullet: 240, hold: 5 },
    { pattern: "orbit_wheel", shooters: 9, bloaters: 2, gold: 2, every: 1.05, bullet: 255, hold: 4.6 }
  ]
];

const BOSS_PACE = [0.7, 0.85, 0.94, 1];

const BOSS_BASE_HP = {
  rex_cluck: 140,
  dj_mirror: 220,
  mecha_rooster: 310,
  perfect_circle: 400
};

/**
 * Predicts where the player will be after `dt` seconds of rail movement,
 * reflecting off the top/bottom bounds (mirrors the player's real movement).
 */
export function predictPlayerY(y, dir, dt, speed, topBound, bottomBound) {
  let py = y + dir * speed * dt;
  let safety = 0;
  while ((py < topBound || py > bottomBound) && safety < 12) {
    if (py < topBound) py = topBound + (topBound - py);
    if (py > bottomBound) py = bottomBound - (py - bottomBound);
    safety++;
  }
  return Math.max(topBound, Math.min(bottomBound, py));
}

export class EvilGenius {
  constructor(width, height) {
    this.W = width;
    this.H = height;
    this.topBound = 66;
    this.bottomBound = height - 38;
    this.reset();
  }

  reset() {
    this.elapsed = 0;
    this.playerSpeed = 195;
    this.eraIndex = 0;
    this.loopCount = 0;
    this.beatIndex = 0;
    this.bossSpawnedInEra = false;

    this.waveDelayTimer = 2.4;
    this.laserTimer = 3.2;
    this.graceTimer = 0;
    this.activeLaserLocks = [];
    this.nextFormationId = 1;
  }

  getDifficulty() {
    const stageProgress = (this.eraIndex + this.loopCount * 4) * 0.28;
    return Math.min(2.4, stageProgress + Math.min(0.35, this.elapsed / 180));
  }

  getCurrentEra() {
    return ERAS[this.eraIndex];
  }

  getTelegraphTime() {
    const d = this.getDifficulty();
    return 0.48 + (0.94 - 0.48) * Math.exp(-1.2 * d);
  }

  getEnemyHP(baseHP, weaponTier, isCore) {
    const tierFactor = 1 + weaponTier * 0.16;
    const diffFactor = 1 + this.getDifficulty() * 0.34;
    const val = Math.round(baseHP * tierFactor * diffFactor);
    return isCore ? Math.max(22, val) : Math.max(3, val);
  }

  /**
   * Advances the director and returns an array of commands for this tick.
   * The EncounterSystem executes them in order.
   */
  update(dt, weaponTier, activeEnemies, pendingSwoops, bossAlive, playerY, playerDir, edgeCampSide) {
    const commands = [];
    this.elapsed += dt;
    // The ship speeds up through the first world, then stays at full speed.
    const firstWorld = this.eraIndex === 0 && this.loopCount === 0;
    this.playerSpeed = firstWorld ? 195 + 50 * Math.min(1, this.beatIndex / WAVES[0].length) : 245;
    this.activeLaserLocks = this.activeLaserLocks.filter((l) => l.until >= this.elapsed);

    if (this.graceTimer > 0) {
      this.graceTimer -= dt;
      return commands;
    }

    // Anti-edge-camping laser — predicts the player's position at fire time.
    if (!bossAlive && edgeCampSide !== 0 && !(firstWorld && this.beatIndex < 4)) {
      const tele = Math.max(0.56, this.getTelegraphTime() * 0.9);
      const campY = predictPlayerY(
        playerY,
        playerDir,
        tele + 0.08,
        this.playerSpeed,
        this.topBound,
        this.bottomBound
      );

      if (!this._isLaserTooClose(campY, 65)) {
        this.activeLaserLocks.push({
          until: this.elapsed + tele + 0.8,
          y: campY
        });
        commands.push({
          type: "SPAWN_LASER",
          y: campY,
          telegraph: tele,
          duration: 0.4,
          eraId: this.eraIndex,
          antiCamp: true
        });
      }
    }

    if (bossAlive) return commands;

    if (activeEnemies === 0 && pendingSwoops === 0) {
      this.waveDelayTimer -= dt;
      if (this.waveDelayTimer <= 0) {
        const beats = WAVES[this.eraIndex];
        if (this.beatIndex < beats.length) {
          const beat = beats[this.beatIndex];
          if (beat.pattern === "swoop") {
            commands.push(this._buildSwoopAmbushCommand(beat, weaponTier));
          } else {
            commands.push(this._buildFormationCommand(beat, weaponTier));
          }
          this.beatIndex++;
          this.waveDelayTimer = firstWorld ? 2.2 : 1;
        } else if (!this.bossSpawnedInEra) {
          this.bossSpawnedInEra = true;
          const era = this.getCurrentEra();
          const base = BOSS_BASE_HP[era.bossType] || 360;
          const bossHP = Math.round((base + weaponTier * 20) * (1 + this.loopCount * 0.48));
          const hasWings = era.bossType === "mecha_rooster" || era.bossType === "perfect_circle";
          const wingHP = hasWings ? Math.round((68 + weaponTier * 10) * (1 + this.loopCount * 0.4)) : 0;
          commands.push({
            type: "SPAWN_BOSS",
            bossType: era.bossType,
            bossName: era.bossName,
            hp: bossHP,
            wingHp: wingHP,
            hasWings,
            loop: this.loopCount,
            pace: this.loopCount ? 1 : BOSS_PACE[this.eraIndex],
            eraId: era.id
          });
          return commands;
        }
      }
    }

    if (activeEnemies > 0 && (this.loopCount > 0 || this.eraIndex > 1 || (this.eraIndex === 1 && this.beatIndex > 2))) {
      this.laserTimer -= dt;
      if (this.laserTimer <= 0) {
        const d = this.getDifficulty();
        this.laserTimer = Math.max(2.4, 3.8 - d * 0.65);
        const doubleBeat = this.eraIndex >= 2 && Math.random() < 0.38;
        const lasers = this._buildWaveLasers(playerY, playerDir, doubleBeat);
        for (const l of lasers) commands.push(l);
      }
    }

    return commands;
  }

  /** Called by the EncounterSystem when a boss finishes its meltdown. */
  onBossMeltdownFinished() {
    this.activeLaserLocks.length = 0;
    this.beatIndex = 0;
    this.bossSpawnedInEra = false;
    this.waveDelayTimer = 0.9;
    this.laserTimer = 3.0;
    this.graceTimer = 1.15;

    if (this.eraIndex < ERAS.length - 1) {
      this.eraIndex++;
      return {
        type: "ERA_SHIFT",
        era: this.getCurrentEra(),
        loop: this.loopCount
      };
    }
    this.loopCount++;
    this.eraIndex = 0;
    return {
      type: "OVERDRIVE_LOOP",
      loop: this.loopCount,
      era: this.getCurrentEra()
    };
  }

  _buildSwoopAmbushCommand(wave, weaponTier) {
    const flavorEra = this.eraIndex === 3 ? Math.floor(Math.random() * 3) : this.eraIndex;
    const archetype = flavorEra === 0 ? "ptero" : flavorEra === 1 ? "disco_bot" : "santa_chicken";
    return {
      type: "SPAWN_SWOOP_AMBUSH",
      formationId: this.nextFormationId++,
      archetype,
      count: wave.count + this.loopCount,
      gap: wave.gap,
      warn: wave.warn,
      hp: Math.max(3, Math.round(this.getEnemyHP(3.4, weaponTier, false) * 0.85)),
      speed: wave.speed * (1 + this.loopCount * 0.12),
      eraId: this.eraIndex
    };
  }

  _buildFormationCommand(wave, weaponTier) {
    const { pattern } = wave;
    const fid = this.nextFormationId++;
    const flavorEra = this.eraIndex === 3 ? Math.floor(Math.random() * 3) : this.eraIndex;

    let archetype = "clay_dodo";
    let coreArchetype = "ptero";
    if (flavorEra === 0) {
      archetype = pattern === "v_wedge" ? "ptero" : "clay_dodo";
      coreArchetype = "ptero";
    } else if (flavorEra === 1) {
      archetype = "disco_bot";
      coreArchetype = "mirror_ball";
    } else {
      archetype = "santa_chicken";
      coreArchetype = "ginger_tank";
    }

    return {
      type: "SPAWN_FORMATION",
      formationId: fid,
      pattern,
      archetype,
      coreArchetype,
      count: wave.count,
      shooters: wave.shooters + this.loopCount * 2,
      bloaters: wave.bloaters,
      gold: wave.gold,
      hp: this.getEnemyHP(3.4, weaponTier, false),
      coreHp: this.getEnemyHP(23, weaponTier, true),
      bloaterHp: this.getEnemyHP(4, weaponTier, false),
      holdTime: wave.hold,
      fireInterval: (wave.every || 3) / (1 + this.loopCount * 0.2),
      bulletSpeed: (wave.bullet || 130) * (1 + this.loopCount * 0.12),
      eraId: this.eraIndex
    };
  }

  _isLaserTooClose(y, minDist) {
    for (const lock of this.activeLaserLocks) {
      if (Math.abs(y - lock.y) < minDist) return true;
    }
    return false;
  }

  _buildWaveLasers(playerY, playerDir, doubleBeat) {
    const results = [];
    const tele = this.getTelegraphTime();
    const rawY = predictPlayerY(playerY, playerDir, tele + 0.08, this.playerSpeed, this.topBound, this.bottomBound);
    const y1 = Math.max(this.topBound + 24, Math.min(this.bottomBound - 24, rawY));

    if (this._isLaserTooClose(y1, 115)) return results;

    this.activeLaserLocks.push({ until: this.elapsed + tele + 0.7, y: y1 });
    results.push({ type: "SPAWN_LASER", y: y1, telegraph: tele, duration: 0.38, eraId: this.eraIndex });

    if (doubleBeat) {
      const y2 = y1 < this.H * 0.5 ? Math.min(this.bottomBound - 26, y1 + 175) : Math.max(this.topBound + 26, y1 - 175);
      this.activeLaserLocks.push({ until: this.elapsed + tele + 1.0, y: y2 });
      results.push({ type: "SPAWN_LASER", y: y2, telegraph: tele + 0.32, duration: 0.38, eraId: this.eraIndex });
    }
    return results;
  }
}

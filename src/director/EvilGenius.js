/**
 * LAST CORNER: SHAPE UP! — director/EvilGenius.js
 * ---------------------------------------------------------------------------
 * THE EVIL GENIUS — formation, ambush, boss and route choreographer.
 *  - Meatier 8-10 enemy formations + warp-in staging (zero offscreen kills)
 *  - 2 Juice Bloaters inside formations for AoE chain reactions
 *  - Anti-Edge-Camping Lasers (>1.8 s wall hide)
 *  - Destroyable Armored Wings on Mecha-Santa Rooster & The Perfect Circle
 *
 * Era data lives in config.js (single authoritative source); the director
 * imports it from there. No more window.GAME_ERAS global.
 * ---------------------------------------------------------------------------
 */
import { FLOCK_GAMES } from "../systems/FlockGames.js";
import { nextMid } from "../systems/MidBosses.js";
import { ERAS, STAGES, HOLIDAY, START_WORLD, random, seedRandom } from "../config.js";

// One list per world, in the order of ERAS. Each adds one thing at a time, then builds up to its boss.
// The worlds in the middle of a run are written for the second stage; LATER makes them harder in the third.
// every: seconds between an enemy's shots. bullet: shot speed. hold: seconds on screen.
// cast: special enemies (see SPECIALS), alone or next to a formation. bandit: a thief joins in.
// aimed: share of the shots that go where you are now. star: drops a power star when cleared.
export const WAVES = [
  [
    { pattern: "line", count: 3, shooters: 0, bloaters: 0, gold: 0, hold: 16 },
    { pattern: "line", count: 4, shooters: 2, bloaters: 0, gold: 0, every: 1.72, bullet: 160, hold: 16, aimed: 0.7 },
    { pattern: "line", count: 5, shooters: 3, bloaters: 1, gold: 1, every: 1.64, bullet: 175, hold: 13, aimed: 0.7, star: true },
    { pattern: "cast", cast: { tiki: 6 }, every: 1.9, bullet: 175, hold: 12, aimed: 0.6 },
    { pattern: "snake", count: 7, speed: 165 },
    { pattern: "v_wedge", count: 6, shooters: 4, bloaters: 1, gold: 1, every: 1.48, bullet: 190, hold: 12, aimed: 0.7, bandit: true },
    { pattern: "mid" },
    { pattern: "cast", cast: { shelly: 3 }, every: 1.3, bullet: 190, hold: 13, aimed: 0.6 },
    { pattern: "swoop", count: 6, speed: 270, gap: 0.55, warn: 0.85 },
    { pattern: "firing_line", shooters: 6, bloaters: 1, gold: 1, every: 1.4, bullet: 205, hold: 11, aimed: 0.65, star: true }
  ],
  [
    { pattern: "line", count: 6, shooters: 5, bloaters: 1, gold: 1, every: 1.4, bullet: 205, hold: 10, aimed: 0.7 },
    { pattern: "cast", cast: { jelly: 3 }, hold: 11 },
    { pattern: "snake", count: 10, speed: 200 },
    { pattern: "orbit_wheel", shooters: 6, bloaters: 1, gold: 2, every: 1.4, bullet: 215, hold: 10, aimed: 0.7, star: true },
    { pattern: "mid" },
    { pattern: "swoop", count: 8, speed: 310, gap: 0.42, warn: 0.7 },
    { pattern: "line", count: 5, shooters: 3, bloaters: 0, gold: 1, every: 1.4, bullet: 215, hold: 11, aimed: 0.6, cast: { jelly: 1, shelly: 1 }, bandit: true },
    { pattern: "pincer_split", shooters: 7, bloaters: 2, gold: 2, every: 1.25, bullet: 225, hold: 9, aimed: 0.6, star: true }
  ],
  [
    { pattern: "v_wedge", shooters: 5, bloaters: 1, gold: 2, every: 1.5, bullet: 205, hold: 10, aimed: 0.65 },
    { pattern: "cast", cast: { penguin: 5 }, hold: 14 },
    { pattern: "swoop", count: 8, speed: 310, gap: 0.42, warn: 0.7 },
    { pattern: "firing_line", shooters: 6, bloaters: 2, gold: 2, every: 1.4, bullet: 215, hold: 9, aimed: 0.6, star: true },
    { pattern: "mid" },
    { pattern: "cast", cast: { gift: 3, penguin: 2 }, every: 2.6, bullet: 205, hold: 12, aimed: 0.5, bandit: true },
    { pattern: "snake", count: 11, speed: 210 },
    { pattern: "orbit_wheel", shooters: 7, bloaters: 2, gold: 2, every: 1.25, bullet: 225, hold: 9, aimed: 0.6, star: true }
  ],
  [
    { pattern: "pincer_split", shooters: 7, bloaters: 2, gold: 2, every: 1.17, bullet: 235, hold: 8, aimed: 0.6 },
    { pattern: "cast", cast: { glitch: 5 }, every: 1.4, bullet: 240, hold: 11, aimed: 0.6 },
    { pattern: "snake", count: 15, speed: 255 },
    { pattern: "v_wedge", shooters: 8, bloaters: 2, gold: 2, every: 1.01, bullet: 250, hold: 7, aimed: 0.6, star: true },
    { pattern: "mid" },
    { pattern: "cast", cast: { shelly: 1, jelly: 1, glitch: 2, penguin: 2 }, every: 1.6, bullet: 240, hold: 11, aimed: 0.6, bandit: true },
    { pattern: "swoop", count: 11, speed: 370, gap: 0.27, warn: 0.5 },
    { pattern: "orbit_wheel", shooters: 9, bloaters: 2, gold: 2, every: 0.9, bullet: 260, hold: 7, aimed: 0.6, star: true }
  ],
  [
    { pattern: "line", count: 6, shooters: 5, bloaters: 1, gold: 1, every: 1.4, bullet: 205, hold: 10, aimed: 0.7 },
    { pattern: "cast", cast: { soap: 4 }, every: 1.7, bullet: 205, hold: 12, aimed: 0.6 },
    { pattern: "swoop", count: 8, speed: 300, gap: 0.42, warn: 0.7 },
    { pattern: "cast", cast: { plunger: 5 }, bullet: 215, hold: 12, star: true },
    { pattern: "mid" },
    { pattern: "snake", count: 10, speed: 205 },
    { pattern: "line", count: 5, shooters: 4, bloaters: 0, gold: 1, every: 1.4, bullet: 215, hold: 11, aimed: 0.6, cast: { puffin: 2 }, bandit: true },
    { pattern: "pincer_split", shooters: 7, bloaters: 2, gold: 2, every: 1.25, bullet: 225, hold: 9, aimed: 0.6, star: true }
  ],
  [
    { pattern: "v_wedge", count: 7, shooters: 5, bloaters: 1, gold: 1, every: 1.45, bullet: 205, hold: 10, aimed: 0.7 },
    { pattern: "cast", cast: { bones: 4 }, every: 1.8, bullet: 205, hold: 12, aimed: 0.6 },
    { pattern: "snake", count: 10, speed: 200 },
    { pattern: "cast", cast: { spider: 4 }, bullet: 215, hold: 12, star: true },
    { pattern: "mid" },
    { pattern: "swoop", count: 9, speed: 300, gap: 0.4, warn: 0.7 },
    { pattern: "cast", cast: { cauldron: 2, bones: 1 }, every: 1.8, bullet: 215, hold: 12, aimed: 0.6, bandit: true },
    { pattern: "firing_line", shooters: 6, bloaters: 2, gold: 2, every: 1.3, bullet: 220, hold: 9, aimed: 0.6, star: true }
  ],
  [
    { pattern: "line", count: 6, shooters: 5, bloaters: 1, gold: 1, every: 1.4, bullet: 205, hold: 10, aimed: 0.7 },
    { pattern: "cast", cast: { scarab: 5 } },
    { pattern: "cast", cast: { cobra: 3 }, bullet: 210, hold: 13, star: true },
    { pattern: "swoop", count: 8, speed: 305, gap: 0.42, warn: 0.7 },
    { pattern: "mid" },
    { pattern: "cast", cast: { sphinx: 3 }, hold: 13, bandit: true },
    { pattern: "snake", count: 11, speed: 205 },
    { pattern: "v_wedge", count: 7, shooters: 6, bloaters: 2, gold: 2, every: 1.3, bullet: 220, hold: 9, aimed: 0.6, cast: { scarab: 1 }, star: true }
  ],
  [
    { pattern: "v_wedge", count: 7, shooters: 5, bloaters: 1, gold: 1, every: 1.45, bullet: 205, hold: 10, aimed: 0.7 },
    { pattern: "cast", cast: { donut: 4 }, hold: 13 },
    { pattern: "swoop", count: 9, speed: 300, gap: 0.4, warn: 0.7 },
    { pattern: "cast", cast: { popcorn: 3 }, hold: 12, star: true },
    { pattern: "mid" },
    { pattern: "cast", cast: { dough: 3 }, hold: 14, bandit: true },
    { pattern: "snake", count: 11, speed: 205 },
    { pattern: "orbit_wheel", shooters: 7, bloaters: 1, gold: 2, every: 1.3, bullet: 220, hold: 9, aimed: 0.6, star: true }
  ],
  [
    { pattern: "v_wedge", count: 7, shooters: 5, bloaters: 1, gold: 1, every: 1.45, bullet: 205, hold: 10, aimed: 0.7 },
    { pattern: "cast", cast: { violin: 3 }, bullet: 215, hold: 13 },
    { pattern: "snake", count: 10, speed: 205 },
    { pattern: "cast", cast: { stool_pigeon: 3 }, hold: 12, star: true },
    { pattern: "mid" },
    { pattern: "cast", cast: { al_dente: 2, meatball: 2 }, bullet: 210, hold: 13, bandit: true },
    { pattern: "swoop", count: 9, speed: 300, gap: 0.4, warn: 0.7 },
    { pattern: "firing_line", shooters: 6, bloaters: 2, gold: 2, every: 1.35, bullet: 215, hold: 9, aimed: 0.6, cast: { meatball: 1 }, star: true }
  ],
  [
    { pattern: "line", count: 6, shooters: 5, bloaters: 1, gold: 1, every: 1.4, bullet: 205, hold: 10, aimed: 0.7 },
    { pattern: "cast", cast: { twisty: 4 }, hold: 13 },
    { pattern: "cast", cast: { seal: 3 }, bullet: 205, hold: 12, star: true },
    { pattern: "snake", count: 11, speed: 205 },
    { pattern: "mid" },
    { pattern: "cast", cast: { kaboomer: 2, twisty: 1 }, hold: 13, bandit: true },
    { pattern: "swoop", count: 9, speed: 300, gap: 0.4, warn: 0.7 },
    { pattern: "cast", cast: { pie_eyes: 3, seal: 1 }, bullet: 215, hold: 13, star: true }
  ],
  [
    { pattern: "line", count: 6, shooters: 5, bloaters: 1, gold: 1, every: 1.4, bullet: 205, hold: 10, aimed: 0.7 },
    { pattern: "cast", cast: { switcheroo: 1, snorer: 3 }, bullet: 225, hold: 13 },
    { pattern: "cast", cast: { moth: 6 }, hold: 14, star: true },
    { pattern: "swoop", count: 9, speed: 300, gap: 0.4, warn: 0.7 },
    { pattern: "mid" },
    { pattern: "cast", cast: { cuckoo: 3, switcheroo: 1 }, bullet: 230, hold: 13, bandit: true },
    { pattern: "snake", count: 11, speed: 205 },
    { pattern: "v_wedge", count: 7, shooters: 6, bloaters: 2, gold: 2, every: 1.35, bullet: 215, hold: 10, aimed: 0.6, cast: { switcheroo: 1 }, star: true }
  ],
  [
    { pattern: "line", count: 6, shooters: 5, bloaters: 1, gold: 1, every: 1.4, bullet: 205, hold: 10, aimed: 0.7 },
    { pattern: "cast", cast: { southpaw: 3 }, hold: 14 },
    { pattern: "snake", count: 10, speed: 205 },
    { pattern: "v_wedge", count: 6, shooters: 5, bloaters: 0, gold: 1, every: 1.4, bullet: 210, hold: 12, aimed: 0.6, cast: { punchbag: 1 }, star: true },
    { pattern: "mid" },
    { pattern: "cast", cast: { lifter: 2, ref_hen: 2 }, bullet: 215, hold: 13, bandit: true },
    { pattern: "swoop", count: 9, speed: 300, gap: 0.4, warn: 0.7 },
    { pattern: "cast", cast: { punchbag: 2, southpaw: 1, lifter: 1 }, bullet: 215, hold: 13, star: true }
  ],
  [
    { pattern: "v_wedge", count: 7, shooters: 5, bloaters: 1, gold: 1, every: 1.45, bullet: 205, hold: 10, aimed: 0.7 },
    { pattern: "cast", cast: { space_cow: 4 }, every: 2, bullet: 205, hold: 13, aimed: 0.6 },
    { pattern: "swoop", count: 9, speed: 300, gap: 0.4, warn: 0.7 },
    { pattern: "cast", cast: { beamer: 3 }, bullet: 215, hold: 13, star: true },
    { pattern: "mid" },
    { pattern: "cast", cast: { holly: 2 }, every: 1.7, bullet: 215, hold: 13, aimed: 0.6, bandit: true },
    { pattern: "snake", count: 11, speed: 205 },
    { pattern: "firing_line", shooters: 6, bloaters: 1, gold: 2, every: 1.35, bullet: 215, hold: 10, aimed: 0.6, cast: { gulp: 1 }, star: true }
  ]
];

// Every world also has one old game, right after its mid boss.
WAVES.forEach((waves, world) => waves.splice(waves.findIndex((w) => w.pattern === "mid") + 1, 0, { pattern: FLOCK_GAMES[world % 3] }));

// Five more waves per world: an early one, two after the old game, and two before the last, with the world's own specials.
WAVES.forEach((waves, world) => {
  const [first, second = first] = waves.filter((w) => w.cast).map((w) => Object.keys(w.cast)[0]);
  const wheel = { pattern: "orbit_wheel", shooters: 5, bloaters: 1, gold: 1, every: 1.4, bullet: 210, hold: 11, aimed: 0.6 };
  const wedge = { pattern: "v_wedge", count: 6, shooters: 4, bloaters: 1, gold: 1, every: 1.45, bullet: 200, hold: 11, aimed: 0.6 };
  const stand = { pattern: "line", count: 5, shooters: 3, bloaters: 1, gold: 1, every: 1.4, bullet: 215, hold: 12, aimed: 0.6, cast: { [first]: 1, [second]: 1 } };
  const duo = { pattern: "cast", cast: { [first]: 2, [second]: 2 }, every: 1.6, bullet: 210, hold: 13, aimed: 0.6 };
  const row = { pattern: "firing_line", shooters: 5, bloaters: 1, gold: 1, every: 1.4, bullet: 210, hold: 11, aimed: 0.6 };
  waves.splice(-1, 0, row, stand);
  waves.splice(waves.findIndex((w) => FLOCK_GAMES.includes(w.pattern)) + 1, 0, wheel, duo);
  if (world !== START_WORLD || !world) waves.splice(world ? 2 : 4, 0, wedge);
});

// Late in every world your gun is put away and you can only dodge.
WAVES.forEach((waves) => {
  waves.splice(-3, 0, { pattern: "gauntlet" });
  waves.findLast((w) => w.pattern === "firing_line").jam = true;
  waves[waves.findIndex((w) => FLOCK_GAMES.includes(w.pattern)) + 1].risk = true;
});

// Whichever world comes first, a run opens as gently as the stone age.
if (START_WORLD) WAVES[START_WORLD].unshift(...WAVES[0].slice(0, 3));

// What one step of intensity does to a wave.
const LATER = { every: 0.88, bullet: 1.07, hold: 0.88, count: 1.15, shooters: 1.15, speed: 1.12, gap: 0.86, warn: 0.86 };

// Per stage, not per world.
const BOSS_PACE = [START_WORLD ? 0.66 : 0.82, 0.95, 1.04, 1.12]; // the holiday opens with a boss made for later
const BOSS_HP = [START_WORLD ? 160 : 190, 330, 440, 620];

// Every run starts and ends in the same world and has two others in between.
const FINALE = 3;
const BATH = 4;
const middle = ERAS.filter(({ id }) => id !== START_WORLD && id !== FINALE);

function harder(wave, steps) {
  const copy = { ...wave };
  for (const key in LATER) if (copy[key]) copy[key] *= LATER[key] ** steps;
  for (const key of ["count", "shooters"]) if (copy[key]) copy[key] = Math.round(copy[key]);
  return copy;
}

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
    this.route = [START_WORLD]; // the worlds of this round, up to the one you are in
    this.topBound = 66;
    this.bottomBound = height - 38;
    this.reset();
  }

  reset() {
    this.elapsed = 0;
    this.mood = 0; // how the player is doing, -1 to 1: see CombatSystem
    this.playerSpeed = 195;
    this.route.length = 1;
    this.loopCount = 0;
    this.beatIndex = 0;
    this.doors = 0; // upgrades taken: the flock keeps up with you
    this.bossSpawnedInEra = false;

    this.waveDelayTimer = 2.4;
    this.laserTimer = 3.2;
    this.graceTimer = 0;
    this.activeLaserLocks = [];
    this.nextFormationId = 1;
    this.metMids = [];
    this.wave = null;
    this.twist = {};
    this.seed = null; // set for a daily run
  }

  // How far into the round: this decides how hard everything is.
  get stage() {
    return this.route.length - 1;
  }

  get world() {
    return this.route[this.stage];
  }

  // The worlds behind the next two doors. New ones come first: `visits` counts how often you saw each.
  nextWorlds(visits) {
    if (this.stage === STAGES - 1) return [START_WORLD, START_WORLD];
    if (this.stage === STAGES - 2) return [FINALE, FINALE];
    const daily = this.seed !== null;
    // A world you were just in only comes back if the others did not load.
    const [a, b] = middle.map(({ id, loading }) => ({ id, loading, dice: random(), been: this.route.includes(id), seen: daily ? 0 : visits[id] || 0 }))
      .filter(({ loading }) => !loading)
      .sort((x, y) => x.been - y.been || x.seen - y.seen || x.dice - y.dice);
    return [a.id, b.id];
  }

  // A daily run rolls the same dice for everyone at the start of every wave and pair of doors.
  reseed(step) {
    if (this.seed !== null) seedRandom(this.seed + this.loopCount * 400 + this.stage * 40 + step);
  }

  aimedShot() {
    return random() < (this.wave?.aimed || 0);
  }

  // A clean wave drops a fruit trail and one more thing.
  rewardWave(pickups) {
    pickups.spawnTrail(Math.round((6 + this.stage + Math.min(4, this.loopCount * 2)) * (this.twist.fruit || 1)));
    if (HOLIDAY && this.beatIndex % 3 === 1) pickups.spawnSleigh();
    const dice = random();
    if (this.wave?.star || this.twist.stars) pickups.spawnStar();
    else if (dice < 0.2) pickups.spawnCostume();
    else if (dice < (this.mood < 0 ? 0.75 : 0.5)) pickups.spawnItem();
    else pickups.spawnTreasure();
  }

  onMidBossDown() {
    this.waveDelayTimer = 1.6;
    this.laserTimer = 3;
  }

  _bossCommand(bossType, hp, wingHp, extra) {
    const grow = (1 + this.loopCount * 0.48) * (1 + this.doors * 0.08);
    return {
      type: "SPAWN_BOSS",
      bossType,
      hp: Math.round(hp * grow),
      wingHp: Math.round(wingHp * grow),
      hasWings: wingHp > 0,
      loop: this.loopCount,
      pace: this.loopCount ? 1 : BOSS_PACE[this.stage],
      ...extra
    };
  }

  getDifficulty() {
    const stageProgress = (this.stage + this.loopCount * STAGES) * 0.28;
    return Math.min(2.4, stageProgress + Math.min(0.35, this.elapsed / 180));
  }

  // How many steps harder than written a wave is. Rises with every wave of a world.
  get intensity() {
    const start = [START_WORLD ? -2 : -1.4, -0.4, 0.6, 0.2][this.stage]; // the holiday's and the finale's own waves are harder to begin with
    return start + (this.beatIndex / WAVES[this.world].length) * 1.2 + Math.min(1.5, this.loopCount * 0.75);
  }

  getCurrentEra() {
    return ERAS[this.world];
  }

  getTelegraphTime() {
    const d = this.getDifficulty();
    return (0.48 + (0.94 - 0.48) * Math.exp(-1.2 * d)) * (1 - this.mood * 0.12);
  }

  getEnemyHP(baseHP, weaponTier, isCore) {
    const tierFactor = 1 + weaponTier * 0.16;
    const diffFactor = 1 + this.getDifficulty() * 0.34 + this.doors * 0.07 + Math.max(0, this.intensity) * 0.4;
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
    const firstWorld = this.stage === 0 && this.loopCount === 0;
    this.playerSpeed = (firstWorld ? 175 + 70 * Math.min(1, this.beatIndex / WAVES[this.world].length) : 245) * (this.twist.speed || 1);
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
          antiCamp: true
        });
      }
    }

    if (bossAlive) return commands;

    if (activeEnemies === 0 && pendingSwoops === 0) {
      this.waveDelayTimer -= dt;
      if (this.waveDelayTimer <= 0) {
        const beats = WAVES[this.world];
        if (this.beatIndex < beats.length) {
          const beat = harder(beats[this.beatIndex], this.intensity);
          this.wave = beat;
          this.reseed(this.beatIndex);
          if (beat.pattern === "mid") {
            commands.push(this._bossCommand(nextMid(this.metMids), 90 + this.stage * 60 + weaponTier * 14, 20 + this.stage * 12 + weaponTier * 5, { mid: true }));
          } else if (beat.pattern === "gauntlet") {
            const tide = this.world === BATH || this.stage % 2 === 1;
            commands.push({ type: "SPAWN_GAUNTLET", kind: tide ? "tide" : "dodge", visit: this.stage === 1 });
          } else if (beat.pattern === "snake") {
            commands.push(this._buildSnakeCommand(beat, weaponTier));
          } else if (FLOCK_GAMES.includes(beat.pattern)) {
            commands.push({ type: "SPAWN_GAME", game: beat.pattern, formationId: this.nextFormationId++, archetype: this._flock().walker, size: this.twist.size || 1, hp: this.getEnemyHP(3.4, weaponTier, false) });
          } else if (beat.pattern === "swoop") {
            commands.push(this._buildSwoopAmbushCommand(beat, weaponTier));
          } else {
            commands.push(this._buildFormationCommand(beat, weaponTier));
          }
          if (beat.jam && this.stage) commands.push({ type: "SPAWN_JAM" });
          if (beat.risk) commands.push({ type: "SPAWN_RISK" });
          if (beat.bandit) commands.push({ type: "SPAWN_BANDIT", hp: this.getEnemyHP(3.4, weaponTier, false), size: this.twist.size || 1 });
          this.beatIndex++;
          this.waveDelayTimer = firstWorld ? 1.3 : 0.8;
        } else if (!this.bossSpawnedInEra) {
          this.bossSpawnedInEra = true;
          const type = this.getCurrentEra().bossType;
          const winged = type === "mecha_rooster" || type === "perfect_circle";
          commands.push(this._bossCommand(type, BOSS_HP[this.stage] + weaponTier * 26, winged ? (this.stage ? 68 : 45) + weaponTier * 10 : 0, {}));
          return commands;
        }
      }
    }

    if (activeEnemies > 0 && !FLOCK_GAMES.includes(this.wave?.pattern) && (this.loopCount > 0 || this.stage > 1 || (this.stage === 1 && this.beatIndex > 2))) {
      this.laserTimer -= dt;
      if (this.laserTimer <= 0) {
        const d = this.getDifficulty();
        this.laserTimer = Math.max(2.4, 3.8 - d * 0.65);
        const doubleBeat = this.stage >= 2 && random() < 0.38;
        const lasers = this._buildWaveLasers(playerY, playerDir, doubleBeat);
        for (const l of lasers) commands.push(l);
      }
    }

    return commands;
  }

  /** Called when you fly through a door after a boss. */
  enterWorld(id) {
    this.activeLaserLocks.length = 0;
    this.beatIndex = 0;
    this.bossSpawnedInEra = false;
    this.waveDelayTimer = 0.9;
    this.laserTimer = 3.0;
    this.graceTimer = 1.15;

    if (this.stage < STAGES - 1) {
      this.route.push(id);
      return {
        type: "ERA_SHIFT",
        era: this.getCurrentEra(),
        loop: this.loopCount
      };
    }
    this.loopCount++;
    this.route.length = 1;
    return {
      type: "OVERDRIVE_LOOP",
      loop: this.loopCount,
      era: this.getCurrentEra()
    };
  }

  _buildSnakeCommand(wave, weaponTier) {
    return {
      type: "SPAWN_SNAKE",
      formationId: this.nextFormationId++,
      archetype: this._flock().flyer,
      count: wave.count + this.loopCount * 2,
      hp: this.getEnemyHP(3.4, weaponTier, false),
      speed: wave.speed * (1 + this.loopCount * 0.1),
      size: this.twist.size || 1
    };
  }

  _buildSwoopAmbushCommand(wave, weaponTier) {
    return {
      type: "SPAWN_SWOOP_AMBUSH",
      formationId: this.nextFormationId++,
      archetype: this._flock().flyer,
      count: wave.count + this.loopCount,
      size: this.twist.size || 1,
      gap: wave.gap,
      warn: wave.warn,
      hp: Math.max(3, Math.round(this.getEnemyHP(3.4, weaponTier, false) * 0.85)),
      speed: wave.speed * (1 + this.loopCount * 0.12)
    };
  }

  // The finale brings back the flocks you met on the way.
  _flock() {
    return ERAS[this.world === FINALE ? this.route[Math.floor(random() * this.stage)] : this.world].flock;
  }

  _buildFormationCommand(wave, weaponTier) {
    const { pattern } = wave;
    const fid = this.nextFormationId++;
    const { walker, flyer, core } = this._flock();

    return {
      type: "SPAWN_FORMATION",
      formationId: fid,
      pattern,
      archetype: pattern === "v_wedge" ? flyer : walker,
      coreArchetype: core,
      count: wave.count,
      cast: wave.cast || {},
      shooters: (wave.shooters || 0) + this.loopCount * 2,
      bloaters: wave.bloaters || 0,
      gold: (wave.gold || 0) * (this.twist.gold || 1),
      size: this.twist.size || 1,
      hp: this.getEnemyHP(3.4, weaponTier, false),
      coreHp: this.getEnemyHP(23, weaponTier, true),
      bloaterHp: this.getEnemyHP(4, weaponTier, false),
      holdTime: wave.hold,
      fireInterval: (wave.every || 3) / (1 + this.mood * 0.15 + this.loopCount * 0.2 + this.doors * 0.09),
      bulletSpeed: (wave.bullet || 130) * (1 + this.loopCount * 0.12 + this.doors * 0.03)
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
    results.push({ type: "SPAWN_LASER", y: y1, telegraph: tele, duration: 0.38 });

    if (doubleBeat) {
      const y2 = y1 < this.H * 0.5 ? Math.min(this.bottomBound - 26, y1 + 175) : Math.max(this.topBound + 26, y1 - 175);
      this.activeLaserLocks.push({ until: this.elapsed + tele + 1.0, y: y2 });
      results.push({ type: "SPAWN_LASER", y: y2, telegraph: tele + 0.32, duration: 0.38 });
    }
    return results;
  }
}

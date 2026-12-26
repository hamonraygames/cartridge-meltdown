// How each boss goes out: a build-up of `beats`, then a burst.
//   rex_cluck       swells up with every gulp and pops into feathers
//   dj_mirror       spins faster and faster, then shatters into mirror tiles
//   mecha_rooster   short-circuits and takes off, a firework over the snow
//   perfect_circle  falls into itself, and corners fly out
//   gunship         tips over and crashes
import { GAME_W, GAME_H } from "../config.js";

export const DEATH_TIME = 2.3;
const AFTERMATH = 0.7;
const FLOOR = GAME_H - 70;

const DEATHS = {
  rex_cluck: {
    beats: 5,
    word: "POP!",
    colors: ["#f5b51e", "#fff1d0", "#e8323c"],
    pose(boss, k, beatAge) {
      const size = 1 + boss.deathBeat * 0.13 + Math.max(0, 1 - beatAge * 5) * 0.16;
      return { sx: size, sy: size * (1 + Math.sin(k * 40) * 0.04), rot: Math.sin(k * 26) * 0.14 };
    },
    beat(boss, n, { sfx, fx }) {
      sfx.voice(sfx.note(n * 2, 12), 0.2, "oh", 0.2, sfx.note(n * 2 + 2, 12));
      sfx.tone(160 + n * 60, 0.16, "sine", 0.24, 300 + n * 90);
      fx.spawnBrokenPolygonShards(boss.x, boss.y, "#f5b51e", 3);
    }
  },
  dj_mirror: {
    beats: 12,
    word: "SMASH HIT!",
    colors: ["#54e8ff", "#ff6fd8", "#c0ccff", "#ffcf3f"],
    pose: (boss, k) => ({ yaw: 34 * k ** 2.4, sx: 1 + k * 0.12, sy: 1 + k * 0.12, dy: Math.sin(k * 20) * 6 }),
    beat(boss, n, { sfx, fx }) {
      sfx.tone(sfx.note(n), 0.12, "sawtooth", 0.07);
      sfx.noise(0.05, 0.16, 4000 + n * 300, "highpass");
      fx.spawnRing(boss.x, boss.y, boss.r, boss.r + 60 + n * 12, DEATHS.dj_mirror.colors[n % 4], 0.3);
    }
  },
  mecha_rooster: {
    beats: 9,
    word: "LIFT OFF!",
    colors: ["#ff3b4e", "#ffd23f", "#4fe88a", "#ffffff"],
    pose(boss, k) {
      const fly = Math.max(0, (k - 0.55) / 0.45);
      const shiver = 1 - fly;
      return { dx: Math.sin(k * 190) * 7 * shiver, dy: -(fly ** 2) * (boss.y - 90), sy: 1 + fly * 0.22, sx: 1 - fly * 0.12, rot: Math.sin(k * 60) * 0.12 * shiver };
    },
    beat(boss, n, { sfx, fx }) {
      const { x, y } = spot(boss);
      if (n <= 5) {
        sfx.crackle(0.2);
        fx.spawnGrazeArc(x - 70, y - 60 + n * 18, x + 60, y + 50 - n * 14);
        fx.spawnParticles(x, y, "#8ff0ff", 8, 320);
      } else {
        sfx.noise(0.3, 0.34, 500 + n * 160, "bandpass", 2600);
        fx.spawnParticles(x, y + boss.r, "#ff9a3c", 22, 240);
        fx.triggerShake(0.2, 8);
      }
    }
  },
  perfect_circle: {
    beats: 7,
    word: "CORNERS WIN!",
    colors: ["#4ef2ff", "#52ff9c", "#ffe047", "#ff5c77", "#b678ff"],
    pose(boss, k) {
      const size = Math.max(0.05, 1 - k ** 3) * (1 + Math.sin(k * 90) * 0.05);
      return { sx: size, sy: size, rot: k ** 3 * 14 };
    },
    beat(boss, n, { sfx, fx }) {
      sfx.tone(300 - n * 34, 0.3, "sawtooth", 0.1, 60);
      sfx.voice(sfx.note(6 - n), 0.3, "oo", 0.14, sfx.note(1 - n));
      fx.spawnRing(boss.x, boss.y, 330 - n * 24, 10, DEATHS.perfect_circle.colors[n % 5], 0.42);
      fx.triggerShake(0.2, 4 + n);
    }
  },
  gunship: {
    beats: 7,
    word: "WRECKED!",
    colors: ["#ff9a3c", "#ffd23f", "#d8574a"],
    pose: (boss, k) => ({ dy: k ** 2.6 * (FLOOR - boss.y), dx: -k * 60, rot: -(k ** 2) * 0.9 + Math.sin(k * 30) * 0.05 }),
    beat(boss, n, { sfx, fx }) {
      const { x, y } = spot(boss);
      sfx.bigBoom(n * 0.5);
      sfx.tone(700 - n * 70, 0.32, "sine", 0.09, 560 - n * 70);
      fx.spawnParticles(x + (Math.random() - 0.5) * 90, y + (Math.random() - 0.5) * 60, n % 2 ? "#ffd23f" : "#ff9a3c", 14, 260);
      fx.spawnBrokenPolygonShards(x, y, "#d8574a", 2);
      fx.triggerShake(0.16, 6 + n);
    }
  }
};

const spot = ({ x, y, pose }) => ({ x: x + (pose.dx || 0), y: y + (pose.dy || 0) });

/** The last hit: everything stops for a moment. */
export function startDeath(boss, { state: s, fx, sfx }) {
  boss.dying = true;
  boss.deathTimer = DEATH_TIME;
  boss.deathBeat = 0;
  boss.pose = {};
  boss.hitFlash = 0.12;
  for (const w of boss.wings || []) {
    if (!w.destroyed) fx.spawnBrokenPolygonShards(boss.x + w.dx, boss.y + w.dy, "#4ef7ff", 5);
    w.destroyed = true;
  }
  s.feedback.hitstop = 0.3;
  fx.triggerSlowMo(1, 0.3);
  fx.triggerShake(0.5, 14);
  fx.triggerEdgeFlash("#ffffff", 0.4);
  fx.spawnRing(boss.x, boss.y, 20, 420, "#ffffff", 0.5);
  sfx.finalBlow();
}

/** Returns true when the show is over. */
export function updateDeath(boss, step, ctx) {
  const death = DEATHS[boss.bossType];
  boss.deathTimer -= step;
  if (boss.gone) return boss.deathTimer <= -AFTERMATH;

  const k = Math.min(1, 1 - boss.deathTimer / DEATH_TIME);
  const along = k * (death.beats + 1);
  boss.pose = death.pose(boss, k, (along % 1) * (DEATH_TIME / (death.beats + 1)));
  boss.hitFlash = k > 0.9 || along % 1 < 0.12 ? 0.08 : 0;
  if (along >= boss.deathBeat + 1 && boss.deathBeat < death.beats) death.beat(boss, ++boss.deathBeat, ctx);
  if (k === 1) burst(boss, death, ctx);
  return false;
}

function burst(boss, death, { state: s, fx, sfx, pickups }) {
  const { x, y } = spot(boss);
  boss.gone = true;
  s.feedback.hitstop = 0.1;
  sfx.bigBoom(5);
  sfx.bossFanfare();
  fx.triggerShake(0.7, 18);
  fx.triggerEdgeFlash("#ffffff", 0.5);
  death.colors.forEach((color, i) => {
    fx.spawnRing(x, y, 20, 260 + i * 170, color, 0.45 + i * 0.14);
    fx.spawnParticles(x, y, color, Math.round(150 / death.colors.length), 620);
    fx.spawnBrokenPolygonShards(x, y, color, Math.floor(40 / death.colors.length));
  });
  fx.spawnPopup(GAME_W / 2, GAME_H * 0.42, death.word, death.colors[0], 84);
  pickups.spawnBurst(x, y, 16);
}

// How each boss goes out: a build-up of `beats`, then a burst.
//   rex_cluck       swells up with every gulp and pops into feathers
//   dj_mirror       spins faster and faster, then shatters into mirror tiles
//   mecha_rooster   short-circuits and takes off, a firework over the snow
//   perfect_circle  loses his ring, is patched up and runs
//   gunship         tips over and crashes
//   mother          waves the chicks goodbye
//   coat            owns up: there were three of them
//   pogo            one last bounce, a big one
//   telly           no signal
//   admiral         springs a leak and zooms around the bath
//   hoo_door        slams, slams, slams and falls flat
//   pharaoh         wraps himself up and spins into a sandstorm
//   chef            rises like a souffle, then sinks with a sigh
//   don             says goodbye. Several times
//   honkleberry     the car falls apart, and they are still coming out
//   lord_doze       yawns, lets go and falls up into bed
//   big_pecks       sways, and gets counted out
//   overlord_omelet spins like a dropped lid, which spoils his brain
import { nextReview } from "./Funny.js";
import { GAME_W, GAME_H } from "../config.js";

export const DEATH_TIME = 2.3;
const AFTERMATH = 0.7;
const FLOOR = GAME_H - 70;

const line = ({ fx }, n, lines, color) => lines[n] && fx.spawnPopup(GAME_W / 2 - 170, 130 + n * 36, lines[n], color, 38);
const fling = (s, archetype, { x, y }, n) =>
  s.entities.tumblers.push({ archetype, x, y: y - 20, vx: (n % 2 ? -1 : 0.7) * (110 + n * 24), vy: -500, r: 24, rot: 0, spin: n % 2 ? -7 : 7, hits: 0, power: 0, chain: 0, age: 0 });

const DEATHS = {
  mother: {
    beats: 7,
    word: "EMPTY NEST!",
    colors: ["#ffd84a", "#f2a7b8", "#ffffff"],
    pose: (boss, k, beatAge) => ({ sx: 1 - Math.max(0, 1 - beatAge * 7) * 0.14, sy: 1 + Math.max(0, 1 - beatAge * 7) * 0.2, rot: Math.sin(k * 22) * 0.1 }),
    beat(boss, n, ctx) {
      line(ctx, n, { 1: "BYE, SWEETIE", 3: "WEAR A SCARF", 5: "CALL ME!" }, "#ffdbe2");
      fling(ctx.state, "chick", spot(boss), n);
      ctx.sfx.squeak();
    }
  },
  coat: {
    beats: 6,
    word: "WE CAN EXPLAIN!",
    colors: ["#c99a5b", "#fff3dc", "#5b4a7a"],
    pose: (boss, k) => ({ sx: 1 + k * 0.25, sy: 1 - k * 0.6, dy: k * 60, rot: Math.sin(k * 44) * 0.16 * k }),
    beat(boss, n, ctx) {
      line(ctx, n, { 1: "OK. FINE.", 3: "THERE WERE", 5: "THREE OF US" }, "#ffe0a8");
      if (n % 2 === 0) fling(ctx.state, "coat_hen", spot(boss), n);
      ctx.sfx.mumble();
    }
  },
  pogo: {
    beats: 6,
    word: "BOI-OI-OING!",
    colors: ["#4fc2a4", "#ffcf3f", "#e8323c"],
    pose(boss, k, beatAge) {
      const fly = Math.max(0, (k - 0.8) / 0.2);
      const press = Math.max(0, 1 - beatAge * 5) * 0.3 + Math.min(0.35, k * 0.4) * (1 - fly);
      return { sx: 1 + press * 0.6, sy: 1 - press + fly * 0.5, dy: press * 50 - fly ** 2 * (boss.y + 60) };
    },
    beat(boss, n, { sfx, fx }) {
      sfx.boing();
      sfx.tone(180 + n * 70, 0.18, "triangle", 0.12, 320 + n * 110);
      fx.spawnParticles(boss.x, boss.y + 60, "#8ff0c8", 10, 220);
    }
  },
  telly: {
    beats: 7,
    word: "NO SIGNAL",
    colors: ["#7fe8ff", "#a5602f", "#ffffff", "#ff5c77"],
    // Goes out like an old one: a line, then a dot.
    pose(boss, k) {
      const flat = Math.min(1, Math.max(0, (k - 0.7) / 0.15)), dot = Math.max(0, (k - 0.86) / 0.14);
      return { sx: (1 + flat * 0.5) * (1 - dot * 0.93), sy: 1 - flat * 0.93, dx: k < 0.7 ? Math.sin(k * 160) * 8 : 0 };
    },
    beat(boss, n, ctx) {
      line(ctx, n, { 1: "PLEASE STAND BY", 3: "TRY HITTING IT", 5: "NOT LIKE THAT" }, "#8fe0ff");
      ctx.sfx.zapChannel();
      ctx.fx.spawnBrokenPolygonShards(boss.x, boss.y, n % 2 ? "#a5602f" : "#7fe8ff", 4);
    }
  },
  admiral: {
    beats: 8,
    word: "SQUEAK!",
    colors: ["#ffd23f", "#8fe8ff", "#ffffff"],
    pose(boss, k) {
      const size = 1.3 - k * 0.95;
      return { sx: size, sy: size, dx: Math.sin(k * 15) * 230 * k, dy: Math.sin(k * 23) * 150 * k, rot: k * k * 24 };
    },
    beat(boss, n, { sfx, fx }) {
      const { x, y } = spot(boss);
      if (n === 1) sfx.deflate();
      sfx.noise(0.2, 0.2, 2600 - n * 200, "bandpass", 700);
      fx.spawnParticles(x, y, n % 2 ? "#8fe8ff" : "#ffffff", 12, 260);
    }
  },
  hoo_door: {
    beats: 5,
    word: "WHO? YOU!",
    colors: ["#7dff6a", "#a5652f", "#7d86b0", "#ffc93a"],
    pose(boss, k, beatAge) {
      const slam = Math.max(0, 1 - beatAge * 6);
      const fall = Math.max(0, (k - 0.75) / 0.25) ** 2;
      return { yaw: slam * (boss.deathBeat % 2 ? 0.9 : -0.9), sx: 1 + slam * 0.1, sy: 1 - fall * 0.85, dy: fall * 110 };
    },
    beat(boss, n, { sfx, fx }) {
      sfx.knock(n);
      sfx.bigBoom(n * 0.4);
      fx.triggerShake(0.18, 6 + n);
      fx.spawnBrokenPolygonShards(boss.x, boss.y, n % 2 ? "#a5652f" : "#7d86b0", 4);
    }
  },
  pharaoh: {
    beats: 9,
    word: "THAT'S A WRAP!",
    colors: ["#ffcf4a", "#2a63d6", "#f3e4c0", "#1fc0b0"],
    pose: (boss, k) => ({ yaw: 40 * k ** 2, sx: 1 - k * 0.55, sy: 1 + k * 0.35, dx: Math.sin(k * 30) * 16 * k }),
    beat(boss, n, { sfx, fx }) {
      sfx.tone(sfx.note(n), 0.2, "sawtooth", 0.07, sfx.note(n + 1));
      sfx.noise(0.25, 0.14, 900 + n * 260, "bandpass");
      fx.spawnRing(boss.x, boss.y + 70 - n * 18, 120, 30, "#f3e4c0", 0.35);
      fx.spawnParticles(boss.x, boss.y + 60, "#ffd98a", 12, 280);
    }
  },
  chef: {
    beats: 6,
    word: "WELL DONE!",
    colors: ["#ff8fc0", "#fffaf0", "#7fe0c0", "#ffd23f"],
    pose(boss, k) {
      const rise = Math.sin(Math.min(1, k / 0.75) * Math.PI / 2);
      const sink = Math.max(0, (k - 0.75) / 0.25);
      return { sx: 1 + rise * 0.35 + sink * 0.5, sy: 1 + rise * 0.7 - sink * 1.35, dy: sink * 80, rot: Math.sin(k * 34) * 0.06 };
    },
    beat(boss, n, { sfx, fx }) {
      sfx.voice(sfx.note(n, 12), 0.24, n === 6 ? "oh" : "eh", 0.2, sfx.note(n === 6 ? -4 : n + 1, 12));
      sfx.pop(n);
      fx.spawnParticles(boss.x, boss.y - 60, "#ffffff", 14, 240);
    }
  },
  don: {
    beats: 6,
    word: "BRAVO!",
    colors: ["#f0506a", "#ffcf4a", "#fff8ea", "#4d5c9c"],
    pose: (boss, k) => ({ rot: Math.sin(k * Math.PI * 5) * (0.3 + k * 0.75), dy: Math.abs(Math.sin(k * Math.PI * 2.5)) * 60 + k ** 6 * 90, sy: 1 - k ** 8 * 0.5 }),
    beat(boss, n, { sfx, fx }) {
      const line = { 1: "TELL MY CAT…", 3: "…NO, WAIT…", 5: "…ONE MORE THING…" }[n];
      if (line) fx.spawnPopup(GAME_W / 2 - 170, 130 + n * 42, line, "#fff8ea", 38);
      sfx.voice(sfx.note(8 - n, 12), 0.36, n % 2 ? "ah" : "oh", 0.24, sfx.note(6 - n, 12));
      fx.spawnParticles(boss.x, boss.y - 120, "#f0506a", 12, 220); // roses
    }
  },
  honkleberry: {
    beats: 9,
    word: "HONK!",
    colors: ["#ff4f6a", "#ffd23f", "#4fd87a", "#3fa8ff", "#a86cff"],
    pose: (boss, k, beatAge) => ({ sx: 1 - k * 0.3 + Math.max(0, 1 - beatAge * 8) * 0.25, sy: 1 - k * 0.45, dy: k * 60, rot: Math.sin(k * 70) * 0.1 }),
    beat(boss, n, { state: s, sfx, fx }) {
      const line = { 2: "EXCUSE ME", 4: "ME TOO", 6: "MIND THE STEP", 8: "ROOM FOR ONE MORE?" }[n];
      if (line) fx.spawnPopup(GAME_W / 2 - 170, 110 + n * 32, line, "#fff4dc", 34);
      const { x, y } = spot(boss);
      s.entities.tumblers.push({ archetype: "giggles", x, y: y - 40, vx: (n % 2 ? -1 : 0.6) * (120 + n * 25), vy: -520, r: 24, rot: 0, spin: n % 2 ? -7 : 7, hits: 0, power: 0, chain: 0, age: 0 });
      sfx.honk();
      sfx.whee();
      fx.spawnBrokenPolygonShards(x, y, n % 2 ? "#ff4358" : "#cfd9ea", 3);
    }
  },
  lord_doze: {
    beats: 6,
    word: "NIGHT NIGHT!",
    colors: ["#a58bff", "#ffd98a", "#8fe0ff", "#ffffff"],
    pose(boss, k) {
      const yawn = Math.max(0, Math.sin(k * Math.PI * 5)) * (1 - k);
      const fall = Math.max(0, (k - 0.62) / 0.38) ** 2;
      return { sx: 1 - yawn * 0.15, sy: 1 + yawn * 0.35, rot: Math.sin(k * 16) * 0.14 + fall * 5, dy: -fall * (boss.y - 110) };
    },
    beat(boss, n, { sfx, fx }) {
      const line = { 1: "YAAAWN…", 3: "FIVE MORE MINUTES…", 5: "ZZZ…" }[n];
      if (line) fx.spawnPopup(GAME_W / 2 - 170, 130 + n * 42, line, "#e6deff", 38);
      if (n % 2) sfx.voice(sfx.note(7 - n, 12), 0.5, "ah", 0.26, sfx.note(2 - n, 12));
      else sfx.batSnore();
      const { x, y } = spot(boss);
      fx.spawnParticles(x, y, "#ffffff", 14, 220); // feathers
    }
  },
  big_pecks: {
    beats: 10,
    word: "K.O.!",
    colors: ["#ffe047", "#ff5a4a", "#3fa8ff", "#ffffff"],
    pose(boss, k) {
      const fall = Math.max(0, (k - 0.55) / 0.45);
      return { rot: Math.sin(k * 24) * 0.28 * (1 - fall) - Math.min(1, fall * 2.4) ** 2 * 1.5, dy: Math.min(1, fall * 2.4) ** 2 * (FLOOR - boss.y - 40), dx: fall * 40 };
    },
    beat(boss, n, { sfx, fx }) {
      fx.spawnPopup(GAME_W / 2 - 190, GAME_H / 2, `${n}!`, "#ffffff", 50 + n * 5);
      sfx.countUp(n);
      if (n !== 7) return;
      sfx.bigBoom(3);
      fx.triggerShake(0.4, 13);
    }
  },
  overlord_omelet: {
    beats: 6,
    word: "SUNNY SIDE DOWN!",
    colors: ["#ffb81f", "#ffffff", "#8dff6a", "#ff6fd8"],
    pose: (boss, k) => ({ rot: Math.sin(k * k * 60) * (0.2 + k * 0.35), dy: k ** 3 * (FLOOR - boss.y), sx: 1 + Math.sin(k * 50) * 0.08, sy: 1 - k * 0.15 }),
    beat(boss, n, ctx) {
      line(ctx, n, { 1: "IMPOSSIBLE!", 3: "MY BRAIN IS RUNNY", 5: "TELL MUM I ALMOST DID IT" }, "#d8ffc8");
      if (n % 2 === 0) fling(ctx.state, "zorp", spot(boss), n);
      const { x, y } = spot(boss);
      ctx.sfx.pan(1);
      ctx.fx.spawnJuiceSplatter(x + (n % 2 ? 50 : -50), y, "#ffb81f");
    }
  },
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
    word: "THIS DOESN'T COUNT! ROUND 2!",
    colors: ["#4ef2ff", "#52ff9c", "#ffe047", "#ff5c77", "#b678ff"],
    pose(boss, k) {
      const run = Math.max(0, k - 0.72) / 0.28;
      const size = 1 - Math.min(1, k * 2) * 0.2 + Math.sin(k * 90) * 0.05 * (1 - run);
      return { sx: size, sy: size, dx: (run ** 2 - Math.sin(run * Math.PI) * 0.12) * 440, rot: run * 0.4, yaw: run && 1.2 };
    },
    beat(boss, n, { sfx, fx }) {
      sfx.tone(300 - n * 34, 0.3, "sawtooth", 0.1, 60);
      if (n === 1) fx.spawnBrokenPolygonShards(boss.x, boss.y, "#ff2a4d", 18);
      boss.wounded = n > 2;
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
  boss.dizzy = false;
  if (!boss.mid) s.ui.cinema = { left: DEATH_TIME + 0.8, review: nextReview() };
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

/**
 * LAST CORNER: SHAPE UP! — config.js
 * ---------------------------------------------------------------------------
 * Single source of truth for constants, entity caps, shape tiers, style
 * ranks, quips, era data and small pure helpers shared by several systems.
 *
 * The game is designed for a fixed 960x540 canvas. main.js validates the
 * real canvas against GAME_W / GAME_H before the game starts, because all
 * layout math (player rail, boss slots, formation slots) assumes it.
 * ---------------------------------------------------------------------------
 */

// ---------------------------------------------------------------------------
// Layout (design resolution — validated against the real canvas at startup)
// ---------------------------------------------------------------------------
export const GAME_W = 960;
export const GAME_H = 540;

export const PLAYER_X = 215;
export const BOSS_TARGET_X = 665;
export const PLAYER_SPEED = 245;
export const TOP_BOUND = 66;
export const BOTTOM_BOUND = GAME_H - 38; // 502
export const PARRY_RADIUS = 52;
export const GRAZE_PAD = 24;

// ---------------------------------------------------------------------------
// Simulation timing
// ---------------------------------------------------------------------------
// Fixed simulation timestep (1/60 s). Fast projectiles (~1000 px/s) travel
// ~17 px per step, which is inside every collision envelope — no tunneling,
// even at low display frame rates. Slow-motion is applied by scaling the dt
// inside each step, so cosmetic timers keep their real-time rates.
export const FIXED_DT = 1 / 60;
// Never simulate more than 3 steps per frame (= 50 ms, identical to the old
// per-frame dt clamp). Excess backlog is dropped instead of spiraling.
export const MAX_SIM_STEPS = 3;
// Clamp for a single displayed frame's real delta time.
export const MAX_FRAME_DT = 0.05;

// ---------------------------------------------------------------------------
// Hard entity caps — enforced at the collection boundary, never assumed.
// ---------------------------------------------------------------------------
export const MAX_PLAYER_BULLETS = 220;
export const MAX_ENEMY_BULLETS = 140; // full => new enemy bullets are refused
export const MAX_ENEMIES = 42;
export const MAX_PARTICLES = 300;
export const MAX_RINGS = 44;
export const MAX_FLOAT_TEXTS = 14;
export const MAX_SPLATTERS = 30;
export const MAX_BROKEN_SHARDS = 44;
export const MAX_DODGE_RIPPLES = 18;
export const MAX_GRAZE_ARCS = 14;
// Caps for previously unbounded hazard collections.
export const MAX_SWOOP_WARNINGS = 14;
export const MAX_LASERS = 10;
export const MAX_SWEEPING_GATES = 4;
export const MAX_PLAYER_BEAMS = 6;

// ---------------------------------------------------------------------------
// Palette & persistence
// ---------------------------------------------------------------------------
export const JUICE_COLORS = ["#72ff47", "#ff47c2", "#ff9f1c", "#00f5d4", "#ffe600"];

// Stable release key for the personal best. The old "_v9" score is migrated
// on first load (see ui/ShareCard.js).
export const STORAGE_KEY_BEST = "lastCorner_bestScore";
export const LEGACY_STORAGE_KEYS = ["lastCorner_bestScore_v9"];
export const DEBUG_FLAG_KEY = "lastCorner_debug";

// ---------------------------------------------------------------------------
// Debug mode — opt-in via "?debug" URL param or the localStorage flag.
// Only in debug mode can the G key toggle the Evil Genius overlay; the
// overlay is unreachable in a normal release build.
// ---------------------------------------------------------------------------
export const DEBUG = (() => {
  try {
    const params = new URLSearchParams(window.location.search);
    if (params.has("debug")) return true;
    return window.localStorage.getItem(DEBUG_FLAG_KEY) === "1";
  } catch (_) {
    return false;
  }
})();

// ---------------------------------------------------------------------------
// Parry style ranks
// ---------------------------------------------------------------------------
export const STYLE_RANKS = [
  { name: "", color: "#8f8ab3" },
  { name: "SHARP!", color: "#4ef2ff" },
  { name: "STYLISH!", color: "#52ff9c" },
  { name: "SURGICAL!", color: "#ffe600" },
  { name: "MATH GOD!", color: "#ff47c2" }
];

// ---------------------------------------------------------------------------
// Witty one-liner comedy bank
// ---------------------------------------------------------------------------
const QUIPS = {
  bubble: ["BUBBLE SAVED YOU!", "NICE TRY, GEOMETRY!", "POPPED THE BUBBLE, NOT ME!", "THANK YOU, SCIENCE!"],
  parry: ["RETURN TO SENDER!", "NOT TODAY, CIRCLE!", "CALCULATED!", "TOO SHARP TO SMOOTH!"],
  wing: ["CLIPPED ITS WINGS!", "VOIDED THE WARRANTY!", "THAT LOOKED EXPENSIVE!"],
  juice: ["EXTRA PULP!", "CLEANUP ON AISLE 4!", "FRESHLY SQUEEZED!"],
  hurt: ["MY CORNERS!!", "ROUNDING ERROR!", "WHOA — WATCH THE EDGES!"]
};

const lastQuipIdx = {};
/** Picks a random quip from a bank, avoiding immediate repeats. */
export function pickQuip(bank) {
  const list = QUIPS[bank];
  if (!list || list.length === 0) return "";
  let idx = Math.floor(Math.random() * list.length);
  if (list.length > 1 && idx === lastQuipIdx[bank]) {
    idx = (idx + 1) % list.length;
  }
  lastQuipIdx[bank] = idx;
  return list[idx];
}

// ---------------------------------------------------------------------------
// Shape tiers (each pip = 1 hit of Shape Armor)
// ---------------------------------------------------------------------------
export const SHAPE_TIERS = [
  { name: "LAST CORNER", blast: "WIDE SPARK", sides: 1, killsToNext: 5, color: "#ff5c77", autoRate: 0.21 },
  { name: "TRIANGLE", blast: "4-WAY SHOT", sides: 3, killsToNext: 9, color: "#4ef2ff", autoRate: 0.19 },
  { name: "SQUARE", blast: "TWIN RAIL", sides: 4, killsToNext: 13, color: "#52ff9c", autoRate: 0.18 },
  { name: "PENTAGON", blast: "WIDE WAVE", sides: 5, killsToNext: 17, color: "#ffe047", autoRate: 0.18 },
  { name: "HEXAGON", blast: "PRISM FAN", sides: 6, killsToNext: 22, color: "#b678ff", autoRate: 0.17 },
  { name: "RADIANT STAR", blast: "STAR NOVA", sides: 8, killsToNext: 99, color: "#ffffff", autoRate: 0.16 }
];

// ---------------------------------------------------------------------------
// Era data — THE authoritative era-data source. Both the EncounterSystem /
// renderer / share card and the EvilGenius director import it from here.
// ---------------------------------------------------------------------------
export const ERAS = [
  {
    id: 0,
    code: "CART-01",
    name: "STONE AGE CLAY",
    subtitle: "POP JUICE BLOATERS FOR CHAIN BLASTS — REX-CLUCK AWAITS!",
    bossType: "rex_cluck",
    bossName: "REX-CLUCK",
    bgTop: "#2c1b13",
    bgBottom: "#140c08",
    accent: "#f4a261",
    bpm: 108
  },
  {
    id: 1,
    code: "CART-02",
    name: "DISCO FEVER",
    subtitle: "RICOCHET BANK-SHOTS & SWEEPING LASER GATES!",
    bossType: "dj_mirror",
    bossName: "DJ MIRROR-DOOM",
    bgTop: "#14092e",
    bgBottom: "#070312",
    accent: "#38f9ff",
    bpm: 122
  },
  {
    id: 2,
    code: "CART-03",
    name: "POULTRY CLAUS",
    subtitle: "BLAST MECHA-ROOSTER'S WINGS TO SHUT DOWN SEEKERS!",
    bossType: "mecha_rooster",
    bossName: "MECHA-SANTA ROOSTER",
    bgTop: "#0b1c30",
    bgBottom: "#050b14",
    accent: "#ff4d6d",
    bpm: 132
  },
  {
    id: 3,
    code: "CART-99",
    name: "CARTRIDGE MELTDOWN",
    subtitle: "DESTROY THE PERFECT CIRCLE'S PYLONS TO CRIPPLE ITS REMIX!",
    bossType: "perfect_circle",
    bossName: "THE PERFECT CIRCLE",
    bgTop: "#20081c",
    bgBottom: "#08030b",
    accent: "#ffe600",
    bpm: 144
  }
];

// ---------------------------------------------------------------------------
// Shared pure helpers (used by CombatSystem, EncounterSystem and Renderer)
// ---------------------------------------------------------------------------

/** Enemies are unhittable while warping in or loitering in the despawn zone. */
export function isEnemyVulnerable(e) {
  if (e.stage === "ENTER") return false;
  if (e.x > GAME_W - 44) return false;
  return true;
}

/** Aims player gunfire slightly toward whichever edge the player hugs. */
export function getEdgeAimTilt(player) {
  const midY = (TOP_BOUND + BOTTOM_BOUND) * 0.5;
  const halfSpan = (BOTTOM_BOUND - TOP_BOUND) * 0.5;
  const norm = Math.max(-1, Math.min(1, (midY - player.y) / halfSpan));
  return norm * 0.26;
}

/** Formats seconds as MM:SS.CC for the HUD, game-over card and share card. */
export function formatTime(sec) {
  const mins = Math.floor(sec / 60);
  const rem = sec % 60;
  const whole = Math.floor(rem);
  const ms = Math.floor((rem - whole) * 100);
  return `${String(mins).padStart(2, "0")}:${String(whole).padStart(2, "0")}.${String(ms).padStart(2, "0")}`;
}

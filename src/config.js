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
export const TOP_BOUND = 66;
export const BOTTOM_BOUND = GAME_H - 38; // 502
export const PARRY_RADIUS = 52;
export const GRAZE_PAD = 24;

// ---------------------------------------------------------------------------
// Simulation timing
// ---------------------------------------------------------------------------
// Longest simulation step, give or take a fifth. Fast projectiles (~1000 px/s)
// travel ~17 px per step, which is inside every collision envelope — no
// tunneling, even at low display frame rates. Slow-motion is applied by scaling
// the dt inside each step, so cosmetic timers keep their real-time rates.
export const SIM_DT = 1 / 60;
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
export const JELLY_COLORS = ["#ff8ac8", "#ff5a6e", "#b57bff"];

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

// Gameplay randomness. The director reseeds it per wave, so a daily run is the same for everyone.
let source = Math.random;
export const random = () => source();
export function seedRandom(seed) {
  let a = seed | 0;
  source = seed === null ? Math.random : () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// The holiday season switches itself on. "?holiday=0" and "?holiday=1" try the other one.
const now = new Date();
const wish = new URLSearchParams(window.location?.search).get("holiday");
export const HOLIDAY = wish ? wish !== "0" : now.getMonth() === 11 || (now.getMonth() === 0 && now.getDate() <= 6);
export const NEW_YEAR = HOLIDAY && (now.getMonth() === 11 ? now.getDate() === 31 : now.getDate() === 1);
export const START_WORLD = HOLIDAY ? 2 : 0;

export const FRUITS = HOLIDAY ? [
  { model: "treat_cane", color: "#ff4a5f" },
  { model: "treat_bauble", color: "#4f8bff" },
  { model: "treat_ginger", color: "#e39a4f" },
  { model: "treat_star", color: "#ffc02e" },
  { model: "treat_pudding", color: "#ff7a6a" }
] : [
  { model: "fruit_cherry", color: "#ff2f55" },
  { model: "fruit_orange", color: "#ff9417" },
  { model: "fruit_melon", color: "#ff4a5f" },
  { model: "fruit_grape", color: "#a45cff" },
  { model: "fruit_berry", color: "#ff5c77" },
  { model: "fruit_banana", color: "#ffd92e" },
  { model: "fruit_pineapple", color: "#ffae1f" }
];
export const GEM = { model: "fruit_gem", color: "#38d9ff", worth: 5 };

// Special enemies. hp: times a normal enemy's. shoots: fires like the rest of the flock. apart: side by side, this far.
// What each one does is in systems/Specials.js.
export const SPECIALS = {
  tiki: { hp: 1.5, r: 23, shoots: true }, // three high: hit one and the others drop
  shelly: { hp: 3, r: 27, shoots: true }, // shots bounce off while it hides
  jelly: { hp: 2.4, r: 28 }, // splits in two
  penguin: { hp: 1.3, r: 21 }, // lines up with you, then rockets across
  gift: { hp: 3, r: 26, shoots: true }, // lobs bombs, full of fruit
  glitch: { hp: 1.3, r: 22, shoots: true }, // jumps to another row
  bandit: { hp: 6, r: 25 }, // steals fruit and runs: catch it
  soap: { hp: 3, r: 25, shoots: true }, // slips to another row when hit
  puffin: { hp: 2, r: 25 }, // blows protective bubbles around its friends
  plunger: { hp: 2, r: 25 }, // leaps between the floor and the ceiling
  bones: { hp: 1.8, r: 25, shoots: true }, // falls apart and gets up again, once
  spider: { hp: 2, r: 25, apart: 90 }, // drops down its thread to your row
  cauldron: { hp: 6, r: 31 }, // cooks up bats until it is gone
  scarab: { hp: 2.2, r: 25 }, // rolls across, bouncing off floor and ceiling
  cobra: { hp: 2.6, r: 25 }, // pops up out of the sand, spits and ducks
  sphinx: { hp: 2.4, r: 28 }, // takes aim, then fires a very fast spike
  donut: { hp: 2.2, r: 25 }, // loops out to you and back
  popcorn: { hp: 2.4, r: 27 }, // lobs kernels that fall on you
  dough: { hp: 5, r: 23 }, // rises until it bursts
  violin: { hp: 2.4, r: 27 }, // shots bounce off while it is shut; open, it plays a burst
  stool_pigeon: { hp: 2, r: 25 }, // tells the laser where you are
  al_dente: { hp: 2.6, r: 27 }, // flings wiggly noodles
  meatball: { hp: 3.4, r: 25 }, // bounces along the floor; every hit knocks it back
  twisty: { hp: 2.6, r: 27 }, // a balloon: springs a leak and zooms off
  seal: { hp: 2.6, r: 27 }, // throws a ball that bounces between floor and ceiling
  kaboomer: { hp: 4, r: 29 }, // fires clowns
  pie_eyes: { hp: 2.4, r: 27 }, // juggles three pies, then throws them at you
  switcheroo: { hp: 2, r: 26 }, // knock it out and the room turns over
  cuckoo: { hp: 2.8, r: 28 }, // fires where its hand points, tick by tick
  moth: { hp: 1.4, r: 24 }, // you shine, so it wants you
  snorer: { hp: 4, r: 28 }, // snores big Zs; wake it up and it comes for you
  southpaw: { hp: 3, r: 28 }, // hides behind its gloves, then throws one that comes back
  punchbag: { hp: 3.6, r: 29 }, // swings on its chain; knock it out and it bowls over its friends
  lifter: { hp: 3, r: 28 }, // throws barbells that fall on you
  ref_hen: { hp: 2.2, r: 26 }, // counts to three, then it is a red card
  space_cow: { hp: 3, r: 29, shoots: true }, // no gravity: every hit sends her floating off
  beamer: { hp: 2.6, r: 29 }, // its beam pulls you to its row
  holly: { hp: 2.4, r: 26, shoots: true }, // two of the three are not really there
  gulp: { hp: 5, r: 28 } // pulls your shots off course
};

// Every coin fires a beam; these also do something extra.
export const COINS = { star: "coin", gem: "coin_gem", ice: "coin_ice" };
export const FREEZE_TIME = 2.6;

export const ITEMS = [
  { id: "life", name: "+1 LIFE", model: "heart", color: "#ff4f7a" },
  { id: "shield", name: "SHIELD!", model: "shield", color: "#38d9ff" },
  { id: "magnet", name: "MAGNET!", model: "item_magnet", color: "#ff5a4a", time: 11 },
  { id: "tnt", name: "KABOOM!", model: "item_tnt", color: "#ffb12e" },
  { id: "slow", name: "SLOW-MO!", model: "clock", color: "#b678ff", time: 4 },
  { id: "double", name: "DOUBLE SCORE!", model: "item_double", color: "#4fe88a", time: 12 }
];

// Caught in this order; the whole word pays out a jackpot.
export const LETTERS = ["#ff4f7a", "#ff9a2e", "#ffd23f", "#4fe88a", "#38b6ff"].map((color, i) => ({ id: "shape"[i], model: `letter_${"shape"[i]}`, color }));

// One album page per world, found in capsules. The last one of each page only comes from its boss.
export const STICKERS = [
  [["clay_dodo", "Dodo"], ["ptero", "Ptero"], ["tiki", "Tiki"], ["shelly", "Shelly"], ["egg", "Bad Egg"], ["rex_cluck", "Rex-Cluck"]],
  [["disco_bot", "Boogie Bot"], ["mirror_ball", "Mirror Ball"], ["jelly", "Jelly"], ["speaker", "Subwoofer"], ["bloater", "Sour Lime"], ["dj_mirror", "DJ Doom"]],
  [["santa_chicken", "Santa Hen"], ["ginger_tank", "Ginger"], ["penguin", "Pengu-Jet"], ["gift", "Bad Gift"], ["snowman", "Frosty"], ["mecha_rooster", "Mecha-Santa"]],
  [["glitch", "Glitch"], ["bandit", "Bandit"], ["storm", "Grump Cloud"], ["crt", "Old Telly"], ["cartridge", "Cartridge"], ["perfect_circle", "The Circle"]],
  [["squeaky", "Squeaky"], ["soap", "Slippy"], ["puffin", "Puffin"], ["plunger", "Plungy"], ["toy_boat", "Tiny Boat"], ["admiral", "Admiral Squeak"]],
  [["boo_hen", "Boo Hen"], ["bones", "Rattles"], ["spider", "Sir Dangle"], ["cauldron", "Bad Soup"], ["pumpkin", "Grumpkin"], ["hoo_door", "Hoo's There"]],
  [["mummy_ibis", "Mummy Ibis"], ["scarab", "Rollo"], ["cobra", "Sssid"], ["sphinx", "Hensphinx"], ["camel", "Gary"], ["pharaoh", "Pharaoh Nugget"]],
  [["muffin", "Muffin"], ["donut", "Loopy"], ["popcorn", "Poppy Corn"], ["dough", "Doughy"], ["layer_cake", "Big Cake"], ["chef", "Chef Peckish"]],
  [["wiseguy", "Wise Guy"], ["violin", "Not a Violin"], ["stool_pigeon", "Stool Pigeon"], ["al_dente", "Al Dente"], ["meatball", "Big Meatball"], ["don", "Don Pecorino"]],
  [["giggles", "Giggles"], ["twisty", "Twisty"], ["seal", "Sir Arf"], ["kaboomer", "Kaboomer"], ["pie_eyes", "Pie Eyes"], ["honkleberry", "Honkleberry"]],
  [["bellbat", "Bell Bat"], ["switcheroo", "Switcheroo"], ["cuckoo", "Cuckoo"], ["moth", "Auntie Moth"], ["snorer", "Snorey"], ["lord_doze", "Lord Doze"]],
  [["jabber", "Jabs"], ["southpaw", "Southpaw"], ["punchbag", "Mr. Punchbag"], ["lifter", "Dumb Bill"], ["ref_hen", "The Ref"], ["big_pecks", "Big Pecks"]],
  [["zorp", "Zorp"], ["space_cow", "Moonica"], ["beamer", "Beamer"], ["holly", "Holly Gram"], ["gulp", "Gulp"], ["overlord_omelet", "Overlord Omelet"]]
];
export const PAGE_PRIZE = 150; // fruit for a finished page
export const DOUBLE_PRIZE = 15; // fruit for a sticker you already have

// Now and then a beaten bird turns into one of these. The last one makes you giant.
export const MEAL_EVERY = 7; // knock-outs
export const MEALS = ["drumstick", "roast", "bucket", "hotdog"].map((model) => ({ model, color: "#ffb45f", worth: 3, meal: true }));
export const MEAL_WORDS = ["YUM!", "SECONDS!", "SO FULL...", "URGH...", "BUUURP!"];

// In the capsule machine. chance: how many of these are in it. daily: also in a daily run, where nobody may get ahead.
export const PRIZES = [
  { id: "revive", icon: "heart", name: "SECOND CHANCE!", note: "Get back in there", chance: 3 },
  { id: "fruit", icon: "fruit_cherry", name: "FRUIT!", note: "For your wardrobe", chance: 2, fruit: 50, daily: true },
  { id: "item", name: "NEW OUTFIT!", chance: 2, daily: true },
  { id: "sticker", chance: 2, daily: true },
  { id: "shape", icon: "hero_4", name: "HEAD START!", note: "Start your next run as a square", chance: 1, headStart: true },
  { id: "weapon", icon: "bolt", name: "HEAD START!", note: "Start your next run with thunder", chance: 1, headStart: true }
];
export const TOKEN_FRUIT = 25; // for a token you did not use

// Behind the doors: an upgrade for the rest of the run, up to `max` times.
// What each one does is in CombatSystem (look for perk("...")).
export const PERKS = [
  { id: "buddy", name: "BUDDY", hint: "shoots with you", model: "buddy", color: "#ffcf3f", max: 2 },
  { id: "zap", name: "ZAP", hint: "chain lightning", model: "bolt", color: "#ffe14a", max: 3 },
  { id: "boom", name: "WALL BOOM", hint: "bounce to clear spikes", model: "item_tnt", color: "#ff7a3c", max: 2 },
  { id: "tiny", name: "TINY", hint: "harder to hit", model: "hero_3", color: "#4ef2ff", max: 2, size: 0.62 },
  { id: "fruity", name: "JUICY", hint: "fruit counts extra", model: "fruit_cherry", color: "#ff5c8a", max: 2 },
  { id: "titan", name: "BIG TIME", hint: "giant: sooner, longer", model: "hero_8", color: "#c79bff", max: 3, size: 1.15 },
  { id: "golden", name: "GOLD RUSH", hint: "more gold coins", model: "coin", color: "#ffb81f", max: 3 },
  { id: "armor", name: "REGROW", hint: "your shield comes back", model: "shield", color: "#38d9ff", max: 3 },
  { id: "danger", name: "DANGER", hint: "more score, faster spikes", model: "skull", color: "#ff3b5c", max: 3 }
];

// Three at a time, in this order. stat: a counter in state.run. once: all in a single run.
// foe: counts how often you beat that enemy or boss instead.
export const GOALS = [
  { id: "ko1", icon: "bandit", text: "Knock out 60", stat: "kills", need: 60, fruit: 20 },
  { id: "coin1", icon: "coin", text: "Catch 5 gold coins", stat: "perfectFlips", need: 5, fruit: 20 },
  { id: "door1", icon: "bolt", text: "Fly through a door", stat: "doors", need: 1, fruit: 20 },
  { id: "smash1", icon: "hero_3", text: "Smash 10 birds: hold, let go", stat: "smashed", need: 10, fruit: 30 },
  { id: "boss1", icon: "rex_cluck", text: "Beat Rex-Cluck", stat: "bossesCracked", need: 1, once: true, fruit: 40 },
  { id: "giant1", icon: "hero_8", text: "Turn giant 3 times", stat: "giants", need: 3, fruit: 30 },
  { id: "strike1", icon: "trophy", text: "Bowl a strike", stat: "strikes", need: 1, fruit: 30 },
  { id: "bust1", icon: "bandit", text: "Bust the bandit", stat: "busted", need: 1, fruit: 40 },
  { id: "fruit1", icon: "fruit_cherry", text: "150 fruit in one run", stat: "fruit", need: 150, once: true, fruit: 40 },
  { id: "save1", icon: "heart", text: "Survive a last corner", stat: "rescues", need: 1, fruit: 40 },
  { id: "dizzy1", icon: "trophy", text: "Make a boss see stars", stat: "dizzied", need: 1, fruit: 50 },
  { id: "counter1", icon: "bolt", text: "Counter 5 spikes", stat: "counters", need: 5, fruit: 50 },
  { id: "upper1", icon: "big_pecks", text: "Do 5 uppercuts", stat: "uppercuts", need: 5, fruit: 50 },
  { id: "kick1", icon: "jabber", text: "Do 10 spin kicks", stat: "kicks", need: 10, fruit: 50 },
  { id: "boss2", icon: "dj_mirror", text: "Beat 2 worlds in one run", stat: "bossesCracked", need: 2, once: true, fruit: 60 },
  { id: "close1", icon: "flame", text: "40 close calls", stat: "grazes", need: 40, fruit: 50 },
  { id: "coin2", icon: "coin", text: "8 gold coins in one run", stat: "perfectFlips", need: 8, once: true, fruit: 60 },
  { id: "door2", icon: "bolt", text: "5 doors in one run", stat: "doors", need: 5, once: true, fruit: 60 },
  { id: "juggle1", icon: "clay_dodo", text: "Hit a flying bird 5 times", stat: "bestJuggle", need: 5, once: true, fruit: 60 },
  { id: "strike2", icon: "trophy", text: "3 strikes in one run", stat: "strikes", need: 3, once: true, fruit: 80 },
  { id: "boss3", icon: "mecha_rooster", text: "Beat 3 worlds in one run", stat: "bossesCracked", need: 3, once: true, fruit: 80 },
  { id: "soap1", icon: "soap", text: "Catch 12 bars of soap", foe: "soap", need: 12, fruit: 60 },
  { id: "admiral1", icon: "admiral", text: "Sink Admiral Squeak", foe: "admiral", need: 1, fruit: 80 },
  { id: "bones1", icon: "bones", text: "Rattle 12 skeletons", foe: "bones", need: 12, fruit: 60 },
  { id: "hoo1", icon: "hoo_door", text: "Get past Hoo's There", foe: "hoo_door", need: 1, fruit: 80 },
  { id: "scarab1", icon: "scarab", text: "Stop 12 rolling scarabs", foe: "scarab", need: 12, fruit: 60 },
  { id: "pharaoh1", icon: "pharaoh", text: "Beat Pharaoh Nugget", foe: "pharaoh", need: 1, fruit: 80 },
  { id: "dough1", icon: "dough", text: "Flatten 8 lumps of dough", foe: "dough", need: 8, fruit: 60 },
  { id: "chef1", icon: "chef", text: "Beat Chef Peckish", foe: "chef", need: 1, fruit: 80 },
  { id: "violin1", icon: "violin", text: "Shut up 10 violin cases", foe: "violin", need: 10, fruit: 60 },
  { id: "don1", icon: "don", text: "Beat Don Pecorino", foe: "don", need: 1, fruit: 80 },
  { id: "kaboom1", icon: "kaboomer", text: "Silence 8 cannons", foe: "kaboomer", need: 8, fruit: 60 },
  { id: "honk1", icon: "honkleberry", text: "Beat Honkleberry", foe: "honkleberry", need: 1, fruit: 80 },
  { id: "switch1", icon: "switcheroo", text: "Turn the room over 5 times", foe: "switcheroo", need: 5, fruit: 60 },
  { id: "doze1", icon: "lord_doze", text: "Wake Lord Doze", foe: "lord_doze", need: 1, fruit: 80 },
  { id: "bag1", icon: "punchbag", text: "Knock out 8 punching bags", foe: "punchbag", need: 8, fruit: 60 },
  { id: "pecks1", icon: "big_pecks", text: "Beat Big Pecks", foe: "big_pecks", need: 1, fruit: 80 },
  { id: "cow1", icon: "space_cow", text: "Bump 12 space cows", foe: "space_cow", need: 12, fruit: 60 },
  { id: "omelet1", icon: "overlord_omelet", text: "Beat Overlord Omelet", foe: "overlord_omelet", need: 1, fruit: 80 },
  { id: "bust2", icon: "bandit", text: "Bust 10 bandits", stat: "busted", need: 10, fruit: 90 },
  { id: "ko2", icon: "skull", text: "Knock out 2,000", stat: "kills", need: 2000, fruit: 100 },
  { id: "giant2", icon: "hero_8", text: "Giant 5 times in one run", stat: "giants", need: 5, once: true, fruit: 100 },
  { id: "boss4", icon: "perfect_circle", text: "Break the Circle", stat: "bossesCracked", need: 4, once: true, fruit: 150 },
  { id: "loop1", icon: "flame", text: "Reach round 2, world 2", stat: "bossesCracked", need: 5, once: true, fruit: 200 }
];

// Shoot a power star to step through these.
export const WEAPONS = [
  { id: "spread", name: "SPREAD!", color: "#ffcf3f", time: 9 },
  { id: "thunder", name: "THUNDER!", color: "#38d9ff", time: 8 },
  { id: "rocket", name: "ROCKETS!", color: "#ff5a3c", time: 9 },
  { id: "sonic", name: "SHOCKWAVE!", color: "#ff5fd2", time: 9 },
  { id: "boomerang", name: "BOOMERANG!", color: "#ffa12e", time: 10 },
  { id: "twin", name: "TWIN!", color: "#7dff8a", time: 11 }
];

// A weapon and its upgrade together make a combo. Works in either order.
export const COMBO_PRIZE = 40; // fruit
export const COMBOS = {
  spread: { perk: "buddy", name: "PARTY CANNON!", color: "#ff7ad9", time: 11 },
  thunder: { perk: "zap", name: "THUNDERSTORM!", color: "#9fe8ff", time: 10 },
  rocket: { perk: "boom", name: "BIG BANG!", color: "#ff5a3c", time: 11 },
  sonic: { perk: "titan", name: "EARTHQUAKE!", color: "#d08bff", time: 11 },
  boomerang: { perk: "golden", name: "MIDAS TOUCH!", color: "#ffd23f", time: 12 },
  twin: { perk: "tiny", name: "TWIN LASERS!", color: "#5ff0d0", time: 12 }
};
export function comboOf(weapon, perks) {
  const combo = COMBOS[weapon.id];
  return combo && perks[combo.perk] ? { ...weapon, ...combo } : null;
}

// Caught like an item, worn in the weapon slot. What each one does is in Costumes.js.
// tap: the Costumes method that replaces your shot.
export const COSTUMES = [
  { id: "commando", name: "COMMANDO!", hint: "YOUR GUN FIRES BY ITSELF", model: "pow_commando", color: "#ff4a3a", time: 9, head: "headband", held: "machine_gun" },
  { id: "samurai", name: "SAMURAI!", hint: "TAP TO DASH AND SLASH", model: "pow_samurai", color: "#7fdcff", time: 10, head: "kabuto", held: "katana", tap: "slash" },
  { id: "ninja", name: "NINJA!", hint: "KUNAI STICK, THEN BURST", model: "pow_ninja", color: "#a78bff", time: 10, head: "hood", held: "kunai", tap: "throwKunai" },
  { id: "chef", name: "CHEF!", hint: "BAT SPIKES BACK AS EGGS", model: "pow_chef", color: "#ffb51f", time: 11, head: "hat_chef", held: "frying_pan", tap: "swingPan" },
  { id: "cowboy", name: "COWBOY!", hint: "TAP TO CATCH, TAP TO THROW", model: "pow_cowboy", color: "#e39a4f", time: 12, head: "hat_cowboy", held: "revolver", tap: "lasso" },
  { id: "don", name: "THE DON!", hint: "MAKE THEM AN OFFER: A PIANO", model: "pow_don", color: "#b9a4ff", time: 12, head: "fedora", held: "violin_case", tap: "dropPiano" },
  { id: "grandma", name: "GRANDMA!", hint: "THE SLIPPER NEVER MISSES", model: "pow_grandma", color: "#ff8fc4", time: 11, head: "bun", held: "slipper", tap: "throwSlipper" },
  { id: "viking", name: "VIKING!", hint: "TAP TO LAUNCH A LONGSHIP", model: "pow_viking", color: "#ffb45f", time: 12, head: "helm", held: "axe", tap: "launchShip" },
  { id: "clown", name: "CLOWN!", hint: "PIE IS A WEAPON NOW", model: "pow_clown", color: "#ff6fae", time: 11, head: "wig", held: "pie", tap: "throwPies" },
  { id: "lucky", name: "LUCKY!", hint: "RAINBOWS TURN SPIKES INTO SNACKS", model: "pow_lucky", color: "#6fe08a", time: 12, head: "lucky_hat", held: "clover4", tap: "castRainbow" },
  { id: "monkey", name: "MONKEY!", hint: "MIND THE BANANA PEEL", model: "pow_monkey", color: "#ffd92e", time: 11, head: "ears", held: "banana", tap: "throwBananas" }
];

export const DAILY_TWISTS = [
  { id: "turbo", name: "TURBO", speed: 1.22 },
  { id: "gold", name: "GOLD RUSH", gold: 3 },
  { id: "fruit", name: "FRUIT PARTY", fruit: 1.8 },
  { id: "giants", name: "BIG BIRDS", size: 1.35 },
  { id: "stars", name: "STAR SHOWER", stars: true }
];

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
// Shape tiers (each pip = 1 hit of Shape Armor)
// ---------------------------------------------------------------------------
export const SHAPE_TIERS = [
  { name: "LAST CORNER", blast: "SPARKS!", sides: 1, killsToNext: 8, color: "#ff5c77" },
  { name: "TRIANGLE", blast: "DARTS!", sides: 3, killsToNext: 20, color: "#4ef2ff" },
  { name: "SQUARE", blast: "BIG BLOCKS!", sides: 4, killsToNext: 32, color: "#52ff9c" },
  { name: "PENTAGON", blast: "SHOCKWAVE!", sides: 5, killsToNext: 44, color: "#ffe047" },
  { name: "HEXAGON", blast: "BUZZSAWS!", sides: 6, killsToNext: 58, color: "#b678ff" },
  { name: "STAR", blast: "STARFALL!", sides: 8, killsToNext: 99, color: "#ffffff" }
];

// ---------------------------------------------------------------------------
// Era data — THE authoritative era-data source. Both the EncounterSystem /
// renderer / share card and the EvilGenius director import it from here.
// The id says which world it is, not how far you are: that is the director's stage.
// ---------------------------------------------------------------------------
export const STAGES = 4; // worlds in a run
export const ERAS = [
  {
    id: 0,
    name: "STONE AGE CLAY",
    flock: { walker: "clay_dodo", flyer: "ptero", core: "ptero" },
    bossType: "rex_cluck",
    bossName: "REX-CLUCK",
    accent: "#f4a261",
    bpm: 108
  },
  {
    id: 1,
    name: "DISCO FEVER",
    flock: { walker: "disco_bot", flyer: "disco_bot", core: "mirror_ball" },
    bossType: "dj_mirror",
    bossName: "DJ MIRROR-DOOM",
    accent: "#38f9ff",
    bpm: 122
  },
  {
    id: 2,
    name: "POULTRY CLAUS",
    flock: { walker: "santa_chicken", flyer: "santa_chicken", core: "ginger_tank" },
    bossType: "mecha_rooster",
    bossName: "MECHA-SANTA ROOSTER",
    accent: "#ff4d6d",
    bpm: 132
  },
  {
    id: 3,
    name: "CARTRIDGE MELTDOWN",
    bossType: "perfect_circle",
    bossName: "THE PERFECT CIRCLE",
    accent: "#ffe600",
    bpm: 144
  },
  {
    id: 4,
    name: "BATH TIME",
    flock: { walker: "squeaky", flyer: "squeaky", core: "soap" },
    bossType: "admiral",
    bossName: "ADMIRAL SQUEAK",
    accent: "#35c4e8",
    bpm: 128
  },
  {
    id: 5,
    name: "SPOOKY ROOST",
    flock: { walker: "boo_hen", flyer: "bat", core: "cauldron" },
    bossType: "hoo_door",
    bossName: "HOO'S THERE",
    accent: "#7dff6a",
    bpm: 134
  },
  {
    id: 6,
    name: "VALLEY OF THE WINGS",
    flock: { walker: "mummy_ibis", flyer: "mummy_ibis", core: "scarab" },
    bossType: "pharaoh",
    bossName: "PHARAOH NUGGET",
    accent: "#ffc23a",
    bpm: 122
  },
  {
    id: 7,
    name: "BAD BAKERY",
    flock: { walker: "muffin", flyer: "muffin", core: "donut" },
    bossType: "chef",
    bossName: "CHEF PECKISH",
    accent: "#ff8fc0",
    bpm: 150
  },
  {
    id: 8,
    name: "FOWL PLAY",
    flock: { walker: "wiseguy", flyer: "wiseguy", core: "meatball" },
    bossType: "don",
    bossName: "DON PECORINO",
    accent: "#f0506a",
    bpm: 116
  },
  {
    id: 9,
    name: "THE BIG FLOP",
    flock: { walker: "giggles", flyer: "giggles", core: "seal" },
    bossType: "honkleberry",
    bossName: "HONKLEBERRY",
    accent: "#ff4f6a",
    bpm: 140
  },
  {
    id: 10,
    name: "THE WRONG WAY UP",
    flock: { walker: "bellbat", flyer: "bellbat", core: "cuckoo" },
    bossType: "lord_doze",
    bossName: "LORD DOZE",
    accent: "#a58bff",
    bpm: 120
  },
  {
    id: 11,
    name: "PECKING ORDER",
    flock: { walker: "jabber", flyer: "jabber", core: "punchbag" },
    bossType: "big_pecks",
    bossName: "BIG PECKS",
    accent: "#ff5a4a",
    bpm: 132
  },
  {
    id: 12,
    name: "FRYING SAUCERS",
    flock: { walker: "zorp", flyer: "zorp", core: "space_cow" },
    bossType: "overlord_omelet",
    bossName: "OVERLORD OMELET",
    accent: "#8dff6a",
    bpm: 126
  }
];

// ---------------------------------------------------------------------------
// Shared pure helpers (used by CombatSystem, EncounterSystem and Renderer)
// ---------------------------------------------------------------------------

/** Enemies are unhittable while warping in or loitering in the despawn zone. */
export function isEnemyVulnerable(e) {
  if (e.stage === "ENTER") return false;
  if (e.x > GAME_W - 44) return false;
  if (e.y > BOTTOM_BOUND + e.r) return false; // under the floor
  return true;
}

/** The TWIN weapon's copy: always as far from the bottom as the ship is from the top. */
export const mirrorY = (y) => TOP_BOUND + BOTTOM_BOUND - y;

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

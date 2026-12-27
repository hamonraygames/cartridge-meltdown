// Everything the hero can wear. Looks only: nothing in the game rules may read this.
// season: can only be won in the holidays.
// need: [what to count, how many]. The id is also the name of the model and the icon.
export const SLOTS = [
  { id: "body", name: "CHARACTERS", icon: "toast" },
  { id: "hat", name: "HATS", icon: "hat_top" },
  { id: "hair", name: "HAIR", icon: "hair_swirl" },
  { id: "eyes", name: "GLASSES", icon: "eyes_stars" },
  { id: "wear", name: "CLOTHES", icon: "wear_scarf" },
  { id: "trail", name: "TRAILS", icon: "trail_hearts" },
  { id: "pal", name: "PALS", icon: "pal_balloon" }
];

const slot = (name, items) => items.map((item) => ({ slot: name, icon: item.id, ...item }));

export const ITEMS = [
  // voice: semitones up or down. crumbs and hurt: what flies off and how it sounds when hit.
  ...slot("body", [
    { id: "toast", name: "TOASTY", need: ["runs", 5], voice: 3, crumbs: "#d99a4f", hurt: "crunch" },
    { id: "dice", name: "LUCKY", need: ["strikes", 5], voice: 7, crumbs: "#7a3fe0", hurt: "clack" },
    { id: "cactus", name: "PRICKLES", need: ["fruit", 1000], voice: -2, crumbs: "#3fae5a", hurt: "squish" },
    { id: "gloomy", name: "GLOOMY", need: ["grazes", 120], voice: -6, crumbs: "#bcd2f2", hurt: "splash" },
    { id: "washer", name: "SPINNY", need: ["goals", 12], voice: -9, crumbs: "#e6fbff", hurt: "splash", rare: true },
    { id: "teapot", name: "WHISTLE", need: ["stickers", 16], voice: 10, crumbs: "#8fd0ff", hurt: "clink", rare: true },
    { id: "robot", name: "BOLTS", need: ["mecha_rooster", 1], voice: -4, crumbs: "#cfd9ea", hurt: "beep", rare: true },
    { id: "mummy", name: "WRAPPED BRICK", need: ["pharaoh", 1], voice: -12, crumbs: "#d9603a", hurt: "clack", rare: true },
    { id: "king", name: "GREAT KING", need: ["pow_king", 4], voice: -8, crumbs: "#ffc93a", hurt: "clink", rare: true },
    { id: "sandwich", name: "HAM ON RYE", need: ["perfect_circle", 1], voice: 0, crumbs: "#4fc244", hurt: "squish", rare: true }
  ]),
  ...slot("hat", [
    { id: "hat_party", name: "PARTY HAT", need: ["fruit", 60] },
    { id: "hat_propeller", name: "PROPELLER", need: ["fruit", 200] },
    { id: "hat_chef", name: "CHEF HAT", need: ["fruit", 450] },
    { id: "hat_viking", name: "HORNS", need: ["fruit", 800] },
    { id: "hat_top", name: "TOP HAT", need: ["fruit", 1300] },
    { id: "hat_wizard", name: "WIZARD HAT", need: ["fruit", 2000] },
    { id: "hat_crown", name: "CROWN", need: ["fruit", 3000] },
    { id: "hat_cowboy", name: "COWBOY HAT", need: ["fruit", 4200] },
    { id: "hat_cake", name: "CAKE", need: ["fruit", 5600] },
    { id: "hat_halo", name: "HALO", need: ["fruit", 7500], rare: true },
    { id: "hat_shell", name: "EGGSHELL", need: ["rex_cluck", 1] },
    { id: "hat_disco", name: "DISCO BALL", need: ["dj_mirror", 1] },
    { id: "hat_boat", name: "PAPER BOAT", need: ["admiral", 1] },
    { id: "hat_shapoo", name: "KOLAH SHAPOO", need: ["pow_luti", 1] },
    { id: "hat_merlon", name: "PALACE CROWN", need: ["pow_king", 1] },
    { id: "hat_felt", name: "FELT CAP", need: ["pow_carpet", 1] },
    { id: "hat_doll", name: "HALF A DOLL", need: ["pow_dolls", 1] },
    { id: "hat_fringe", name: "PARTY FRINGES", need: ["pow_pinata", 1] },
    { id: "hat_marigold", name: "MARIGOLDS", need: ["pow_dhol", 1] },
    { id: "hat_lantern", name: "LANTERN HAT", need: ["pow_dragon", 1] }
  ]),
  // lift: how much higher a hat sits on it
  ...slot("hair", [
    { id: "hair_sprout", name: "SPROUT", need: ["runs", 2], lift: 0.12 },
    { id: "hair_bowl", name: "BOWL CUT", need: ["fruit", 320], lift: 0.3 },
    { id: "hair_pigtails", name: "PIGTAILS", need: ["doors", 8], lift: 0.12 },
    { id: "hair_spikes", name: "SPIKES", need: ["giants", 10], lift: 0.75 },
    { id: "hair_waves", name: "SEA WAVES", need: ["soap", 10], lift: 0.2 },
    { id: "hair_nest", name: "BIRD NEST", need: ["ptero", 40], lift: 0.3 },
    { id: "hair_curls", name: "BIG CURLS", need: ["capsule", 1], lift: 0.8 },
    { id: "hair_swirl", name: "SOFT SERVE", need: ["chef", 1], lift: 0.8 },
    { id: "hair_rollers", name: "ROLLERS", need: ["nap", 1], lift: 0.4 },
    { id: "hair_onehair", name: "ONE HAIR", need: ["dizzy", 10], lift: 0.1, rare: true },
    { id: "hair_tree", name: "FIR TREE", need: ["presents", 1], lift: 1.1, season: true }
  ]),
  ...slot("eyes", [
    { id: "eyes_specs", name: "BIG SPECS", need: ["runs", 1] },
    { id: "eyes_moustache", name: "MOUSTACHE", need: ["fruit", 130] },
    { id: "eyes_lashes", name: "LASHES", need: ["perfectFlips", 15] },
    { id: "eyes_hearts", name: "HEART SHADES", need: ["rescues", 3] },
    { id: "eyes_patch", name: "EYE PATCH", need: ["busted", 4] },
    { id: "eyes_goggles", name: "SNOW GOGGLES", need: ["penguin", 12] },
    { id: "eyes_paper", name: "PAPER SPECS", need: ["glitch", 15] },
    { id: "eyes_stars", name: "STAR SHADES", need: ["dj_mirror", 2] },
    { id: "eyes_snorkel", name: "SNORKEL", need: ["squeaky", 30] },
    { id: "eyes_monocle", name: "MONOCLE", need: ["words", 2] },
    { id: "eyes_googly", name: "GOOGLY EYES", need: ["capsule", 1] },
    { id: "eyes_luti", name: "GRAND MOUSTACHE", need: ["pow_luti", 3] },
    { id: "eyes_beard", name: "ROYAL BEARD", need: ["pow_king", 2] },
    { id: "eyes_cucumber", name: "SPA DAY", need: ["runs", 40], rare: true }
  ]),
  // fit: "belt" is stretched around the waist, "chest" keeps its size, "back" hangs behind, "shape" has a model per shape
  ...slot("wear", [
    { id: "wear_bowtie", name: "BOW TIE", need: ["runs", 3], fit: "chest" },
    { id: "wear_pyjamas", name: "PYJAMAS", need: ["kills", 200], fit: "shape", icon: "wear_pyjamas_6" },
    { id: "wear_cape", name: "CAPE", need: ["giants", 4], fit: "back" },
    { id: "wear_dots", name: "POLKA DOTS", need: ["fruit", 620], fit: "shape", icon: "wear_dots_6" },
    { id: "wear_scarf", name: "SCARF", need: ["santa_chicken", 25], fit: "belt" },
    { id: "wear_pants", name: "DUNGAREES", need: ["doors", 16], fit: "shape", icon: "wear_pants_6" },
    { id: "wear_raincoat", name: "RAINCOAT", need: ["grazes", 60], fit: "shape", icon: "wear_raincoat_6" },
    { id: "wear_swimring", name: "SWIM RING", need: ["soap", 20], fit: "belt" },
    { id: "wear_box", name: "MOVING BOX", need: ["hoo_door", 1], fit: "belt" },
    { id: "wear_tutu", name: "TUTU", need: ["capsule", 1], fit: "belt" },
    { id: "wear_dastmal", name: "SHOULDER CLOTH", need: ["pow_luti", 2], fit: "chest" },
    { id: "wear_garland", name: "FLOWER GARLAND", need: ["pow_dhol", 2], fit: "chest" },
    { id: "wear_medal", name: "GOLD MEDAL", need: ["daily", 7], fit: "chest", rare: true },
    { id: "wear_lights", name: "FAIRY LIGHTS", need: ["sleighs", 3], fit: "belt", season: true }
  ]),
  ...slot("trail", [
    { id: "trail_bubbles", name: "BUBBLES", need: ["kills", 60], color: "#8fe4ff" },
    { id: "trail_stars", name: "STARS", need: ["perfectFlips", 30], color: "#ffd23f" },
    { id: "trail_hearts", name: "HEARTS", need: ["runs", 12], color: "#ff8fd0" },
    { id: "trail_crumbs", name: "CRUMBS", need: ["muffin", 25], color: "#ffbf6a" },
    { id: "trail_notes", name: "MUSIC", need: ["disco_bot", 40], color: "#a58cff" },
    { id: "trail_flowers", name: "DAISIES", need: ["fruit", 1600], color: "#fff0b0" },
    { id: "trail_pixels", name: "PIXELS", need: ["capsule", 1], color: "#5ff0d0" },
    { id: "trail_confetti", name: "CONFETTI", need: ["goals", 8], color: "#ffe14a" },
    { id: "trail_lotus", name: "LOTUS", need: ["item_simorgh", 1], color: "#ffb3d4" },
    { id: "trail_snow", name: "SNOW", need: ["sneeze", 1], color: "#d8f4ff" },
    { id: "trail_canes", name: "PEPPERMINTS", need: ["presents", 5], color: "#ff8f9f", season: true }
  ]),
  // at: beside the hero, in hero sizes. string: tied to the hero. held: put away while a costume needs the hands
  ...slot("pal", [
    { id: "pal_rock", name: "PET ROCK", need: ["runs", 4], at: [-2.3, 0.85], string: true },
    { id: "pal_balloon", name: "BALLOON", need: ["stickers", 5], at: [-1.75, -1.7], string: true },
    { id: "pal_kite", name: "KITE", need: ["daily", 2], at: [-2.5, -1.25], string: true },
    { id: "pal_umbrella", name: "UMBRELLA", need: ["grazes", 30], at: [-1.6, -0.6], held: true },
    { id: "pal_sock", name: "SOCKY", need: ["rescues", 8], at: [-1.3, 0.75], held: true },
    { id: "pal_plane", name: "PAPER PLANE", need: ["doors", 30], at: [-2.2, -0.8] },
    { id: "pal_lolly", name: "LOLLIPOP", need: ["pages", 1], at: [-1.35, 0.6], held: true },
    { id: "pal_yoyo", name: "YO-YO", need: ["capsule", 1], at: [0.1, 1.7], string: true },
    { id: "pal_fishbowl", name: "FLYING FISH", need: ["admiral", 2], at: [-2.1, -0.6], rare: true },
    { id: "pal_tea", name: "GLASS OF TEA", need: ["pow_carpet", 2], at: [-1.9, 0.5] },
    { id: "pal_dolls", name: "DOLL FAMILY", need: ["pow_dolls", 2], at: [-2.1, 0.6] },
    { id: "pinata", name: "PIÑATA PAL", need: ["pow_pinata", 2], at: [-2.1, -0.7], string: true },
    { id: "pal_lantern", name: "RED LANTERN", need: ["pow_dragon", 2], at: [-2, -0.9], string: true },
    { id: "pal_snail", name: "TURBO SNAIL", need: ["tortoise", 1], at: [-2.2, 0.9], string: true, rare: true }
  ])
];

export const itemById = (id) => ITEMS.find((item) => item.id === id);

// What the needs above count, with an icon and a few words. Anything else is an enemy or boss to beat.
export const NEEDS = {
  fruit: ["fruit_cherry", "Fruit"],
  runs: ["hero_4", "Play"],
  kills: ["skull", "Knock-outs"],
  perfectFlips: ["coin", "Gold coins flipped"],
  doors: ["bolt", "Doors"],
  giants: ["hero_8", "Turn giant"],
  strikes: ["trophy", "Strikes"],
  busted: ["bandit", "Bandits busted"],
  grazes: ["flame", "Close calls"],
  rescues: ["heart", "Last corners survived"],
  words: ["letter_s", "Spell S-H-A-P-E"],
  goals: ["trophy", "Goals"],
  stickers: ["capsule", "Stickers"],
  pages: ["capsule", "Full album pages"],
  daily: ["clock", "Daily runs"],
  presents: ["present", "December presents"],
  sleighs: ["present", "Empty the December sleigh"],
  pow_luti: ["pow_luti", "Catch it"],
  pow_king: ["pow_king", "Catch it"],
  pow_carpet: ["pow_carpet", "Catch it"],
  pow_dolls: ["pow_dolls", "Catch it"],
  pow_pinata: ["pow_pinata", "Catch it"],
  pow_dhol: ["pow_dhol", "Catch it"],
  pow_dragon: ["pow_dragon", "Catch it"],
  item_simorgh: ["item_simorgh", "Catch it"],
  capsule: ["capsule", "In the capsule machine"],
  dizzy: [null, "Too many taps..."],
  nap: [null, "Zzz..."],
  sneeze: [null, "Achoo!"],
  tortoise: [null, "Slow and golden..."]
};

// Counters of a run that add up over a lifetime.
export const RUN_COUNTS = ["kills", "perfectFlips", "doors", "giants", "strikes", "busted", "grazes", "rescues", "words"];

/** What the hero has on: the saved outfit, plus the item being tried on. */
export function outfitOf({ meta, ui, phase }) {
  const trying = ui.panel === "wardrobe" ? ui.fitting.locked : phase === "GAMEOVER" && ui.newItems[0];
  const outfit = meta?.data.outfit || {};
  return trying ? { ...outfit, [trying.slot]: trying.id } : outfit;
}

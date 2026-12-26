// Everything the hero can wear. Looks only: nothing in the game rules may read this.
// need: [what to count, how many]. The id is also the name of the model and the icon.
export const SLOTS = [
  { id: "hat", name: "HATS", icon: "hat_top" }
];

const slot = (name, items) => items.map((item) => ({ slot: name, ...item }));

export const ITEMS = [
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
    { id: "hat_halo", name: "HALO", need: ["fruit", 7500], rare: true }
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
  capsule: ["capsule", "In the capsule machine"],
  dizzy: [null, "Too many taps..."],
  nap: [null, "Zzz..."],
  sneeze: [null, "Achoo!"],
  tortoise: [null, "Slow and golden..."]
};

// Counters of a run that add up over a lifetime.
export const RUN_COUNTS = ["kills", "perfectFlips", "doors", "giants", "strikes", "busted", "grazes", "rescues", "words"];

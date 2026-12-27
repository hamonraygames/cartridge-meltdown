// Things from around the world. What is from where you are comes first and more often, but everyone can meet everything.
// The daily run has none of this. The place is only guessed on your own device: nothing is asked, sent or saved.
import { COSTUMES } from "./config.js";
import { pickLanguage } from "./i18n.js";

// face: worn over the hero's own. tap: a method of systems/Regional.js.
export const REGIONS = [
  {
    countries: "IR AF TJ", zones: /Tehran|Kabul|Dushanbe/,
    costumes: [
      { id: "luti", name: "YAZDI CLOTH!", hint: "CRACK IT LIKE A WHIP", model: "pow_luti", color: "#e8657a", time: 12, head: "hat_shapoo", held: "dastmal", face: "eyes_luti", tap: "crackCloth" },
      { id: "king", name: "GREAT KING!", hint: "RAISE A PALACE UNDER THEM", model: "pow_king", color: "#ffc93a", time: 12, head: "hat_merlon", held: "lotus_held", face: "eyes_beard", tap: "raiseColumn" },
      { id: "carpet", name: "FLYING CARPET!", hint: "ROLL IT OUT, THEN PULL", model: "pow_carpet", color: "#ff8a5a", time: 13, head: "hat_felt", held: "rug_roll", tap: "rollOrPull" }
    ],
    items: [
      { id: "simorgh", name: "SIMORGH!", model: "item_simorgh", color: "#ffb03a" },
      { id: "tahdig", name: "TAHDIG!", model: "item_tahdig", color: "#ffb52e", time: 13 }
    ],
    snack: { model: "fruit_pomegranate", color: "#e8234a", worth: 2, seeds: { model: "fruit_aril", color: "#ff2f55" } }
  },
  {
    countries: "RU BY KZ KG", zones: /Moscow|Minsk|Almaty|Bishkek|Yekaterinburg|Novosibirsk|Samara|Omsk|Krasnoyarsk|Irkutsk|Vladivostok/,
    costumes: [{ id: "dolls", name: "NESTING DOLLS!", hint: "THERE IS ANOTHER ONE INSIDE", model: "pow_dolls", color: "#ff5a5f", time: 12, head: "hat_doll", held: "doll", tap: "throwDoll" }],
    snack: { model: "snack_sushka", color: "#e39a3f", worth: 5 }
  },
  {
    countries: "MX AR CO PE CL EC GT CU BO DO HN PY SV NI CR PA UY VE PR BR ES", zones: /Mexico|Argentina|Buenos_Aires|Bogota|Lima|Santiago|Guayaquil|Guatemala|Havana|La_Paz|Santo_Domingo|Asuncion|Montevideo|Caracas|Panama|Costa_Rica|Sao_Paulo|Bahia|Madrid/,
    costumes: [{ id: "pinata", name: "PIÑATA!", hint: "HANG IT, THEN WHACK IT", model: "pow_pinata", color: "#ff4f9a", time: 13, head: "hat_fringe", held: "party_stick", tap: "whackPinata" }],
    snack: { model: "snack_churro", color: "#e39a4f", worth: 5 }
  },
  {
    countries: "IN PK BD NP LK", zones: /Kolkata|Calcutta|Karachi|Dhaka|Kathmandu|Colombo/,
    costumes: [{ id: "dhol", name: "DHOL!", hint: "DANCE, DANCE, DANCE, DROP", model: "pow_dhol", color: "#ff9a1f", time: 12, head: "hat_marigold", held: "dhol", tap: "drum" }],
    snack: { model: "fruit_mango", color: "#ffb01f", worth: 5 }
  },
  {
    countries: "CN SG MY TW HK MO", zones: /Shanghai|Urumqi|Singapore|Kuala_Lumpur|Taipei|Hong_Kong|Macau/,
    costumes: [{ id: "dragon", name: "PAPER DRAGON!", hint: "IT EATS SPIKES AND GROWS", model: "pow_dragon", color: "#ff4a4a", time: 13, head: "hat_lantern", held: "pearl", tap: "callDragon" }],
    snack: { model: "fruit_lychee", color: "#e8506a", worth: 5 }
  },
  { countries: "JP", zones: /Tokyo/, costumes: ["samurai", "ninja"] },
  { countries: "US CA", zones: /New_York|Chicago|Denver|Los_Angeles|Phoenix|Toronto|Vancouver/, costumes: ["cowboy"] },
  { countries: "NO SE DK FI IS", zones: /Oslo|Stockholm|Copenhagen|Helsinki|Reykjavik/, costumes: ["viking"] },
  { countries: "FR BE IT CH", zones: /Paris|Brussels|Rome|Zurich/, costumes: ["chef"] },
  { countries: "IE GB", zones: /Dublin|London/, costumes: ["lucky"] }
];
for (const region of REGIONS) region.costumes = region.costumes.map((c) => COSTUMES.find(({ id }) => id === c) || c);

export const MODELS = {}; // loading: true until the models of the regions are here

function countryOf(tag) {
  try {
    return new Intl.Locale(tag).maximize().region;
  } catch (_) {
    return null;
  }
}

/** Where you probably are: the country your device is set to, else your language, else its clock. Can be nowhere we know. */
export function homeRegion(language) {
  const tag = globalThis.navigator?.language || "";
  const zone = Intl.DateTimeFormat().resolvedOptions().timeZone || "";
  const at = (country) => REGIONS.find((r) => country && r.countries.includes(country));
  const said = tag !== "en-US" && /-[A-Z]{2}$/.test(tag) && at(countryOf(tag)); // half the world's devices say en-US
  return said || (language && language !== "en" && at(countryOf(language))) || REGIONS.find((r) => r.zones.test(zone)) || null;
}

/** One of the regional "costumes", "items" or "snack": mostly from home, and mostly what you never had. */
export function pickRegional(what, meta, random) {
  const home = homeRegion(pickLanguage(meta.data.lang));
  const from = (regions) => regions.flatMap((r) => r[what] || []);
  const unseen = (list) => list.filter((k) => !meta.have(k.model));
  const mine = home ? from([home]) : [];
  const all = from(REGIONS);
  const dice = random();
  const list = [dice < 0.65 ? unseen(mine) : [], dice < 0.4 ? mine : [], dice < 0.9 ? unseen(all) : [], all].find((l) => l.length);
  return list[Math.floor(random() * list.length)];
}

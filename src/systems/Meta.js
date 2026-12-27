// Everything that outlives a run: lifetime fruit, the wardrobe, the daily run and settings.
import { HOLIDAY, GOALS, STICKERS, DAILY_TWISTS } from "../config.js";
import { ITEMS, NEEDS, RUN_COUNTS } from "../wardrobe.js";

const KEY = "lastCorner_meta";
const DAY = 864e5;
const NEW = 1, SEEN = 2; // in data.got, for each item you own

// The player's own calendar date, so no server is needed.
export function today(d = new Date()) {
  return Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / DAY);
}

export class Meta {
  constructor() {
    this.data = { fruit: 0, outfit: {}, got: {}, counts: {}, daily: {}, goals: {}, stickers: {}, combos: {}, worlds: {}, headStart: {}, muted: false, music: 1, sound: 1, buzz: true, shake: true };
    try {
      Object.assign(this.data, JSON.parse(localStorage.getItem(KEY) || "{}"));
    } catch (_) {
      /* start fresh */
    }
    this.keepOldHat();
  }

  // Saves from before the wardrobe know one hat, bought with fruit.
  keepOldHat() {
    const { data } = this;
    if (data.hat === undefined) return;
    if (data.hat) data.outfit.hat = data.hat;
    for (const item of ITEMS) if (item.slot === "hat" && this.earned(item)) data.got[item.id] = SEEN;
    delete data.hat;
    this.save();
  }

  save() {
    try {
      localStorage.setItem(KEY, JSON.stringify(this.data));
    } catch (_) {
      /* storage is blocked: progress lasts for this visit */
    }
  }

  // How many of something you have, over all runs.
  have(what) {
    const { fruit, goals, stickers, daily, counts } = this.data;
    if (what === "fruit") return fruit;
    if (what === "goals") return GOALS.filter((g) => goals[g.id] >= g.need).length;
    if (what === "stickers") return this.stickerCount;
    if (what === "pages") return STICKERS.filter((page) => page.every(([id]) => stickers[id])).length;
    if (what === "daily") return Object.keys(daily).length;
    return counts[what] || 0;
  }

  count(what, n = 1) {
    this.data.counts[what] = this.have(what) + n;
    this.save();
  }

  // Adds what a run brought since it was last settled.
  countRun(run) {
    const { settled } = run;
    if (!settled.runTime && run.runTime > 10) this.count("runs");
    for (const stat of RUN_COUNTS) this.count(stat, run[stat] - (settled[stat] || 0));
    for (const [foe, n] of Object.entries(run.beaten)) this.count(foe, n - (settled.beaten?.[foe] || 0));
  }

  // A capsule machine item is counted under its own name.
  progress({ id, need: [what, need] }) {
    return { now: Math.min(need, this.have(what === "capsule" ? id : what)), need };
  }

  earned(item) {
    const { now, need } = this.progress(item);
    return now >= need;
  }

  // Hands out what was earned since the last time.
  collect() {
    const won = ITEMS.filter((item) => !this.data.got[item.id] && this.earned(item));
    for (const { id } of won) this.data.got[id] = NEW;
    if (won.length) this.save();
    return won;
  }

  wear(slot, id) {
    this.data.outfit[slot] = id;
    this.save();
  }

  isNew(item) {
    return this.data.got[item.id] === NEW;
  }

  see(items) {
    for (const item of items) if (this.isNew(item)) this.data.got[item.id] = SEEN;
    this.save();
  }

  // The locked item you are closest to. Secrets and machine prizes stay a surprise.
  get nextItem() {
    const share = (item) => { const { now, need } = this.progress(item); return now / need; };
    return ITEMS.filter((item) => !this.data.got[item.id] && NEEDS[item.need[0]]?.[0] !== null && item.need[0] !== "capsule" && (HOLIDAY || !item.season))
      .sort((a, b) => share(b) - share(a))[0] || null;
  }

  // The three goals to chase now, and how far a run has brought them.
  goals(run) {
    const saved = this.data.goals;
    return GOALS.filter((g) => !(saved[g.id] >= g.need)).slice(0, 3).map((goal) => {
      const before = saved[goal.id] || 0;
      const count = (r) => (goal.foe ? r.beaten?.[goal.foe] : r[goal.stat]) || 0;
      const got = count(run);
      const now = Math.min(goal.need, goal.once ? Math.max(before, got) : before + got - count(run.settled));
      return { goal, now, done: now >= goal.need };
    });
  }

  saveGoals(goals) {
    for (const { goal, now } of goals) this.data.goals[goal.id] = now;
  }

  // Counts how often you went to each world, so the doors can offer you new ones.
  visit(id) {
    this.data.worlds[id] = (this.data.worlds[id] || 0) + 1;
    this.save();
  }

  // A sticker for this world, or for its boss. Mostly one you do not have yet.
  drawSticker(world, fromBoss) {
    const page = STICKERS[world];
    const boss = page.length - 1;
    const ids = page.slice(0, boss).map(([id]) => id);
    const missing = ids.filter((id) => !this.data.stickers[id]);
    const from = missing.length && Math.random() < 0.7 ? missing : ids;
    const id = fromBoss ? page[boss][0] : from[Math.floor(Math.random() * from.length)];
    const fresh = !this.data.stickers[id];
    this.data.stickers[id] = (this.data.stickers[id] || 0) + 1;
    this.save();
    return { id, name: page.find((s) => s[0] === id)[1], fresh, pageDone: fresh && page.every(([s]) => this.data.stickers[s]) };
  }

  get stickerCount() {
    return Object.keys(this.data.stickers).length;
  }

  get twist() {
    return DAILY_TWISTS[today() % DAILY_TWISTS.length];
  }

  recordDaily(score, day) {
    const best = this.data.daily[day] || 0;
    this.data.daily[day] = Math.max(best, Math.floor(score));
    this.save();
    return score > best;
  }

  // A day that has not been played yet does not break the streak.
  get streak() {
    const { daily } = this.data;
    let day = daily[today()] ? today() : today() - 1;
    let n = 0;
    while (daily[day--]) n++;
    return n;
  }
}

// Everything that outlives a run: lifetime fruit, hats, the daily run and settings.
import { HATS, GOALS, STICKERS, DAILY_TWISTS } from "../config.js";

const KEY = "lastCorner_meta";
const DAY = 864e5;

// The player's own calendar date, so no server is needed.
export function today(d = new Date()) {
  return Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / DAY);
}

export class Meta {
  constructor() {
    this.data = { fruit: 0, hat: null, daily: {}, goals: {}, stickers: {}, combos: {}, worlds: {}, headStart: {}, muted: false, music: 1, sound: 1, buzz: true, shake: true };
    try {
      Object.assign(this.data, JSON.parse(localStorage.getItem(KEY) || "{}"));
    } catch (_) {
      /* start fresh */
    }
  }

  save() {
    try {
      localStorage.setItem(KEY, JSON.stringify(this.data));
    } catch (_) {
      /* storage is blocked: progress lasts for this visit */
    }
  }

  // Banks a run's fruit and wears the best hat it unlocked. Returns that hat, or null.
  bank(fruit) {
    const before = this.data.fruit;
    this.data.fruit += fruit;
    const won = HATS.filter((h) => h.fruit > before && h.fruit <= this.data.fruit).pop() || null;
    if (won) this.data.hat = won.id;
    this.save();
    return won;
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

  get nextHat() {
    return HATS.find((h) => h.fruit > this.data.fruit) || null;
  }

  // none -> each unlocked hat -> none
  cycleHat() {
    const ids = [null, ...HATS.filter((h) => h.fruit <= this.data.fruit).map((h) => h.id)];
    this.data.hat = ids[(ids.indexOf(this.data.hat) + 1) % ids.length];
    this.save();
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

// The power-ups from around the world, see regions.js. What stays on screen for a while is in player.props:
// { kind, age, ... }. The method with the name of its kind moves it, and returns false when it is over.
import { GAME_W, GAME_H, TOP_BOUND, BOTTOM_BOUND } from "../config.js";
import { DOOR_SPLIT } from "./PickupSystem.js";

const CLOTH = { reach: 390, big: 560, wide: 0.5, time: 0.2 };
const COLUMN = { half: 42, reach: 92, rise: 0.13, time: 0.62 };
const COLUMN_WORDS = ["BUILT TO LAST!", "MIND THE BULLS!", "ROOM WITH A VIEW!"];
const RUG = { half: 58, speed: 2600, time: 3.5 };
const RUG_WORDS = ["MIND THE RUG!", "WHOOPS!", "NICE TRIP!"];
const PINATA = { near: 125, burst: 240, hits: 4 };
const DROP = 240;
const DRAGON = { calm: 430, fast: 950, turn: 14, mouth: 48, link: 25, parts: 5, most: 13 };
const SIMORGH = { speed: 760, half: 120 };
const BITES = 3;
// A guest and you at the door. x: how far the doors have come.
const MANNERS = [[840, "AFTER YOU!"], [690, "NO, AFTER YOU!", true], [540, "I INSIST!"], [400, "I INSIST MORE!", true]];

export class Regional {
  constructor(ctx) {
    this.ctx = ctx;
  }

  add(kind, extra) {
    const prop = { kind, age: 0, ...extra };
    this.ctx.state.player.props.push(prop);
    return prop;
  }

  update(dt) {
    const p = this.ctx.state.player;
    p.tahdig.left = Math.max(0, p.tahdig.left - dt);
    p.props = p.props.filter((k) => {
      k.age += dt;
      return this[k.kind](k, dt) !== false;
    });
  }

  // Says one of the words every few times.
  boast(words, x, y, color) {
    const n = this.ctx.state.player.boasts++;
    if (n % 4 === 0) this.ctx.fx.spawnPopup(x, y, words[(n / 4) % words.length], color, 28);
  }

  // ---- The checked cloth from Yazd ----

  crackCloth(tilt) {
    const { state: s, combat, costumes, encounters, fx, sfx } = this.ctx;
    const p = s.player;
    const big = ++p.cracks % 4 === 0;
    const reach = big ? CLOTH.big : CLOTH.reach;
    const inside = (x, y, r) => x > p.x - 20 && Math.hypot(x - p.x, y - p.y) < reach + r && Math.abs(Math.atan2(y - p.y, x - p.x) - tilt) < CLOTH.wide + r / 200;
    const near = (b) => Math.hypot(b.x - p.x, b.y - p.y) < 90;
    const taken = costumes.takeSpikes((b) => inside(b.x, b.y, b.r) || near(b));
    const up = p.cracks % 2 ? 1 : -1;
    const hits = combat.hitAll(inside, (big ? 17 : 11) + p.tier * 2.5, "#ffc4cc");
    for (const { e } of hits) if (e?.hp <= 0) encounters.launch(e, 420, -up * 620);
    this.add("cloth", { tilt, up, reach });
    p.burstCooldown = 0.28;
    sfx.clothCrack(big);
    fx.spawnRing(p.x + Math.cos(tilt) * reach, p.y + Math.sin(tilt) * reach, 6, big ? 90 : 46, "#fff0d0", 0.2);
    if (big) fx.spawnPopup(p.x + 250, p.y - 60, "CRACK!", "#ffd0d6", 46);
    if (hits.length + taken.length) fx.triggerShake(0.1, big ? 9 : 5);
  }

  cloth(k) {
    return k.age < CLOTH.time;
  }

  // ---- The great king ----

  raiseColumn() {
    const { state: s, combat, sfx } = this.ctx;
    const p = s.player;
    const { x, y } = combat.findNearestTargetAhead(p.x, p.y, 760) || { x: p.x + 280, y: p.y };
    this.add("column", { x, y, top: GAME_H + 60 });
    p.burstCooldown = 0.36;
    p.armFlash = 1;
    sfx.stoneRise();
  }

  column(k) {
    const { state: s, combat, costumes, encounters, fx, sfx } = this.ctx;
    const up = Math.min(1, k.age / COLUMN.rise, (COLUMN.time - k.age) / 0.14);
    k.top = GAME_H + 60 + (k.y - GAME_H - 60) * up;
    const touches = (x, y, r) => Math.abs(x - k.x) < COLUMN.half + r && y > k.top - 40 - r;
    costumes.takeSpikes((b) => touches(b.x, b.y, b.r));
    if (k.age >= COLUMN.rise && !k.arrived) {
      k.arrived = true;
      const inside = (x, y, r) => touches(x, y, r) || Math.hypot(x - k.x, y - k.y) < COLUMN.reach + r * 0.5;
      const hits = combat.hitAll(inside, 16 + s.player.tier * 3, "#ffe9b0");
      for (const { e } of hits) if (e?.hp <= 0) encounters.launch(e, (e.x - k.x) * 5 + 120, -760);
      sfx.bowl(1);
      fx.triggerShake(0.14, 8);
      fx.spawnRing(k.x, k.y, 14, COLUMN.reach, "#ffe9b0", 0.28);
      fx.spawnParticles(k.x, GAME_H - 30, "#e9d3a6", 14, 260);
      if (hits.length) this.boast(COLUMN_WORDS, k.x, k.y - 90, "#ffe9b0");
    }
    return k.age < COLUMN.time;
  }

  // ---- The carpet: it rolls out over the row, and then someone pulls it ----

  rollOrPull() {
    const { state: s, sfx } = this.ctx;
    const p = s.player;
    const rug = p.props.find((k) => k.kind === "rug" && !k.pulled);
    p.armFlash = 1;
    if (rug) return this.pullRug(rug);
    this.add("rug", { x: p.x + 40, y: p.y, end: p.x + 60 });
    sfx.unroll();
  }

  rug(k, dt) {
    if (k.pulled) {
      k.x -= 3000 * dt;
      k.end -= 3000 * dt;
      return k.end > -100;
    }
    if (k.age > RUG.time || this.ctx.state.player.weapon?.id !== "carpet") this.pullRug(k);
    if (k.end >= GAME_W + 40) return true;
    const from = k.end;
    k.end += RUG.speed * dt;
    const { state: s, combat } = this.ctx;
    combat.hitAll((x, y, r) => x > from && x <= k.end && Math.abs(y - k.y) < 26 + r, 6 + s.player.tier, "#ffb08a");
    return true;
  }

  pullRug(k) {
    const { state: s, combat, costumes, encounters, fx, sfx } = this.ctx;
    const p = s.player;
    k.pulled = true;
    const on = (x, y, r) => x > k.x - 40 && x < k.end + 40 && Math.abs(y - k.y) < RUG.half + r;
    costumes.takeSpikes((b) => on(b.x, b.y, 0));
    const hits = combat.hitAll(on, 20 + p.tier * 4, "#ffb08a");
    for (const { e } of hits) {
      if (!e || e.hp > 0) continue;
      e.slipped = true;
      encounters.launch(e, -260 - Math.random() * 160, -520);
    }
    p.burstCooldown = 0.24;
    sfx.yank(hits.length);
    if (!hits.length) return;
    fx.triggerShake(0.16, 8);
    this.boast(RUG_WORDS, 600, k.y - 60, "#ffcf9a");
  }

  // ---- Nesting dolls: every hit lets out two smaller ones ----

  throwDoll(tilt) {
    const { state: s, combat, sfx } = this.ctx;
    const p = s.player;
    combat.addPlayerBullet(p.x + 26, p.y, Math.cos(tilt) * 900, Math.sin(tilt) * 900, 10 + p.tier * 2, 21, "#ff6a5f", "doll", false, 3, 2).size = 3;
    p.burstCooldown = 0.27;
    p.armFlash = 1.4;
    sfx.dollPop(3);
  }

  openDoll(b, target) {
    const { combat, fx, sfx } = this.ctx;
    sfx.dollPop(b.size - 1);
    fx.spawnParticles(b.x, b.y, "#ffd23f", 8, 220);
    if (b.size === 1) return;
    if (b.size === 3) this.boast(["ANOTHER ONE?!", "HOW MANY ARE THERE?!"], b.x, b.y - 50, "#ffd0d0");
    for (const turn of [-0.9, 0.9]) {
      const a = Math.atan2(b.vy, b.vx) + turn;
      const small = combat.addPlayerBullet(b.x, b.y, Math.cos(a) * 760, Math.sin(a) * 760, b.dmg * 0.65, b.r * 0.75, b.color, "doll", false, 9, 1);
      Object.assign(small, { size: b.size - 1, from: target });
    }
  }

  // ---- The pinata: the first tap hangs it up, the rest is for the sweets ----

  whackPinata() {
    const { state: s, combat, fx, sfx } = this.ctx;
    const p = s.player;
    p.armFlash = 1.6;
    p.burstCooldown = 0.22;
    const hung = p.props.find((k) => k.kind === "pinata");
    if (!hung) {
      const { x, y } = combat.findNearestTargetAhead(p.x, p.y, 760) || { x: 560, y: p.y };
      this.add("pinata", { x, y: -80, hang: Math.max(TOP_BOUND + 60, Math.min(BOTTOM_BOUND - 40, y)), hits: 0, swing: 0, speed: 0, hitAge: 9 });
      sfx.boing();
      return;
    }
    hung.hits++;
    hung.hitAge = 0;
    hung.speed = 9;
    if (hung.hits === PINATA.hits) return this.burstPinata(hung);
    combat.hitAll((x, y, r) => Math.hypot(x - hung.x, y - hung.y) < PINATA.near + r, 9 + p.tier * 2, "#ffd23f");
    sfx.whack(hung.hits);
    fx.triggerShake(0.08, 5);
    fx.spawnParticles(hung.x, hung.y, ["#ff4f9a", "#2fc4d8", "#ffd23f"][hung.hits % 3], 14, 280);
  }

  pinata(k, dt) {
    if (k.hits === PINATA.hits) return false;
    k.hitAge += dt;
    k.y += (k.hang - k.y) * Math.min(1, dt * 14);
    k.speed += (-k.swing * 70 - k.speed * 2.5) * dt;
    k.swing += k.speed * dt;
    this.ctx.costumes.takeSpikes((b) => Math.hypot(b.x - k.x, b.y - k.y) < 50 + b.r);
    if (this.ctx.state.player.weapon?.id === "pinata") return true;
    this.burstPinata(k);
    return false;
  }

  burstPinata(k) {
    const { state: s, combat, costumes, encounters, pickups, fx, sfx } = this.ctx;
    const near = (x, y, r) => Math.hypot(x - k.x, y - k.y) < PINATA.burst + r;
    costumes.takeSpikes((b) => near(b.x, b.y, 0));
    for (const { e } of combat.hitAll(near, 18 + s.player.tier * 3, "#ff8fc4")) if (e?.hp <= 0) encounters.launch(e, (e.x - k.x) * 5, (e.y - k.y) * 5 - 200);
    pickups.spawnBurst(k.x, k.y, 6);
    for (const c of ["#ff4f9a", "#2fc4d8", "#ffd23f", "#8a4fe0"]) fx.spawnParticles(k.x, k.y, c, 14, 460);
    fx.spawnRing(k.x, k.y, 20, PINATA.burst, "#ff8fc4", 0.4);
    fx.triggerShake(0.22, 10);
    this.boast(["SWEET!", "FREE CANDY!"], k.x, k.y - 60, "#ffd23f");
    sfx.pinataBurst();
  }

  // ---- The dhol: nobody can stand still, and on the fourth beat they drop ----

  drum(tilt) {
    const { state: s, combat, costumes, fx, sfx } = this.ctx;
    const p = s.player;
    const beat = p.beats++ % 4;
    const last = beat === 3;
    p.burstCooldown = 0.24;
    p.armFlash = 1;
    sfx.dhol(beat);
    combat.addPlayerBullet(p.x + 26, p.y, Math.cos(tilt) * 640, Math.sin(tilt) * 640, 5 + p.tier, 30, "#ffb52e", "sonic", true, 0, 1);
    combat.hitAll((x) => x < GAME_W, last ? 10 + p.tier * 2 : 2 + p.tier * 0.5, "#ffc21f");
    const lean = beat % 2 ? 0.5 : -0.5;
    for (const e of s.entities.enemies) Object.assign(e, { tilt: lean, knockX: 0 });
    if (s.encounter.boss) s.encounter.boss.tilt = lean * 0.4;
    fx.spawnRing(p.x, p.y, 16, last ? 420 : 110, ["#ff4f9a", "#2fc4d8", "#ffd23f", "#ff9a1f"][beat], last ? 0.5 : 0.25);
    fx.spawnPopup(p.x + 100, p.y - 30, ["DUM!", "DUM!", "TAK!", "DROP!"][beat], ["#ff8fc4", "#8fe8ff", "#ffe27a", "#ffb52e"][beat], last ? 48 : 26);
    if (!last) return;
    costumes.takeSpikes((b) => Math.hypot(b.x - p.x, b.y - p.y) < DROP);
    fx.triggerShake(0.2, 10);
  }

  // ---- The paper dragon: guards you, eats spikes and bites whoever you point at ----

  callDragon() {
    const { state: s, combat, sfx } = this.ctx;
    const p = s.player;
    const dragon = p.props.find((k) => k.kind === "dragon") || this.add("dragon", { x: p.x + 20, y: p.y, turn: 0, parts: DRAGON.parts, body: [], prey: null });
    dragon.prey = combat.findNearestTargetAhead(p.x, p.y, 760);
    dragon.hunt = 0;
    p.burstCooldown = 0.3;
    p.armFlash = 1;
    sfx.dragon();
  }

  dragon(k, dt) {
    const { state: s, combat, costumes, fx, sfx } = this.ctx;
    const p = s.player;
    const leaving = p.weapon?.id !== "dragon";
    if (leaving) k.prey = { x: GAME_W + 400, y: k.y };
    const goal = k.prey || { x: p.x + 170 + Math.cos(k.age * 3) * 100, y: GAME_H / 2 + Math.sin(k.age * 2.2) * 170 };
    const off = Math.atan2(goal.y - k.y, goal.x - k.x) - k.turn;
    k.turn += Math.max(-1, Math.min(1, Math.atan2(Math.sin(off), Math.cos(off)) * 6)) * DRAGON.turn * dt;
    const speed = k.prey ? DRAGON.fast : DRAGON.calm;
    k.x += Math.cos(k.turn) * speed * dt;
    k.y += Math.sin(k.turn) * speed * dt;
    let front = k;
    for (let i = 0; i < k.parts; i++) {
      const part = k.body[i] ||= { x: front.x, y: front.y, turn: 0 };
      part.turn = Math.atan2(front.y - part.y, front.x - part.x);
      const slack = Math.max(0, Math.hypot(front.x - part.x, front.y - part.y) - DRAGON.link);
      part.x += Math.cos(part.turn) * slack;
      part.y += Math.sin(part.turn) * slack;
      front = part;
    }

    for (const b of costumes.takeSpikes((b) => Math.hypot(b.x - k.x, b.y - k.y) < DRAGON.mouth + b.r)) {
      sfx.fruit(k.parts);
      if (k.parts === DRAGON.most) continue;
      k.parts++;
      if (k.parts === DRAGON.most) fx.spawnPopup(b.x, b.y - 40, "SO FULL...", "#ffd23f", 34);
    }
    k.hunt += dt;
    if (!leaving && k.prey && (k.hunt > 1.2 || Math.hypot(k.prey.x - k.x, k.prey.y - k.y) < 62)) {
      k.prey = null;
      combat.hitAll((x, y, r) => Math.hypot(x - k.x, y - k.y) < 82 + r * 0.6, 11 + p.tier * 2 + k.parts, "#ffd23f");
      sfx.chomp();
      fx.spawnRing(k.x, k.y, 12, 90, "#ff8a5a", 0.25);
      fx.triggerShake(0.1, 5);
    }
    return k.x < GAME_W + 340;
  }

  // ---- Simorgh: the one bird on our side ----

  callSimorgh() {
    const { state: s, combat, fx, sfx } = this.ctx;
    const [bird] = s.entities.enemies;
    if (bird) fx.spawnPopup(bird.x, bird.y - 50, "MUM?!", "#ffffff", 40);
    this.add("simorgh", { x: -260, y: GAME_H / 2, hitBoss: false });
    combat.grantBubble(); // one of her feathers
    s.player.invuln = Math.max(s.player.invuln, 1.2);
    sfx.simorgh();
  }

  simorgh(k, dt) {
    const { state: s, costumes, encounters, pickups, fx, sfx } = this.ctx;
    k.x += SIMORGH.speed * dt;
    k.y = GAME_H / 2 + Math.sin(k.age * 3) * 60;
    for (const b of costumes.takeSpikes((b) => b.x < k.x + SIMORGH.half)) pickups.spawnBurst(b.x, b.y, 1);
    for (const e of s.entities.enemies) if (e.hp > 0 && e.x < k.x + SIMORGH.half) encounters.launch(e, 700 + Math.random() * 300, (e.y - k.y) * 3);
    const { boss } = s.encounter;
    if (boss && !boss.dying && !k.hitBoss && k.x + SIMORGH.half > boss.x) {
      k.hitBoss = true;
      boss.hp = Math.max(1, boss.hp - boss.maxHp * 0.12);
      boss.hitFlash = 0.2;
      boss.squash = 1.4;
      sfx.wingBreak();
      fx.triggerShake(0.3, 12);
    }
    if (Math.random() < dt * 40) fx.spawnParticles(k.x - 120, k.y + (Math.random() - 0.5) * 160, ["#ffc23a", "#14b3a6", "#8a3fc0"][Math.floor(Math.random() * 3)], 2, 120);
    return k.x < GAME_W + 420;
  }

  // ---- Tahdig: crisp golden rice. Everyone wants the last piece ----

  serveTahdig(time) {
    this.ctx.state.player.tahdig = { left: time, bites: BITES };
  }

  /** Returns true when the crust took the hit. */
  biteTahdig() {
    const { state: s, costumes, pickups, fx, sfx } = this.ctx;
    const p = s.player;
    if (!p.tahdig.left) return false;
    p.tahdig.bites--;
    p.invuln = 0.9;
    p.squash = -0.34;
    costumes.takeSpikes((b) => Math.hypot(b.x - p.x, b.y - p.y) < 150);
    sfx.crust(p.tahdig.bites);
    fx.triggerShake(0.2, 7);
    fx.spawnParticles(p.x, p.y, "#ffb52e", 26, 300);
    const [text, size] = p.tahdig.bites === 1 ? ["THE LAST PIECE!", 38] : p.tahdig.bites ? ["CRUNCH!", 34] : ["WHO ATE IT?!", 40];
    fx.spawnPopup(p.x + 130, p.y - 30, text, "#ffd27a", size);
    if (p.tahdig.bites) return true;
    p.tahdig.left = 0;
    pickups.spawnBurst(p.x + 60, p.y, 6);
    return true;
  }

  // ---- A very polite guest. Nobody wants to go first ----

  welcomeGuest() {
    const { state: s, memes } = this.ctx;
    if (s.run.doors > 0 && Math.random() < 0.5 && memes.once("guest")) this.add("guest", { said: 0, x: GAME_W + 60, y: DOOR_SPLIT });
  }

  guest(k) {
    const { state: s, fx, sfx } = this.ctx;
    const p = s.player;
    const { doors } = s.encounter;
    if (!doors) {
      s.entities.tumblers.push({ archetype: "coat_hen", x: k.x, y: k.y, vx: -260, vy: -480, r: 22, rot: 0, spin: 9, hits: 0, power: 0, chain: 0, age: 0 });
      return false;
    }
    k.x = doors.x - 62;
    const [at, text, isYou] = MANNERS[k.said] || [];
    if (!(doors.x < at)) return true;
    k.said++;
    k.bow = k.age;
    if (isYou) fx.spawnPopup(p.x + 110, p.y - 46, text, "#ffffff", 28);
    else fx.spawnPopup(k.x - 40, k.y - 58, text, "#ffd0a0", 28);
    sfx.mumble();
    return true;
  }
}

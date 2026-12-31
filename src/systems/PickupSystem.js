// Fruit trails, power stars and the weapons they give.
import { t } from "../i18n.js";
import { bellySize } from "./CombatSystem.js";
import { HOLIDAY, GAME_W, PLAYER_X, TOP_BOUND, BOTTOM_BOUND, FRUITS, GEM, MEALS, MEAL_WORDS, ITEMS, COSTUMES, LETTERS, PERKS, PAGE_PRIZE, DOUBLE_PRIZE, WEAPONS, COMBOS, COMBO_PRIZE, comboOf, mirrorY, random } from "../config.js";
import { MODELS, pickRegional } from "../regions.js";
import { predictPlayerY } from "../director/EvilGenius.js";
import { today } from "./Meta.js";

const TRAIL_SPEED = 430;
const TRAIL_STEP = 0.17; // seconds between two fruits
const CATCH_RADIUS = 36;
const MAX_PICKUPS = 60;
const DOOR_SPEED = 300;
export const RISK = { r: 26, ring: 90, early: 160 }; // tap inside the ring; a tap before that spoils it
const SLEIGH_LOAD = 6; // hits until it is empty
export const DOOR_SPLIT = (TOP_BOUND + BOTTOM_BOUND) / 2;

export class PickupSystem {
  constructor(ctx) {
    this.ctx = ctx;
  }

  get list() {
    return this.ctx.state.entities.pickups;
  }

  // Something from around the world, now and then. Never in the daily run, which is the same for everyone.
  regional(what, chance) {
    const { state: s, director } = this.ctx;
    if (director.seed !== null || MODELS.loading || random() > chance) return null;
    return pickRegional(what, s.meta, random);
  }

  // A zigzag that the ship can follow exactly: every bend is a place to flip.
  spawnTrail(count) {
    const { player: p } = this.ctx.state;
    const speed = this.ctx.director.playerSpeed;
    const startX = GAME_W + 30;
    const arrival = (startX - p.x) / TRAIL_SPEED;
    let y = predictPlayerY(p.y, p.dir, arrival, speed, TOP_BOUND, BOTTOM_BOUND);
    let dir = y > (TOP_BOUND + BOTTOM_BOUND) / 2 ? -1 : 1;
    let straight = 3 + Math.floor(random() * 3);
    const kind = FRUITS[Math.floor(random() * FRUITS.length)];
    const treat = this.regional("snack", 0.4); // waits at the end
    const trail = { left: count, missed: false };
    for (let i = 0; i < count && this.list.length < MAX_PICKUPS; i++) {
      const last = treat && i === count - 1;
      this.list.push({ type: "fruit", kind: last ? treat : kind, x: startX + i * TRAIL_SPEED * TRAIL_STEP, y, vx: -TRAIL_SPEED, vy: 0, r: last ? 24 : 15, phase: i * 0.5, trail });
      y += dir * speed * TRAIL_STEP;
      straight--;
      if (straight <= 0 || y < TOP_BOUND + 30 || y > BOTTOM_BOUND - 30) {
        y = Math.max(TOP_BOUND + 20, Math.min(BOTTOM_BOUND - 20, y));
        dir = -dir;
        straight = 3 + Math.floor(random() * 3);
      }
    }
  }

  // Loose fruit that bursts out of something and flies to the ship by itself.
  spawnBurst(x, y, count, gems = 0, kind = null) {
    for (let i = 0; i < count && this.list.length < MAX_PICKUPS; i++) {
      const a = Math.random() * Math.PI * 2;
      const speed = 120 + Math.random() * 220;
      this.list.push({ type: "fruit", kind: i < gems ? GEM : kind || FRUITS[Math.floor(Math.random() * FRUITS.length)], x, y,
        vx: Math.cos(a) * speed, vy: Math.sin(a) * speed, r: 13, phase: Math.random() * 6, homing: 0.35 + Math.random() * 0.25 });
    }
  }

  // Dinner is served. It drifts by, so you can save the last bite for a boss.
  spawnMeal(x, y, vx = -170) {
    const kind = MEALS[Math.floor(Math.random() * MEALS.length)];
    this.list.push({ type: "fruit", kind, x, y, vx, vy: 0, r: 21, phase: 0 });
    if (x > GAME_W) return;
    this.ctx.fx.spawnParticles(x, y, "#ffffff", 16, 200);
    this.ctx.sfx.plop();
  }

  spawnStar() {
    if (this.list.some((k) => k.type === "star")) return;
    this.list.push({ type: "star", weapon: Math.floor(random() * WEAPONS.length), x: GAME_W + 30, y: 200 + random() * 160,
      baseY: 270, vx: -128, vy: 0, r: 22, phase: random() * 6, hitTimer: 0 });
  }

  // Something useful; a life when you are short of them.
  spawnItem() {
    const { tier } = this.ctx.state.player;
    const { fullHull } = this.ctx.combat;
    const useful = ITEMS.filter(({ id }) => !(fullHull && (id === "life" || id === "shield")));
    const kind = tier < 2 && random() < 0.6 ? ITEMS[0] : useful[Math.floor(random() * useful.length)];
    this.floatIn("item", { kind: this.regional("items", 0.3) || kind });
  }

  spawnCostume() {
    const { weapon } = this.ctx.state.player;
    const others = COSTUMES.filter((c) => c !== weapon);
    const kind = others[Math.floor(random() * others.length)];
    const regional = this.regional("costumes", 0.6);
    this.floatIn("item", { kind: regional && regional !== weapon ? regional : kind });
  }

  // Once in every world: tap just before it hits and it wipes the screen, miss it and it wipes you. Or let it pass.
  spawnRisk() {
    this.floatIn("risk", { vx: -165, r: RISK.r });
    if (this.ctx.memes.once("risk")) this.ctx.game.toast("skull", "TAP JUST BEFORE IT HITS, OR DODGE IT!", 0);
  }

  /** Returns true when the tap set it off. */
  tapRisk() {
    const { player: p } = this.ctx.state;
    const risk = this.list.find((k) => k.type === "risk" && !k.spoiled);
    const far = risk ? Math.hypot(risk.x - p.x, risk.y - p.y) : Infinity;
    if (far > RISK.early) return false;
    if (far > RISK.ring) {
      risk.spoiled = true;
      this.ctx.fx.spawnPopup(risk.x, risk.y - 44, "TOO EARLY!", "#ff5c77", 34);
      this.ctx.sfx.nope();
      return false;
    }
    this.list.splice(this.list.indexOf(risk), 1);
    this.ctx.combat.unleash();
    return true;
  }

  floatIn(type, extra) {
    this.list.push({ type, x: GAME_W + 30, y: 270, baseY: 200 + random() * 140, vx: -150, vy: 0, r: 21, phase: random() * 6, ...extra });
  }

  // Flies over the wave. Every hit knocks a present out of it.
  spawnSleigh() {
    this.list.push({ type: "sleigh", x: GAME_W + 220, y: 120, baseY: 160 + random() * 60, vx: -190, vy: 0, r: 50, phase: random() * 6, hits: 0, hitTimer: 0 });
  }

  // One a day, from the player's own calendar.
  spawnPresent() {
    if (HOLIDAY && this.ctx.director.seed === null && this.ctx.state.meta.data.gift !== today()) this.floatIn("present");
  }

  openPresent({ x, y }) {
    const { state: s, combat, game } = this.ctx;
    s.meta.data.gift = today();
    game.count("presents");
    game.toast("present", "TODAY'S PRESENT!", 0);
    this.spawnBurst(x, y, 20, 5);
    [() => this.takeToken(), () => this.openCapsule({}), () => combat.gainTier(), () => this.takeItem(COSTUMES[today() % COSTUMES.length])][today() % 4]();
  }

  // The next letter of S-H-A-P-E, or a capsule with a sticker inside.
  spawnTreasure() {
    if (this.list.some((k) => k.type === "letter" || k.type === "capsule")) return;
    if (random() < 0.55) this.floatIn("letter", { kind: LETTERS[this.ctx.state.run.letters] });
    else this.floatIn("capsule");
  }

  // Flies to the ship by itself.
  spawnCapsule(x, y, boss = false) {
    this.list.push({ type: "capsule", boss, world: this.ctx.state.era.id, x, y, vx: 0, vy: -160, r: 21, phase: 0, homing: 0.5 });
  }

  // One turn of the capsule machine when the run ends. Passes before the doors do.
  spawnToken(x, y) {
    this.list.push({ type: "token", x, y, baseY: y, vx: -210, vy: 0, r: 21, phase: 0 });
  }

  // Two doors fill the whole height: wherever you are when they arrive is your choice.
  // After a boss each one also leads to a world.
  spawnDoors(afterBoss = false) {
    const { state: s, director } = this.ctx;
    director.reseed(20 + director.beatIndex);
    // Shuffles them all first, so a maxed upgrade does not change what else a daily run offers.
    const [perkA, perkB] = PERKS.map((perk) => ({ perk, dice: random() }))
      .sort((a, b) => a.dice - b.dice)
      .map(({ perk }) => perk)
      .filter((k) => (s.player.perks[k.id] || 0) < k.max);
    const [worldA, worldB] = afterBoss ? director.nextWorlds(s.meta.data.worlds) : [];
    if (!perkB) {
      if (afterBoss) this.enterWorld(worldA);
      return;
    }
    const x = GAME_W + 90;
    s.encounter.doors = { x, top: { perk: perkA, world: worldA }, bottom: { perk: perkB, world: worldB } };
    if (director.seed === null) this.ctx.regional.welcomeGuest();
    director.graceTimer = (x - PLAYER_X) / DOOR_SPEED + 0.1;
  }

  updateDoors(dt) {
    const { state: s, sfx, fx, director } = this.ctx;
    const { doors } = s.encounter;
    const p = s.player;
    if (!doors) return;
    doors.x -= DOOR_SPEED * dt;
    if (doors.x > p.x) return;
    const { perk, world } = p.y < DOOR_SPLIT ? doors.top : doors.bottom;
    s.encounter.doors = null;
    s.run.doors++;
    director.doors++;
    p.perks[perk.id] = (p.perks[perk.id] || 0) + 1;
    this.celebrate(perk);
    if (p.weapon && !p.weapon.perk) this.takeCombo(p.weapon);
    sfx.door();
    fx.triggerShake(0.25, 8);
    fx.triggerSlowMo(0.4, 0.4);
    fx.spawnBrokenPolygonShards(p.x + 30, p.y, perk.color, 18);
    fx.spawnParticles(p.x, p.y, perk.color, 30, 340);
    if (world !== undefined) this.enterWorld(world);
  }

  enterWorld(id) {
    const { state: s, director, encounters } = this.ctx;
    s.meta.visit(id);
    encounters.executeCommand(director.enterWorld(id));
  }

  update(dt) {
    const s = this.ctx.state;
    const p = s.player;
    this.updateDoors(dt);
    if (p.magnet > 0) p.magnet -= dt;
    if (p.double > 0) p.double -= dt;
    const reach = CATCH_RADIUS + p.giant * 55;
    for (let i = this.list.length - 1; i >= 0; i--) {
      const k = this.list[i];
      k.phase += dt * 3;
      if (k.type === "star") {
        k.y = k.baseY + Math.sin(k.phase * 0.55) * 120;
        k.vx += (-128 - k.vx) * Math.min(1, dt * 4);
        k.hitTimer -= dt;
        if (k.hitTimer <= 0) this.shootStar(k);
      } else if (k.type === "sleigh") {
        k.y = k.baseY + Math.sin(k.phase * 0.7) * 40;
        k.hitTimer -= dt;
        if (k.hitTimer <= 0) this.shootSleigh(k);
      } else if (k.baseY && k.homing === undefined) {
        k.y = k.baseY + Math.sin(k.phase * 0.5) * 90;
      } else if (p.magnet > 0 && k.x < 780 && k.type !== "risk") {
        k.homing = Math.min(k.homing ?? 0, 0);
      }
      if (k.homing !== undefined) {
        k.homing -= dt;
        if (k.homing < 0) {
          const d = Math.hypot(p.x - k.x, p.y - k.y) || 1;
          const speed = 500 - k.homing * 900;
          k.vx = ((p.x - k.x) / d) * speed;
          k.vy = ((p.y - k.y) / d) * speed;
        } else {
          k.vx *= Math.pow(0.05, dt);
          k.vy *= Math.pow(0.05, dt);
        }
        k.y += k.vy * dt;
      }
      k.x += k.vx * dt;

      if (k.type === "risk") {
        const hit = Math.hypot(k.x - p.x, k.y - p.y) < k.r + p.hurtR;
        if (hit || k.x < -40) this.list.splice(i, 1);
        if (hit && !p.overdriveTimer && !p.dash) this.ctx.combat.backfire();
        if (s.phase !== "PLAYING" || s.combat.rescue) return;
        continue;
      }

      const near = (y) => k.type !== "sleigh" && Math.hypot(k.x - p.x, k.y - y) < reach + k.r * 0.4;
      if (near(p.y) || (p.weapon?.id === "twin" && near(mirrorY(p.y)))) {
        this.list.splice(i, 1);
        if (k.type === "star") this.takeWeapon(k);
        else if (k.type === "item") this.takeItem(k.kind);
        else if (k.type === "letter") this.takeLetter(k.kind);
        else if (k.type === "capsule") this.openCapsule(k);
        else if (k.type === "token") this.takeToken();
        else if (k.type === "present") this.openPresent(k);
        else this.eat(k);
      } else if (k.x < (k.type === "sleigh" ? -240 : -40)) {
        this.list.splice(i, 1);
        if (k.trail) {
          k.trail.missed = true;
          s.combat.fruitChain = 0;
        }
      }
    }
  }

  // Whether a shot of yours just hit it.
  isShot(target) {
    const { playerBullets } = this.ctx.state.entities;
    const j = playerBullets.findIndex((b) => b.kind !== "tracer" && Math.hypot(b.x - target.x, b.y - target.y) < target.r + b.r + 6);
    if (j < 0) return false;
    if (!playerBullets[j].pierce) playerBullets.splice(j, 1);
    return true;
  }

  shootStar(star) {
    if (this.isShot(star)) this.changeStar(star);
  }

  shootSleigh(sleigh) {
    if (sleigh.hits === SLEIGH_LOAD || !this.isShot(sleigh)) return;
    const { fx, sfx, game } = this.ctx;
    sleigh.hitTimer = 0.12;
    sleigh.hits++;
    this.spawnBurst(sleigh.x, sleigh.y, 1);
    game.addScore(100);
    sfx.fruit(sleigh.hits * 2);
    if (sleigh.hits < SLEIGH_LOAD) return;
    game.count("sleighs");
    fx.spawnPopup(sleigh.x, sleigh.y - 50, "HO HO HO!", "#ff5a5f", 44);
    this.spawnBurst(sleigh.x, sleigh.y, 8, 1);
    sleigh.vx = -520;
    sfx.waveClear();
  }

  changeStar(star) {
    if (star.hitTimer > 0) return;
    star.weapon = (star.weapon + 1) % WEAPONS.length;
    star.hitTimer = 0.22;
    star.vx = 90;
    this.ctx.sfx.starChange(star.weapon);
    this.ctx.fx.spawnRing(star.x, star.y, 14, 60, WEAPONS[star.weapon].color, 0.25);
  }

  eat(fruit) {
    const { state: s, fx, sfx, game } = this.ctx;
    s.run.fruit += (fruit.kind.worth || 1) + this.ctx.combat.perk("fruity");
    s.player.squashV = -8; // gulp
    if (fruit.kind.meal) this.chew();
    if (fruit.kind.seeds) this.spawnBurst(s.player.x + 70, s.player.y, 7, 0, fruit.kind.seeds);
    const chain = ++s.combat.fruitChain;
    const points = 40 * Math.min(25, chain) * (fruit.kind.worth || 1);
    const won = game.addScore(points);
    sfx.fruit(chain);
    fx.spawnParticles(fruit.x, fruit.y, fruit.kind.color, 7, 190);
    fx.spawnPopup(fruit.x + 26, fruit.y - 16, `+${won}`, "#fff4e0", 13 + Math.min(12, chain * 0.6));
    const trail = fruit.trail;
    if (trail && --trail.left === 0 && !trail.missed) {
      game.addScore(1500);
      sfx.waveClear();
      fx.spawnRing(s.player.x, s.player.y, 16, 170, fruit.kind.color, 0.4);
      fx.spawnPopup(s.player.x + 110, s.player.y, "JUICY!", fruit.kind.color, 34);
    }
  }

  chew() {
    const { state: s, combat, fx, sfx } = this.ctx;
    const p = s.player;
    if (p.overdriveTimer > 0) return sfx.chew();
    p.full++;
    if (p.full < bellySize(p)) {
      fx.spawnPopup(p.x + 100, p.y - 40, MEAL_WORDS[p.full - 1], "#ffcf8a", 30);
      if (this.ctx.memes.once("belly")) this.ctx.game.toast("drumstick", "FILL YOUR BELLY TO TURN GIANT", 0);
      return sfx.chew();
    }
    fx.spawnPopup(p.x + 110, p.y - 40, MEAL_WORDS.at(-1), "#b8f08a", 44);
    sfx.burp();
    combat.goGiant();
  }

  takeItem(kind) {
    const { state: s, combat, costumes, regional, game } = this.ctx;
    const p = s.player;
    if (kind.head) costumes.arm(kind);
    else if (kind.id === "simorgh") regional.callSimorgh();
    else if (kind.id === "tahdig") regional.serveTahdig(kind.time);
    else if (kind.id === "life") combat.gainTier();
    else if (kind.id === "shield") combat.grantBubble();
    else if (kind.time) p[kind.id] = kind.time;
    else combat.blastAll();
    game.count(kind.model); // after the hint: what it unlocks can wait
    game.addScore(1000);
    this.celebrate(kind);
  }

  takeLetter(letter) {
    const { state: s, combat, game } = this.ctx;
    const p = s.player;
    s.run.letters++;
    game.addScore(500);
    this.celebrate({ name: letter.id.toUpperCase(), color: letter.color });
    if (s.run.letters < LETTERS.length) return;
    s.run.letters = 0;
    s.run.words++;
    game.addScore(10000);
    this.award("letter_s", "SHAPE UP! JACKPOT", 50);
    combat.gainTier();
    combat.goGiant();
    this.spawnBurst(p.x + 200, p.y, 24, 6);
    this.spawnCapsule(p.x + 260, 270);
  }

  takeToken() {
    this.ctx.state.run.tokens++;
    this.ctx.game.addScore(1000);
    this.celebrate({ name: "TOKEN!", color: "#5ff0d0" });
  }

  openCapsule({ boss = false, world = this.ctx.state.era.id }) {
    const { state: s } = this.ctx;
    const { id, name, fresh, pageDone } = s.meta.drawSticker(world, boss);
    this.celebrate({ name: fresh ? "NEW STICKER!" : "STICKER!", color: "#ff7ab8" });
    this.award(id, fresh ? t("NEW STICKER: {}", name) : name, fresh ? 0 : DOUBLE_PRIZE);
    if (!pageDone) return;
    // Saved at once, like the sticker, so closing the app cannot lose it.
    this.ctx.game.bankFruit(PAGE_PRIZE);
    this.ctx.game.toast("trophy", "ALBUM PAGE DONE!", PAGE_PRIZE);
  }

  award(icon, text, fruit) {
    this.ctx.state.run.fruit += fruit;
    this.ctx.game.toast(icon, text, fruit);
  }

  celebrate({ name, color }) {
    const { state: s, fx, sfx } = this.ctx;
    sfx.power();
    s.player.squashV = -13;
    fx.triggerEdgeFlash(color, 0.3);
    fx.spawnRing(s.player.x, s.player.y, 14, 150, color, 0.4);
    fx.spawnPopup(s.player.x + 120, s.player.y, name, color, 32);
  }

  takeWeapon(star) {
    const weapon = WEAPONS[star.weapon];
    if (this.takeCombo(weapon)) return;
    this.ctx.costumes.arm(weapon);
    this.celebrate(weapon);
  }

  // The first time each combo pays fruit.
  takeCombo(weapon) {
    const { state: s, costumes, fx, sfx } = this.ctx;
    const combo = comboOf(weapon, s.player.perks);
    if (!combo) return false;
    costumes.arm(combo);
    this.celebrate(combo);
    sfx.bigBoom(3);
    fx.triggerSlowMo(0.6, 0.3);
    fx.triggerShake(0.4, 11);
    fx.spawnRing(s.player.x, s.player.y, 20, 420, combo.color, 0.6);
    const { combos } = s.meta.data;
    if (combos[combo.id]) return true;
    combos[combo.id] = 1;
    s.meta.save();
    this.award("trophy", `${t("NEW COMBO!")} ${Object.keys(combos).length}/${Object.keys(COMBOS).length}`, COMBO_PRIZE);
    return true;
  }
}

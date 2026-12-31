// Things you can only dodge. No shot, tap or counter gets rid of them.
//   rollers   stay on one spot for too long and something from this world comes rolling at you from behind
//   gauntlet  once in every world your gun is put away and a row of columns comes at you
//   tide      the same under water, where a tap is a stroke upwards. The last boss brings the first one himself
import { newVillain, AWAY, AT_YOU } from "./Tutorial.js";
import { GAME_W, GAME_H, TOP_BOUND, BOTTOM_BOUND, FRUITS, random } from "../config.js";

const CAMP = { half: 65, time: 2, rest: 4, bossTaps: 8 };
const GENTLE = { ...CAMP, half: 40, time: 3, rest: 9 }; // in the first world // half: how far you must get away from your spot
const ROLLER = { r: 32, warn: 0.95, speed: 620 };
export const ROLLERS = ["rock", "mirror_ball", "snowman", "cartridge", "soap", "pumpkin", "scarab", "donut", "meatball", "beach_ball", "pillow", "barbell", "spud"];
export const COLUMN = { half: 88, wide: 30, count: 8, apart: 330, speed: 300 };
const REACH = 0.6; // how much of what you could fly between two columns their gaps may be apart
export const SWIM = { stroke: -270, sink: 760, fastest: 300 };
const VISIT = { warn: 1, speed: 1300, talk: 1.5 };
const JAM_TIME = 6;
const TEASE = { time: 1.5, leave: 0.35 };
const TEASES = ["YOU AGAIN? HA!", "BACK FOR MORE, SQUARE?", "MY GRANNY IS SPIKIER THAN YOU!", "ROUND AND ROUND YOU LOSE!"];

export class Obstacles {
  constructor(ctx) {
    this.ctx = ctx;
    this.reset();
  }

  reset() {
    const { hazards, encounter } = this.ctx.state;
    hazards.rollers.length = hazards.columns.length = 0;
    hazards.water = 0;
    encounter.gauntlet = encounter.villain = null;
    this.teaser = 0;
    this.stayed = 0;
    this.rest = 0;
    this.spot = GAME_H / 2;
    this.taps = 0;
  }

  get swimming() {
    return this.ctx.state.hazards.water > 0.5;
  }

  onTap() {
    this.taps++;
    this.teaser = Math.min(this.teaser, TEASE.leave);
    if (!this.swimming) return false;
    const { state: { player: p }, sfx, fx } = this.ctx;
    p.vy = SWIM.stroke;
    p.dir = -1;
    p.flipAnim = 1;
    p.squash = 0.34;
    sfx.bubble();
    fx.spawnParticles(p.x - 8, p.y + 16, "#dff8ff", 5, 120);
    return true;
  }

  update(dt) {
    this.updateTease(dt);
    this.watchCamper(dt);
    this.updateRollers(dt);
    this.updateGauntlet(dt);
  }

  hurt(heavy) {
    this.ctx.combat.damagePlayer(heavy);
  }

  // Still wears the plaster you gave him.
  villain(x, y, yaw) {
    const { run, meta } = this.ctx.state;
    return { ...newVillain(x, y, yaw), wounded: run.loop > 0 || !!meta.data.counts.perfect_circle };
  }

  // Every run but the first opens with a few words from the last boss. A tap sends him off.
  tease() {
    const { state: s, director, sfx } = this.ctx;
    const v = (s.encounter.villain = this.villain(GAME_W + 160, 290, AT_YOU));
    v.say = TEASES[Math.floor(Math.random() * TEASES.length)];
    this.teaser = director.graceTimer = TEASE.time;
    s.ui.film = true;
    sfx.sneer();
  }

  updateTease(dt) {
    if (this.teaser <= 0) return;
    const { state: s, game } = this.ctx;
    const v = s.encounter.villain;
    this.teaser -= dt;
    v.phase += dt;
    if (this.teaser > TEASE.leave) {
      v.x += (700 - v.x) * Math.min(1, dt * 11);
      return;
    }
    v.say = null;
    v.pose.yaw = AWAY;
    v.x += 1500 * dt;
    if (this.teaser > 0) return;
    s.encounter.villain = null;
    s.ui.film = false;
    game.showCard();
  }

  // ---- Rollers ----

  get camp() {
    return this.ctx.state.run.route.length > 1 ? CAMP : GENTLE;
  }

  watchCamper(dt) {
    this.rest -= dt;
    const camp = this.camp;
    const { state: s, director } = this.ctx;
    const { player: p, encounter: { boss, doors, gauntlet }, hazards } = s;
    const free = gauntlet || doors || boss?.trick || boss?.dying || p.dash || p.giant > 0.05 || director.graceTimer > 0 || s.tutorial || s.combat.rescue || (s.run.route.length === 1 && director.beatIndex < 4);
    if (free || Math.abs(p.y - this.spot) > camp.half) {
      Object.assign(this, { spot: p.y, stayed: 0, taps: 0 });
      return;
    }
    this.stayed += dt;
    if (this.stayed < camp.time || this.rest > 0) return;
    // A boss may ask you to stay in a gap, so there it is only for mashers, and never through a wall of spikes.
    if (boss && (this.taps < camp.bossTaps || s.entities.enemyBullets.filter((b) => !b.isParryOrb && b.x > p.x).length > 4)) return;
    this.roll(p.y);
  }

  roll(y) {
    const { state: s, fx, sfx } = this.ctx;
    Object.assign(this, { stayed: 0, taps: 0, rest: this.camp.rest });
    s.hazards.rollers.push({ model: ROLLERS[s.era.id], x: -110, y, r: ROLLER.r, warn: ROLLER.warn });
    sfx.laserWarn();
    fx.spawnPopup(GAME_W / 2, 140, "WATCH YOUR BACK!", "#ff5c77", 54);
  }

  updateRollers(dt) {
    const { state: s, sfx, fx } = this.ctx;
    const { player: p, hazards: { rollers } } = s;
    for (let i = rollers.length - 1; i >= 0; i--) {
      const k = rollers[i];
      if (k.warn > 0) {
        if ((k.warn -= dt) <= 0) sfx.bowl(2);
        continue;
      }
      k.x += ROLLER.speed * dt;
      fx.spawnParticles(k.x - k.r, k.y + k.r * 0.7, "#ffffff", 1, 90);
      if (!k.hit && Math.hypot(k.x - p.x, k.y - p.y) < k.r + p.hurtR) {
        k.hit = true;
        this.hurt(true);
      }
      if (k.x > GAME_W + 120) rollers.splice(i, 1);
    }
  }

  // ---- Gauntlet ----

  jam() {
    const { state: s, fx, sfx } = this.ctx;
    s.player.jam = JAM_TIME;
    sfx.zap();
    fx.triggerEdgeFlash("#8fa0ff", 0.4);
    fx.spawnPopup(GAME_W / 2, 150, "POWER CUT! JUST DODGE!", "#b9c4ff", 52);
  }

  start({ kind, visit }) {
    const { state: s, fx, sfx } = this.ctx;
    const g = (s.encounter.gauntlet = { kind, wait: 1.3, hits: 0, built: false });
    if (visit) {
      g.visit = { step: "warn", left: VISIT.warn, y: s.player.y };
      sfx.laserWarn();
      fx.spawnPopup(GAME_W / 2, 140, "WATCH YOUR BACK!", "#ff5c77", 54);
    } else {
      this.announce(g);
    }
  }

  announce({ kind }) {
    const { fx, sfx } = this.ctx;
    sfx.shapeUp();
    fx.spawnPopup(GAME_W / 2, 150, kind === "tide" ? "TAP TO SWIM!" : "NO GUNS! JUST DODGE!", "#8fe8ff", 58);
  }

  // Every gap can be reached from the one before it, whatever the dice say.
  build(g) {
    const { state: s, director, combat } = this.ctx;
    g.built = true;
    g.speed = COLUMN.speed + director.stage * 10;
    const first = s.run.route.length === 1 && !s.run.loop;
    const half = COLUMN.half + (first ? 24 : 0) - director.stage * 2 - combat.mood * 7;
    const count = COLUMN.count - (first ? 3 : 0);
    const top = TOP_BOUND + half - 12, bottom = BOTTOM_BOUND - half + 12;
    const reach = Math.min(REACH * director.playerSpeed, 150) * (COLUMN.apart / g.speed);
    let gap = GAME_H / 2;
    for (let i = 0; i < count; i++) {
      const x = GAME_W + 90 + i * COLUMN.apart;
      s.hazards.columns.push({ x, gap, half, passed: false });
      const kind = FRUITS[i % FRUITS.length];
      if (i % 3 === 2) this.ctx.pickups.spawnMeal(x + COLUMN.apart / 2, gap, -g.speed);
      else s.entities.pickups.push({ type: "fruit", kind, x, y: gap, vx: -g.speed, vy: 0, r: 15, phase: i });
      const way = gap - top < 50 ? 1 : bottom - gap < 50 ? -1 : random() < 0.5 ? -1 : 1;
      gap = Math.max(top, Math.min(bottom, gap + way * reach * (0.45 + random() * 0.55)));
    }
  }

  updateGauntlet(dt) {
    const { state: s } = this.ctx;
    const { player: p, hazards } = s;
    const g = s.encounter.gauntlet;
    const wet = g?.kind === "tide" && !g.visit;
    const before = this.swimming;
    hazards.water = Math.max(0, Math.min(1, hazards.water + (wet ? dt : -dt) * 1.4));
    if (this.swimming && !before) p.vy = p.dir * 120;
    if (!g) return;
    p.jam = Math.max(p.jam, 0.15);
    if (g.visit) return this.updateVisit(g, dt);
    if ((g.wait -= dt) > 0) return;
    if (!g.built) this.build(g);
    this.updateColumns(g, dt);
    if (!hazards.columns.length) this.finish(g);
  }

  updateColumns(g, dt) {
    const { state: s, sfx, game, fx, pickups } = this.ctx;
    const { player: p, hazards: { columns } } = s;
    for (let i = columns.length - 1; i >= 0; i--) {
      const c = columns[i];
      c.x -= g.speed * dt;
      const touching = Math.abs(c.x - p.x) < COLUMN.wide + p.hurtR && Math.abs(p.y - c.gap) > c.half - p.hurtR;
      if (touching && p.overdriveTimer > 0) {
        columns.splice(i, 1);
        pickups.spawnBurst(c.x, p.y, 4);
        sfx.wingBreak();
        fx.triggerShake(0.2, 9);
      } else if (touching && !c.hit) {
        c.hit = true;
        g.hits++;
        this.hurt(false);
        if (s.phase !== "PLAYING") return;
      } else if (!c.passed && c.x < p.x - COLUMN.wide - p.hurtR) {
        c.passed = true;
        if (!c.hit) game.addScore(400);
        sfx.starChange(i % 6);
      } else if (c.x < -120) {
        columns.splice(i, 1);
      }
    }
  }

  finish(g) {
    const { state: s, game, director, pickups, fx, sfx } = this.ctx;
    s.encounter.gauntlet = null;
    s.player.jam = 0;
    if (g.hits) return;
    s.run.waveClears++;
    game.bumpNoHitMultiplier();
    game.addScore(3000);
    director.rewardWave(pickups);
    sfx.waveClear();
    fx.spawnPopup(GAME_W / 2, 170, "NOT A SCRATCH!", "#52ff9c", 58);
  }

  // The last boss drops in, spoils everything and leaves.
  updateVisit(g, dt) {
    const { state: s, sfx, fx } = this.ctx;
    const { player: p } = s;
    const { visit } = g;
    const v = s.encounter.villain;
    visit.left -= dt;
    if (v) v.phase += dt;
    if (visit.step === "warn") {
      if (visit.left > 0) return;
      visit.step = "rush";
      s.encounter.villain = this.villain(-170, visit.y, AWAY);
      sfx.spinKick();
    } else if (visit.step === "rush") {
      v.x += VISIT.speed * dt;
      if (!visit.hit && Math.hypot(v.x - p.x, v.y - p.y) < v.r + p.hurtR) {
        visit.hit = true;
        this.hurt(false);
      }
      if (v.x < 700) return;
      Object.assign(visit, { step: "talk", left: VISIT.talk });
      Object.assign(v, { squash: 0.8, tiltV: 12 });
      v.pose.yaw = AT_YOU;
      v.say = "NO MORE SHOOTING! SWIM!";
      sfx.sneer();
      fx.triggerShake(0.2, 7);
    } else if (visit.step === "talk") {
      v.y += (Math.max(200, Math.min(400, v.y)) - v.y) * Math.min(1, dt * 4);
      if (visit.left > 0) return;
      visit.step = "leave";
      v.say = null;
      v.pose.yaw = AWAY;
      sfx.raspberry();
    } else {
      v.x += VISIT.speed * dt;
      if (v.x < GAME_W + 200) return;
      g.visit = s.encounter.villain = null;
      this.announce(g);
    }
  }

  /** Moves the ship while the water is high. */
  swim(dt) {
    const { player: p } = this.ctx.state;
    p.vy = Math.min(SWIM.fastest, p.vy + SWIM.sink * dt);
    p.y += p.vy * dt;
    if (p.vy > 0) p.dir = 1;
    if (p.y > TOP_BOUND + 1 && p.y < BOTTOM_BOUND - 1) return;
    p.y = Math.max(TOP_BOUND + 1, Math.min(BOTTOM_BOUND - 1, p.y));
    p.vy = 0;
  }
}

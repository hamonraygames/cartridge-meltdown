// Hold the button and your shape charges up; let go and it leaves its rail and punches along its row.
// Let go just as the ring is full and it hits much harder. Each shape has its own punch, see FORMS.
// Smashed birds stay in the air as long as you keep hitting them. Bosses get dizzy.
import { GAME_W, PLAYER_X, TOP_BOUND, BOTTOM_BOUND, isEnemyVulnerable } from "../config.js";
import { STEP } from "./Tutorial.js";

export const CHARGE = { wait: 0.2, time: 0.55, perfect: 0.24, longest: 1.8 }; // seconds
const SPEED = 2300;
export const LESSONS = 3; // smashes before the hints stop
const REST = 0.5; // seconds between two smashes
export const SLOWED = 0.45; // how fast the ship still moves while it charges
const LIFT = 95; // an uppercut reaches this far to each side
const JUGGLES = 5;
const JUGGLE_REST = 0.16;
const DIZZY_TIME = 3.4;
const WORDS = ["POW!", "BAM!", "WHAM!", "BONK!", "KAPOW!", "THWACK!"];

// One per shape tier. reach: half the height of the punch. stops: at the first thing it hits.
// quake: how far its blow is felt. fling: how fast its victims fly. bowls: how many others they take with them.
export const FORMS = [
  { name: "POKE!", reach: 26, stops: true, quake: 0, fling: 700, bowls: 3 },
  { name: "DRILL!", reach: 30, fling: 520, bowls: 2 },
  { name: "HAMMER!", reach: 40, stops: true, quake: 185, fling: 560, bowls: 3 },
  { name: "HOME RUN!", reach: 58, fling: 1050, bowls: 6 },
  { name: "BUZZSAW!", reach: 40, returns: true, fling: 480, bowls: 3 },
  { name: "COMET!", reach: 46, trail: 125, quake: 105, fling: 640, bowls: 4 }
];

export class Smash {
  constructor(ctx) {
    this.ctx = ctx;
  }

  // The button goes down or up.
  hold(down) {
    const { state: s } = this.ctx;
    const p = s.player;
    const playing = s.phase === "PLAYING" && !s.ui.paused && !s.combat.rescue && !s.memes.cut;
    if (!down) {
      if (playing && p.charge >= 0.4) this.launch(p.charge >= 1 && p.held - CHARGE.wait - CHARGE.time <= CHARGE.perfect);
      if (p.holding) this.ctx.tricks.onRelease();
      p.holding = false;
      p.held = p.charge = 0;
      return;
    }
    if (!playing) return;
    p.holding = true;
    p.held = 0;
  }

  get busy() {
    const { player: p, tutorial, encounter: { boss } } = this.ctx.state;
    return (tutorial && tutorial.step !== STEP.smash) || p.overdriveTimer > 0 || p.giant > 0.05 || p.smashRest > 0 || !!boss?.trick;
  }

  /** Returns true while the ship is off its rail and must not be moved by anything else. */
  update(dt) {
    const { player: p } = this.ctx.state;
    p.smashRest = Math.max(0, p.smashRest - dt);
    if (p.dash) return this.fly(dt);
    if (!p.holding || this.busy) {
      p.charge = 0;
      return false;
    }
    p.held += dt;
    const before = p.charge;
    p.charge = Math.min(1, Math.max(0, p.held - CHARGE.wait) / CHARGE.time);
    if (Math.floor(p.charge * 7) > Math.floor(before * 7)) this.ctx.sfx.chargeTick(p.charge);
    if (p.charge === 1 && before < 1) {
      this.ctx.sfx.chargeFull();
      this.ctx.fx.spawnRing(p.x, p.y, 70, 20, "#ffffff", 0.2);
    }
    if (p.held > CHARGE.wait + CHARGE.time + CHARGE.longest) this.hold(false);
    return false;
  }

  launch(perfect) {
    const { state: s, fx, sfx, game } = this.ctx;
    const p = s.player;
    const form = FORMS[p.tier];
    const { uppercut } = this.ctx.moves;
    p.dash = { form, uppercut, lifts: [], tier: p.tier, perfect, out: true, hits: 0, met: new Set(), nextTrail: p.x + 120, damage: (perfect ? 34 : 22) + p.tier * 6 };
    p.recoilX = 0;
    s.run.smashes++;
    if ((s.meta.data.counts.smashes || 0) < LESSONS) game.count("smashes");
    sfx.smashGo(perfect);
    fx.triggerShake(0.12, perfect ? 9 : 5);
    fx.spawnRing(p.x, p.y, 14, perfect ? 150 : 90, perfect ? "#ffe047" : "#ffffff", 0.3);
    fx.spawnPopup(p.x + (uppercut ? 130 : 40), Math.max(uppercut ? 120 : 0, p.y - 58), uppercut ? "UPPERCUT!" : perfect ? "PERFECT!" : form.name, uppercut ? "#ff8ad8" : perfect ? "#ffe047" : "#ffffff", uppercut ? 44 : 30);
  }

  fly(dt) {
    const { state: s, fx, pickups } = this.ctx;
    const p = s.player;
    const { dash } = p;
    for (const lift of dash.lifts) lift.left -= dt * 2.2;
    if (!dash.out) {
      p.x += (PLAYER_X - p.x) * Math.min(1, dt * 8);
      if (dash.form.returns) this.sweep(dash);
      if (p.x < PLAYER_X + 8) {
        p.x = PLAYER_X;
        p.dash = null;
        p.smashRest = REST;
      }
      return false;
    }
    p.x += SPEED * dt;
    this.sweep(dash);
    // Everything good on the row comes home with you.
    for (const k of pickups.list) if (k.type !== "sleigh" && k.x < p.x && k.x > PLAYER_X && Math.abs(k.y - p.y) < dash.form.reach + 24) k.homing = Math.min(k.homing ?? 0, 0);
    if (dash.form.trail && p.x > dash.nextTrail) {
      dash.nextTrail += dash.form.trail;
      this.quake(p.x, p.y, dash, "#ffe9a0");
    }
    fx.spawnParticles(p.x - 30, p.y, "#ffffff", 2, 120, -200);
    if (dash.out && p.x > GAME_W - 80) this.turnBack(dash);
    return true;
  }

  turnBack(dash) {
    dash.out = false;
    if (dash.form.returns) dash.met.clear();
  }

  // Hits everything the ship is touching right now.
  sweep(dash) {
    const { state: s, combat, fx } = this.ctx;
    const p = s.player;
    const { form } = dash;
    const touches = (x, y, r) => Math.abs(y - p.y) < form.reach + r && x > p.x - 60 - r && x < p.x + 46 + r;
    for (const e of s.entities.enemies) {
      if (e.hp <= 0 || dash.met.has(e) || !isEnemyVulnerable(e) || !touches(e.x, e.y, e.r * 0.8)) continue;
      this.strike(e, dash);
      if (!form.stops) continue;
      if (form.quake) this.quake(e.x, e.y, dash, "#8dffb0");
      this.turnBack(dash);
      break;
    }
    for (const t of s.entities.tumblers) if (touches(t.x, t.y, t.r)) this.keepUp(t);

    // Spikes go back where they came from, gold ones count as flipped.
    const coins = [];
    const spikes = s.entities.enemyBullets;
    for (let i = spikes.length - 1; i >= 0; i--) {
      const b = spikes[i];
      if (!touches(b.x, b.y, b.r)) continue;
      spikes.splice(i, 1);
      if (b.isParryOrb) {
        coins.push(b.coin);
        continue;
      }
      combat.addPlayerBullet(b.x, b.y, 950, (b.y - p.y) * 5, 7 + dash.tier * 1.5, 9, "#ffe047", "blast", true, 3);
      fx.spawnParticles(b.x, b.y, "#ffe047", 5, 200);
    }
    if (coins.length) combat.catchCoins(coins);

    const { boss } = s.encounter;
    if (!boss || boss.dying || dash.met.has(boss) || boss.x > GAME_W - 60) return;
    for (const w of boss.wings || []) {
      if (w.destroyed || w.hidden || dash.met.has(w) || !touches(boss.x + w.dx, boss.y + w.dy, w.r)) continue;
      dash.met.add(w);
      this.ctx.encounters.damageBossWing(w, dash.damage, boss.x + w.dx, boss.y + w.dy, "#ffe047");
      this.impact(boss.x + w.dx, boss.y + w.dy, dash);
    }
    if (touches(boss.x, boss.y, boss.r * 0.85)) this.punchBoss(boss, dash);
  }

  // Goes through shells and bubbles too.
  strike(e, dash) {
    dash.met.add(e);
    e.closed = e.bubbled = false;
    e.guard = 0;
    e.hp -= dash.damage;
    e.hitFlash = 0.14;
    e.squash = 1.5;
    e.knockX = 26;
    e.smashed = true;
    if (e.hp <= 0) {
      this.ctx.state.run.smashed++;
      e.launch = { vx: dash.form.fling * (0.85 + Math.random() * 0.3), vy: -200 - Math.random() * 220 };
      e.bowls = dash.form.bowls;
    }
    this.impact(e.x, e.y, dash);
    if (dash.uppercut) this.lift(e.x, dash);
  }

  // Time stops for a blink on every hit.
  impact(x, y, dash) {
    const { state: s, fx, sfx, game } = this.ctx;
    const n = dash.hits++;
    if (dash.uppercut && !n) this.ctx.moves.found("uppercuts");
    s.feedback.hitstop = Math.max(s.feedback.hitstop, dash.perfect ? 0.06 : 0.04);
    sfx.smashHit(n);
    game.addScore(250 * (n + 1));
    fx.triggerShake(0.16, Math.min(14, 7 + n * 2));
    fx.spawnRing(x, y, 10, 80, "#ffffff", 0.22);
    fx.spawnParticles(x, y, "#ffe047", 10, 380, 160);
    fx.spawnImpact(x, y, 42 + Math.min(24, n * 6), dash.perfect ? "#ffe047" : "#ffffff");
    if (n < 4) fx.spawnPopup(x + 10, y - 34, WORDS[(n + s.run.smashes) % WORDS.length], ["#ffe047", "#ff7ad9", "#7dffa5", "#8fe8ff"][n], 32 + n * 4);
  }

  quake(x, y, dash, color) {
    const { fx, sfx } = this.ctx;
    const { quake } = dash.form;
    sfx.bigBoom(2);
    fx.triggerShake(0.25, 11);
    fx.spawnRing(x, y, 16, quake, color, 0.35);
    fx.spawnRing(x, y, 10, quake * 0.6, "#ffffff", 0.25);
    fx.spawnParticles(x, y, color, 16, 340);
    this.shock(dash, (e) => Math.hypot(e.x - x, e.y - y) < quake + e.r, (e) => ({ vx: 260 + (e.x - x) * 2, vy: -420 }));
  }

  // Everyone above and below flies up, ready to be juggled.
  lift(x, dash) {
    this.ctx.sfx.uppercut();
    dash.lifts.push({ x, left: 1 });
    this.shock(dash, (e) => Math.abs(e.x - x) < LIFT, () => ({ vx: 40 + Math.random() * 90, vy: -560 - Math.random() * 120 }));
  }

  // Hurts everyone inside(e) that this punch has not met yet.
  shock(dash, inside, launch) {
    for (const e of this.ctx.state.entities.enemies) {
      if (e.hp <= 0 || dash.met.has(e) || !isEnemyVulnerable(e) || !inside(e)) continue;
      dash.met.add(e);
      e.closed = e.bubbled = false;
      e.guard = 0;
      e.hp -= dash.damage * 0.75;
      e.hitFlash = 0.12;
      e.squash = 1.3;
      e.smashed = true;
      if (e.hp <= 0) e.launch = launch(e);
    }
  }

  // ---- Bosses: enough punches and they see stars; then the next one is a finisher ----

  punchBoss(boss, dash) {
    const { state: s, fx, sfx, game } = this.ctx;
    dash.met.add(boss);
    const finisher = boss.dizzy;
    const shielded = boss.beat === "SHOWTIME";
    boss.hp -= dash.damage * (finisher ? 2.4 : 1);
    boss.hitFlash = 0.18;
    boss.squash = 1.6;
    boss.tiltV = 9;
    boss.x = Math.min(boss.targetX + 60, boss.x + (dash.perfect ? 60 : 38)); // pushed back, it cannot attack
    this.impact(boss.x - boss.r * 0.7, s.player.y, dash);
    this.turnBack(dash);
    if (finisher) {
      boss.dizzy = false;
      boss.beatTimer = 0.4;
      boss.punches = 0;
      s.feedback.hitstop = 0.16;
      fx.triggerSlowMo(0.6, 0.25);
      fx.triggerShake(0.6, 16);
      fx.triggerEdgeFlash("#ffe047", 0.4);
      for (const [r, life] of [[180, 0.3], [380, 0.5], [640, 0.75]]) fx.spawnRing(boss.x - boss.r, s.player.y, 16, r, "#ffe047", life);
      fx.spawnPopup(GAME_W / 2, 400, "FINISHER!", "#ffe047", 84);
      sfx.strike();
      sfx.bigBoom(5);
      game.addScore(5000);
      this.ctx.pickups.spawnBurst(boss.x - boss.r, s.player.y, 8);
      return;
    }
    boss.toughness ??= boss.mid ? 2 : 3;
    boss.punches = (boss.punches || 0) + (dash.perfect || dash.uppercut ? 2 : 1);
    if (boss.punches >= boss.toughness) return this.daze(boss);
    if (!shielded) return;
    sfx.shatter();
    fx.spawnBrokenPolygonShards(boss.x - boss.r, s.player.y, "#4ef2ff", 8);
  }

  daze(boss) {
    const { state: s, fx, sfx, game } = this.ctx;
    boss.punches = 0;
    boss.toughness++; // it learns
    boss.dizzy = true;
    boss.beat = "RECOVERY";
    boss.beatTimer = DIZZY_TIME;
    s.run.dizzied++;
    game.clearEnemyThreats();
    fx.triggerSlowMo(0.5, 0.35);
    fx.spawnPopup(boss.x - 40, boss.y - boss.r - 40, "SEEING STARS!", "#ffe98a", 44);
    sfx.dizzyBoss();
  }

  // ---- Juggling ----

  /** Knocks a bird that is already out back up. Five times and it bursts like a piñata. */
  keepUp(t) {
    if (!t.power || t.half || t.age < 0.1 || t.rest > 0) return;
    const { state: s, fx, sfx, game, pickups } = this.ctx;
    t.juggles = (t.juggles || 0) + 1;
    t.rest = JUGGLE_REST;
    t.age = 0.1;
    t.vy = -330 - Math.max(0, t.y - 300) * 0.9;
    t.vx = 70 + Math.random() * 60;
    t.spin = 14;
    t.hits = Math.max(t.hits, 1);
    s.run.bestJuggle = Math.max(s.run.bestJuggle, t.juggles);
    game.addScore(150 * t.juggles);
    sfx.juggle(t.juggles);
    fx.spawnParticles(t.x, t.y, "#ffd23f", 5, 220);
    if (t.juggles > 1) fx.spawnPopup(t.x, t.y - 26, `x${t.juggles}`, "#ffd23f", 18 + t.juggles * 5);
    if (t.juggles < JUGGLES) return;
    t.age = 99;
    fx.spawnPopup(t.x, Math.max(TOP_BOUND + 30, Math.min(BOTTOM_BOUND - 30, t.y)), "KEEPY-UPPY!", "#ff7ad9", 50);
    fx.spawnRing(t.x, t.y, 12, 150, "#ff7ad9", 0.4);
    fx.spawnParticles(t.x, t.y, "#ff7ad9", 24, 380);
    fx.triggerShake(0.25, 9);
    sfx.bigBoom(4);
    pickups.spawnBurst(t.x, t.y, 5, 1);
    this.ctx.combat.gainMomentum(10);
    for (const e of s.entities.enemies) {
      if (!isEnemyVulnerable(e) || Math.hypot(e.x - t.x, e.y - t.y) > 150) continue;
      e.hp -= t.power;
      e.hitFlash = 0.1;
    }
  }

  // Shots keep them in the air too, but only birds you smashed.
  juggle(t, dt) {
    t.rest = Math.max(0, (t.rest || 0) - dt);
    if (!t.smashed || t.half || t.rest > 0 || t.age < 0.1) return;
    if (this.ctx.state.entities.playerBullets.some((b) => Math.hypot(b.x - t.x, b.y - t.y) < t.r + b.r + 4)) this.keepUp(t);
  }
}

// One button, a different job for each boss. (The DJ's trick, the world flip, lives in updateBoss.)
//   egg    time it: bat the egg back until the boss misses
//   stare  hold still: any tap while it watches gets you shot
//   mash   go wild: break the Perfect Circle
//   pump   know when to stop: blow the duck up, but not too far
//   knock  keep the beat: knock on the door the way it knocks
//   jars   keep your eye on it: which jar has the golden egg?
//   stack  let go at the right time: drop pancakes on the chef's hat
//   pet    stop in time: pat the Don's cat, but not when it has had enough
//   tower  keep your balance: clowns pile up on your head, and every tap leans the other way
//   whirl  which way is up? The room keeps turning: tap when the furniture is on the floor
//   box    hold to block, let go to punch when he is out of breath
//   float  hold to rise, let go to sink: through the gaps between the potatoes
import { GAME_W, GAME_H, PARRY_RADIUS, random } from "../config.js";

const EGG_RETURNS = 4;
const STARE_WARN = 1.1;
const STARE_WATCH = 2;
const MASH_TAPS = 18;
const MASH_TIME = 6;
const STACK_NEED = 5;
const STACK_MISSES = 3;
const STACK_SLACK = 44; // how far off the middle a pancake may land
const JAR_SWAPS = 4;
const SWAP_TIME = 0.55;
const JAR_STEP = 0.75; // seconds the light stays on one jar
const PATS = 14;
const PAT_TIME = 0.17; // a hand can only go so fast
const MOODS = { offer: 2, calm: 1.1, warn: 0.5, cross: 1 }; // seconds
const SCRATCHES = 2;
export const CLOWNS = 7;
const CLOWN_TIME = 1.05; // seconds from one clown to the next
const TURNS = [-Math.PI / 2, 0, Math.PI / 2, Math.PI]; // the last one is right
const TURNS_NEED = 3;
const TURN_SLIPS = 2;
const TURN_BLINK = 0.2; // seconds after a turn when a tap was meant for the one before
const PUNCH = 0.62; // seconds from one punch to the next
const PUNCHES_NEED = 3;
const OPEN_TIME = 1.05;
const BLOCK_SLIPS = 2;
export const GATE = { x: 215, half: 92, wide: 34, count: 7, apart: 330, speed: 310 };
const FLOAT_SLIPS = 2;
const KNOCKS = [[0, 0.5, 1], [0, 0.5, 0.75, 1, 1.5]]; // seconds
const KNOCK_SLACK = 0.17; // seconds early or late that still count
const KNOCK_SLIPS = 2; // mistakes until it slams
export const PUMP = { from: 0.7, to: 0.94, tap: 0.12, leak: 0.15, hold: 1, time: 9 };

// Where the clown on floor i of the tower is.
export const clownAt = ({ lean }, p, i) => ({ x: p.x + Math.sin(lean * 0.9) * i ** 1.35 * 15, y: p.y - 14 - i * 31 * Math.cos(lean * 0.5) });

export class BossTricks {
  constructor(ctx) {
    this.ctx = ctx;
  }

  get trick() {
    const { boss } = this.ctx.state.encounter;
    return boss && !boss.dying ? boss.trick : null;
  }

  shout(text, color, size = 74) {
    this.ctx.fx.spawnPopup(GAME_W / 2, GAME_H * 0.32, text, color, size);
  }

  // The boss reached half health.
  onPhaseBreak(boss) {
    if (boss.bossType === "rex_cluck") this.startEgg(boss);
    else if (boss.bossType !== "dj_mirror" && boss.bossType !== "perfect_circle") boss.trickNext = !boss.mid;
  }

  // The boss is about to start a new attack. Returns true if it does a trick instead.
  onShowtimeEnd(boss) {
    if (!boss.trickNext || this.ctx.state.player.overdriveTimer > 0) return false;
    boss.trickNext = false;
    boss.trickIn = 2; // attacks until it tries again
    this.ctx.game.clearEnemyThreats();
    for (const e of this.ctx.state.entities.enemies) this.ctx.encounters.launch(e, 500, -200);
    if (boss.bossType === "admiral") this.startPump(boss);
    else if (boss.bossType === "hoo_door") this.startKnock(boss);
    else if (boss.bossType === "pharaoh") this.startJars(boss);
    else if (boss.bossType === "chef") this.startStack(boss);
    else if (boss.bossType === "don") this.startPet(boss);
    else if (boss.bossType === "honkleberry") this.startTower(boss);
    else if (boss.bossType === "lord_doze") this.startWhirl(boss);
    else if (boss.bossType === "big_pecks") this.startBox(boss);
    else if (boss.bossType === "overlord_omelet") this.startFloat(boss);
    else this.startStare(boss);
    return true;
  }

  startStare(boss) {
    boss.trick = { kind: "stare", left: STARE_WARN + STARE_WATCH, watching: false };
    this.ctx.sfx.stareWarn();
    this.shout("DON'T TAP!", "#ff3b5c");
  }

  startPump(boss) {
    boss.trick = { kind: "pump", steers: true, air: 0.1, held: 0, left: PUMP.time };
    this.ctx.sfx.bubbleGain();
    this.shout("PUMP IT UP!", "#8fe8ff", 70);
  }

  startKnock(boss) {
    boss.trick = { kind: "knock", steers: true, slips: 0 };
    this.nextKnocks(boss.trick, 0);
    this.shout("WHO'S THERE?", "#7dff6a", 70);
  }

  // It knocks first. Then it is your turn, with the same beat.
  nextKnocks(t, round) {
    const times = KNOCKS[round];
    Object.assign(t, { round, times, yours: false, at: -0.8, heard: 0, dots: times.map(() => "") });
  }

  // spots: where each jar stands, 0 to 2. up: how far they are lifted.
  startJars(boss) {
    const egg = Math.floor(random() * 3);
    boss.trick = { kind: "jars", steers: true, egg, spots: [0, 1, 2], up: 1, swaps: JAR_SWAPS + Math.min(3, boss.loop), wait: 1.5, light: -1, steps: 0 };
    this.ctx.sfx.shapeUp();
    this.shout("WATCH THE EGG!", "#ffcf4a", 64);
  }

  // The next pancake swings in from the edge (x) until you tap; then it falls (drop, 0 to 1).
  startStack(boss) {
    boss.trick = { kind: "stack", steers: true, tower: [], misses: 0, swing: -Math.PI / 2, x: -150, drop: 0, left: 14 };
    this.ctx.sfx.shapeUp();
    this.shout("DROP IT ON HIM!", "#ffd9a0", 60);
  }

  startPet(boss) {
    boss.trick = { kind: "pet", steers: true, mood: "offer", wait: MOODS.offer, pats: 0, pat: 0, scratches: 0, left: 16 };
    this.ctx.sfx.mumble();
    this.shout("I HAVE AN OFFER…", "#f3e4c0", 64);
  }

  // lean: -1 to 1, and past that they fall. push: which way it is going. jump: how far the next clown is, 0 to 1.
  startTower(boss) {
    boss.trick = { kind: "tower", steers: true, clowns: 0, jump: -0.6, lean: 0, push: random() < 0.5 ? -1 : 1 };
    this.ctx.sfx.honk();
    this.shout("CAN YOU GIVE US A LIFT?", "#ffd23f", 52);
  }

  startWhirl(boss) {
    boss.trick = { kind: "whirl", steers: true, angle: 0, wait: 2.4, since: 0, tapped: true, good: 0, slips: 0, turns: 0, missing: 0 };
    this.ctx.sfx.worldFlip();
    this.shout("WHICH WAY IS UP?", "#ffd98a", 66);
  }

  // left: punches still to come before he has to catch his breath. punch: how close the next one is, 0 to 1.
  startBox(boss) {
    boss.trick = { kind: "box", steers: true, left: 2, punch: 0, wait: 1.7, open: 0, hits: 0, slips: 0, rounds: 0 };
    this.ctx.sfx.ringBell();
    this.shout("HOLD TO BLOCK!", "#ffe047", 66);
  }

  startFloat(boss) {
    const gates = Array.from({ length: GATE.count }, (_, i) => ({ x: GAME_W + 230 + i * GATE.apart, gap: 160 + random() * 230, done: false }));
    boss.trick = { kind: "float", steers: true, gates, vy: 0, slips: 0, passed: 0 };
    this.ctx.sfx.beam();
    this.shout("HOLD TO FLOAT!", "#8dff6a", 66);
  }

  // The trick worked: a big hit, and time for more.
  win(boss, word, color, score) {
    const { state: s, fx, sfx, pickups, game } = this.ctx;
    boss.trick = null;
    boss.trickIn = 0;
    boss.hp -= boss.maxHp * 0.3;
    boss.shift = 0;
    boss.gates = boss.gates.filter((gate) => boss.hp >= boss.maxHp * gate); // earned, so nothing holds it back
    boss.hitFlash = 0.25;
    boss.beat = "RECOVERY";
    boss.beatTimer = 2.4;
    s.feedback.hitstop = 0.12;
    sfx.bigBoom(4);
    sfx.strike();
    fx.triggerShake(0.6, 15);
    fx.spawnRing(boss.x, boss.y, 20, 320, color, 0.5);
    pickups.spawnBurst(boss.x - 60, boss.y, 12);
    this.shout(word, color, 82);
    game.addScore(score);
  }

  lose(boss, word) {
    boss.trick = null;
    this.shout(word, "#ff3b5c", 70);
    this.ctx.state.player.invuln = 0;
    this.ctx.combat.damagePlayer();
  }

  // Flies the ship to a place in front of the boss and holds it there.
  steer(boss, gap, dt, y = GAME_H / 2) {
    const { player: p } = this.ctx.state;
    boss.y += (y - boss.y) * Math.min(1, dt * 5);
    p.x += (boss.x - gap - p.x) * Math.min(1, dt * 9);
    p.y += (boss.y - p.y) * Math.min(1, dt * 9);
  }

  // The last hit on the Perfect Circle. Returns true if the fight is not over yet.
  onLastHit(boss) {
    if (boss.bossType !== "perfect_circle" || boss.broken) return false;
    const { state: s, fx, sfx, game } = this.ctx;
    boss.hp = 1;
    boss.dizzy = false;
    if (boss.trick?.kind === "mash") return true; // shots that were still in the air
    boss.trick = { kind: "mash", steers: true, taps: 0, need: MASH_TAPS, left: MASH_TIME };
    s.player.overdriveTimer = 0;
    game.clearEnemyThreats();
    sfx.giant();
    fx.triggerSlowMo(0.5, 0.3);
    this.shout("BREAK IT!", "#ffe047", 84);
    return true;
  }

  startEgg(boss) {
    boss.trick = { kind: "egg", x: boss.x - 70, y: boss.y, speed: 330, dir: -1, returns: 0, need: EGG_RETURNS + Math.min(3, boss.loop), spin: 0 };
    this.ctx.sfx.eggHit(0);
    this.shout("EGG TENNIS!", "#fff1d0", 70);
  }

  /** Returns true when the tap was used up and must not flip the ship. */
  onTap() {
    const t = this.trick;
    if (!t) return false;
    const { state: s, sfx } = this.ctx;
    const p = s.player;
    if (t.kind === "box" || t.kind === "float") return true; // these care about holding
    if (t.kind === "egg" && t.dir < 0 && Math.hypot(t.x - p.x, t.y - p.y) < PARRY_RADIUS + 46) {
      this.returnEgg(t);
    } else if (t.kind === "stare" && t.watching) {
      sfx.laserFire();
      this.lose(s.encounter.boss, "SAW YOU!");
    } else if (t.kind === "mash") {
      this.mash(t);
      return true;
    } else if (t.kind === "pump") {
      this.pump(t);
      return true;
    } else if (t.kind === "knock") {
      if (t.yours) this.knock(t);
      return true;
    } else if (t.kind === "jars") {
      if (t.light >= 0 && t.picked === undefined) this.pickJar(t);
      return true;
    } else if (t.kind === "stack") {
      if (!t.drop) {
        t.drop = 0.01;
        sfx.slip();
      }
      return true;
    } else if (t.kind === "pet") {
      if (t.mood !== "offer" && t.pat <= 0) this.pet(t);
      return true;
    } else if (t.kind === "tower") {
      t.push = -t.push;
      sfx.boing();
      return true;
    } else if (t.kind === "whirl") {
      if (!t.tapped && t.since > TURN_BLINK) this.stopRoom(t);
      return true;
    }
    return false;
  }

  // The button came up.
  onRelease() {
    const t = this.trick;
    if (t?.kind !== "box" || t.open <= 0) return;
    const { state: s, sfx, fx, game } = this.ctx;
    const { boss } = s.encounter;
    const { x, y } = boss;
    t.open = 0;
    t.hits++;
    t.left = 2 + t.hits;
    t.wait = 0.8;
    s.player.x += 130;
    s.feedback.hitstop = 0.09;
    boss.squash = 2;
    boss.hitFlash = 0.15;
    game.addScore(600 * t.hits);
    sfx.smashHit(t.hits);
    fx.triggerShake(0.35, 13);
    fx.spawnImpact(x - boss.r * 0.6, y - 20, 90, "#ffe047");
    fx.spawnPopup(x - 60, y - boss.r - 10, ["POW!", "WHAM!", "KAPOW!"][t.hits - 1], "#ffe047", 56);
    if (t.hits < PUNCHES_NEED) return;
    sfx.ringBell();
    this.win(boss, "KNOCKOUT!", "#ffe047", 4000);
  }

  returnEgg(t) {
    const { fx, sfx, game } = this.ctx;
    t.dir = 1;
    t.returns++;
    t.speed *= 1.2;
    game.addScore(400 * t.returns);
    sfx.eggHit(t.returns);
    fx.triggerShake(0.16, 7);
    fx.triggerSlowMo(0.12, 0.4);
    fx.spawnRing(t.x, t.y, 14, 110, "#fff1d0", 0.3);
    fx.spawnPopup(t.x + 60, t.y - 50, `${t.returns}!`, "#ffe047", 30 + t.returns * 5);
  }

  mash(t) {
    const { state: s, fx, sfx, game } = this.ctx;
    const { boss } = s.encounter;
    t.taps++;
    boss.squash = 1.2;
    boss.hitFlash = 0.06;
    s.player.x -= 34;
    game.addScore(300);
    sfx.mash(t.taps / t.need);
    fx.triggerShake(0.14, 5 + t.taps * 0.6);
    fx.spawnBrokenPolygonShards(boss.x - boss.r * 0.7, boss.y, t.taps % 2 ? "#ffcf3f" : "#b678ff", 3);
    fx.spawnParticles(boss.x - boss.r * 0.7, boss.y, "#ffffff", 6, 280);
    if (t.taps < t.need) return;
    boss.trick = null;
    boss.broken = true;
    boss.hp = 0;
    game.addScore(Math.round(t.left * 2000));
  }

  knock(t) {
    const { state: s, fx, sfx } = this.ctx;
    const { boss } = s.encounter;
    const i = t.times.findIndex((time, k) => !t.dots[k] && Math.abs(time - t.at) <= KNOCK_SLACK);
    s.player.x += 60;
    if (i < 0) return this.slip(t);
    t.dots[i] = "good";
    boss.squash = 1;
    sfx.knock(i);
    fx.spawnRing(boss.x - boss.r, boss.y, 10, 70, "#7dff6a", 0.25);
    this.ctx.game.addScore(300);
  }

  pickJar(t) {
    t.picked = t.spots.indexOf(t.light);
    t.wait = 0.7;
    this.ctx.state.player.x += 60;
    this.ctx.sfx.plop();
  }

  pet(t) {
    const { state: s, sfx, fx, game } = this.ctx;
    t.pat = PAT_TIME;
    if (t.mood === "calm") {
      t.pats++;
      game.addScore(250);
      sfx.purr(t.pats / PATS);
    } else if (t.mood === "cross") {
      sfx.catHiss();
      fx.triggerShake(0.25, 9);
      fx.triggerEdgeFlash("#ff3b5c", 0.2);
      t.pats = Math.max(0, t.pats - 3);
      if (++t.scratches >= SCRATCHES) this.lose(s.encounter.boss, "NO MANNERS!");
    }
  }

  stopRoom(t) {
    const { state: s, sfx, fx, game } = this.ctx;
    const { boss } = s.encounter;
    t.tapped = true;
    t.wait = Math.max(t.wait, 0.5);
    if (t.angle !== Math.PI) {
      sfx.shieldClink();
      fx.triggerEdgeFlash("#ff3b5c", 0.2);
      if (++t.slips >= TURN_SLIPS) this.lose(boss, "STILL WRONG!");
      return;
    }
    // Now he is the one who is upside down.
    t.good++;
    boss.squash = 2;
    boss.hitFlash = 0.15;
    game.addScore(600);
    sfx.bonk();
    fx.triggerShake(0.3, 12);
    fx.spawnPopup(boss.x, boss.y - boss.r, ["BONK!", "OW!", "MY HEAD!"][t.good - 1], "#ffd98a", 50);
  }

  slip(t) {
    this.ctx.sfx.shieldClink();
    this.ctx.fx.triggerShake(0.12, 6);
    if (++t.slips >= KNOCK_SLIPS) this.lose(this.ctx.state.encounter.boss, "GO AWAY!");
  }

  pump(t) {
    const { state: s, fx, sfx } = this.ctx;
    const { boss } = s.encounter;
    t.air += PUMP.tap;
    s.player.squashY = 0.6;
    sfx.pump(t.air);
    fx.spawnRing(s.player.x, s.player.y, 10, 46, "#8fe8ff", 0.2);
    if (t.air <= 1) return;
    fx.spawnJuiceSplatter(boss.x - 80, boss.y, "#8fe8ff");
    sfx.bubblePop();
    this.lose(boss, "TOO MUCH!");
  }

  /** Returns true while the trick replaces the boss's normal attacks. */
  update(boss, dt) {
    const t = this.trick;
    // How far the duck is blown up, and how fast it spins once it lets go.
    boss.air += ((t?.air || 0) - boss.air) * Math.min(1, dt * (t ? 14 : 2));
    boss.spin = t ? 0 : Math.max(0, boss.spin - dt * 0.6);
    if (!t) return false;
    if (t.kind === "egg") this.updateEgg(boss, t, dt);
    else if (t.kind === "stare") this.updateStare(boss, t, dt);
    else if (t.kind === "pump") this.updatePump(boss, t, dt);
    else if (t.kind === "knock") this.updateKnock(boss, t, dt);
    else if (t.kind === "jars") this.updateJars(boss, t, dt);
    else if (t.kind === "stack") this.updateStack(boss, t, dt);
    else if (t.kind === "pet") this.updatePet(boss, t, dt);
    else if (t.kind === "tower") this.updateTower(boss, t, dt);
    else if (t.kind === "whirl") this.updateWhirl(boss, t, dt);
    else if (t.kind === "box") this.updateBox(boss, t, dt);
    else if (t.kind === "float") this.updateFloat(boss, t, dt);
    else this.updateMash(boss, t, dt);
    return true;
  }

  updateEgg(boss, t, dt) {
    const { state: s, combat, fx, sfx } = this.ctx;
    const p = s.player;
    const goal = t.dir < 0 ? p : boss;
    t.x += t.dir * t.speed * dt;
    // It always finds you, so only the timing matters.
    t.y += (goal.y - t.y) * Math.min(1, dt * 7);
    t.spin += t.dir * t.speed * 0.012 * dt;

    if (t.dir < 0 && p.overdriveTimer > 0 && t.x < p.x + 110) {
      this.returnEgg(t);
    } else if (t.dir < 0 && t.x < p.x + 24) {
      boss.trick = null;
      fx.spawnJuiceSplatter(p.x, p.y, "#ffd23f");
      sfx.juiceSplat(1);
      combat.damagePlayer();
    } else if (t.dir > 0 && t.x > boss.x - boss.r) {
      boss.squash = 1.4;
      if (t.returns < t.need) {
        t.dir = -1;
        sfx.eggHit(t.returns);
        fx.triggerShake(0.1, 5);
        return;
      }
      fx.spawnJuiceSplatter(boss.x, boss.y, "#ffd23f");
      fx.spawnJuiceSplatter(boss.x - 40, boss.y + 40, "#fff1d0");
      this.win(boss, "OMELETTE!", "#ffd23f", 4000);
    }
  }

  updateStare(boss, t, dt) {
    t.left -= dt;
    if (!t.watching && t.left <= STARE_WATCH) {
      t.watching = true;
      this.ctx.sfx.stare();
    }
    // A gun pod broken by a late shot drops a coin; nothing may force a tap now.
    if (t.watching) this.ctx.game.clearEnemyThreats();
    if (t.left > 0) return;
    boss.trick = null;
    boss.beat = "RECOVERY";
    boss.beatTimer = 2.6;
    this.ctx.sfx.shapeUp();
    this.ctx.game.addScore(2500);
    this.ctx.pickups.spawnBurst(boss.x - 60, boss.y, 8);
    this.shout("NICE NERVES!", "#52ff9c", 64);
  }

  // Keep the air in the green for a moment and it lets go.
  updatePump(boss, t, dt) {
    this.steer(boss, 270, dt);
    t.air = Math.max(0, t.air - PUMP.leak * dt);
    const good = t.air >= PUMP.from && t.air <= PUMP.to;
    t.held = good ? t.held + dt : 0;
    t.left -= dt;
    if (t.held >= PUMP.hold) {
      boss.spin = 1.5;
      this.ctx.sfx.deflate();
      this.win(boss, "PFFFFFT!", "#8fe8ff", 4000);
    } else if (t.left <= 0) {
      boss.trick = null;
      this.shout("IT LEAKED!", "#ff5fd2", 64);
    }
  }

  updateKnock(boss, t, dt) {
    this.steer(boss, 190, dt);
    t.at += dt;
    const end = t.times.at(-1) + 0.45;
    if (!t.yours) {
      if (t.at >= t.times[t.heard]) {
        boss.squash = 1.2;
        this.ctx.sfx.knock(t.heard++, 0.6);
      }
      if (t.at < end) return;
      Object.assign(t, { yours: true, at: -0.9 });
      return;
    }
    const late = t.times.findIndex((time, i) => !t.dots[i] && t.at > time + KNOCK_SLACK);
    if (late >= 0) {
      t.dots[late] = "bad";
      this.slip(t);
    } else if (t.at >= end) {
      if (t.round + 1 < KNOCKS.length) this.nextKnocks(t, t.round + 1);
      else this.win(boss, "COME IN!", "#7dff6a", 4000);
    }
  }

  // Shows the egg, shuffles, then a light walks along the jars until you tap.
  updateJars(boss, t, dt) {
    const { sfx } = this.ctx;
    this.steer(boss, 465, dt);
    t.wait -= dt;
    const open = t.picked !== undefined || (!t.pair && t.light < 0 && t.wait > 0.5);
    t.up += ((open ? 1 : 0) - t.up) * Math.min(1, dt * 12);
    if (t.pair) t.slide = Math.min(1, 1 - t.wait / SWAP_TIME);
    if (t.wait > 0) return;

    if (t.picked !== undefined) {
      if (t.picked === t.egg) this.win(boss, "GOOD EYE!", "#ffcf4a", 4000);
      else this.lose(boss, "EMPTY!");
      return;
    }
    if (t.pair) {
      const [a, b] = t.pair;
      [t.spots[a], t.spots[b]] = [t.spots[b], t.spots[a]];
      t.pair = null;
    }
    if (t.swaps > 0) {
      t.swaps--;
      const still = Math.floor(random() * 3);
      t.pair = [0, 1, 2].filter((jar) => jar !== still);
      t.slide = 0;
      t.wait = SWAP_TIME;
      sfx.slip();
    } else if (t.steps++ < 9) {
      if (t.light < 0) this.shout("WHICH ONE?", "#ffcf4a", 64);
      t.light = (t.light + 1) % 3;
      t.wait = JAR_STEP;
      sfx.starChange(t.light);
    } else {
      boss.trick = null;
      this.shout("TOO SLOW!", "#ff5fd2", 64);
    }
  }

  updateStack(boss, t, dt) {
    const { sfx, fx } = this.ctx;
    this.steer(boss, 330, dt, GAME_H / 2 + 80);
    t.left -= dt;
    if (!t.drop) {
      t.swing += dt * (2.5 + t.tower.length * 0.25);
      t.x = Math.sin(t.swing) * 150;
      if (t.left > 0) return;
      boss.trick = null;
      this.shout("GONE COLD!", "#ff5fd2", 64);
      return;
    }
    t.drop += dt * 3;
    if (t.drop < 1) return;
    t.drop = 0;
    t.swing = -Math.PI / 2;
    if (Math.abs(t.x) > STACK_SLACK) {
      sfx.shieldClink();
      if (++t.misses >= STACK_MISSES) this.lose(boss, "HE ATE THEM!");
      return;
    }
    t.tower.push(t.x);
    boss.squash = 1.5;
    sfx.plop();
    sfx.starChange(t.tower.length);
    fx.triggerShake(0.12, 5);
    this.ctx.game.addScore(300);
    if (t.tower.length >= STACK_NEED) this.win(boss, "PANCAKED!", "#ffd9a0", 4000);
  }

  updatePet(boss, t, dt) {
    const { sfx } = this.ctx;
    this.steer(boss, 400, dt);
    t.pat -= dt;
    t.wait -= dt;
    t.left -= dt;
    if (t.pats >= PATS) {
      sfx.meow();
      this.win(boss, "WHO'S A GOOD BOY?", "#ffb36a", 4000);
    } else if (t.left <= 0) {
      boss.trick = null;
      this.shout("CAT NAP TIME!", "#ff5fd2", 64);
    } else if (t.wait <= 0) {
      if (t.mood === "offer") {
        this.shout("PET MY CAT.", "#ffb36a", 84);
        sfx.meow();
      }
      t.mood = { offer: "calm", calm: "warn", warn: "cross", cross: "calm" }[t.mood];
      t.wait = MOODS[t.mood] + (t.mood === "calm" ? random() * 0.9 : 0);
      if (t.mood === "warn") sfx.growl();
    }
  }

  updateTower(boss, t, dt) {
    const { sfx, fx, game } = this.ctx;
    this.steer(boss, 400, dt, GAME_H / 2 + 110);
    if (t.clowns) t.lean += (t.push * 0.5 + t.lean * 0.7) * dt;
    t.jump += dt / CLOWN_TIME;
    if (Math.abs(t.lean) >= 1) {
      this.dropClowns(t, Math.sign(t.lean));
      this.lose(boss, "TIMBER!");
    } else if (t.jump >= 1 && t.clowns === CLOWNS) {
      this.dropClowns(t, 1);
      sfx.honk();
      this.win(boss, "CLOWNFALL!", "#ffd23f", 4000);
    } else if (t.jump >= 1) {
      t.jump = 0;
      t.clowns++;
      t.lean += (random() - 0.5) * 0.3;
      sfx.plop();
      sfx.starChange(t.clowns);
      fx.triggerShake(0.1, 4);
      game.addScore(300);
    }
  }

  dropClowns(t, way) {
    const { player: p } = this.ctx.state;
    for (let i = 1; i <= t.clowns; i++) {
      const { x, y } = clownAt(t, p, i);
      this.ctx.state.entities.tumblers.push({ archetype: "giggles", x, y, vx: way * (120 + i * 75), vy: -260 - i * 20, r: 20, rot: 0, spin: way * 8, hits: 0, power: 0, chain: 0, age: 0 });
    }
    this.ctx.sfx.whee();
  }

  updateWhirl(boss, t, dt) {
    this.steer(boss, 400, dt);
    t.wait -= dt;
    t.since += dt;
    if (t.wait > 0) return;
    if (t.good >= TURNS_NEED) {
      this.win(boss, "GOOD MORNING!", "#ffd98a", 4000);
    } else if (t.turns++ > 15) {
      boss.trick = null;
      this.shout("HE SLEPT THROUGH IT!", "#ff5fd2", 62);
    } else {
      if (t.turns === 1) this.shout("TAP WHEN IT LOOKS NORMAL!", "#ffffff", 61);
      const others = TURNS.filter((turn) => turn !== t.angle);
      t.angle = t.missing >= 3 ? Math.PI : others[Math.floor(random() * others.length)];
      t.missing = t.angle === Math.PI ? 0 : t.missing + 1;
      Object.assign(t, { tapped: false, since: 0, wait: 1.05 - t.good * 0.12 });
      this.ctx.sfx.slip();
    }
  }

  updateBox(boss, t, dt) {
    const { state: s, sfx, fx, game } = this.ctx;
    const { player: p } = s;
    this.steer(boss, 250, dt);
    t.wait -= dt;
    if (t.open > 0) {
      t.open -= dt;
      if (t.open > 0) return;
      t.left = 2;
      t.wait = 0.5;
    }
    if (t.rounds > 6) {
      boss.trick = null;
      this.shout("DRAW!", "#ff5fd2", 64);
      return;
    }
    if (t.wait > 0) return;
    t.punch += dt / PUNCH;
    if (t.punch < 1) return;
    t.punch = 0;
    t.side = !t.side;
    p.x -= 26;
    if (p.holding) {
      sfx.pan(1);
      fx.triggerShake(0.12, 5);
      fx.spawnRing(p.x + 40, p.y, 12, 70, "#8fe8ff", 0.25);
      game.addScore(200);
    } else {
      sfx.smashHit(0);
      fx.triggerShake(0.3, 11);
      fx.triggerEdgeFlash("#ff3b5c", 0.2);
      fx.spawnImpact(p.x + 20, p.y, 60, "#ff5c77");
      if (++t.slips >= BLOCK_SLIPS) return this.lose(boss, "DOWN YOU GO!");
    }
    if (--t.left > 0) return;
    t.open = OPEN_TIME;
    t.rounds++;
    sfx.shapeUp();
  }

  updateFloat(boss, t, dt) {
    const { state: s, sfx, fx, game } = this.ctx;
    const { player: p } = s;
    boss.y += (GAME_H / 2 - boss.y) * Math.min(1, dt * 5);
    p.x += (GATE.x - p.x) * Math.min(1, dt * 9);
    t.vy = Math.max(-270, Math.min(270, t.vy + (p.holding ? -950 : 750) * dt));
    p.y += t.vy * dt;
    if (p.y < 80 || p.y > GAME_H - 52) {
      p.y = Math.max(80, Math.min(GAME_H - 52, p.y));
      t.vy = 0;
    }
    if (p.holding) fx.spawnParticles(p.x - 6, p.y + 20, "#8dff6a", 1, 90);
    for (const gate of t.gates) {
      gate.x -= GATE.speed * dt;
      if (gate.done || gate.x > p.x + GATE.wide) continue;
      if (Math.abs(p.y - gate.gap) > GATE.half - 14) {
        gate.done = gate.hit = true;
        sfx.bonk();
        fx.triggerShake(0.3, 12);
        fx.spawnImpact(p.x + 20, p.y, 60, "#ff5c77");
        if (++t.slips >= FLOAT_SLIPS) return this.lose(boss, "SPUD FACE!");
      } else if (gate.x < p.x - GATE.wide) {
        gate.done = true;
        t.passed++;
        sfx.starChange(t.passed);
        game.addScore(400);
      }
    }
    if (t.gates.at(-1).done) this.win(boss, "OVER EASY!", "#ffd23f", 4000);
  }

  updateMash(boss, t, dt) {
    const { state: s, sfx } = this.ctx;
    const p = s.player;
    boss.hp = 1;
    this.steer(boss, 165, dt);
    p.giant += (0.45 - p.giant) * Math.min(1, dt * 6);
    t.left -= dt;
    if (t.left > 0) return;
    // Too slow: it pulls itself together and you try again.
    boss.trick = null;
    boss.hp = boss.maxHp * 0.18;
    boss.beat = "SHOWTIME";
    boss.beatTimer = 1;
    p.invuln = 1.5;
    sfx.worldFlip();
    this.shout("IT HEALED!", "#ff5fd2", 64);
  }
}

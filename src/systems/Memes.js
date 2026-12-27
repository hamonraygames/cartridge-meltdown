// Running gags. Like Funny.js they never make the game harder.
import { GAME_W, GAME_H, SHAPE_TIERS, isEnemyVulnerable } from "../config.js";
import { t } from "../i18n.js";
import { CALM } from "./springs.js";

const STORIES = [
  ["YEP. THAT'S ME.", "I bet you have questions."],
  ["I CAN EXPLAIN.", "Actually, no. I can't."],
  ["PLOT TWIST:", "I did not dodge."],
  ["AND THAT, KIDS,", "is why we tap the screen."],
  ["IT WAS A GOOD PLAN.", "It was not a good plan."]
];
const STORY_TIME = 2.6;
const DRAMA = [["boss", "YOU!"], ["hero", "ME?"], ["boss", "YES, YOU!"], ["hero", "…ME?"]];
const SHOT = 0.6;
const KEVINS = ["KEVIN", "KEVIN JR.", "KEVIN'S MUM", "KEVIN'S LAWYER", "KEVIN'S TWIN", "ANOTHER KEVIN"];
const NOT_KEVIN = ["jelly", "bones"]; // they come back after a knock-out
const RESPECTS = 5;
const HORNS = ["OH MY CLUCK!", "GET PLUCKED!", "360 NO BEAK!", "OMELETTE COMBO!"];
const HORN_KILLS = 7; // within a second
const COOL_TIME = 5.5;
const VIOLIN_TIME = 5;
const STONKS_TIME = 2.6;
const FINE_TIME = 5;
// Said once a run, when a number gets there.
const NUMBERS = [
  ["score", 9001, "IT'S OVER 9,000!", "#ffb12e"],
  ["kills", 67, "SIX SEVEN!", "#7dff6a"],
  ["fruit", 69, "NICE.", "#ff8fc4"]
];
const WOW = [["SUCH CORNER", 250, 130, "#ff8fc4"], ["MUCH TAP", 660, 170, "#8fe8ff"], ["VERY BIRD", 330, 400, "#ffd23f"], ["WOW", 720, 370, "#7dff6a"]];
const NOT_A_PIGEON = ["tiki", "shelly", "jelly", "soap", "plunger", "cauldron", "cobra", "sphinx", "donut", "popcorn", "dough", "meatball", "cuckoo", "gift", "scarab", "punchbag", "space_cow", "beamer", "holly", "gulp"];

export function createMemes() {
  return {
    cut: null, // the game stands still: { kind: "story" or "drama", left, lines or focus and text }
    cool: 0, // each of these is seconds left
    violin: 0,
    stonks: 0,
    fine: 0,
    grave: null // { x, name, left, taps }
  };
}

export class Memes {
  constructor(ctx) {
    this.ctx = ctx;
    this.deaths = 0;
    this.kevins = 0;
    this.horns = 0;
    this.reset();
  }

  get now() {
    return this.ctx.state.memes;
  }

  reset() {
    Object.assign(this.now, createMemes());
    this.kevin = null;
    this.kevinWorld = -1;
    this.kills = [];
    this.hornAt = 0;
    this.seen = new Set(); // what happens once a run
    this.giant = false;
    this.boss = null;
  }

  once(what) {
    return !this.seen.has(what) && !!this.seen.add(what);
  }

  // ---- The game stands still ----

  /** Returns true when the hero has something to say before the run ends. */
  tellStory() {
    if (this.deaths++ % 3) return false;
    this.now.cut = { kind: "story", left: STORY_TIME, lines: STORIES[((this.deaths - 1) / 3) % STORIES.length] };
    this.ctx.sfx.scratch();
    return true;
  }

  updateCut(dt) {
    const { cut } = this.now;
    cut.left -= dt;
    if (cut.kind === "drama") this.cutTo(Math.floor((DRAMA.length * SHOT - cut.left) / SHOT));
    if (cut.left <= 0) this.endCut();
  }

  cutTo(shot) {
    const { cut } = this.now;
    if (shot === cut.shot || !DRAMA[shot]) return;
    [cut.focus, cut.text] = DRAMA[shot];
    cut.shot = shot;
    this.ctx.sfx.dramatic(shot);
  }

  // Panic taps are not a wish to skip.
  onTap() {
    const { cut } = this.now;
    const all = cut.kind === "story" ? STORY_TIME : DRAMA.length * SHOT;
    if (all - cut.left > 0.5) this.endCut();
  }

  endCut() {
    const { kind } = this.now.cut;
    this.now.cut = null;
    if (kind === "story") this.ctx.combat.die();
  }

  // ---- Every step of the game ----

  update(dt) {
    const { state: s } = this.ctx;
    for (const key of ["cool", "violin", "stonks", "fine"]) this.now[key] = Math.max(0, this.now[key] - dt);
    this.watchBoss(s.encounter.boss);
    this.watchKevin(dt);
    this.watchGrave(dt);
    this.watchNumbers(s, dt);
    const giant = s.player.overdriveTimer > 0;
    if (giant && !this.giant) this.nope();
    this.giant = giant;
  }

  watchNumbers({ run, player: p, entities, encounter }, dt) {
    const { fx, sfx } = this.ctx;
    for (const [what, need, text, color] of NUMBERS) {
      if (run[what] < need || !this.once(text)) continue;
      fx.spawnPopup(GAME_W / 2, 170, text, color, 64);
      sfx.airHorn();
    }
    if (run.noHitMult >= 5 && this.once("stonks")) {
      this.now.stonks = STONKS_TIME;
      sfx.stonks();
    }
    if (p.tier === SHAPE_TIERS.length - 1 && this.once("wow")) {
      for (const [text, x, y, color] of WOW) fx.spawnPopup(x, y, text, color, 40);
      sfx.wow();
    }
    // One hit from the end, and quite calm about it.
    this.worry = p.tier === 0 && !p.hasBubble ? (this.worry || 0) + dt : 0;
    if (this.worry > 1.5 && this.once("fine")) this.now.fine = FINE_TIME;
    const odd = !encounter.boss && entities.enemies.find((e) => e.stage === "HOLD" && NOT_A_PIGEON.includes(e.archetype) && e.x > 480 && isEnemyVulnerable(e));
    if (odd && this.once("pigeon")) fx.spawnPopup(odd.x, odd.y - odd.r - 34, "IS THIS A PIGEON?", "#ffffff", 32);
  }

  onHurt(multiplier) {
    this.unhurt = false;
    if (multiplier < 3 || this.now.violin) return;
    this.now.violin = VIOLIN_TIME;
    this.ctx.sfx.sadViolin();
  }

  wearShades() {
    this.now.cool = COOL_TIME;
    this.ctx.sfx.cool();
  }

  watchBoss(boss) {
    const { state: s } = this.ctx;
    if (boss && boss !== this.boss) this.unhurt = true;
    if (boss?.dying && this.boss && !this.bossDown && this.unhurt) this.wearShades();
    this.bossDown = !!boss?.dying;
    this.boss = boss;
    const arrived = boss && !boss.mid && !boss.dying && !boss.trick && boss.x <= boss.targetX + 8;
    if (!arrived || CALM || !s.meta.data.shake || !this.once("drama")) return;
    this.now.cut = { kind: "drama", left: DRAMA.length * SHOT, shot: -1 };
    this.cutTo(0);
  }

  // One bird a world cannot wait.
  watchKevin(dt) {
    const { state: s, fx, sfx, pickups } = this.ctx;
    const { kevin } = this;
    if (kevin) {
      if (kevin.hp <= 0) {
        this.now.grave = { x: Math.max(330, Math.min(GAME_W - 360, kevin.x)), name: kevin.kevin, left: 4, taps: 0 };
        sfx.sadViolin();
        this.kevin = null;
      } else if (!s.entities.enemies.includes(kevin)) {
        fx.spawnPopup(GAME_W / 2, 150, t("{} MADE IT?!", kevin.kevin), "#52ff9c", 46);
        pickups.spawnBurst(430, kevin.y, 5);
        sfx.whee();
        this.kevin = null;
      } else {
        kevin.exitVx = Math.max(-430, kevin.exitVx - 620 * dt);
      }
      return;
    }
    if (s.era.id === this.kevinWorld || s.encounter.beatIndex < 2 || s.encounter.boss) return;
    const flock = s.entities.enemies.filter((e) => e.stage === "HOLD" && !NOT_KEVIN.includes(e.archetype) && !e.isBloater && !e.isWheelCore && !e.wheelCoreId && !e.closed && !e.bubbled && e.x > 520 && isEnemyVulnerable(e));
    if (flock.length < 4) return;
    this.kevinWorld = s.era.id;
    this.kevin = flock[0];
    Object.assign(this.kevin, { kevin: KEVINS[this.kevins++ % KEVINS.length], stage: "SWOOP", slotY: this.kevin.y, exitVx: 170, waveAmp: 0, waveFreq: 0 });
    fx.spawnPopup(GAME_W / 2, 150, t("{}, NO!", this.kevin.kevin), "#ffd23f", 58);
    sfx.gasp();
    for (const e of flock) e.squash = 1;
  }

  // He means well, so running into him does not hurt.
  bump(e) {
    if (e.sorry) return;
    e.sorry = true;
    e.squash = 1;
    this.ctx.fx.spawnPopup(e.x + 90, e.y - 40, "OOPS. SORRY!", "#ffd23f", 30);
    this.ctx.sfx.boing();
  }

  watchGrave(dt) {
    const { grave } = this.now;
    if (!grave || (grave.left -= dt) > 0) return;
    this.now.grave = null;
    if (grave.taps < RESPECTS) return;
    this.ctx.pickups.spawnBurst(grave.x, 330, 6, 1);
    this.ctx.fx.spawnPopup(grave.x, 330, t("THANK YOU. — {}", grave.name), "#fff3b0", 30);
    this.ctx.sfx.power();
  }

  payRespects() {
    const { grave } = this.now;
    if (!grave) return;
    grave.taps++;
    this.ctx.game.addScore(100);
    this.ctx.fx.spawnPopup(grave.x + ((grave.taps * 37) % 90) - 45, 400, "F", "#ffffff", 34);
  }

  // Sees a giant, goes home.
  nope() {
    const { state: s, fx, sfx } = this.ctx;
    const bird = s.entities.enemies.find((e) => e.stage === "HOLD" && !e.isBloater && !e.isWheelCore && !e.wheelCoreId && e.x > 560 && isEnemyVulnerable(e));
    if (!bird) return;
    Object.assign(bird, { nope: true, stage: "LOOT", holdTimer: 0, slotY: bird.y - Math.sin(bird.phase * 0.75) * 165 });
    fx.spawnPopup(bird.x, bird.y - 60, "NOPE.", "#ffffff", 44);
    sfx.nope();
  }

  onKnockOut(e) {
    const { state: s, fx, sfx } = this.ctx;
    const { runTime } = s.run;
    this.kills = this.kills.filter((t) => runTime - t < 1);
    this.kills.push(runTime);
    if (runTime < this.hornAt || this.kills.length < HORN_KILLS) return;
    this.hornAt = runTime + 30;
    fx.spawnPopup(GAME_W / 2, GAME_H * 0.3, HORNS[this.horns++ % HORNS.length], "#7dff6a", 76);
    for (let i = 0; i < 6; i++) fx.spawnPopup(e.x + Math.cos(i * 2.4) * (30 + i * 22), e.y + Math.sin(i * 2.4) * (30 + i * 18), "×", "#ffffff", 52);
    fx.triggerShake(0.5, 12);
    sfx.airHorn();
  }
}

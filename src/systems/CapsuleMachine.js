// When a run ends, each token buys one turn of a toy capsule machine. Every capsule holds something good.
//   ready  tap to turn the crank    roll  the capsule wobbles    open  look what you got    done  the score card
import { ITEMS } from "../wardrobe.js";
import { PRIZES, TOKEN_FRUIT, PAGE_PRIZE, DOUBLE_PRIZE, WEAPONS } from "../config.js";

const hidden = (meta) => ITEMS.filter((item) => item.need[0] === "capsule" && !meta.data.got[item.id]);
const ROLL_TIME = 1.6;

export class CapsuleMachine {
  constructor(ctx) {
    this.ctx = ctx;
  }

  get bonus() {
    return this.ctx.state.ui.bonus;
  }

  get running() {
    return !!this.bonus && this.bonus.stage !== "done";
  }

  start() {
    const { run, ui } = this.ctx.state;
    if (run.tokens) ui.bonus = { stage: "ready", left: 0, prize: null };
  }

  onTap() {
    const { bonus, ctx: { state: s, game } } = this;
    if (bonus.stage === "roll") this.open();
    else if (bonus.prize?.id === "revive") game.revive();
    else if (s.run.tokens) this.turn();
    else this.finish();
  }

  // The prize is yours, and saved, before the capsule opens.
  turn() {
    const { state: s, sfx } = this.ctx;
    s.run.tokens--;
    s.ui.bonus = { stage: "roll", left: ROLL_TIME, prize: this.draw() };
    s.feedback.gameOverLockout = 0.3;
    sfx.crank();
  }

  draw() {
    const { run, meta } = this.ctx.state;
    const pool = PRIZES.filter((p) => (run.daily === null || p.daily) && !(p.id === "revive" && run.revived) && !meta.data.headStart[p.id] && !(p.id === "item" && !hidden(meta).length));
    const capsules = pool.flatMap((p) => Array(p.chance).fill(p));
    const prize = capsules[Math.floor(Math.random() * capsules.length)];
    if (prize.id === "sticker") return this.drawSticker(prize);
    if (prize.id === "item") return this.drawItem(prize);
    if (prize.fruit) this.addFruit(prize.fruit);
    if (prize.headStart) {
      meta.data.headStart[prize.id] = true;
      meta.save();
    }
    return prize;
  }

  drawItem(prize) {
    const { meta } = this.ctx.state;
    const items = hidden(meta);
    const { id, icon, name } = items[Math.floor(Math.random() * items.length)];
    this.ctx.game.count(id);
    return { ...prize, icon, note: name };
  }

  drawSticker(prize) {
    const { era, meta } = this.ctx.state;
    const { id, name, fresh, pageDone } = meta.drawSticker(era.id, false);
    const fruit = (fresh ? 0 : DOUBLE_PRIZE) + (pageDone ? PAGE_PRIZE : 0);
    this.addFruit(fruit);
    return { ...prize, icon: id, name: fresh ? "NEW STICKER!" : "STICKER!", note: pageDone ? "Album page done!" : name, fruit };
  }

  addFruit(fruit) {
    this.ctx.state.run.fruit += fruit;
    this.ctx.game.bankFruit();
  }

  update(dt) {
    if (this.bonus?.stage === "roll" && (this.bonus.left -= dt) <= 0) this.open();
  }

  open() {
    const { state: s, sfx } = this.ctx;
    this.bonus.stage = "open";
    s.feedback.gameOverLockout = 0.4;
    sfx.bubblePop();
    if (this.bonus.prize.id === "revive") sfx.rescued();
    else sfx.power();
  }

  skip() {
    if (this.bonus.stage === "roll" || this.ctx.state.feedback.gameOverLockout > 0) return;
    this.cashTokens();
    this.finish();
  }

  cashTokens() {
    const { run } = this.ctx.state;
    if (!run.tokens) return;
    this.addFruit(run.tokens * TOKEN_FRUIT);
    run.tokens = 0;
  }

  finish() {
    this.bonus.stage = "done";
    this.ctx.state.feedback.gameOverLockout = 0.5;
  }

  // Uses up what the last run won for this one.
  giveHeadStart() {
    const { state: { player: p, meta }, combat, pickups } = this.ctx;
    const { shape, weapon } = meta.data.headStart;
    if (!shape && !weapon) return;
    if (shape) combat.gainTier();
    if (weapon) {
      pickups.takeWeapon({ weapon: WEAPONS.findIndex((w) => w.id === "thunder") });
      p.weaponTimer *= 2; // the first enemies take a while to arrive
    }
    pickups.celebrate({ name: "HEAD START!", color: "#5ff0d0" });
    meta.data.headStart = {};
    meta.save();
  }
}

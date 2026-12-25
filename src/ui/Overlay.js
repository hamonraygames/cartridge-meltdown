// Title screen, HUD and game-over card (HTML). Read-only, like Renderer.
import { SHAPE_TIERS, ERAS, formatTime } from "../config.js";
import { WAVES } from "../director/EvilGenius.js";

const $ = (id) => document.getElementById(id);
const icon = (name) => `./assets/icons/${name}.png`;
const img = (name, cls = "") => `<img class="${cls}" src="${icon(name)}" alt="" />`;

// Writes to the DOM only when a value changes.
function text(el, value) {
  if (el.textContent !== value) el.textContent = value;
}
function style(el, prop, value) {
  if (el.style.getPropertyValue(prop) !== value) el.style.setProperty(prop, value);
}
function html(el, value) {
  if (el.shown !== value) el.innerHTML = el.shown = value;
}
function source(el, name) {
  if (el.shown !== name) el.src = icon((el.shown = name));
}

// Restarts a CSS animation.
function kick(el, name) {
  el.classList.remove(name);
  void el.offsetWidth;
  el.classList.add(name);
}

export class Overlay {
  constructor() {
    this.root = $("ui");
    html($("hearts"), img("heart").repeat(SHAPE_TIERS.length));
    this.hearts = [...$("hearts").children];
    this.tier = 1;
    this.count = 0;
  }

  render(state) {
    if (this.root.dataset.phase !== state.phase) {
      this.root.dataset.phase = state.phase;
      this.count = 0;
    }
    const best = state.run.bestScore;
    text($("best"), best > 0 ? best.toLocaleString() : "–");
    $("muteBtn").classList.toggle("muted", state.ui.muted);
    if (state.phase === "PLAYING") this.hud(state);
    if (state.phase === "GAMEOVER") this.gameOver(state);
  }

  hud(state) {
    const { player: p, run, era, ui, feedback: fb, tutorial } = state;
    this.root.toggleAttribute("data-tutorial", !!tutorial);
    if (tutorial) this.practice(tutorial, p);

    // One heart per hit you can still take.
    if (p.tier !== this.tier) {
      kick($("hearts"), p.tier > this.tier ? "gain" : "lose");
      this.tier = p.tier;
    }
    this.hearts.forEach((heart, i) => heart.classList.toggle("on", i <= p.tier));
    $("hearts").classList.toggle("danger", p.tier === 0 && !p.hasBubble);

    const last = SHAPE_TIERS.length - 1;
    source($("nextShape"), `hero_${SHAPE_TIERS[Math.min(p.tier + 1, last)].sides}`);
    style($("shapeFill"), "width", `${p.tier === last ? 100 : Math.round((p.tierKills / SHAPE_TIERS[p.tier].killsToNext) * 100)}%`);

    $("shield").classList.toggle("ready", p.hasBubble);
    style($("shield"), "--fill", (p.hasBubble ? 1 : p.parryBubbleProgress / 3).toFixed(2));
    const boost = p.overdriveTimer > 0;
    $("boost").classList.toggle("ready", boost);
    style($("boost"), "--fill", (boost ? p.overdriveTimer / 7.5 : p.momentum / 100).toFixed(2));

    text($("score"), Math.floor(run.score).toLocaleString());
    text($("mult"), `x${run.noHitMult}`);
    $("mult").classList.toggle("show", run.noHitMult > 1);
    style($("mult"), "scale", (1 + Math.max(0, fb.multPopTimer) * 0.6).toFixed(2));

    // Waves as dots on a road that ends at the boss.
    const boss = state.encounter.boss;
    const wave = state.encounter.beatIndex;
    html($("track"), WAVES[era.id].map((_, i) => `<i class="${boss || i < wave - 1 ? "done" : i === wave - 1 ? "now" : ""}"></i>`).join("") +
      img(ERAS[era.id].bossType, boss ? "now" : ""));

    $("boss").classList.toggle("show", !!boss && !boss.dying);
    if (boss) {
      const width = `${Math.max(0, (boss.hp / boss.maxHp) * 100).toFixed(1)}%`;
      source($("bossFace"), boss.bossType);
      style($("bossFill"), "width", width);
      style($("bossLag"), "width", width);
      $("boss").classList.toggle("shielded", boss.beat === "SHOWTIME");
    }

    $("card").classList.toggle("show", ui.cardTimer > 0);
    text($("cardNumber"), `WORLD ${era.id + 1}`);
    text($("cardName"), era.name);
  }

  // A hand taps beside the ship whenever the game is waiting for you.
  practice(t, p) {
    const asking = t.frozen || t.step === 0 || (t.step === 2 && t.spawned);
    $("hand").classList.toggle("show", asking);
    $("keys").classList.toggle("show", asking);
    if (asking) {
      style($("hand"), "--y", String(Math.round(p.y)));
      style($("keys"), "--y", String(Math.round(p.y)));
    }
    [...$("steps").children].forEach((dot, i) => dot.classList.toggle("done", i < t.step));
  }

  gameOver({ run, feedback, encounter }) {
    this.count += (run.score - this.count) * 0.12;
    if (run.score - this.count < 5) this.count = run.score;
    text($("finalScore"), Math.floor(this.count).toLocaleString());
    source($("overFace"), `hero_${SHAPE_TIERS[run.peakTier].sides}`);
    text($("record"), run.isNewBest ? "NEW BEST!" : `BEST ${run.bestScore.toLocaleString()}`);
    $("record").classList.toggle("new", run.isNewBest);
    $("again").classList.toggle("wait", feedback.gameOverLockout > 0);

    // The road through all four worlds, filled up to where you fell.
    const waves = WAVES[run.highestEra].length;
    const inWorld = encounter.boss ? waves : Math.max(0, encounter.beatIndex - 1);
    const done = run.bossesCracked >= ERAS.length ? 100 : ((run.highestEra + inWorld / (waves + 0.6)) / ERAS.length) * 100;
    html($("journey"), `<div class="road"><i style="width:${done.toFixed(1)}%"></i></div>` +
      ERAS.map((era, i) => img(era.bossType, i < run.bossesCracked ? "beaten" : i === run.highestEra ? "here" : "")).join(""));

    const stats = [["clock", formatTime(run.runTime).slice(0, 5)], ["flame", `x${run.maxNoHitMult}`], ["coin", run.perfectFlips]];
    html($("stats"), stats.map(([name, value]) => `<div>${img(name)}<dd>${value}</dd></div>`).join(""));
  }
}

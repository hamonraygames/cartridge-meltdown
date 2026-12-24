// Title screen, HUD and game-over card (HTML). Read-only, like Renderer.
import { SHAPE_TIERS, STYLE_RANKS, ERAS, formatTime } from "../config.js";

const $ = (id) => document.getElementById(id);

// Writes to the DOM only when a value changes.
function text(el, value) {
  if (el.textContent !== value) el.textContent = value;
}
function style(el, prop, value) {
  if (el.style.getPropertyValue(prop) !== value) el.style.setProperty(prop, value);
}

function shapeIcon(sides, color) {
  const n = sides === 8 ? 16 : sides;
  const points = sides === 1
    ? "11,0 -8,-8 -3,0 -8,8"
    : Array.from({ length: n }, (_, i) => {
        const r = sides === 8 && i % 2 ? 6 : 10;
        const a = (i / n) * Math.PI * 2;
        return `${(Math.cos(a) * r).toFixed(1)},${(Math.sin(a) * r).toFixed(1)}`;
      }).join(" ");
  return `<svg viewBox="-12 -12 24 24"><polygon points="${points}" fill="${color}" stroke="#2b1650" stroke-width="2.5" stroke-linejoin="round"/></svg>`;
}

export class Overlay {
  constructor() {
    this.root = $("ui");
    $("pips").innerHTML = SHAPE_TIERS.map((t) => shapeIcon(t.sides, t.color)).join("");
    this.pips = [...$("pips").children];
    this.shownStats = "";
  }

  render(state) {
    if (this.root.dataset.phase !== state.phase) this.root.dataset.phase = state.phase;
    const best = state.run.bestScore;
    text($("best"), best > 0 ? `Best: ${best.toLocaleString()}` : "");
    if (state.phase === "PLAYING") this.hud(state);
    if (state.phase === "GAMEOVER") this.gameOver(state);
  }

  hud(state) {
    const { player: p, run, era, ui, feedback: fb, combat } = state;
    const tier = SHAPE_TIERS[p.tier];

    this.pips.forEach((pip, i) => {
      pip.classList.toggle("on", i <= p.tier);
      pip.classList.toggle("now", i === p.tier);
    });
    style($("bubble"), "--fill", String(p.hasBubble ? 1 : p.parryBubbleProgress / 3));

    const danger = p.tier === 0 && !p.hasBubble;
    const max = p.tier === SHAPE_TIERS.length - 1;
    text($("shapeText"), danger ? "1 HIT LEFT!" : max ? "MAX SHAPE!" : "NEXT SHAPE");
    style($("shapeFill"), "width", `${danger || max ? 100 : Math.round((p.tierKills / tier.killsToNext) * 100)}%`);
    style($("shapeFill"), "background", danger ? "#ff2a55" : tier.color === "#ffffff" ? "#ffcf3f" : tier.color);

    const od = p.overdriveTimer > 0;
    text($("momentumText"), od ? `OVERDRIVE ${p.overdriveTimer.toFixed(1)}s` : "MOMENTUM");
    style($("momentumFill"), "width", `${Math.round(od ? (p.overdriveTimer / 7.5) * 100 : p.momentum)}%`);
    style($("momentumFill"), "background", od ? "#ffcf3f" : "#3fd8f5");

    const boss = state.encounter.boss;
    text($("stage"), era.name);
    text($("wave"), boss ? "BOSS FIGHT" : `Wave ${Math.min(3, Math.max(1, state.encounter.beatIndex))} of 3`);
    text($("score"), Math.floor(run.score).toLocaleString());
    text($("mult"), `x${run.noHitMult}`);
    style($("mult"), "background", run.noHitMult >= 4 ? "#ffcf3f" : run.noHitMult >= 2 ? "#4fe88a" : "#d9d2ee");
    style($("mult"), "scale", (1 + Math.max(0, fb.multPopTimer) * 0.45).toFixed(2));
    text($("time"), formatTime(run.runTime));

    const rank = STYLE_RANKS[combat.parryStyleRank];
    text($("rank"), rank.name);
    style($("rank"), "color", rank.color);

    $("toast").classList.toggle("show", ui.tickerTimer > 0 && fb.victoryBannerTimer <= 0);
    text($("toastTitle"), ui.tickerTitle);
    text($("toastSub"), ui.tickerSub);

    $("banner").classList.toggle("show", fb.victoryBannerTimer > 0);
    text($("bannerName"), `${fb.victoryBannerName} CRACKED!`);
    text($("bannerBonus"), `Victory bonus +${fb.victoryBannerBonus}`);

    $("boss").classList.toggle("show", !!boss && !boss.dying);
    if (boss) {
      const wings = boss.wings ? `  •  Wings ${boss.wings.filter((w) => !w.destroyed).length}/2` : "";
      text($("bossName"), `${boss.name} — Loop ${boss.loop + 1}${wings}`);
      style($("bossFill"), "width", `${Math.max(0, (boss.hp / boss.maxHp) * 100).toFixed(1)}%`);
      style($("bossFill"), "background", boss.beat === "RECOVERY" ? "#ffcf3f" : boss.phaseBroken ? "#ff7a1a" : "#ff5c8a");
    }
  }

  gameOver({ run, combat, feedback }) {
    text($("finalScore"), Math.floor(run.score).toLocaleString());
    text($("record"), run.isNewBest ? "★ New personal best! ★" : `Best: ${run.bestScore.toLocaleString()}`);
    style($("again"), "opacity", feedback.gameOverLockout > 0 ? "0.35" : "1");

    text($("tip"), run.bossesCracked >= 4
      ? "All 4 cursed bosses cracked! Paste your card on itch.io and challenge friends!"
      : run.bossesCracked > 0
        ? "One more try — parry Gold Orbs and climb all the way to MATH GOD!"
        : "So close! Chain-pop Juice Bloaters inside formations to rocket up in power!");

    const stats = [
      ["TIME", formatTime(run.runTime)],
      ["PEAK STREAK", `x${run.maxNoHitMult}`],
      ["WAVES", run.waveClears],
      ["PERFECT FLIPS", run.perfectFlips],
      ["BOSSES", run.bossesCracked],
      ["WINGS", run.wingsDestroyed],
      ["PEAK SHAPE", SHAPE_TIERS[run.peakTier].name],
      ["STYLE", STYLE_RANKS[combat.peakStyleRank].name || "—"],
      ["WORLD", ERAS[run.highestEra].name]
    ];
    const html = stats.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join("");
    if (html !== this.shownStats) $("stats").innerHTML = this.shownStats = html;
  }
}

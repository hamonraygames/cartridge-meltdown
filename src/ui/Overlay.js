// Title screen, HUD and game-over card (HTML). Read-only, like Renderer.
import { ITEMS, NEEDS } from "../wardrobe.js";
import { SHAPE_TIERS, ERAS, STAGES, PERKS, LETTERS, STICKERS, TOKEN_FRUIT, formatTime } from "../config.js";
import { bellySize } from "../systems/CombatSystem.js";
import { CALM } from "../systems/springs.js";
import { STEP, lessonText } from "../systems/Tutorial.js";
import { today } from "../systems/Meta.js";
import { t } from "../i18n.js";
import { WAVES } from "../director/EvilGenius.js";

const $ = (id) => document.getElementById(id);
const icon = (name) => `./assets/icons/${name}.png`;
export const img = (name, cls = "") => `<img class="${cls}" src="${icon(name)}" alt="" />`;

const TOKEN = `<svg class="token"><use href="#token" /></svg>`;

// Writes to the DOM only when a value changes.
function text(el, value) {
  value = t(value);
  if (el.textContent !== value) el.textContent = value;
}
function style(el, prop, value) {
  if (el.style.getPropertyValue(prop) !== value) el.style.setProperty(prop, value);
}
export function html(el, value) {
  if (el.shown !== value) el.innerHTML = el.shown = value;
}
function source(el, name) {
  if (el.shown !== name) el.src = icon((el.shown = name));
}

function bump(el) {
  if (!CALM) el.animate({ scale: [1, 1.22, 0.93, 1] }, 260);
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
    html($("hearts"), SHAPE_TIERS.map(({ sides }) => img(`hero_${sides}`)).join(""));
    this.hearts = [...$("hearts").children];
    this.tier = 1;
    this.count = 0;
    this.kills = 0;
    this.belly = 0;
    this.coins = 0;
    this.frame = 0;
  }

  render(state) {
    if (this.root.dataset.phase !== state.phase) {
      this.root.dataset.phase = state.phase;
      this.count = 0;
    }
    const best = state.run.bestScore;
    text($("best"), best > 0 ? best.toLocaleString() : "–");
    if ((this.root.dataset.panel || null) !== state.ui.panel) {
      if (state.ui.panel) this.root.dataset.panel = state.ui.panel;
      else delete this.root.dataset.panel;
      $("resetBtn").classList.remove("sure");
    }
    if (state.ui.panel === "settings") this.settings(state.meta.data);
    if (state.ui.panel === "album") this.album(state.meta);
    text($("albumCount"), `${state.meta.stickerCount}/${STICKERS.flat().length}`);
    const { bonus } = state.ui;
    const stage = bonus ? bonus.stage : "";
    if (this.root.dataset.bonus !== stage) this.root.dataset.bonus = stage;
    this.root.toggleAttribute("data-paused", state.ui.paused);
    this.root.toggleAttribute("data-focus", !!(state.combat.rescue || state.memes.cut));
    if (state.ui.paused || state.phase === "GAMEOVER") this.goals(state.ui.goals || state.meta.goals(state.run));
    if (state.phase === "TITLE") this.title(state.meta);
    if (state.phase === "PLAYING") this.hud(state);
    if (stage && stage !== "done") this.machine(bonus, state.run.tokens);
    else if (state.phase === "GAMEOVER") this.gameOver(state);
  }

  machine({ stage, prize }, tokens) {
    html($("tokensLeft"), TOKEN.repeat(tokens));
    text($("skipBonusBtn"), tokens ? `SKIP: +${tokens * TOKEN_FRUIT} FRUIT` : "SKIP");
    if (stage === "ready") text($("bonusPlay"), "TURN!");
    if (prize) source($("prizeIcon"), prize.icon); // loads while the capsule still rolls
    if (stage !== "open") return;
    text($("prizeName"), prize.name);
    html($("prizeNote"), t(prize.note) + (prize.fruit ? ` <b>+${prize.fruit}</b>${img("fruit_cherry")}` : ""));
    text($("bonusPlay"), prize.id === "revive" ? "KEEP GOING" : tokens ? "TURN AGAIN" : "OK!");
  }

  goals(goals) {
    html($("goals"), `<strong>${t("GOALS")}</strong>${goals.map(({ goal, now, done }) => `<div class="${done ? "done" : ""}">${img(goal.icon)}<p>${t(goal.text)}
      <span class="bar"><i style="width:${Math.round((now / goal.need) * 100)}%"></i></span></p><b>${img("fruit_cherry")}${goal.fruit}</b></div>`).join("")}`);
    $("goals").hidden = !goals.length;
  }

  settings({ music, sound, muted, buzz, shake }) {
    for (const [key, level] of [["music", music], ["sound", sound]]) {
      const value = String(muted ? 0 : Math.round(level * 10));
      if ($(`${key}Range`).value !== value) $(`${key}Range`).value = value;
      style($(`${key}Range`), "--fill", `${value * 10}%`);
    }
    $("buzzToggle").classList.toggle("on", buzz);
    $("shakeToggle").classList.toggle("on", shake);
  }

  album({ data: { stickers } }) {
    html($("pages"), STICKERS.map((page, i) => {
      const got = page.filter(([id]) => stickers[id]).length;
      return `<div class="page ${got === page.length ? "full" : ""}"><p>${t(ERAS[i].name)}<b>${got}/${page.length}</b></p>${page.map(([id, name]) => {
        const n = stickers[id];
        return `<figure class="${n ? "got" : ""}">${img(id)}<figcaption>${n ? t(name) : "???"}</figcaption>${n > 1 ? `<b>x${n}</b>` : ""}</figure>`;
      }).join("")}</div>`;
    }).join(""));
  }

  title(meta) {
    const { daily, got, counts } = meta.data;
    const fresh = ITEMS.filter((item) => meta.isNew(item)).length;
    text($("wardrobeNote"), `${Object.keys(got).length}/${ITEMS.length}`);
    text($("newItems"), fresh ? String(fresh) : "");
    $("wardrobeHand").classList.toggle("show", fresh > 0 && !counts.fittings);
    const { streak } = meta;
    const best = daily[today()];
    $("dailyBtn").disabled = ERAS.some((era) => era.loading); // its doors must be the same for everyone
    html($("dailyNote"), `${best ? best.toLocaleString() : t(meta.twist.name)}${streak ? ` · ${img("flame")}${streak}` : ""}`);
  }

  hud(state) {
    const { player: p, run, era, ui, feedback: fb, tutorial } = state;
    this.root.toggleAttribute("data-tutorial", !!tutorial);
    this.root.toggleAttribute("data-lives", !!tutorial?.life);
    if (tutorial) this.practice(tutorial, p);

    // The shapes you still have, one per hit you can take.
    if (p.tier !== this.tier) {
      kick($("hearts"), p.tier > this.tier ? "gain" : "lose");
      this.tier = p.tier;
    }
    this.hearts.forEach((heart, i) => heart.classList.toggle("on", i <= p.tier));
    this.hearts.forEach((heart, i) => heart.classList.toggle("now", i === p.tier));
    $("hearts").classList.toggle("danger", p.tier === 0 && !p.hasBubble);

    if (p.tierKills > this.kills) bump($("nextShape"));
    if (p.parryBubbleProgress > this.coins) bump($("shield").firstElementChild);
    this.kills = p.tierKills;
    this.coins = p.parryBubbleProgress;

    const last = SHAPE_TIERS.length - 1;
    source($("nextShape"), `hero_${SHAPE_TIERS[Math.min(p.tier + 1, last)].sides}`);
    style($("shapeFill"), "width", `${p.tier === last ? 100 : Math.round((p.tierKills / SHAPE_TIERS[p.tier].killsToNext) * 100)}%`);

    $("shield").classList.toggle("ready", p.hasBubble);
    style($("shield"), "--fill", (p.hasBubble ? 1 : p.parryBubbleProgress / 3).toFixed(2));
    const boost = p.overdriveTimer > 0;
    html($("belly"), img("drumstick").repeat(bellySize(p)));
    [...$("belly").children].forEach((snack, i) => snack.classList.toggle("on", boost || i < p.full));
    $("belly").classList.toggle("ready", boost);
    if (p.full > this.belly) bump($("belly"));
    this.belly = p.full;

    // It never stops counting, and every new number is a new page layout.
    if (this.frame++ % 4 === 0) text($("score"), Math.floor(run.score).toLocaleString());
    const mult = run.noHitMult * (p.double > 0 ? 2 : 1);
    text($("mult"), `x${mult}`);
    $("mult").classList.toggle("show", mult > 1);
    $("mult").classList.toggle("double", p.double > 0);
    html($("letters"), run.letters ? LETTERS.map((l, i) => img(l.model, i < run.letters ? "on" : "")).join("") : "");
    style($("mult"), "scale", (1 + Math.max(0, fb.multPopTimer) * 0.6).toFixed(2));

    if (run.fruit !== this.fruit) bump($("fruit").parentElement);
    this.fruit = run.fruit;
    text($("fruit"), String(run.fruit));
    html($("tokens"), TOKEN.repeat(run.tokens));

    html($("perks"), PERKS.filter((k) => p.perks[k.id]).map((k) => `<span>${img(k.model)}${p.perks[k.id] > 1 ? `<b>${p.perks[k.id]}</b>` : ""}</span>`).join(""));
    $("cinema").classList.toggle("show", !!ui.cinema);
    $("cinema").classList.toggle("film", ui.film || (!!tutorial && !tutorial.life));
    if (ui.cinema) {
      const [quote, critic] = ui.cinema.review;
      text($("quote"), `“${t(quote)}”`);
      text($("critic"), critic);
    }
    const [toast] = ui.toasts;
    $("toast").classList.toggle("show", !!toast);
    if (toast) html($("toast"), `${img(toast.icon)}<span>${t(toast.text)}</span>${toast.fruit ? `<b>+${toast.fruit}</b>${img("fruit_cherry")}` : ""}`);

    // Waves as dots on a road that ends at the boss.
    const boss = state.encounter.boss;
    const atBoss = boss && !boss.mid;
    const wave = state.encounter.beatIndex;
    html($("track"), WAVES[era.id].map((_, i) => `<i class="${atBoss || i < wave - 1 ? "done" : i === wave - 1 ? "now" : ""}"></i>`).join("") +
      img(ERAS[era.id].bossType, atBoss ? "now" : ""));

    $("boss").classList.toggle("show", !!boss && !boss.dying);
    if (boss) {
      const width = `${Math.max(0, (boss.hp / boss.maxHp) * 100).toFixed(1)}%`;
      source($("bossFace"), boss.bossType);
      style($("bossFill"), "width", width);
      style($("bossLag"), "width", width);
      $("boss").classList.toggle("shielded", boss.beat === "SHOWTIME");
    }

    $("card").classList.toggle("show", ui.cardTimer > 0);
    $("card").classList.toggle("foe", ui.cardBoss);
    const day = run.daily === null ? "" : `${t("DAILY")} ${t(state.meta.twist.name)} · `;
    text($("cardNumber"), ui.cardBoss ? "BOSS" : `${day}${run.loop ? `${t(`ROUND ${run.loop + 1}`)} · ` : ""}${t(`WORLD ${run.route.length}`)}`);
    text($("cardName"), ui.cardBoss ? era.bossName : era.name);
  }

  // A hand taps beside the ship whenever the game is waiting for you.
  practice(t, p) {
    const asking = (!!lessonText(t, p) && t.step !== STEP.risk) || (t.step === STEP.smash && p.charge > 0);
    $("hand").classList.toggle("press", t.step === STEP.smash);
    $("hand").classList.toggle("show", asking);
    $("keys").classList.toggle("show", asking);
    if (asking) {
      style($("hand"), "--y", String(Math.round(p.y)));
      style($("keys"), "--y", String(Math.round(p.y)));
    }
  }

  gameOver({ run, feedback, encounter, era: world, meta, ui, funny }) {
    if (feedback.gameOverLockout < 0.4) this.count += (run.score - this.count) * 0.12;
    if (run.score - this.count < 5) this.count = run.score;
    text($("finalScore"), Math.floor(this.count).toLocaleString());
    source($("overFace"), `hero_${SHAPE_TIERS[run.peakTier].sides}`);
    const best = run.daily === null ? run.bestScore : meta.data.daily[run.daily];
    text($("record"), run.isNewBest ? (run.daily === null ? "NEW BEST!" : "BEST TODAY!") : `BEST ${best.toLocaleString()}`);

    // How close the next item is.
    const next = meta.nextItem;
    $("prizeRow").hidden = !next;
    if (next) {
      const { now, need } = meta.progress(next);
      const [what] = next.need;
      source($("prizeShadow"), next.icon);
      style($("prizeFill"), "width", `${Math.round((now / need) * 100)}%`);
      html($("prizeLeft"), `${need - now}${img((NEEDS[what] || [what])[0])}`);
    }

    const [won] = ui.newItems;
    $("unlock").hidden = !won;
    if (won) {
      if ($("unlockIcon").shown !== won.icon) kick($("unlock"), "fresh");
      source($("unlockIcon"), won.icon);
      text($("unlockName"), won.name);
      text($("unlockMore"), ui.newItems.length > 1 ? `+${ui.newItems.length - 1}` : "");
    }
    $("record").classList.toggle("new", run.isNewBest);
    text($("again"), funny.quip || "PLAY AGAIN");
    $("again").classList.toggle("wait", feedback.gameOverLockout > 0);

    // The road through this run's worlds, filled up to where you fell. The ones after it are a surprise.
    const waves = WAVES[world.id].length;
    const inWorld = encounter.boss && !encounter.boss.mid ? waves : Math.max(0, encounter.beatIndex - 1);
    const stage = run.route.length - 1;
    const done = ((stage + inWorld / (waves + 0.6)) / STAGES) * 100;
    html($("journey"), `<div class="road"><i style="width:${done.toFixed(1)}%"></i></div>` +
      Array.from({ length: STAGES }, (_, i) => (i > stage ? "<b>?</b>" : img(ERAS[run.route[i]].bossType, i < stage ? "beaten" : "here"))).join(""));

    const stats = [["clock", formatTime(run.runTime).slice(0, 5)], ["coin", run.perfectFlips], ["fruit_cherry", run.fruit]];
    html($("stats"), stats.map(([name, value]) => `<div>${img(name)}<dd>${value}</dd></div>`).join(""));
  }
}

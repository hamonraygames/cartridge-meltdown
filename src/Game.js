/**
 * LAST CORNER: SHAPE UP! — Game.js
 * ---------------------------------------------------------------------------
 * The conductor. Owns the single authoritative game state object, the
 * lifecycle (title -> run -> game over -> run), the
 * simulation and the render/update orchestration.
 *
 * Architecture rule: Game owns the state. Systems operate on that state.
 * The Renderer only reads it.
 *
 *  - The state object and its collection references are STABLE across
 *    resets: arrays are cleared with `.length = 0`, never replaced.
 *  - Every frame simulates exactly the time that passed, in steps of about
 *    1/60 s or less: smooth on any screen, and nothing tunnels when slow.
 *    Slow-motion scales the dt inside each step, so real-time cosmetic
 *    timers keep their original rates.
 *  - The animation loop stops scheduling frames after the FIRST fatal
 *    error, keeps the error in the console and shows a readable overlay
 *    (fix F) instead of flooding the console forever.
 * ---------------------------------------------------------------------------
 */
import { Tutorial, createTutorial, tutorialDone, setTutorialDone, LESSON_SPEED, PROUD_TIER } from "./systems/Tutorial.js";
import {
  GAME_W,
  GAME_H,
  PLAYER_X,
  SIM_DT,
  MAX_FRAME_DT,
  ERAS,
  START_WORLD,
  DEBUG,
  seedRandom
} from "./config.js";
import { SoundFX } from "./systems/AudioSystem.js";
import { EffectsSystem } from "./systems/EffectsSystem.js";
import { InputController } from "./systems/InputController.js";
import { CombatSystem, createPlayer } from "./systems/CombatSystem.js";
import { EncounterSystem } from "./systems/EncounterSystem.js";
import { PickupSystem } from "./systems/PickupSystem.js";
import { Costumes } from "./systems/Costumes.js";
import { Regional } from "./systems/Regional.js";
import { Smash } from "./systems/Smash.js";
import { Moves } from "./systems/Moves.js";
import { BossTricks } from "./systems/BossTricks.js";
import { Obstacles } from "./systems/Obstacles.js";
import { FlockGames } from "./systems/FlockGames.js";
import { CapsuleMachine } from "./systems/CapsuleMachine.js";
import { Funny, createFunny } from "./systems/Funny.js";
import { t, setLanguage, pickLanguage, LANGUAGES } from "./i18n.js";
import { Memes, createMemes } from "./systems/Memes.js";
import { CALM, createSway } from "./systems/springs.js";
import { Meta, today } from "./systems/Meta.js";
import { itemById } from "./wardrobe.js";
import { Wardrobe } from "./ui/Wardrobe.js";
import { Renderer } from "./render/Renderer.js";
import { ShareCard } from "./ui/ShareCard.js";
import { EvilGenius } from "./director/EvilGenius.js";

// =====================================================================
// STATE FACTORY
// =====================================================================

function createStars() {
  return Array.from({ length: 65 }, () => ({
    x: Math.random() * GAME_W,
    y: Math.random() * GAME_H,
    s: 1 + Math.random() * 2.2,
    v: 32 + Math.random() * 90
  }));
}

/**
 * Creates the single game state object. Collections are created ONCE and
 * only ever cleared in place, so every system can safely hold the state.
 */
function createGameState() {
  return {
    phase: "TITLE", // TITLE | PLAYING | GAMEOVER

    player: createPlayer(),

    entities: {
      playerBullets: [],
      enemyBullets: [],
      enemies: [],
      tumblers: [], // knocked-out enemies, still flying
      pickups: []
    },

    hazards: {
      lasers: [],
      sweepingGates: [],
      swoopWarnings: [],
      playerBeams: [],
      rollers: [], // these three: see Obstacles.js
      columns: [],
      water: 0
    },

    encounter: {
      boss: null,
      activeFormations: new Map(),
      gauntlet: null,
      villain: null, // the last boss, only passing through
      doors: null, // { x, top, bottom } a choice of two perks flying in
      beatIndex: 0 // mirror of director.beatIndex, read by the HUD
    },

    effects: {
      particles: [],
      rings: [],
      splatters: [],
      brokenShards: [],
      dodgeRipples: [],
      grazeArcs: [],
      rewards: [],
      popups: [],
      impacts: [] // comic stars where a smash lands
    },

    run: {
      score: 0,
      kills: 0,
      perfectFlips: 0,
      fruit: 0,
      rescues: 0,
      doors: 0,
      giants: 0,
      strikes: 0,
      smashes: 0, // punches thrown
      smashed: 0, // birds knocked out by them
      dizzied: 0, // bosses that saw stars
      uppercuts: 0, // these three: see Moves.js
      kicks: 0,
      counters: 0,
      taught: {}, // how often each lesson was shown
      bestJuggle: 0,
      busted: 0,
      letters: 0, // of S-H-A-P-E
      words: 0,
      tokens: 0, // turns of the capsule machine
      revived: false,
      banked: 0, // fruit already added to the lifetime total
      settled: {}, // this run's counters when it was last settled
      grazes: 0,
      waveClears: 0,
      wingsDestroyed: 0,
      bossesCracked: 0,
      runTime: 0,
      noHitMult: 1,
      maxNoHitMult: 1,
      peakTier: 1,
      beaten: {}, // enemy or boss -> how many
      route: [START_WORLD], // the director's list of worlds, this one last
      highestStage: 0,
      loop: 0,
      daily: null, // the day number of a daily run
      isNewBest: false,
      bestScore: 0
    },

    combat: {
      comboChain: 0,
      comboChainTimer: 0,
      strike: 0, // enemies bowled over in a row
      fruitChain: 0,
      freeze: 0, // seconds the flock still stands frozen
      rescue: null, // { left } while the LAST CORNER ring closes
      juiceChainCount: 0,
      juiceChainTimer: 0,
      parryStyleRank: 0, // 0..4 (SHARP -> STYLISH -> SURGICAL -> MATH GOD!)
      peakStyleRank: 0,
      parrySpotlightTimer: 0,
      parrySpotX: PLAYER_X,
      parrySpotY: GAME_H * 0.5,
      pendingBulletClear: false,
      edgeCampTimer: 0,
      edgeCampSide: 0,
      activeCampSide: 0
    },

    feedback: {
      shakeTime: 0,
      shakeMag: 0,
      shakeX: 0,
      shakeY: 0,
      hitstop: 0,
      edgeFlashTimer: 0,
      edgeFlashColor: "#4ef2ff",
      slowMoTimer: 0,
      slowMoScale: 1.0,
      rgbGlitchTimer: 0,
      multPopTimer: 0,
      gameOverLockout: 0,
      flipped: false, // the world is upside down
      roll: 0 // eased towards it, in radians
    },

    ui: {
      paused: false,
      newItems: [], // won and not looked at yet, the best first
      fitting: { slot: "body", locked: null, yaw: 0, at: -1e9 }, // the wardrobe screen: see ui/Wardrobe.js
      cardTimer: 0,
      cardBoss: false, // the card announces a boss, not a world
      bonus: null, // { stage, left, prize } of the capsule machine
      goals: null, // how the goals stood when the run ended
      panel: null, // "settings", "album" or "wardrobe" while one is open
      cinema: null, // { left, review } black bars and a review when a boss falls
      film: false, // black bars without a review
      toasts: [], // { icon, text, fruit, left } shown one at a time
      muted: false
    },

    tutorial: null, // set while the practice opening runs
    funny: createFunny(),
    memes: createMemes(),

    era: ERAS[START_WORLD], // mirror of the director's current era

    background: {
      stars: createStars(),
      bgScroll: 0,
      discoPulse: 0,
      sway: createSway(),
      pulse: 0, // 1 on every beat of the music
      rush: 0, // extra speed, dying down
      shed: 0 // seconds snow still falls from the trees
    },

    debug: {
      showGeniusOverlay: false // only togglable in debug builds (G key)
    }
  };
}

// =====================================================================
// GAME
// =====================================================================

export class Game {
  /**
   * @param {HTMLCanvasElement} canvas validated 960x540 canvas
   * @param {Object} [opts]
   * @param {HTMLButtonElement|null} [opts.copyCardBtn]
   */
  constructor(canvas, opts = {}) {
    this.canvas = canvas;
    this.state = createGameState();

    // --- systems (wired through one shared context object) ---
    this.sfx = new SoundFX();
    this.director = new EvilGenius(GAME_W, GAME_H);
    this.renderer = new Renderer(canvas);

    const gameCtx = (this.gameCtx = {
      game: this,
      state: this.state,
      sfx: this.sfx,
      director: this.director,
      fx: null,
      combat: null,
      encounters: null
    });
    this.fx = new EffectsSystem(gameCtx);
    this.combat = new CombatSystem(gameCtx);
    this.encounters = new EncounterSystem(gameCtx);
    this.pickups = new PickupSystem(gameCtx);
    this.tricks = new BossTricks(gameCtx);
    this.machine = new CapsuleMachine(gameCtx);
    this.costumes = new Costumes(gameCtx);
    this.regional = new Regional(gameCtx);
    this.smash = new Smash(gameCtx);
    this.moves = new Moves(gameCtx);
    this.tutorial = new Tutorial(gameCtx);
    this.funny = new Funny(gameCtx);
    gameCtx.fx = this.fx;
    gameCtx.combat = this.combat;
    gameCtx.encounters = this.encounters;
    gameCtx.pickups = this.pickups;
    gameCtx.tricks = this.tricks;
    gameCtx.flock = this.flock = new FlockGames(gameCtx);
    gameCtx.obstacles = this.obstacles = new Obstacles(gameCtx);
    gameCtx.costumes = this.costumes;
    gameCtx.regional = this.regional;
    gameCtx.smash = this.smash;
    gameCtx.moves = this.moves;
    gameCtx.memes = this.memes = new Memes(gameCtx);

    // --- persistence + share button ---
    this.meta = new Meta();
    this.state.meta = this.meta;
    this.sfx.muted = this.state.ui.muted = this.meta.data.muted;
    this.applySound();
    this.shareCard = new ShareCard(opts.copyCardBtn || null, () => this.buildShareStats());
    this.state.run.bestScore = this.shareCard.loadBestScore();

    for (const [id, action] of [["learnBtn", () => { setTutorialDone(false); this.startRun(); }],
      ["skipBtn", () => { this.tutorial.finish(); this.learned(); }], ["settingsBtn", () => this.setPanel("settings")],
      ["albumBtn", () => this.setPanel("album")], ["closeSettings", () => this.setPanel(null)], ["closeAlbum", () => this.setPanel(null)],
      ["homeBtn", () => this.showTitle()], ["dailyBtn", () => this.startRun(true)], ["wardrobeBtn", () => this.setPanel("wardrobe")],
      ["closeWardrobe", () => this.setPanel(null)], ["prizeRow", () => this.setPanel("wardrobe")], ["wearBtn", () => this.wearNew()],
      ["pauseBtn", () => this.setPaused(true)], ["quitBtn", () => this.showTitle()], ["skipBonusBtn", () => this.machine.skip()]]) {
      const button = document.getElementById(id);
      button?.addEventListener("pointerdown", () => {
        if (this.state.phase === "TITLE") this.fx.blast(this.renderer.toGameX(button), 0, 160);
      });
      button?.addEventListener("click", () => {
        button.blur(); // a focused button would swallow Space
        this.sfx.unlock();
        action();
      });
    }

    this.bindSettings();
    this.wardrobe = new Wardrobe(this);
    this.meta.collect();
    this.dressSound();

    // --- input ---
    this.input = new InputController(canvas, {
      onTap: (e) => this.onTap(e),
      onHold: (down) => this.smash.hold(down),
      onToggleMute: () => this.toggleMute(),
      onPause: () => this.back() || this.setPaused(false),
      onToggleOverlay: () => this.toggleDebugOverlay(),
      debugEnabled: DEBUG
    });

    // The same rule that shows the "turn your phone" screen in style.css.
    this.upright = window.matchMedia?.("(orientation: portrait) and (pointer: coarse) and (max-width: 700px)");
    this.upright?.addEventListener("change", ({ matches }) => {
      this.setPaused(true);
      if (!matches) this.funny.spin(2.5);
    });
    window.addEventListener("blur", () => this.setPaused(true));
    document.addEventListener("visibilitychange", () => {
      this.sfx.sleep(document.hidden);
      if (document.hidden) this.setPaused(true);
    });

    // --- loop bookkeeping ---
    this.lastTime = performance.now();
    this.fatalShown = false;
  }

  // ===================================================================
  // LIFECYCLE
  // ===================================================================

  /** Starts the crash-resilient animation loop. */
  start() {
    const frame = (now) => {
      try {
        this.tick(now);
      } catch (err) {
        // FIX [F]: catch the first fatal error, STOP scheduling frames,
        // keep the error in the console and tell the player what happened.
        console.error("Game loop error:", err);
        this.showFatalError(err);
        return;
      }
      requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
  }

  tick(now) {
    const realDt = Math.min(MAX_FRAME_DT, Math.max(0, (now - this.lastTime) / 1000));
    this.lastTime = now;
    this.updateFrame(realDt);
    this.renderer.render(this.state);
  }

  /** Primary action from any input device. */
  onTap(e) {
    if (this.upright?.matches) return;
    this.sfx.unlock();
    const s = this.state;
    if (s.ui.panel) {
      this.setPanel(null);
      return;
    }
    if (s.phase === "TITLE") {
      if (e && this.funny.poke(e)) return;
      this.fx.blast(GAME_W / 2, GAME_H / 2, 200);
      this.startRun();
      return;
    }
    if (s.phase === "GAMEOVER") {
      if (s.feedback.gameOverLockout > 0) return;
      if (this.machine.running) this.machine.onTap();
      else this.startRun(s.run.daily !== null);
      return;
    }
    if (s.ui.paused) {
      this.setPaused(false);
      return;
    }
    if (s.memes.cut) {
      this.memes.onTap();
      return;
    }
    if (s.combat.rescue) {
      this.combat.tapRescue();
      return;
    }
    this.buzz(8);
    if (this.tricks.onTap()) return;
    this.funny.onTap();
    if (s.tutorial && this.tutorial.onTap()) return;
    this.memes.payRespects();
    if (this.pickups.tapRisk()) return;
    this.combat.handleTap();
  }

  toggleMute() {
    this.sfx.muted = !this.sfx.muted;
    this.state.ui.muted = this.meta.data.muted = this.sfx.muted;
    this.meta.save();
  }

  buzz(ms) {
    if (this.meta.data.buzz) navigator.vibrate?.(ms);
  }

  setPanel(panel) {
    const { ui } = this.state;
    if (ui.panel === "wardrobe") this.wardrobe.close();
    ui.panel = panel;
    if (panel === "wardrobe") this.wardrobe.open();
  }

  // Counts something that can win an item, and hands it out.
  count(what) {
    this.meta.count(what);
    this.collect();
  }

  collect() {
    const { ui, phase } = this.state;
    const won = this.meta.collect();
    ui.newItems.push(...won);
    ui.newItems.sort((a, b) => (b.slot === "body") - (a.slot === "body") || !!b.rare - !!a.rare);
    if (phase === "PLAYING") for (const { icon, name } of won) this.toast(icon, t("NEW: {}", name), 0);
  }

  wear({ slot, id }) {
    this.meta.wear(slot, id);
    this.dressSound();
  }

  dressSound() {
    this.sfx.hero = itemById(this.meta.data.outfit.body);
  }

  // The WEAR button on the score card. The next new item follows, if there is one.
  wearNew() {
    const item = this.state.ui.newItems.shift();
    if (!item) return;
    this.wear(item);
    this.meta.see([item]);
    this.sfx.power();
    this.state.ui.fitting.at = performance.now();
  }

  // Escape, or Android's back button. Returns false when there is nothing to go back from.
  back() {
    const { ui, phase } = this.state;
    if (ui.panel) this.setPanel(null);
    else if (phase === "PLAYING" && !ui.paused) this.setPaused(true);
    else if (this.machine.running) this.machine.skip();
    else return false;
    return true;
  }

  applySound() {
    const { music, sound } = this.meta.data;
    this.sfx.setLevels(music ** 2, sound ** 2);
  }

  bindSettings() {
    for (const id of ["settings", "album", "wardrobe"]) {
      const panel = document.getElementById(id);
      panel?.addEventListener("click", (e) => {
        if (e.target === panel) this.setPanel(null);
      });
    }
    const { data } = this.meta;
    for (const key of ["music", "sound"]) {
      const slider = document.getElementById(`${key}Range`);
      slider?.addEventListener("input", () => {
        if (this.sfx.muted) this.toggleMute();
        data[key] = slider.value / 10;
        this.sfx.unlock();
        this.applySound();
        if (key === "sound") this.sfx.fruit(6);
      });
      slider?.addEventListener("change", () => {
        slider.blur();
        this.meta.save();
      });
    }
    for (const key of ["buzz", "shake"]) {
      document.getElementById(`${key}Toggle`)?.addEventListener("click", (e) => {
        e.currentTarget.blur();
        data[key] = !data[key];
        this.meta.save();
        this.buzz(40);
      });
    }
    const select = document.getElementById("language");
    if (select) {
      select.innerHTML = Object.entries(LANGUAGES).map(([id, name]) => `<option value="${id}">${name}</option>`).join("");
      select.addEventListener("change", () => {
        data.lang = select.value;
        this.meta.save();
        select.blur();
        setLanguage(data.lang).catch(() => this.fx.spawnPopup(GAME_W / 2, 120, "NO SIGNAL", "#ff5c77", 40));
      });
      select.value = pickLanguage(data.lang);
    }
    const reset = document.getElementById("resetBtn");
    reset?.addEventListener("click", () => {
      if (!reset.classList.toggle("sure")) {
        // Other games share this site's storage.
        for (const key of Object.keys(localStorage)) if (key.startsWith("lastCorner_")) localStorage.removeItem(key);
        location.reload();
      }
    });
  }

  setPaused(paused) {
    if (this.state.phase !== "PLAYING") return;
    this.state.ui.paused = paused;
    if (paused) this.state.player.holding = false;
    else if (this.input.down.size) this.smash.hold(true);
    this.sfx.setCalm(paused);
  }

  toggleDebugOverlay() {
    if (DEBUG) {
      this.state.debug.showGeniusOverlay = !this.state.debug.showGeniusOverlay;
    }
  }

  /** Full reset for a new run. Collection references stay STABLE. */
  startRun(daily = false) {
    const s = this.state;

    this.machine.cashTokens();
    this.shareCard.showCopyButton(false);
    this.director.reset();
    s.run.daily = daily ? today() : null;
    if (daily) {
      this.director.seed = s.run.daily * 10007;
      this.director.twist = this.meta.twist;
    }
    seedRandom(this.director.seed);
    s.player = createPlayer();
    this.funny.reset();
    this.memes.reset();

    s.entities.playerBullets.length = 0;
    s.entities.enemyBullets.length = 0;
    s.entities.enemies.length = 0;
    s.entities.tumblers.length = 0;
    s.entities.pickups.length = 0;
    s.hazards.lasers.length = 0;
    s.hazards.sweepingGates.length = 0;
    s.hazards.swoopWarnings.length = 0;
    s.hazards.playerBeams.length = 0;
    s.effects.particles.length = 0;
    s.effects.rings.length = 0;
    s.effects.splatters.length = 0;
    s.effects.brokenShards.length = 0;
    s.effects.dodgeRipples.length = 0;
    s.effects.grazeArcs.length = 0;
    s.effects.rewards.length = 0;
    s.effects.popups.length = 0;
    s.effects.impacts.length = 0;
    s.encounter.activeFormations.clear();
    s.encounter.boss = null;
    s.encounter.doors = null;
    this.flock.game = null;
    this.obstacles.reset();
    s.encounter.beatIndex = 0;

    s.combat.comboChain = 0;
    s.combat.comboChainTimer = 0;
    s.combat.strike = 0;
    s.combat.fruitChain = 0;
    s.combat.rescue = null;
    s.combat.freeze = 0;
    s.combat.juiceChainCount = 0;
    s.combat.juiceChainTimer = 0;
    s.combat.parryStyleRank = 0;
    s.combat.peakStyleRank = 0;
    s.combat.parrySpotlightTimer = 0;
    s.combat.pendingBulletClear = false;
    s.combat.edgeCampTimer = 0;
    s.combat.edgeCampSide = 0;
    s.combat.activeCampSide = 0;

    s.run.score = 0;
    s.run.kills = 0;
    s.run.perfectFlips = 0;
    s.run.fruit = 0;
    s.run.rescues = 0;
    s.run.doors = 0;
    s.run.giants = 0;
    s.run.strikes = 0;
    s.run.smashes = 0;
    s.run.smashed = 0;
    s.run.dizzied = 0;
    s.run.uppercuts = s.run.kicks = s.run.counters = 0;
    s.run.taught = {};
    s.run.bestJuggle = 0;
    s.run.busted = 0;
    s.run.letters = 0;
    s.run.words = 0;
    s.run.tokens = 0;
    s.run.revived = false;
    s.run.banked = 0;
    s.run.settled = {};
    s.run.grazes = 0;
    s.run.waveClears = 0;
    s.run.wingsDestroyed = 0;
    s.run.bossesCracked = 0;
    s.run.runTime = 0;
    s.run.noHitMult = 1;
    s.run.maxNoHitMult = 1;
    s.run.peakTier = 1;
    s.run.beaten = {};
    s.run.route = this.director.route;
    s.run.highestStage = 0;
    s.run.loop = 0;
    s.run.isNewBest = false;

    s.feedback.shakeTime = 0;
    s.feedback.shakeMag = 0;
    s.feedback.shakeX = 0;
    s.feedback.shakeY = 0;
    s.feedback.hitstop = 0;
    s.feedback.edgeFlashTimer = 0;
    s.feedback.edgeFlashColor = "#4ef2ff";
    s.feedback.slowMoTimer = 0;
    s.feedback.slowMoScale = 1.0;
    s.feedback.rgbGlitchTimer = 0;
    s.feedback.multPopTimer = 0;
    s.feedback.gameOverLockout = 0;
    s.feedback.flipped = false;
    s.feedback.roll = 0;
    s.background.rush = 0;
    s.ui.paused = false;
    s.ui.panel = null;
    s.ui.newItems.length = 0;
    s.ui.goals = null;
    s.ui.bonus = null;
    s.ui.toasts.length = 0;
    s.ui.cinema = null;
    s.ui.film = false;
    s.ui.cardTimer = 0;
    this.toasted = new Set();
    this.sfx.setCalm(false);

    s.era = ERAS[START_WORLD];
    s.tutorial = daily || tutorialDone() ? null : createTutorial();
    if (s.tutorial) {
      this.director.playerSpeed = LESSON_SPEED;
      s.player.tier = PROUD_TIER;
    }
    s.run.learning = !!s.tutorial; // until the first wave is survived; die before that and the lessons repeat
    s.player.hasBubble = !s.tutorial;
    if (!s.tutorial) this.obstacles.tease(); // the world is announced after it, or after the lessons
    s.phase = "PLAYING";
    if (!daily && !s.tutorial) this.machine.giveHeadStart();
    if (!s.tutorial) this.pickups.spawnPresent();
  }

  learned() {
    this.state.run.learning = false;
    setTutorialDone(true);
  }

  // The same run goes on where it ended.
  revive() {
    const s = this.state;
    this.shareCard.showCopyButton(false);
    s.run.revived = true;
    s.ui.goals = null;
    s.ui.bonus = null;
    this.accumulator = 0;
    s.phase = "PLAYING";
    this.combat.revive();
    this.fx.spawnPopup(GAME_W / 2, GAME_H * 0.36, "SECOND CHANCE!", "#ff7a9c", 76);
  }

  showTitle() {
    this.machine.cashTokens();
    this.state.ui.bonus = null;
    if (this.state.phase === "PLAYING" && !this.state.tutorial) this.settle();
    this.state.combat.rescue = null;
    this.state.encounter.boss = null;
    this.funny.reset();
    this.memes.reset();
    this.state.phase = "TITLE";
    this.state.ui.paused = false;
    this.state.feedback.roll = 0;
    this.sfx.setCalm(false);
    this.state.era = ERAS[START_WORLD];
    this.state.ui.newItems.length = 0; // the badge on the wardrobe button takes over
    this.shareCard.showCopyButton(false);
  }

  enterGameOver() {
    const s = this.state;
    s.phase = "GAMEOVER";
    s.feedback.gameOverLockout = 1.3;
    s.feedback.flipped = false;
    s.hazards.playerBeams.length = 0;
    s.effects.grazeArcs.length = 0;
    this.sfx.gameOver();
    this.funny.onGameOver();
    this.settle();
    this.machine.start();
    this.shareCard.showCopyButton(true);
  }

  // Adds the fruit that is not saved yet to the lifetime total.
  bankFruit(prize = 0) {
    const { run, meta } = this.state;
    meta.data.fruit += run.fruit - run.banked + prize;
    run.banked = run.fruit;
    meta.save();
    this.collect();
  }

  // Banks a finished or abandoned run. A revived run is settled again for what it added.
  settle() {
    const s = this.state;
    s.ui.goals = this.meta.goals(s.run);
    this.meta.saveGoals(s.ui.goals);
    this.meta.countRun(s.run);
    const prize = s.ui.goals.reduce((sum, g) => sum + (g.done ? g.goal.fruit : 0), 0);
    if (s.run.daily !== null) s.run.isNewBest = this.meta.recordDaily(s.run.score, s.run.daily);
    this.bankFruit(prize);
    s.run.settled = { ...s.run, beaten: { ...s.run.beaten }, settled: null };
    if (s.run.daily === null && s.run.score > s.run.bestScore) {
      s.run.bestScore = Math.floor(s.run.score);
      s.run.isNewBest = true;
      this.shareCard.saveBestScore(s.run.bestScore);
    }
  }

  // ===================================================================
  // SHARED STATE MUTATIONS (used by both combat and encounters)
  // ===================================================================

  addScore(basePoints) {
    const points = basePoints * this.state.run.noHitMult * (this.state.player.double > 0 ? 2 : 1) * (1 + this.combat.perk("danger") * 0.5) * (this.combat.mood > 0 ? 1.5 : 1);
    this.state.run.score += points;
    return points;
  }

  bumpNoHitMultiplier() {
    const s = this.state;
    if (s.run.noHitMult < 5) {
      s.run.noHitMult++;
      s.run.maxNoHitMult = Math.max(s.run.maxNoHitMult, s.run.noHitMult);
      s.feedback.multPopTimer = 0.55;
    } else {
      s.feedback.multPopTimer = 0.35;
    }
  }

  /** Full-screen card with the name of the new world, or of its boss. */
  showCard(boss = false) {
    this.state.ui.cardTimer = boss ? 1.8 : 2.2;
    this.state.ui.cardBoss = boss;
  }

  updateToast(realDt) {
    const { ui, run, tutorial } = this.state;
    const { toasts } = ui;
    if (ui.cinema && (ui.cinema.left -= realDt) <= 0) ui.cinema = null;
    if (toasts.length && (toasts[0].left -= realDt) <= 0) toasts.shift();
    if (tutorial) return;
    const fresh = this.meta.goals(run).find((g) => g.done && !this.toasted.has(g.goal.id));
    if (!fresh) return;
    this.toasted.add(fresh.goal.id);
    this.toast(fresh.goal.icon, fresh.goal.text, fresh.goal.fruit);
    this.sfx.power();
  }

  toast(icon, text, fruit) {
    this.state.ui.toasts.push({ icon, text, fruit, left: 2.6 });
  }

  /** Wipes enemy bullets + lasers + gates (era shifts, boss spawn, phase 2). */
  clearEnemyThreats() {
    const s = this.state;
    const eBullets = s.entities.enemyBullets;
    const count = Math.min(8, eBullets.length);
    for (let i = 0; i < count; i++) {
      const b = eBullets[i];
      this.fx.spawnParticles(b.x, b.y, "#ffe047", 2, 85);
    }
    eBullets.length = 0;
    s.hazards.lasers.length = 0;
    s.hazards.sweepingGates.length = 0;
  }

  buildShareStats() {
    const r = this.state.run;
    return {
      runTime: r.runTime,
      score: r.score,
      maxNoHitMult: r.maxNoHitMult,
      peakTier: r.peakTier,
      bossesCracked: r.bossesCracked,
      perfectFlips: r.perfectFlips,
      peakStyleRank: this.state.combat.peakStyleRank,
      grazes: r.grazes,
      wingsDestroyed: r.wingsDestroyed,
      highestStage: r.highestStage,
      fruit: r.fruit,
      rescues: r.rescues,
      twist: r.daily === null ? null : this.meta.twist.name,
      streak: this.meta.streak,
      outfit: Object.values(this.meta.data.outfit).map(itemById).filter(Boolean).map((item) => item.name)
    };
  }

  // ===================================================================
  // PER-FRAME UPDATE (real time)
  // ===================================================================
  updateFrame(realDt) {
    const s = this.state;
    const fb = s.feedback;
    this.funny.update(realDt);
    if (s.ui.paused) return;
    s.player.grown = Math.max(0, s.player.grown - realDt * 1.7);
    const mood = this.musicMood();
    this.sfx.updateMusic(mood);
    const still = mood.energy < 0 || CALM || !this.meta.data.shake;
    s.background.pulse = still ? 0 : Math.max(0, Math.cos(this.sfx.beat * Math.PI * 2)) ** 3;

    // ---- TITLE: only the scenery moves ----
    if (s.phase === "TITLE") {
      s.background.bgScroll += realDt * 85;
      this.updateStars(realDt * 0.7);
      this.fx.updateWobbles(realDt);
      return;
    }

    if (s.memes.cut) {
      this.memes.updateCut(realDt);
      return;
    }

    if (s.combat.rescue) {
      this.combat.updateRescue(realDt);
      this.fx.update(realDt * 0.15);
      return;
    }

    // ---- Hitstop: full freeze frame (matches the original behaviour) ----
    if (s.phase === "PLAYING" && fb.hitstop > 0) {
      fb.hitstop -= realDt;
      return;
    }

    // ---- Slow-mo bookkeeping (the scale applies to the frame in which
    //      the timer expires, exactly like the original) ----
    let dtScale = 1;
    if (fb.slowMoTimer > 0) {
      fb.slowMoTimer -= realDt;
      dtScale = fb.slowMoScale;
      if (fb.slowMoTimer <= 0) fb.slowMoScale = 1.0;
    }

    if (s.player.slow > 0 && s.phase === "PLAYING") {
      s.player.slow -= realDt;
      dtScale *= 0.6;
    }

    // ---- Background (dt-based, per frame as before) ----
    const frameDt = realDt * dtScale;
    s.background.bgScroll += frameDt * (115 + this.director.getDifficulty() * 55 + s.background.rush);
    s.background.rush = Math.max(0, s.background.rush - frameDt * 900);
    s.background.discoPulse += frameDt * (Math.PI * 2 * (s.era.bpm / 60));
    this.updateStars(frameDt * (s.phase === "PLAYING" ? 1.55 : 0.55));

    const lean = s.encounter.boss?.trick?.angle ?? (fb.flipped ? Math.PI : 0);
    // With shaking turned off the room jumps instead of turning.
    fb.roll += (lean - fb.roll) * (CALM || !this.meta.data.shake ? 1 : Math.min(1, realDt * (s.encounter.boss?.trick ? 9 : 4.5)));

    // ---- GAME OVER: lockout + FX only ----
    if (s.phase === "GAMEOVER") {
      if (fb.gameOverLockout > 0) fb.gameOverLockout -= realDt;
      this.machine.update(realDt);
      this.fx.update(realDt * (fb.gameOverLockout > 0.6 ? 0.4 : 1));
      if (fb.gameOverLockout <= 0.6) this.clearEnemyThreats();
      // The flock dances on your grave.
      for (const e of s.entities.enemies) {
        e.phase += realDt * 6;
        e.squash = Math.abs(Math.sin(e.phase));
      }
      return;
    }

    // ---- PLAYING: real-time cosmetic timers (original rawDt usage) ----
    const p = s.player;
    s.run.runTime += realDt;

    if (s.combat.juiceChainTimer > 0) {
      s.combat.juiceChainTimer -= realDt;
      if (s.combat.juiceChainTimer <= 0) s.combat.juiceChainCount = 0;
    }
    if (fb.multPopTimer > 0) fb.multPopTimer -= realDt;
    if (s.combat.parrySpotlightTimer > 0) {
      s.combat.parrySpotlightTimer = Math.max(0, s.combat.parrySpotlightTimer - realDt);
    }
    if (fb.shakeTime > 0) fb.shakeTime -= realDt;
    if (fb.edgeFlashTimer > 0) fb.edgeFlashTimer -= realDt;
    if (fb.rgbGlitchTimer > 0) fb.rgbGlitchTimer -= realDt;
    if (s.ui.cardTimer > 0) s.ui.cardTimer -= realDt;
    this.updateToast(realDt);

    // Screen-shake offsets are rolled ONCE per frame here, so the renderer
    // never needs Math.random().
    if (fb.shakeTime > 0) {
      fb.shakeX = (Math.random() - 0.5) * fb.shakeMag * 2;
      fb.shakeY = (Math.random() - 0.5) * fb.shakeMag * 2;
    }

    this.combat.updatePlayerBeams(realDt);
    this.fx.update(realDt);

    // ---- Simulation: the whole frame, in steps small enough that nothing tunnels ----
    const steps = Math.ceil(realDt / SIM_DT - 0.2); // a frame that is a little late still takes one step
    for (let i = 0; i < steps && s.phase === "PLAYING" && !s.combat.rescue && !s.memes.cut; i++) {
      this.stepSimulation(realDt / steps, dtScale);
    }
  }

  // What the band should play: which world, and how wild (0..3).
  musicMood() {
    const { phase, era, player: p, encounter, combat, tutorial } = this.state;
    if (phase !== "PLAYING") return { world: era.id, energy: 0 };
    if (combat.rescue || tutorial?.hush || this.state.memes.cut || this.tricks.trick?.watching || encounter.boss?.dying) return { world: era.id, energy: -1 };
    let energy = tutorial || encounter.beatIndex < 2 ? 1 : 2;
    if (encounter.boss || p.overdriveTimer > 0) energy = 3;
    return { world: era.id, energy, giant: p.overdriveTimer > 0 };
  }

  /** One simulation step. Order preserved from the original update(). */
  stepSimulation(rawStep, dtScale) {
    const s = this.state;
    const p = s.player;
    // Slow-motion scales the simulation dt inside the step; cosmetic decays
    // embedded in entity updates keep real time via rawStep (per-second
    // rates are identical to the original 60 fps behaviour).
    const dt = rawStep * dtScale;

    if (p.overdriveTimer > 0) {
      p.overdriveTimer = Math.max(0, p.overdriveTimer - dt);
    }

    if (s.combat.comboChainTimer > 0) {
      s.combat.comboChainTimer -= dt;
      if (s.combat.comboChainTimer <= 0) s.combat.comboChain = 0;
    }

    if (s.tutorial) {
      this.tutorial.update(dt);
      if (!s.tutorial || s.tutorial.frozen) return;
      if (!this.tutorial.puppet) this.combat.updatePlayer(dt, rawStep);
      this.combat.updatePlayerProjectiles(dt);
      this.encounters.updateEnemies(dt, rawStep);
      this.combat.updateEnemyProjectiles(dt, rawStep);
      return;
    }

    this.addScore(dt * 15 * (1 + p.tier * 0.25));
    this.memes.update(dt);
    if (s.memes.cut) return;

    this.combat.updateEdgeCamp(dt);
    this.combat.updateMood(dt);

    // 1. Evil Genius director
    const commands = this.director.update(
      dt,
      p.tier,
      s.entities.enemies.length,
      s.hazards.swoopWarnings.length + (s.encounter.gauntlet ? 1 : 0),
      s.encounter.boss !== null,
      p.y,
      p.dir,
      s.encounter.gauntlet ? 0 : s.combat.activeCampSide
    );
    for (const cmd of commands) {
      this.encounters.executeCommand(cmd);
      if (s.phase !== "PLAYING") return;
    }
    s.encounter.beatIndex = this.director.beatIndex;
    if (s.run.learning && s.encounter.beatIndex > 1) this.learned();

    // 2. Wild swooper warning chevrons
    this.encounters.updateSwoopWarnings(dt);

    // 3./4. Tap-to-flip rail movement
    this.combat.updatePlayer(dt, rawStep);

    this.pickups.update(dt);
    if (s.phase !== "PLAYING") return;
    this.obstacles.update(dt);
    if (s.phase !== "PLAYING") return;

    // 5. Player projectiles
    this.combat.updatePlayerProjectiles(dt);

    // 7. Enemies
    this.encounters.updateEnemies(dt, rawStep);
    if (s.phase !== "PLAYING") return;

    // 8. Boss
    if (s.encounter.boss) {
      this.encounters.updateBoss(dt, rawStep, s.combat.activeCampSide);
      if (s.phase !== "PLAYING") return;
    }

    // 9. Static telegraphed laser guns
    this.encounters.updateLasers(dt);
    if (s.phase !== "PLAYING") return;

    // 10. Sweeping laser gates
    this.encounters.updateSweepingGates(dt);
    if (s.phase !== "PLAYING") return;

    // 11. Enemy bullets + graze arcs (+ in-place post-hit clear)
    this.combat.updateEnemyProjectiles(dt, rawStep);
  }

  updateStars(dt) {
    const stars = this.state.background.stars;
    for (const st of stars) {
      st.x -= st.v * dt;
      if (st.x < -4) {
        st.x = GAME_W + 4;
        st.y = Math.random() * GAME_H;
      }
    }
  }

  // ===================================================================
  // FATAL ERROR OVERLAY (fix F)
  // ===================================================================
  showFatalError(err) {
    if (this.fatalShown) return;
    this.fatalShown = true;
    try {
      const box = document.createElement("div");
      box.setAttribute("role", "alert");

      const title = document.createElement("div");
      title.textContent = "LAST CORNER hit a fatal error and has stopped.";
      title.style.cssText =
        "font-size:18px;font-weight:bold;color:#ff2a85;font-family:'Courier New',monospace;text-align:center;";

      const detail = document.createElement("div");
      detail.textContent = String(err && err.message ? err.message : err);
      detail.style.cssText =
        "color:#f4f6ff;font-size:13px;font-family:'Courier New',monospace;text-align:center;max-width:640px;word-break:break-word;";

      const hint = document.createElement("div");
      hint.textContent = "The error is preserved in the browser console (F12). Reload the page to restart.";
      hint.style.cssText = "color:#8f8ab3;font-size:13px;font-family:'Courier New',monospace;text-align:center;";

      box.appendChild(title);
      box.appendChild(detail);
      box.appendChild(hint);
      box.style.cssText =
        "position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:14px;" +
        "background:rgba(7,6,13,0.92);z-index:50;padding:24px;";

      const parent = this.canvas.parentElement || document.body;
      parent.appendChild(box);
    } catch (_) {
      // The overlay is best-effort; the console error always remains.
    }
  }
}

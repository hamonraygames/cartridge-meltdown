/**
 * LAST CORNER: SHAPE UP! — Game.js
 * ---------------------------------------------------------------------------
 * The conductor. Owns the single authoritative game state object, the
 * lifecycle (title -> run -> game over -> run), the fixed-timestep
 * simulation and the render/update orchestration.
 *
 * Architecture rule: Game owns the state. Systems operate on that state.
 * The Renderer only reads it.
 *
 *  - The state object and its collection references are STABLE across
 *    resets: arrays are cleared with `.length = 0`, never replaced.
 *  - The simulation runs at a FIXED 1/60 s timestep via an accumulator
 *    (fix E: fast projectiles can no longer tunnel at low frame rates).
 *    Slow-motion scales the dt inside each step, so real-time cosmetic
 *    timers keep their original rates.
 *  - The animation loop stops scheduling frames after the FIRST fatal
 *    error, keeps the error in the console and shows a readable overlay
 *    (fix F) instead of flooding the console forever.
 * ---------------------------------------------------------------------------
 */
import { Tutorial, createTutorial, tutorialDone, setTutorialDone } from "./systems/Tutorial.js";
import {
  GAME_W,
  GAME_H,
  PLAYER_X,
  FIXED_DT,
  MAX_SIM_STEPS,
  MAX_FRAME_DT,
  ERAS,
  DEBUG
} from "./config.js";
import { SoundFX } from "./systems/AudioSystem.js";
import { EffectsSystem } from "./systems/EffectsSystem.js";
import { InputController } from "./systems/InputController.js";
import { CombatSystem, createPlayer } from "./systems/CombatSystem.js";
import { EncounterSystem } from "./systems/EncounterSystem.js";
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
      enemies: []
    },

    hazards: {
      lasers: [],
      sweepingGates: [],
      swoopWarnings: [],
      playerBeams: []
    },

    encounter: {
      boss: null,
      activeFormations: new Map(),
      beatIndex: 0 // mirror of director.beatIndex, read by the HUD
    },

    effects: {
      particles: [],
      rings: [],
      splatters: [],
      brokenShards: [],
      dodgeRipples: [],
      grazeArcs: [],
      rewards: []
    },

    run: {
      score: 0,
      kills: 0,
      perfectFlips: 0,
      grazes: 0,
      waveClears: 0,
      wingsDestroyed: 0,
      bossesCracked: 0,
      runTime: 0,
      noHitMult: 1,
      maxNoHitMult: 1,
      peakTier: 1,
      highestEra: 0,
      isNewBest: false,
      bestScore: 0
    },

    combat: {
      comboChain: 0,
      comboChainTimer: 0,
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
      gameOverLockout: 0
    },

    ui: {
      cardTimer: 0,
      muted: false
    },

    tutorial: null, // set while the practice opening runs

    era: ERAS[0], // mirror of the director's current era

    background: {
      stars: createStars(),
      bgScroll: 0,
      discoPulse: 0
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
    this.tutorial = new Tutorial(gameCtx);
    gameCtx.fx = this.fx;
    gameCtx.combat = this.combat;
    gameCtx.encounters = this.encounters;

    // --- persistence + share button ---
    this.shareCard = new ShareCard(opts.copyCardBtn || null, () => this.buildShareStats());
    this.state.run.bestScore = this.shareCard.loadBestScore();

    for (const [id, action] of [["learnBtn", () => { setTutorialDone(false); this.startRun(); }],
      ["skipBtn", () => { setTutorialDone(true); this.startRun(); }], ["muteBtn", () => this.toggleMute()],
      ["homeBtn", () => this.showTitle()]]) {
      const button = document.getElementById(id);
      button?.addEventListener("click", () => {
        button.blur(); // a focused button would swallow Space
        this.sfx.unlock();
        action();
      });
    }

    // --- input ---
    this.input = new InputController(canvas, {
      onTap: () => this.onTap(),
      onToggleMute: () => this.toggleMute(),
      onToggleOverlay: () => this.toggleDebugOverlay(),
      debugEnabled: DEBUG
    });

    // --- loop bookkeeping ---
    this.accumulator = 0;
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
  onTap() {
    this.sfx.unlock();
    const s = this.state;
    if (s.phase === "TITLE") {
      this.startRun();
      return;
    }
    if (s.phase === "GAMEOVER") {
      if (s.feedback.gameOverLockout <= 0) this.startRun();
      return;
    }
    if (s.tutorial) this.tutorial.onTap();
    this.combat.handleTap();
  }

  toggleMute() {
    this.sfx.muted = !this.sfx.muted;
    this.state.ui.muted = this.sfx.muted;
  }

  toggleDebugOverlay() {
    if (DEBUG) {
      this.state.debug.showGeniusOverlay = !this.state.debug.showGeniusOverlay;
    }
  }

  /** Full reset for a new run. Collection references stay STABLE. */
  startRun() {
    const s = this.state;

    this.shareCard.showCopyButton(false);
    this.director.reset();
    s.player = createPlayer();

    s.entities.playerBullets.length = 0;
    s.entities.enemyBullets.length = 0;
    s.entities.enemies.length = 0;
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
    s.encounter.activeFormations.clear();
    s.encounter.boss = null;
    s.encounter.beatIndex = 0;

    s.combat.comboChain = 0;
    s.combat.comboChainTimer = 0;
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
    s.run.grazes = 0;
    s.run.waveClears = 0;
    s.run.wingsDestroyed = 0;
    s.run.bossesCracked = 0;
    s.run.runTime = 0;
    s.run.noHitMult = 1;
    s.run.maxNoHitMult = 1;
    s.run.peakTier = 1;
    s.run.highestEra = 0;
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

    s.era = ERAS[0];
    this.accumulator = 0;
    s.tutorial = tutorialDone() ? null : createTutorial();
    s.player.hasBubble = !s.tutorial;
    if (!s.tutorial) this.showWorldCard();
    s.phase = "PLAYING";
  }

  showTitle() {
    this.state.phase = "TITLE";
    this.state.era = ERAS[0];
    this.shareCard.showCopyButton(false);
  }

  enterGameOver() {
    const s = this.state;
    s.phase = "GAMEOVER";
    s.feedback.gameOverLockout = 0.55;
    if (s.run.score > s.run.bestScore) {
      s.run.bestScore = Math.floor(s.run.score);
      s.run.isNewBest = true;
      this.shareCard.saveBestScore(s.run.bestScore);
    } else {
      s.run.isNewBest = false;
    }
    this.shareCard.showCopyButton(true);
  }

  // ===================================================================
  // SHARED STATE MUTATIONS (used by both combat and encounters)
  // ===================================================================

  addScore(basePoints) {
    this.state.run.score += basePoints * this.state.run.noHitMult;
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

  /** Full-screen card with the new world's name. */
  showWorldCard() {
    this.state.ui.cardTimer = 2.2;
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
      highestEra: r.highestEra
    };
  }

  // ===================================================================
  // PER-FRAME UPDATE (real time)
  // ===================================================================
  updateFrame(realDt) {
    const s = this.state;
    const fb = s.feedback;

    // ---- TITLE: only the scenery moves ----
    if (s.phase === "TITLE") {
      s.background.bgScroll += realDt * 85;
      this.updateStars(realDt * 0.7);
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

    // ---- Background (dt-based, per frame as before) ----
    const frameDt = realDt * dtScale;
    s.background.bgScroll += frameDt * (115 + this.director.getDifficulty() * 55);
    s.background.discoPulse += frameDt * (Math.PI * 2 * (s.era.bpm / 60));
    this.updateStars(frameDt * (s.phase === "PLAYING" ? 1.55 : 0.55));

    // ---- GAME OVER: lockout + FX only ----
    if (s.phase === "GAMEOVER") {
      if (fb.gameOverLockout > 0) fb.gameOverLockout -= realDt;
      this.fx.update(realDt);
      return;
    }

    // ---- PLAYING: real-time cosmetic timers (original rawDt usage) ----
    const p = s.player;
    s.run.runTime += realDt;

    if (p.heatDecayTimer > 0) {
      p.heatDecayTimer -= realDt;
    } else if (p.heatPips > 0) {
      p.heatPips = Math.max(0, p.heatPips - realDt * 2.4);
    }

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

    // Screen-shake offsets are rolled ONCE per frame here, so the renderer
    // never needs Math.random().
    if (fb.shakeTime > 0) {
      fb.shakeX = (Math.random() - 0.5) * fb.shakeMag * 2;
      fb.shakeY = (Math.random() - 0.5) * fb.shakeMag * 2;
    }

    this.combat.updatePlayerBeams(realDt);
    this.fx.update(realDt);

    // ---- Fixed-step simulation (fix E: no tunneling at low FPS) ----
    this.accumulator += realDt;
    const maxAccum = FIXED_DT * MAX_SIM_STEPS;
    if (this.accumulator > maxAccum) this.accumulator = maxAccum; // drop backlog, never spiral
    let steps = 0;
    while (this.accumulator >= FIXED_DT && steps < MAX_SIM_STEPS) {
      this.accumulator -= FIXED_DT;
      this.stepSimulation(FIXED_DT, dtScale);
      steps++;
      if (s.phase !== "PLAYING") {
        this.accumulator = 0;
        break;
      }
    }
  }

  /** One fixed simulation step. Order preserved from the original update(). */
  stepSimulation(fixedDt, dtScale) {
    const s = this.state;
    const p = s.player;
    // Slow-motion scales the simulation dt inside the step; cosmetic decays
    // embedded in entity updates keep real time via rawStep (per-second
    // rates are identical to the original 60 fps behaviour).
    const dt = fixedDt * dtScale;
    const rawStep = fixedDt;

    if (p.overdriveTimer > 0) {
      p.overdriveTimer = Math.max(0, p.overdriveTimer - dt);
    } else {
      p.momentum = Math.max(0, p.momentum - 8 * dt);
    }

    if (s.combat.comboChainTimer > 0) {
      s.combat.comboChainTimer -= dt;
      if (s.combat.comboChainTimer <= 0) s.combat.comboChain = 0;
    }

    if (s.tutorial) {
      this.sfx.updateMusic(dt, s.era, true);
      this.tutorial.update(dt);
      if (!s.tutorial || s.tutorial.frozen) return;
      this.combat.updatePlayer(dt, rawStep);
      this.combat.updatePlayerProjectiles(dt);
      this.encounters.updateEnemies(dt, rawStep);
      this.combat.updateEnemyProjectiles(dt, rawStep);
      return;
    }

    this.addScore(dt * 15 * (1 + p.tier * 0.25) * (p.overdriveTimer > 0 ? 1.5 : 1));

    this.sfx.updateMusic(dt, s.era, !(s.encounter.boss && s.encounter.boss.dying));

    this.combat.updateEdgeCamp(dt);

    // 1. Evil Genius director
    const commands = this.director.update(
      dt,
      p.tier,
      s.entities.enemies.length,
      s.hazards.swoopWarnings.length,
      s.encounter.boss !== null,
      p.y,
      p.dir,
      s.combat.activeCampSide
    );
    for (const cmd of commands) {
      this.encounters.executeCommand(cmd);
      if (s.phase !== "PLAYING") return;
    }
    s.encounter.beatIndex = this.director.beatIndex;

    // 2. Wild swooper warning chevrons
    this.encounters.updateSwoopWarnings(dt);

    // 3./4. Tap-to-flip rail movement
    this.combat.updatePlayer(dt, rawStep);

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

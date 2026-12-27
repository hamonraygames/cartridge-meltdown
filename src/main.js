/**
 * LAST CORNER: SHAPE UP! — main.js (ES-module entry point)
 * ---------------------------------------------------------------------------
 * Finds the canvas, validates every dependency BEFORE the animation loop
 * starts, then creates and starts the Game.
 *
 * Run locally through a static web server (ES modules do not load over
 * file://):   python3 -m http.server
 * ---------------------------------------------------------------------------
 */
import { Game } from "./Game.js";
import { loadModels, loadWorlds, loadWardrobe } from "./render/Scene3D.js";
import { setLanguage, pickLanguage } from "./i18n.js";
import { GAME_W, GAME_H, DEBUG } from "./config.js";

function showStartupError(message) {
  console.error("LAST CORNER failed to start:", message);
  try {
    const box = document.createElement("div");
    box.setAttribute("role", "alert");
    box.style.cssText =
      "position:fixed;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:12px;" +
      "background:#07060d;color:#f4f6ff;font-family:'Courier New',monospace;text-align:center;padding:24px;z-index:100;";
    const title = document.createElement("div");
    title.textContent = "LAST CORNER failed to start";
    title.style.cssText = "font-size:18px;font-weight:bold;color:#ff2a85;";
    const detail = document.createElement("div");
    detail.textContent = message;
    detail.style.cssText = "font-size:13px;color:#f4f6ff;max-width:640px;word-break:break-word;";
    box.appendChild(title);
    box.appendChild(detail);
    document.body.appendChild(box);
  } catch (_) {
    /* non-DOM environments: the console error above is the fallback */
  }
}

// The studio logo stays up while the game loads. A tap skips the rest of it.
let skipIntro;
const intro = new Promise((done) => (skipIntro = done));
setTimeout(skipIntro, 1900);
// Keeps taps from reaching the game behind the logo.
function holdInput(e) {
  e.stopImmediatePropagation();
  skipIntro();
}
window.addEventListener("pointerdown", holdInput);
window.addEventListener("keydown", holdInput);

// Models that may come after the first frame.
function fetchLater(load) {
  load().catch((err) => {
    console.warn("Some models did not load, trying again:", err);
    setTimeout(fetchLater, 5000, load);
  });
}

async function boot() {
  const canvas = document.getElementById("game");
  if (!canvas || !(canvas instanceof HTMLCanvasElement)) {
    showStartupError('Missing <canvas id="game"> element.');
    return;
  }

  if (!canvas.getContext || !canvas.getContext("2d")) {
    showStartupError("Canvas 2D context is not available in this browser.");
    return;
  }

  // The whole layout (player rail, formation slots, boss anchoring) is
  // designed for 960x540 — refuse to run with a mismatched canvas instead
  // of rendering a broken playfield.
  if (canvas.width !== GAME_W || canvas.height !== GAME_H) {
    showStartupError(`Canvas must be ${GAME_W}x${GAME_H} (found ${canvas.width}x${canvas.height}).`);
    return;
  }

  // Optional in the markup; the share button simply won't appear if absent.
  const copyCardBtn = document.getElementById("copyCardBtn");
  if (!copyCardBtn) {
    console.warn("LAST CORNER: #copyCardBtn not found — score-card copy disabled.");
  }

  try {
    await loadModels();
  } catch (err) {
    showStartupError(`Could not load the 3D models: ${err && err.message ? err.message : err}`);
    return;
  }

  let game;
  try {
    game = new Game(canvas, { copyCardBtn });
    game.renderer.render(game.state); // the slow first frame happens behind the logo
    fetchLater(() => setLanguage(pickLanguage(game.meta.data.lang)));
    fetchLater(loadWardrobe);
    fetchLater(() => loadWorlds("worlds"));
    fetchLater(() => loadWorlds("worlds2"));
    fetchLater(() => loadWorlds("worlds3"));
  } catch (err) {
    showStartupError(String(err && err.message ? err.message : err));
    return;
  }

  await intro;
  window.removeEventListener("pointerdown", holdInput);
  window.removeEventListener("keydown", holdInput);
  window.goBack = () => game.back();
  if (window.AndroidShare) game.sfx.unlock(); // the app may play music before the first tap
  game.start();
  const cover = document.getElementById("intro");
  cover?.classList.add("done");
  cover?.addEventListener("transitionend", () => cover.remove());

  // Debug/test hook — only exposed in debug builds (?debug or the
  // "lastCorner_debug" localStorage flag).
  if (DEBUG) {
    window.__lcGame = game;
  }
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", boot, { once: true });
} else {
  boot();
}

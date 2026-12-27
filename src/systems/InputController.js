/**
 * LAST CORNER: SHAPE UP! — systems/InputController.js
 * ---------------------------------------------------------------------------
 * Translates pointer + keyboard input into game actions.
 *
 * Hardened input rules:
 *  - Only the PRIMARY pointer button (left mouse / touch / pen) flips.
 *    Right- and middle-clicks no longer trigger a blast, and the context
 *    menu is suppressed over the canvas.
 *  - Keyboard events that originate from interactive elements (the Copy
 *    Score Card button, inputs, links...) are ignored, so pressing Space
 *    with the button focused no longer both clicks it AND flips the ship.
 *  - The Evil Genius debug overlay (G) only responds when the game runs
 *    with the debug flag enabled (see config.js DEBUG).
 * ---------------------------------------------------------------------------
 */

const FLIP_KEYS = new Set(["Space", "ArrowUp", "ArrowDown", "KeyW"]);

function isInteractiveTarget(target) {
  if (!target || typeof target.closest !== "function") return false;
  if (target.closest("button, a, input, select, textarea, .sheet")) return true;
  return target.isContentEditable === true;
}

export class InputController {
  /**
   * @param {HTMLCanvasElement} canvas
   * @param {Object} handlers
   * @param {() => void} handlers.onTap         primary flip/parry action
   * @param {(down: boolean) => void} handlers.onHold  the button went down or up
   * @param {() => void} handlers.onToggleMute  S key
   * @param {() => void} handlers.onPause       P or Escape
   * @param {() => void} [handlers.onToggleOverlay] G key (debug builds only)
   * @param {boolean}    [handlers.debugEnabled] whether the overlay hotkey is active
   */
  constructor(canvas, handlers) {
    this.onTap = handlers.onTap;
    this.onHold = handlers.onHold;
    this.onToggleMute = handlers.onToggleMute;
    this.onPause = handlers.onPause;
    this.onToggleOverlay = handlers.onToggleOverlay || null;
    this.debugEnabled = !!handlers.debugEnabled;
    this.down = new Set(); // keys and fingers

    // Window-wide: the playfield is letterboxed inside the 3D world.
    window.addEventListener("pointerdown", (e) => {
      if (isInteractiveTarget(e.target)) return;
      // Touch/pen events report button 0; only filter non-primary mouse buttons.
      if (e.pointerType === "mouse" && e.button !== 0) return;
      e.preventDefault();
      window.focus(); // on itch.io the game sits in a frame, which gets no keys until it has focus
      if (e.isPrimary) this.down.clear(); // no other finger is down
      this.press(e.pointerId);
      this.onTap(e);
    });
    window.addEventListener("pointerup", (e) => this.release(e.pointerId));
    window.addEventListener("pointercancel", (e) => this.release(e.pointerId));
    window.addEventListener("blur", () => {
      this.down.clear();
      this.onHold(false);
    });
    window.addEventListener("keyup", (e) => {
      if (FLIP_KEYS.has(e.code)) this.release(e.code);
    });

    // Right-click over the game shouldn't pop a menu mid-boss-fight.
    window.addEventListener("contextmenu", (e) => e.preventDefault());

    window.addEventListener("keydown", (e) => {
      if (isInteractiveTarget(e.target)) return;

      if (FLIP_KEYS.has(e.code)) {
        e.preventDefault();
        if (e.repeat) return;
        this.press(e.code);
        this.onTap();
      } else if (e.code === "KeyP" || e.code === "Escape") {
        if (!e.repeat) this.onPause();
      } else if (e.code === "KeyG") {
        if (this.debugEnabled && this.onToggleOverlay) this.onToggleOverlay();
      } else if (e.code === "KeyS") {
        this.onToggleMute();
      }
    });
  }
  press(id) {
    this.down.add(id);
    this.onHold(true);
  }

  // Only the last one up counts.
  release(id) {
    if (this.down.delete(id) && !this.down.size) this.onHold(false);
  }
}

/**
 * LAST CORNER: SHAPE UP! — ui/ShareCard.js
 * ---------------------------------------------------------------------------
 * Personal-best persistence, the itch.io/Discord score-card generator and
 * the clipboard interaction for the "SHARE SCORE" button.
 *
 * Hardening applied:
 *  - The best score lives under a stable release key ("lastCorner_bestScore")
 *    and the legacy "_v9" value is migrated on first load.
 *  - The execCommand("copy") fallback now checks its return value: a failed
 *    copy reports failure instead of claiming "COPIED!".
 * ---------------------------------------------------------------------------
 */
import { t } from "../i18n.js";
import {
  STAGES,
  formatTime,
  STORAGE_KEY_BEST,
  LEGACY_STORAGE_KEYS
} from "../config.js";

export class ShareCard {
  /**
   * @param {HTMLButtonElement|null} button the #copyCardBtn element (optional)
   * @param {() => Object} getStats returns the live run stats used by the card
   */
  constructor(button, getStats) {
    this.button = button;
    this.getStats = getStats;
    this._bindButton();
  }

  // -------------------------------------------------------------------
  // Persistence (stable key + one-time v9 migration)
  // -------------------------------------------------------------------
  loadBestScore() {
    let best = 0;
    try {
      best = Math.max(0, parseInt(window.localStorage.getItem(STORAGE_KEY_BEST) || "0", 10) || 0);
    } catch (_) {
      return 0;
    }

    let migrated = 0;
    for (const legacyKey of LEGACY_STORAGE_KEYS) {
      try {
        const legacy = Math.max(0, parseInt(window.localStorage.getItem(legacyKey) || "0", 10) || 0);
        migrated = Math.max(migrated, legacy);
      } catch (_) {
        /* storage unavailable — ignore */
      }
    }

    if (migrated > best) {
      best = migrated;
      this.saveBestScore(best); // write once under the stable key
    }
    return best;
  }

  saveBestScore(val) {
    try {
      window.localStorage.setItem(STORAGE_KEY_BEST, String(Math.floor(val)));
    } catch (_) {}
  }

  // -------------------------------------------------------------------
  // Score card text
  // -------------------------------------------------------------------
  buildShareCardText() {
    const s = this.getStats();
    const worlds = Array.from({ length: STAGES }, (_, i) => (i < s.highestStage || s.bossesCracked > i ? "🟩" : i === s.highestStage ? "🟨" : "⬛")).join("");
    return [
      s.twist ? `LAST CORNER · ${t("DAILY")} ${t(s.twist)} · 🔥${s.streak}` : "LAST CORNER: SHAPE UP!",
      `${worlds} ${Math.floor(s.score).toLocaleString()}`,
      `⏱️ ${formatTime(s.runTime).slice(0, 5)}  🪙 ${s.perfectFlips}  🍒 ${s.fruit}${s.rescues ? `  💥 ${t("Last corners survived")}: ${s.rescues}` : ""}`,
      ...(s.outfit.length ? [`👒 ${s.outfit.map((name) => t(name)).join(" + ")}`] : []),
      "https://hamonraygames.github.io/cartridge-meltdown/"
    ].join("\n");
  }

  // -------------------------------------------------------------------
  // Button plumbing
  // -------------------------------------------------------------------
  showCopyButton(visible) {
    const btn = this.button;
    if (!btn) return;
    btn.style.display = visible ? "block" : "none";
    if (!visible) {
      btn.textContent = t("SHARE SCORE");
      btn.classList.remove("copied", "failed");
    }
  }

  _markCopied() {
    const btn = this.button;
    if (!btn) return;
    btn.textContent = t("COPIED!");
    btn.classList.add("copied");
    btn.classList.remove("failed");
    setTimeout(() => {
      btn.textContent = t("SHARE SCORE");
      btn.classList.remove("copied");
    }, 2000);
  }

  _markFailed() {
    const btn = this.button;
    if (!btn) return;
    btn.textContent = t("COPY FAILED");
    btn.classList.add("failed");
    btn.classList.remove("copied");
    setTimeout(() => {
      btn.textContent = t("SHARE SCORE");
      btn.classList.remove("failed");
    }, 2600);
  }

  _bindButton() {
    const btn = this.button;
    if (!btn) return;

    // Keep canvas taps from bleeding through when the button is hit.
    btn.addEventListener("pointerdown", (e) => e.stopPropagation());

    btn.addEventListener("click", (e) => {
      e.stopPropagation();
      const text = this.buildShareCardText();
      if (window.AndroidShare) {
        window.AndroidShare.text(text);
        return;
      }

      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard
          .writeText(text)
          .then(() => this._markCopied())
          .catch(() => this._fallbackCopy(text));
      } else {
        this._fallbackCopy(text);
      }
    });
  }

  /** Legacy textarea fallback — only reports success when copy truly worked. */
  _fallbackCopy(text) {
    try {
      const ta = document.createElement("textarea");
      ta.value = text;
      ta.setAttribute("readonly", "");
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      let ok = false;
      try {
        ok = document.execCommand("copy");
      } catch (_) {
        ok = false;
      }
      document.body.removeChild(ta);
      if (ok) this._markCopied();
      else this._markFailed();
    } catch (_) {
      this._markFailed();
    }
  }
}

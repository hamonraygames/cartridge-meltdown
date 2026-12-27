// The wardrobe screen: tabs, tiles and a live hero to dress. The hero itself is drawn by Scene3D.fitting().
import { SLOTS, ITEMS, NEEDS, itemById } from "../wardrobe.js";
import { t } from "../i18n.js";
import { img, html } from "./Overlay.js";

const $ = (id) => document.getElementById(id);
const COLUMNS = 5; // as in style.css

export class Wardrobe {
  constructor(game) {
    this.game = game;
    this.view = game.state.ui.fitting;
    if (!$("wardrobe")) return;
    html($("tabs"), SLOTS.map(({ id, name, icon }) => `<button type="button" data-slot="${id}" aria-label="${t(name)}">${img(icon)}<b></b></button>`).join(""));
    $("tabs").addEventListener("click", (e) => {
      const tab = e.target.closest("button");
      if (tab) this.show(tab.dataset.slot);
    });
    $("tiles").addEventListener("click", (e) => {
      const tile = e.target.closest("button");
      if (tile) this.pick(itemById(tile.dataset.id));
    });
    $("surpriseBtn").addEventListener("click", () => this.surprise());
    this.bindTurning();
    window.addEventListener("keydown", (e) => this.onKey(e), true);
  }

  get meta() {
    return this.game.meta;
  }

  items(slot = this.view.slot) {
    return ITEMS.filter((item) => item.slot === slot);
  }

  open() {
    this.game.state.ui.newItems.length = 0;
    this.meta.collect();
    this.meta.count("fittings");
    const fresh = ITEMS.find((item) => this.meta.isNew(item));
    this.view.yaw = 0;
    this.show(fresh ? fresh.slot : this.view.slot);
  }

  close() {
    this.meta.see(this.items());
    this.view.locked = null;
    document.activeElement?.blur(); // a focused button would swallow Space
  }

  show(slot) {
    if (slot !== this.view.slot) this.meta.see(this.items());
    this.view.slot = slot;
    this.view.locked = null;
    const items = this.items();
    $("tiles").innerHTML = `<button type="button" data-id="" aria-label="${t("Nothing")}">${slot === "body" ? img("hero_4") : "✕"}</button>` + items.map((item) => {
      const got = this.meta.data.got[item.id];
      const { now, need } = this.meta.progress(item);
      return `<button type="button" data-id="${item.id}" class="${got ? "got" : ""} ${item.rare ? "rare" : ""}" aria-label="${got ? t(item.name) : "Locked"}">
        ${img(item.icon)}${got ? "" : `<span class="bar"><i style="width:${Math.round((now / need) * 100)}%"></i></span>`}${this.meta.isNew(item) ? `<b>${t("NEW")}</b>` : ""}</button>`;
    }).join("");
    this.refresh();
    this.explain(itemById(this.meta.data.outfit[slot]));
  }

  refresh() {
    const { outfit } = this.meta.data;
    for (const tile of $("tiles").children) {
      const { id } = tile.dataset;
      tile.classList.toggle("on", id === (outfit[this.view.slot] || ""));
      if (id && !this.meta.isNew(itemById(id))) tile.querySelector("b")?.remove();
    }
    for (const tab of $("tabs").children) {
      const { slot } = tab.dataset;
      const fresh = this.items(slot).filter((item) => this.meta.isNew(item)).length;
      tab.classList.toggle("on", slot === this.view.slot);
      tab.lastChild.textContent = fresh || "";
    }
  }

  // Wears it, or takes it off. A locked one is only shown as a shadow.
  pick(item) {
    const { sfx, meta } = this.game;
    const locked = item && !meta.data.got[item.id];
    this.view.locked = locked ? item : null;
    this.view.at = performance.now();
    if (locked) {
      sfx.shieldClink();
    } else {
      const { slot } = this.view;
      this.game.wear({ slot, id: item && meta.data.outfit[slot] !== item.id ? item.id : null });
      if (item) meta.see([item]);
      sfx.starChange(this.items().indexOf(item) % 6);
      if (slot === "body") sfx.complain(74, 1, true);
    }
    this.refresh();
    this.explain(item);
  }

  // Name, and how to unlock it.
  explain(item) {
    if (!item) return html($("how"), `<strong>${t(SLOTS.find((s) => s.id === this.view.slot).name)}</strong><em>${this.items().filter((i) => this.meta.data.got[i.id]).length}/${this.items().length}</em>`);
    if (this.meta.data.got[item.id]) return html($("how"), `<strong>${t(item.name)}</strong>`);
    const { now, need } = this.meta.progress(item);
    const [what] = item.need;
    const [icon, text] = NEEDS[what] || [what, t("Beat")];
    html($("how"), `${icon ? img(icon) : "<strong>?</strong>"}<p>${t(text)}</p>${icon && what !== "capsule" ? `<em>${now}/${need}</em>` : ""}`);
  }

  surprise() {
    for (const { id } of SLOTS) {
      const owned = this.items(id).filter((item) => this.meta.data.got[item.id]);
      const item = Math.random() < 0.75 ? owned[Math.floor(Math.random() * owned.length)] : null;
      this.game.wear({ slot: id, id: item?.id || null });
    }
    this.view.locked = null;
    this.view.at = performance.now();
    this.game.sfx.power();
    this.refresh();
    this.explain(itemById(this.meta.data.outfit[this.view.slot]));
  }

  // Drag the hero to turn it, tap it to annoy it.
  bindTurning() {
    const stage = $("mannequin");
    let from = null, moved = 0;
    stage.addEventListener("pointerdown", (e) => {
      e.stopPropagation(); // anywhere else a press closes the panel
      stage.setPointerCapture(e.pointerId);
      from = e.clientX;
      moved = 0;
    });
    stage.addEventListener("pointermove", (e) => {
      if (from === null) return;
      this.view.yaw += (e.clientX - from) * 0.012;
      moved += Math.abs(e.clientX - from);
      from = e.clientX;
    });
    stage.addEventListener("pointercancel", () => { from = null; });
    stage.addEventListener("pointerup", () => {
      from = null;
      if (moved > 8) return;
      this.view.at = performance.now();
      this.game.sfx.complain(74, Math.floor(Math.random() * 3), true);
    });
  }

  // Arrows walk over the tiles, and over the tabs above them. Enter and Space press.
  onKey(e) {
    if (this.game.state.ui.panel !== "wardrobe") return;
    if (e.code === "Escape") {
      this.game.setPanel(null);
    } else if (e.code.startsWith("Arrow")) {
      const tabs = [...$("tabs").children], tiles = [...$("tiles").children];
      const at = document.activeElement;
      const step = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -COLUMNS, ArrowDown: COLUMNS }[e.code];
      if (tabs.includes(at)) {
        const next = Math.abs(step) === 1 ? tabs.at((tabs.indexOf(at) + step) % tabs.length) : tiles[0];
        next.focus();
        if (next !== tiles[0]) this.show(next.dataset.slot);
      } else if (!tiles.includes(at)) {
        (tiles.find((tile) => tile.classList.contains("on")) || tiles[0]).focus();
      } else {
        const next = tiles.indexOf(at) + step;
        (next < 0 ? tabs.find((tab) => tab.classList.contains("on")) : tiles[Math.min(next, tiles.length - 1)]).focus();
      }
    } else if (e.code === "Space" && document.activeElement === document.body) {
      this.surprise();
    } else {
      return;
    }
    e.preventDefault();
    e.stopImmediatePropagation();
  }
}

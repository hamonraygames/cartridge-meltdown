// Translations. The English text is the key; numbers in it become "#", a name put into it is "{}".
export const LANGUAGES = {
  en: "English", es: "Español", pt: "Português", fr: "Français", de: "Deutsch", ru: "Русский", tr: "Türkçe", id: "Bahasa Indonesia",
  fa: "فارسی", ar: "العربية", hi: "हिन्दी", zh: "简体中文", ja: "日本語", ko: "한국어"
};
const RIGHT_TO_LEFT = ["fa", "ar"];
const OWN_FONT = ["fa", "ar", "hi", "ru", "tr", "zh", "ja", "ko"];
const NUMBER = /\p{Nd}(?:[\p{Nd},.٬٫’'\u00a0\u202f]*\p{Nd})?/gu;

let words = {};
let current = "en";
let wanted = "en";
let face = null;

export const keyOf = (text) => text.replace(NUMBER, "#");

export function t(text, name) {
  if (current === "en") return name === undefined ? text : text.replace("{}", name);
  let found = words[text] || words[text.toUpperCase()];
  if (!found) {
    const numbers = text.match(NUMBER) || [];
    found = words[keyOf(text)]?.replace(/#/g, () => numbers.shift()) || text;
  }
  return name === undefined ? found : found.replace("{}", t(name));
}

/** The saved language, or the first one of the device that we have. */
export function pickLanguage(saved) {
  const liked = [saved, ...(globalThis.navigator?.languages || [])];
  return liked.map((tag) => tag?.split("-")[0]).find((tag) => LANGUAGES[tag]) || "en";
}

export async function setLanguage(lang) {
  wanted = lang;
  const [loaded, font] = await Promise.all([
    lang === "en" ? {} : import(`./i18n/${lang}.js`),
    loadFont(lang).catch((err) => console.warn("No font for", lang, err)) // the device's own letters will do
  ]);
  if (wanted !== lang) return; // another one was picked meanwhile
  if (face) document.fonts.delete(face);
  if ((face = font)) document.fonts.add(face);
  words = loaded.default;
  current = lang;
  document.documentElement.lang = lang;
  document.documentElement.toggleAttribute("data-rtl", RIGHT_TO_LEFT.includes(lang));
  for (const el of document.querySelectorAll("[id][aria-label]")) {
    el.ariaLabel = t((el.dataset.label ||= el.ariaLabel));
    if (el.title) el.title = el.ariaLabel;
  }
  for (const el of document.querySelectorAll("[data-t]")) el.textContent = t((el.dataset.t ||= el.textContent));
}

// Our own font only has western letters. "Letters" holds what the others need, and only that: see test/i18n.mjs.
async function loadFont(lang) {
  if (!OWN_FONT.includes(lang)) return null;
  return new FontFace("Letters", `url("${new URL(`../assets/fonts/${lang}.woff2`, import.meta.url).href}")`, {
    unicodeRange: lang === "zh" ? "U+80-FFFF" : "U+0-FFFF" // its zero looks like a missing letter
  }).load();
}

/** For the canvas. */
export const FONT = '"Letters", "Lilita One", sans-serif';
export const isRightToLeft = (text) => /[\u0600-\u06ef]/.test(text);

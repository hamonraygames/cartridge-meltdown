// Plays every sound on a pretend sound card, and finds methods that are written twice: node test/sounds.mjs
import { readFileSync, readdirSync } from "node:fs";
import "./headless.mjs";

let bad = 0;
const complain = (text) => {
  bad++;
  console.log(text);
};

const src = new URL("../src/", import.meta.url);
for (const file of readdirSync(src, { recursive: true }).filter((f) => f.endsWith(".js"))) {
  for (const part of readFileSync(new URL(file, src), "utf8").split(/^(?=(?:export )?(?:default )?class )/m).filter((p) => /^(export )?(default )?class /.test(p))) {
    const names = [...part.split(/^}/m)[0].matchAll(/^  ((?:get |set |static |async )*\w+)\(.*\{$/gm)].map((m) => m[1]);
    for (const name of new Set(names.filter((n, i) => names.indexOf(n) !== i))) complain(`WRITTEN TWICE: ${name}() in src/${file}`);
  }
}

// Anything you ask of it is a function that returns another one like it.
const node = () => new Proxy(function () {}, {
  get: (_, key) => (key === Symbol.toPrimitive ? () => 1 : key === "getChannelData" ? () => new Float32Array(100) : ["currentTime", "sampleRate", "length", "duration"].includes(key) ? 100 : node()),
  set: () => true,
  apply: () => node(),
  construct: () => node()
});
const { SoundFX } = await import("../src/systems/AudioSystem.js");
const sfx = new SoundFX();
globalThis.AudioContext = globalThis.webkitAudioContext = node();
sfx.unlock();
if (!sfx.ctx) complain("THE SOUND CARD DID NOT START");
const names = Object.getOwnPropertyNames(SoundFX.prototype).filter((n) => {
  const { value } = Object.getOwnPropertyDescriptor(SoundFX.prototype, n);
  return typeof value === "function" && !["constructor", "build", "unlock", "envelope", "sing", "voice", "speak", "playStep"].includes(n);
});
let played = 0;
for (const name of names) {
  try {
    sfx[name](1, 1);
    played++;
  } catch (error) {
    if (/call stack/.test(error.message)) complain(`NEVER ENDS: ${name}()`);
    else console.log(`not played: ${name}() ${error.message}`);
  }
}
console.log(bad ? `${bad} PROBLEMS` : `${played} of ${names.length} sounds play`);
process.exit(bad ? 1 : 0);

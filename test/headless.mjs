// Lets the real game run in Node: no screen, no sound, a clock that only moves when told.
import { registerHooks } from "node:module";

registerHooks({
  resolve: (name, context, next) =>
    name.endsWith("render/Renderer.js")
      ? { url: "data:text/javascript,export class Renderer { render() {} }", shortCircuit: true }
      : next(name, context)
});
const store = new Map([["lastCorner_tutorialDone", "1"]]);
globalThis.window = globalThis;
globalThis.location = { search: process.env.SEARCH || "" }; // SEARCH="?holiday=0" turns the season off
globalThis.addEventListener = () => {};
globalThis.document = { getElementById: () => null, addEventListener() {} };
Object.defineProperty(globalThis, "localStorage", { value: { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, v), removeItem: (k) => store.delete(k) } });
let clock = 0;
performance.now = () => clock;
export const tick = () => { clock += 1000 / 60; };

// The 3D world, filling the window behind the 2D canvas. Read-only, like Renderer.
import { ROLLERS } from "../systems/Obstacles.js";
import { CRATE } from "../systems/FlockGames.js";
import * as THREE from "three";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { World, WORLDS } from "./World.js";
import { swayAt, createSway } from "../systems/springs.js";
import { buddySpot, GLIDE } from "../systems/CombatSystem.js";
import { DEATH_TIME } from "../systems/BossDeaths.js";
import { CLOWNS, clownAt, GATE } from "../systems/BossTricks.js";
import { DOOR_SPLIT } from "../systems/PickupSystem.js";
import { MIDS } from "../systems/MidBosses.js";
import { GANG } from "../systems/Funny.js";
import { MODELS } from "../regions.js";
import { drawProps } from "./props.js";
import { ITEMS, itemById, outfitOf } from "../wardrobe.js";
import { DEBUG, HOLIDAY, NEW_YEAR, GAME_W, GAME_H, PLAYER_X, ERAS, SHAPE_TIERS, WEAPONS, COINS, COMBOS, comboOf, mirrorY, isEnemyVulnerable, getEdgeAimTilt } from "../config.js";

const FOV = 35;
// Dark toy outline: the back faces, pushed out 2 units along their normals.
const OUTLINE = new THREE.MeshBasicMaterial({ color: "#220a3a", side: THREE.BackSide });
OUTLINE.onBeforeCompile = (shader) => {
  shader.vertexShader = shader.vertexShader.replace("#include <project_vertex>",
    "#include <project_vertex>\nvec3 outlineNormal = normal;\n#ifdef USE_INSTANCING\noutlineNormal = mat3(instanceMatrix) * normal;\n#endif\nmvPosition.xyz += normalize(normalMatrix * outlineNormal) * 2.0;\ngl_Position = projectionMatrix * mvPosition;");
};

// At this distance, 1 world unit on the z=0 plane is exactly 1 game pixel.
export const CAM_Z = GAME_H / 2 / Math.tan((FOV * Math.PI) / 360);
// Upper bound on rendered pixels, so large Retina windows stay at 60 fps.
const PIXEL_BUDGET = 2.6e6;

// Added to every position while one thing is drawn, see Scene3D.outward.
let shift = { dx: 0, dy: 0 };
const NO_SHIFT = shift;
const past = (v, from, to) => Math.min(1, Math.max(0, (v - from) / (to - from)));

function place(object, x, y, z) {
  const k = (CAM_Z - z) / CAM_Z;
  object.position.set((x + shift.dx - GAME_W / 2) * k, (GAME_H / 2 - y - shift.dy) * k, z);
  return k;
}

function extrude(points) {
  const shape = new THREE.Shape(points.map(([x, y]) => new THREE.Vector2(x, y)));
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.5, bevelThickness: 0.18, bevelSize: 0.12, bevelSegments: 3
  });
  return geo.translate(0, 0, -0.25);
}

function polygon(sides, inner = 1) {
  const n = inner === 1 ? sides : sides * 2;
  return extrude(Array.from({ length: n }, (_, i) => {
    const r = i % 2 === 1 ? inner : 1;
    const a = (i / n) * Math.PI * 2;
    return [Math.cos(a) * r, Math.sin(a) * r];
  }));
}

// Shapes drawn many at a time, one draw call per batch.
const RAINBOW = ["#ffe047", "#ff8ad8", "#6fe6ff", "#8dff8a"];
const FLAT = {
  disc: new THREE.CircleGeometry(1, 20),
  ring: new THREE.RingGeometry(0.86, 1, 40),
  quad: new THREE.PlaneGeometry(2, 2),
  capsule: new THREE.CapsuleGeometry(0.5, 1, 4, 10).rotateZ(Math.PI / 2)
};

function haloTexture() {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 64;
  const ctx = canvas.getContext("2d");
  const gradient = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  gradient.addColorStop(0, "#ffffff");
  gradient.addColorStop(0.4, "#ffffff66");
  gradient.addColorStop(1, "#ffffff00");
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(canvas);
}

class Batch {
  constructor(scene, geo, capacity, { material, shell, ...look } = {}) {
    material ||= new THREE.MeshBasicMaterial({ toneMapped: false, ...look });
    this.mesh = new THREE.InstancedMesh(geo, material, capacity);
    this.mesh.frustumCulled = false;
    this.dummy = new THREE.Object3D();
    this.color = new THREE.Color();
    this.count = 0;
    scene.add(this.mesh);
    if (shell) {
      this.shell = new THREE.InstancedMesh(shell, OUTLINE, capacity);
      this.shell.instanceMatrix = this.mesh.instanceMatrix;
      this.shell.frustumCulled = false;
      scene.add(this.shell);
    }
  }

  // Same coordinates as Scene3D.put: x and y are game pixels.
  add(color, x, y, z, sx, sy = sx, rot = 0, tilt = 0) {
    if (this.count >= this.mesh.instanceMatrix.count) return;
    const k = place(this.dummy, x, y, z);
    this.dummy.scale.set(sx * k, sy * k, sx * k);
    this.dummy.rotation.set(tilt, 0, -rot);
    this.dummy.updateMatrix();
    this.mesh.setMatrixAt(this.count, this.dummy.matrix);
    this.mesh.setColorAt(this.count, this.color.set(color));
    this.count++;
  }

  flush() {
    for (const mesh of [this.mesh, this.shell]) if (mesh) mesh.count = this.count;
    if (this.count) for (const data of [this.mesh.instanceMatrix, this.mesh.instanceColor]) {
      data.clearUpdateRanges();
      data.addUpdateRange(0, this.count * data.itemSize); // sending all of it is slow
      data.needsUpdate = true;
    }
    this.count = 0;
  }
}

const GEO = {
  ball: new THREE.SphereGeometry(1, 24, 16),
  box: new THREE.BoxGeometry(1, 1, 1),
  cone: new THREE.ConeGeometry(1, 1, 16),
  rock: new THREE.DodecahedronGeometry(1),
  ring: new THREE.TorusGeometry(1, 0.06, 8, 48),
  disc: new THREE.CircleGeometry(1, 24),
  beam: new THREE.CylinderGeometry(1, 1, 1, 12).rotateZ(Math.PI / 2),
  3: polygon(3),
  saw: polygon(9, 0.66),
  star: polygon(5, 0.5)
};

// Where things go on each hero shape and character, in model units: the top of the head,
// and the belt's middle, height and half its width. lean: how far behind the middle hair grows.
// How big what the joke costumes throw is, and how fast it spins.
const THROWN = { slipper: [26, 17], pie: [19, 9], banana: [19, 14], longship: [38, 0], doll: [27, 13] };

const FIT = {
  1: { head: 0.5, lean: -0.25, belt: [-0.15, -0.44, 0.52] },
  3: { head: 0.76, lean: -0.24, belt: [-0.24, -0.62, 0.58] },
  4: { head: 1.0, belt: [0, -0.62, 0.52] },
  5: { head: 1.0, belt: [-0.1, -0.64, 0.84] },
  6: { head: 0.94, belt: [0, -0.64, 0.8] },
  8: { head: 1.12, belt: [0, -0.66, 0.96] },
  toast: { head: 0.86, belt: [0, -0.62, 0.78] },
  dice: { head: 0.78, belt: [0, -0.62, 0.8] },
  cactus: { head: 0.92, belt: [0, -0.5, 0.74] },
  gloomy: { head: 0.86, belt: [0, -0.5, 0.88] },
  washer: { head: 0.88, belt: [0, -0.76, 0.8] },
  teapot: { head: 0.82, belt: [0, -0.56, 0.76] },
  robot: { head: 0.72, belt: [0, -0.62, 0.8] },
  mummy: { head: 0.62, belt: [0, -0.56, 0.9] },
  sandwich: { head: 0.8, belt: [0, -0.72, 0.92] },
  king: { head: 0.62, belt: [0, -0.62, 0.84] }
};

// The dart is small, so its hair and glasses are too.
const wornSize = (sides, body) => (!body && sides === 1 ? 0.78 : 1);

const pulse = (t, every, long) => { const k = (t % every) / long; return k < 1 ? k * k * (3 - 2 * k) : 0; };
// How each character fidgets. wave moves its loose parts, also in play; the rest is for the title and the wardrobe.
const FIDGETS = {
  toast: (t) => ({ hop: Math.sin(pulse(t, 2.6, 0.5) * Math.PI) * 0.6 }), // pops up
  dice: (t) => ({ rot: pulse(t, 3, 0.7) * Math.PI * 2, hop: Math.sin(pulse(t, 3, 0.7) * Math.PI) * 0.5 }),
  cactus: (t) => ({ rot: Math.sin(t * 2.4) * 0.1, wave: Math.sin(t * 7) * 0.25 }),
  gloomy: (t) => ({ squash: Math.sin(t * 1.8) * 0.06, hop: Math.sin(t * 1.3) * 0.12, wave: Math.sin(t * 9) * 0.12 }),
  washer: (t) => ({ rot: Math.sin(t * 38) * 0.02 * (Math.sin(t * 1.5) > 0), wave: t * 5 }),
  teapot: (t) => ({ rot: Math.sin(pulse(t, 3.2, 1.1) * Math.PI) * 0.3, wave: Math.sin(t * 30) * 0.07 }),
  robot: (t) => ({ rot: Math.round(Math.sin(t * 2.2) * 2) * 0.07, wave: Math.round(Math.sin(t * 4) * 2) * 0.22 }),
  mummy: (t) => ({ rot: Math.sin(t * 24) * 0.035 * (t % 3 < 0.8) }),
  king: (t) => ({ rot: Math.sin(t * 1.6) * 0.05, wave: Math.sin(t * 2.2) * 0.35 }), // a royal wave
  sandwich: (t) => ({ squash: Math.sin(t * 5) * 0.07, wave: Math.sin(t * 5) * 0.2 })
};

// Whole-body colours: paint, glow and how strong it glows.
const DYES = {
  ice: ["#9fe4ff", "#2f8fd0", 0.55],
  sick: ["#8fd84a", "#3f8f1a", 0.3],
  gold: ["#ffc21f", "#ffa000", 0.8],
  shadow: ["#1c0b3a", "#1c0b3a", 0.6]
};

// Toy shading: each vertex brings its own roughness and metalness, and the sky lights the edges.
const RIM = { value: new THREE.Color("#ffffff") };
function toyShading(shader) {
  shader.uniforms.rimColor = RIM;
  shader.vertexShader = shader.vertexShader
    .replace("#include <common>", "#include <common>\nattribute vec2 finish;\nvarying vec2 vFinish;")
    .replace("#include <begin_vertex>", "#include <begin_vertex>\nvFinish = finish;");
  shader.fragmentShader = shader.fragmentShader
    .replace("#include <common>", "#include <common>\nvarying vec2 vFinish;\nuniform vec3 rimColor;")
    .replace("#include <roughnessmap_fragment>", "float roughnessFactor = vFinish.x;")
    .replace("#include <metalnessmap_fragment>", "float metalnessFactor = vFinish.y;")
    .replace("#include <opaque_fragment>",
      "float rim = pow(1.0 - saturate(dot(normal, normalize(vViewPosition))), 2.6);\noutgoingLight += rimColor * rim * (0.35 + 0.65 * saturate(normal.y + 0.3));\n#include <opaque_fragment>");
}

// clone() forgets the shader patch.
export function cloneMaterial(base) {
  const copy = base.clone();
  copy.onBeforeCompile = base.onBeforeCompile;
  return copy;
}

// Keeps one half of a model (side: 1 or -1), hollow like a chocolate egg.
function cutInHalf(m, side) {
  const shade = m.onBeforeCompile;
  m.side = THREE.DoubleSide;
  m.customProgramCacheKey = () => `${shade} cut`;
  m.onBeforeCompile = (shader) => {
    shade(shader);
    shader.uniforms.cutSide = { value: side };
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vCut;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvCut = position;");
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vCut;\nuniform float cutSide;")
      .replace("#include <clipping_planes_fragment>", "if (cutSide * (vCut.y + vCut.x * 0.4) < 0.0) discard;")
      .replace("#include <opaque_fragment>", "if (!gl_FrontFacing) outgoingLight = vec3(1.0, 0.86, 0.66);\n#include <opaque_fragment>");
  };
}

const library = new Map(); // model name -> template
const CLAY = new THREE.MeshStandardMaterial({ vertexColors: true, name: "clay" });
CLAY.onBeforeCompile = toyShading;
const GLOW = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false, name: "glow" });

const shells = new WeakMap(); // merged geometry -> its outline geometry

// Unpacks a compressed mesh to plain floats and adds its material's finish.
function plainGeometry({ geometry, material }) {
  const geo = new THREE.BufferGeometry().setIndex(geometry.index);
  const count = geometry.attributes.position.count;
  for (const name of ["position", "normal", "color"]) {
    const from = geometry.attributes[name];
    const to = new THREE.BufferAttribute(new Float32Array(count * 3).fill(1), 3);
    if (from) for (let i = 0; i < count; i++) to.setXYZ(i, from.getX(i), from.getY(i), from.getZ(i));
    geo.setAttribute(name, to);
  }
  const finish = new Float32Array(count * 2);
  for (let i = 0; i < count; i++) finish.set([material.roughness ?? 1, material.metalness ?? 0], i * 2);
  return geo.setAttribute("finish", new THREE.BufferAttribute(finish, 2));
}

// One draw call per moving part and finish: pieces become one mesh with vertex colours.
function mergeMeshes(group, meshes, material) {
  if (!meshes.length) return;
  const geos = meshes.map((mesh) => {
    mesh.updateMatrix();
    const geo = plainGeometry(mesh);
    const { array } = geo.attributes.color;
    const { r, g, b } = mesh.material.color;
    for (let i = 0; i < array.length; i += 3) {
      array[i] *= r;
      array[i + 1] *= g;
      array[i + 2] *= b;
    }
    return geo.applyMatrix4(mesh.matrix);
  });
  const merged = new THREE.Mesh(mergeGeometries(geos), material);
  // Tiny parts (pupils, highlights) get no outline, or they turn into dark blots.
  const big = geos.filter((_, i) => !meshes[i].name.startsWith("detail"));
  if (material === CLAY && big.length) shells.set(merged.geometry, mergeGeometries(big));
  group.remove(...meshes);
  group.add(merged);
}

function merge(group) {
  const meshes = group.children.filter((c) => c.isMesh && !c.material.name.startsWith("tint"));
  const glows = (mesh) => mesh.material.name.startsWith("glow_");
  mergeMeshes(group, meshes.filter((m) => !glows(m)), CLAY);
  mergeMeshes(group, meshes.filter(glows), GLOW);
  for (const mesh of group.children) {
    if (!mesh.isMesh || !mesh.material.name.startsWith("tint")) continue;
    mesh.geometry = plainGeometry(mesh);
    mesh.material.vertexColors = true;
    mesh.material.onBeforeCompile = toyShading;
  }
}

// In the holidays everyone with eyes wears a hat, part of the model so it costs nothing to draw.
const BAREHEADED = ["clay_dodo", "telly", "coat", "pogo", "santa_chicken", "mecha_rooster", "snowman", "gift", "present", "admiral", "chef", "hoo_door", "pharaoh", "perfect_circle", "wiseguy", "don", "giggles", "honkleberry", "bellbat", "snorer", "lord_doze", "jabber", "lifter", "big_pecks", "zorp", "space_cow", "beamer", "holly", "overlord_omelet", "simorgh", "dragon"];
function dressUp(root) {
  const eyes = root.getObjectByName(`${root.name}__eyes`);
  if (!eyes || root.name.startsWith("hero") || BAREHEADED.includes(root.name) || itemById(root.name)) return;
  const box = new THREE.Box3().setFromObject(root);
  const size = Math.min(0.75, (box.max.x - box.min.x) * 0.36);
  const at = new THREE.Matrix4().compose(new THREE.Vector3(eyes.position.x, Math.min(box.max.y - size * 0.3, eyes.position.y + size * 0.9), 0),
    new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), 0.15), new THREE.Vector3(size, size, size));
  for (const part of library.get("hat_santa").children) {
    const mesh = new THREE.Mesh(part.geometry, part.material);
    part.updateMatrix();
    mesh.applyMatrix4(at.clone().multiply(part.matrix));
    root.add(mesh);
  }
}

async function readModels(file) {
  const gltf = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(new URL(`../../assets/${file}.glb`, import.meta.url).href);
  return [...gltf.scene.children];
}

function addModel(root) {
  if (HOLIDAY) dressUp(root);
  for (const group of [root, ...root.children.filter((c) => !c.isMesh)]) merge(group);
  library.set(root.name, root);
}

// Must finish before a Scene3D is created, so nothing is ever invisible.
export async function loadModels() {
  const [models, silly, mids, holiday] = await Promise.all([readModels("models"), readModels("silly"), readModels("mids"), HOLIDAY ? readModels("holiday") : []]);
  [...holiday, ...models, ...silly, ...mids].forEach(addModel);
  for (const era of ERAS) era.loading = !library.has(era.bossType);
  MODELS.loading = true;
}

// Joins what someone wears into one model, so an outfit costs hardly any extra draw calls.
// pieces: [model, position, scale, leave out these parts]
function joinModels(name, pieces) {
  const root = new THREE.Group();
  root.name = name;
  const solid = { clay: [], glow: [], shell: [] };
  for (const [from, at, scale, without = []] of pieces) {
    const spot = new THREE.Matrix4().compose(new THREE.Vector3(...at), new THREE.Quaternion(), new THREE.Vector3(...scale));
    const add = (mesh, matrix) => {
      solid[mesh.material.name].push(mesh.geometry.clone().applyMatrix4(matrix));
      if (shells.has(mesh.geometry)) solid.shell.push(shells.get(mesh.geometry).clone().applyMatrix4(matrix));
    };
    for (const child of library.get(from).children) {
      const id = child.name.split("__")[1];
      if (child.isMesh) {
        add(child, spot);
      } else if (id === "top") {
        if (!without.includes(id)) for (const mesh of child.children) add(mesh, new THREE.Matrix4().makeTranslation(child.position).premultiply(spot));
      } else {
        const moving = child.clone();
        moving.name = `${name}__${id}`;
        moving.position.applyMatrix4(spot);
        moving.scale.set(...scale);
        root.add(moving);
      }
    }
  }
  for (const [geos, material] of [[solid.clay, CLAY], [solid.glow, GLOW]]) {
    if (geos.length) root.add(new THREE.Mesh(mergeGeometries(geos), material));
  }
  shells.set(root.children.at(solid.glow.length ? -2 : -1).geometry, mergeGeometries(solid.shell));
  for (const geo of Object.values(solid).flat()) geo.dispose();
  library.set(name, root);
}

const chores = []; // done one per frame, so the game stays smooth

// The worlds you cannot reach in the first minute. Until one is ready, the doors do not offer it.
export async function loadWorlds(file) {
  const roots = await readModels(file);
  for (const root of roots) {
    chores.push(() => addModel(root));
    chores.push((scene) => scene.model(root.name, GAME_W / 2, GAME_H / 2, 0, 0.001));
  }
  for (const era of ERAS) {
    if (roots.some(({ name }) => name === era.bossType)) chores.push((scene) => scene.addWorld(era.id), () => { era.loading = false; });
  }
}

// Until this is here, the hero wears only its hat and nothing from around the world appears.
export async function loadWardrobe() {
  const roots = (await Promise.all(["wardrobe", "regions"].map(readModels))).flat();
  const shown = roots.map(({ name }) => name).filter((name) => !itemById(name) && !name.startsWith("wear_"));
  while (roots.length) {
    const some = roots.splice(0, 4);
    chores.push(() => some.forEach(addModel));
  }
  for (const name of shown) chores.push((scene) => scene.model(name, GAME_W / 2, GAME_H / 2, 0, 0.001));
  chores.push((scene) => {
    scene.looks.ready = true;
    MODELS.loading = false;
  });
}

export class Scene3D {
  constructor(canvas) {
    this.gl = new THREE.WebGLRenderer({ canvas, antialias: true });
    this.gl.debug.checkShaderErrors = DEBUG; // slow on phones
    this.gl.toneMapping = THREE.NeutralToneMapping;
    this.gl.autoClear = false;

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(FOV, GAME_W / GAME_H, 10, 5000);

    const pmrem = new THREE.PMREMGenerator(this.gl);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environmentIntensity = 0.5;
    const sun = new THREE.DirectionalLight("#fff0d8", 2.2);
    sun.position.set(-450, 800, 600);
    this.scene.add(sun, new THREE.HemisphereLight("#eef8ff", "#9a6a86", 1.15));

    this.world = new World(library, CLAY, GLOW);
    this.gl.shadowMap.enabled = true;
    this.gl.shadowMap.type = THREE.PCFShadowMap;

    this.pool = [];
    this.used = 0;
    this.quality = 1; // share of the full resolution
    this.speed = { frames: 0, total: 0, last: 0, slow: 0, before: Infinity, done: false };
    this.materials = new Map();
    this.models = new Map(); // model name -> { items, used }
    this.variants = new Map();
    for (const name of [...library.keys()]) if (name.startsWith("look|")) library.delete(name); // made for a lost scene
    this.looks = { outfit: null, names: [], ready: library.has("toast") };
    this.wake = []; // where the trail's shapes were left behind
    const spike = library.get("spike").children[0].geometry;
    const halo = { map: haloTexture(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending };
    this.batch = {
      splats: new Batch(this.scene, FLAT.disc, 320, { transparent: true, opacity: 0.16, depthWrite: false }),
      halo: new Batch(this.scene, FLAT.quad, 260, halo),
      disc: new Batch(this.scene, FLAT.disc, 160),
      ring: new Batch(this.scene, FLAT.ring, 40),
      shot: new Batch(this.scene, FLAT.capsule, 480),
      bolt: new Batch(this.scene, FLAT.capsule, 1200),
      spike: new Batch(this.scene, spike, 200, { material: CLAY, shell: shells.get(spike) }),
      bits: new Batch(this.scene, GEO.box, 320),
      shards: new Batch(this.scene, GEO[3], 240),
      saw: new Batch(this.scene, GEO.saw, 200),
      star: new Batch(this.scene, GEO.star, 200)
    };
    this.warmUp();
  }

  // Builds one of everything now, so nothing stutters the first time it appears.
  warmUp() {
    this.time = 0;
    this.camera.position.z = CAM_Z;
    for (const batch of Object.values(this.batch)) batch.add("#ffffff", 0, 0, 0, 1);
    for (const [mode, opacity] of [["", 1], ["ghost", 0.5]]) {
      for (const pool of this.models.values()) pool.used = 0;
      for (const name of library.keys()) this.model(name, GAME_W / 2, GAME_H / 2, 0, 1, { mode });
      this.model("clay_dodo", GAME_W / 2, GAME_H / 2, 0, 1, { mode: "cut" });
      this.put(GEO.box, "#ffffff", 0, 0, 0, 1, 1, 1, { opacity });
      this.gl.render(this.scene, this.camera);
    }
    for (const { id } of ERAS) if (library.has(ERAS[id].bossType)) this.addWorld(id);
  }

  addWorld(id) {
    this.world.add(id);
    this.world.update(id, { bgScroll: 0, sway: createSway(), pulse: 0 }, GAME_W);
    this.gl.render(this.world.scene, this.camera);
  }

  // On a slow phone: fewer pixels, as long as that makes it faster.
  watchSpeed() {
    const s = this.speed;
    const now = performance.now();
    s.total += Math.min(100, now - s.last);
    s.last = now;
    if (s.done || ++s.frames < 60) return;
    const average = s.total / s.frames;
    s.frames = s.total = 0;
    s.slow = average < 18.5 ? 0 : s.slow + 1; // under 54 fps
    if (s.slow < 2) return; // one stutter is not a slow phone
    s.slow = 0;
    s.done = average > s.before * 0.92 || this.quality < 0.5;
    s.before = average;
    this.quality *= s.done ? 1 / 0.75 : 0.75;
    this.resize(...this.size);
  }

  resize(width, height, scale) {
    this.size = [width, height, scale];
    this.gl.setPixelRatio(this.quality * Math.min(window.devicePixelRatio || 1, 2, Math.sqrt(PIXEL_BUDGET / (width * height))));
    this.gl.setSize(width, height, false);
    // Keep the 960x540 playfield centred at `scale`; extra window shows more world.
    this.side = (width / scale - GAME_W) / 2;
    this.over = (height / scale - GAME_H) / 2;
    this.camera.aspect = width / height;
    this.camera.fov = (2 * Math.atan(height / scale / 2 / CAM_Z) * 180) / Math.PI;
    this.camera.updateProjectionMatrix();
  }

  // Things appear and vanish just past the playfield. On a wide or tall window that is in view, so out
  // there, where nothing can hit or be hit, they are drawn further out: beyond the edge of the window.
  outward({ x, y = GAME_H / 2 }) {
    return {
      dx: this.side * (past(x, GAME_W - 44, GAME_W + 24) - past(x, 120, -38)),
      dy: this.over * (past(y, GAME_H - 10, GAME_H + 35) - past(y, 36, -35))
    };
  }

  each(things, draw) {
    for (const thing of things) {
      shift = this.outward(thing);
      draw(thing);
    }
    shift = NO_SHIFT;
  }

  // Swaps a model's own material for a flash, ghost or recoloured copy.
  variant(base, mode, tint) {
    const color = base.name.startsWith("tint") ? tint : null;
    if (!mode && !color) return base;
    const key = `${base.uuid}|${mode}|${color}`;
    if (!this.variants.has(key)) {
      const m = cloneMaterial(base);
      if (color) {
        m.color.set(color);
        m.emissive.set(color);
      }
      if (mode === "flash" && m.emissive) {
        m.emissive.set("#ffffff");
        m.emissiveIntensity = 0.06;
      }
      if (DYES[mode] && m.emissive) {
        const [paint, glow, strength] = DYES[mode];
        m.color.lerp(new THREE.Color(paint), mode === "shadow" ? 1 : 0.6);
        m.emissive.set(glow);
        m.emissiveIntensity = strength;
      }
      if (mode === "shadow" && !m.emissive) m.color.set(DYES.shadow[0]);
      if (mode === "ghost") {
        m.transparent = true;
        m.opacity = 0.45;
      }
      if (mode.startsWith("cut")) cutInHalf(m, mode === "cut" ? 1 : -1);
      this.variants.set(key, m);
    }
    return this.variants.get(key);
  }

  // A pooled copy of a Blender model; x and y are game pixels.
  model(name, x, y, z, scale, { sx = 1, sy = 1, yaw = 0, pitch = 0, rot = 0, mode = "", tint = null, blink = 0, lag = 0 } = {}) {
    if (!library.has(name)) return null;
    if (!this.models.has(name)) this.models.set(name, { items: [], used: 0 });
    const pool = this.models.get(name);
    if (pool.used === pool.items.length) {
      const root = library.get(name).clone(true);
      const meshes = [];
      root.traverse((o) => {
        if (!o.isMesh) return;
        o.userData.base = o.material;
        meshes.push(o);
      });
      for (const mesh of meshes) {
        const shell = mesh.material.name.startsWith("tint") ? mesh.geometry : shells.get(mesh.geometry);
        if (shell) mesh.add(new THREE.Mesh(shell, OUTLINE));
      }
      root.rotation.order = "ZYX";
      const part = (id) => root.getObjectByName(`${name}__${id}`);
      const eyes = part("eyes");
      pool.items.push({ root, meshes, eyes, eyeY: eyes?.position.y, head: part("head"), lid: part("lid"), wings: [part("wingL"), part("wingR")].filter(Boolean),
        flaps: root.children.filter((c) => c.name.includes("__flap")), giant: part("giant"), hurt: part("hurt") });
      this.scene.add(root);
    }
    const item = pool.items[pool.used++];
    item.root.visible = true;
    const k = place(item.root, x, y, z);
    item.root.scale.set(scale * sx * k, scale * sy * k, scale * k);
    for (const wing of item.wings) {
      wing.rotation.z = 0;
      wing.scale.y = 1;
    }
    if (item.lid) item.lid.rotation.z = 0;
    item.root.rotation.set(pitch, yaw, -rot);
    for (const mesh of item.meshes) {
      mesh.material = this.variant(mesh.userData.base, mode, tint);
      for (const child of mesh.children) if (child.material === OUTLINE) child.visible = mode !== "ghost" && !mode.startsWith("cut");
    }
    if (item.eyes) {
      item.eyes.scale.y = (this.time + blink) % 3.4 < 0.12 ? 0.12 : 1;
      item.eyes.position.y = item.eyeY + lag;
    }
    return item;
  }

  material(color, glow, opacity) {
    const alpha = Math.max(0.1, Math.round(opacity * 10) / 10);
    const key = `${color}|${glow}|${alpha}`;
    if (!this.materials.has(key)) {
      this.materials.set(key, new THREE.MeshStandardMaterial({
        color,
        emissive: color,
        emissiveIntensity: glow,
        roughness: 0.45,
        metalness: 0.15,
        transparent: alpha < 1,
        opacity: alpha,
        depthWrite: alpha === 1
      }));
    }
    return this.materials.get(key);
  }

  // x and y are game pixels (y down) as seen on screen, at any depth z.
  put(geo, color, x, y, z, sx, sy = sx, sz = sx, { rot = 0, tilt = 0, spin = 0, glow = 0.12, opacity = 1 } = {}) {
    if (this.used === this.pool.length) {
      const fresh = new THREE.Mesh();
      this.pool.push(fresh);
      this.scene.add(fresh);
    }
    const mesh = this.pool[this.used++];
    mesh.visible = true;
    mesh.geometry = geo;
    mesh.material = this.material(color, glow, opacity);
    const k = place(mesh, x, y, z);
    mesh.scale.set(sx * k, sy * k, sz * k);
    mesh.rotation.set(tilt, spin, -rot);
  }

  render(state) {
    this.watchSpeed();
    this.used = 0;
    for (const pool of this.models.values()) pool.used = 0;
    chores.shift()?.(this);
    this.funny = state.funny;
    const fb = state.feedback;
    const shake = fb.shakeTime > 0;
    this.camera.position.set(shake ? -fb.shakeX : 0, shake ? fb.shakeY : 0, CAM_Z);
    this.camera.rotation.z = fb.roll;
    this.time = performance.now() / 1000;
    RIM.value.set(WORLDS[state.era.id].rim);

    this.background(state);
    if (state.ui.panel === "wardrobe") {
      this.fitting(state);
    } else if (state.phase === "TITLE") {
      this.keyArt(state);
    } else {
      this.hazards(state);
      const { entities, encounter } = state;
      const frozen = state.combat.freeze > 0;
      this.each(entities.enemies, (e) => this.enemy(e, frozen));
      if (encounter.boss) this.each([encounter.boss], (b) => this.boss(b, frozen, state.player));
      if (encounter.villain) this.each([encounter.villain], (v) => this.boss(v, false, state.player));
      if (state.tutorial) this.opening(state.tutorial, state.player);
      this.each(entities.enemyBullets, (b) => this.enemyBullet(b));
      this.each(entities.playerBullets, (b) => this.playerBullet(b));
      this.each(entities.tumblers, (t) => this.tumbler(t));
      this.each(entities.pickups, (k) => this.pickup(k, state.player));
      if (encounter.doors) this.each([encounter.doors], (d) => this.doors(d, state.player));
      this.jokes(state);
      if (state.phase === "PLAYING") {
        drawProps(this, state.player);
        this.player(state);
      }
      for (const k of state.player.pianos) this.model("piano", k.x, k.y, 60, 42, { rot: Math.sin(k.y * 0.03) * 0.25 });
      for (const k of state.player.kunai) this.model("kunai", k.x - Math.cos(k.rot) * 12, k.y - Math.sin(k.rot) * 12, 34, 15, { rot: k.rot, mode: k.fuse < 0.14 ? "flash" : "" });
      this.effects(state.effects, state.player);
      if (state.phase === "GAMEOVER" && (state.ui.bonus?.stage ?? "done") === "done") this.afterwards(state);
    }

    for (let i = this.used; i < this.pool.length; i++) this.pool[i].visible = false;
    for (const { items, used } of this.models.values()) {
      for (let i = used; i < items.length; i++) items[i].root.visible = false;
    }
    for (const batch of Object.values(this.batch)) batch.flush();
    this.gl.clear();
    this.gl.render(this.world.scene, this.camera);
    this.gl.clearDepth();
    this.gl.render(this.scene, this.camera);
  }

  background({ era, background: bg, effects }) {
    this.world.update(era.id, bg, GAME_W + this.side * 2, this.time);
    this.pulse = bg.pulse;
    if (era.id === 2 && bg.shed > 0) this.shedSnow(bg.shed);
    // Stars over the disco, snow in the Christmas world, embers in the meltdown.
    const { flakes: [color, fall, size] = [] } = WORLDS[era.id];
    for (const st of color ? bg.stars : []) {
      const drift = this.time * st.v * fall;
      const x = (st.x / GAME_W) * (GAME_W + this.side * 2) - this.side;
      const y = ((((st.y + drift) % GAME_H) + GAME_H) % GAME_H / GAME_H) * (GAME_H + this.over * 2) - this.over;
      this.batch.disc.add(color, x, y, -300, st.s * size);
    }
    if (NEW_YEAR) this.fireworks();
    for (const sp of effects.splatters) {
      const fade = Math.min(1, sp.life / sp.maxLife + 0.2);
      this.batch.splats.add(sp.color, sp.x, sp.y, -90, 30 * fade);
      for (const b of sp.blobs) this.batch.splats.add(sp.color, sp.x + b.dx, sp.y + b.dy, -90, b.r * fade);
    }
  }

  fireworks() {
    for (let i = 0; i < 3; i++) {
      const turn = this.time * 0.55 + i / 3;
      const k = turn % 1, nth = Math.floor(turn) * 3 + i;
      const x = 80 + ((nth * 337) % 800), y = 70 + ((nth * 71) % 130);
      for (let j = 0; j < 18; j++) {
        const reach = (j % 2 ? 150 : 95) * (1 - (1 - k) ** 3);
        const a = (j / 18) * Math.PI * 2;
        this.batch.disc.add(["#ffd23f", "#ff5c9a", "#5fe0ff", "#8dff7a"][nth % 4], x + Math.cos(a) * reach, y + Math.sin(a) * reach + k * k * 40, -310, 8 * (1 - k));
      }
    }
  }

  // Lumps of snow slide off the trees.
  shedSnow(left) {
    for (const { shown, screenX, depth, z, size } of this.world.pines) {
      if (!shown) continue;
      for (let i = 0; i < 4; i++) {
        const fall = Math.max(0, 0.9 - left - i * 0.07);
        const x = screenX + (((i * 0.37 + z * 0.01) % 1) - 0.5) * (size / depth) * 1.1;
        const y = GAME_H / 2 + (262 - size * (1.5 - i * 0.25)) / depth + fall * fall * 320;
        this.batch.disc.add("#ffffff", x, y, z + size * 0.6, Math.min(1, left * 4) * (3 + (i % 3)));
      }
    }
  }

  // Everything faces the player: mirrored, but still turned towards the camera.
  foe(name, x, y, z, scale, squash, options = {}) {
    return this.model(name, x, y, z, scale, { sx: -(1 - squash), sy: 1 + squash, yaw: 0.3, lag: -squash * 0.35, ...options });
  }

  enemy(e, frozen) {
    const x = e.x + e.knockX;
    const ghost = !isEnemyVulnerable(e);
    const mode = e.hitFlash > 0 ? "flash" : ghost ? "ghost" : frozen ? "ice" : "";
    if (e.isBloater) {
      const wob = Math.sin(e.phase * 5) * 0.12 - (e.squash || 0) * 0.2;
      this.model("bloater", x, e.y, 0, e.r * 1.05,
        { sx: 1 + wob, sy: 1 - wob, yaw: -0.15, rot: e.tilt, mode, tint: e.juiceColor, blink: e.phase });
      return;
    }

    // A spike grows at the mouth just before it is fired.
    const charge = e.stage === "HOLD" && e.archetype !== "penguin" ? Math.max(0, 1 - e.shootTimer / 0.6) : 0;
    const look = { mode, blink: e.phase, tint: e.tint, rot: Math.sin(e.phase * 2) * 0.08 + (e.tilt || 0) };
    let squash = e.squash * 0.22 - charge * 0.1 - (frozen ? 0 : this.pulse * 0.03);
    if (e.archetype === "jelly") squash += Math.sin(e.phase * 3) * 0.08;
    if (e.archetype === "tiki") look.rot *= 0.5;
    if (e.archetype === "glitch" && e.jump < 0.25) look.mode = "ghost";
    if (e.archetype === "bandit" && e.holdTimer <= 0) look.sx = 1; // runs off with the loot
    if (e.archetype === "penguin") {
      const ready = e.stage === "DASH" ? 1 : Math.max(0, 1 - e.shootTimer / 0.9);
      this.batch.halo.add("#ffb12e", x + e.r * 2.1, e.y + e.r, 0, e.r * (0.6 + ready * 1.8 + Math.sin(this.time * 40) * 0.15));
      look.rot = ready * 0.16 + (e.tilt || 0);
    }
    if (e.archetype === "plunger" && e.side) {
      e.turn = (e.turn ?? 0) + ((e.side < 0 ? Math.PI : 0) - (e.turn ?? 0)) * 0.2;
      look.rot = e.turn;
    }
    if (e.archetype === "soap" && e.slip) look.rot += e.slip * 0.0012;
    if (e.heap < 0.5) look.rot += Math.sin(this.time * 45) * 0.12 * (e.heap > 0);
    if (e.archetype === "meatball" && e.spin) look.rot = Math.sin(e.spin * 2) * 0.5;
    if (e.archetype === "donut") look.rot = e.loop ? -e.loop * Math.PI * 4 : Math.min(0, e.wait - 0.6);
    if (e.archetype === "dough" && e.r > e.small * 1.75) look.rot += Math.sin(this.time * 45) * 0.08;
    if (e.archetype === "spider") this.put(GEO.box, "#e9e4ff", x, e.y / 2 - 40, -6, 2.4, e.y + 80, 2.4, { glow: 0.4 });
    if (e.archetype === "twisty" && e.stage === "SWOOP") {
      look.rot = -e.phase * 9;
      look.sx = -(0.7 + Math.sin(this.time * 50) * 0.15);
    }
    if (e.archetype === "seal" && (e.wait ?? 1) < 2) this.model("beach_ball", x - e.r * 0.95, e.y - e.r * 1.75, 4, 15, { rot: this.time * 5 });
    if (e.archetype === "kaboomer" && e.lit) this.batch.halo.add("#ff7a1f", x + e.r * 0.7, e.y - e.r, 30, 26 + Math.sin(this.time * 50) * 10);
    if (e.archetype === "pie_eyes") {
      for (let i = 0; i < (e.pies || 3); i++) {
        const a = this.time * 4 + (i / 3) * Math.PI * 2;
        this.model("pie", x + Math.cos(a) * e.r * 1.4, e.y - e.r * 1.5 + Math.sin(a) * e.r * 0.8, 24, 12, { rot: a });
      }
    }
    if (e.archetype === "punchbag") {
      look.rot = -(e.swing || 0) * 0.8 + (e.tilt || 0);
      const top = [e.slotX, -40], long = Math.hypot(top[0] - x, top[1] - e.y);
      if (e.stage !== "SWOOP") this.put(GEO.beam, "#cfd9ea", (x + top[0]) / 2, (e.y + top[1]) / 2, -8, long, 4, 4, { rot: Math.atan2(e.y - top[1], x - top[0]) });
    }
    if (e.archetype === "space_cow" && e.spin) look.rot = e.spin;
    if (e.archetype === "holly" && e.real && Math.sin(this.time * 7 + e.phase) > 0.75) look.mode = "ghost"; // look closely
    if (e.archetype === "gulp") this.batch.halo.add("#ff7ad0", x, e.y, -30, e.r * (3.6 + Math.sin(this.time * 5) * 0.4));
    if (e.archetype === "cobra") {
      look.rot = 0;
      this.foe("cobra_neck", x, e.y, 0, e.r * 1.25, 0);
    }
    if (e.crate) {
      const half = CRATE / 2 - 2, wood = e.hitFlash > 0 ? "#ffffff" : ["#d99a55", "#c9824a", "#e0ad68"][e.stack];
      this.put(GEO.box, "#5a3320", x, e.y, -34, half * 2, half * 2, 40);
      for (const side of [-1, 1]) {
        this.put(GEO.box, wood, x, e.y + side * (half - 6), 0, half * 2, 12, 44);
        this.put(GEO.box, wood, x + side * (half - 6), e.y, 2, 12, half * 2, 44);
      }
    }
    if (e.fat) look.sx = -1.25;
    const scared = this.funny.scared === e;
    if (scared) look.rot = Math.sin(this.time * 45) * 0.12;
    const item = this.foe(e.heap > 0 ? "bone_heap" : e.archetype, x, e.y, 0, e.r * (e.crate ? 0.7 : 1.25), squash, look);
    if (e.bubbled) {
      const size = e.r * 1.75 * (1 + Math.sin(e.phase * 3) * 0.04);
      this.put(GEO.ball, "#bff4ff", x, e.y, 0, size, size, size, { glow: 0.3, opacity: 0.2 });
      this.batch.ring.add("#e9fdff", x, e.y, 40, size * 1.04);
      this.batch.shot.add("#ffffff", x - size * 0.5, e.y - size * 0.6, 50, 9, 4, -0.7);
    }
    if (scared) {
      if (item.eyes) item.eyes.scale.y = 1.6;
      for (let i = 0; i < 4; i++) {
        const k = (this.time * 1.8 + i / 4) % 1;
        const side = i % 2 ? 1 : -1;
        const at = [x + side * e.r * (0.7 + k * 1.6), e.y - e.r * (0.8 + k * 2 - k * k * 2)];
        this.batch.shot.add("#2b1650", ...at, 38, 6.5, 9, side * (k - 0.9));
        this.batch.shot.add("#5fd4ff", ...at, 42, 4.5, 5, side * (k - 0.9));
      }
    }
    if (e.archetype === "lifter" && item.head) item.head.visible = !(e.wait > 1.9); // it is in the air
    if (item?.head) {
      // Tucks its head in while shots bounce off.
      e.tuck = (e.tuck ?? 0) + ((e.closed ? 1 : 0) - (e.tuck ?? 0)) * 0.25;
      item.head.scale.setScalar(Math.max(0.01, 1 - e.tuck));
    }
    if (item?.lid) {
      e.open = (e.open ?? 0) + ((e.closed ? 0 : 1) - (e.open ?? 0)) * 0.25;
      item.lid.rotation.z = e.archetype === "cuckoo" ? e.hand || 0 : e.open * 0.55;
    }
    if (e.archetype === "snorer") item.eyes.visible = e.stage === "SWOOP";
    if (e.closed && (item?.head || item?.lid)) this.batch.ring.add("#d8ffd0", x, e.y, 30, e.r * 1.6);
    for (const [i, wing] of (item ? item.wings : []).entries()) {
      if (e.archetype === "gift") wing.rotation.z = 0.08 + charge * 0.5 + Math.abs(Math.sin(e.phase * 2.2)) * 0.14;
      else if (e.archetype === "ptero") wing.scale.y = 0.2 + Math.sin(e.phase * 5) * 0.9;
      else wing.rotation.z = Math.sin(e.phase * 7 + i) * 0.45;
    }
    if (charge > 0) {
      this.batch.halo.add("#ff2040", x - e.r * 1.5, e.y, 28, 26 * charge);
      this.batch.spike.add("#ffffff", x - e.r * 1.5, e.y, 30, 9 * charge, 9 * charge, this.time * 9);
    }
    if (frozen && !ghost) {
      const size = e.r * 2.7;
      this.put(GEO.box, "#a8ecff", x, e.y, 0, size, size, size, { rot: Math.sin(e.phase) * 0.12, spin: 0.35, tilt: 0.15, glow: 0.25, opacity: 0.4 });
      this.batch.shot.add("#ffffff", x - e.r * 0.8, e.y - e.r * 0.8, 50, 12, 5, -0.8);
    }
    // The wheel's core: breaking it breaks the whole wheel.
    if (e.isWheelCore) {
      this.put(GEO.ring, "#ffffff", x, e.y, 0, e.r + 12, e.r + 12, e.r + 12, { rot: this.time, glow: 0.8 });
    }
  }

  // Knocked-out enemies spin away and fall towards the camera.
  tumbler(t) {
    const near = Math.min(260, t.age * 260);
    this.foe(t.archetype, t.x, t.y, near, t.r * 1.25, 0, { rot: t.rot, tint: t.tint, mode: t.half ? (t.half > 0 ? "cut" : "cut2") : t.age < 0.07 ? "flash" : "" });
    if (t.hits > 0 && t.age < 0.5) this.batch.halo.add("#ffd36b", t.x, t.y, -20, t.r * 2.2 * (1 - t.age * 2));
  }

  pickup(k, p) {
    const { halo } = this.batch;
    const wob = (k.squash || 0) * 0.25;
    const tilt = k.tilt || 0;
    // Swells just before it is swallowed.
    const swell = 1 + 0.45 * past(-Math.hypot(k.x - p.x, k.y - p.y), -80, -36);
    const sx = swell * (1 - wob), sy = swell * (1 + wob);
    if (k.type === "star") {
      const { id, color } = WEAPONS[k.weapon];
      const combo = comboOf(WEAPONS[k.weapon], p.perks);
      const pop = (combo ? 1.35 : 1) + Math.max(0, k.hitTimer) * 1.6;
      halo.add(color, k.x, k.y, -10, 62 * pop + Math.sin(this.time * 6) * 8);
      if (combo) {
        this.stars(k.x, k.y, 52, 9);
        this.batch.ring.add(combo.color, k.x, k.y, 4, 46 + Math.sin(this.time * 9) * 4);
      }
      this.model(`pow_${id}`, k.x, k.y, 20, 25 * pop, { sx, sy, tint: color, rot: tilt + Math.sin(this.time * 3) * 0.12, yaw: Math.sin(this.time * 2) * 0.45 });
      return;
    }
    if (k.type === "letter") {
      halo.add(k.kind.color, k.x, k.y, -10, 66 + Math.sin(this.time * 6) * 8);
      this.model(k.kind.model, k.x, k.y, 20, 25, { sx, sy, rot: tilt + Math.sin(this.time * 3) * 0.16, yaw: Math.sin(this.time * 2) * 0.5 });
      return;
    }
    if (k.type === "capsule") {
      halo.add("#ff7ab8", k.x, k.y, -10, 64 + Math.sin(this.time * 6) * 8);
      this.model("capsule", k.x, k.y, 20, 23, { sx, sy, rot: tilt + Math.sin(this.time * 7) * 0.25, yaw: Math.sin(this.time * 2) * 0.4 });
      return;
    }
    if (k.type === "sleigh") {
      const trot = Math.sin(this.time * 9);
      halo.add("#ffd76a", k.x, k.y, -40, 130);
      this.foe("sleigh", k.x, k.y, 10, 44 * (1 + Math.max(0, k.hitTimer) * 0.8), 0, { rot: trot * 0.04 });
      for (const i of [0, 1]) {
        const x = k.x - 104 - i * 62, y = k.y - 6 + Math.sin(this.time * 9 + i * 2) * 5;
        this.batch.bolt.add("#ffc02e", x + 36, y + 8, 6, 26, 3);
        this.foe("santa_chicken", x, y, 14, 24, 0, { rot: trot * 0.08, blink: i }).wings.forEach((w) => { w.scale.y = 0.3 + Math.sin(this.time * 18 + i) * 0.8; });
      }
      return;
    }
    if (k.type === "present") {
      halo.add("#ffd76a", k.x, k.y, -10, 80 + Math.sin(this.time * 6) * 10);
      this.model("present", k.x, k.y, 20, 27, { sx, sy, rot: tilt + Math.sin(this.time * 9) * 0.12, yaw: Math.sin(this.time * 2) * 0.4 });
      return;
    }
    if (k.type === "risk") {
      const size = k.r + Math.sin(this.time * 14) * 2;
      const color = k.spoiled ? "#6a5a80" : "#ff2fc2";
      halo.add(color, k.x, k.y, -10, 120);
      if (!k.spoiled) for (let i = 0; i < 3; i++) {
        const a = this.time * 5 + i * 2.1;
        this.bolt(k.x, k.y, k.x + Math.cos(a) * 58, k.y + Math.sin(a) * 58, "#ff9af0", 2.5, 8);
      }
      this.put(GEO.saw, color, k.x, k.y, 4, size * 1.5, size * 1.5, 8, { rot: this.time * 4, glow: 0.7 });
      this.model("skull", k.x, k.y, 26, size * 0.95, { rot: Math.sin(this.time * 8) * 0.15 });
      return;
    }
    if (k.type === "token") {
      const size = 22 + Math.sin(this.time * 6) * 1.5;
      halo.add("#5ff0d0", k.x, k.y, -10, 70);
      this.put(GEO.ball, "#220a3a", k.x, k.y, 10, size + 4, size + 4, 5);
      this.put(GEO.ball, "#22c9a8", k.x, k.y, 18, size, size, 6);
      this.put(GEO.star, "#fff4e0", k.x, k.y, 26, size * 0.62, size * 0.62, 5, { rot: Math.PI / 2 + Math.sin(this.time * 3) * 0.3, glow: 0.4 });
      return;
    }
    if (k.type === "item") {
      halo.add(k.kind.color, k.x, k.y, -10, 58 + Math.sin(this.time * 6) * 8);
      this.batch.ring.add("#ffffff", k.x, k.y, 4, 36 + Math.sin(this.time * 6) * 2);
      this.model(k.kind.model, k.x, k.y, 20, k.kind.head ? 27 : 22, { sx, sy, rot: tilt + Math.sin(this.time * 3) * 0.2, yaw: Math.sin(this.time * 2) * 0.5, blink: 1 });
      return;
    }
    halo.add(k.kind.color, k.x, k.y, -10, k.r * 2.1);
    this.model(k.kind.model, k.x, k.y + Math.sin(k.phase) * 2, 14, k.r, { yaw: Math.sin(k.phase * 0.8) * 0.5, sx, sy, rot: tilt + Math.sin(k.phase) * 0.18 });
  }

  doors({ x, top, bottom }, player) {
    for (const [door, y] of [[top, DOOR_SPLIT - 109], [bottom, DOOR_SPLIT + 109]]) {
      const { perk, world } = door;
      const era = ERAS[world];
      const color = era ? era.accent : perk.color;
      const yours = player.y < DOOR_SPLIT === (door === top);
      const pop = yours ? 1.12 : 1;
      const bob = Math.sin(this.time * 4) * 3;
      this.model("door", x, y, 0, 104, { tint: color, yaw: -0.12 });
      this.put(GEO.box, color, x, y, -14, 140, 196, 6, { spin: -0.12, glow: yours ? 0.7 : 0.25, opacity: yours ? 0.6 : 0.4 });
      if (yours) this.batch.halo.add(color, x, y, -40, 190);
      if (era) this.foe(era.bossType, x, y - 34 + bob, 40, 34 * pop, 0, { blink: 1 });
      const [px, py, size] = era ? [x - 50, y + 70, 14] : [x, y - 18 + bob, 40 * pop];
      this.model(perk.model, px, py, 40, size * (perk.size || 1), { yaw: Math.sin(this.time * 2) * 0.4, blink: 1 });
      // The weapon it makes a combo with.
      const partner = WEAPONS.find(({ id }) => COMBOS[id].perk === perk.id);
      if (partner) this.model(`pow_${partner.id}`, x + 50, y - 78, 44, 13, { tint: partner.color, rot: Math.sin(this.time * 3) * 0.2 });
    }
  }

  opening({ villain, snack }, player) {
    if (villain) this.each([villain], (v) => this.boss(v, false, player));
    if (snack.model) this.each([snack], (k) => this.model(k.model, k.x, k.y, 40, 21, { rot: k.rot }));
  }

  boss(boss, frozen, player) {
    if (boss.gone) return;
    const { dx = 0, dy = 0, sx = 1, sy = 1, rot = 0, yaw = 0 } = boss.pose || {};
    const x = boss.x + dx;
    const y = boss.y + dy;
    const r = boss.r;
    const weak = boss.beat === "RECOVERY" && !boss.dying;
    const mode = boss.hitFlash > 0 ? "flash" : frozen ? "ice" : "";

    for (const w of boss.dying ? [] : boss.wings || []) {
      const wx = x + w.dx;
      const wy = y + w.dy;
      if (w.hidden || (w.model && w.destroyed)) continue;
      if (w.model) {
        this.foe(w.model, wx, wy, 6, w.r * 1.25, (w.squash || 0) * 0.22, { mode: w.hitFlash > 0 ? "flash" : "", rot: Math.sin(boss.phase * 3 + w.dx) * 0.12 });
        continue;
      }
      if (w.destroyed) {
        this.put(GEO.rock, "#4a3f66", wx, wy, -10, 9, 9, 9, { rot: boss.phase });
        continue;
      }
      this.put(GEO.beam, "#cfd3ea", x + w.dx * 0.5, y + w.dy * 0.6, -14, Math.abs(w.dy) * 0.8, 6, 6, { rot: Math.PI / 2 });
      this.batch.halo.add("#4ef7ff", wx, wy, -5, w.r * 2);
      this.foe("pod", wx, wy, 0, w.r, (w.squash || 0) * 0.22, { mode: w.hitFlash > 0 ? "flash" : "", rot: Math.sin(boss.phase * 2) * 0.2 + (w.tilt || 0) });
    }

    if (boss.phaseBroken) this.batch.halo.add("#ff2a3d", x, y, -80, r * (2.3 + Math.sin(boss.phase * 9) * 0.15));
    const lean = boss.tilt || 0;
    const { yawn, slip, calm } = this.funny;
    const sleepy = boss.dying ? 0 : Math.sin((yawn / 2.2) * Math.PI);
    const item = this.foe(boss.bossType, x, y, -10, r * 1.1 * (1 + boss.air * 0.55), boss.squash * 0.14 + sleepy * 0.22,
      { mode, yaw: 0.3 + yaw, rot: rot + lean + boss.spin ** 2 * 14 + (weak ? 0.22 + Math.sin(boss.phase * 9) * 0.04 : Math.sin(boss.phase * 2) * 0.05) + sleepy * 0.3 });
    item.root.scale.x *= sx;
    item.root.scale.y *= sy * (MIDS[boss.bossType]?.tall?.(boss) ?? 1);
    item.root.scale.z *= sx;
    if (sleepy) {
      if (item.eyes) item.eyes.scale.y = 1 - sleepy * 0.9;
      this.zzz(x - r * 0.4, y - r * 1.2, r * 0.8);
    }
    if (slip && !calm && !boss.dying) {
      // Hangs on the right way up, then lets go and swings round.
      const hold = Math.min(1, slip / 1.2);
      item.root.rotation.z += this.camera.rotation.z * hold * hold * Math.cos((1 - hold) * 9);
    }
    for (const [i, wing] of item.wings.entries()) {
      if (boss.bossType === "gunship") wing.rotation.x = this.time * 14;
      else wing.rotation.z = Math.sin(boss.phase * 5 + i * 2) * 0.35 + boss.squash * 0.5 - lean * 2;
    }
    // The knocker swings with every knock.
    if (boss.bossType === "hoo_door") item.head.rotation.x = -boss.squash * 0.9;
    // The cat jumps off his lap to be petted.
    if (boss.bossType === "don") item.head.visible = boss.trick?.kind !== "pet";
    if (boss.wounded) for (const turn of [-0.6, 0.6]) this.put(GEO.box, "#ffd9b0", x + r * 0.35, y - r * 0.62, r * 1.1, r * 0.62, r * 0.18, 5, { rot: turn + rot, glow: 0.3 });
    if (boss.dying) {
      const k = 1 - boss.deathTimer / DEATH_TIME;
      if (boss.bossType === "dj_mirror") this.discoBeams(x, y, k);
      if (boss.bossType === "mecha_rooster" && k > 0.5) {
        const long = 50 + (k - 0.5) * 260 + Math.sin(this.time * 60) * 12;
        this.batch.halo.add("#ff7a1f", x, y + r * 1.7, -30, long * 1.3);
        this.put(GEO.cone, "#ffe047", x, y + r * 1.5 + long / 2, -30, 26, long, 26, { rot: Math.PI, glow: 1.4 });
      }
      return;
    }

    const { trick } = boss;
    if (trick?.kind === "egg") {
      this.batch.halo.add(trick.returns < 3 ? "#ffd98a" : "#ff6a3c", trick.x, trick.y, 0, 78 + trick.returns * 12);
      this.model("egg", trick.x, trick.y, 30, 36, { rot: Math.sin(trick.spin) * 0.6 });
    } else if (trick?.kind === "stare") {
      this.batch.halo.add("#ff1f3a", x - r * 0.4, y - r * 0.6, 60, trick.watching ? 90 + Math.sin(this.time * 9) * 10 : 40);
    }
    if (trick?.kind === "jars") this.jars(trick, x, GAME_H / 2 + 30);
    if (trick?.kind === "stack") this.pancakes(trick, x - 14, y - r * 2);
    if (trick?.kind === "pet") this.cat(trick, x - 225, y + 30);
    if (trick?.kind === "tower") this.tower(trick, player, x, y);
    if (trick?.kind === "box") this.punches(trick, player, x, y);
    if (trick?.kind === "float") this.gates(trick, player);
    if (trick) return;

    // Shielded: a bubble. Weak: dizzy stars.
    if (boss.beat === "SHOWTIME") {
      const br = r * 1.7;
      this.put(GEO.ball, "#4ef2ff", x, y, -10, br, br, br, { glow: 0.5, opacity: 0.3 });
      this.batch.ring.add("#dffaff", x, y, 40, br * 1.02);
    } else if (weak) {
      this.stars(x, y - r * 1.45, r * 0.9, 11);
    }
  }

  discoBeams(x, y, k) {
    const colors = ["#54e8ff", "#ff6fd8", "#ffcf3f", "#4fe88a"];
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2 + k * k * 9;
      const long = 900 * k;
      this.batch.shot.add(colors[i % 4], x + Math.cos(a) * long, y + Math.sin(a) * long, -40, long, 3 + k * 6, a);
    }
  }

  pancakes({ tower, x: offset, drop, misses }, x, top) {
    const size = 46, thick = 17;
    tower.forEach((dx, i) => this.model("pancake", x + dx * 0.5, top - i * thick, 10 + i, size));
    const land = top - tower.length * thick;
    const start = 92;
    this.model("pancake", x + offset, start + (land - start) * drop * drop, 40, size, { rot: drop ? 0 : -offset * 0.002 });
    for (let i = 0; i < 3 - misses; i++) this.model("pancake", x - 330 + i * 52, 112, 40, 20);
  }

  tower(trick, p, x, y) {
    for (let i = 1; i <= trick.clowns; i++) {
      const at = clownAt(trick, p, i);
      this.foe("giggles", at.x, at.y, 20 + i, 23, 0, { sx: i % 2 ? -1 : 1, rot: trick.lean * 0.12 * i, blink: i });
    }
    if (trick.jump < 0 || trick.clowns === CLOWNS) return;
    const top = clownAt(trick, p, trick.clowns + 1);
    const k = trick.jump;
    this.foe("giggles", x + (top.x - x) * k, y + (top.y - y) * k - Math.sin(k * Math.PI) * 90, 60, 23, 0, { rot: -k * Math.PI * 4 });
  }

  // His glove grows on its way to you.
  punches({ punch, side, open }, p, x, y) {
    if (p.holding && open <= 0) {
      this.put(GEO.ball, "#8fe8ff", p.x, p.y, 0, 50, 50, 50, { glow: 0.5, opacity: 0.35 });
      this.batch.ring.add("#dffaff", p.x, p.y, 40, 51);
    }
    if (open > 0) {
      this.stars(x, y - 120, 70, 11);
      return;
    }
    const k = Math.max(0, punch - 0.35) / 0.65;
    if (!k) return;
    this.model("fist", x - 60 + (p.x + 40 - x + 60) * k ** 3, y + (side ? 34 : -34) * (1 - k), 60, 30 + k * 26, { sx: -1 });
  }

  // Potatoes above and below each opening.
  gates({ gates }, p) {
    this.batch.halo.add("#8dff6a", p.x, p.y, -20, p.holding ? 110 : 60);
    for (const { x, gap, hit } of gates) {
      if (x > GAME_W + 160 || x < -160) continue;
      for (const side of [-1, 1]) {
        for (let i = 0; i < 6; i++) {
          const y = gap + side * (GATE.half + 26 + i * 58);
          if (y < -20 || y > GAME_H + 20) break;
          this.model("spud", x + ((i * 37) % 3 - 1) * 8, y, 20, 38, { rot: i * 1.7 + side + (hit ? this.time * 9 : Math.sin(this.time * 2 + i) * 0.1) });
        }
      }
    }
  }

  cat({ mood, pat, pats, wait }, x, y) {
    const cross = mood === "cross";
    const down = Math.max(0, pat) / 0.17;
    const shake = mood === "warn" || cross ? Math.sin(this.time * 50) * (cross ? 5 : 2) : 0;
    if (cross) this.batch.halo.add("#ff1f3a", x, y, -10, 170);
    const petted = cross ? 0 : down * 0.12;
    this.model(cross || mood === "warn" ? "cat_cross" : "cat", x + shake, y + petted * 40, 20, cross ? 70 : 62, { sx: -(1 + petted), sy: 1 - petted, yaw: 0.3, rot: Math.sin(this.time * 3) * 0.04 });
    if (mood === "offer") return;
    this.model("glove", x - 20 + Math.sin(this.time * 4) * 6, y - 112 + down * 42, 60, 40, { rot: 0.25 + down * 0.3 });
    // Its love for you, one heart for every other pat.
    for (let i = 0; i < 7; i++) {
      const full = pats >= (i + 1) * 2;
      this.model("heart", x - 105 + i * 35, y + 122, 30, full ? 14 : 10, { mode: full ? "" : "shadow", rot: full ? Math.sin(this.time * 5 + i) * 0.15 : 0 });
    }
  }

  jars({ egg, spots, pair, slide, up, light, picked }, bossX, y) {
    for (const [jar, spot] of spots.entries()) {
      let at = spot, arc = 0;
      if (pair?.includes(jar)) {
        const other = spots[pair[0] === jar ? pair[1] : pair[0]];
        const k = slide * slide * (3 - 2 * slide);
        at += (other - spot) * k;
        arc = Math.sin(k * Math.PI) * (other > spot ? 84 : -84);
      }
      const x = bossX - 345 + at * 105;
      const lift = picked === undefined || picked === jar || egg === jar ? up * 78 : 0;
      const lit = light === spot;
      if (lit) this.batch.halo.add("#ffe98a", x, y, -10, 95);
      if (jar === egg && lift > 6) this.model("gold_egg", x, y + arc + 8, 20, 26);
      this.model("jar", x, y + arc - lift, 40, lit ? 44 : 38, { rot: lit ? Math.sin(this.time * 14) * 0.06 : 0 });
    }
  }

  // Red spikes hurt. Gold coins are prizes.
  enemyBullet(b) {
    const { spike, halo, ring } = this.batch;
    const mode = b.hitFlash > 0 ? "flash" : "";
    if (b.model && !b.isParryOrb) {
      halo.add("#ff1f4a", b.x, b.y, 8, b.r * 2.8);
      ring.add("#ff1f4a", b.x, b.y, 16, b.r * 1.45);
      this.model(b.model, b.x, b.y, 18, b.r * 1.3, b.still ? { sx: -1 } : { rot: b.waveAmp ? Math.sin(this.time * 4) * 0.3 : this.time * 5 });
      return;
    }
    if (b.isParryOrb) {
      const wob = (b.squash || 0) * 0.25;
      halo.add({ gem: "#ff5fb0", ice: "#6fd8ff" }[b.coin] || "#ffb400", b.x, b.y, 10, b.r * 3.6);
      this.model(COINS[b.coin || "star"], b.x, b.y, 18, b.r * 1.45, { sx: 1 - wob, sy: 1 + wob, rot: b.tilt, yaw: Math.sin(this.time * 5) * 0.7 });
      return;
    }
    if (b.isSeeker) {
      halo.add("#ff7a2a", b.x + 14, b.y, 10, 26);
      this.model("missile", b.x, b.y, 18, b.r * 1.25, { rot: Math.atan2(b.vy, b.vx), pitch: this.time * 6, mode });
    } else if (b.isClusterBomb) {
      const r = b.r * (1.1 + Math.sin(this.time * 24) * 0.07);
      this.model("bomb", b.x, b.y, 18, r, { rot: Math.sin(this.time * 6) * 0.25, mode });
      halo.add("#ffd23f", b.x + r * 0.5, b.y - r * 1.4, 34, 14 + Math.sin(this.time * 40) * 4);
    } else {
      halo.add("#ff1f4a", b.x, b.y, 8, b.r * 2.6);
      const size = b.r * 1.35 * (1 + Math.max(-0.04, Math.min(0.06, (b.squash || 0) * 0.12)));
      spike.add("#ffffff", b.x, b.y, 18, size, size, this.time * 5, this.time * 2);
    }
  }

  playerBullet(b) {
    const { shot, halo } = this.batch;
    const ang = Math.atan2(b.vy, b.vx);
    if (b.kind === "rocket") {
      halo.add("#ff9a3c", b.x - Math.cos(ang) * 16, b.y - Math.sin(ang) * 16, 6, 24 + Math.sin(this.time * 50) * 5);
      this.model("missile", b.x, b.y, 12, 11 * (b.r / 9), { rot: ang, pitch: this.time * 7 });
      return;
    }
    if (b.kind === "boomerang") {
      halo.add(b.color, b.x, b.y, 6, 40);
      this.model("boomerang", b.x, b.y, 14, b.midas ? 24 : 19, { rot: this.time * 22, mode: b.midas ? "gold" : "" });
      return;
    }
    if (b.kind === "sonic") {
      const big = b.r / 30;
      for (let i = -4 * big; i <= 4 * big; i++) {
        const a = ang + (i * 0.2) / big;
        const x = b.x + (Math.cos(a) - 1) * 46 * big;
        const y = b.y + Math.sin(a) * 46 * big;
        halo.add(b.color, x, y, 6, 20);
        shot.add("#ffe3f8", x, y, 14, 10, 7, a + Math.PI / 2);
      }
      return;
    }
    if (b.kind === "kunai") {
      halo.add("#a78bff", b.x, b.y, 6, 22);
      this.model("kunai", b.x, b.y, 14, 15, { rot: ang });
      return;
    }
    if (THROWN[b.kind]) {
      const [full, spin] = THROWN[b.kind];
      const size = full * (b.size ?? 3) / 3;
      halo.add(b.color, b.x, b.y, 6, size * 1.9);
      this.model(b.kind, b.x, b.y, 14, size, { rot: spin ? this.time * spin : Math.sin(this.time * 7) * 0.12, pitch: spin ? 0.5 : 0 });
      return;
    }
    if (b.kind === "egg") {
      halo.add("#ffcf3f", b.x, b.y, 6, 32);
      this.model("fried_egg", b.x, b.y, 14, 17, { rot: this.time * 14 });
      return;
    }
    if (b.kind === "tracer" || b.kind === "slug") {
      shot.add("#ff8a1f", b.x, b.y, 10, 26, 6, ang);
      shot.add("#fff6c8", b.x, b.y, 16, 20, 3, ang);
      return;
    }
    if (this.shapeShot(b, ang)) return;
    const [edge, core] = b.bounces !== undefined ? [b.color, "#ffffff"] : b.kind === "spread" ? ["#ff9d1a", "#fff3c4"] : ["#1fa8f0", "#e6fbff"];
    const long = b.kind === "lance" || b.kind === "parry" ? 19 : 14;
    const { charm } = this.batch;
    if (charm && b.bounces === undefined) { // a combo keeps its own look
      halo.add(charm.tint, b.x, b.y, 6, long * 1.5);
      charm.add("#ffffff", b.x, b.y, 14, b.r * 1.2 + 5, undefined, this.time * 5 + b.y);
      return;
    }
    halo.add(edge, b.x, b.y, 6, long * 1.5);
    shot.add(edge, b.x, b.y, 10, long, b.r * 2, ang);
    shot.add(core, b.x, b.y, 16, long * 0.7, b.r, ang);
  }

  // One look for each shape's shot.
  shapeShot({ kind, x, y, r, color }, ang) {
    const { shot, halo, bits, shards, saw, star, charm } = this.batch;
    const t = this.time;
    const back = (d) => [x - Math.cos(ang) * d, y - Math.sin(ang) * d];
    // Dark, colour, light.
    const layers = (batch, size, rot, wide = 1) => {
      batch.add("#2b1650", x, y, 8, (size + 3.5) * wide, size + 3.5, rot);
      batch.add(color, x, y, 12, size * wide, size, rot);
      batch.add("#ffffff", x, y, 16 + size / 2, size * wide * 0.5, size * 0.5, rot);
    };
    if (kind === "spark") {
      halo.add("#ff9a5c", x, y, 6, 20);
      shot.add("#ff9a5c", x, y, 10, 13, r * 2, ang);
      shot.add("#fff3e0", x, y, 16, 9, r, ang);
    } else if (kind === "dart") {
      shot.add(color, ...back(22), 6, 26, 4, ang);
      layers(shards, r * 1.35, ang, 1.7);
    } else if (kind === "block") {
      halo.add(color, x, y, 4, r * 3);
      layers(bits, r * 2, t * 7);
    } else if (kind === "wave") {
      const long = 12 + Math.max(0, x - PLAYER_X) * 0.1;
      halo.add(color, x, y, 4, 24);
      shot.add("#2b1650", x, y, 8, long + 5, 13, ang + Math.PI / 2);
      shot.add(color, x, y, 12, long, 9, ang + Math.PI / 2);
      shot.add("#fffbe0", x + 2, y, 16, long * 0.8, 4, ang + Math.PI / 2);
    } else if (kind === "saw") {
      halo.add(color, x, y, 4, r * 2.6);
      layers(saw, r * 1.35, t * 26);
    } else if (kind === "nova") {
      const tint = RAINBOW[Math.floor(t * 14 + y * 0.03) % RAINBOW.length];
      halo.add(tint, x, y, 4, r * 4);
      star.add("#2b1650", x, y, 8, r * 1.7 + 4, r * 1.7 + 4, t * 9);
      star.add(tint, x, y, 12, r * 1.7, r * 1.7, t * 9);
      star.add("#ffffff", x, y, 16, r, r, t * 9);
    } else {
      return false;
    }
    if (charm) charm.add("#ffffff", ...back(r + 14), 4, r * 0.6 + 5, undefined, t * 5 + y);
    return true;
  }

  player(state) {
    const p = state.player;
    const { sides, color } = SHAPE_TIERS[p.tier];
    const px = p.x - p.recoilX + (p.charge ? Math.sin(this.time * 90) * p.charge * 2.5 - p.charge * 14 : 0);
    const aim = getEdgeAimTilt(p);
    // A costume is worth a closer look.
    const punch = p.dash ? this.punch(p, px) : { size: 1 + p.charge * 0.35 };
    const r = p.visualR * (1 + p.giant * 3.2) * (p.weapon?.head && p.giant < 0.05 ? 1.3 : 1) * punch.size * (1 + 1.8 * p.grown ** 3);
    const boost = p.overdriveTimer > 0;
    const outfit = outfitOf(state);
    const trail = this.trail(outfit);
    if (trail) this.leaveTrail(px - r * 1.6, p.y, r * 0.5);

    for (let i = 0; i < p.trail.length; i++) {
      const tr = p.trail[i];
      const k = (i + 1) / p.trail.length;
      this.batch.halo.add(boost ? "#ffb400" : trail?.tint || color, tr.x - (p.trail.length - i) * 5, tr.y, -20, r * 1.3 * k);
    }

    // After a hit or with full armour gone, the white ring turns into a warning.
    const danger = p.tier === 0 && !p.hasBubble;
    const cramped = p.giant < 0.05;
    const ringed = cramped && !p.weapon?.head && !p.dash; // a costume has its timer ring
    if (ringed) this.batch.ring.add("#2b1650", px, p.y, 3, r + 14);
    if (ringed || (cramped && danger && !p.dash)) this.batch.ring.add(danger ? (Math.sin(this.time * 14) > 0 ? "#ff2a55" : "#ffffff") : "#ffffff", px, p.y, 4, r + 12.5);

    // Whatever you wear, what lasts for a while glows the same way.
    const auras = [[p.double, "#52ff9c"], [p.magnet, "#ff8a7a"], [p.overheat, "#ff5a2a"], [p.jam && 3, "#8fa0ff"]].filter(([left]) => left > 0);
    auras.forEach(([left, color], i) => {
      if (left < 2 && left % 0.3 < 0.12) return;
      this.batch.halo.add(color, px, p.y, -12, r * 3.4 + Math.sin(this.time * 6 + i) * 6);
      if (cramped) this.batch.ring.add(color, px, p.y, 2, r + 18 + i * 5);
    });
    if (p.jam > 0.2) {
      this.model("cloud", px, p.y - r - 44, 30, 22, { rot: Math.sin(this.time * 3) * 0.1 });
      this.bolt(px, p.y - r - 34, px + Math.sin(this.time * 9) * 14, p.y - r * 0.4, "#b9c4ff", 2, 7);
    } else if (p.glided > GLIDE && !p.overheat && !state.tutorial) {
      this.batch.halo.add("#8fe8ff", px + r * 1.3, p.y, 14, 26 + Math.sin(this.time * 14) * 5);
    }

    if (p.invuln > 0 && !p.moves.kick && !state.memes.cut && Math.floor(p.invuln * 18) % 2 === 0) return;

    const big = r / p.visualR;
    const length = (18 + p.flipAnim * 20 + p.exhaustJit) * big;
    this.batch.halo.add(boost ? "#ffb400" : "#36c8ff", px - 26 * big - length / 2, p.y, -4, length);
    this.put(GEO.cone, boost ? "#ffe047" : "#8ff0ff", px - 20 * big - length / 2, p.y, 0, 7 * big, length, 7 * big, { rot: -Math.PI / 2, glow: 1.4 });
    if (p.giant > 0.05) {
      this.batch.halo.add("#ffb400", px, p.y, -60, r * (2.1 + Math.sin(this.time * 18) * 0.12));
      for (let i = 0; i < 7; i++) {
        const k = (this.time * 1.9 + i / 7) % 1;
        this.batch.shot.add("#fff0b0", px - r - k * 330, p.y + Math.sin(i * 2.4) * r, -30, 60 * (1 - k), 5);
      }
    }
    if (p.moves.kick > 0) {
      const k = p.moves.kick;
      for (let i = 0; i < 16; i++) { // two feet, with their trails
        const a = -k * 16 + (i % 2) * Math.PI - (i >> 1) * 0.17;
        const d = 60 + (1 - k) * 65;
        this.batch.shot.add(i > 3 ? "#8dff8a" : "#ffffff", px + Math.cos(a) * d, p.y + Math.sin(a) * d, 20, 26, (18 - i) * k, a + Math.PI / 2);
      }
    }
    if (p.grown > 0) { // a sunburst behind the new shape
      this.batch.halo.add(color, px, p.y, -50, 250 * p.grown);
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2 + this.time;
        const d = 60 + (1 - p.grown) * 150;
        this.batch.shot.add(i % 2 ? "#ffffff" : color, px + Math.cos(a) * d, p.y + Math.sin(a) * d, -40, 70 * p.grown, 9 * p.grown, a);
      }
    }
    if (p.muzzleFlash > 0 && !state.memes.cut) this.batch.halo.add("#8fe8ff", px + 32, p.y, 12, 34 * p.muzzleFlash);

    const pop = 1 + p.flipAnim * 0.14;
    this.hero(sides, px, p.y, 5, r * 1.25, outfit, {
      costume: p.weapon?.head, face: p.weapon?.face, big: p.giant > 0.05, hurt: p.invuln > 0 || p.tier === 0,
      sx: pop * (1 - p.squash) * (1 + p.full * 0.1) * (punch.sx || 1 - p.charge * 0.28), sy: pop * (1 + p.squash) * (punch.sy || 1 + p.charge * 0.16),
      rot: aim * 0.65 + p.dir * 0.14 * (1 - p.charge) + (p.tilt || 0) + (punch.rot || 0) + p.moves.kick ** 2 * Math.PI * 4, lag: p.hat.squash, lagTilt: p.hat.tilt,
      yaw: 0.2 + p.flipAnim * 0.5 + p.look, pitch: p.dir * 0.2 + (punch.pitch || 0),
      mode: state.feedback.rgbGlitchTimer > 0 && !state.memes.cut ? "flash" : "", hatSize: p.weapon?.head ? 1.4 : 1
    });
    if (p.weapon?.held) this.arms(p, px, r * 1.25);
    this.pal(outfit.pal, px, p.y, r * 1.25, !!p.weapon?.held);
    if (p.weapon?.id === "twin" && cramped) {
      const y = mirrorY(p.y);
      this.batch.halo.add(p.weapon.color, px, y, -10, r * 2.6);
      this.batch.ring.add(p.weapon.color, px, y, 4, r + 12.5);
      this.hero(sides, px, y, 5, r * 1.25, outfit, { rot: getEdgeAimTilt({ y }) * 0.65 - p.dir * 0.14, yaw: 0.2 + p.flipAnim * 0.5, pitch: -p.dir * 0.2 });
    }
    for (let i = 0; i < (p.perks.buddy || 0); i++) {
      const spot = buddySpot(p, i);
      const { wings } = this.model("buddy", spot.x, spot.y, 8, 12, { sx: 1 - p.squash * 0.6, sy: 1 + p.squash * 0.6, rot: p.dir * 0.2, yaw: 0.3, blink: i }) || { wings: [] };
      for (const wing of wings) wing.rotation.z = Math.sin(this.time * 30 + i) * 0.6;
    }
    if (p.magnet > 0 && cramped) {
      const k = (this.time * 1.6) % 1;
      if (p.magnet > 2 || Math.sin(this.time * 16) > 0) this.batch.ring.add("#ff8a7a", px, p.y, 2, r + 14 + (1 - k) * 46);
    }
    if (p.hasBubble && cramped) {
      const br = (r + 16) * (1 + Math.sin(this.time * 6) * 0.03);
      // Mostly clear, so it never muddies the hero's colour.
      this.put(GEO.ball, "#dff8ff", px, p.y, 5, br, br, br, { glow: 0.2, opacity: 0.1 });
      this.batch.ring.add("#5fe0ff", px, p.y, 38, br * 1.04);
      this.batch.shot.add("#ffffff", px - br * 0.5, p.y - br * 0.62, 40, 11, 5, -0.7);
    }
  }

  // How each shape looks while it punches: see FORMS in Smash.js.
  punch({ dash, tier, y }, x) {
    const { halo, shot, shards } = this.batch;
    const t = this.time;
    const { color } = SHAPE_TIERS[dash.tier];
    for (const { x: at, left } of dash.lifts) {
      if (left <= 0) continue;
      halo.add("#ff8ad8", at, GAME_H * left, -20, 150);
      for (let i = 0; i < 9; i++) { // a blast from the floor up
        const long = (110 + ((i * 53) % 90)) * left;
        shot.add(["#ff8ad8", "#ffffff", "#ffc2ec"][i % 3], at + (i - 4) * 17, GAME_H + 60 - (1 - left) * (640 + ((i * 71) % 160)), -12, long, 15 * left, Math.PI / 2);
      }
    }
    if (!dash.out) return dash.form.returns ? { size: 1.9, rot: t * 38 } : { size: 1.25, rot: -Math.sin(t * 20) * 0.2 };
    halo.add(dash.perfect ? "#ffe047" : color, x, y, -20, 130);
    for (let i = 0; i < 9; i++) {
      const dy = (i - 4) * dash.form.reach * 0.24;
      const long = 70 + ((i * 53) % 90);
      shot.add(i % 3 ? "#ffffff" : dash.perfect ? "#ffe047" : color, x - 50 - long, y + dy, -10, long, 7 - Math.abs(i - 4));
    }
    switch (dash.tier) {
      case 0: return { size: 1.5, sx: 1.5, sy: 0.8 };
      case 1: // a drill, with its thread running back
        for (let i = 0; i < 6; i++) shot.add("#ffffff", x + 34 - i * 14, y + Math.sin(t * 60 + i) * (6 + i * 4), 44, 9 + i * 2, 4, 1.2);
        return { size: 1.8, sx: 1.35, sy: 0.85, pitch: t * 34 };
      case 2: return { size: 2.3, rot: t * 16 };
      case 3: return { size: 2, rot: -0.9 + (x / GAME_W) * 7 };
      case 4:
        for (let i = 0; i < 10; i++) {
          const a = t * 30 + (i / 10) * Math.PI * 2;
          shards.add("#f4f0ff", x + Math.cos(a) * 48, y + Math.sin(a) * 48, 20, 13, 13, a);
        }
        return { size: 1.9, rot: t * 38 };
      default:
        for (let i = 0; i < 6; i++) halo.add(i % 2 ? "#ffb12e" : "#ff5a3c", x - 30 - i * 34, y + Math.sin(t * 30 + i * 2) * 9, -14, 74 - i * 9);
        return { size: 2.1, rot: t * 22 };
    }
  }

  // What a costume holds in front of the hero.
  arms(p, px, size) {
    if (p.props.some((k) => k.kind === "cloth")) return; // in the air
    const { held } = p.weapon;
    const x = px + size * 0.35, y = p.y + size * 0.42, z = size * 1.1;
    if (p.roped || p.ropeEnd) this.rope(x, y, p.roped || p.ropeEnd);
    if (held === "machine_gun" || held === "revolver") {
      const c = Math.cos(p.armAim), n = Math.sin(p.armAim);
      const kick = p.armFlash * size * 0.18;
      this.model(held, x - c * kick, y - n * kick, z, size * 0.95, { rot: p.armAim, yaw: 0.12 });
      if (p.armFlash <= 0) return;
      const long = held === "revolver" ? 1.6 : 2;
      const mx = x + c * size * long, my = y + n * size * long;
      this.batch.halo.add("#ffb12e", mx, my, z, size * 1.7 * p.armFlash);
      this.put(GEO.star, "#fff0a0", mx, my, z, size * 0.6 * p.armFlash, size * 0.6 * p.armFlash, 4, { rot: this.time * 40, glow: 1.4 });
      return;
    }
    if (held === "frying_pan") {
      this.model(held, x, y, z, size * 0.95, { rot: -1.1 + Math.min(1, p.armFlash) * 1.5, yaw: 0.12 });
      return;
    }
    if (p.rainbow) this.rainbow(p.rainbow);
    const swing = p.slash ? 1 - p.slash.left * 4 : 0;
    this.model(held, x, y, z, size * (held === "katana" ? 0.95 : 0.7), { rot: p.slash ? -1.7 + swing * 2.6 : held === "katana" ? -0.95 : -0.6 + p.armFlash, yaw: 0.12 });
    if (!p.slash) return;
    const { from, left } = p.slash;
    const fade = Math.min(1, left * 9);
    const tip = Math.max(from, px);
    for (const [color, wide] of [["#4fc4ff", 46], ["#ffffff", 20]]) this.batch.halo.add(color, (from + tip) / 2, p.slash.y, 8, (tip - from) * 0.75, wide * fade);
    this.model("slash", px + 4, p.slash.y, 60, 74, { sx: fade, rot: -0.5 + swing * 0.8 });
  }

  rainbow({ x, arc, left }) {
    const wide = 9 * Math.min(1, left * 7);
    const step = (GAME_W + this.side - x) / 22;
    ["#ff4a5f", "#ff9a2e", "#ffe14a", "#4fe07a", "#3fb8ff", "#a45cff"].forEach((color, band) => {
      for (let i = 0; i < 22; i++) {
        const ax = x + 24 + i * step, bx = ax + step;
        const ay = arc(ax), by = arc(bx);
        this.batch.bolt.add(color, (ax + bx) / 2, (ay + by) / 2 + (band - 2.5) * wide, 20, Math.hypot(bx - ax, by - ay) / 2 + 3, wide * 0.62, Math.atan2(by - ay, bx - ax));
      }
    });
  }

  rope(x, y, end) {
    const n = 7;
    const at = (i) => [x + ((end.x - x) * i) / n, y + ((end.y - y) * i) / n + Math.sin((i / n) * Math.PI) * 10];
    for (let i = 0; i < n; i++) {
      const [ax, ay] = at(i), [bx, by] = at(i + 1);
      const long = Math.hypot(bx - ax, by - ay) / 2 + 1, rot = Math.atan2(by - ay, bx - ax);
      this.batch.bolt.add("#5a2f1a", (ax + bx) / 2, (ay + by) / 2, 30, long + 1, 7, rot);
      this.batch.bolt.add("#f0c878", (ax + bx) / 2, (ay + by) / 2, 38, long, 3.5, rot);
    }
    if (end.r) this.foe(end.archetype, end.x, end.y, 20, end.r * 1.25, 0, { rot: end.rot, tint: end.tint });
    this.batch.ring.add("#f0c878", end.x, end.y, 50, (end.r || 18) * 1.15);
  }

  // Leans, breathes and changes colour with whatever is wrong with the hero.
  mood(options) {
    const { dizzy, sick, sneeze, asleep, calm } = this.funny;
    const { rot = 0, sx = 1, sy = 1, mode } = options;
    const woozy = calm ? 0 : Math.min(1, Math.max(dizzy, sick));
    const sniff = sneeze < 1.2 ? 1 - sneeze / 1.2 : 0;
    const snore = asleep ? Math.sin(this.time * 2) * 0.06 : 0;
    return {
      ...options,
      rot: rot + Math.sin(this.time * 7) * 0.4 * woozy - sniff * 0.5 + (asleep ? 0.25 : 0),
      sx: sx * (1 - snore + sniff * 0.15),
      sy: sy * (1 + snore + sniff * 0.35),
      mode: mode || (sick ? "sick" : "")
    };
  }

  // Spirals over both eyes.
  swirls(eyes, r) {
    eyes.updateWorldMatrix(true, false);
    for (const side of [-1, 1]) {
      const spot = eyes.localToWorld(new THREE.Vector3(side * 0.42, 0, 0.4));
      const k = (CAM_Z - spot.z) / CAM_Z;
      const x = spot.x / k + GAME_W / 2, y = GAME_H / 2 - spot.y / k;
      this.batch.disc.add("#2b1650", x, y, spot.z, r * 1.2);
      this.batch.disc.add("#ffffff", x, y, spot.z + 2, r);
      for (let i = 0; i < 12; i++) {
        const a = i * 0.7 - this.time * 9;
        const far = (r * 0.8 * i) / 11;
        this.batch.disc.add("#4a35b8", x + Math.cos(a) * far, y + Math.sin(a) * far, spot.z + 4, r * 0.17);
      }
    }
  }

  // Stars circling a head.
  stars(x, y, wide, size) {
    for (let i = 0; i < 4; i++) {
      const a = this.time * 5 + (i * Math.PI) / 2;
      this.put(GEO.star, "#ffffff", x + Math.cos(a) * wide, y + Math.sin(a) * size, 30, size, size, 8, { rot: this.time * 4, glow: 0.8 });
    }
  }

  zzz(x, y, size) {
    for (let i = 0; i < 3; i++) {
      const k = (this.time * 0.35 + i / 3) % 1;
      const s = size * 0.28 * Math.sin(k * Math.PI);
      const zx = x + k * size * 1.3, zy = y - k * size * 1.8;
      for (const [color, z, fat] of [["#2b1650", 50, 0.75], ["#ffffff", 54, 0.35]]) {
        for (const side of [-1, 1]) this.batch.bolt.add(color, zx, zy + side * s, z, s * 1.1, s * fat);
        this.batch.bolt.add(color, zx, zy, z, s * 1.35, s * fat, -0.79);
      }
    }
  }

  // A hen has her tea while the place burns.
  fine(left) {
    const x = 330, y = GAME_H - 58 + 150 * Math.max(0, left - 4.6, 0.4 - left);
    for (let i = 0; i < 9; i++) {
      const at = x + (i - 4) * 21, high = 46 + Math.sin(this.time * 11 + i * 2.1) * 16 + (i % 2) * 16;
      this.batch.halo.add("#ff7a1f", at, y + 20 - high * 0.3, -40, high * 0.9);
      this.put(GEO.cone, i % 2 ? "#ffcf3f" : "#ff7a1f", at, y + 34 - high / 2, i % 2 ? -20 : -34, 13, high, 13, { glow: 1.2 });
    }
    const sip = Math.max(0, Math.sin(this.time * 1.6)) * 0.18;
    this.model("coat_hen", x, y, 10, 27, { rot: -sip, blink: 2 });
    this.put(GEO.beam, "#ffffff", x + 36, y - 2 - sip * 40, 34, 9, 13, 9, { rot: Math.PI / 2 - sip * 2 });
    this.batch.ring.add("#ffffff", x + 47, y - 2 - sip * 40, 34, 6);
  }

  // Things that only pass through.
  jokes({ phase, funny: { loose, tortoise }, memes: { violin, grave, fine } }) {
    if (fine && phase === "PLAYING") this.fine(fine);
    if (violin && phase === "PLAYING") {
      const x = GAME_W - 235, y = GAME_H - 62 + 130 * Math.max(0, violin - 4.6, 0.4 - violin);
      const sway = Math.sin(this.time * 4) * 0.16;
      this.batch.halo.add("#fff3b0", x, y, -10, 62);
      this.model("penguin", x, y, 0, 22, { rot: sway, blink: 1 });
      this.model("violin", x - 13, y + 3, 26, 9, { rot: 0.5 + sway });
      this.batch.shot.add("#e8c07a", x - 13 + Math.sin(this.time * 9) * 8, y + 2, 44, 15, 2, -0.5);
    }
    if (grave && phase === "PLAYING") this.model("grave", grave.x, 455 + 160 * Math.max(0, grave.left - 3.7, 0.3 - grave.left), 0, 42);
    for (const k of loose) this.model(k.model, k.x, k.y, -120, k.size, { rot: k.rot });
    if (tortoise === null) return;
    const x = tortoise * 55 - 140;
    if (x > GAME_W + 140) return;
    const y = GAME_H - 34 - Math.abs(Math.sin(this.time * 4)) * 3;
    this.batch.halo.add("#ffd76a", x, y, -30, 70);
    this.model("shelly", x, y, 0, 27, { yaw: -0.3, rot: Math.sin(this.time * 4) * 0.06, mode: "gold" }).head.scale.setScalar(1);
    for (let i = 0; i < 3; i++) {
      const k = (this.time * 0.8 + i / 3) % 1;
      this.put(GEO.star, "#fff3b0", x - 20 + i * 20, y - 18 - k * 26, 20, 6 * Math.sin(k * Math.PI), undefined, undefined, { rot: this.time * 3, glow: 1 });
    }
  }

  // The name of the model for this shape in this outfit. Made the first time it is needed.
  look(sides, outfit, costume) {
    if (!this.looks.ready) return `hero_${sides}`;
    const key = JSON.stringify(outfit);
    if (this.looks.outfit !== key) this.changeLooks(key, outfit);
    const { body, hair, eyes, wear, hat } = outfit;
    if (!body && !eyes && !wear && (!hair || costume)) return `hero_${sides}`;
    const name = `look|${sides}|${costume ? "costume" : ""}`;
    if (library.has(name)) return name;

    const base = body || `hero_${sides}`;
    const [x, up, wide] = FIT[body || sides].belt;
    const small = wornSize(sides, body);
    const topless = costume || hat || hair ? ["top"] : [];
    const pieces = [[base, [0, 0, 0], [1, 1, 1], topless]];
    if (body) pieces.push([`corners_${sides}`, [0, 0, 0], [1.1, 1.1, 1]]);
    if (hair && !costume) pieces.push([hair, [FIT[body || sides].lean || 0, FIT[body || sides].head, 0], [small, small, small]]);
    if (eyes) pieces.push([eyes, [0.16 * (1 - small), 0.12 * (1 - small), small < 1 ? 0.14 : 0], [small, small, small]]);
    const { fit } = itemById(wear) || {};
    if (fit === "shape") pieces.push([`${wear}_${body || sides}`, [0, 0, 0], [1, 1, 1]]);
    if (fit === "belt") pieces.push([wear, [x, up, 0], [wide, 1, 1]]);
    if (fit === "chest") pieces.push([wear, [0, up, 0], [1, 1, 1]]);
    if (fit === "back") pieces.push([wear, [0, 0.5, 0], [1, 1, 1]]);
    joinModels(name, pieces);
    this.looks.names.push(name);
    return name;
  }

  // Throws the old outfit away and prepares the new one, a shape per frame.
  changeLooks(key, outfit) {
    for (const name of this.looks.names) {
      for (const { root } of this.models.get(name)?.items || []) this.scene.remove(root);
      for (const mesh of library.get(name).children) {
        if (!mesh.isMesh) continue;
        shells.get(mesh.geometry)?.dispose();
        mesh.geometry.dispose();
      }
      this.models.delete(name);
      library.delete(name);
    }
    this.looks.names = [];
    this.looks.outfit = key;
    if (!Object.values(outfit).some(Boolean)) return;
    for (const costume of [false, true]) for (const { sides } of SHAPE_TIERS) {
      chores.push(() => {
        if (this.looks.outfit === key) this.model(this.look(sides, outfit, costume), GAME_W / 2, GAME_H / 2, 0, 0.001);
      });
    }
  }

  // Everything that has a hero in it draws it here: the game, title, wardrobe and score card.
  hero(sides, x, y, z, scale, outfit, options = {}) {
    const { dizzy, sick, hatHop, sneeze, asleep } = this.funny;
    const { costume, idle } = options;
    if (HOLIDAY && !outfit.hat && outfit.body !== "king") outfit = { ...outfit, hat: "hat_santa" };
    const body = this.looks.ready ? outfit.body : null;
    const { hop: jump = 0, rot: lean = 0, squash = 0, wave = 0 } = FIDGETS[body]?.(this.time) || {};
    if (idle && !asleep) {
      y -= jump * scale;
      options = { ...options, rot: (options.rot || 0) + lean, sx: (options.sx || 1) * (1 - squash), sy: (options.sy || 1) * (1 + squash) };
    }
    options = this.mood(options);
    const { rot = 0, sy = 1, mode = "", lag = 0, lagTilt = 0, hatSize = 1 } = options;
    const { eyes, wings: arms, flaps, giant, hurt } = this.model(this.look(sides, outfit, costume), x, y, z, scale, { ...options, lag: lag * 0.4 });
    arms.forEach((arm, i) => { arm.rotation.z = i || arms.length === 1 ? wave : -wave; });
    flaps.forEach((flap, i) => { flap.rotation.z = Math.sin(this.time * 9 + i * 1.8) * 0.16 + lagTilt * 0.5; });
    if (giant) giant.visible = !!options.big;
    if (hurt) hurt.visible = !!options.hurt;
    if (asleep || sneeze < 0.8) eyes.scale.y = 0.1;
    if (asleep) {
      this.zzz(x + scale * 0.6, y - scale, scale);
    } else if (dizzy || sick) {
      this.swirls(eyes, scale * (sides === 1 && !body ? 0.36 : 0.44));
      if (dizzy) this.stars(x, y - scale * 1.5, scale * 1.3, Math.max(8, scale * 0.2));
    }
    if (options.face) this.model(options.face, x, y, z, scale, options);
    const hat = costume || outfit.hat;
    if (!hat || !library.has(hat)) return;
    const cloth = hat === "headband" || hat === "hood";
    const lift = costume || !this.looks.ready ? 0 : (itemById(outfit.hair)?.lift || 0) * wornSize(sides, body);
    const up = cloth ? 0 : ((FIT[body || sides].head + lift + (hatSize - 1) * 0.5) * sy + Math.max(-0.06, lag)) * scale;
    const hop = Math.min(1, hatHop);
    const item = this.model(hat, x + Math.sin(rot) * up, y - Math.cos(rot) * up - Math.sin(hop * Math.PI) * scale * 3, hat === "hat_halo" ? z + scale * 0.7 : z, cloth ? scale * (hat === "hood" && body ? 1.25 : 1) : scale * hatSize, cloth ? options : { rot: rot - 0.1 + lagTilt + hop * Math.PI * 2, yaw: options.yaw, mode });
    if (cloth) item.wings.forEach((tail, i) => { tail.rotation.z = 0.1 + Math.sin(this.time * 17 + i * 1.8) * 0.28; });
    if (hat === "hat_propeller") for (const wing of item.wings) wing.rotation.y = this.time * 16;
  }

  // The worn trail, with its shape ready to be drawn. Also used for shots, see playerBullet().
  trail({ trail: id }) {
    const { charm } = this.batch;
    if (!this.looks.ready) return null;
    if (charm && charm.id !== id) {
      for (const mesh of [charm.mesh, charm.shell]) {
        if (!mesh) continue; // tiny shapes have no outline
        this.scene.remove(mesh);
        mesh.dispose();
      }
      delete this.batch.charm;
      this.wake = [];
    }
    if (!id) return null;
    const { geometry } = library.get(id).children[0];
    const { color } = itemById(id);
    this.batch.charm ||= Object.assign(new Batch(this.scene, geometry, 260, { material: CLAY, shell: shells.get(geometry) }), { id, tint: color });
    return this.batch.charm;
  }

  leaveTrail(x, y, size) {
    const last = this.wake.at(-1);
    if (!last || this.time - last.born > 0.07) this.wake.push({ x, y, size, born: this.time });
    this.wake = this.wake.filter((w) => this.time - w.born < 0.9);
    for (const { x, y, size, born } of this.wake) {
      const k = (this.time - born) / 0.9;
      this.batch.charm.add("#ffffff", x - k * size * 20, y + Math.sin(born * 40) * size * 1.4, -16, size * (1 - k), undefined, born * 9 + k * 4);
    }
  }

  // Follows the hero a little late. Each one is tied on, held or free.
  pal(id, x, y, scale, busy = false, mode = "") {
    if (!id || !this.looks.ready) return;
    const { at: [dx, dy], string, held } = itemById(id);
    if (held && busy) return;
    const t = this.time;
    const spot = this.palSpot ||= { y };
    spot.y = Math.abs(spot.y - y) > scale * 5 ? y : spot.y + (y - spot.y) * (held ? 0.5 : 0.13);
    const size = scale * (id === "pal_yoyo" ? 0.34 : 0.56);
    const px = Math.max(36, x + dx * scale); // beside the score card there is little room
    const py = (id === "pal_yoyo" ? y + (0.9 + Math.abs(Math.sin(t * 3)) * 1.1) * scale : spot.y + dy * scale) + Math.sin(t * 2.6) * scale * (held ? 0.03 : 0.1);
    const lean = Math.max(-0.5, Math.min(0.5, (y - spot.y) / scale * 0.3));
    const { wings, flaps } = this.model(id, px, py, held ? 24 : -14, size, { yaw: 0.25, rot: (id === "pal_yoyo" ? t * 9 : id === "pal_umbrella" ? -0.9 : Math.sin(t * 2) * 0.12) + lean, mode });
    for (const wing of wings) wing.rotation.y = t * 22;
    for (const flap of flaps) flap.rotation.z = Math.sin(t * 6) * 0.3;
    if (!string) return;
    const [ax, ay, bx, by] = [x - scale * 0.2, y + scale * (dy > 0 ? 0.5 : 0.1), px, py + size * (id === "pal_balloon" ? 0.7 : 0)];
    const sag = dy > 0 && id !== "pal_yoyo" ? scale * 0.3 : scale * 0.08;
    let from = [ax, ay];
    for (let i = 1; i <= 5; i++) {
      const to = [ax + (bx - ax) * i / 5, ay + (by - ay) * i / 5 + Math.sin(i / 5 * Math.PI) * sag];
      const long = Math.hypot(to[0] - from[0], to[1] - from[1]) / 2 + 0.5;
      this.batch.bolt.add(mode ? DYES.shadow[0] : "#fff4e0", (from[0] + to[0]) / 2, (from[1] + to[1]) / 2, -18, long, Math.max(1.6, scale * 0.045), Math.atan2(to[1] - from[1], to[0] - from[0]));
      from = to;
    }
  }

  // The hero big and dressed up, turning on the spot. `at`: when it last put something on.
  showOff(sides, x, y, z, scale, state, options = {}) {
    const outfit = outfitOf(state);
    const { at, yaw } = state.ui.fitting;
    const k = Math.min(1, (performance.now() - at) / 600);
    const spin = (1 - (1 - k) ** 3) * Math.PI * 2;
    const squash = Math.sin(k * Math.PI * 3) * (1 - k) * 0.25;
    const trail = this.trail(outfit);
    if (trail) this.leaveTrail(x - scale * 1.4, y, scale * 0.26);
    this.batch.halo.add("#ffe9a8", x, y, -80, scale * 2.6);
    this.hero(sides, x, y, z, scale, outfit, { idle: true, yaw: 0.3 + Math.sin(this.time * 0.9) * 0.35 + yaw + spin, sx: 1 - squash, sy: 1 + squash, ...options });
    this.pal(outfit.pal, x, y, scale, false, options.mode);
  }

  // The wardrobe screen. The rest of it is in ui/Wardrobe.js.
  fitting(state) {
    const shapes = [3, 4, 5, 6, 8];
    this.showOff(shapes[Math.floor(this.time / 3) % shapes.length], 228, 282, 60, 74, state, { mode: state.ui.fitting.locked ? "shadow" : "" });
  }

  // Beside the score card, trying on what was won.
  afterwards(state) {
    const won = state.ui.newItems.length > 0;
    this.showOff(SHAPE_TIERS[state.run.peakTier].sides, 126, 282, 160, 50, state, { hurt: !won, rot: won ? 0 : Math.sin(this.time * 2) * 0.06 });
  }

  // Lightning between two points: a jagged line that jumps to a new shape many times a second.
  bolt(x1, y1, x2, y2, color, width, jag = 12) {
    const length = Math.hypot(x2 - x1, y2 - y1);
    const n = Math.max(3, Math.ceil(length / 32));
    const nx = -(y2 - y1) / length, ny = (x2 - x1) / length;
    const seed = Math.floor(this.time * 24) * 13.7 + y2;
    const roll = (i) => (Math.abs(Math.sin(i * 127.1 + seed) * 43758.5) % 1) * 2 - 1;
    const line = (ax, ay, bx, by, thick) => {
      const x = (ax + bx) / 2, y = (ay + by) / 2, rot = Math.atan2(by - ay, bx - ax);
      const long = Math.hypot(bx - ax, by - ay) / 2;
      this.batch.bolt.add("#2b1650", x, y, 18, long + 3, thick * 1.7 + 4, rot);
      this.batch.bolt.add(color, x, y, 26, long + 2, thick * 1.7, rot);
      this.batch.bolt.add("#ffffff", x, y, 34, long + 1, thick * 0.7, rot);
    };
    let ax = x1, ay = y1;
    for (let i = 1; i <= n; i++) {
      const off = i === n ? 0 : roll(i) * jag;
      const bx = x1 + ((x2 - x1) * i) / n + nx * off, by = y1 + ((y2 - y1) * i) / n + ny * off;
      line(ax, ay, bx, by, width);
      if (i % 2) this.batch.halo.add(color, bx, by, -12, width * 5);
      if (jag > 8 && i < n && roll(i + 50) > 0.62) line(bx, by, bx + 20, by + Math.sign(off) * 20, width * 0.5);
      ax = bx;
      ay = by;
    }
  }

  // The enemy's lightning comes out of an angry little cloud. `charge` runs 0..1 before it strikes.
  storm(y, charge, left) {
    const striking = charge >= 1;
    const size = 34 * Math.min(1, charge * 5, striking ? left * 10 : 1);
    if (size <= 0) return;
    const x = GAME_W + this.side - 34 + Math.sin(this.time * 70) * charge * 2.5;
    if (striking) this.bolt(x - 22, y, -this.side - 40, y, "#ff2a55", 8, 10);
    else for (const side of [-1, 1]) this.bolt(x - 20, y, x - 20 - 34 * charge, y + side * 16 * charge, "#ff2a55", 2.5, 5);
    this.batch.halo.add("#ff2a55", x, y, -5, size * (1.2 + charge));
    this.model("storm", x, y, 40, size, { mode: striking && Math.sin(this.time * 60) > 0.3 ? "flash" : "", rot: Math.sin(this.time * 9) * 0.06 });
  }

  hazards({ hazards, player: p, era }) {
    for (const k of hazards.rollers) {
      if (k.warn > 0) continue;
      this.batch.halo.add("#ff1f4a", k.x, k.y, -10, k.r * 2.6);
      this.model(k.model, k.x, k.y, 24, k.r * 1.15, { rot: k.x * 0.03 });
    }
    for (const { x, gap, half, hit } of hazards.columns) {
      if (x > GAME_W + this.side + 60) continue;
      for (const side of [-1, 1]) for (let i = 0; i < 6; i++) {
        const y = gap + side * (half + 22 + i * 54);
        if (y < -this.over - 40 || y > GAME_H + this.over + 40) break;
        this.model(ROLLERS[era.id], x + ((i * 37) % 3 - 1) * 5, y, 20, 34, { rot: hit ? this.time * 9 : Math.sin(this.time * 2 + i) * 0.1, yaw: i * 0.7 });
      }
      for (const side of [-1, 1]) this.put(GEO.beam, "#ff5c77", x, gap + side * half, 40, 76, 4, 4, { glow: 1 });
    }
    for (const l of hazards.lasers) this.storm(l.y, 1 - Math.max(0, l.telegraph / l.maxTelegraph), l.duration);
    for (const g of hazards.sweepingGates) {
      for (const y of [g.centerY - g.halfGap, g.centerY + g.halfGap]) this.storm(y, 1 - Math.max(0, g.telegraph / g.maxTelegraph), g.duration);
    }
    for (const beam of hazards.playerBeams) {
      const width = 3 + 7 * (beam.life / beam.maxLife);
      // Always starts at the ship, however far it has flown since.
      let from = { x: p.x - p.recoilX + 22, y: p.y };
      const end = { x: GAME_W + this.side + 40, y: beam.y };
      for (const to of [...beam.hits.toSorted((a, b) => a.x - b.x), end]) {
        if (to.x <= from.x) continue;
        this.bolt(from.x, from.y, to.x, to.y, beam.color, width);
        if (to.stops) break;
        from = to;
      }
    }
  }

  effects(fx, p) {
    for (const arc of fx.grazeArcs) {
      const from = arc.fromShip ? p : { x: arc.x1, y: arc.y1 };
      this.bolt(from.x, from.y, arc.x2, arc.y2, "#38d9ff", 4, 7);
    }
    for (const r of fx.rings) {
      const size = Math.max(1, r.r);
      this.put(GEO.ring, r.color, r.x, r.y, 15, size, size, 8, { glow: 1, opacity: r.life / r.maxLife });
    }
    for (const s of fx.brokenShards) {
      const size = s.size * Math.min(1, (s.life / s.maxLife) * 2);
      if (s.shell) {
        this.batch.shot.add(s.color, s.x, s.y, 45, size, 5, s.rot);
        continue;
      }
      if (s.corner) {
        this.model("hero_1", s.x, s.y, 60, size, { rot: s.rot });
        continue;
      }
      this.batch.shards.add(s.color, s.x, s.y, 25, size, size, s.rot, s.rot * 1.7);
    }
    for (const part of fx.particles) {
      const k = Math.max(0.01, part.life / part.maxLife);
      const size = part.size * (0.4 + k * 0.6);
      this.batch.bits.add(part.color, part.x, part.y, 30, size, size, k * 4, k * 3);
    }
  }

  // A poked title character hops. Every third time it has had enough and turns its back.
  poked(name) {
    const { left = 0, count } = this.funny.pokes[name] || {};
    if (!left) return { hop: 0 };
    if (count % 3 === 0) return { hop: 0, yaw: Math.PI - 0.5 };
    return { hop: Math.sin((left / 0.6) * Math.PI) * GANG[name][2] * 0.5, rot: Math.sin(left * 30) * 0.22 };
  }

  // Title screen: the hero, trying on every shape, against the whole gang.
  keyArt(state) {
    const { background: { sway } } = state;
    const outfit = outfitOf(state);
    const t = this.time;
    const bob = (k, size = 6) => Math.sin(t * 2 + k) * size;
    const shapes = [3, 4, 5, 6, 8];
    const turn = t / 1.7;
    const pop = 1 + Math.max(0, 1 - (turn % 1) * 5) * 0.25;
    const [x, , r] = GANG.hero;
    const y = GANG.hero[1] + bob(0);
    this.batch.halo.add("#36c8ff", 178, y, -60, 90 + Math.sin(t * 20) * 6);
    this.put(GEO.cone, "#8ff0ff", 158, y, -20, 20, 70 + Math.sin(t * 24) * 10, 20, { rot: -Math.PI / 2, glow: 1.4 });
    const { asleep } = this.funny;
    this.hero(asleep ? 4 : shapes[Math.floor(turn) % shapes.length], x, y - this.poked("hero").hop, 20, r * pop, outfit, { idle: true, yaw: 0.35 + Math.sin(t) * 0.15, rot: -0.06 });
    if (this.trail(outfit)) this.leaveTrail(150, y, 20);
    this.pal(outfit.pal, x, y, r * 0.86);

    // The gang wobbles with the scenery when a button is pressed.
    const show = (name, k, z, size = 6, options = {}) => {
      const [x, y, r] = GANG[name];
      const { squash, tilt } = swayAt(sway, x);
      const { hop, ...look } = this.poked(name);
      return this.foe(name, x, y + bob(k, size) - hop, z, r, squash * 0.2, { rot: tilt * 0.4, ...options, ...look });
    };
    show("rex_cluck", 1, -160, 4);
    show("dj_mirror", 2, -260).wings.forEach((w, i) => { w.rotation.z = Math.sin(t * 5 + i) * 0.3; });
    show("ptero", 3, 0, 9, { blink: 1 }).wings.forEach((w) => { w.scale.y = 0.2 + Math.sin(t * 9) * 0.9; });
    show("clay_dodo", 4, 30, 6, { blink: 2 });
    show("santa_chicken", 5, 30);
    show("disco_bot", 6, 0);
    show("bandit", 7, 0, 8, { blink: 3 }).wings.forEach((w, i) => { w.rotation.z = Math.sin(t * 12 + i) * 0.45; });
    if (this.looks.ready) this.teasers(state.meta, bob(4));
    for (let i = 0; i < 3; i++) {
      const k = (t * 0.45 + i / 3) % 1;
      this.enemyBullet({ x: 570 - k * 190, y: 270 + i * 46, vx: -1, vy: 0, r: 8 * Math.sin(k * Math.PI), isParryOrb: i === 1 });
    }
  }

  // Things to want: the dodo wears a hat you do not have, and a character you do not have peeks over the PLAY button.
  teasers(meta, bob) {
    const pick = (slot, n) => {
      const locked = ITEMS.filter((item) => item.slot === slot && !meta.data.got[item.id]);
      return locked[n % locked.length];
    };
    const t = this.time;
    const hat = !HOLIDAY && pick("hat", Math.floor(t / 8)); // in the holidays it has a hat already
    const [x, y, r] = GANG.clay_dodo;
    if (hat) this.model(hat.id, x - r * 0.1, y + bob - this.poked("clay_dodo").hop - r * 0.95, 40, r * 0.75, { rot: 0.1, yaw: -0.3 });

    const who = pick("body", Math.floor(t / 11));
    const up = Math.sin(pulse(t - 5, 11, 3.5) * Math.PI);
    if (!who || t < 5 || up <= 0) return;
    const { meshes, eyes, giant, hurt } = this.model(who.id, 534, 500 - up * 105, -40, 38, { yaw: Math.sin(t * 2) * 0.4, mode: "shadow" });
    if (giant) giant.visible = false;
    if (hurt) hurt.visible = false;
    for (const mesh of meshes) if (mesh.parent === eyes) mesh.material = mesh.userData.base;
  }
}

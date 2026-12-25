// The 3D world, filling the window behind the 2D canvas. Read-only, like Renderer.
import * as THREE from "three";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { World } from "./World.js";
import { GAME_W, GAME_H, SHAPE_TIERS, isEnemyVulnerable, getEdgeAimTilt } from "../config.js";

const FOV = 35;
// Dark toy outline: the back faces, pushed out 2 units along their normals.
const OUTLINE = new THREE.MeshBasicMaterial({ color: "#220a3a", side: THREE.BackSide });
OUTLINE.onBeforeCompile = (shader) => {
  shader.vertexShader = shader.vertexShader.replace("#include <project_vertex>",
    "#include <project_vertex>\nvec3 outlineNormal = normal;\n#ifdef USE_INSTANCING\noutlineNormal = mat3(instanceMatrix) * normal;\n#endif\nmvPosition.xyz += normalize(normalMatrix * outlineNormal) * 2.0;\ngl_Position = projectionMatrix * mvPosition;");
};

// At this distance, 1 world unit on the z=0 plane is exactly 1 game pixel.
const CAM_Z = GAME_H / 2 / Math.tan((FOV * Math.PI) / 360);
// Upper bound on rendered pixels, so large Retina windows stay at 60 fps.
const PIXEL_BUDGET = 2.6e6;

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
    const k = (CAM_Z - z) / CAM_Z;
    this.dummy.position.set((x - GAME_W / 2) * k, (GAME_H / 2 - y) * k, z);
    this.dummy.scale.set(sx * k, sy * k, sx * k);
    this.dummy.rotation.set(tilt, 0, -rot);
    this.dummy.updateMatrix();
    this.mesh.setMatrixAt(this.count, this.dummy.matrix);
    this.mesh.setColorAt(this.count, this.color.set(color));
    this.count++;
  }

  flush() {
    this.mesh.count = this.count;
    if (this.shell) this.shell.count = this.count;
    this.mesh.instanceMatrix.needsUpdate = true;
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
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
  star: polygon(5, 0.5)
};

const library = new Map(); // model name -> template
const CLAY = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, name: "clay" });
const GLOW = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false, name: "glow" });

const shells = new WeakMap(); // merged geometry -> its outline geometry

// One draw call per moving part and finish: pieces become one mesh with vertex colours.
function mergeMeshes(group, meshes, material) {
  if (!meshes.length) return;
  const geos = meshes.map((mesh) => {
    mesh.updateMatrix();
    const geo = mesh.geometry.clone().applyMatrix4(mesh.matrix);
    for (const name of Object.keys(geo.attributes)) if (name !== "position" && name !== "normal") geo.deleteAttribute(name);
    const colors = new Float32Array(geo.attributes.position.count * 3);
    for (let i = 0; i < colors.length; i += 3) mesh.material.color.toArray(colors, i);
    return geo.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  });
  const merged = new THREE.Mesh(mergeGeometries(geos), material);
  // Tiny parts (pupils, highlights) get no outline, or they turn into dark blots.
  const big = geos.filter((g) => {
    g.computeBoundingSphere();
    return g.boundingSphere.radius > 0.3;
  });
  if (material === CLAY && big.length) shells.set(merged.geometry, mergeGeometries(big));
  group.remove(...meshes);
  group.add(merged);
}

function merge(group) {
  const meshes = group.children.filter((c) => c.isMesh && c.material.name !== "tint");
  const glows = (mesh) => mesh.material.name.startsWith("glow_");
  mergeMeshes(group, meshes.filter((m) => !glows(m)), CLAY);
  mergeMeshes(group, meshes.filter(glows), GLOW);
}

// Must finish before a Scene3D is created, so nothing is ever invisible.
export async function loadModels() {
  const gltf = await new GLTFLoader().loadAsync(new URL("../../assets/models.glb", import.meta.url).href);
  for (const root of gltf.scene.children) {
    const groups = [root, ...root.children.filter((c) => !c.isMesh)];
    groups.forEach(merge);
    library.set(root.name, root);
  }
}

export class Scene3D {
  constructor(canvas) {
    this.gl = new THREE.WebGLRenderer({ canvas, antialias: true });
    this.gl.toneMapping = THREE.NeutralToneMapping;
    this.gl.autoClear = false;

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(FOV, GAME_W / GAME_H, 10, 5000);

    const pmrem = new THREE.PMREMGenerator(this.gl);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environmentIntensity = 0.35;
    const sun = new THREE.DirectionalLight("#fff0d8", 2.2);
    sun.position.set(-450, 800, 600);
    this.scene.add(sun, new THREE.HemisphereLight("#e8f6ff", "#8a5a6e", 1.0));

    this.world = new World(library, CLAY, GLOW);
    this.gl.shadowMap.enabled = true;
    this.gl.shadowMap.type = THREE.PCFShadowMap;

    this.pool = [];
    this.used = 0;
    this.materials = new Map();
    this.models = new Map(); // model name -> { items, used }
    this.variants = new Map();
    const spike = library.get("spike").children[0].geometry;
    const halo = { map: haloTexture(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending };
    this.batch = {
      splats: new Batch(this.scene, FLAT.disc, 320, { transparent: true, opacity: 0.16, depthWrite: false }),
      halo: new Batch(this.scene, FLAT.quad, 260, halo),
      disc: new Batch(this.scene, FLAT.disc, 160),
      ring: new Batch(this.scene, FLAT.ring, 40),
      shot: new Batch(this.scene, FLAT.capsule, 480),
      spike: new Batch(this.scene, spike, 200, { material: CLAY, shell: shells.get(spike) }),
      bits: new Batch(this.scene, GEO.box, 320),
      shards: new Batch(this.scene, GEO[3], 60)
    };
  }

  resize(width, height, scale) {
    this.gl.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2, Math.sqrt(PIXEL_BUDGET / (width * height))));
    this.gl.setSize(width, height, false);
    // Keep the 960x540 playfield centred at `scale`; extra window shows more world.
    this.camera.aspect = width / height;
    this.camera.fov = (2 * Math.atan(height / scale / 2 / CAM_Z) * 180) / Math.PI;
    this.camera.updateProjectionMatrix();
  }

  // Swaps a model's own material for a flash, ghost or recoloured copy.
  variant(base, mode, tint) {
    const color = base.name === "tint" ? tint : null;
    if (!mode && !color) return base;
    const key = `${base.uuid}|${mode}|${color}`;
    if (!this.variants.has(key)) {
      const m = base.clone();
      if (color) {
        m.color.set(color);
        m.emissive.set(color);
      }
      if (mode === "flash" && m.emissive) {
        m.emissive.set("#ffffff");
        m.emissiveIntensity = 0.06;
      }
      if (mode === "ghost") {
        m.transparent = true;
        m.opacity = 0.45;
      }
      this.variants.set(key, m);
    }
    return this.variants.get(key);
  }

  // A pooled copy of a Blender model; x and y are game pixels.
  model(name, x, y, z, scale, { sx = 1, sy = 1, yaw = 0, pitch = 0, rot = 0, mode = "", tint = null, blink = 0 } = {}) {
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
        const shell = mesh.material.name === "tint" ? mesh.geometry : shells.get(mesh.geometry);
        if (shell) mesh.add(new THREE.Mesh(shell, OUTLINE));
      }
      root.rotation.order = "ZYX";
      const part = (id) => root.getObjectByName(`${name}__${id}`);
      pool.items.push({ root, meshes, eyes: part("eyes"), wings: [part("wingL"), part("wingR")].filter(Boolean) });
      this.scene.add(root);
    }
    const item = pool.items[pool.used++];
    item.root.visible = true;
    const k = (CAM_Z - z) / CAM_Z;
    item.root.position.set((x - GAME_W / 2) * k, (GAME_H / 2 - y) * k, z);
    item.root.scale.set(scale * sx * k, scale * sy * k, scale * k);
    for (const wing of item.wings) {
      wing.rotation.z = 0;
      wing.scale.y = 1;
    }
    item.root.rotation.set(pitch, yaw, -rot);
    for (const mesh of item.meshes) {
      mesh.material = this.variant(mesh.userData.base, mode, tint);
      for (const child of mesh.children) if (child.material === OUTLINE) child.visible = mode !== "ghost";
    }
    if (item.eyes) item.eyes.scale.y = (this.time + blink) % 3.4 < 0.12 ? 0.12 : 1;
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
    const k = (CAM_Z - z) / CAM_Z;
    mesh.position.set((x - GAME_W / 2) * k, (GAME_H / 2 - y) * k, z);
    mesh.scale.set(sx * k, sy * k, sz * k);
    mesh.rotation.set(tilt, spin, -rot);
  }

  render(state) {
    this.used = 0;
    for (const pool of this.models.values()) pool.used = 0;
    const fb = state.feedback;
    const shake = fb.shakeTime > 0;
    this.camera.position.set(shake ? -fb.shakeX : 0, shake ? fb.shakeY : 0, CAM_Z);
    this.time = performance.now() / 1000;

    this.background(state);
    if (state.phase === "TITLE") {
      this.keyArt();
    } else {
      this.hazards(state);
      for (const e of state.entities.enemies) this.enemy(e);
      if (state.encounter.boss) this.boss(state.encounter.boss);
      for (const b of state.entities.enemyBullets) this.enemyBullet(b);
      for (const b of state.entities.playerBullets) this.playerBullet(b);
      if (state.phase === "PLAYING") this.player(state);
      this.effects(state.effects);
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
    this.world.update(era.id, bg.bgScroll);
    // Stars over the disco, snow in the Christmas world, embers in the meltdown.
    const flakes = era.id === 0 ? [] : bg.stars;
    for (const st of flakes) {
      const drift = era.id === 1 ? 0 : this.time * st.v * (era.id === 2 ? 0.6 : -0.5);
      const y = (((st.y + drift) % GAME_H) + GAME_H) % GAME_H;
      this.batch.disc.add(["", "#cdb8ff", "#ffffff", "#ff9a4d"][era.id], st.x, y, -300, st.s * (era.id === 2 ? 1.1 : 0.6));
    }
    for (const sp of effects.splatters) {
      const fade = Math.min(1, sp.life / sp.maxLife + 0.2);
      this.batch.splats.add(sp.color, sp.x, sp.y, -90, 30 * fade);
      for (const b of sp.blobs) this.batch.splats.add(sp.color, sp.x + b.dx, sp.y + b.dy, -90, b.r * fade);
    }
  }

  // Everything faces the player: mirrored, but still turned towards the camera.
  foe(name, x, y, z, scale, squash, options = {}) {
    return this.model(name, x, y, z, scale, { sx: -(1 - squash), sy: 1 + squash, yaw: 0.3, ...options });
  }

  enemy(e) {
    const x = e.x + e.knockX;
    const ghost = !isEnemyVulnerable(e);
    const mode = e.hitFlash > 0 ? "flash" : ghost ? "ghost" : "";
    if (e.isBloater) {
      const wob = Math.sin(e.phase * 5) * 0.12;
      this.model("bloater", x, e.y, 0, e.r * 1.05,
        { sx: 1 + wob, sy: 1 - wob, yaw: -0.15, mode, tint: e.juiceColor, blink: e.phase });
      return;
    }

    // A spike grows at the mouth just before it is fired.
    const charge = e.stage === "HOLD" ? Math.max(0, 1 - e.shootTimer / 0.6) : 0;
    const item = this.foe(e.archetype, x, e.y, 0, e.r * 1.25, e.squash * 0.22 - charge * 0.1,
      { mode, blink: e.phase, rot: Math.sin(e.phase * 2) * 0.08 });
    for (const [i, wing] of (item ? item.wings : []).entries()) {
      if (e.archetype === "ptero") wing.scale.y = 0.2 + Math.sin(e.phase * 5) * 0.9;
      else wing.rotation.z = Math.sin(e.phase * 7 + i) * 0.45;
    }
    if (charge > 0) {
      this.batch.halo.add("#ff2040", x - e.r * 1.5, e.y, 28, 26 * charge);
      this.batch.spike.add("#ffffff", x - e.r * 1.5, e.y, 30, 9 * charge, 9 * charge, this.time * 9);
    }
    // The wheel's core: breaking it breaks the whole wheel.
    if (e.isWheelCore) {
      this.put(GEO.ring, "#ffffff", x, e.y, 0, e.r + 12, e.r + 12, e.r + 12, { rot: this.time, glow: 0.8 });
    }
  }

  boss(boss) {
    const x = boss.x + boss.jitterX;
    const y = boss.y + boss.jitterY;
    const r = boss.r;
    const weak = boss.beat === "RECOVERY" && !boss.dying;
    const mode = boss.hitFlash > 0 ? "flash" : "";

    for (const w of boss.wings || []) {
      const wx = x + w.dx;
      const wy = y + w.dy;
      if (w.destroyed) {
        this.put(GEO.rock, "#4a3f66", wx, wy, -10, 9, 9, 9, { rot: boss.phase });
        continue;
      }
      this.put(GEO.beam, "#cfd3ea", x + w.dx * 0.5, y + w.dy * 0.6, -14, Math.abs(w.dy) * 0.8, 6, 6, { rot: Math.PI / 2 });
      this.batch.halo.add("#4ef7ff", wx, wy, -5, w.r * 2);
      this.foe("pod", wx, wy, 0, w.r, 0, { mode: w.hitFlash > 0 ? "flash" : "", rot: Math.sin(boss.phase * 2) * 0.2 });
    }

    if (boss.phaseBroken) this.batch.halo.add("#ff2a3d", x, y, -80, r * (2.3 + Math.sin(boss.phase * 9) * 0.15));
    const item = this.foe(boss.bossType, x, y, -10, r * 1.1, boss.squash * 0.1,
      { mode, rot: weak ? 0.22 + Math.sin(boss.phase * 9) * 0.04 : Math.sin(boss.phase * 2) * 0.05 });
    for (const [i, wing] of item.wings.entries()) wing.rotation.z = Math.sin(boss.phase * 5 + i * 2) * 0.35;
    if (boss.dying) return;

    // Shielded: a bubble. Weak: dizzy stars.
    if (boss.beat === "SHOWTIME") {
      const br = r * 1.7;
      this.put(GEO.ball, "#4ef2ff", x, y, -10, br, br, br, { glow: 0.5, opacity: 0.3 });
      this.batch.ring.add("#dffaff", x, y, 40, br * 1.02);
    } else if (weak) {
      for (let i = 0; i < 4; i++) {
        const a = this.time * 5 + (i * Math.PI) / 2;
        this.put(GEO.star, "#ffffff", x + Math.cos(a) * r * 0.9, y - r * 1.45 + Math.sin(a) * 12, 30, 11, 11, 8,
          { rot: this.time * 4, glow: 0.8 });
      }
    }
  }

  // Red spikes hurt. Gold coins can be flipped back.
  enemyBullet(b) {
    const { spike, halo } = this.batch;
    const mode = b.hitFlash > 0 ? "flash" : "";
    if (b.isParryOrb) {
      halo.add("#ffb400", b.x, b.y, 10, b.r * 3.4);
      this.model("coin", b.x, b.y, 18, b.r * 1.3, { yaw: Math.sin(this.time * 5) * 0.7 });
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
      spike.add("#ffffff", b.x, b.y, 18, b.r * 1.35, b.r * 1.35, this.time * 5, this.time * 2);
    }
  }

  playerBullet(b) {
    const { shot, halo } = this.batch;
    const ang = Math.atan2(b.vy, b.vx);
    const long = b.kind === "lance" || b.kind === "parry" ? 19 : 14;
    halo.add("#22b8ff", b.x, b.y, 6, long * 1.5);
    shot.add("#1fa8f0", b.x, b.y, 10, long, b.r * 2, ang);
    shot.add("#e6fbff", b.x, b.y, 16, long * 0.7, b.r, ang);
  }

  player(state) {
    const p = state.player;
    const { sides, color } = SHAPE_TIERS[p.tier];
    const px = p.x - p.recoilX;
    const aim = getEdgeAimTilt(p);
    const r = p.visualR;
    const boost = p.overdriveTimer > 0;

    for (let i = 0; i < p.trail.length; i++) {
      const tr = p.trail[i];
      const k = (i + 1) / p.trail.length;
      this.batch.halo.add(boost ? "#ffb400" : color, tr.x - (p.trail.length - i) * 5, tr.y, -20, r * 1.3 * k);
    }

    // After a hit or with full armour gone, the white ring turns into a warning.
    const danger = p.tier === 0 && !p.hasBubble;
    this.batch.ring.add("#2b1650", px, p.y, 3, r + 14);
    this.batch.ring.add(danger ? (Math.sin(this.time * 14) > 0 ? "#ff2a55" : "#ffffff") : "#ffffff", px, p.y, 4, r + 12.5);

    if (p.invuln > 0 && Math.floor(p.invuln * 18) % 2 === 0) return;

    const length = 18 + p.flipAnim * 20 + p.exhaustJit;
    this.batch.halo.add(boost ? "#ffb400" : "#36c8ff", px - 26 - length / 2, p.y, -4, length);
    this.put(GEO.cone, boost ? "#ffe047" : "#8ff0ff", px - 20 - length / 2, p.y, 0, 7, length, 7, { rot: -Math.PI / 2, glow: 1.4 });
    if (p.muzzleFlash > 0) this.batch.halo.add("#8fe8ff", px + 32, p.y, 12, 34 * p.muzzleFlash);

    const pop = 1 + p.flipAnim * 0.14;
    this.model(`hero_${sides}`, px, p.y, 5, r * 1.25, {
      sx: pop * p.squashX, sy: pop * p.squashY, rot: aim * 0.65 + p.dir * 0.14,
      yaw: 0.2 + p.flipAnim * 0.5, pitch: p.dir * 0.2,
      mode: state.feedback.rgbGlitchTimer > 0 ? "flash" : ""
    });
    if (p.hasBubble) {
      const br = (r + 16) * (1 + Math.sin(this.time * 6) * 0.03);
      this.put(GEO.ball, "#38d9ff", px, p.y, 5, br, br, br, { glow: 0.5, opacity: 0.3 });
    }
  }

  laserBar(x, y, width, thickness) {
    this.put(GEO.beam, "#ffffff", x, y, -30, width, thickness * 0.2, thickness * 0.2, { glow: 1.2 });
    this.put(GEO.beam, "#ff1f4a", x, y, -30, width, thickness * 0.5, thickness * 0.5, { glow: 1, opacity: 0.6 });
  }

  hazards({ hazards, player }) {
    for (const l of hazards.lasers) {
      if (l.telegraph > 0) {
        const r = 6 + Math.max(0, Math.min(1, 1 - l.telegraph / l.maxTelegraph)) * 9;
        this.batch.halo.add("#ff1f4a", GAME_W - 18, l.y, 5, r * 4);
        this.batch.spike.add("#ffffff", GAME_W - 18, l.y, 10, r * 1.3, r * 1.3, this.time * 9);
      } else {
        this.laserBar(GAME_W / 2, l.y, GAME_W + 100, 28);
      }
    }
    for (const g of hazards.sweepingGates) {
      if (g.telegraph > 0) continue;
      for (const y of [g.centerY - g.halfGap, g.centerY + g.halfGap]) {
        this.laserBar(GAME_W / 2, y, GAME_W + 100, 24);
      }
    }
    for (const beam of hazards.playerBeams) {
      const a = Math.max(0.01, beam.life / beam.maxLife);
      const width = GAME_W - player.x + 60;
      const x = player.x + width / 2;
      this.put(GEO.beam, "#ffffff", x, beam.y, -40, width, 9 * a, 9 * a, { glow: 1.3 });
      this.put(GEO.beam, "#38f9ff", x, beam.y, -40, width, 28 * a, 28 * a, { glow: 0.5, opacity: 0.3 });
    }
  }

  effects(fx) {
    for (const r of fx.rings) {
      const size = Math.max(1, r.r);
      this.put(GEO.ring, r.color, r.x, r.y, 15, size, size, 8, { glow: 1, opacity: r.life / r.maxLife });
    }
    for (const s of fx.brokenShards) {
      const size = s.size * Math.min(1, (s.life / s.maxLife) * 2);
      this.batch.shards.add(s.color, s.x, s.y, 25, size, size, s.rot, s.rot * 1.7);
    }
    for (const part of fx.particles) {
      const k = Math.max(0.01, part.life / part.maxLife);
      const size = part.size * (0.4 + k * 0.6);
      this.batch.bits.add(part.color, part.x, part.y, 30, size, size, k * 4, k * 3);
    }
  }

  // Title screen: the hero, trying on every shape, against the whole gang.
  keyArt() {
    const t = this.time;
    const bob = (k, size = 6) => Math.sin(t * 2 + k) * size;
    const shapes = [3, 4, 5, 6, 8];
    const turn = t / 1.7;
    const pop = 1 + Math.max(0, 1 - (turn % 1) * 5) * 0.25;
    const y = 316 + bob(0);
    this.batch.halo.add("#36c8ff", 178, y, -60, 90 + Math.sin(t * 20) * 6);
    this.put(GEO.cone, "#8ff0ff", 158, y, -20, 20, 70 + Math.sin(t * 24) * 10, 20, { rot: -Math.PI / 2, glow: 1.4 });
    this.model(`hero_${shapes[Math.floor(turn) % shapes.length]}`, 262, y, 20, 74 * pop, { yaw: 0.35 + Math.sin(t) * 0.15, rot: -0.06 });

    this.foe("rex_cluck", 728, 322 + bob(1, 4), -160, 92, 0);
    this.foe("dj_mirror", 868, 222 + bob(2), -260, 48, 0).wings.forEach((w, i) => { w.rotation.z = Math.sin(t * 5 + i) * 0.3; });
    this.foe("ptero", 604, 246 + bob(3, 9), 0, 30, 0, { blink: 1 }).wings.forEach((w) => { w.scale.y = 0.2 + Math.sin(t * 9) * 0.9; });
    this.foe("clay_dodo", 612, 398 + bob(4), 30, 32, 0, { blink: 2 });
    this.foe("santa_chicken", 846, 418 + bob(5), 30, 34, 0);
    this.foe("disco_bot", 908, 340 + bob(6), 0, 27, 0);
    for (let i = 0; i < 3; i++) {
      const k = (t * 0.45 + i / 3) % 1;
      this.enemyBullet({ x: 570 - k * 190, y: 270 + i * 46, vx: -1, vy: 0, r: 8 * Math.sin(k * Math.PI), isParryOrb: i === 1 });
    }
  }
}

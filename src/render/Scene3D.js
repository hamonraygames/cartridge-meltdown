// The 3D world, filling the window behind the 2D canvas. Read-only, like Renderer.
import * as THREE from "three";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";
import { ShaderPass } from "three/addons/postprocessing/ShaderPass.js";
import { HorizontalBlurShader } from "three/addons/shaders/HorizontalBlurShader.js";
import { VerticalBlurShader } from "three/addons/shaders/VerticalBlurShader.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { StoneAge, STONE_SKY, STONE_FOG } from "./StoneAge.js";
import { GAME_W, GAME_H, SHAPE_TIERS, isEnemyVulnerable, getEdgeAimTilt } from "../config.js";

const FOV = 35;
// Dark toy outline: the back faces, pushed out 2 units along their normals.
const OUTLINE = new THREE.MeshBasicMaterial({ color: "#220a3a", side: THREE.BackSide });
OUTLINE.onBeforeCompile = (shader) => {
  shader.vertexShader = shader.vertexShader.replace("#include <project_vertex>",
    "#include <project_vertex>\nmvPosition.xyz += normalize(normalMatrix * normal) * 2.0;\ngl_Position = projectionMatrix * mvPosition;");
};

// At this distance, 1 world unit on the z=0 plane is exactly 1 game pixel.
const CAM_Z = GAME_H / 2 / Math.tan((FOV * Math.PI) / 360);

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

const GEO = {
  ball: new THREE.SphereGeometry(1, 24, 16),
  box: new THREE.BoxGeometry(1, 1, 1),
  cone: new THREE.ConeGeometry(1, 1, 16),
  rock: new THREE.DodecahedronGeometry(1),
  gem: new THREE.IcosahedronGeometry(1),
  ring: new THREE.TorusGeometry(1, 0.06, 8, 48),
  disc: new THREE.CircleGeometry(1, 24),
  beam: new THREE.CylinderGeometry(1, 1, 1, 12).rotateZ(Math.PI / 2),
  // Keyed by SHAPE_TIERS[].sides
  1: extrude([[1.22, 0], [-0.85, 0.65], [-0.35, 0], [-0.85, -0.65]]),
  3: polygon(3),
  4: polygon(4),
  5: polygon(5),
  6: polygon(6),
  8: polygon(8, 0.47)
};

// Placeholders for enemies that have no Blender model yet.
const ENEMY_LOOKS = {
  mirror_ball: { geo: GEO.gem, color: "#6c84ff" },
  disco_bot: { geo: GEO.box, color: "#7209b7", nose: "#ffe600" },
  santa_chicken: { geo: GEO.ball, color: "#f8f9fa", nose: "#ffb703", hat: true },
  ginger_tank: { geo: GEO[5], color: "#c67d3b", nose: "#ff4d6d" }
};

const BOSS_LOOKS = {
  rex_cluck: { geo: GEO.ball, color: "#f4d35e", eye: "#111111", nose: "#f95738" },
  dj_mirror: { geo: GEO.gem, color: "#4b5eff", eye: "#ff2a85", nose: "#ffe600" },
  mecha_rooster: { geo: GEO.ball, color: "#aab4c2", eye: "#ff2a6d", nose: "#ffb703" },
  perfect_circle: { geo: GEO.ball, color: "#1b0e28", eye: "#ff2a85", nose: "#ffe600" }
};

const library = new Map(); // model name -> template

// Must finish before a Scene3D is created, so nothing is ever invisible.
export async function loadModels() {
  const gltf = await new GLTFLoader().loadAsync(new URL("../../assets/models.glb", import.meta.url).href);
  for (const root of gltf.scene.children) library.set(root.name, root);
}

export class Scene3D {
  constructor(canvas) {
    this.gl = new THREE.WebGLRenderer({ canvas, antialias: true });
    this.gl.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.gl.setSize(GAME_W, GAME_H, false);

    this.gl.shadowMap.enabled = true;
    this.gl.shadowMap.type = THREE.PCFShadowMap;
    this.gl.toneMapping = THREE.NeutralToneMapping;

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(FOV, GAME_W / GAME_H, 10, 5000);

    const pmrem = new THREE.PMREMGenerator(this.gl);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environmentIntensity = 0.35;
    const sun = new THREE.DirectionalLight("#ffe0bd", 2.3);
    sun.position.set(-450, 800, 600);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    Object.assign(sun.shadow.camera, { left: -1100, right: 1100, top: 800, bottom: -800, near: 100, far: 2600 });
    sun.shadow.bias = -0.001;
    const hemi = new THREE.HemisphereLight("#ffd0dc", "#5a2d66", 0.9);
    this.scene.add(sun, hemi);

    // Scenery lives in its own scene so it can be blurred behind the action.
    this.backdrop = new THREE.Scene();
    this.backdrop.environment = this.scene.environment;
    this.backdrop.environmentIntensity = 0.35;
    this.backdrop.add(sun.clone(), hemi.clone());
    this.sun = new THREE.Mesh(GEO.ball, new THREE.MeshBasicMaterial({ color: "#e8946f", fog: false }));
    this.sun.position.set(-300, -122, -950);
    this.sun.scale.set(150, 150, 20);
    this.backdrop.add(this.sun);
    this.fog = new THREE.Fog(STONE_FOG, CAM_Z - 500, CAM_Z + 1300);

    const size = this.gl.getDrawingBufferSize(new THREE.Vector2());
    const target = new THREE.WebGLRenderTarget(size.x, size.y, { samples: 4, type: THREE.HalfFloatType });
    this.composer = new EffectComposer(this.gl, target);
    this.composer.addPass(new RenderPass(this.backdrop, this.camera));
    this.blur = [new ShaderPass(HorizontalBlurShader), new ShaderPass(VerticalBlurShader)];
    for (const pass of this.blur) this.composer.addPass(pass);
    const action = new RenderPass(this.scene, this.camera);
    action.clear = false;
    action.clearDepth = true;
    this.composer.addPass(action);
    this.composer.addPass(new UnrealBloomPass(size, 0.18, 0.35, 1.1));
    this.composer.addPass(new OutputPass());

    this.pool = [];
    this.used = 0;
    this.materials = new Map();
    this.skies = new Map();
    this.models = new Map(); // model name -> { items, used }
    this.variants = new Map();

    this.stoneAge = new StoneAge(this.backdrop, library);
  }

  resize(width, height, scale) {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.gl.setPixelRatio(dpr);
    this.gl.setSize(width, height, false);
    this.composer.setPixelRatio(dpr);
    this.composer.setSize(width, height);
    this.blur[0].uniforms.h.value = 1.3 / width;
    this.blur[1].uniforms.v.value = 1.3 / height;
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
      if (mode === "flash") {
        m.emissive.set("#ffffff");
        m.emissiveIntensity = 0.18;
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
        o.castShadow = true;
        o.userData.base = o.material;
        meshes.push(o);
      });
      // Tiny parts (pupils, highlights) would turn into dark blots.
      for (const mesh of meshes) {
        mesh.geometry.computeBoundingSphere();
        if (mesh.geometry.boundingSphere.radius > 0.3) mesh.add(new THREE.Mesh(mesh.geometry, OUTLINE));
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
        roughness: 0.3,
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
      this.attract(state.attract);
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
    this.composer.render();
  }

  sky(name, stops) {
    if (!this.skies.has(name)) {
      const canvas = document.createElement("canvas");
      canvas.width = 2;
      canvas.height = 256;
      const ctx = canvas.getContext("2d");
      const grad = ctx.createLinearGradient(0, 0, 0, 256);
      stops.forEach((color, i) => grad.addColorStop((i / (stops.length - 1)) * (stops.length > 2 ? 0.75 : 1), color));
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 2, 256);
      const texture = new THREE.CanvasTexture(canvas);
      texture.colorSpace = THREE.SRGBColorSpace;
      this.skies.set(name, texture);
    }
    return this.skies.get(name);
  }

  background(state) {
    const { era, background: bg } = state;
    const stone = era.id === 0;
    this.backdrop.background = stone ? this.sky("stone", STONE_SKY) : this.sky(era.id, [era.bgTop, era.bgBottom]);
    this.backdrop.fog = stone ? this.fog : null;
    this.stoneAge.group.visible = stone;
    this.stoneAge.update(bg.bgScroll);

    this.sun.visible = stone;
    for (const st of stone ? [] : bg.stars) {
      this.put(GEO.ball, "#ffffff", st.x, st.y, -700 + st.v * 3, st.s * 0.7, st.s * 0.7, st.s * 0.7, { glow: 0.3 });
    }

    const wrap = (i, gap, speed) => ((((i * gap - bg.bgScroll * speed) % (GAME_W + 240)) + GAME_W + 240) % (GAME_W + 240)) - 120;
    for (let i = 0; i < (stone ? 0 : 12); i++) {
      if (era.id === 1) {
        const h = 14 + Math.abs(Math.sin(bg.discoPulse * 0.8 + i * 0.65)) * 46;
        this.put(GEO.box, i % 2 ? "#ff2a85" : "#38f9ff", i * 82 + 30, GAME_H - h / 2, -350, 56, h, 56,
          { glow: 0.05, opacity: 0.2 });
      } else if (era.id === 2) {
        this.put(GEO.cone, "#1d5c55", wrap(i, 100, 0.35), GAME_H - 40, -250, 42, 140 + (i % 3) * 30, 42, { glow: 0.08 });
      } else {
        this.put(GEO.box, "#ffe600", wrap(i, 100, 1.4), GAME_H / 2, -450, 2, GAME_H * 1.4, 2,
          { glow: 0.5, opacity: 0.3 });
      }
    }

    for (const sp of state.effects.splatters) {
      const opacity = Math.min(0.1, (sp.life / sp.maxLife) * 0.12);
      this.put(GEO.disc, sp.color, sp.x, sp.y, -60, 30, 30, 1, { glow: 0.05, opacity });
      for (const b of sp.blobs) {
        this.put(GEO.disc, sp.color, sp.x + b.dx, sp.y + b.dy, -59, b.r, b.r, 1, { glow: 0.05, opacity });
      }
    }
  }

  eyes(x, y, z, gap, r, pupil) {
    for (const side of [-1, 1]) {
      this.put(GEO.ball, "#ffffff", x + side * gap, y, z, r);
      this.put(GEO.ball, pupil, x + side * gap - r * 0.25, y, z + r * 0.8, r * 0.5);
    }
  }

  enemy(e) {
    const x = e.x + e.knockX;
    const squash = e.squash > 0 ? e.squash * 0.22 : 0;
    const flash = e.hitFlash > 0;
    const ghost = !isEnemyVulnerable(e);
    const mode = flash ? "flash" : ghost ? "ghost" : "";

    if (e.isBloater) {
      const wob = Math.sin(e.phase * 5) * 0.12;
      this.model("bloater", x, e.y, 0, e.r * 1.05,
        { sx: 1 + wob, sy: 1 - wob, yaw: -0.15, mode, tint: e.juiceColor, blink: e.phase });
      return;
    }
    if (e.archetype === "clay_dodo" || e.archetype === "ptero") {
      // Mirrored to face the player while still looking at the camera.
      const item = this.model(e.archetype, x, e.y, 0, e.r * 1.2, {
        sx: -(1 - squash), sy: 1 + squash, yaw: 0.3, mode, blink: e.phase,
        rot: Math.sin(e.phase * 2) * 0.08
      });
      for (const [i, wing] of (item ? item.wings : []).entries()) {
        if (e.archetype === "ptero") wing.scale.y = 0.2 + Math.sin(e.phase * 5) * 0.9;
        else wing.rotation.z = Math.sin(e.phase * 7 + i) * 0.45;
      }
    } else {
      const look = ENEMY_LOOKS[e.archetype] || ENEMY_LOOKS.ginger_tank;
      const r = look.geo === GEO.box ? e.r * 1.5 : e.r;
      const opacity = ghost ? 0.5 : 1;
      this.put(look.geo, flash ? "#ffffff" : look.color, x, e.y, 0, r * (1 - squash), r * (1 + squash), r * 0.9,
        { spin: Math.sin(e.phase * 2) * 0.35, glow: flash ? 1 : 0.15, opacity });
      if (look.nose) {
        this.put(GEO.cone, look.nose, x - e.r * 1.1, e.y + 3, 4, 5, 13, 5, { rot: -Math.PI / 2, opacity });
      }
      if (look.hat) {
        this.put(GEO.cone, "#e63946", x + 2, e.y - e.r - 5, 0, 9, 17, 9, { rot: 0.2, opacity });
        this.put(GEO.ball, "#ffffff", x + 4, e.y - e.r - 14, 0, 4, 4, 4, { opacity });
      }
      this.eyes(x - 3, e.y - 4, e.r * 0.85, 6, 4.5, "#111111");
    }
    if (e.isWheelCore) {
      this.put(GEO.ring, "#ffe047", x, e.y, 0, e.r + 8, e.r + 8, e.r + 8, { rot: this.time, glow: 0.8 });
    }
  }

  boss(boss) {
    const x = boss.x + boss.jitterX;
    const y = boss.y + boss.jitterY;
    const look = BOSS_LOOKS[boss.bossType];
    const squash = boss.squash > 0 ? boss.squash * 0.1 : 0;
    const flash = boss.hitFlash > 0;
    const r = boss.r;
    // Stand-in until Rex-Cluck gets its own model.
    const isRex = boss.bossType === "rex_cluck";

    for (const w of boss.wings || []) {
      const wx = x + w.dx;
      const wy = y + w.dy;
      if (w.destroyed) {
        this.put(GEO.rock, "#594e6e", wx, wy, 0, 10);
        continue;
      }
      this.put(GEO.box, "#adb5bd", x + (w.dx + 10) * 0.7, y + w.dy * 0.6, -10, 8, Math.abs(w.dy) * 0.8, 8);
      this.put(GEO[4], flash || w.hitFlash > 0 ? "#ffffff" : "#6c4a9c", wx, wy, 0, w.r, w.r, w.r * 0.8,
        { rot: boss.phase * (w.id === "top" ? 2.2 : -2.2), glow: w.hitFlash > 0 ? 1 : 0.2 });
      this.put(GEO.ball, "#ffe600", wx, wy, w.r * 0.5, 6, 6, 6, { glow: 1 });
    }

    if (isRex) {
      this.model("clay_dodo", x, y, -10, r * 1.15,
        { sx: -(1 - squash), sy: 1 + squash, yaw: 0.3, mode: flash ? "flash" : "" });
    } else {
    this.put(look.geo, flash ? "#ffffff" : look.color, x, y, -10, r * (1 - squash), r * (1 + squash), r * 0.85,
      { spin: Math.sin(boss.phase) * 0.3, glow: flash ? 0.35 : 0.1 });
    this.eyes(x - 8, y - 14, r * 0.75, 18, 12, boss.phaseBroken ? "#ff2a6d" : look.eye);
    this.put(GEO.cone, look.nose, x - r - 6, y + 8, 10, 18, 38, 18, { rot: -Math.PI / 2 });
    if (!boss.phaseBroken) {
      this.put(GEO.cone, "#e63946", x + 4, y - r - 8, 0, 26, 40, 26, { rot: 0.15 });
      this.put(GEO.ball, "#ffffff", x + 8, y - r - 30, 0, 9);
    }
    }

    if (!boss.dying) {
      const color = boss.beat === "SHOWTIME" ? "#4ef2ff" : boss.beat === "ATTACK" ? "#ff2a85" : "#ffe600";
      const pulse = r + 14 + Math.sin(boss.phase * 8) * 4;
      this.put(boss.beat === "SHOWTIME" ? GEO[6] : GEO.ring, color, x, y, -30, pulse, pulse,
        boss.beat === "SHOWTIME" ? 4 : pulse,
        { rot: boss.phase * 1.5, glow: 0.9, opacity: boss.beat === "SHOWTIME" ? 0.25 : 0.8 });
    }
  }

  enemyBullet(b) {
    const white = b.hitFlash > 0;
    // Dark rim so bullets stay readable on any background.
    this.put(GEO.disc, "#220a3a", b.x, b.y, 16, b.r + 6, b.r + 6, 1, { glow: 0 });
    const ang = Math.atan2(b.vy, b.vx);
    if (b.isSeeker) {
      this.put(GEO[3], white ? "#ffffff" : "#ff6b00", b.x, b.y, 20, b.r + 4, b.r + 4, b.r, { rot: ang, glow: 0.9 });
    } else if (b.isClusterBomb) {
      const r = b.r * (1 + Math.sin(this.time * 30) * 0.12);
      this.put(GEO.gem, white ? "#ffffff" : "#ff4d00", b.x, b.y, 20, r, r, r, { rot: this.time * 3, glow: 0.8 });
    } else if (b.isParryOrb) {
      this.put(GEO.gem, "#ffe600", b.x, b.y, 20, b.r + 2, b.r + 2, b.r + 2, { rot: this.time * 6, glow: 1 });
      this.put(GEO.ring, "#38f9ff", b.x, b.y, 20, b.r + 7, b.r + 7, b.r + 7, { glow: 1 });
    } else {
      const color = b.isRicochet ? "#e000ff" : "#ff0f4f";
      this.put(GEO.ball, color, b.x, b.y, 20, b.r + 2, b.r + 2, b.r + 2, { glow: 0.8 });
      this.put(GEO.ball, "#ffffff", b.x, b.y, 20 + b.r + 2, b.r * 0.55, b.r * 0.55, 1, { glow: 1 });
    }
  }

  playerBullet(b) {
    const ang = Math.atan2(b.vy, b.vx);
    if (b.kind === "auto") {
      this.put(GEO.beam, b.color, b.x, b.y, 10, 20, 2, 2, { rot: ang, glow: 0.9, opacity: 0.6 });
      return;
    }
    const long = b.kind === "lance" || b.kind === "parry" ? 16 : 11;
    this.put(GEO[1], b.color, b.x, b.y, 10, long, b.r * 1.1, b.r, { rot: ang, glow: 1 });
    this.put(GEO.ball, "#ffffff", b.x, b.y, 14, b.r * 0.4, b.r * 0.4, b.r * 0.4, { glow: 1 });
  }

  player(state) {
    const p = state.player;
    const { sides, color } = SHAPE_TIERS[p.tier];
    const geo = GEO[sides];
    const px = p.x - p.recoilX;
    const aim = getEdgeAimTilt(p);
    // GEO y points up while game y points down, hence the negated rot.
    const rot = aim * 0.65 + p.dir * 0.14;
    const r = p.visualR;

    for (let i = 0; i < p.trail.length; i++) {
      const tr = p.trail[i];
      const k = (i + 1) / p.trail.length;
      this.put(geo, p.trailFlashTimer > 0 ? "#ffffff" : color, tr.x, tr.y, -15, r * 0.88 * k, r * 0.88 * k, 4,
        { rot: tr.dir * 0.22, glow: 0.6, opacity: k * 0.35 });
    }

    if (p.invuln > 0 && Math.floor(p.invuln * 18) % 2 === 0) return;

    const flame = p.heatPips >= 5 ? "#00f0ff" : p.overdriveTimer > 0 || p.flipAnim > 0.3 ? "#ffe047" : "#4ef2ff";
    const length = 16 + p.flipAnim * 18 + p.exhaustJit;
    this.put(GEO.cone, flame, px - 14 - length / 2, p.y, 0, 7, length, 7, { rot: -Math.PI / 2, glow: 1.4 });

    if (p.muzzleFlash > 0) {
      this.put(GEO[3], p.heatPips >= 5 ? "#00f0ff" : "#ffe047", px + 30, p.y, 0,
        18 * p.muzzleFlash, 14 * p.muzzleFlash, 6, { rot: aim, glow: 1.5 });
    }

    const pop = 1 + p.flipAnim * 0.14;
    this.model(`hero_${sides}`, px, p.y, 5, r * 1.12, {
      sx: pop * p.squashX, sy: pop * p.squashY, rot,
      yaw: 0.2 + p.flipAnim * Math.PI * 2, pitch: p.dir * 0.2,
      mode: state.feedback.rgbGlitchTimer > 0 ? "flash" : ""
    });

    if (p.hasBubble) {
      const br = (r + 14) * (1 + Math.sin(this.time * 12) * 0.05);
      this.put(GEO.ball, "#38f9ff", px, p.y, 5, br, br, br, { glow: 0.5, opacity: 0.2 });
    }
    if (p.tier === 0 || p.overdriveTimer > 0) {
      const ring = r + (p.tier === 0 ? 8 : 11);
      this.put(GEO.ring, p.tier === 0 ? "#ff3b6b" : "#ffe047", px, p.y, 5, ring, ring, ring, { glow: 1 });
    }
  }

  laserBar(x, y, width, thickness) {
    this.put(GEO.beam, "#ffffff", x, y, -30, width, thickness * 0.2, thickness * 0.2, { glow: 1.2 });
    this.put(GEO.beam, "#ff2a85", x, y, -30, width, thickness * 0.5, thickness * 0.5, { glow: 1, opacity: 0.6 });
  }

  hazards({ hazards, player }) {
    for (const l of hazards.lasers) {
      if (l.telegraph > 0) {
        const r = 6 + Math.max(0, Math.min(1, 1 - l.telegraph / l.maxTelegraph)) * 9;
        this.put(GEO.gem, "#ff2a85", GAME_W - 14, l.y, 0, r, r, r, { rot: this.time * 5, glow: 1 });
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
      this.put(GEO[3], s.color, s.x, s.y, 25, s.size, s.size, s.size * 0.6,
        { rot: s.rot, tilt: s.rot * 1.7, glow: 0.4, opacity: s.life / s.maxLife });
    }
    for (const part of fx.particles) {
      const k = Math.max(0.01, part.life / part.maxLife);
      const size = part.size * (0.4 + k * 0.6);
      this.put(GEO.box, part.color, part.x, part.y, 30, size, size, size, { rot: k * 4, tilt: k * 3, glow: 1 });
    }
  }

  attract(attract) {
    for (const sp of attract.splats) {
      this.put(GEO.disc, sp.color, sp.x, sp.y, -60, 34, 34, 1,
        { glow: 0.4, opacity: Math.min(0.4, (sp.life / sp.maxLife) * 0.45) });
    }
    for (const b of attract.bullets) {
      this.put(GEO[1], "#ffe047", b.x, b.y, 10, 11, 5, 5, { rot: Math.atan2(b.vy, b.vx), glow: 1 });
    }
    for (const d of attract.dodos) {
      this.enemy({
        x: d.x, y: d.y, knockX: 0, squash: 0, hitFlash: 0, phase: d.phase, r: d.isBloater ? 22 : 16,
        isBloater: d.isBloater, juiceColor: d.color, archetype: "clay_dodo", stage: "HOLD"
      });
    }
    this.model("hero_6", 165, attract.shipY, 20, 34,
      { sx: attract.squashX, sy: attract.squashY, rot: attract.shipDir * 0.18, yaw: 0.25 + Math.sin(this.time * 2) * 0.2 });
    for (const sp of attract.sparks) {
      this.put(GEO.box, sp.color, sp.x, sp.y, 20, 5, 5, 5, { glow: 1, opacity: sp.life / 0.45 });
    }
  }
}

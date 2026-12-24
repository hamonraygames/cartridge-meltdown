# blender -b -P assets/build_models.py  ->  assets/models.glb
# Add "-- preview.png" to also render a contact sheet.
# Blender is Z-up: models face +X, and -Y is toward the game camera.
import bpy, bmesh, math, os, sys
from mathutils import Vector, noise

bpy.ops.wm.read_factory_settings(use_empty=True)
MATERIALS = {}


def mat(color, rough=0.72, glow=0.0, name=None):
    key = name or f"{color}_{rough}_{glow}"
    if key not in MATERIALS:
        m = bpy.data.materials.new(key)
        m.use_nodes = True
        rgb = [int(color[i:i + 2], 16) / 255 for i in (1, 3, 5)]
        lin = [c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4 for c in rgb]
        b = m.node_tree.nodes["Principled BSDF"]
        b.inputs["Base Color"].default_value = (*lin, 1)
        b.inputs["Roughness"].default_value = rough
        if glow:
            b.inputs["Emission Color"].default_value = (*lin, 1)
            b.inputs["Emission Strength"].default_value = glow
        MATERIALS[key] = m
    return MATERIALS[key]


def empty(name, parent=None, loc=(0, 0, 0)):
    o = bpy.data.objects.new(name, None)
    bpy.context.collection.objects.link(o)
    o.parent = parent
    o.location = loc
    return o


def obj(bm, parent, material, loc=(0, 0, 0), rot=(0, 0, 0), name="part"):
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    me.materials.append(material)
    for p in me.polygons:
        p.use_smooth = True
    o = bpy.data.objects.new(name, me)
    bpy.context.collection.objects.link(o)
    o.parent = parent
    o.location = loc
    o.rotation_euler = rot
    return o


def lumpy(bm, amount, scale=1.7):
    """Hand-pressed clay: push vertices along their normals by smooth noise."""
    bm.normal_update()
    for v in bm.verts:
        v.co += v.normal * noise.noise(v.co * scale) * amount


def ball(parent, material, loc, size, lump=0.0, rot=(0, 0, 0), sub=3):
    bm = bmesh.new()
    bmesh.ops.create_icosphere(bm, subdivisions=sub, radius=1)
    bmesh.ops.scale(bm, vec=Vector(size), verts=bm.verts)
    if lump:
        lumpy(bm, lump)
    return obj(bm, parent, material, loc, rot)


def tube(parent, material, points, radii, sides=10, lump=0.0, caps=True):
    """A soft tapered tube through the points, capped with balls."""
    bm = bmesh.new()
    pts = [Vector(p) for p in points]
    rings = []
    for i, p in enumerate(pts):
        d = (pts[min(i + 1, len(pts) - 1)] - pts[max(i - 1, 0)]).normalized()
        a = d.orthogonal().normalized()
        b = d.cross(a)
        rings.append([bm.verts.new(p + (a * math.cos(t) + b * math.sin(t)) * radii[i])
                      for t in (k / sides * math.tau for k in range(sides))])
    for r0, r1 in zip(rings, rings[1:]):
        for k in range(sides):
            bm.faces.new((r0[k], r0[(k + 1) % sides], r1[(k + 1) % sides], r1[k]))
    bm.faces.new(rings[0][::-1])
    bm.faces.new(rings[-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    if lump:
        lumpy(bm, lump)
    o = obj(bm, parent, material)
    for p, r in ((pts[0], radii[0]), (pts[-1], radii[-1])) if caps else ():
        ball(parent, material, p, (r, r, r), sub=2)
    return o


def plate(parent, material, outline, thick, loc=(0, 0, 0), name="part"):
    """A rounded slab from an (x, z) outline, facing the camera."""
    bm = bmesh.new()
    face = bm.faces.new([bm.verts.new((x, -thick / 2, z)) for x, z in outline])
    top = bmesh.ops.extrude_face_region(bm, geom=[face])["geom"]
    bmesh.ops.translate(bm, vec=(0, thick, 0), verts=[g for g in top if isinstance(g, bmesh.types.BMVert)])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    o = obj(bm, parent, material, loc, name=name)
    bev = o.modifiers.new("bevel", "BEVEL")
    bev.width, bev.segments, bev.limit_method = thick * 0.32, 4, "ANGLE"
    return o


def eye(parent, loc, r, look=(0.35, 0, 0)):
    """An eye on a camera-facing surface; `look` moves the pupil."""
    x, y, z = loc
    ball(parent, mat("#fffdf6", 0.3), loc, (r, r * 0.6, r * 1.12))
    px, pz = x + look[0] * r, z + look[2] * r
    ball(parent, mat("#1d1330", 0.2), (px, y - r * 0.48, pz), (r * 0.55, r * 0.3, r * 0.62), sub=2)
    ball(parent, mat("#ffffff", 0.2, 0.6), (px + r * 0.18, y - r * 0.76, pz + r * 0.24),
         (r * 0.17, r * 0.1, r * 0.17), sub=1)


def brow(parent, x, y, z, w, tilt):
    tube(parent, mat("#2b1a3a"), [(x - w, y, z - tilt), (x, y - 0.03, z + 0.04), (x + w, y, z + tilt)],
         [0.045, 0.065, 0.045], 8)


def star(n, inner, r=1.0):
    return [((r if i % 2 == 0 else r * inner) * math.cos(i / (2 * n) * math.tau),
             (r if i % 2 == 0 else r * inner) * math.sin(i / (2 * n) * math.tau)) for i in range(2 * n)]


# ---------------------------------------------------------------- heroes
HEROES = {
    1: ("#ff5c77", [(1.3, 0), (-0.9, 0.85), (-0.4, 0), (-0.9, -0.85)]),
    3: ("#3fd8f5", [(1.3, 0), (-0.75, 1.1), (-0.75, -1.1)]),
    4: ("#4fe88a", [(1.0, 0), (0, 1.1), (-1.0, 0), (0, -1.1)]),
    5: ("#ffcf3f", [(1.12 * math.cos(i / 5 * math.tau), 1.12 * math.sin(i / 5 * math.tau)) for i in range(5)]),
    6: ("#a96cff", [(1.1 * math.cos(i / 6 * math.tau), 1.1 * math.sin(i / 6 * math.tau)) for i in range(6)]),
    8: ("#f6f2ff", star(8, 0.7, 1.28)),
}
for sides, (color, outline) in HEROES.items():
    root = empty(f"hero_{sides}")
    plate(root, mat(color, 0.55), outline, 0.85)
    eyes = empty(f"hero_{sides}__eyes", root, (0.14, -0.45, 0.12))
    small = sides == 1
    r = 0.2 if small else 0.25
    for side in (-1, 1):
        eye(eyes, (side * r * 1.15, 0, 0), r)
        brow(root, 0.14 + side * r * 1.15, -0.56, 0.12 + r * 1.45, r * 0.7, -side * 0.06)
    if small:  # the last corner is worried
        ball(root, mat("#3a0f28"), (0.16, -0.45, -0.24), (0.09, 0.05, 0.11))
    else:  # open grin
        half = [(0.16 + 0.27 * math.cos(a), -0.2 + 0.22 * math.sin(a))
                for a in (math.pi + i / 10 * math.pi for i in range(11))]
        plate(root, mat("#3a0f28"), half, 0.12, (0, -0.42, 0))
        ball(root, mat("#ff7a9c"), (0.16, -0.48, -0.34), (0.12, 0.04, 0.06), sub=2)


# ---------------------------------------------------------------- enemies
def beak(parent, base, length, r, color="#ff9a2e"):
    x, y, z = base
    tube(parent, mat(color, 0.5), [(x, y, z + r * 0.25), (x + length * 0.6, y, z + r * 0.15), (x + length, y, z - r * 0.35)],
         [r, r * 0.62, r * 0.14], 12)
    tube(parent, mat("#e2711d", 0.55), [(x, y, z - r * 0.5), (x + length * 0.55, y, z - r * 0.55)],
         [r * 0.55, r * 0.2], 10)


def wing(name, root, pivot, outline, color, thick=0.14):
    w = empty(name, root, pivot)
    plate(w, mat(color, 0.65), outline, thick)
    return w


dodo = empty("clay_dodo")
teal, cream = "#2fb8ac", "#ffe9c2"
ball(dodo, mat(teal), (-0.08, 0, -0.08), (0.92, 0.78, 0.82), 0.06, sub=4)
ball(dodo, mat(cream), (0.08, -0.2, -0.28), (0.66, 0.62, 0.54), 0.03)
ball(dodo, mat(teal), (0.42, 0, 0.42), (0.56, 0.52, 0.54), 0.04)
beak(dodo, (0.82, -0.1, 0.34), 0.72, 0.27)
eyes = empty("clay_dodo__eyes", dodo, (0.5, -0.5, 0.54))
for dx, r in ((-0.16, 0.2), (0.24, 0.17)):
    eye(eyes, (dx, 0.02, 0), r)
    brow(dodo, 0.5 + dx, -0.64, 0.8, r * 0.8, -0.09 if dx < 0 else 0.09)
for dx, h in ((0.2, 1.3), (0.38, 1.42), (0.56, 1.24)):
    tube(dodo, mat("#ff6b6b"), [(0.4, 0, 0.88), (dx - 0.1, 0, h)], [0.05, 0.1], 8)
tube(dodo, mat("#ff6b6b"), [(-0.85, 0, 0.1), (-1.2, 0, 0.35), (-1.28, 0, 0.6)], [0.2, 0.13, 0.08])
for y in (-0.3, 0.3):
    tube(dodo, mat("#ff9a2e"), [(-0.1, y, -0.75), (-0.05, y, -1.08), (0.25, y, -1.1)], [0.1, 0.09, 0.08], 8)
for name, y in (("clay_dodo__wingL", -0.74), ("clay_dodo__wingR", 0.74)):
    wing(name, dodo, (-0.1, y, 0), [(0.3, 0.1), (-0.15, 0.3), (-0.75, 0.22), (-0.6, -0.02), (-0.82, -0.2),
                                    (-0.35, -0.32), (0.18, -0.2)], "#1f8f8a", 0.2)

ptero = empty("ptero")
coral, plum = "#ff6f59", "#8a3ffc"
ball(ptero, mat(coral), (-0.15, 0, -0.1), (0.72, 0.5, 0.52), 0.05, sub=4)
ball(ptero, mat("#ffd3a8"), (-0.05, -0.16, -0.24), (0.5, 0.42, 0.32), 0.02)
ball(ptero, mat(coral), (0.55, 0, 0.26), (0.46, 0.42, 0.42), 0.03)
beak(ptero, (0.86, -0.08, 0.2), 0.95, 0.2)
tube(ptero, mat(plum), [(0.42, 0, 0.55), (0.0, 0, 0.9), (-0.55, 0, 1.0)], [0.2, 0.14, 0.04])
eyes = empty("ptero__eyes", ptero, (0.62, -0.4, 0.36))
for dx, r in ((-0.13, 0.17), (0.2, 0.14)):
    eye(eyes, (dx, 0.02, 0), r)
    brow(ptero, 0.62 + dx, -0.52, 0.58, r * 0.85, -0.1 if dx < 0 else 0.1)
tube(ptero, mat(coral), [(-0.8, 0, -0.1), (-1.25, 0, -0.2), (-1.55, 0, -0.05)], [0.16, 0.08, 0.04])
for name, y in (("ptero__wingL", -0.46), ("ptero__wingR", 0.46)):
    w = wing(name, ptero, (-0.1, y, 0.05), [(0.35, 0), (0.1, 0.75), (-0.35, 1.35), (-0.45, 0.8), (-0.85, 0.85),
                                            (-0.7, 0.4), (-1.05, 0.25), (-0.4, -0.05)], plum, 0.1)
    tube(w, mat(coral), [(0.32, 0, 0), (0.1, 0, 0.72), (-0.34, 0, 1.33)], [0.11, 0.08, 0.04], 8)

bloat = empty("bloater")
skin = mat("#72ff47", 0.25, 0.12, name="tint")
ball(bloat, skin, (0, 0, 0), (1.0, 0.9, 0.96), 0.09, sub=4)
for p, r in (((-0.55, -0.2, 0.72), 0.22), ((0.72, -0.1, 0.55), 0.16), ((-0.85, -0.25, -0.35), 0.18)):
    ball(bloat, skin, p, (r, r, r), 0.02, sub=2)
ball(bloat, mat("#ffffff", 0.2, 0.3), (-0.45, -0.72, 0.45), (0.2, 0.08, 0.12), rot=(0, -0.6, 0), sub=2)
eyes = empty("bloater__eyes", bloat, (0.05, -0.84, 0.12))
for side in (-1, 1):
    eye(eyes, (side * 0.3, 0, 0), 0.21, (-side * 0.25, 0, 0.1))
ball(bloat, mat("#3a0f28"), (0.05, -0.86, -0.34), (0.2, 0.08, 0.14))
tube(bloat, mat("#5b3a1e"), [(0, 0, 0.9), (0.08, 0, 1.18), (0.26, 0, 1.3)], [0.08, 0.07, 0.05], 8)
ball(bloat, mat("#3fbf4a"), (-0.22, 0, 1.12), (0.3, 0.12, 0.13), rot=(0, 0.35, 0), sub=2)

# ---------------------------------------------------------------- Stone Age props (base at z=0)
mesa = empty("mesa")
for i, (r, h, color) in enumerate(((1.0, 0.45, "#a9486a"), (0.86, 0.4, "#c96a5f"), (0.92, 0.3, "#8f3d68"),
                                   (0.7, 0.45, "#d98460"), (0.78, 0.2, "#f0a96b"))):
    z = sum((0.45, 0.4, 0.3, 0.45, 0.2)[:i])
    tube(mesa, mat(color, 0.85), [(0, 0, z + 0.08), (0, 0, z + h - 0.02)], [r, r * 0.93], 18, lump=0.09, caps=False)

volcano = empty("volcano")
tube(volcano, mat("#6d2f66", 0.85), [(0, 0, 0), (0, 0, 0.8), (0, 0, 1.6)], [1.6, 0.85, 0.42], 24, lump=0.1, caps=False)
ball(volcano, mat("#ffb12e", 0.4, 2.0), (0, 0, 1.92), (0.36, 0.36, 0.16), 0.05)
for x, z in ((-0.2, 0.9), (0.14, 1.25), (0.3, 0.6)):
    tube(volcano, mat("#ff6a2b", 0.4, 1.2), [(0, -0.4, 1.9), (x, -0.62 - (1.9 - z) * 0.4, z)], [0.09, 0.05], 8)

rock = empty("rock")
ball(rock, mat("#b0607a", 0.85), (0, 0, 0.45), (1.0, 0.8, 0.6), 0.2, sub=3)
ball(rock, mat("#d0807a", 0.85), (0.85, -0.2, 0.22), (0.45, 0.4, 0.32), 0.12, sub=3)

palm = empty("palm")
trunk = [(0, 0, 0), (0.1, 0, 0.55), (0.26, 0, 1.05), (0.48, 0, 1.5)]
tube(palm, mat("#8a4b32", 0.85), trunk, [0.17, 0.14, 0.12, 0.09], 10, lump=0.04)
for i in range(7):
    a = i / 7 * math.tau
    tip = Vector((0.48 + math.cos(a) * 0.95, math.sin(a) * 0.6, 1.32 + (i % 2) * 0.22))
    mid = Vector((0.48 + math.cos(a) * 0.5, math.sin(a) * 0.32, 1.82))
    tube(palm, mat("#2fbf71" if i % 2 else "#19995f"), [trunk[-1], mid, tip], [0.05, 0.16, 0.02], 8)
for dx in (-0.1, 0.12):
    ball(palm, mat("#6b3420"), (0.48 + dx, -0.1, 1.38), (0.13, 0.13, 0.13), sub=2)

fern = empty("fern")
for i in range(6):
    a = (i - 2.5) * 0.45
    tube(fern, mat("#2fbf71" if i % 2 else "#178a5a"),
         [(0, 0, 0), (math.sin(a) * 0.45, -0.1, 0.55), (math.sin(a) * 0.95, -0.15, 0.55 + math.cos(a) * 0.3)],
         [0.05, 0.13, 0.02], 8)

cloud = empty("cloud")
for x, z, r in ((-0.9, 0, 0.45), (-0.3, 0.18, 0.66), (0.42, 0.08, 0.56), (0.98, -0.04, 0.36), (0.1, -0.12, 0.6)):
    ball(cloud, mat("#ffc9b5", 0.95, 0.18), (x, 0, z), (r, r * 0.6, r * 0.8), 0.04)

bone = empty("bone")
tube(bone, mat("#ffe9cf"), [(-0.7, 0, 0.14), (0.7, 0, 0.14)], [0.13, 0.13], 10)
for x in (-0.76, 0.76):
    for z in (0.02, 0.28):
        ball(bone, mat("#ffe9cf"), (x, 0, z), (0.18, 0.18, 0.17), sub=2)

# ---------------------------------------------------------------- export
out = os.path.join(os.path.dirname(os.path.abspath(__file__)), "models.glb")
bpy.ops.export_scene.gltf(filepath=out, export_apply=True, export_yup=True)
print("wrote", out, os.path.getsize(out) // 1024, "KB")

if "--" in sys.argv:
    scene = bpy.context.scene
    roots = [o for o in scene.collection.objects if not o.parent]
    for i, o in enumerate(roots):
        o.location = ((i % 5) * 4.0, 0, -(i // 5) * 3.6)
    cam = bpy.data.objects.new("cam", bpy.data.cameras.new("cam"))
    scene.collection.objects.link(cam)
    cam.data.type, cam.data.ortho_scale = "ORTHO", 21
    cam.location, cam.rotation_euler = (8, -30, -4.4), (math.pi / 2, 0, 0)
    sun = bpy.data.objects.new("sun", bpy.data.lights.new("sun", "SUN"))
    sun.data.energy, sun.rotation_euler = 3.0, (math.radians(50), 0, math.radians(-30))
    scene.collection.objects.link(sun)
    scene.world = bpy.data.worlds.new("w")
    scene.world.use_nodes = True
    bg = scene.world.node_tree.nodes["Background"]
    bg.inputs["Color"].default_value = (0.22, 0.16, 0.3, 1)
    scene.camera = cam
    scene.render.engine = "BLENDER_EEVEE"
    scene.view_settings.view_transform = "Standard"
    scene.render.resolution_x, scene.render.resolution_y = 1500, 1100
    scene.render.filepath = sys.argv[sys.argv.index("--") + 1]
    bpy.ops.render.render(write_still=True)

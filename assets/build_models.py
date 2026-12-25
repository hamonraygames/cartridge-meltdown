# blender -b -P assets/build_models.py  ->  assets/models.glb and assets/icons/*.png
# Add "-- preview.png" to also render a contact sheet.
# Blender is Z-up: models face +X, and -Y is toward the game camera.
import bpy, bmesh, math, os, random, sys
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


def fuse(parent, material, blobs, voxel=0.055):
    """Melt (centre, size) blobs into one smooth body."""
    bm = bmesh.new()
    for loc, size in blobs:
        made = bmesh.ops.create_icosphere(bm, subdivisions=3, radius=1)["verts"]
        bmesh.ops.scale(bm, vec=Vector(size), verts=made)
        bmesh.ops.translate(bm, vec=Vector(loc), verts=made)
    o = obj(bm, parent, material)
    remesh = o.modifiers.new("remesh", "REMESH")
    remesh.mode, remesh.voxel_size, remesh.use_smooth_shade = "VOXEL", voxel, True
    soften = o.modifiers.new("smooth", "SMOOTH")
    soften.factor, soften.iterations = 0.8, 6
    o.modifiers.new("decimate", "DECIMATE").ratio = 0.22
    return o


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


def glow(color):
    """Unlit in the game (see merge() in Scene3D.js)."""
    return mat(color, 0.4, 1.0, name=f"glow_{color}")


def ring(parent, material, loc, r, thick, rot=(0, 0, 0), squash=1.0, arc=1.0):
    n = 40
    pts = [(math.cos(i / n * math.tau * arc) * r, 0, math.sin(i / n * math.tau * arc) * r * squash)
           for i in range(n + 1)]
    o = tube(parent, material, pts, [thick] * (n + 1), 10, caps=arc < 1)
    o.location, o.rotation_euler = loc, rot
    return o


def slab(parent, material, w, h, thick, loc=(0, 0, 0)):
    """Rounded box: w along x, h along z."""
    return plate(parent, material, [(w / 2, h / 2), (-w / 2, h / 2), (-w / 2, -h / 2), (w / 2, -h / 2)], thick, loc)


def disc(parent, material, r, thick, loc=(0, 0, 0)):
    return plate(parent, material, [(math.cos(i / 28 * math.tau) * r, math.sin(i / 28 * math.tau) * r)
                                    for i in range(28)], thick, loc)


def mirror_tiles(parent, colors, r, loc=(0, 0, 0), seg=18, rings=11):
    """Flat mirror tiles over a dark ball."""
    ball(parent, mat("#2a2350", 0.4), loc, (r * 0.975,) * 3, sub=4)
    rnd = random.Random(7)
    picks = None
    for ci, color in enumerate(colors):
        bm = bmesh.new()
        bmesh.ops.create_uvsphere(bm, u_segments=seg, v_segments=rings, radius=r)
        bm.faces.ensure_lookup_table()
        faces = list(bm.faces)
        if picks is None:
            picks = [rnd.randrange(len(colors)) for _ in faces]
        keep = {f for f, k in zip(faces, picks) if k == ci}
        rims = bmesh.ops.inset_individual(bm, faces=list(keep), thickness=r * 0.018)["faces"]
        bmesh.ops.delete(bm, geom=[f for f in bm.faces if f not in keep], context="FACES")
        o = obj(bm, parent, mat(color, 0.25), loc)
        for poly in o.data.polygons:
            poly.use_smooth = False


def santa_hat(parent, x, z, size, lean=-0.35):
    red, white = mat("#e8323c", 0.6), mat("#fffaf0", 0.8)
    tube(parent, red, [(x, 0, z), (x + lean * 0.35 * size, 0, z + 0.5 * size), (x + lean * 1.1 * size, 0, z + 0.85 * size),
                       (x + lean * 2.0 * size, 0, z + 0.7 * size)], [0.48 * size, 0.34 * size, 0.18 * size, 0.07 * size], 16)
    ring(parent, white, (x, 0, z), 0.46 * size, 0.13 * size, rot=(math.pi / 2, 0, 0))
    ball(parent, white, (x + lean * 2.1 * size, 0, z + 0.66 * size), (0.17 * size,) * 3, 0.02)


def star(n, inner, r=1.0):
    return [((r if i % 2 == 0 else r * inner) * math.cos(i / (2 * n) * math.tau),
             (r if i % 2 == 0 else r * inner) * math.sin(i / (2 * n) * math.tau)) for i in range(2 * n)]


# ---------------------------------------------------------------- heroes
HEROES = {
    1: ("#ff5c77", "#ff9bae", [(1.35, 0), (-0.9, 0.9), (-0.45, 0), (-0.9, -0.9)]),
    3: ("#22c3ee", "#8fe6ff", [(1.4, 0), (-0.8, 1.15), (-0.8, -1.15)]),
    4: ("#2fce6b", "#93efb4", [(1.05, 0), (0, 1.15), (-1.05, 0), (0, -1.15)]),
    5: ("#ffbe1a", "#ffe07e", [(1.15 * math.cos(i / 5 * math.tau), 1.15 * math.sin(i / 5 * math.tau)) for i in range(5)]),
    6: ("#9457f5", "#c6a2ff", [(1.12 * math.cos(i / 6 * math.tau), 1.12 * math.sin(i / 6 * math.tau)) for i in range(6)]),
    8: ("#e9e2ff", "#ffffff", star(8, 0.72, 1.3)),
}
for sides, (color, light, outline) in HEROES.items():
    root = empty(f"hero_{sides}")
    plate(root, mat(color, 0.5), outline, 1.0)
    # raised lighter face, so the body reads as a moulded toy
    plate(root, mat(light, 0.5), [(x * 0.68 + 0.04, z * 0.68) for x, z in outline], 0.3, (0, -0.44, 0))
    # jet nozzle at the back
    tube(root, mat("#3b2a63", 0.4), [(-0.62, 0, 0), (-1.12, 0, 0)], [0.24, 0.3], 14, caps=False)
    ball(root, mat("#ffb12e", 0.3, 1.0), (-1.1, 0, 0), (0.08, 0.22, 0.22), sub=2)
    eyes = empty(f"hero_{sides}__eyes", root, (0.16, -0.62, 0.12))
    small = sides == 1
    r = 0.21 if small else 0.27
    for side in (-1, 1):
        eye(eyes, (side * r * 1.12, 0, 0), r)
        brow(root, 0.16 + side * r * 1.12, -0.74, 0.12 + r * 1.45, r * 0.72, -side * (-0.09 if small else 0.07))
    if small:  # the last corner is worried
        ball(root, mat("#3a0f28"), (0.18, -0.64, -0.26), (0.09, 0.05, 0.11))
    else:  # open grin
        half = [(0.18 + 0.29 * math.cos(a), -0.2 + 0.24 * math.sin(a))
                for a in (math.pi + i / 10 * math.pi for i in range(11))]
        plate(root, mat("#3a0f28"), half, 0.14, (0, -0.6, 0))
        ball(root, mat("#ff7a9c"), (0.18, -0.67, -0.35), (0.13, 0.04, 0.065), sub=2)


# ---------------------------------------------------------------- enemies
def beak(parent, base, length, r, color="#ff9a2e"):
    x, y, z = base
    tube(parent, mat(color, 0.45), [(x, y, z + r * 0.2), (x + length * 0.6, y, z + r * 0.2), (x + length, y, z - r * 0.4)],
         [r, r * 0.7, r * 0.2], 14)
    tube(parent, mat("#d9621a", 0.5), [(x, y, z - r * 0.62), (x + length * 0.55, y, z - r * 0.68)],
         [r * 0.6, r * 0.24], 12)


def wing(name, root, pivot, outline, color, thick=0.14):
    w = empty(name, root, pivot)
    plate(w, mat(color, 0.6), outline, thick)
    return w


def legs(parent, x, z, spread, size=1.0):
    orange = mat("#ff9a2e", 0.5)
    for y in (-spread, spread):
        tube(parent, orange, [(x, y, z), (x + 0.02, y, z - 0.3 * size)], [0.1 * size, 0.08 * size], 8)
        for dx, dz in ((0.3, -0.05), (0.22, 0.05)):
            tube(parent, orange, [(x, y, z - 0.3 * size), (x + dx * size, y, z - (0.34 - dz) * size)],
                 [0.085 * size, 0.06 * size], 8)


dodo = empty("clay_dodo")
teal, cream = "#1fa99c", "#ffe9c2"
fuse(dodo, mat(teal), [((-0.15, 0, -0.22), (0.82, 0.7, 0.68)), ((0.3, 0, 0.36), (0.66, 0.6, 0.62)),
                       ((-0.82, 0, 0.0), (0.36, 0.3, 0.26))])
ball(dodo, mat(cream), (0.04, -0.24, -0.36), (0.55, 0.52, 0.44))
beak(dodo, (0.78, -0.12, 0.22), 0.74, 0.32)
eyes = empty("clay_dodo__eyes", dodo, (0.42, -0.6, 0.54))
for dx, r in ((-0.19, 0.23), (0.27, 0.2)):
    eye(eyes, (dx, 0.02, 0), r)
    brow(dodo, 0.42 + dx, -0.76, 0.86, r * 0.82, -0.11 if dx < 0 else 0.11)
for dx, h in ((-0.02, 1.26), (0.24, 1.46), (0.5, 1.28)):
    tube(dodo, mat("#ff5d5d"), [(0.24, 0, 0.86), (dx, 0, h)], [0.07, 0.14], 10)
for x, z in ((-1.36, 0.42), (-1.45, 0.14), (-1.22, 0.62)):
    tube(dodo, mat("#ff5d5d"), [(-0.95, 0, 0.04), (x, 0, z)], [0.11, 0.09], 8)
legs(dodo, -0.12, -0.8, 0.32)
for name, y in (("clay_dodo__wingL", -0.7), ("clay_dodo__wingR", 0.7)):
    wing(name, dodo, (-0.12, y, -0.1), [(0.28, 0.14), (-0.2, 0.34), (-0.8, 0.24), (-0.6, 0.02), (-0.86, -0.18),
                                        (-0.36, -0.32), (0.16, -0.2)], "#137a74", 0.22)

ptero = empty("ptero")
coral, plum = "#ff6247", "#7b32e8"
fuse(ptero, mat(coral), [((-0.2, 0, -0.14), (0.68, 0.46, 0.46)), ((0.46, 0, 0.22), (0.56, 0.48, 0.48)),
                         ((-0.88, 0, -0.16), (0.34, 0.2, 0.18))])
ball(ptero, mat("#ffd3a8"), (-0.1, -0.2, -0.3), (0.46, 0.36, 0.27))
beak(ptero, (0.86, -0.08, 0.14), 1.0, 0.24)
tube(ptero, mat(plum), [(0.36, 0, 0.56), (-0.1, 0, 0.96), (-0.72, 0, 1.08)], [0.25, 0.17, 0.04])
eyes = empty("ptero__eyes", ptero, (0.58, -0.48, 0.34))
for dx, r in ((-0.16, 0.2), (0.24, 0.17)):
    eye(eyes, (dx, 0.02, 0), r)
    brow(ptero, 0.58 + dx, -0.62, 0.62, r * 0.85, -0.12 if dx < 0 else 0.12)
tube(ptero, mat(coral), [(-1.05, 0, -0.18), (-1.4, 0, -0.18), (-1.66, 0, 0.06)], [0.1, 0.06, 0.03])
ball(ptero, mat(plum), (-1.7, 0, 0.1), (0.2, 0.06, 0.16), sub=2)
for name, y in (("ptero__wingL", -0.44), ("ptero__wingR", 0.44)):
    w = wing(name, ptero, (-0.12, y, 0.02), [(0.38, 0), (0.12, 0.8), (-0.35, 1.4), (-0.46, 0.84), (-0.9, 0.9),
                                             (-0.72, 0.44), (-1.1, 0.26), (-0.4, -0.06)], plum, 0.12)
    tube(w, mat(coral), [(0.34, 0, 0), (0.1, 0, 0.76), (-0.34, 0, 1.38)], [0.12, 0.09, 0.045], 8)

rex = empty("rex_cluck")
gold, belly, red = "#f5b51e", "#ffe6a8", "#e8323c"
fuse(rex, mat(gold), [((-0.3, 0, -0.3), (0.82, 0.68, 0.7)), ((0.08, 0, 0.2), (0.6, 0.54, 0.6)),
                      ((0.42, 0, 0.62), (0.68, 0.56, 0.5)), ((0.92, 0, 0.52), (0.5, 0.42, 0.3)),
                      ((-0.95, 0, -0.4), (0.5, 0.36, 0.32)), ((-1.38, 0, -0.28), (0.3, 0.22, 0.2))], 0.06)
ball(rex, mat(belly), (0.0, -0.3, -0.36), (0.52, 0.46, 0.54))
# hooked upper beak, dropped jaw and teeth
tube(rex, mat("#ff8a1f", 0.45), [(0.9, -0.1, 0.62), (1.45, -0.1, 0.5), (1.66, -0.1, 0.26)], [0.3, 0.2, 0.06], 14)
tube(rex, mat("#d9621a", 0.45), [(0.55, -0.1, 0.18), (1.05, -0.1, -0.02), (1.42, -0.1, 0.02)], [0.24, 0.16, 0.07], 12)
ball(rex, mat("#5a0f22"), (0.95, -0.12, 0.22), (0.45, 0.2, 0.16))
for x in (0.82, 1.04, 1.26):
    tube(rex, mat("#fffdf6", 0.3), [(x, -0.36, 0.34), (x + 0.02, -0.38, 0.16)], [0.075, 0.012], 8, caps=False)
    tube(rex, mat("#fffdf6", 0.3), [(x + 0.1, -0.34, 0.04), (x + 0.11, -0.35, 0.2)], [0.065, 0.012], 8, caps=False)
eyes = empty("rex_cluck__eyes", rex, (0.56, -0.54, 0.8))
for dx, r in ((-0.18, 0.17), (0.22, 0.15)):
    eye(eyes, (dx, 0.02, 0), r)
brow(rex, 0.38, -0.7, 1.0, 0.2, -0.13)
brow(rex, 0.8, -0.68, 0.98, 0.18, 0.12)
for x, h in ((-0.06, 1.34), (0.26, 1.58), (0.6, 1.4)):
    tube(rex, mat(red), [(x + 0.06, 0, 0.98), (x, 0, h)], [0.13, 0.17], 10)
for x, z in ((-1.95, 0.3), (-1.98, -0.1), (-1.75, 0.55)):
    tube(rex, mat(red), [(-1.5, 0, -0.24), (x, 0, z)], [0.14, 0.09], 8)
for x, z, h in ((-0.5, 0.36, 0.34), (-0.9, 0.0, 0.26)):
    tube(rex, mat("#fff0d2", 0.4), [(x, 0, z), (x - 0.12, 0, z + h)], [0.14, 0.015], 8, caps=False)
legs(rex, -0.28, -0.88, 0.4, 1.5)
for name, y in (("rex_cluck__wingL", -0.68), ("rex_cluck__wingR", 0.68)):
    wing(name, rex, (0.06, y, -0.18), [(-0.12, 0.16), (0.34, 0.06), (0.62, -0.14), (0.42, -0.16), (0.5, -0.34),
                                       (0.24, -0.26), (0.18, -0.42), (-0.14, -0.2)], "#d98f0c", 0.2)

bloat = empty("bloater")
skin = mat("#72ff47", 0.25, 0.12, name="tint")
fuse(bloat, skin, [((0, 0, 0), (1.0, 0.9, 0.96)), ((-0.6, -0.2, 0.68), (0.27, 0.27, 0.27)),
                   ((0.74, -0.1, 0.56), (0.21, 0.21, 0.21)), ((-0.88, -0.25, -0.36), (0.23, 0.23, 0.23))])
ball(bloat, mat("#ffffff", 0.2, 0.3), (-0.45, -0.84, 0.45), (0.2, 0.08, 0.12), rot=(0, -0.6, 0), sub=2)
eyes = empty("bloater__eyes", bloat, (0.05, -0.92, 0.12))
for side in (-1, 1):
    eye(eyes, (side * 0.3, 0, 0), 0.22, (-side * 0.25, 0, 0.1))
ball(bloat, mat("#3a0f28"), (0.05, -0.93, -0.34), (0.22, 0.08, 0.15))
tube(bloat, mat("#5b3a1e"), [(0, 0, 0.9), (0.08, 0, 1.18), (0.26, 0, 1.3)], [0.08, 0.07, 0.05], 8)
ball(bloat, mat("#3fbf4a"), (-0.22, 0, 1.12), (0.3, 0.12, 0.13), rot=(0, 0.35, 0), sub=2)

# ---------------------------------------------------------------- other worlds' enemies
bot = empty("disco_bot")
violet, dark = "#8b2fe0", "#2a1a55"
slab(bot, mat(violet, 0.4), 1.35, 1.0, 0.95, (0, 0, -0.38))
slab(bot, mat("#b265ff", 0.4), 1.1, 0.78, 0.85, (0.06, 0, 0.56))
slab(bot, mat(dark, 0.25), 0.92, 0.5, 0.16, (0.12, -0.42, 0.58))
disc(bot, mat(dark), 0.36, 0.14, (0.05, -0.48, -0.38))
ring(bot, glow("#ff4fc3"), (0.05, -0.56, -0.38), 0.3, 0.05)
disc(bot, mat("#6a5a9c", 0.3), 0.13, 0.12, (0.05, -0.56, -0.38))
eyes = empty("disco_bot__eyes", bot, (0.14, -0.52, 0.6))
for dx in (-0.2, 0.22):
    slab(eyes, glow("#4ef7ff"), 0.22, 0.26, 0.08, (dx, 0, 0))
tube(bot, mat("#cfd3ea", 0.3), [(0, 0, 0.95), (0, 0, 1.28)], [0.05, 0.04], 8)
ball(bot, glow("#ffe14a"), (0, 0, 1.36), (0.13, 0.13, 0.13), sub=2)
for x in (-0.38, 0.38):
    disc(bot, mat(dark), 0.25, 0.5, (x, 0, -1.0))
    disc(bot, mat("#cfd3ea", 0.3), 0.1, 0.56, (x, 0, -1.0))
for name, y in (("disco_bot__wingL", -0.58), ("disco_bot__wingR", 0.58)):
    w = empty(name, bot, (-0.2, y, -0.15))
    tube(w, mat("#cfd3ea", 0.3), [(0, 0, 0), (-0.42, 0, -0.18), (-0.72, 0, 0.2)], [0.1, 0.09, 0.08], 10)
    ball(w, mat("#ffcf3f", 0.4), (-0.76, 0, 0.27), (0.17, 0.15, 0.17), sub=2)

orb = empty("mirror_ball")
mirror_tiles(orb, ["#7f9bff", "#b7c8ff", "#5a6be0", "#ff8ae2"], 1.0)
eyes = empty("mirror_ball__eyes", orb, (0.2, -0.93, 0.1))
for dx in (-0.27, 0.27):
    eye(eyes, (dx, 0, 0), 0.24)
    brow(orb, 0.2 + dx, -1.04, 0.45, 0.2, -0.1 if dx < 0 else 0.1)
ring(orb, mat("#ffcf3f", 0.35), (0, 0, 0.02), 1.08, 0.09, arc=0.5)
for x in (-1.08, 1.08):
    ball(orb, mat("#ff4f9a", 0.4), (x, 0, 0), (0.2, 0.32, 0.36))

santa = empty("santa_chicken")
snow = "#fff8ee"
fuse(santa, mat(snow), [((-0.12, 0, -0.24), (0.84, 0.72, 0.7)), ((0.3, 0, 0.32), (0.58, 0.54, 0.6)),
                        ((-0.86, 0, 0.06), (0.34, 0.28, 0.3))])
beak(santa, (0.76, -0.1, 0.24), 0.5, 0.24, "#ffb12e")
ball(santa, mat("#e8323c"), (0.86, -0.12, -0.12), (0.12, 0.1, 0.2), sub=2)
eyes = empty("santa_chicken__eyes", santa, (0.42, -0.54, 0.46))
for dx, r in ((-0.18, 0.21), (0.25, 0.18)):
    eye(eyes, (dx, 0.02, 0), r)
    brow(santa, 0.42 + dx, -0.7, 0.74, r * 0.8, -0.1 if dx < 0 else 0.1)
santa_hat(santa, 0.2, 0.84, 1.05)
ring(santa, mat("#1f9d57"), (0.12, 0, -0.02), 0.6, 0.12, rot=(math.pi / 2, 0.3, 0))
legs(santa, -0.12, -0.8, 0.32)
for name, y in (("santa_chicken__wingL", -0.72), ("santa_chicken__wingR", 0.72)):
    wing(name, santa, (-0.1, y, -0.16), [(0.28, 0.14), (-0.2, 0.34), (-0.8, 0.24), (-0.6, 0.02), (-0.86, -0.18),
                                         (-0.36, -0.32), (0.16, -0.2)], "#dfe6f5", 0.2)

ginger = empty("ginger_tank")
cookie, icing = "#c4752f", mat("#fff6e6", 0.7)
fuse(ginger, mat(cookie), [((0, 0, 0.55), (0.72, 0.4, 0.62)), ((0, 0, -0.3), (0.62, 0.38, 0.62)),
                           ((-0.72, 0, -0.08), (0.42, 0.28, 0.24)), ((0.72, 0, -0.08), (0.42, 0.28, 0.24)),
                           ((-0.34, 0, -0.95), (0.3, 0.3, 0.36)), ((0.34, 0, -0.95), (0.3, 0.3, 0.36))])
eyes = empty("ginger_tank__eyes", ginger, (0.08, -0.38, 0.66))
for dx in (-0.23, 0.23):
    eye(eyes, (dx, 0, 0), 0.19)
    brow(ginger, 0.08 + dx, -0.5, 0.98, 0.16, -0.09 if dx < 0 else 0.09)
tube(ginger, icing, [(-0.22, -0.42, 0.34), (0.06, -0.46, 0.24), (0.36, -0.42, 0.36)], [0.05, 0.06, 0.05], 8)
for z, c in ((-0.12, "#e8323c"), (-0.4, "#2fce6b")):
    ball(ginger, mat(c, 0.3), (0.02, -0.4, z), (0.12, 0.08, 0.12), sub=2)
for x in (-0.9, 0.9):
    tube(ginger, icing, [(x, -0.24, 0.1), (x * 0.94, -0.3, -0.08), (x, -0.24, -0.26)], [0.045] * 3, 8)
for x in (-0.36, 0.36):
    tube(ginger, icing, [(x - 0.24, -0.24, -1.02), (x, -0.32, -0.94), (x + 0.24, -0.24, -1.02)], [0.045] * 3, 8)

# ---------------------------------------------------------------- other bosses
dj = empty("dj_mirror")
mirror_tiles(dj, ["#6f7dff", "#c0ccff", "#4b46d6", "#ff6fd8", "#54e8ff"], 1.0, seg=26, rings=16)
for dx in (-0.36, 0.38):
    slab(dj, mat("#17102e", 0.15), 0.64, 0.42, 0.16, (0.12 + dx, -0.98, 0.2))
    slab(dj, glow("#ff3fa4"), 0.4, 0.07, 0.05, (0.12 + dx, -1.09, 0.28))
slab(dj, mat("#17102e", 0.15), 0.3, 0.09, 0.12, (0.13, -1.02, 0.28))
brow(dj, -0.24, -1.04, 0.56, 0.3, -0.12)
brow(dj, 0.5, -1.04, 0.56, 0.3, 0.12)
half = [(0.12 + 0.42 * math.cos(a), -0.26 + 0.34 * math.sin(a)) for a in (math.pi + i / 14 * math.pi for i in range(15))]
plate(dj, mat("#3a0f28"), half, 0.14, (0, -0.94, 0))
slab(dj, mat("#fffdf6", 0.3), 0.66, 0.12, 0.1, (0.12, -1.0, -0.34))
slab(dj, mat("#ffcf3f", 0.25), 0.12, 0.13, 0.1, (0.24, -1.04, -0.34))
ring(dj, mat("#ffcf3f", 0.35), (0, 0, 0.05), 1.14, 0.11, arc=0.5)
for x in (-1.14, 1.14):
    ball(dj, mat("#ff2a85", 0.4), (x, 0, 0), (0.24, 0.42, 0.46))
for name, x in (("dj_mirror__wingL", 1.0), ("dj_mirror__wingR", -1.0)):
    w = empty(name, dj, (x, -0.2, -0.62))
    tube(w, mat("#4b46d6", 0.4), [(0, 0, 0), (x * 0.3, -0.2, -0.24), (x * 0.52, -0.3, 0.06)], [0.12, 0.11, 0.1], 10)
    disc(w, mat("#17102e", 0.2), 0.36, 0.07, (x * 0.58, -0.42, 0.24))
    disc(w, glow("#ffe14a"), 0.12, 0.09, (x * 0.58, -0.44, 0.24))

mecha = empty("mecha_rooster")
steel, plateM = mat("#9fb0c9", 0.3), mat("#5d6c8c", 0.35)
fuse(mecha, steel, [((-0.25, 0, -0.28), (0.86, 0.7, 0.72)), ((0.2, 0, 0.34), (0.56, 0.52, 0.66)),
                    ((-0.95, 0, -0.12), (0.4, 0.34, 0.34))], 0.06)
slab(mecha, plateM, 0.9, 0.62, 0.2, (0.02, -0.6, -0.36))
ring(mecha, glow("#ff3b4e"), (0.02, -0.74, -0.36), 0.2, 0.05)
ball(mecha, glow("#ffd1d6"), (0.02, -0.72, -0.36), (0.12, 0.06, 0.12), sub=2)
for x, z in ((-0.36, -0.12), (0.4, -0.12), (-0.36, -0.6), (0.4, -0.6)):
    ball(mecha, mat("#e8edf7", 0.25), (x, -0.7, z), (0.06, 0.04, 0.06), sub=2)
beak(mecha, (0.68, -0.12, 0.38), 0.78, 0.3, "#ffb12e")
eyes = empty("mecha_rooster__eyes", mecha, (0.34, -0.52, 0.6))
eye(eyes, (-0.18, 0.02, 0), 0.2)
disc(eyes, mat("#2a2f45", 0.3), 0.25, 0.14, (0.26, -0.02, 0))
disc(eyes, glow("#ff3b4e"), 0.14, 0.14, (0.28, -0.1, 0))
brow(mecha, 0.16, -0.68, 0.88, 0.2, -0.13)
brow(mecha, 0.6, -0.68, 0.9, 0.2, 0.13)
santa_hat(mecha, 0.12, 0.96, 1.15)
for x, z in ((-1.62, 0.5), (-1.72, 0.16), (-1.42, 0.78)):
    tube(mecha, mat("#e8323c", 0.4), [(-1.1, 0, -0.02), (x, 0, z)], [0.15, 0.1], 8)
for y in (-0.36, 0.36):
    tube(mecha, plateM, [(-0.25, y, -0.85), (-0.35, y, -1.15), (-0.2, y, -1.42)], [0.13, 0.09, 0.1], 10)
    for dx in (0.36, -0.28):
        tube(mecha, mat("#ffb12e", 0.4), [(-0.2, y, -1.42), (-0.2 + dx, y, -1.48)], [0.1, 0.05], 8)

circle = empty("perfect_circle")
ball(circle, mat("#33124f", 0.22), (0, 0, 0), (1.0, 1.0, 1.0), sub=5)
ball(circle, mat("#fffdf6", 0.25), (0.06, -0.62, 0.06), (0.56, 0.42, 0.56), sub=4)
eyes = empty("perfect_circle__eyes", circle, (0.14, -1.0, 0.04))
disc(eyes, glow("#ff2a85"), 0.29, 0.1, (0, 0.02, 0))
disc(eyes, mat("#160620", 0.15), 0.16, 0.1, (0.03, -0.06, 0))
ball(eyes, glow("#ffffff"), (0.12, -0.12, 0.12), (0.06, 0.03, 0.06), sub=2)
tube(circle, mat("#33124f", 0.22), [(-0.5, -0.86, 0.66), (0.1, -1.04, 0.44), (0.66, -0.8, 0.66)], [0.14, 0.18, 0.14], 12)
ring(circle, mat("#ffcf3f", 0.25), (0, 0, 0), 1.36, 0.07, rot=(1.25, 0.3, 0))
for i in range(5):
    a = i / 5 * math.tau
    tube(circle, mat("#ffcf3f", 0.3), [(math.cos(a) * 0.36, math.sin(a) * 0.36, 0.9), (math.cos(a) * 0.44, math.sin(a) * 0.44, 1.42)],
         [0.17, 0.03], 8)
    ball(circle, glow("#ff2a85"), (math.cos(a) * 0.44, math.sin(a) * 0.44, 1.46), (0.08,) * 3, sub=2)
ring(circle, mat("#ffcf3f", 0.3), (0, 0, 0.92), 0.4, 0.1, rot=(math.pi / 2, 0, 0))

pod = empty("pod")
plate(pod, mat("#6c4a9c", 0.35), [(math.cos(i / 6 * math.tau), math.sin(i / 6 * math.tau)) for i in range(6)], 0.8)
ring(pod, mat("#ffcf3f", 0.3), (0, -0.42, 0), 0.62, 0.1)
disc(pod, glow("#4ef7ff"), 0.42, 0.2, (0, -0.42, 0))
tube(pod, mat("#2a1a55", 0.3), [(0.7, 0, 0), (1.5, 0, 0)], [0.32, 0.26], 14, caps=False)

# ---------------------------------------------------------------- bullets and icons
spike = empty("spike")
ball(spike, mat("#f0143c", 0.35), (0, 0, 0), (0.7, 0.7, 0.7), sub=3)
bm = bmesh.new()
bmesh.ops.create_icosphere(bm, subdivisions=1, radius=1)
tips = [v.co.copy() for v in bm.verts]
bm.free()
for d in tips:
    tube(spike, mat("#ff3a58", 0.35), [d * 0.5, d * 1.18], [0.27, 0.02], 8, caps=False)

coin = empty("coin")
disc(coin, mat("#ffb400", 0.25), 1.0, 0.42)
disc(coin, mat("#ffdf5a", 0.25), 0.76, 0.5)
plate(coin, mat("#fff3b0", 0.3), [(x * 0.6, z * 0.6) for x, z in
      (((1 if i % 2 == 0 else 0.48) * math.sin(i / 10 * math.tau), (1 if i % 2 == 0 else 0.48) * math.cos(i / 10 * math.tau))
       for i in range(10))], 0.2, (0, -0.26, 0))

bomb = empty("bomb")
ball(bomb, mat("#33254f", 0.25), (0, 0, 0), (1, 1, 1), sub=4)
ring(bomb, glow("#ff3b4e"), (0, 0, 0), 1.0, 0.1, rot=(math.pi / 2, 0, 0))
ball(bomb, mat("#fffdf6", 0.2), (-0.36, -0.78, 0.42), (0.2, 0.08, 0.13), sub=2)
tube(bomb, mat("#8f8ab3", 0.4), [(0, 0, 0.9), (0, 0, 1.12)], [0.28, 0.28], 12, caps=False)
tube(bomb, mat("#f0d9b0"), [(0, 0, 1.1), (0.1, 0, 1.35), (0.32, 0, 1.45)], [0.06, 0.06, 0.05], 8)
ball(bomb, glow("#ffd23f"), (0.36, 0, 1.47), (0.17, 0.17, 0.17), sub=2)

missile = empty("missile")
tube(missile, mat("#f0143c", 0.35), [(-0.7, 0, 0), (0.5, 0, 0)], [0.42, 0.42], 16, caps=False)
tube(missile, mat("#fff2e0", 0.3), [(0.48, 0, 0), (0.9, 0, 0), (1.3, 0, 0)], [0.42, 0.32, 0.05], 16)
for a in range(4):
    fin = plate(missile, mat("#8e0f2c", 0.4), [(-0.95, 0.85), (-0.45, 0.36), (-0.45, -0.1), (-0.85, 0.2)], 0.12)
    fin.rotation_euler = (a * math.pi / 2, 0, 0)
ball(missile, glow("#ffb12e"), (-0.85, 0, 0), (0.3, 0.24, 0.24), sub=2)

ICONS = ["heart", "shield", "bolt", "trophy", "clock", "flame", "hand"]
heart = empty("heart")
fuse(heart, mat("#ff2f5e", 0.25), [((sx * 0.4 * (1 - k * 0.9), 0, 0.3 - k * 0.98), (0.52 - k * 0.42, 0.42 - k * 0.3, 0.5 - k * 0.38))
                                   for sx in (-1, 1) for k in (0, 0.2, 0.4, 0.6, 0.8, 1.0)], 0.04)
ball(heart, mat("#ffffff", 0.2, 0.5), (-0.46, -0.38, 0.46), (0.17, 0.05, 0.11), rot=(0, -0.6, 0), sub=2)
shield = empty("shield")
crest = [(0, 1.05), (0.42, 0.86), (0.9, 0.8), (0.86, 0.05), (0.55, -0.6), (0, -1.05), (-0.55, -0.6), (-0.86, 0.05), (-0.9, 0.8), (-0.42, 0.86)]
plate(shield, mat("#e8f4ff", 0.3), crest, 0.5)
plate(shield, mat("#26b6ee", 0.3), [(x * 0.76, z * 0.76) for x, z in crest], 0.3, (0, -0.2, 0))
bolt = empty("bolt")
plate(bolt, mat("#ffc21a", 0.25), [(0.28, 1.1), (-0.66, -0.12), (-0.08, -0.12), (-0.3, -1.1), (0.7, 0.24), (0.1, 0.24)], 0.5)
trophy = empty("trophy")
tube(trophy, mat("#ffc21a", 0.25), [(0, 0, 0.9), (0, 0, 0.4), (0, 0, -0.05), (0, 0, -0.4)], [0.62, 0.56, 0.3, 0.12], 24, caps=False)
ball(trophy, mat("#8a5a10"), (0, 0, 0.88), (0.54, 0.54, 0.06))
for x in (-0.66, 0.66):
    ring(trophy, mat("#ffc21a", 0.25), (x, 0, 0.5), 0.28, 0.08)
slab(trophy, mat("#6a3bb5", 0.4), 0.95, 0.3, 0.7, (0, 0, -0.62))
clock = empty("clock")
disc(clock, mat("#ff6a4d", 0.3), 1.0, 0.45)
disc(clock, mat("#fffaf0", 0.4), 0.78, 0.5)
for x, z in ((0, 0.52), (0.36, 0.16)):
    tube(clock, mat("#2b1650"), [(0, -0.3, 0), (x, -0.3, z)], [0.08, 0.07], 8)
flame = empty("flame")
fuse(flame, mat("#ff6a1f", 0.3), [((0, 0, -0.4), (0.66, 0.4, 0.6)), ((-0.12, 0, 0.1), (0.46, 0.34, 0.5)), ((0.06, 0, 0.55), (0.26, 0.2, 0.36)),
                                  ((0.14, 0, 0.92), (0.1, 0.1, 0.2)), ((0.48, 0, 0.12), (0.16, 0.14, 0.34))], 0.05)
ball(flame, mat("#ffd23f", 0.3, 0.6), (0, -0.3, -0.5), (0.38, 0.2, 0.42))
hand = empty("hand")
fuse(hand, mat("#fff4e6", 0.5), [((0, 0, -0.35), (0.52, 0.34, 0.46)), ((-0.56, 0, -0.16), (0.26, 0.2, 0.17))] +
     [((-0.26, 0, 0.1 + k * 0.2), (0.19, 0.19, 0.2)) for k in range(5)] +
     [((x, -0.08, 0.06), (0.17, 0.2, 0.24)) for x in (0.06, 0.34)], 0.04)
slab(hand, mat("#ff4f9a", 0.5), 0.86, 0.34, 0.66, (0.02, 0, -0.92))

# ---------------------------------------------------------------- scenery (base at z=0)
mesa = empty("mesa")
z = 0
for r, h, color in ((1.0, 0.42, "#b0566a"), (0.88, 0.34, "#d07a63"), (0.93, 0.2, "#a34f68"), (0.74, 0.4, "#e09a6c"), (0.8, 0.16, "#f3bd80")):
    tube(mesa, mat(color, 0.85), [(0, 0, z + 0.05), (0, 0, z + h)], [r, r * 0.93], 18, lump=0.09, caps=False)
    z += h
volcano = empty("volcano")
tube(volcano, mat("#8a5a86", 0.85), [(0, 0, 0), (0, 0, 0.8), (0, 0, 1.6)], [1.7, 0.85, 0.42], 24, lump=0.1, caps=False)
ball(volcano, glow("#ffa24a"), (0, 0, 1.6), (0.36, 0.36, 0.1), 0.03)
for x, zz in ((-0.2, 0.95), (0.16, 1.2)):
    tube(volcano, glow("#ff7a3a"), [(x * 0.3, -0.4, 1.58), (x, -0.5 - (1.6 - zz) * 0.55, zz)], [0.08, 0.05], 8)
rock = empty("rock")
ball(rock, mat("#a96a6a", 0.85), (0, 0, 0.4), (1.0, 0.8, 0.62), 0.22)
ball(rock, mat("#c98a78", 0.85), (0.85, -0.2, 0.2), (0.45, 0.4, 0.34), 0.12)
palm = empty("palm")
trunk = [(0, 0, 0), (0.1, 0, 0.6), (0.28, 0, 1.2), (0.52, 0, 1.75)]
tube(palm, mat("#96583a", 0.85), trunk, [0.18, 0.15, 0.13, 0.1], 10, lump=0.05)
for i in range(8):
    a = i / 8 * math.tau
    c, d = math.cos(a), math.sin(a)
    tube(palm, mat("#3fae62" if i % 2 else "#2b8f57"), [trunk[-1], (0.52 + c * 0.55, d * 0.5, 2.06), (0.52 + c * 1.1, d * 0.95, 1.5 + (i % 2) * 0.2)],
         [0.05, 0.17, 0.02], 8)
for dx in (-0.1, 0.14):
    ball(palm, mat("#6b3420"), (0.52 + dx, -0.12, 1.62), (0.14, 0.14, 0.14), sub=2)
fern = empty("fern")
for i in range(7):
    a = (i - 3) * 0.42
    tube(fern, mat("#4fb36a" if i % 2 else "#2f9458"), [(0, 0, 0), (math.sin(a) * 0.45, -0.1, 0.6), (math.sin(a) * 1.0, -0.2, 0.5 + math.cos(a) * 0.35)],
         [0.05, 0.13, 0.02], 8)
cloud = empty("cloud")
fuse(cloud, mat("#ffffff", 0.95), [((x, 0, zz), (r, r * 0.6, r * 0.8)) for x, zz, r in
     ((-0.9, 0, 0.45), (-0.3, 0.2, 0.66), (0.42, 0.1, 0.56), (0.98, -0.04, 0.36), (0.1, -0.1, 0.6))], 0.08)

speaker = empty("speaker")
for z0, h, w in ((0, 1.3, 1.15), (1.32, 0.85, 1.0)):
    slab(speaker, mat("#33215f", 0.5), w, h, 0.8, (0, 0, z0 + h / 2))
    r = w * 0.32
    disc(speaker, mat("#1a1036"), r, 0.12, (0, -0.4, z0 + h * 0.42))
    ring(speaker, glow("#ff4fc3" if z0 == 0 else "#38d9ff"), (0, -0.46, z0 + h * 0.42), r, 0.035)
    disc(speaker, mat("#6a5a9c", 0.3), r * 0.4, 0.12, (0, -0.44, z0 + h * 0.42))
tower = empty("tower")
rnd = random.Random(3)
for x, w, h in ((-0.75, 0.7, 2.0), (0.05, 0.8, 3.0), (0.85, 0.66, 1.5)):
    slab(tower, mat("#2b1c58", 0.6), w, h, 0.7, (x, 0, h / 2))
    for i in range(int(h / 0.28) - 1):
        for dx in (-0.2, 0, 0.2):
            if rnd.random() < 0.5:
                slab(tower, glow(rnd.choice(["#c94f9f", "#3f9fc4", "#c9a04a"])), 0.1, 0.12, 0.04, (x + dx, -0.36, 0.28 + i * 0.28))
hanging = empty("hanging_ball")
tube(hanging, mat("#8f8ab3"), [(0, 0, 0.9), (0, 0, 6)], [0.03, 0.03], 6, caps=False)
mirror_tiles(hanging, ["#8d9bff", "#c9d3ff", "#ff9be6"], 1.0)
arch = empty("arch")
for r, c in ((1.5, "#ff4fc3"), (1.28, "#8a5cff"), (1.06, "#38d9ff")):
    ring(arch, glow(c), (0, 0, 0), r, 0.05, arc=0.5)

pine = empty("pine")
tube(pine, mat("#7a4a34", 0.85), [(0, 0, 0), (0, 0, 0.5)], [0.16, 0.14], 10, caps=False)
for z0, r in ((0.35, 0.85), (0.9, 0.68), (1.4, 0.48)):
    tube(pine, mat("#2c8068", 0.8), [(0, 0, z0), (0, 0, z0 + 0.8)], [r, 0.05], 16, lump=0.05, caps=False)
    tube(pine, mat("#f4f9ff", 0.8), [(0, 0, z0 + 0.36), (0, 0, z0 + 0.84)], [r * 0.6, 0.05], 16, lump=0.05, caps=False)
snowman = empty("snowman")
fuse(snowman, mat("#f7fbff", 0.8), [((0, 0, 0.5), (0.62, 0.6, 0.55)), ((0, 0, 1.22), (0.44, 0.42, 0.42))], 0.06)
tube(snowman, mat("#ff9a2e"), [(0.1, -0.36, 1.24), (0.34, -0.72, 1.2)], [0.08, 0.02], 8)
for x in (-0.08, 0.26):
    ball(snowman, mat("#2b1650"), (x, -0.38, 1.36), (0.05, 0.04, 0.06), sub=2)
ring(snowman, mat("#e8323c"), (0, 0, 0.92), 0.38, 0.1, rot=(math.pi / 2, 0, 0))
tube(snowman, mat("#2b2a48"), [(0, 0, 1.56), (0, 0, 1.96)], [0.3, 0.32], 16, caps=False)
disc(snowman, mat("#2b2a48"), 0.46, 0.08, (0, 0, 1.56)).rotation_euler = (math.pi / 2, 0, 0)
house = empty("house")
slab(house, mat("#b5644e", 0.8), 1.6, 1.0, 1.3, (0, 0, 0.5))
plate(house, mat("#f4f9ff", 0.8), [(-1.05, 0.95), (1.05, 0.95), (0, 1.85)], 1.6)
slab(house, mat("#6b3420"), 0.36, 0.6, 0.1, (0, -0.68, 0.3))
for x in (-0.52, 0.52):
    slab(house, glow("#ffd37a"), 0.32, 0.32, 0.08, (x, -0.68, 0.58))
slab(house, mat("#8f4a3c"), 0.26, 0.7, 0.26, (0.55, 0.1, 1.6))
cane = empty("cane")
pts = [(0, 0, k * 0.2) for k in range(8)] + [(0.32 - 0.32 * math.cos(a), 0, 1.4 + 0.32 * math.sin(a)) for a in (i / 7 * math.pi for i in range(1, 8))]
for i in range(len(pts) - 1):
    tube(cane, mat("#e8323c" if i % 2 else "#fff8ee", 0.4), [pts[i], pts[i + 1]], [0.11, 0.11], 12)

cart = empty("cartridge")
plate(cart, mat("#4b4468", 0.6), [(-0.8, 0), (0.8, 0), (0.8, 1.9), (0.62, 2.1), (-0.62, 2.1), (-0.8, 1.9)], 0.4)
slab(cart, mat("#c9558a", 0.6), 1.16, 1.0, 0.1, (0, -0.2, 1.2))
slab(cart, mat("#ffd37a", 0.6), 0.9, 0.2, 0.1, (0, -0.24, 1.46))
for i in range(5):
    slab(cart, glow("#d9a02e"), 0.12, 0.22, 0.06, (-0.5 + i * 0.25, -0.2, 0.16))
chip = empty("chip")
slab(chip, mat("#2c2440", 0.4), 1.5, 0.7, 1.2, (0, 0, 0.45))
for i in range(5):
    tube(chip, mat("#cfd3ea", 0.3), [(-0.6 + i * 0.3, -0.6, 0.4), (-0.6 + i * 0.3, -0.85, 0.35), (-0.6 + i * 0.3, -0.85, 0)], [0.05] * 3, 6)
disc(chip, glow("#ff4f7a"), 0.12, 0.06, (0.45, -0.62, 0.6))
pylon = empty("pylon")
tube(pylon, mat("#3d3355", 0.5), [(0, 0, 0), (0, 0, 2.4)], [0.34, 0.16], 8, caps=False)
for zz in (0.7, 1.3, 1.9):
    ring(pylon, glow("#ffb42e"), (0, 0, zz), 0.36 - zz * 0.06, 0.05, rot=(math.pi / 2, 0, 0))
ball(pylon, glow("#ffe08a"), (0, 0, 2.55), (0.24, 0.24, 0.24))
crt = empty("crt")
slab(crt, mat("#8b7fa8", 0.6), 1.5, 1.2, 1.0, (0, 0, 0.72))
slab(crt, mat("#1d1330", 0.2), 1.06, 0.84, 0.12, (-0.12, -0.5, 0.76))
for i, c in enumerate(("#ff4f7a", "#ffcf3f", "#4fd1a0", "#4fa8e0")):
    slab(crt, glow(c), 0.2, 0.62, 0.06, (-0.46 + i * 0.22, -0.56, 0.76))
for x in (-0.3, 0.3):
    tube(crt, mat("#cfd3ea", 0.3), [(0, 0, 1.3), (x * 1.6, 0, 1.9)], [0.04, 0.03], 6)

# ---------------------------------------------------------------- export
here = os.path.dirname(os.path.abspath(__file__))
roots = [o for o in bpy.context.scene.collection.objects if not o.parent]
for o in bpy.context.scene.collection.objects:
    o.select_set(o.name not in ICONS and (not o.parent or o.parent.name not in ICONS))
out = os.path.join(here, "models.glb")
bpy.ops.export_scene.gltf(filepath=out, export_apply=True, export_yup=True, use_selection=True)
print("wrote", out, os.path.getsize(out) // 1024, "KB")

# ---------------------------------------------------------------- renders
scene = bpy.context.scene
cam = bpy.data.objects.new("cam", bpy.data.cameras.new("cam"))
cam.data.type, cam.rotation_euler = "ORTHO", (math.pi / 2, 0, 0)
scene.collection.objects.link(cam)
scene.camera = cam
for energy, rot in ((3.2, (50, 0, -30)), (1.0, (70, 0, 60))):
    sun = bpy.data.objects.new("sun", bpy.data.lights.new("sun", "SUN"))
    sun.data.energy, sun.rotation_euler = energy, [math.radians(a) for a in rot]
    scene.collection.objects.link(sun)
scene.world = bpy.data.worlds.new("w")
scene.world.use_nodes = True
scene.world.node_tree.nodes["Background"].inputs["Color"].default_value = (0.5, 0.45, 0.6, 1)
scene.render.engine = "BLENDER_EEVEE"
scene.view_settings.view_transform = "Standard"


def render(path, w, h):
    scene.render.resolution_x, scene.render.resolution_y, scene.render.filepath = w, h, path
    bpy.ops.render.render(write_still=True)


scene.render.film_transparent = True
scene.render.image_settings.color_mode = "RGBA"
FACES = ["rex_cluck", "dj_mirror", "mecha_rooster", "perfect_circle"]
for o in roots:
    o.location = (0, 0, 500)
for name in ICONS + FACES + [f"hero_{n}" for n in HEROES] + ["coin"]:
    o = bpy.data.objects[name]
    o.location = (0, 0, 0)
    head = name == "rex_cluck"
    cam.location = (0.55, -30, 0.55) if head else (0.1 if name in FACES else 0, -30, 0.12 if name in FACES else 0)
    cam.data.ortho_scale = 2.5 if head else 3.3 if name in FACES else 2.9 if name.startswith("hero") else 2.5
    render(os.path.join(here, "icons", f"{name}.png"), 160, 160)
    o.location = (0, 0, 500)

if "--" in sys.argv:
    scene.render.film_transparent = False
    for i, o in enumerate(roots):
        o.location = ((i % 9) * 3.6, 0, -(i // 9) * 3.7)
    cam.data.ortho_scale, cam.location = 34, (14.4, -30, -7.6)
    render(sys.argv[sys.argv.index("--") + 1], 1900, 1250)

# blender -b -P assets/build_models.py  ->  assets/models.glb and assets/icons/*.png
# Add "-- preview.png" to also render a contact sheet.
# Blender is Z-up: models face +X, and -Y is toward the game camera.
import bpy, bmesh, math, os, random, sys
from mathutils import Vector, noise
from mathutils.bvhtree import BVHTree

bpy.ops.wm.read_factory_settings(use_empty=True)
MATERIALS = {}


def mat(color, rough=0.72, glow=0.0, name=None, shiny=0.0):
    key = name or f"{color}_{rough}_{glow}_{shiny}"
    if key not in MATERIALS:
        m = bpy.data.materials.new(key)
        m.use_nodes = True
        rgb = [int(color[i:i + 2], 16) / 255 for i in (1, 3, 5)]
        lin = [c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4 for c in rgb]
        b = m.node_tree.nodes["Principled BSDF"]
        b.inputs["Base Color"].default_value = (*lin, 1)
        b.inputs["Roughness"].default_value = rough
        b.inputs["Metallic"].default_value = shiny
        if glow:
            b.inputs["Emission Color"].default_value = (*lin, 1)
            b.inputs["Emission Strength"].default_value = glow
        MATERIALS[key] = m
    return MATERIALS[key]


def metal(color, rough=0.25):
    return mat(color, rough, shiny=0.45)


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
    o.modifiers.new("decimate", "DECIMATE").ratio = 0.3
    return o


def tube(parent, material, points, radii, sides=10, lump=0.0, caps=True):
    """A soft tapered tube through the points, capped with balls."""
    bm = bmesh.new()
    pts = [Vector(p) for p in points]
    rings = []
    a = None
    for i, p in enumerate(pts):
        d = (pts[min(i + 1, len(pts) - 1)] - pts[max(i - 1, 0)]).normalized()
        # Carries the frame along: a fresh one per point would twist and pinch the tube.
        a = (a - d * a.dot(d)).normalized() if a else d.orthogonal().normalized()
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


def eye(parent, loc, r, look=(0.35, 0, 0), lid=None, iris="#4a35b8"):
    """An eye on a camera-facing surface; `look` moves the pupil, `lid` half-closes it."""
    x, y, z = loc
    ball(parent, mat("#fffdf6", 0.15), loc, (r, r * 0.6, r * 1.12))
    px, pz = x + look[0] * r, z + look[2] * r
    ball(parent, mat(iris, 0.2), (px, y - r * 0.42, pz), (r * 0.62, r * 0.3, r * 0.7), sub=3)
    ball(parent, mat("#140c24", 0.1), (px + r * 0.03, y - r * 0.54, pz), (r * 0.44, r * 0.24, r * 0.5), sub=2)
    ball(parent, mat("#ffffff", 0.2, 0.6), (px + r * 0.16, y - r * 0.78, pz + r * 0.24),
         (r * 0.17, r * 0.08, r * 0.17), sub=2)
    ball(parent, mat("#ffffff", 0.2, 0.4), (px - r * 0.16, y - r * 0.76, pz - r * 0.2),
         (r * 0.08, r * 0.05, r * 0.08), sub=1)
    if lid:
        bm = bmesh.new()
        bmesh.ops.create_icosphere(bm, subdivisions=3, radius=1)
        bmesh.ops.scale(bm, vec=(r * 1.09, r * 0.8, r * 1.2), verts=bm.verts)
        bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=(0, 0, r * 0.42), plane_no=(0, 0.25, 1), clear_inner=True)
        obj(bm, parent, mat(lid, 0.55), loc)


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
    ball(root, glow("#ffb12e"), (-1.12, 0, 0), (0.08, 0.23, 0.23), sub=2)
    ring(root, metal("#ffcf3f"), (-1.08, 0, 0), 0.29, 0.06, rot=(0, 0, math.pi / 2))
    for sz in (-1, 1):
        plate(root, mat("#3b2a63", 0.4), [(-0.6, sz * 0.18), (-1.02, sz * 0.26), (-1.3, sz * 0.62), (-0.86, sz * 0.56)][::sz], 0.16)
    eyes = empty(f"hero_{sides}__eyes", root, (0.16, -0.62, 0.12))
    small = sides == 1
    r = 0.21 if small else 0.27
    for side in (-1, 1):
        eye(eyes, (side * r * 1.12, 0, 0), r)
        if not small:
            ball(root, mat("#ff8fa8", 0.6), (0.17 + side * 0.5, -0.58, -0.14), (0.11, 0.04, 0.07), sub=2)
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
    # a lighter top layer of feathers on the side you can see
    rgb = [min(255, int(int(color[i:i + 2], 16) * 1.22 + 18)) for i in (1, 3, 5)]
    plate(w, mat("#%02x%02x%02x" % tuple(rgb), 0.6), [(x * 0.68, z * 0.68) for x, z in outline], thick * 0.7,
          (0.02, math.copysign(thick * 0.55, pivot[1]), 0.01))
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
    eye(eyes, (dx, 0.02, 0), r, lid="#17807a", iris="#d9531e")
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
    eye(eyes, (dx, 0.02, 0), r, lid="#d1442c", iris="#7b32e8")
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
    eye(eyes, (dx, 0.02, 0), r, lid="#c98a0c", iris="#d9261e")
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
tube(bot, metal("#cfd3ea", 0.3), [(0, 0, 0.95), (0, 0, 1.28)], [0.05, 0.04], 8)
ball(bot, glow("#ffe14a"), (0, 0, 1.36), (0.13, 0.13, 0.13), sub=2)
for x in (-0.38, 0.38):
    disc(bot, mat(dark), 0.25, 0.5, (x, 0, -1.0))
    disc(bot, metal("#cfd3ea", 0.3), 0.1, 0.56, (x, 0, -1.0))
for name, y in (("disco_bot__wingL", -0.58), ("disco_bot__wingR", 0.58)):
    w = empty(name, bot, (-0.2, y, -0.15))
    tube(w, metal("#cfd3ea", 0.3), [(0, 0, 0), (-0.42, 0, -0.18), (-0.72, 0, 0.2)], [0.1, 0.09, 0.08], 10)
    ball(w, metal("#ffcf3f", 0.4), (-0.76, 0, 0.27), (0.17, 0.15, 0.17), sub=2)

orb = empty("mirror_ball")
mirror_tiles(orb, ["#7f9bff", "#b7c8ff", "#5a6be0", "#ff8ae2"], 1.0)
eyes = empty("mirror_ball__eyes", orb, (0.2, -0.93, 0.1))
for dx in (-0.27, 0.27):
    eye(eyes, (dx, 0, 0), 0.24, lid="#3a3f9c", iris="#ff3fa4")
    brow(orb, 0.2 + dx, -1.04, 0.45, 0.2, -0.1 if dx < 0 else 0.1)
ring(orb, metal("#ffcf3f", 0.35), (0, 0, 0.02), 1.08, 0.09, arc=0.5)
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
    eye(eyes, (dx, 0.02, 0), r, lid="#d9d3e6", iris="#2a7fd6")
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
    eye(eyes, (dx, 0, 0), 0.19, lid="#8f4f1c", iris="#3f8f3a")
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
slab(dj, metal("#ffcf3f", 0.25), 0.12, 0.13, 0.1, (0.24, -1.04, -0.34))
ring(dj, metal("#ffcf3f", 0.35), (0, 0, 0.05), 1.14, 0.11, arc=0.5)
for x in (-1.14, 1.14):
    ball(dj, mat("#ff2a85", 0.4), (x, 0, 0), (0.24, 0.42, 0.46))
for name, x in (("dj_mirror__wingL", 1.0), ("dj_mirror__wingR", -1.0)):
    w = empty(name, dj, (x, -0.2, -0.62))
    tube(w, mat("#4b46d6", 0.4), [(0, 0, 0), (x * 0.3, -0.2, -0.24), (x * 0.52, -0.3, 0.06)], [0.12, 0.11, 0.1], 10)
    disc(w, mat("#17102e", 0.2), 0.36, 0.07, (x * 0.58, -0.42, 0.24))
    disc(w, glow("#ffe14a"), 0.12, 0.09, (x * 0.58, -0.44, 0.24))

mecha = empty("mecha_rooster")
steel, plateM = metal("#9fb0c9", 0.3), metal("#5d6c8c", 0.35)
fuse(mecha, steel, [((-0.25, 0, -0.28), (0.86, 0.7, 0.72)), ((0.2, 0, 0.34), (0.56, 0.52, 0.66)),
                    ((-0.95, 0, -0.12), (0.4, 0.34, 0.34))], 0.06)
slab(mecha, plateM, 0.9, 0.62, 0.2, (0.02, -0.6, -0.36))
ring(mecha, glow("#ff3b4e"), (0.02, -0.74, -0.36), 0.2, 0.05)
ball(mecha, glow("#ffd1d6"), (0.02, -0.72, -0.36), (0.12, 0.06, 0.12), sub=2)
for x, z in ((-0.36, -0.12), (0.4, -0.12), (-0.36, -0.6), (0.4, -0.6)):
    ball(mecha, metal("#e8edf7", 0.25), (x, -0.7, z), (0.06, 0.04, 0.06), sub=2)
beak(mecha, (0.68, -0.12, 0.38), 0.78, 0.3, "#ffb12e")
eyes = empty("mecha_rooster__eyes", mecha, (0.34, -0.52, 0.6))
eye(eyes, (-0.18, 0.02, 0), 0.2, lid="#6f7f99", iris="#d9261e")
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
ring(circle, metal("#ffcf3f", 0.25), (0, 0, 0), 1.36, 0.07, rot=(1.25, 0.3, 0))
for i in range(5):
    a = i / 5 * math.tau
    tube(circle, metal("#ffcf3f", 0.3), [(math.cos(a) * 0.36, math.sin(a) * 0.36, 0.9), (math.cos(a) * 0.44, math.sin(a) * 0.44, 1.42)],
         [0.17, 0.03], 8)
    ball(circle, glow("#ff2a85"), (math.cos(a) * 0.44, math.sin(a) * 0.44, 1.46), (0.08,) * 3, sub=2)
ring(circle, metal("#ffcf3f", 0.3), (0, 0, 0.92), 0.4, 0.1, rot=(math.pi / 2, 0, 0))

pod = empty("pod")
plate(pod, mat("#6c4a9c", 0.35), [(math.cos(i / 6 * math.tau), math.sin(i / 6 * math.tau)) for i in range(6)], 0.8)
ring(pod, metal("#ffcf3f", 0.3), (0, -0.42, 0), 0.62, 0.1)
disc(pod, glow("#4ef7ff"), 0.42, 0.2, (0, -0.42, 0))
tube(pod, mat("#2a1a55", 0.3), [(0.7, 0, 0), (1.5, 0, 0)], [0.32, 0.26], 14, caps=False)

# ---------------------------------------------------------------- gunship, pickups and hats
gun = empty("gunship")
hullM, trim = mat("#d8574a", 0.55), metal("#ffcf3f", 0.35)
fuse(gun, hullM, [((-0.1, 0, 0.1), (1.35, 0.72, 0.68)), ((0.85, 0, 0.0), (0.66, 0.6, 0.56)), ((-1.15, 0, 0.16), (0.6, 0.42, 0.4))], 0.06)
fuse(gun, mat("#f6e3c0", 0.7), [((0.05, -0.02, -0.55), (0.85, 0.5, 0.34)), ((0.6, -0.02, -0.5), (0.4, 0.42, 0.28))], 0.06)
for x, w in ((-0.55, 0.69), (0.35, 0.72)):
    ring(gun, trim, (x, 0, 0.1), w, 0.07, rot=(0, 0, math.pi / 2))
for x, z, c in ((-0.95, 0.38, "#4aa3c4"), (-0.1, 0.42, "#f3a63b"), (-0.2, -0.02, "#7cc26a")):
    slab(gun, mat(c, 0.7), 0.42, 0.34, 0.12, (x, -0.66 if x > -0.5 else -0.42, z))
for x in (-0.5, -0.1, 0.3):
    disc(gun, mat("#2a1a55", 0.3), 0.13, 0.12, (x, -0.5, -0.55))
    disc(gun, glow("#ffd37a"), 0.09, 0.14, (x, -0.52, -0.55))
eyes = empty("gunship__eyes", gun, (0.98, -0.52, 0.2))
for dx, r in ((-0.2, 0.23), (0.24, 0.2)):
    eye(eyes, (dx, 0.02, 0), r, lid="#a83c34", iris="#e88a12")
brow(gun, 0.76, -0.72, 0.54, 0.22, -0.13)
brow(gun, 1.22, -0.68, 0.52, 0.2, 0.13)
ball(gun, mat("#5a0f22"), (1.06, -0.5, -0.22), (0.34, 0.14, 0.14))
for x in (0.88, 1.06, 1.24):
    tube(gun, mat("#fffdf6", 0.3), [(x, -0.62, -0.12), (x, -0.64, -0.26)], [0.07, 0.012], 8, caps=False)
plate(gun, mat("#4aa3c4", 0.6), [(-1.2, 0.35), (-0.75, 0.55), (-1.25, 1.2), (-1.7, 1.15)], 0.16)
plate(gun, mat("#4aa3c4", 0.6), [(-1.2, 0.0), (-0.8, -0.2), (-1.3, -0.75), (-1.7, -0.65)], 0.16)
for name, y in (("gunship__wingL", -0.4), ("gunship__wingR", 0.4)):
    w = empty(name, gun, (-1.72, y * 0.3, 0.16))
    for a in (0.0, math.pi):
        plate(w, trim, [(0.05, 0.02), (0.1, 0.62), (-0.1, 0.62), (-0.05, 0.02)], 0.1).rotation_euler = (0, a, 0)
    ball(w, mat("#2a1a55", 0.3), (0, 0, 0), (0.15, 0.15, 0.15), sub=2)

leafM, stemM = mat("#3fbf4a", 0.6), mat("#6b4a22", 0.8)


def shine(parent, x, z, r=0.16, y=-0.8):
    ball(parent, mat("#ffffff", 0.2, 0.4), (x, y, z), (r, r * 0.4, r * 0.65), rot=(0, -0.6, 0), sub=2)


cherry = empty("fruit_cherry")
for x, z in ((-0.45, -0.35), (0.48, -0.5)):
    ball(cherry, mat("#f0143c", 0.25), (x, 0, z), (0.56, 0.54, 0.54), 0.03)
    shine(cherry, x - 0.18, z + 0.24, 0.14, -0.46)
    tube(cherry, stemM, [(x, 0, z + 0.45), (x * 0.5, 0, 0.5), (0.1, 0, 0.98)], [0.06, 0.055, 0.07], 8)
ball(cherry, leafM, (0.42, 0, 0.92), (0.36, 0.1, 0.17), rot=(0, 0.3, 0), sub=2)
orange = empty("fruit_orange")
ball(orange, mat("#ff9417", 0.45), (0, 0, -0.08), (0.95, 0.9, 0.9), 0.04)
shine(orange, -0.36, 0.36)
ball(orange, leafM, (0.24, -0.1, 0.9), (0.38, 0.13, 0.15), rot=(0, -0.35, 0), sub=2)
tube(orange, stemM, [(0, 0, 0.75), (0, 0, 1.0)], [0.08, 0.07], 8)
melon = empty("fruit_melon")
arcp = lambda r: [(r * math.cos(a), 0.45 + r * math.sin(a)) for a in (math.pi + i / 16 * math.pi for i in range(17))]
plate(melon, mat("#2f9e4a", 0.5), arcp(1.15), 0.62)
plate(melon, mat("#e9ffd0", 0.5), arcp(1.0), 0.68)
plate(melon, mat("#ff4a5f", 0.45), arcp(0.9), 0.74)
for x, z in ((-0.5, 0.2), (0, 0.18), (0.5, 0.2), (-0.26, -0.14), (0.26, -0.14)):
    ball(melon, mat("#2b1622", 0.3), (x, -0.38, z), (0.06, 0.04, 0.1), sub=2)
grape = empty("fruit_grape")
for x, z in ((-0.5, 0.42), (0, 0.48), (0.5, 0.42), (-0.27, 0.02), (0.27, 0.02), (0, -0.42), (0, -0.82)):
    ball(grape, mat("#8d3fe8", 0.25), (x, 0, z), (0.34, 0.34, 0.34), sub=2)
    shine(grape, x - 0.1, z + 0.14, 0.08, -0.3)
tube(grape, stemM, [(0, 0, 0.7), (0.08, 0, 1.08)], [0.08, 0.06], 8)
ball(grape, leafM, (-0.32, 0, 0.88), (0.36, 0.1, 0.19), rot=(0, 0.3, 0), sub=2)
berry = empty("fruit_berry")
fuse(berry, mat("#ff3355", 0.35), [((0, 0, 0.18), (0.82, 0.7, 0.6)), ((0, 0, -0.3), (0.56, 0.5, 0.6)), ((0, 0, -0.78), (0.24, 0.22, 0.24))], 0.06)
for x, z in ((-0.42, 0.24), (0, 0.3), (0.42, 0.24), (-0.22, -0.06), (0.24, -0.06), (0, -0.4)):
    ball(berry, mat("#ffe27a", 0.4), (x, -0.66 + abs(x) * 0.25 + max(0, -z) * 0.35, z), (0.05, 0.04, 0.08), sub=1)
for i in range(5):
    a = (i - 2) * 0.6
    tube(berry, leafM, [(0, 0, 0.7), (math.sin(a) * 0.6, -0.2, 0.78 + math.cos(a) * 0.18)], [0.14, 0.03], 8)

def five(r):
    return [(z, x) for x, z in star(5, 0.56, r)]


# ---------------------------------------------------------------- special enemies: one silhouette, one trick each
tiki = empty("tiki")
wood, woodDark = mat("#b8713a", 0.75), mat("#7a4524", 0.8)
tube(tiki, wood, [(0, 0, -0.82), (0, 0, -0.7), (0, 0, 0), (0, 0, 0.7), (0, 0, 0.82)], [0.84, 0.96, 0.9, 0.96, 0.84], 28, lump=0.04, caps=False)
for z in (-0.72, 0.72):
    ring(tiki, woodDark, (0, 0, z), 0.95, 0.09, rot=(math.pi / 2, 0, 0))
paint = mat("#ff5d5d", 0.5, 0.1, name="tint")
plate(tiki, paint, [(-0.62, 0.52), (0.78, 0.52), (0.62, 0.22), (0.14, 0.12), (0.08, -0.12), (0.0, 0.12), (-0.46, 0.22)], 0.2, (0, -0.88, 0))
eyes = empty("tiki__eyes", tiki, (0.08, -0.98, 0.16))
for dx in (-0.34, 0.34):
    eye(eyes, (dx, 0, 0), 0.22, lid="#7a4524", iris="#ff9a1f")
plate(tiki, mat("#3a0f18"), [(-0.46, -0.2), (0.64, -0.2), (0.54, -0.58), (-0.36, -0.58)], 0.16, (0, -0.88, 0))
for i in range(4):
    x = -0.3 + i * 0.26
    slab(tiki, mat("#fff6e0", 0.35), 0.2, 0.15, 0.12, (x, -0.98, -0.28 if i % 2 else -0.5))
for x in (-1, 1):
    ball(tiki, woodDark, (x * 0.98, 0, 0.1), (0.16, 0.2, 0.32))
for i, (a, h) in enumerate(((-0.55, 0.3), (0, 0.42), (0.55, 0.3))):
    tube(tiki, leafM if i % 2 else paint, [(a * 0.6, 0, 0.8), (a * 1.0, 0, 0.8 + h * 0.6), (a * 1.35, 0, 0.8 + h)], [0.1, 0.16, 0.03], 8)

shelly = empty("shelly")
shellM, plateG = mat("#3f8f5a", 0.4), mat("#8fd06a", 0.35)
tube(shelly, shellM, [(0, 0, -0.42 + 1.22 * math.sin(k / 8 * math.pi / 2)) for k in range(9)],
     [1.18 * math.cos(k / 8 * math.pi / 2) + 0.03 for k in range(9)], 28, caps=False)
for x, z, r in ((0.0, 0.18, 0.36), (-0.62, -0.02, 0.26), (0.62, -0.02, 0.26), (-0.34, 0.5, 0.2), (0.34, 0.5, 0.2)):
    y = -1.2 * math.sqrt(max(0.05, 1 - (x / 1.2) ** 2 - ((z + 0.42) / 1.25) ** 2))
    n = Vector((x, y * 0.95, z + 0.42)).normalized()
    p = plate(shelly, plateG, [(r * math.cos(i / 6 * math.tau), r * math.sin(i / 6 * math.tau)) for i in range(6)], 0.16, (x, y, z))
    p.rotation_euler = (-n.z * 0.9, 0, math.atan2(n.x, -n.y))
ring(shelly, metal("#ffcf3f"), (0, 0, -0.42), 1.16, 0.13, rot=(math.pi / 2, 0, 0))
for a, z in ((-0.62, 0.66), (0, 0.86), (0.62, 0.66)):
    tube(shelly, mat("#fff0d2", 0.35), [(a * 0.9, 0, z - 0.1), (a * 1.25, 0, z + 0.36)], [0.17, 0.015], 10, caps=False)
ball(shelly, mat("#e8d59a"), (0, 0, -0.5), (1.0, 0.9, 0.2))
head = empty("shelly__head", shelly, (0.95, -0.1, -0.22))
skinG = "#b8e07a"
fuse(head, mat(skinG, 0.55), [((0.1, 0, 0.02), (0.36, 0.3, 0.28)), ((0.42, 0, 0.12), (0.4, 0.36, 0.36))])
for dx, r in ((-0.1, 0.19), (0.24, 0.16)):
    eye(head, (0.42 + dx, -0.3, 0.26), r, lid="#7fb04c", iris="#c9412f")
tube(head, mat("#5a2a1a"), [(0.3, -0.36, -0.02), (0.52, -0.36, -0.06), (0.72, -0.28, 0.02)], [0.025, 0.035, 0.025], 6)
for x in (-0.6, 0.0, 0.55):
    ball(head, mat(skinG, 0.55), (x - 0.95, -0.42, -0.42), (0.24, 0.2, 0.22))

jelly = empty("jelly")
goo = mat("#ff5fd2", 0.12, 0.16, name="tint")
fuse(jelly, goo, [((0, 0, 0.12), (0.94, 0.84, 0.86)), ((0, 0, -0.34), (1.06, 0.92, 0.42))] +
     [((x, -0.1, -0.68 - d), (0.2, 0.2, 0.3)) for x, d in ((-0.72, 0.02), (-0.28, 0.16), (0.2, 0.04), (0.68, 0.14))], 0.06)
ball(jelly, mat("#ffffff", 0.1, 0.5), (-0.42, -0.72, 0.52), (0.24, 0.08, 0.13), rot=(0, -0.6, 0), sub=2)
ball(jelly, mat("#ffffff", 0.1, 0.5), (-0.62, -0.7, 0.24), (0.08, 0.05, 0.07), sub=2)
for x, z in ((0.6, -0.12), (-0.5, -0.3), (0.52, 0.48)):
    ball(jelly, mat("#ffffff", 0.1, 0.3), (x, -0.72, z), (0.08, 0.04, 0.08), sub=2)
eyes = empty("jelly__eyes", jelly, (0.12, -0.8, 0.14))
eye(eyes, (0, 0, 0), 0.4, iris="#6a2bd9")
half = [(0.12 + 0.34 * math.cos(a), -0.32 + 0.2 * math.sin(a)) for a in (math.pi + i / 10 * math.pi for i in range(11))]
plate(jelly, mat("#4a0f3a"), half, 0.12, (0, -0.92, 0))
for x in (0.0, 0.24):
    tube(jelly, mat("#ffffff", 0.3), [(x, -1.0, -0.32), (x, -1.0, -0.43)], [0.05, 0.01], 6, caps=False)
for x in (-0.4, 0.4):
    tube(jelly, mat("#c93fa8", 0.3), [(x * 0.7, 0, 0.88), (x, 0, 1.2), (x * 1.5, 0, 1.36)], [0.06, 0.05, 0.05], 8)
    ball(jelly, glow("#ffe14a"), (x * 1.55, 0, 1.4), (0.13,) * 3, sub=2)

pen = empty("penguin")
navy = "#22315e"
fuse(pen, mat(navy, 0.5), [((-0.1, 0, 0.0), (0.66, 0.56, 0.66)), ((0.16, 0, 0.58), (0.52, 0.48, 0.48)), ((-0.62, 0, -0.18), (0.3, 0.24, 0.2))])
ball(pen, mat("#f7fbff"), (0.12, -0.2, -0.08), (0.48, 0.44, 0.52))
ball(pen, mat("#f7fbff"), (0.3, -0.16, 0.5), (0.36, 0.36, 0.34))
beak(pen, (0.6, -0.12, 0.48), 0.4, 0.17, "#ffb12e")
tube(pen, metal("#ffcf3f"), [(-0.32, -0.14, 0.72), (0.2, -0.52, 0.76), (0.68, -0.2, 0.74)], [0.06, 0.07, 0.06], 8)
eyes = empty("penguin__eyes", pen, (0.34, -0.46, 0.68))
for dx, r in ((-0.17, 0.2), (0.21, 0.18)):
    ring(pen, metal("#ffcf3f"), (0.34 + dx, -0.5, 0.68), r * 1.16, 0.055)
    eye(eyes, (dx, 0.02, 0), r, lid=navy, iris="#1f8fd6")
ring(pen, mat("#e8323c", 0.7), (0.1, 0, 0.26), 0.52, 0.13, rot=(math.pi / 2, 0.15, 0))
for z in (0.3, 0.1):
    tube(pen, mat("#e8323c", 0.7), [(-0.4, -0.1, 0.24), (-0.9, -0.1, z + 0.12), (-1.3, -0.1, z)], [0.12, 0.12, 0.07], 8)
for name, y in (("penguin__wingL", -0.52), ("penguin__wingR", 0.52)):
    wing(name, pen, (-0.08, y, 0.1), [(0.14, 0.12), (-0.2, 0.14), (-0.66, -0.16), (-0.58, -0.32), (-0.1, -0.2)], "#2f4482", 0.18)
sled = mat("#e8323c", 0.3)
tube(pen, sled, [(-1.0, 0, -0.78), (0.7, 0, -0.78), (1.1, 0, -0.66), (1.26, 0, -0.4)], [0.2, 0.24, 0.18, 0.08], 14)
tube(pen, metal("#cfd3ea"), [(-1.5, 0, -0.78), (-1.0, 0, -0.78)], [0.3, 0.22], 14, caps=False)
ball(pen, glow("#ffb12e"), (-1.5, 0, -0.78), (0.1, 0.22, 0.22), sub=2)
for x in (-0.55, 0.05):
    slab(pen, mat("#fff8ee", 0.4), 0.2, 0.34, 0.1, (x, -0.22, -0.78))

gift = empty("gift")
wrap, ribbon = mat("#7b3fe0", 0.4), metal("#ffcf3f")
slab(gift, wrap, 1.7, 1.15, 1.5, (0, 0, -0.42))
slab(gift, ribbon, 0.34, 1.18, 1.56, (0, 0, -0.42))
for x, z in ((-0.55, -0.2), (0.55, -0.2), (-0.55, -0.7), (0.55, -0.7)):
    plate(gift, mat("#ff8ad8", 0.4), [(px * 0.15, pz * 0.15) for px, pz in star(5, 0.5)], 0.08, (x, -0.76, z))
slab(gift, mat("#1d0f33"), 1.5, 0.36, 1.3, (0, 0, 0.26))
for i in range(6):
    x = -0.62 + i * 0.25
    tube(gift, mat("#fffdf6", 0.3), [(x, -0.7, 0.14), (x, -0.72, 0.36)], [0.1, 0.012], 8, caps=False)
lidG = empty("gift__wingL", gift, (-0.8, 0, 0.42))
slab(lidG, wrap, 1.86, 0.36, 1.66, (0.84, 0, 0.16))
slab(lidG, ribbon, 0.34, 0.39, 1.72, (0.84, 0, 0.16))
for dx, r in ((-0.3, 0.24), (0.3, 0.21)):
    eye(lidG, (0.88 + dx, -0.88, 0.2), r, lid="#5a2ab0", iris="#e8323c")
for sx in (-1, 1):
    ring(lidG, mat("#ffb12e", 0.3), (0.84 + sx * 0.34, 0, 0.56), 0.26, 0.11, squash=0.8)
ball(lidG, ribbon, (0.84, 0, 0.48), (0.18,) * 3)
ball(gift, mat("#ff4f7a", 0.4), (0.5, -0.84, 0.06), (0.24, 0.14, 0.34))

# A bug made of a broken picture: torn rows, a bitten-out side and blocks that drift off.
glitch = empty("glitch")
teal, blue, pink, sun = "#19e6a0", "#12b5c9", "#ff4fb0", "#ffd23f"
for x, z, w, h, color in ((0.18, 0.6, 1.0, 0.24, teal), (0.02, 0.36, 1.5, 0.24, teal), (0.2, 0.12, 1.5, 0.24, teal), (-0.12, -0.12, 1.3, 0.24, blue),
                          (0.14, -0.36, 1.36, 0.24, blue), (0.36, -0.6, 0.76, 0.2, "#3a6be0"),
                          (0.64, 0.84, 0.16, 0.26, teal), (0.8, 1.02, 0.24, 0.2, sun),  # its only feeler
                          (0.1, -0.8, 0.18, 0.24, "#3a6be0"), (0.62, -0.86, 0.18, 0.36, "#3a6be0"),
                          (-0.66, 0.66, 0.24, 0.24, pink), (-1.0, 0.3, 0.18, 0.18, sun), (-0.98, -0.2, 0.26, 0.26, blue), (-0.72, -0.62, 0.2, 0.2, pink), (1.06, -0.2, 0.16, 0.16, pink)):
    slab(glitch, mat(color, 0.35), w, h, 0.16, (x, 0, z)).scale = (1, 3, 1)
eyes = empty("glitch__eyes", glitch, (0, -0.3, 0.2))
for x, z, r in ((0.04, 0.02, 0.44), (0.62, 0.1, 0.26)):
    slab(eyes, glow("#ffffff"), r, r, 0.1, (x, 0, z))
    slab(eyes, mat("#2b1650"), r * 0.5, r * 0.5, 0.1, (x + r * 0.14, -0.06, z - r * 0.08))
for x, z in ((0.1, -0.26), (0.3, -0.34), (0.5, -0.26)):
    slab(glitch, mat("#0a2a3a"), 0.21, 0.12, 0.1, (x, -0.26, z))

bandit = empty("bandit")
fuse(bandit, mat("#3d3a5c", 0.55), [((-0.1, 0, -0.14), (0.68, 0.58, 0.58)), ((0.38, 0, 0.4), (0.54, 0.5, 0.48)), ((-0.8, 0, -0.1), (0.4, 0.2, 0.16))])
ball(bandit, mat("#f7f2ea"), (0.1, -0.22, -0.24), (0.46, 0.42, 0.38))
plate(bandit, mat("#14101f", 0.6), [(-0.12, 0.72), (0.4, 0.62), (0.98, 0.7), (0.92, 0.36), (0.6, 0.3), (0.4, 0.42), (0.2, 0.3), (-0.06, 0.38)], 0.2, (0, -0.44, 0))
eyes = empty("bandit__eyes", bandit, (0.42, -0.56, 0.52))
for dx, r in ((-0.2, 0.19), (0.24, 0.17)):
    eye(eyes, (dx, 0, 0), r, lid="#3d3a5c", iris="#ffb400")
beak(bandit, (0.82, -0.1, 0.32), 0.5, 0.19, "#ffcf3f")
for dx, h in ((-0.02, 1.02), (0.16, 1.14)):
    tube(bandit, mat("#6b63a8"), [(0.24, 0, 0.8), (dx, 0, h)], [0.08, 0.05], 8)
fuse(bandit, mat("#c99a5a", 0.85), [((-0.78, 0.0, 0.46), (0.58, 0.5, 0.52)), ((-0.42, -0.06, 0.12), (0.2, 0.2, 0.2))])
ring(bandit, mat("#e8323c", 0.6), (-0.46, -0.04, 0.16), 0.2, 0.06, rot=(math.pi / 2, 0.7, 0))
plate(bandit, metal("#ffc21a"), [(px * 0.26, pz * 0.26) for px, pz in star(5, 0.5)], 0.1, (-0.8, -0.5, 0.46))
for x, z, a in ((-1.02, 0.94, 0.4), (-0.72, 1.02, -0.3), (-0.5, 0.9, 0.2)):
    disc(bandit, metal("#ffc21a"), 0.19, 0.09, (x, -0.1, z)).rotation_euler = (0.3, a, 0)
legs(bandit, -0.1, -0.62, 0.28)
for name, y in (("bandit__wingL", -0.58), ("bandit__wingR", 0.58)):
    wing(name, bandit, (-0.06, y, -0.04), [(0.26, 0.12), (-0.2, 0.3), (-0.8, 0.2), (-0.56, 0.0), (-0.84, -0.18), (-0.36, -0.28), (0.16, -0.18)], "#5a5590", 0.2)

# ---------------------------------------------------------------- power-ups: a badge you can tell apart by outline alone
def badge(name):
    root = empty(name)
    back = [(1.16 * math.cos(i / 40 * math.tau), 1.16 * math.sin(i / 40 * math.tau)) for i in range(40)]
    plate(root, mat("#fffdf0", 0.3), back, 0.34, (0, 0.2, 0))
    plate(root, mat("#ffffff", 0.3, 0.12, name="tint"), [(x * 0.86, z * 0.86) for x, z in back], 0.34, (0, 0.06, 0))
    return root


inkM, whiteM = mat("#2b1650", 0.3), mat("#fffdf6", 0.25)
b = badge("pow_spread")
for a in (-0.6, 0, 0.6):
    c, d = math.cos(a), math.sin(a)
    tube(b, whiteM, [(-0.6, -0.34, 0), (-0.6 + c * 1.0, -0.34, d * 1.0)], [0.1, 0.15], 10)
    head = plate(b, metal("#ffcf3f"), [(0.36, 0), (-0.18, 0.3), (-0.18, -0.3)], 0.26, (-0.6 + c * 1.2, -0.36, d * 1.2))
    head.rotation_euler = (0, -a, 0)
ball(b, inkM, (-0.62, -0.36, 0), (0.24, 0.2, 0.24))
b = badge("pow_thunder")
zigzag = [(0.2, 0.86), (-0.52, -0.1), (-0.06, -0.1), (-0.24, -0.86), (0.54, 0.2), (0.08, 0.2)]
plate(b, inkM, [(x * 1.2, z * 1.14) for x, z in zigzag], 0.2, (0, -0.26, 0))
plate(b, metal("#ffd62e"), zigzag, 0.34, (0, -0.42, 0))
b = badge("pow_rocket")
shaft = empty("tmp", b)
tube(b, mat("#ff4a3a", 0.3), [(-0.42, -0.4, -0.42), (0.2, -0.4, 0.2)], [0.32, 0.34], 16, caps=False)
tube(b, whiteM, [(0.18, -0.4, 0.18), (0.46, -0.4, 0.46), (0.78, -0.4, 0.78)], [0.34, 0.26, 0.03], 16)
disc(b, metal("#ffcf3f"), 0.2, 0.1, (0.04, -0.74, 0.04))
disc(b, glow("#4ef7ff"), 0.13, 0.12, (0.04, -0.76, 0.04))
for o in ([(-0.62, 0.12), (-0.16, 0.22), (-0.34, -0.1), (-0.72, -0.26)], [(0.12, -0.62), (0.22, -0.16), (-0.1, -0.34), (-0.26, -0.72)]):
    plate(b, inkM, o, 0.16, (0, -0.4, 0))
ball(b, glow("#ffb12e"), (-0.6, -0.4, -0.6), (0.2, 0.18, 0.2), sub=2)
bpy.data.objects.remove(shaft)
b = badge("pow_sonic")
tube(b, whiteM, [(-0.56, -0.4, 0), (-0.2, -0.4, 0), (0.24, -0.4, 0), (0.42, -0.4, 0)], [0.2, 0.24, 0.52, 0.6], 20, caps=False)
ring(b, metal("#ffcf3f"), (0.42, -0.4, 0), 0.6, 0.07, rot=(0, 0, math.pi / 2))
ball(b, inkM, (-0.6, -0.4, 0), (0.17, 0.24, 0.24))
tube(b, inkM, [(-0.3, -0.4, -0.2), (-0.38, -0.4, -0.6)], [0.12, 0.11], 10)
for r in (0.26, 0.46):
    pts = [(0.62 + r * math.cos(a), -0.42, r * math.sin(a)) for a in (-0.8 + i / 8 * 1.6 for i in range(9))]
    tube(b, glow("#fff3b0"), pts, [0.05] * 9, 8)
b = badge("pow_twin")
for x, z, c, l in ((-0.32, 0.34, "#22c3ee", "#8fe6ff"), (0.32, -0.34, "#ff5fa8", "#ffb0d4")):
    tri = [(0.52, 0), (-0.34, 0.44), (-0.34, -0.44)]
    plate(b, mat(c, 0.35), tri, 0.4, (x, -0.4, z))
    plate(b, mat(l, 0.35), [(px * 0.66 - 0.02, pz * 0.66) for px, pz in tri], 0.12, (x, -0.6, z))
    for dx in (-0.12, 0.08):
        eye(b, (x + dx, -0.68, z + 0.03), 0.09)
b = badge("pow_boomerang")
for sx in (-1, 1):
    tube(b, metal("#ffcf3f"), [(0, -0.42, 0.52), (sx * 0.34, -0.42, 0.22), (sx * 0.78, -0.42, -0.5)], [0.24, 0.23, 0.13], 12)
    ring(b, mat("#e8323c", 0.4), (sx * 0.52, -0.42, -0.06), 0.21, 0.055, rot=(math.pi / 2, sx * 0.55, 0))
boom = empty("boomerang")
for sx in (-1, 1):
    tube(boom, metal("#ffcf3f"), [(0, 0, 0.5), (sx * 0.4, 0, 0.16), (sx * 0.95, 0, -0.6)], [0.27, 0.25, 0.13], 12)
    ring(boom, mat("#e8323c", 0.4), (sx * 0.62, 0, -0.14), 0.22, 0.07, rot=(math.pi / 2, sx * 0.55, 0))

magnet = empty("item_magnet")
arcm = [(0.62 * math.cos(a), 0, 0.12 + 0.62 * math.sin(a)) for a in (i / 12 * math.pi for i in range(13))]
tube(magnet, mat("#e8323c", 0.25), [(0.62, 0, -0.36)] + arcm + [(-0.62, 0, -0.36)], [0.3] * 15, 14, caps=False)
for x in (-0.62, 0.62):
    tube(magnet, metal("#cfd3ea"), [(x, 0, -0.36), (x, 0, -0.8)], [0.31, 0.31], 14, caps=False)
    tube(magnet, glow("#8ff0ff"), [(x - 0.12, 0, -0.94), (x + 0.1, 0, -1.04), (x - 0.08, 0, -1.14), (x + 0.1, 0, -1.26)], [0.045] * 4, 6)
eyes = empty("item_magnet__eyes", magnet, (0, -0.3, 0.66))
for dx in (-0.22, 0.22):
    eye(eyes, (dx, 0, 0), 0.19)
tnt = empty("item_tnt")
for x, y in ((-0.42, -0.1), (0, -0.3), (0.42, -0.1)):
    tube(tnt, mat("#f0283c", 0.35), [(x, y, -0.85), (x, y, 0.62)], [0.27, 0.27], 16, caps=False)
    ball(tnt, mat("#ffd9c2", 0.7), (x, y, 0.62), (0.26, 0.26, 0.05), sub=2)
    tube(tnt, mat("#d9b98a"), [(x, y, 0.62), (x * 0.5, y, 0.95), (0.1, -0.2, 1.1)], [0.045] * 3, 6)
slab(tnt, inkM, 1.42, 0.5, 0.92, (0, -0.12, -0.12))
eyes = empty("item_tnt__eyes", tnt, (0, -0.62, -0.06))
for dx in (-0.26, 0.26):
    eye(eyes, (dx, 0, 0), 0.21, lid="#f0283c")
ball(tnt, glow("#ffd23f"), (0.12, -0.2, 1.18), (0.2,) * 3, sub=2)

# ---------------------------------------------------------------- more treats
banana = empty("fruit_banana")
bend = [(-0.86 + 0.1 * k + 0.09 * k, 0, 0.62 - 1.35 * math.sin((k + 1) / 10 * math.pi) ** 0.9) for k in range(9)]
tube(banana, mat("#ffd92e", 0.4), bend, [0.13, 0.24, 0.32, 0.37, 0.38, 0.37, 0.32, 0.24, 0.13], 14)
ball(banana, stemM, (-0.94, 0, 0.36), (0.12, 0.12, 0.18), sub=2)
ball(banana, mat("#6b4a22"), (0.76, 0, 0.34), (0.1, 0.1, 0.12), sub=2)
shine(banana, -0.2, -0.42, 0.15, -0.36)
pine_ = empty("fruit_pineapple")
ball(pine_, mat("#ffae1f", 0.5), (0, 0, -0.32), (0.64, 0.62, 0.78), sub=4)
for row in range(5):
    for k in range(4):
        x, z = -0.42 + k * 0.28 + (row % 2) * 0.14 - 0.06, 0.2 - row * 0.26
        d = 1 - (x / 0.66) ** 2 - ((z + 0.32) / 0.8) ** 2
        if d > 0.12:
            ball(pine_, mat("#d9780f", 0.5), (x, -0.62 * math.sqrt(d), z), (0.075, 0.05, 0.075), sub=2)
for i in range(7):
    a = (i - 3) * 0.36
    tube(pine_, leafM if i % 2 else mat("#2b8f57", 0.6), [(0, 0, 0.32), (math.sin(a) * 0.4, -0.06, 0.78), (math.sin(a) * 0.72, -0.1, 0.72 + math.cos(a) * 0.44)], [0.12, 0.13, 0.02], 8)


def gem(parent, material, r, loc=(0, 0, 0)):
    """A faceted cut stone."""
    bm = bmesh.new()
    rows = [(0.55, 0.62), (1.0, 0.22), (0.0, -1.0)]
    rings = [[bm.verts.new((rr * r * math.cos(k / 8 * math.tau), rr * r * math.sin(k / 8 * math.tau) * 0.8, z * r)) for k in range(8)] for rr, z in rows[:2]]
    tip = bm.verts.new((0, 0, -r))
    bm.faces.new(rings[0])
    for k in range(8):
        bm.faces.new((rings[0][k], rings[1][k], rings[1][(k + 1) % 8], rings[0][(k + 1) % 8]))
        bm.faces.new((rings[1][k], tip, rings[1][(k + 1) % 8]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    o = obj(bm, parent, material, loc)
    for p in o.data.polygons:
        p.use_smooth = False
    return o


diamond = empty("fruit_gem")
gem(diamond, mat("#38d9ff", 0.08, 0.12), 1.05, (0, 0, 0.15))
shine(diamond, -0.3, 0.44, 0.14, -0.78)

egg = empty("egg")
turn = [i / 16 * math.pi for i in range(17)]
tube(egg, mat("#fff1d0", 0.35), [(0, 0, 0.06 - 1.08 * math.cos(a)) for a in turn],
     [max(0.01, 0.86 * math.sin(a) * (1 - 0.14 * -math.cos(a))) for a in turn], 32, caps=False)
for x, z, r in ((-0.5, 0.5, 0.15), (0.46, -0.52, 0.18), (-0.42, -0.5, 0.12), (0.34, 0.74, 0.11)):
    ball(egg, mat("#ff8a5c", 0.5), (x, -0.5, z), (r, 0.2, r), sub=2)
eyes = empty("egg__eyes", egg, (0.02, -0.74, 0.12))
for side in (-1, 1):
    eye(eyes, (side * 0.25, 0, 0), 0.2, lid="#e0c89a", iris="#d9531e")
    brow(egg, 0.02 + side * 0.25, -0.88, 0.42, 0.18, side * 0.1)
ball(egg, mat("#3a0f28"), (0.02, -0.76, -0.28), (0.16, 0.08, 0.11), sub=2)

# Hats: base at z=0, worn on top of the hero.
party = empty("hat_party")
tube(party, mat("#ff4f9a", 0.5), [(0, 0, 0), (0, 0, 1.0)], [0.46, 0.04], 18, caps=False)
for z in (0.22, 0.52):
    ring(party, mat("#ffe14a", 0.4), (0, 0, z), 0.46 - z * 0.42, 0.05, rot=(math.pi / 2, 0, 0))
ball(party, mat("#38d9ff", 0.6), (0, 0, 1.04), (0.16, 0.16, 0.16), 0.05)
propeller = empty("hat_propeller")
for i, c in enumerate(("#ff5c5c", "#ffd23f", "#38b6ff", "#4fe88a")):
    ball(propeller, mat(c, 0.6), (-0.27 + i * 0.18, 0, 0.1), (0.24, 0.5 - abs(i - 1.5) * 0.06, 0.38 - abs(i - 1.5) * 0.05), sub=2)
ball(propeller, mat("#ff5c5c", 0.6), (0.52, -0.05, 0.02), (0.36, 0.4, 0.07))
tube(propeller, metal("#cfd3ea", 0.3), [(0, 0, 0.4), (0, 0, 0.66)], [0.05, 0.05], 8)
w = empty("hat_propeller__wingL", propeller, (0, 0, 0.68))
slab(w, mat("#ffd23f", 0.4), 1.0, 0.09, 0.2)
top = empty("hat_top")
tube(top, mat("#2b1a4a", 0.4), [(0, 0, 0), (0, 0, 0.85)], [0.4, 0.46], 20, caps=False)
tube(top, mat("#2b1a4a", 0.4), [(0, 0, -0.03), (0, 0, 0.05)], [0.72, 0.72], 24, caps=False)
tube(top, mat("#ff4f86", 0.4), [(0, 0, 0.07), (0, 0, 0.24)], [0.425, 0.435], 20, caps=False)
viking = empty("hat_viking")
ball(viking, metal("#9fb0c9", 0.3), (0, 0, 0.06), (0.56, 0.52, 0.44))
ring(viking, metal("#c98a2b", 0.4), (0, 0, 0.04), 0.54, 0.09, rot=(math.pi / 2, 0, 0))
for sx in (-1, 1):
    tube(viking, mat("#fff2d6", 0.4), [(sx * 0.48, 0, 0.18), (sx * 0.85, 0, 0.3), (sx * 0.92, 0, 0.78)], [0.17, 0.13, 0.02], 10)
wizard = empty("hat_wizard")
tube(wizard, mat("#5a3fe0", 0.6), [(0, 0, 0), (-0.02, 0, 0.55), (-0.2, 0, 1.0), (-0.5, 0, 1.18)], [0.44, 0.27, 0.13, 0.03], 18, caps=False)
tube(wizard, mat("#5a3fe0", 0.6), [(0, 0, -0.03), (0, 0, 0.05)], [0.78, 0.74], 24, caps=False)
tube(wizard, metal("#ffcf3f", 0.35), [(0, 0, 0.07), (0, 0, 0.19)], [0.445, 0.41], 18, caps=False)
plate(wizard, mat("#ffe14a", 0.3, 0.4), [(x * 0.15, z * 0.15) for x, z in five(1)], 0.08, (0.02, -0.36, 0.42))


def chef_hat(parent):
    fuse(parent, mat("#ffffff", 0.8), [((x, 0, z), (r, r, r * 0.8)) for x, z, r in ((-0.32, 0.6, 0.34), (0.32, 0.6, 0.34), (0, 0.72, 0.4), (0, 0.4, 0.38))], 0.06)
    tube(parent, mat("#f1f4ff", 0.7), [(0, 0, 0), (0, 0, 0.36)], [0.42, 0.42], 20, caps=False)


chef_hat(empty("hat_chef"))
crown = empty("hat_crown")
goldM = metal("#ffc21a", 0.22)
ring(crown, goldM, (0, 0, 0.08), 0.46, 0.13, rot=(math.pi / 2, 0, 0))
for i in range(6):
    a = i / 6 * math.tau
    tube(crown, goldM, [(math.cos(a) * 0.46, math.sin(a) * 0.46, 0.1), (math.cos(a) * 0.54, math.sin(a) * 0.54, 0.62)], [0.17, 0.03], 8)
    ball(crown, mat(["#ff2a55", "#38d9ff", "#4fe88a"][i % 3], 0.2, 0.2), (math.cos(a) * 0.55, math.sin(a) * 0.55, 0.66), (0.09,) * 3, sub=2)


def cowboy_hat(parent):
    leather = mat("#a8622c", 0.6)
    tube(parent, leather, [(0, 0, 0), (0, 0, 0.35), (0, 0, 0.62), (0, 0, 0.7)], [0.47, 0.42, 0.36, 0.2], 20, caps=False)
    for sx in (-1, 1):
        ball(parent, leather, (sx * 0.2, 0, 0.62), (0.22, 0.34, 0.16), sub=3)
        tube(parent, leather, [(0, 0, 0.02), (sx * 0.6, 0, 0.02), (sx * 0.98, 0, 0.26)], [0.2, 0.17, 0.09], 12)
    ball(parent, leather, (0, 0, 0.02), (0.82, 0.62, 0.09))
    tube(parent, mat("#e8323c", 0.5), [(0, 0, 0.09), (0, 0, 0.22)], [0.48, 0.46], 20, caps=False)
    plate(parent, metal("#ffcf3f", 0.3), [(x * 0.17, z * 0.17) for x, z in five(1)], 0.08, (0, -0.49, 0.18))


cowboy_hat(empty("hat_cowboy"))
cake = empty("hat_cake")
tube(cake, mat("#ffb3d1", 0.6), [(0, 0, 0), (0, 0, 0.42)], [0.56, 0.54], 22, caps=False)
ball(cake, mat("#fffaf0", 0.5), (0, 0, 0.42), (0.6, 0.58, 0.13))
for i in range(9):
    a = i / 9 * math.tau
    ball(cake, mat("#fffaf0", 0.5), (math.cos(a) * 0.53, math.sin(a) * 0.52, 0.33 - (i % 3) * 0.05), (0.13, 0.13, 0.17), sub=2)
    ball(cake, mat(["#38d9ff", "#ffe14a", "#4fe88a"][i % 3], 0.4), (math.cos(a) * 0.36, math.sin(a) * 0.34, 0.54), (0.06,) * 3, sub=2)
tube(cake, mat("#38b6ff", 0.5), [(0, 0, 0.45), (0, 0, 0.9)], [0.08, 0.08], 10)
ball(cake, glow("#ffd23f"), (0, 0, 1.06), (0.11, 0.11, 0.17), sub=2)
halo = empty("hat_halo")
ring(halo, glow("#ffe98a"), (0, 0, 0.42), 0.55, 0.1, rot=(math.pi / 2 - 0.35, 0, 0))
HATS = ["hat_party", "hat_propeller", "hat_chef", "hat_viking", "hat_top", "hat_wizard", "hat_crown", "hat_cowboy", "hat_cake", "hat_halo"]

# ---------------------------------------------------------------- costumes: headgear, arms, and both together as the pickup
def tails(parent, color, x, z, moving=None):
    """Two loose ends of cloth behind a knot. With a name they become parts the game can flutter."""
    ball(parent, mat(color, 0.6), (x, 0, z), (0.16, 0.2, 0.16), sub=2)
    for side, drop in (("wingL", 0.06), ("wingR", -0.3)):
        end = empty(f"{moving}__{side}", parent, (x, 0, z)) if moving else parent
        dx, dz = (0, 0) if moving else (x, z)
        plate(end, mat(color, 0.6), [(dx, dz + 0.1), (dx - 0.5, dz + 0.2 + drop), (dx - 1.05, dz + 0.16 + drop), (dx - 0.92, dz + drop),
                                     (dx - 1.08, dz - 0.16 + drop), (dx - 0.5, dz - 0.08 + drop), (dx, dz - 0.1)], 0.1)


def headband(parent, moving=None):
    band = ring(parent, mat("#f0283c", 0.55), (0, 0, 0.68), 0.7, 0.07, rot=(math.pi / 2, 0, 0), squash=0.92)
    band.scale = (1, 2.0, 1)
    tails(parent, "#f0283c", -0.76, 0.68, moving)


def machine_gun(parent):
    steel, dark = metal("#7d86a8", 0.3), mat("#38304f", 0.45)
    slab(parent, dark, 1.0, 0.42, 0.36, (0.1, 0, 0))
    slab(parent, mat("#5f8a4a", 0.6), 0.5, 0.46, 0.4, (0.1, -0.04, -0.36))
    tube(parent, steel, [(0.55, 0, 0.04), (1.35, 0, 0.04)], [0.17, 0.17], 14, caps=False)
    for x in (0.72, 0.92, 1.12):
        ring(parent, dark, (x, 0, 0.04), 0.18, 0.035, rot=(0, 0, math.pi / 2))
    tube(parent, dark, [(1.3, 0, 0.04), (1.75, 0, 0.04)], [0.09, 0.09], 12, caps=False)
    tube(parent, steel, [(1.66, 0, 0.04), (1.86, 0, 0.04)], [0.12, 0.16], 14, caps=False)
    plate(parent, mat("#a8622c", 0.6), [(-0.36, 0.14), (-0.36, -0.12), (-0.95, -0.32), (-0.95, 0.1)], 0.24)
    tube(parent, dark, [(-0.2, 0, 0.26), (0.0, 0, 0.42), (0.34, 0, 0.42), (0.46, 0, 0.24)], [0.05] * 4, 8)
    for i in range(7):  # the ammo belt
        a = i / 6
        x, z = 0.0 - 0.75 * a, 0.02 - 1.0 * a + 0.42 * a * a
        tube(parent, metal("#ffc21a", 0.25), [(x - 0.03, -0.24, z + 0.11), (x + 0.03, -0.42, z - 0.05)], [0.075, 0.05], 8)


def kabuto(parent):
    lacquer, trim = mat("#c4243c", 0.35), metal("#ffc93a", 0.22)
    ball(parent, mat("#3b3f7a", 0.35), (0, 0, 0.06), (0.62, 0.58, 0.5))
    for z, r in ((0.0, 0.66), (-0.13, 0.78), (-0.26, 0.9)):
        tube(parent, lacquer, [(0, 0, z + 0.1), (0, 0, z - 0.05)], [r - 0.1, r], 24, caps=False)
    ring(parent, trim, (0, 0, 0.09), 0.61, 0.06, rot=(math.pi / 2, 0, 0))
    ball(parent, trim, (0, 0, 0.58), (0.1, 0.1, 0.1), sub=2)
    for sx in (-1, 1):
        plate(parent, trim, [(sx * 0.04, 0.14), (sx * 0.34, 0.42), (sx * 0.5, 0.78), (sx * 0.48, 1.22), (sx * 0.76, 0.76), (sx * 0.6, 0.32), (sx * 0.28, 0.06)][::sx], 0.12, (0, -0.6, 0.06))
    disc(parent, trim, 0.17, 0.14, (0, -0.64, 0.2))


def katana(parent):
    tube(parent, mat("#3b3f7a", 0.6), [(-0.42, 0, -0.03), (0.2, 0, 0)], [0.1, 0.1], 10)
    for x in (-0.3, -0.14, 0.02):
        ring(parent, mat("#fff4dc", 0.5), (x, 0, -0.02), 0.1, 0.025, rot=(0, 0.5, math.pi / 2))
    ring(parent, metal("#ffc93a", 0.22), (0.24, 0, 0), 0.15, 0.07, rot=(0, 0, math.pi / 2))
    spine = [(0.26 + i * 0.25, 0.1 + 0.018 * i * i / 2) for i in range(8)]
    edge = [(x + 0.03, z - 0.2 + 0.004 * i) for i, (x, z) in enumerate(spine)]
    plate(parent, metal("#e4ecff", 0.15), spine + [(2.3, 0.62)] + edge[::-1], 0.1)
    plate(parent, glow("#dff6ff"), [(x, z + 0.07) for x, z in edge] + [(2.26, 0.58)] + edge[::-1], 0.13)


def hood(parent, moving=None):
    cloth = mat("#4a4fa0", 0.7)
    for cut, keep in ((0.46, 1), (-0.1, -1)):  # open around the eyes
        bm = bmesh.new()
        bmesh.ops.create_icosphere(bm, subdivisions=4, radius=1)
        bmesh.ops.scale(bm, vec=(0.98, 0.76, 1.0), verts=bm.verts)
        bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=(0, 0, cut), plane_no=(0, 0, keep), clear_inner=True)
        obj(bm, parent, cloth)
        ring(parent, mat("#7f86e0", 0.6), (0, 0, cut), 0.98 * math.sqrt(1 - cut * cut), 0.055, rot=(math.pi / 2, 0, 0), squash=0.78)
    tails(parent, "#4a4fa0", -0.92, 0.46, moving)


def kunai(parent):
    plate(parent, metal("#dfe6ff", 0.18), [(1.2, 0), (0.24, 0.36), (0.0, 0), (0.24, -0.36)], 0.2)
    plate(parent, mat("#ffffff", 0.3, 0.3), [(1.02, 0.02), (0.3, 0.24), (0.2, 0.02)], 0.24)
    tube(parent, mat("#3a2f66", 0.6), [(0.08, 0, 0), (-0.62, 0, 0)], [0.11, 0.11], 10)
    ring(parent, metal("#dfe6ff", 0.2), (-0.82, 0, 0), 0.2, 0.07)


def fried_egg(parent, x=0, y=0, k=1.0):
    fuse(parent, mat("#fffdf4", 0.4), [((x + dx * k, y, z * k), (r * k, 0.16 * k, r * k)) for dx, z, r in
                                       ((0, 0, 0.62), (0.44, 0.24, 0.4), (-0.4, 0.34, 0.38), (-0.3, -0.42, 0.42), (0.36, -0.4, 0.36))], 0.06 * k)
    ball(parent, mat("#ffb51f", 0.2), (x, y - 0.14 * k, 0), (0.36 * k, 0.22 * k, 0.36 * k))
    ball(parent, mat("#ffffff", 0.2, 0.5), (x - 0.12 * k, y - 0.34 * k, 0.14 * k), (0.08 * k, 0.04 * k, 0.06 * k), sub=2)


def frying_pan(parent):
    iron = mat("#4a4468", 0.35)
    tube(parent, mat("#d9483a", 0.5), [(-0.3, 0, 0), (0.55, 0, 0)], [0.12, 0.09], 12)
    disc(parent, iron, 0.74, 0.26, (1.25, 0, 0))
    ring(parent, metal("#aab2d0", 0.25), (1.25, -0.08, 0), 0.72, 0.08)
    fried_egg(parent, 1.25, -0.2, 0.6)


def revolver(parent):
    steel = metal("#c3cbe6", 0.22)
    plate(parent, mat("#8a4a26", 0.55), [(0.12, 0.08), (-0.26, 0.12), (-0.5, -0.62), (-0.12, -0.68)], 0.24)
    slab(parent, steel, 0.7, 0.34, 0.26, (0.2, 0, 0.12))
    tube(parent, steel, [(0.5, 0, 0.2), (1.45, 0, 0.2)], [0.12, 0.12], 14, caps=False)
    tube(parent, metal("#8790b5", 0.3), [(0.06, 0, 0.12), (0.5, 0, 0.12)], [0.24, 0.24], 8, caps=False)
    tube(parent, steel, [(-0.14, 0, 0.24), (-0.28, 0, 0.44)], [0.07, 0.05], 8)
    ring(parent, steel, (0.16, 0, -0.18), 0.15, 0.04)


def costume(name, head, head_at, arms, arms_at, arms_turn, size=0.8):
    root = empty(name)
    for part, build, loc, turn, scale in (("arms", arms, arms_at, arms_turn, size), ("head", head, head_at, 0, 0.95)):
        holder = empty(f"{name}__{part}", root, loc)
        holder.rotation_euler, holder.scale = (0, turn, 0), (scale,) * 3
        build(holder)


headband(empty("headband"), "headband")
hood(empty("hood"), "hood")
for build in (machine_gun, kabuto, katana, kunai, fried_egg, frying_pan, revolver):
    build(empty(build.__name__))
costume("pow_commando", headband, (0.3, -0.1, -0.1), machine_gun, (-0.25, -0.3, -0.3), -0.35, 0.85)
costume("pow_samurai", kabuto, (0, -0.5, 0.0), katana, (-0.85, 0, -0.75), -0.5, 0.95)
costume("pow_ninja", hood, (0, 0.1, 0.15), kunai, (-0.3, -0.95, -0.35), -0.6, 0.85)
costume("pow_chef", chef_hat, (0.1, 0, 0.05), frying_pan, (-0.95, -0.4, -0.7), -0.25, 0.9)
costume("pow_cowboy", cowboy_hat, (0, 0, 0.15), revolver, (-0.45, -0.4, -0.55), -0.2, 0.95)

slash = empty("slash")
for color, thin, y in (("#8fe0ff", 0.42, 0.05), ("#ffffff", 0.24, -0.05)):
    arc = [i / 20 * 2.7 - 1.35 for i in range(21)]
    outer = [(math.cos(a), math.sin(a)) for a in arc]
    inner = [(math.cos(a) - thin * math.cos(a / 1.35 * math.pi / 2), math.sin(a) * 0.98) for a in arc[1:-1]]
    plate(slash, glow(color), outer + inner[::-1], 0.04, (0, y, 0))
COSTUMES = ["pow_commando", "pow_samurai", "pow_ninja", "pow_chef", "pow_cowboy"]

# ---------------------------------------------------------------- letters and capsules
STROKES = {
    "s": [[(0.46, 0.5), (0.3, 0.68), (0.06, 0.76), (-0.2, 0.74), (-0.4, 0.6), (-0.46, 0.4), (-0.36, 0.2), (0, 0.02), (0.34, -0.14), (0.47, -0.36), (0.42, -0.58), (0.2, -0.74), (-0.06, -0.77), (-0.32, -0.7), (-0.5, -0.5)]],
    "h": [[(-0.44, 0.74), (-0.44, -0.74)], [(0.44, 0.74), (0.44, -0.74)], [(-0.44, 0), (0.44, 0)]],
    "a": [[(-0.52, -0.74), (0, 0.76), (0.52, -0.74)], [(-0.3, -0.24), (0.3, -0.24)]],
    "p": [[(-0.4, -0.74), (-0.4, 0.72), (0.08, 0.72), (0.32, 0.64), (0.45, 0.47), (0.45, 0.27), (0.32, 0.1), (0.08, 0.02), (-0.36, 0.02)]],
    "e": [[(0.42, 0.72), (-0.4, 0.72), (-0.4, -0.72), (0.42, -0.72)], [(-0.4, 0), (0.28, 0)]],
}
for (letter, strokes), c in zip(STROKES.items(), ("#ff4f7a", "#ff9a2e", "#ffd23f", "#4fe88a", "#38b6ff")):
    root = empty(f"letter_{letter}")
    for points in strokes:
        tube(root, mat(c, 0.25), [(x, 0, z) for x, z in points], [0.24] * len(points), 14)
double = empty("item_double")
for points in ([(-0.98, 0.3), (-0.3, -0.62)], [(-0.3, 0.3), (-0.98, -0.62)],
               [(0.08, 0.42), (0.36, 0.72), (0.74, 0.6), (0.8, 0.26), (0.12, -0.6), (0.92, -0.62)]):
    tube(double, mat("#4fe88a", 0.25), [(x, 0, z) for x, z in points], [0.19] * len(points), 12)
capsule = empty("capsule")
ball(capsule, mat("#ff4f9a", 0.2), (0, 0, 0), (0.9, 0.9, 0.9), sub=4)
dome = [i / 8 * math.pi / 2 for i in range(9)]
tube(capsule, mat("#fff8ec", 0.15), [(0, 0, 0.94 * math.sin(a)) for a in dome], [max(0.02, 0.94 * math.cos(a)) for a in dome], 32, caps=False)
ring(capsule, metal("#ffc21a", 0.22), (0, 0, 0), 0.94, 0.1, rot=(math.pi / 2, 0, 0))
plate(capsule, metal("#ffcf3f", 0.25), [(x * 0.42, z * 0.42) for x, z in five(1)], 0.2, (0, -0.94, 0))
shine(capsule, -0.4, 0.56, 0.16, -0.68)

# ---------------------------------------------------------------- bullets and icons
spike = empty("spike")
ball(spike, mat("#f0143c", 0.35), (0, 0, 0), (0.7, 0.7, 0.7), sub=3)
bm = bmesh.new()
bmesh.ops.create_icosphere(bm, subdivisions=1, radius=1)
tips = [v.co.copy() for v in bm.verts]
bm.free()
for d in tips:
    tube(spike, mat("#ff3a58", 0.35), [d * 0.5, d * 1.18], [0.27, 0.02], 8, caps=False)



def coin(name, face):
    root = empty(name)
    disc(root, metal("#ffb400", 0.2), 0.94, 0.36)
    ring(root, metal("#ffc93a", 0.18), (0, 0, 0), 0.96, 0.14)
    disc(root, mat(face, 0.3), 0.8, 0.44)
    for i in range(16):
        a = i / 16 * math.tau
        ball(root, metal("#ffe9a0", 0.2), (math.cos(a) * 0.96, -0.13, math.sin(a) * 0.96), (0.045,) * 3, sub=1)
    return root


plate(coin("coin", "#ffcf3f"), mat("#fff6c8", 0.25), [(x * 0.56, z * 0.56) for x, z in five(1)], 0.22, (0, -0.24, 0))
gem(coin("coin_gem", "#ff4f9a"), mat("#ffd0ea", 0.08, 0.1), 0.52, (0, -0.3, 0.08))
ice = coin("coin_ice", "#2f9be8")
for k in range(3):
    a = k / 3 * math.pi + math.pi / 2
    c, d = math.cos(a), math.sin(a)
    tube(ice, mat("#f2fdff", 0.15, 0.1), [(-c * 0.56, -0.28, -d * 0.56), (c * 0.56, -0.28, d * 0.56)], [0.075, 0.075], 8)
    for e in (-1, 1):
        for b in (-0.7, 0.7):
            tube(ice, mat("#f2fdff", 0.15, 0.1), [(e * c * 0.32, -0.28, e * d * 0.32), (e * c * 0.32 + e * 0.2 * math.cos(a + b), -0.28, e * d * 0.32 + e * 0.2 * math.sin(a + b))], [0.05, 0.05], 6)

bomb = empty("bomb")
ball(bomb, mat("#33254f", 0.25), (0, 0, 0), (1, 1, 1), sub=4)
ring(bomb, glow("#ff3b4e"), (0, 0, 0), 1.0, 0.1, rot=(math.pi / 2, 0, 0))
ball(bomb, mat("#fffdf6", 0.2), (-0.36, -0.78, 0.42), (0.2, 0.08, 0.13), sub=2)
tube(bomb, metal("#8f8ab3", 0.4), [(0, 0, 0.9), (0, 0, 1.12)], [0.28, 0.28], 12, caps=False)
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
plate(bolt, metal("#ffc21a", 0.25), [(0.28, 1.1), (-0.66, -0.12), (-0.08, -0.12), (-0.3, -1.1), (0.7, 0.24), (0.1, 0.24)], 0.5)
trophy = empty("trophy")
tube(trophy, metal("#ffc21a", 0.25), [(0, 0, 0.9), (0, 0, 0.4), (0, 0, -0.05), (0, 0, -0.4)], [0.62, 0.56, 0.3, 0.12], 24, caps=False)
ball(trophy, mat("#8a5a10"), (0, 0, 0.88), (0.54, 0.54, 0.06))
for x in (-0.66, 0.66):
    ring(trophy, metal("#ffc21a", 0.25), (x, 0, 0.5), 0.28, 0.08)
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

storm = empty("storm")
fuse(storm, mat("#5b4a8c", 0.7), [((-0.1, 0, 0.1), (0.62, 0.5, 0.56)), ((-0.68, 0, -0.1), (0.42, 0.38, 0.36)), ((0.6, 0, -0.04), (0.5, 0.42, 0.42)),
                                  ((0.28, 0, 0.42), (0.4, 0.36, 0.34)), ((0, 0, -0.26), (0.9, 0.36, 0.24))], 0.05)
eyes = empty("storm__eyes", storm, (-0.24, -0.5, 0.12))
for dx in (-0.23, 0.23):
    eye(eyes, (dx, 0, 0), 0.2, look=(-0.35, 0, 0), lid="#5b4a8c", iris="#e8213f")
brow(storm, -0.48, -0.66, 0.4, 0.18, -0.09)
brow(storm, 0.02, -0.66, 0.4, 0.18, 0.09)
tube(storm, mat("#2b1650"), [(-0.4, -0.5, -0.24), (-0.24, -0.56, -0.18), (-0.06, -0.5, -0.24)], [0.04, 0.05, 0.04], 8)

# ---------------------------------------------------------------- doors and what is behind them
door = empty("door")
edge = [(0.52, 0.98), (-0.52, 0.98), (-0.72, 0.8), (-0.72, -0.8), (-0.52, -0.98), (0.52, -0.98), (0.72, -0.8), (0.72, 0.8)]
rim = [(x, 0, z) for x, z in edge + edge[:2]]
tube(door, mat("#ffffff", 0.3, name="tint"), rim, [0.065] * len(rim), 12, caps=False)
for x, z in edge:
    ball(door, glow("#fff3c4"), (x, -0.07, z), (0.045,) * 3, sub=2)

buddy = empty("buddy")
fuse(buddy, mat("#ffd42e", 0.6), [((0, 0, 0), (0.74, 0.66, 0.7)), ((0.1, 0, 0.42), (0.56, 0.52, 0.5)), ((-0.72, 0, 0.12), (0.24, 0.18, 0.16))], 0.05)
for x, z, lean in ((-0.06, 1.0, -0.14), (0.1, 1.06, 0.04), (0.24, 0.98, 0.18)):
    tube(buddy, mat("#ff9a2e"), [(x, 0, z - 0.2), (x + lean, 0, z + 0.14)], [0.08, 0.03], 8)
tube(buddy, mat("#ff8a1f", 0.4), [(0.56, -0.12, 0.26), (0.98, -0.12, 0.2)], [0.17, 0.03], 12)
tube(buddy, mat("#5a3420", 0.5), [(-0.5, -0.2, 0.62), (0.1, -0.5, 0.74), (0.62, -0.2, 0.62)], [0.09] * 3, 8)
for x in (0.0, 0.4):
    ring(buddy, metal("#d9dcef"), (x, -0.52, 0.5), 0.2, 0.06)
eyes = empty("buddy__eyes", buddy, (0.2, -0.48, 0.5))
for dx in (-0.2, 0.2):
    eye(eyes, (dx, 0, 0), 0.18)
w = empty("buddy__wingL", buddy, (-0.2, -0.6, 0))
ball(w, mat("#ffb81f", 0.6), (-0.12, 0, -0.06), (0.34, 0.12, 0.22), rot=(0, 0.3, 0))
legs(buddy, 0.0, -0.62, 0.22, 0.6)

skull = empty("skull")
fuse(skull, mat("#fff1dc", 0.4), [((0, 0, 0.2), (0.86, 0.66, 0.74)), ((0, -0.06, -0.42), (0.5, 0.46, 0.3))], 0.05)
for x in (-0.34, 0.34):
    ball(skull, mat("#2b1650", 0.6), (x, -0.56, 0.12), (0.26, 0.14, 0.28))
    ball(skull, glow("#ff3b5c"), (x + 0.03, -0.7, 0.12), (0.1, 0.05, 0.11), sub=2)
    tube(skull, mat("#b3122f", 0.35), [(x * 1.7, 0, 0.62), (x * 2.7, 0, 0.94), (x * 2.5, 0, 1.3)], [0.19, 0.13, 0.02], 12)
ball(skull, mat("#2b1650", 0.6), (0, -0.64, -0.18), (0.08, 0.06, 0.11), sub=2)
for x in (-0.24, 0, 0.24):
    slab(skull, mat("#ffffff", 0.3), 0.19, 0.24, 0.16, (x, -0.42, -0.64))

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
    tube(chip, metal("#cfd3ea", 0.3), [(-0.6 + i * 0.3, -0.6, 0.4), (-0.6 + i * 0.3, -0.85, 0.35), (-0.6 + i * 0.3, -0.85, 0)], [0.05] * 3, 6)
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
    tube(crt, metal("#cfd3ea", 0.3), [(0, 0, 1.3), (x * 1.6, 0, 1.9)], [0.04, 0.03], 6)

# ---------------------------------------------------------------- export
here = os.path.dirname(os.path.abspath(__file__))
roots = [o for o in bpy.context.scene.collection.objects if not o.parent]


def bake_shade(root):
    """Paints soft contact shadows and a ground-to-sky gradient into the vertex colours."""
    parts = [o for o in [*root.children, *(c for g in root.children for c in g.children)] if o.type == "MESH"]
    graph = bpy.context.evaluated_depsgraph_get()
    points, faces = [], []
    for o in parts:
        o.data = bpy.data.meshes.new_from_object(o.evaluated_get(graph))
        o.modifiers.clear()
        base = len(points)
        points += [o.matrix_world @ v.co for v in o.data.vertices]
        faces += [[base + i for i in p.vertices] for p in o.data.polygons]
    tree = BVHTree.FromPolygons(points, faces)
    low, high = min(p.z for p in points), max(p.z for p in points)
    n = 0
    for o in parts:
        colors = o.data.color_attributes.new("shade", "BYTE_COLOR", "POINT")
        o.data.color_attributes.active_color = colors
        lit = o.active_material.name.startswith("glow_")
        turn = o.matrix_world.to_3x3()
        for v, slot in zip(o.data.vertices, colors.data):
            if lit:
                slot.color = (1, 1, 1, 1)
                n += 1
                continue
            normal = (turn @ v.normal).normalized()
            start = points[n] + normal * 0.015
            open_ = sum(tree.ray_cast(start, d, 0.55)[0] is None for d in ((normal * 1.05 + s).normalized() for s in SPHERE)) / len(SPHERE)
            shade = min(1, open_ * 1.12) * (0.84 + 0.16 * (points[n].z - low) / (high - low))
            # Shadows lean purple, like the outlines.
            slot.color = (0.38 + 0.62 * shade, 0.28 + 0.72 * shade, 0.46 + 0.54 * shade, 1)
            n += 1


SPHERE = [Vector((math.cos(i * 2.39996) * math.sqrt(1 - z * z), math.sin(i * 2.39996) * math.sqrt(1 - z * z), z))
          for i, z in ((i, 1 - (2 * i + 1) / 18) for i in range(18))]
bpy.context.view_layer.update()
for root in roots:
    bake_shade(root)


def join_parts():
    """One mesh per material and moving part. "detail" meshes get no outline in the game."""
    groups = {}
    for o in [o for o in bpy.context.scene.collection.objects if o.type == "MESH"]:
        mid = sum((v.co for v in o.data.vertices), Vector()) / len(o.data.vertices)
        size = max((v.co - mid).length for v in o.data.vertices)
        groups.setdefault((o.parent, o.active_material, size > 0.3), []).append(o)
    for (parent, material, big), parts in groups.items():
        bm = bmesh.new()
        for o in parts:
            o.data.transform(o.matrix_local)
            bm.from_mesh(o.data)
        for v in bm.verts:  # round numbers compress much better
            v.co = [round(c * 1024) / 1024 for c in v.co]
        name = "body" if big else "detail"
        me = bpy.data.meshes.new(name)
        bm.to_mesh(me)
        bm.free()
        me.materials.append(material)
        me.color_attributes.active_color = me.color_attributes["shade"]
        for o in parts:
            bpy.data.objects.remove(o)
        whole = bpy.data.objects.new(name, me)
        bpy.context.scene.collection.objects.link(whole)
        whole.parent = parent


join_parts()
FACES = ["rex_cluck", "dj_mirror", "mecha_rooster", "perfect_circle"]
for o in bpy.context.scene.collection.objects:
    root = o.parent.name if o.parent else o.name
    o.select_set(root not in ICONS or root in ("heart", "shield", "bolt", "clock"))
    # Small or many on screen: fewer triangles in the game. The icons below still use the full models.
    if o.type == "MESH" and len(o.data.polygons) > 300 and not root.startswith(("hero", "gunship", *FACES)):
        o.modifiers.new("fewer", "DECIMATE").ratio = 0.4
out = os.path.join(here, "models.glb")
bpy.ops.export_scene.gltf(filepath=out, export_apply=True, export_yup=True, use_selection=True, export_vertex_color="NAME", export_vertex_color_name="shade", export_all_vertex_colors=False,
                          export_texcoords=False, export_meshopt_compression_enable=True)
print("wrote", out, os.path.getsize(out) // 1024, "KB")
for o in bpy.context.scene.collection.objects:
    o.modifiers.clear()

# ---------------------------------------------------------------- renders
for m in MATERIALS.values():  # show the baked shading here too
    nodes, links = m.node_tree.nodes, m.node_tree.links
    shade, mix = nodes.new("ShaderNodeVertexColor"), nodes.new("ShaderNodeMix")
    shade.layer_name, mix.data_type, mix.blend_type = "shade", "RGBA", "MULTIPLY"
    mix.inputs[0].default_value = 1
    mix.inputs[6].default_value = nodes["Principled BSDF"].inputs["Base Color"].default_value
    links.new(shade.outputs[0], mix.inputs[7])
    links.new(mix.outputs[2], nodes["Principled BSDF"].inputs["Base Color"])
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
for o in roots:
    o.location = (0, 0, 500)
for name in ICONS + FACES + [f"hero_{n}" for n in HEROES] + ["coin", "gunship", "fruit_cherry", "bandit", "item_tnt", "buddy", "skull"] + HATS:
    o = bpy.data.objects[name]
    o.location = (0, 0, 0)
    head = name == "rex_cluck"
    cam.location = (0.55, -30, 0.55) if head else (0.1 if name in FACES else 0, -30, 0.12 if name in FACES else 0)
    if name in HATS:
        cam.location = (0, -30, 0.42)
    wide = name in FACES or name == "gunship"
    cam.data.ortho_scale = 2.5 if head else 3.6 if name == "gunship" else 3.3 if wide else 2.9 if name.startswith("hero") else 2.0 if name in HATS else 2.5
    render(os.path.join(here, "icons", f"{name}.png"), 160, 160)
    o.location = (0, 0, 500)

# The sticker album (STICKERS in config.js), the letters and the costumes: framed to fit.
for name in ["clay_dodo", "ptero", "tiki", "shelly", "egg", "disco_bot", "mirror_ball", "jelly", "speaker", "bloater", "santa_chicken", "ginger_tank",
             "penguin", "gift", "snowman", "glitch", "storm", "crt", "cartridge", "capsule"] + [f"letter_{c}" for c in STROKES] + COSTUMES:
    o = bpy.data.objects[name]
    points = [m.matrix_world @ Vector(c) - o.matrix_world.translation for m in o.children_recursive if m.type == "MESH" for c in m.bound_box]
    left, right, low, high = (f(p[i] for p in points) for i in (0, 2) for f in (min, max))
    o.location = (0, 0, 0)
    cam.location = ((left + right) / 2, -30, (low + high) / 2)
    cam.data.ortho_scale = max(right - left, high - low) * 1.12
    render(os.path.join(here, "icons", f"{name}.png"), 160, 160)
    o.location = (0, 0, 500)

if "--" in sys.argv:
    scene.render.film_transparent = False
    for i, o in enumerate(roots):
        o.location = ((i % 11) * 3.3, 0, -(i // 11) * 3.5)
    cam.data.ortho_scale, cam.location = 38, (16.5, -30, -11.5)
    render(sys.argv[sys.argv.index("--") + 1], 1900, 1500)

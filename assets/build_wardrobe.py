# blender -b -P assets/build_wardrobe.py  ->  assets/wardrobe.glb and icons for everything in src/wardrobe.js
# Add "-- preview.png name name ..." to only render a contact sheet of those models.
# Hair and hats stand on z=0. Glasses, characters and body wear are in the hero's own space, with the face at FACE.
# Belts are 1 wide to each side and get stretched to fit. Parts named "__flap..." flutter.
import os, sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from clay import *

FACE = (0.16, -0.62, 0.12)
EYE = 0.3  # from the middle of the face to an eye
cream, ink, white = mat("#ffe9c2"), mat("#2b1650", 0.4), mat("#fffdf6", 0.4)
gold, steel = metal("#ffc93a", 0.25), metal("#cfd9ea", 0.2)
pink, red, blue, yellow, green, teal = (mat(c, 0.45) for c in ("#ff6fae", "#f0283c", "#38b6ff", "#ffd23f", "#4fd06a", "#22c9a8"))


def part(root, name, loc=(0, 0, 0)):
    return empty(f"{root.name}__{name}", root, loc)


def curve(points, steps=4):
    """More points, on a smooth line through these."""
    pts = [Vector(q) for q in (points[0], *points, points[-1])]
    out = []
    for a, b, c, d in zip(pts, pts[1:], pts[2:], pts[3:]):
        for t in (i / steps for i in range(steps)):
            out.append(b + (c - a) * t / 2 + (a * 2 - b * 5 + c * 4 - d) * t * t / 2 + (b * 3 - a - c * 3 + d) * t ** 3 / 2)
    return [*out, pts[-1]]


def noodle(parent, material, points, radii, sides=8):
    """A tube without corners."""
    thick = [r[0] for r in curve([(r, 0, 0) for r in radii])]
    return tube(parent, material, curve(points), thick, sides)


def block(parent, material, w, d, h, bevel, loc=(0, 0, 0), cuts=5):
    """A box with enough points on its sides to take soft shading."""
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1)
    bmesh.ops.subdivide_edges(bm, edges=bm.edges[:], cuts=cuts, use_grid_fill=True)
    bmesh.ops.scale(bm, vec=(w, d, h), verts=bm.verts)
    o = obj(bm, parent, material, loc)
    bev = o.modifiers.new("bevel", "BEVEL")
    bev.width, bev.segments, bev.limit_method = bevel, 3, "ANGLE"
    return o


def heart(k=1.0):
    return [(k * 0.062 * 16 * math.sin(a) ** 3, k * 0.062 * (13 * math.cos(a) - 5 * math.cos(2 * a) - 2 * math.cos(3 * a) - math.cos(4 * a) + 2.5))
            for a in (i / 20 * math.tau for i in range(20))]


def move(outline, dx, dz, k=1.0):
    return [(x * k + dx, z * k + dz) for x, z in outline]


def five(k=1.0):
    return [(k * z, k * x) for x, z in star(5, 0.55)]


# ---------------------------------------------------------------- eyes and glasses
def both(root, build):
    for side in (-1, 1):
        build(root, FACE[0] + side * EYE, side)


def bridge(root, material, y=-0.86, z=0.16, thick=0.05):
    tube(root, material, [(FACE[0] - 0.08, y, z), (FACE[0] + 0.08, y, z)], [thick, thick], 8)


specs = empty("eyes_specs")
both(specs, lambda r, x, s: ring(r, mat("#1f8f86", 0.3), (x, -0.86, 0.13), 0.31, 0.07))
bridge(specs, mat("#1f8f86", 0.3))
hearts = empty("eyes_hearts")
both(hearts, lambda r, x, s: (plate(r, mat("#ff3f7c", 0.2), move(heart(0.4), 0, 0), 0.14, (x, -0.88, 0.12)),
                              ball(r, mat("#ffc2d8", 0.1, 0.3), (x - 0.13, -0.96, 0.24), (0.07, 0.03, 0.05), rot=(0, 0.6, 0), sub=2)))
bridge(hearts, mat("#ff3f7c", 0.2))
stars = empty("eyes_stars")
both(stars, lambda r, x, s: (plate(r, gold, five(0.46), 0.12, (x + s * 0.03, -0.86, 0.13)), plate(r, mat("#5a2fb8", 0.15), five(0.31), 0.1, (x + s * 0.03, -0.93, 0.13)),
                             ball(r, mat("#d9c2ff", 0.1, 0.3), (x - 0.08, -0.99, 0.21), (0.05, 0.02, 0.05), sub=2)))
three = empty("eyes_paper")
slab(three, white, 1.34, 0.56, 0.08, (FACE[0], -0.86, 0.13))
for side, c in ((-1, "#ff2f45"), (1, "#18b6f0")):
    slab(three, mat(c, 0.2, 0.2), 0.46, 0.34, 0.06, (FACE[0] + side * EYE, -0.92, 0.13))
monocle = empty("eyes_monocle")
ring(monocle, gold, (FACE[0] + EYE, -0.88, 0.12), 0.34, 0.07)
noodle(monocle, gold, [(FACE[0] + EYE + 0.3, -0.88, -0.02), (0.92, -0.82, -0.36), (0.78, -0.78, -0.66), (0.5, -0.74, -0.7)], [0.035] * 4, 6)
patch = empty("eyes_patch")
plate(patch, ink, [(0.32, 0.26), (-0.32, 0.26), (-0.36, 0.02), (-0.16, -0.3), (0.16, -0.3), (0.36, 0.02)], 0.16, (FACE[0] - EYE, -0.88, 0.14))
tube(patch, ink, [(-0.72, -0.56, -0.04), (-0.14, -0.84, 0.3), (0.42, -0.8, 0.6)], [0.05, 0.05, 0.05], 8)
plate(patch, pink, move(heart(0.15), 0, 0), 0.06, (FACE[0] - EYE, -0.98, 0.12))
goggles = empty("eyes_goggles")
plate(goggles, mat("#ff7a2e", 0.35), [(math.cos(a) * (0.76 + 0.06 * math.cos(2 * a)), math.sin(a) * 0.42 - (0.1 if abs(math.cos(a)) < 0.2 and a > 3 else 0)) for a in (i / 28 * math.tau for i in range(28))][::-1], 0.26, (FACE[0], -0.8, 0.13))
plate(goggles, mat("#28406e", 0.1), [(math.cos(i / 28 * math.tau) * 0.64, math.sin(i / 28 * math.tau) * 0.3) for i in range(28)], 0.14, (FACE[0], -0.93, 0.13))
for x, k in ((-0.26, 1), (-0.08, 0.6)):
    plate(goggles, mat("#8fe8ff", 0.1, 0.4), [(x - 0.12 * k, -0.18), (x - 0.02 * k, -0.18), (x + 0.16 * k, 0.2), (x + 0.04 * k, 0.2)], 0.04, (FACE[0], -1.0, 0.13))
snorkel = empty("eyes_snorkel")
ring(snorkel, mat("#ffd23f", 0.35), (FACE[0], -0.84, 0.13), 0.66, 0.1, squash=0.6)
noodle(snorkel, mat("#ff4f86", 0.35), [(0.3, -0.84, -0.42), (0.75, -0.8, -0.46), (0.98, -0.7, -0.2), (1.0, -0.66, 0.5), (0.96, -0.66, 1.12)], [0.09, 0.1, 0.1, 0.1, 0.1], 10)
tube(snorkel, mat("#ffd23f", 0.35), [(0.98, -0.66, 0.86), (0.96, -0.66, 1.2)], [0.13, 0.13], 10)
googly = empty("eyes_googly")
for side, r, px, pz in ((-1, 0.42, 0.14, -0.14), (1, 0.34, -0.06, 0.14)):
    x = FACE[0] + side * 0.36
    ball(googly, white, (x, -0.86, 0.16), (r, 0.12, r))
    ball(googly, mat("#140c24", 0.1), (x + px, -0.97, 0.16 + pz), (r * 0.5, 0.05, r * 0.5), sub=2)
    ring(googly, mat("#b8c4e8", 0.2), (x, -0.88, 0.16), r, 0.03)
cucumber = empty("eyes_cucumber")
both(cucumber, lambda r, x, s: (disc(r, mat("#3f9a3a", 0.5), 0.36, 0.12, (x, -0.88, 0.12)), disc(r, mat("#d8f5a8", 0.5), 0.3, 0.06, (x, -0.95, 0.12)),
                                [ball(r, mat("#f6ffd8", 0.5), (x + math.cos(a) * 0.14, -0.99, 0.12 + math.sin(a) * 0.14), (0.05, 0.02, 0.05), sub=1) for a in (0.5, 1.75, 3.0, 4.25, 5.5)]))
lashes = empty("eyes_lashes")
for side in (-1, 1):
    x = FACE[0] + side * EYE
    bm = bmesh.new()
    bmesh.ops.create_icosphere(bm, subdivisions=3, radius=1)
    bmesh.ops.scale(bm, vec=(0.31, 0.24, 0.34), verts=bm.verts)
    bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=(0, 0, 0.08), plane_no=(-side * 0.2, 0, 1), clear_inner=True)
    obj(bm, lashes, mat("#b05cff", 0.3), (x, -0.62, 0.12))
    for a in (0.25, 0.75, 1.25):
        dx, dz = math.cos(a) * side, math.sin(a)
        noodle(lashes, ink, [(x + dx * 0.24, -0.84, 0.14 + dz * 0.24), (x + dx * 0.42, -0.94, 0.16 + dz * 0.34), (x + dx * 0.54, -0.96, 0.3 + dz * 0.4)], [0.06, 0.055, 0.02])
moustache = empty("eyes_moustache")
for s in (-1, 1):
    noodle(moustache, mat("#8a4a1f", 0.7), [(FACE[0], -0.84, -0.16), (FACE[0] + s * 0.26, -0.88, -0.26), (FACE[0] + s * 0.56, -0.84, -0.22), (FACE[0] + s * 0.72, -0.8, -0.02), (FACE[0] + s * 0.6, -0.8, 0.06)],
         [0.1, 0.16, 0.12, 0.07, 0.03], 10)

# ---------------------------------------------------------------- hair
tree = empty("hair_tree")
for z, r, h in ((-0.1, 0.72, 0.5), (0.22, 0.56, 0.46), (0.52, 0.4, 0.46)):
    cylinder(tree, mat("#1f9d57", 0.8), (0, 0, z), r, h, 0.08, sides=14)
    ring(tree, mat("#fffaf0", 0.8), (0, 0, z + 0.02), r * 0.94, 0.06, rot=(math.pi / 2, 0, 0))
for x, z, c in ((-0.36, 0.1, "#ff4a5f"), (0.14, 0.12, "#ffd23f"), (-0.1, 0.42, "#5fc8ff"), (0.26, 0.4, "#ff4a5f"), (0.02, 0.72, "#ffd23f")):
    ball(tree, mat(c, 0.2), (x, -0.62 + z * 0.5, z), (0.1, 0.1, 0.1), sub=2)
plate(tree, gold, move(five(0.26), 0, 1.06), 0.12)
sprout = empty("hair_sprout")
ball(sprout, mat("#7a4a2a", 0.9), (0, 0, 0.0), (0.42, 0.4, 0.2), 0.05)
noodle(sprout, green, [(0, 0, 0.1), (0.04, 0, 0.5), (0, 0, 0.8)], [0.07, 0.06, 0.05], 8)
leaves = part(sprout, "flapA", (0, 0, 0.8))
for s in (-1, 1):
    plate(leaves, green, [(0, 0), (s * 0.24, 0.3), (s * 0.62, 0.36), (s * 0.7, 0.24), (s * 0.44, 0.02)][::s], 0.14)
spikes = empty("hair_spikes")
for i, (x, tall, lean) in enumerate(((-0.62, 0.62, -0.5), (-0.34, 0.86, -0.28), (0, 1.0, -0.04), (0.32, 0.84, 0.2), (0.58, 0.52, 0.34))):
    tube(spikes, mat("#ff3fa0" if i % 2 else "#ff7ac4", 0.5), [(x * 0.8, 0, -0.35 - abs(x) * 0.5), (x, 0, tall * 0.4), (x + lean, 0, tall)], [0.26, 0.2, 0.03], 10)
bowl = empty("hair_bowl")
bm = bmesh.new()
bmesh.ops.create_icosphere(bm, subdivisions=4, radius=1)
bmesh.ops.scale(bm, vec=(0.92, 0.82, 0.74), verts=bm.verts)
bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=(0, 0, -0.1), plane_no=(0, 0, 1), clear_inner=True)
bmesh.ops.holes_fill(bm, edges=[e for e in bm.edges if e.is_boundary])
obj(bm, bowl, mat("#e8862e", 0.55), (0, 0, -0.34))
for i in range(9):
    a = math.pi + (i + 0.5) / 9 * math.pi
    tube(bowl, mat("#d9701f", 0.55), [(math.cos(a) * 0.5, math.sin(a) * 0.5, 0.2), (math.cos(a) * 0.88, math.sin(a) * 0.79, -0.44)], [0.05, 0.12], 6)
swirl = empty("hair_swirl")
for i, (r, z) in enumerate(((0.62, -0.08), (0.5, 0.2), (0.36, 0.44), (0.2, 0.64))):
    ball(swirl, mat("#fff0f6" if i % 2 else "#ff9ccb", 0.4), (0.02 * i, 0, z), (r, r * 0.95, 0.24))
tube(swirl, mat("#ff9ccb", 0.4), [(0.06, 0, 0.74), (0.12, 0, 0.92), (0.26, 0, 1.0)], [0.12, 0.07, 0.02], 8)
ball(swirl, mat("#f0283c", 0.2), (-0.28, -0.26, 0.62), (0.13,) * 3, sub=2)
nest = empty("hair_nest")
rnd = random.Random(4)
for i in range(26):
    a, r, z = rnd.random() * math.tau, 0.5 + rnd.random() * 0.2, rnd.random() * 0.26 - 0.1
    b = a + 0.9 + rnd.random() * 0.6
    tube(nest, mat(("#a8713a", "#c99552", "#8a5527")[i % 3], 0.8), [(math.cos(a) * r, math.sin(a) * r * 0.9, z), (math.cos((a + b) / 2) * r * 1.12, math.sin((a + b) / 2) * r, z + 0.08), (math.cos(b) * r, math.sin(b) * r * 0.9, z + 0.02)], [0.05, 0.06, 0.04], 5)
ball(nest, mat("#8a5527", 0.9), (0, 0, -0.04), (0.55, 0.5, 0.14), sub=2)
for x, y, c in ((-0.2, -0.05, "#9fe4ff"), (0.18, -0.12, "#fff4dc"), (0.02, 0.2, "#ffd0e2")):
    ball(nest, mat(c, 0.4), (x, y, 0.24), (0.19, 0.19, 0.26), sub=2)
curls = empty("hair_curls")
fuse(curls, mat("#5b3a8f", 0.8), [((math.cos(a) * r, math.sin(a) * r * 0.7, z), (s, s, s)) for a, r, z, s in
                                  [(i / 7 * math.tau, 0.6, 0.0, 0.34) for i in range(7)] + [(i / 6 * math.tau + 0.4, 0.44, 0.4, 0.36) for i in range(6)] + [(0, 0, 0.62, 0.42)]], 0.06)
waves = empty("hair_waves")
sea, sea2 = mat("#17b8a6", 0.45), mat("#5fe6cc", 0.45)
ball(waves, sea, (-0.05, 0.06, -0.08), (0.66, 0.6, 0.34))
lock = part(waves, "flapA", (-0.42, 0.16, 0.0))
for dy, m, dz in ((-0.18, sea, 0.0), (0.02, sea2, 0.12), (0.2, sea, -0.1)):
    noodle(lock, m, [(0, dy, 0.06 + dz), (-0.42, dy, -0.1 + dz), (-0.72, dy, -0.55 + dz), (-1.12, dy, -0.7 + dz), (-1.36, dy, -1.1 + dz)], [0.22, 0.24, 0.2, 0.15, 0.03], 8)
noodle(waves, sea2, [(0.0, -0.42, 0.14), (0.42, -0.46, 0.06), (0.62, -0.46, -0.22)], [0.12, 0.15, 0.04], 8)
rollers = empty("hair_rollers")
ball(rollers, mat("#ffcf6a", 0.6), (0, 0, -0.12), (0.62, 0.56, 0.3))
for x, z in ((-0.5, 0.0), (0, 0.24), (0.5, 0.0)):
    for m, r, half in ((mat("#ff7ab8", 0.5), 0.24, 0.42), (mat("#ffcf6a", 0.6), 0.27, 0.26)):
        tube(rollers, m, [(x, -half, z), (x, half, z)], [r, r], 12, caps=False)
    ball(rollers, mat("#c93f7f", 0.5), (x, -0.43, z), (0.13, 0.03, 0.13), sub=2)
onehair = empty("hair_onehair")
curl = part(onehair, "flapA")
noodle(curl, ink, [(0, 0, -0.1), (0.03, 0, 0.4), (0.1, 0, 0.72), (0.34, 0, 0.9), (0.5, 0, 0.72), (0.38, 0, 0.56), (0.26, 0, 0.66)], [0.08, 0.075, 0.07, 0.065, 0.06, 0.05, 0.03], 8)
pigtails = empty("hair_pigtails")
ball(pigtails, mat("#ff8a2e", 0.55), (0, 0, -0.12), (0.7, 0.6, 0.32))
for s, name in ((-1, "flapA"), (1, "flapB")):
    tail = part(pigtails, name, (s * 0.62, 0, 0.0))
    ball(tail, blue, (0, 0, 0), (0.15, 0.17, 0.17), sub=2)
    noodle(tail, mat("#ff8a2e", 0.55), [(s * 0.1, 0, 0), (s * 0.42, 0, 0.16), (s * 0.64, 0, -0.1), (s * 0.72, 0, -0.42)], [0.15, 0.24, 0.2, 0.03], 10)

# ---------------------------------------------------------------- hats from bosses
shell = empty("hat_shell")
bm = bmesh.new()
bmesh.ops.create_icosphere(bm, subdivisions=3, radius=1)
bmesh.ops.scale(bm, vec=(0.66, 0.6, 0.78), verts=bm.verts)
bmesh.ops.delete(bm, geom=[f for f in bm.faces if f.calc_center_median().z < 0.0], context="FACES")
obj(bm, shell, mat("#fff4dc", 0.5), (0, 0, -0.1))
for a, z, r in ((3.9, 0.3, 0.13), (5.3, 0.14, 0.16), (4.7, 0.5, 0.1), (0.4, 0.3, 0.14)):
    ball(shell, mat("#ff9a5c", 0.5), (math.cos(a) * 0.6, math.sin(a) * 0.55, z), (r, r * 0.6, r), sub=2)
disco = empty("hat_disco")
rnd = random.Random(2)
for k, c in enumerate(("#e9f4ff", "#7fd8ff", "#ff9ad8", "#b9a4ff")):
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=16, v_segments=12, radius=0.66)
    bm.faces.ensure_lookup_table()
    picks = random.Random(9)
    bmesh.ops.delete(bm, geom=[f for f in list(bm.faces) if picks.randrange(4) != k or f.calc_center_median().z < 0], context="FACES")
    for p in obj(bm, disco, mat(c, 0.15, 0.1, shiny=0.3), (0, 0, 0)).data.polygons:
        p.use_smooth = False
flat_ring(disco, ink, (0, 0, 0.0), 0.64, 0.08)
boat = empty("hat_boat")
for s in (-1, 1):
    plate(boat, mat("#fffaf0", 0.8), [(-0.98, 0.34), (-0.6, -0.12), (0.6, -0.12), (0.98, 0.34), (0.2, 0.2), (-0.2, 0.2)], 0.1, (0, s * 0.2, 0)).rotation_euler = (s * 0.3, 0, 0)
plate(boat, mat("#dfeaff", 0.8), [(-0.46, 0.1), (0.46, 0.1), (0, 0.86)], 0.16)
plate(boat, red, move(heart(0.13), 0, 0.36), 0.2)

# ---------------------------------------------------------------- clothes: belts
bowtie = empty("wear_bowtie")
for s in (-1, 1):
    plate(bowtie, red, [(0, 0.1), (s * 0.46, 0.3), (s * 0.5, 0), (s * 0.46, -0.3), (0, -0.1)][::-s], 0.2, (0.14, -0.72, 0))
    for x, z in ((0.3, 0.08), (0.36, -0.12)):
        ball(bowtie, white, (0.14 + s * x, -0.83, z), (0.05, 0.02, 0.05), sub=1)
ball(bowtie, mat("#b8142a", 0.45), (0.14, -0.78, 0), (0.13, 0.12, 0.15), sub=2)
scarf = empty("wear_scarf")
for i in range(10):
    a0, a1 = i / 10 * math.tau, (i + 1) / 10 * math.tau
    tube(scarf, mat("#ff5a4a" if i % 2 else "#fff0d0", 0.8), [(math.cos(a), math.sin(a) * 0.74, 0.03 * math.sin(3 * a)) for a in (a0, (a0 + a1) / 2, a1)], [0.17] * 3, 8, caps=False)
end = part(scarf, "flapA", (-0.92, -0.3, 0))
for i in range(5):
    x = -i * 0.26
    plate(end, mat("#ff5a4a" if i % 2 else "#fff0d0", 0.8), [(x + 0.04, 0.17), (x - 0.25, 0.18), (x - 0.25, -0.18), (x + 0.04, -0.17)], 0.13)
lights = empty("wear_lights")
ring(lights, mat("#1f7d4a", 0.6), (0, 0, 0), 1.06, 0.05, rot=(math.pi / 2, 0, 0))
for i in range(14):
    a = i / 14 * math.tau
    ball(lights, glow(("#ff4a5f", "#ffd23f", "#4fe88a", "#5fc8ff")[i % 4]), (math.cos(a) * 1.08, math.sin(a) * 1.08, -0.12), (0.13, 0.13, 0.18), sub=2)
swim = empty("wear_swimring")
for i in range(12):
    a0, a1 = i / 12 * math.tau, (i + 1) / 12 * math.tau
    tube(swim, mat("#ffcf2e" if i % 2 else "#fffaf0", 0.25), [(math.cos(a) * 1.1, math.sin(a) * 0.86, 0) for a in (a0, (a0 + a1) / 2, a1)], [0.26] * 3, 10, caps=False)
neck = [(1.24, -0.2, 0.1), (1.36, -0.2, 0.46), (1.3, -0.2, 0.7)]
noodle(swim, mat("#ff8fc4", 0.3), neck, [0.2, 0.15, 0.17], 10)  # a tiny flamingo looks ahead
ball(swim, mat("#ff8fc4", 0.3), (1.34, -0.2, 0.78), (0.23, 0.2, 0.2), sub=2)
tube(swim, ink, [(1.5, -0.2, 0.76), (1.72, -0.2, 0.6)], [0.09, 0.03], 8)
ball(swim, ink, (1.38, -0.4, 0.84), (0.05, 0.03, 0.06), sub=1)
tutu = empty("wear_tutu")
for k, (z, r, c) in enumerate(((0.1, 1.12, "#ffd0ea"), (-0.02, 1.28, "#ff9cd2"), (-0.14, 1.12, "#ffd0ea"))):
    bm = bmesh.new()
    n = 48
    inner, outer = ([bm.verts.new((math.cos(i / n * math.tau) * q, math.sin(i / n * math.tau) * q * 0.8, z + (math.sin(i * math.tau / 6 + k) * 0.09 if q > 1 else 0))) for i in range(n)] for q in (0.7, r + 0.08))
    for i in range(n):
        bm.faces.new((inner[i], outer[i], outer[(i + 1) % n], inner[(i + 1) % n]))
    o = obj(bm, tutu, mat(c, 0.7))
    o.modifiers.new("thick", "SOLIDIFY").thickness = 0.07
flat_ring(tutu, mat("#ff5fa8", 0.4), (0, 0, 0.14), 0.96, 0.09).scale = (1, 1, 0.76)
box = empty("wear_box")
card, card2 = mat("#c99552", 0.8), mat("#e0b478", 0.8)
for y in (-0.78, 0.78):
    slab(box, card, 2.3, 0.74, 0.09, (0, y, -0.06))
for x in (-1.12, 1.12):
    o = slab(box, card, 1.56, 0.74, 0.09, (x, 0, -0.06))
    o.rotation_euler = (0, 0, math.pi / 2)
for x, w, tilt in ((-0.58, 1.0, 0.5), (0.58, 1.0, 0.7)):
    slab(box, card2, w, 0.34, 0.07, (x, -0.92, -0.56 + 0.72)).rotation_euler = (1.9 + tilt * 0.2, 0, 0)
slab(box, mat("#f3dcae", 0.4), 0.3, 0.76, 0.03, (0.66, -0.84, -0.06))
plate(box, mat("#8a5527", 0.8), [(-0.72, -0.2), (-0.62, -0.2), (-0.62, 0.02), (-0.52, 0.02), (-0.67, 0.18), (-0.82, 0.02), (-0.72, 0.02)][::-1], 0.03, (0, -0.84, -0.06))
plate(box, mat("#8a5527", 0.8), [(-0.72, -0.2), (-0.62, -0.2), (-0.62, 0.02), (-0.52, 0.02), (-0.67, 0.18), (-0.82, 0.02), (-0.72, 0.02)][::-1], 0.03, (0.4, -0.84, -0.06))
medal = empty("wear_medal")
for s in (-1, 1):
    plate(medal, blue if s < 0 else red, [(s * 0.62, 0.5), (s * 0.36, 0.5), (-s * 0.1, -0.1), (s * 0.08, -0.16)][::s], 0.1, (0.16, -0.7, 0))
disc(medal, gold, 0.36, 0.16, (0.16, -0.8, -0.3))
plate(medal, mat("#fff0a0", 0.3, 0.2), five(0.22), 0.08, (0.16, -0.91, -0.3))
cape = empty("wear_cape")
cloth = part(cape, "flapA", (0, 0.62, 0))
plate(cloth, mat("#22b8a0", 0.6), [(0.5, 0.1), (-0.5, 0.16), (-1.1, 0.06), (-1.7, 0.2), (-2.1, 0.02), (-1.95, -0.34), (-2.1, -0.72), (-1.6, -0.84), (-1.0, -1.06), (-0.3, -1.1), (0.4, -0.9)], 0.12)
plate(cloth, yellow, [(-1.72, 0.2), (-2.12, 0.02), (-1.97, -0.34), (-2.12, -0.72), (-1.64, -0.84), (-1.8, -0.36)], 0.15)
for i in range(3):
    plate(cloth, yellow, five(0.16), 0.15, (-0.95 - (i % 2) * 0.34, 0, -0.18 - i * 0.28))

# ---------------------------------------------------------------- clothes cut from the hero's own shapes
OUTLINES = {**{n: h[2] for n, h in HEROES.items()}, "x": [(0.88, 0.86), (-0.88, 0.86), (-0.88, -0.88), (0.88, -0.88)]}


def panel(parent, material, outline, grow, thick, cuts, y=0.0):
    """The shape, a bit larger, keeping only what is on the inner side of every (point, direction) cut."""
    bm = bmesh.new()
    face = bm.faces.new([bm.verts.new((x * grow, -thick / 2, z * grow)) for x, z in outline])
    top = bmesh.ops.extrude_face_region(bm, geom=[face])["geom"]
    bmesh.ops.translate(bm, vec=(0, thick, 0), verts=[g for g in top if isinstance(g, bmesh.types.BMVert)])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    for (x, z), (dx, dz) in cuts:
        made = bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=(x, 0, z), plane_no=(dx, 0, dz), clear_outer=True)
        edges = [e for e in made["geom_cut"] if isinstance(e, bmesh.types.BMEdge)]
        if edges:
            bmesh.ops.holes_fill(bm, edges=edges)
    if not bm.faces:
        return bm.free()
    o = obj(bm, parent, material, (0, y, 0))
    bev = o.modifiers.new("bevel", "BEVEL")
    bev.width, bev.segments, bev.limit_method = 0.05, 2, "ANGLE"
    return o


def inside(outline, x, z):
    hit = False
    for (x0, z0), (x1, z1) in zip(outline, outline[1:] + outline[:1]):
        if (z0 > z) != (z1 > z) and x < (x1 - x0) * (z - z0) / (z1 - z0) + x0:
            hit = not hit
    return hit


below, above, left, right = (lambda z: ((0, z), (0, 1))), (lambda z: ((0, z), (0, -1))), (lambda x: ((x, 0), (1, 0))), (lambda x: ((x, 0), (-1, 0)))
denim, denim2, rain, rain2 = mat("#3f6fd9", 0.7), mat("#2c4fa8", 0.7), mat("#ffc91f", 0.3), mat("#ffe27a", 0.3)
for n, outline in OUTLINES.items():
    front = -0.7 if n == "x" else -0.62
    deep = -front * 2
    low = [below(0.3)] if n == "x" else []  # characters have round shoulders
    pants = empty(f"wear_pants_{n}")
    panel(pants, denim, outline, 1.06, deep, [below(-0.46)])
    panel(pants, denim2, outline, 1.08, deep + 0.06, [below(-0.42), above(-0.54)])
    for x in (-0.46, 0.4):
        if inside(outline, x, -0.48):
            ball(pants, gold, (x, front - 0.06, -0.48), (0.09, 0.05, 0.09), sub=2)
    if inside(outline, 0.0, -0.8):
        slab(pants, denim2, 0.32, 0.26, 0.08, (0.02, front - 0.02, -0.74))
    panel(pants, denim, outline, 1.05, deep, [left(-0.42), right(-0.66), above(-0.5), *low])

    coat = empty(f"wear_raincoat_{n}")
    panel(coat, rain, outline, 1.07, deep, [below(-0.5)])
    panel(coat, rain, outline, 1.07, deep, [left(-0.42), above(-0.52), *low])
    panel(coat, rain, outline, 1.07, deep, [right(0.82), above(-0.52), *low])
    panel(coat, rain2, outline, 1.09, deep + 0.05, [left(-0.4), right(-0.5), *low])
    panel(coat, rain2, outline, 1.09, deep + 0.05, [below(-0.46), above(-0.56), right(-0.5)])
    for x in (-0.24, 0.12, 0.48):
        if inside(outline, x, -0.7):
            ball(coat, mat("#f0762e", 0.4), (x, front - 0.04, -0.7), (0.08, 0.05, 0.08), sub=2)

    pyjamas = empty(f"wear_pyjamas_{n}")
    for sides in ([left(-0.42), above(-0.5), *low], [right(0.82), above(-0.5), *low], [below(-0.48)]):
        panel(pyjamas, mat("#fff6e0", 0.8), outline, 1.06, deep, sides)
        for i in range(5):
            z = -1.28 + i * 0.52
            panel(pyjamas, mat("#5fb8ff", 0.8), outline, 1.08, deep + 0.06, [*sides, below(z + 0.24), above(z)])

    dots = empty(f"wear_dots_{n}")
    k = 0.26 if n == 1 else 0.36
    for i, (x, z) in enumerate(((q + (row % 2) / 2) * k, row * k * 0.86) for row in range(-5, 6) for q in range(-5, 6)):
        on_face = (-0.24 < x < 0.62 and -0.4 < z < 0.42) if n == 1 else (-0.36 < x < 0.74 and -0.44 < z < 0.56)
        if not on_face and all(inside(outline, x + dx * k, z + dz * k) for dx in (-0.2, 0.2) for dz in (-0.2, 0.2)):
            disc(dots, mat(("#ff3f98", "#2f8fff", "#fffaf0")[i % 3], 0.4), k * 0.38, 0.1, (x, front + 0.02, z))

# ---------------------------------------------------------------- characters: they stand in front of their corners
for sides, (color, light, outline) in HEROES.items():
    frame = empty(f"corners_{sides}")
    plate(frame, mat(color, 0.5), move(outline, 0, 0, 1.24), 0.34, (0, 0.5, 0))
    plate(frame, mat(light, 0.5), move(outline, 0, 0, 1.04), 0.16, (0, 0.34, 0))
    jet(frame)


def character(name, lid=None, iris="#4a35b8", r=0.26, brows=0.0, blush="#ff8fa8"):
    root = empty(name)
    eyes = part(root, "eyes", FACE)
    for side in (-1, 1):
        eye(eyes, (side * EYE, 0, 0), r, lid=lid, iris=iris)
        if blush:
            ball(root, mat(blush, 0.6), (FACE[0] + side * 0.56, -0.6, -0.14), (0.11, 0.05, 0.07), sub=2)
        if brows:
            brow(root, FACE[0] + side * EYE, -0.78, 0.48, 0.2, -side * brows)
    return root


def mouth(root, wide=0.26, deep=0.22, y=-0.6, z=-0.2, tongue=True):
    plate(root, mat("#3a0f28"), [(FACE[0] + wide * math.cos(a), z + deep * math.sin(a)) for a in (math.pi + i / 10 * math.pi for i in range(11))], 0.14, (0, y, 0))
    if tongue:
        ball(root, mat("#ff7a9c"), (FACE[0], y - 0.06, z - deep * 0.62), (wide * 0.46, 0.04, deep * 0.28), sub=2)


def plaster(root, x, z, turn=0.6, y=-0.7):
    """Where it hurts."""
    hurt = part(root, "hurt")
    for t in (turn, turn + math.pi / 2):
        slab(hurt, mat("#ffcf9a", 0.7), 0.46, 0.17, 0.1, (x, y, z)).rotation_euler = (0, t, 0)
    return hurt


def around(n, r, squash=1.0, start=0.0):
    return [(math.cos(a) * r, math.sin(a) * r * squash) for a in (start + i / n * math.tau for i in range(n))]


toast = character("toast", iris="#8a4a1f")
loaf = [(0.74, -0.86), (0.76, 0.2), (0.92, 0.42), (0.9, 0.7), (0.66, 0.88), (0.3, 0.88), (0, 0.8), (-0.3, 0.88), (-0.66, 0.88), (-0.9, 0.7), (-0.92, 0.42), (-0.76, 0.2), (-0.74, -0.86)]
plate(toast, mat("#b8692a", 0.8), loaf, 0.86)
plate(toast, mat("#ffdf9e", 0.8), move(loaf, 0, 0, 0.86), 0.3, (0, -0.36, 0))
mouth(toast)
slab(toast, mat("#ffe45c", 0.3), 0.36, 0.26, 0.16, (-0.42, -0.56, 0.5)).rotation_euler = (0, 0.3, 0)
jam = part(toast, "giant")
fuse(jam, mat("#e0245c", 0.15), [((x, y, z), (r, 0.5, h)) for x, y, z, r, h in ((-0.5, 0, 0.8, 0.4, 0.18), (0.1, 0, 0.8, 0.5, 0.17), (0.6, 0, 0.78, 0.32, 0.2), (-0.62, -0.1, 0.56, 0.14, 0.34), (0.66, -0.1, 0.5, 0.14, 0.4))], 0.05)
burnt = part(toast, "hurt")
fuse(burnt, mat("#4a2a18", 0.9), [((-0.5, -0.5, -0.56), (0.3, 0.07, 0.26)), ((-0.22, -0.5, -0.66), (0.24, 0.07, 0.17))], 0.05)

sandwich = character("sandwich", iris="#3f8a2e")
bread = [(0.92, -0.08), (0.94, 0.4), (0.78, 0.68), (0.36, 0.8), (-0.36, 0.8), (-0.78, 0.68), (-0.94, 0.4), (-0.92, -0.08)]
plate(sandwich, mat("#d9913f", 0.75), bread, 1.0)
plate(sandwich, mat("#ffe6b0", 0.75), [(x * 0.88, z * 0.88 + 0.03) for x, z in bread], 0.16, (0, -0.46, 0))
plate(sandwich, mat("#4fc244", 0.5), [(x, -0.12 + 0.1 * (i % 2) - (0.16 if i > 12 else 0)) for i, x in enumerate([1.02 - k * 0.17 for k in range(13)] + [-1.02 + k * 0.17 for k in range(13)])], 1.16)
slab(sandwich, mat("#ff8fa0", 0.45), 1.9, 0.16, 1.1, (0, 0, -0.36))
plate(sandwich, mat("#ffc21f", 0.4), [(0.98, -0.42), (0.98, -0.52), (0.5, -0.52), (0.34, -0.76), (0.16, -0.52), (-0.98, -0.52), (-0.98, -0.42)], 1.14)
slab(sandwich, mat("#d9913f", 0.75), 1.8, 0.34, 1.0, (0, 0, -0.72))
tongue = part(sandwich, "wingR", (0.16, -0.56, -0.34))  # a slice of ham
plate(tongue, mat("#ff6f8a", 0.4), [(0.24, 0), (0.24, -0.3), (0.12, -0.42), (-0.12, -0.42), (-0.24, -0.3), (-0.24, 0)], 0.12)
stick = part(sandwich, "top", (0, 0, 0.76))
tube(stick, cream, [(0, 0, 0), (0, 0, 0.62)], [0.035, 0.035], 6)
ball(stick, mat("#7fae2e", 0.3), (0, 0, 0.42), (0.19, 0.17, 0.2), sub=2)
ball(stick, red, (0, -0.15, 0.42), (0.07, 0.05, 0.07), sub=1)
extra = part(sandwich, "giant")
for x, z in ((-0.8, -0.3), (0.82, -0.26), (-0.3, -0.42)):
    disc(extra, mat("#7fbf3a", 0.4), 0.24, 0.12, (x, -0.66, z))
    disc(extra, mat("#d8f08a", 0.4), 0.18, 0.06, (x, -0.72, z))
for x in (-1.0, 1.0):
    disc(extra, mat("#f0402e", 0.35), 0.32, 0.5, (x, -0.1, -0.36))
sauce = part(sandwich, "hurt")
fuse(sauce, mat("#e8241f", 0.2), [((-0.56, -0.54, 0.46), (0.24, 0.07, 0.2)), ((-0.72, -0.54, 0.24), (0.09, 0.06, 0.16)), ((-0.4, -0.54, 0.28), (0.08, 0.06, 0.12))], 0.045)

cactus = character("cactus", iris="#b8326a")
leaf = mat("#3fae5a", 0.6)
fuse(cactus, leaf, [((0, 0, 0.36), (0.74, 0.56, 0.58)), ((0, 0, -0.1), (0.78, 0.58, 0.6)), ((0, 0, -0.4), (0.7, 0.54, 0.4))])
for x in (-0.62, -0.36, 0.64):
    tube(cactus, mat("#2f8a47", 0.6), [(x * 0.6, -0.42 + abs(x) * 0.3, 0.84 - abs(x) * 0.3), (x, -0.5 + abs(x) * 0.42, 0.3), (x, -0.5 + abs(x) * 0.42, -0.5)], [0.03, 0.05, 0.04], 6)
for s, name, z in ((-1, "wingL", -0.1), (1, "wingR", 0.06)):
    arm = part(cactus, name, (s * 0.7, 0, z))
    noodle(arm, leaf, [(0, 0, 0), (s * 0.3, 0, 0.02), (s * 0.4, 0, 0.22), (s * 0.4, 0, 0.52)], [0.17, 0.19, 0.19, 0.16], 10)
for x, z in ((-0.5, 0.62), (0.56, 0.6), (-0.66, 0.1), (-0.5, -0.36), (0.74, -0.3), (-0.1, 0.72)):
    for t in (-0.5, 0.5):
        tube(cactus, white, [(x, -0.44, z), (x + t * 0.16, -0.6, z + 0.08)], [0.03, 0.01], 5)
cylinder(cactus, mat("#d9703a", 0.7), (0, 0, -0.96), 0.52, 0.36, 0.66)
flat_ring(cactus, mat("#c45a28", 0.7), (0, 0, -0.58), 0.66, 0.09)
mouth(cactus, 0.2, 0.18)


def bloom(root, x, y, z, r=0.16, color="#ff6fae"):
    for a in range(5):
        t = a / 5 * math.tau
        ball(root, mat(color, 0.5), (x + math.cos(t) * r, y, z + math.sin(t) * r), (r * 0.72, r * 0.4, r * 0.72), sub=2)
    ball(root, yellow, (x, y - r * 0.4, z), (r * 0.5, r * 0.35, r * 0.5), sub=2)


bloom(part(cactus, "top"), 0.16, -0.1, 0.98, 0.17)
flowers = part(cactus, "giant")
for x, z, c in ((-0.6, 0.5, "#ffd23f"), (0.74, 0.46, "#ff6fae"), (-0.62, -0.24, "#ff6fae"), (0.62, -0.4, "#ffffff"), (-1.1, 0.5, "#ffffff"), (1.1, 0.66, "#ffd23f")):
    bloom(flowers, x, -0.56, z, 0.17, c)
plaster(cactus, -0.4, 0.62)

teapot = character("teapot", iris="#2f6fd0")
china = mat("#f4fbff", 0.15)
ball(teapot, china, (0, 0, -0.04), (0.86, 0.66, 0.78), sub=4)
noodle(teapot, china, [(0.66, 0, -0.34), (1.0, 0, -0.16), (1.14, 0, 0.2), (1.34, 0, 0.42)], [0.24, 0.18, 0.13, 0.15], 12)
ring(teapot, blue, (1.33, 0, 0.42), 0.13, 0.04, rot=(math.pi / 2, 0.7, 0))
noodle(teapot, china, [(-0.7, 0, 0.36), (-1.12, 0, 0.4), (-1.24, 0, 0.0), (-1.04, 0, -0.36), (-0.7, 0, -0.38)], [0.1, 0.11, 0.11, 0.1, 0.09], 10)
flat_ring(teapot, blue, (0, 0, 0.6), 0.5, 0.07)
flat_ring(teapot, blue, (0, 0, -0.74), 0.46, 0.1)
lid = part(teapot, "wingR", (0, 0, 0.6))
ball(lid, mat("#8fd0ff", 0.15), (0, 0, 0.0), (0.48, 0.44, 0.24))
ball(part(teapot, "top"), gold, (0, 0, 0.92), (0.13, 0.13, 0.13), sub=2)
bloom(teapot, -0.52, -0.5, -0.1, 0.1, "#5fa8ff")
bloom(teapot, 0.6, -0.5, -0.42, 0.09, "#5fa8ff")
mouth(teapot, 0.17, 0.16, -0.64, -0.26, False)
steam = part(teapot, "giant")
for x, z, r in ((1.46, 0.72, 0.2), (1.6, 1.0, 0.27), (1.44, 1.32, 0.34), (-0.34, 1.02, 0.18), (0.36, 1.1, 0.22)):
    ball(steam, mat("#ffffff", 0.9, 0.2), (x, 0, z), (r, r, r), 0.03, sub=2)
crack = part(teapot, "hurt")
tube(crack, ink, [(-0.3, -0.66, 0.52), (-0.42, -0.64, 0.34), (-0.26, -0.7, 0.22), (-0.46, -0.66, 0.02), (-0.36, -0.68, -0.16)], [0.02, 0.05, 0.05, 0.05, 0.015], 6)

robot = character("robot", iris="#0f8f86", blush=None)
shellc, dark = mat("#ff9d3f", 0.35), mat("#4a4468", 0.4)
slab(robot, shellc, 1.56, 1.36, 1.0, (0, 0, 0.04))
slab(robot, mat("#ffe2b0", 0.35), 1.34, 0.66, 0.12, (FACE[0] - 0.06, -0.5, 0.14))
slab(robot, dark, 1.1, 0.24, 0.8, (0, 0, -0.76))
slab(robot, dark, 0.72, 0.2, 0.1, (FACE[0], -0.54, -0.38))
for i in range(4):
    slab(robot, white, 0.12, 0.14, 0.08, (FACE[0] - 0.24 + i * 0.16, -0.58, -0.38))
for x in (-0.68, 0.68):
    for z in (-0.52, 0.6):
        ball(robot, steel, (x, -0.52, z), (0.07, 0.05, 0.07), sub=2)
for s, name in ((-1, "wingL"), (1, "wingR")):
    arm = part(robot, name, (s * 0.78, 0, -0.1))
    for i in range(3):
        ball(arm, steel, (s * (0.08 + i * 0.13), 0, 0.02 * i), (0.09, 0.13, 0.13), sub=2)
    ring(arm, dark, (s * 0.58, 0, 0.1), 0.15, 0.07, rot=(0, -0.8 if s > 0 else math.pi - 0.75, 0), arc=0.75)
antenna = part(robot, "top", (0, 0, 0.72))
tube(antenna, steel, [(0, 0, 0), (0, 0, 0.38)], [0.05, 0.04], 6)
ball(antenna, glow("#ff4f5c"), (0, 0, 0.48), (0.15, 0.15, 0.15), sub=2)
power = part(robot, "giant")
for s in (-1, 1):
    tube(power, dark, [(s * 0.5, 0.2, 0.7), (s * 0.5, 0.2, 1.02)], [0.12, 0.15], 10)
    ball(power, glow("#ffe14a"), (s * 0.5, 0.2, 1.06), (0.17, 0.17, 0.26), sub=2)
    slab(power, glow("#ff4f5c"), 0.36, 0.08, 0.06, (FACE[0] + s * EYE, -0.82, 0.54)).rotation_euler = (0, s * -0.35, 0)
spring = part(robot, "hurt")
tube(spring, steel, [(-0.5 + math.cos(i * 1.2) * 0.13, -0.3 + math.sin(i * 1.2) * 0.13, 0.66 + i * 0.026) for i in range(22)], [0.035] * 22, 5)

cloud = character("gloomy", lid="#bcd2f2", iris="#3f5fae", brows=0.12)
fluff = mat("#e2eeff", 0.85)
fuse(cloud, fluff, [((0, 0, 0), (0.78, 0.56, 0.52)), ((-0.62, 0, -0.14), (0.42, 0.42, 0.38)), ((0.66, 0, -0.14), (0.42, 0.42, 0.38)), ((-0.32, 0, 0.44), (0.42, 0.42, 0.38)), ((0.3, 0, 0.5), (0.48, 0.44, 0.42)), ((0, 0, -0.34), (0.66, 0.44, 0.26))], 0.06)
noodle(cloud, ink, [(FACE[0] - 0.18, -0.6, -0.32), (FACE[0], -0.62, -0.24), (FACE[0] + 0.18, -0.6, -0.32)], [0.04, 0.055, 0.04], 8)
drops = part(cloud, "wingR", (0, 0, -0.62))
for x, z in ((-0.52, -0.08), (-0.18, -0.26), (0.18, -0.08), (0.52, -0.24)):
    ball(drops, mat("#38a8ff", 0.15), (x, -0.1, z), (0.1, 0.1, 0.12), sub=2)
    tube(drops, mat("#38a8ff", 0.15), [(x, -0.1, z + 0.04), (x, -0.1, z + 0.24)], [0.09, 0.01], 8)
storm = part(cloud, "giant")
for x, s in ((-0.7, 1), (0.7, -1), (0, 1)):
    plate(storm, glow("#ffe14a"), move([(0.1, 0.3), (-0.2, -0.06), (0.0, -0.06), (-0.1, -0.42), (0.22, 0.04), (0.03, 0.04), (0.26, 0.3)], x, -0.86, 1.1), 0.14, (0, -0.2, 0))
plaster(cloud, -0.5, 0.42, y=-0.5)

dice = character("dice", iris="#d9264f")
block(dice, mat("#fff8ec", 0.25), 1.56, 1.12, 1.56, 0.2)
pip = mat("#7a3fe0", 0.3)
for x in (-0.56, 0.6):
    for z in (0.58, -0.56):
        ball(dice, pip, (x, -0.55, z), (0.13, 0.05, 0.13), sub=2)
ball(dice, pip, (0.79, 0, 0), (0.05, 0.14, 0.16), sub=2)
for x, y in ((-0.4, -0.2), (0, 0), (0.4, 0.2)):
    ball(dice, pip, (x, y, 0.77), (0.13, 0.1, 0.05), sub=2)
mouth(dice, 0.22, 0.2)
lucky = part(dice, "giant")
for x, z in around(8, 1.2, 1.0, 0.39):
    plate(lucky, glow("#ffe14a"), five(0.2), 0.1, (x, -0.1, z))
chip = part(dice, "hurt")
tube(chip, ink, [(-0.8, -0.5, 0.3), (-0.56, -0.58, 0.24), (-0.46, -0.58, 0.36), (-0.3, -0.58, 0.26)], [0.05, 0.05, 0.05, 0.015], 6)

brick = character("mummy", iris="#c4243c", r=0.25, blush=None)
clay = mat("#d9603a", 0.85)
block(brick, clay, 1.76, 0.94, 1.24, 0.1)
gauze, gauze2 = mat("#fff3d6", 0.9), mat("#ecdcb4", 0.9)
for i, (z, tilt, w) in enumerate(((0.56, 0.06, 1.88), (0.44, -0.1, 1.9), (-0.26, 0.08, 1.9), (-0.42, -0.07, 1.9), (-0.56, 0.03, 1.86))):
    block(brick, gauze if i % 2 else gauze2, w, 1.0 + i * 0.02, 0.2, 0.03, (0, 0, z), 1).rotation_euler = (0, tilt, 0)
block(brick, gauze, 0.22, 1.12, 1.3, 0.03, (-0.62, 0, 0), 1).rotation_euler = (0, 0.24, 0)
loose = part(brick, "flapA", (-0.86, -0.2, 0.42))
plate(loose, gauze, [(0.1, 0.1), (-0.2, 0.14), (-0.42, 0.05), (-0.54, 0.1), (-0.52, -0.1), (-0.4, -0.14), (-0.2, -0.05), (0.1, -0.1)], 0.08)
curse = part(brick, "giant")
for s in (-1, 1):
    ball(curse, glow("#7dffa0"), (FACE[0] + s * EYE, -0.86, 0.12), (0.15, 0.05, 0.17), sub=2)
for x, z in ((-1.0, 0.7), (1.02, 0.6), (-1.02, -0.6), (1.0, -0.66)):
    ball(curse, glow("#7dffa0"), (x, -0.2, z), (0.13, 0.13, 0.13), sub=2)
bits = part(brick, "hurt")
for x, z, r in ((0.7, 0.62, 0.17), (0.88, 0.42, 0.12), (0.56, 0.78, 0.1)):
    ball(bits, mat("#b84426", 0.9), (x, -0.5, z), (r, r * 0.7, r), 0.04, sub=2)

washer = character("washer", iris="#2f6fd0")
block(washer, white, 1.56, 1.0, 1.76, 0.12)
slab(washer, mat("#5fd0c0", 0.35), 1.44, 0.24, 0.1, (0, -0.5, 0.68))
for x, c in ((-0.5, red), (-0.24, yellow)):
    ball(washer, c, (x, -0.58, 0.68), (0.08, 0.05, 0.08), sub=2)
slab(washer, ink, 0.46, 0.13, 0.05, (0.4, -0.55, 0.68))
drum = part(washer, "wingR", (FACE[0], -0.56, -0.44))
disc(drum, mat("#2f8fe0", 0.1), 0.27, 0.08, (0, 0, 0))
for i, c in enumerate(("#ff6fae", "#ffd23f", "#ffffff")):
    a = i / 3 * math.tau
    ball(drum, mat(c, 0.6), (math.cos(a) * 0.14, -0.05, math.sin(a) * 0.14), (0.11, 0.05, 0.07), sub=2)
ring(washer, steel, (FACE[0], -0.56, -0.44), 0.31, 0.08)
foam = part(washer, "giant")
fuse(foam, mat("#e6fbff", 0.3), [((x, y, z), (r, r * 0.8, r)) for x, y, z, r in ((0.16, -0.7, -0.6, 0.3), (-0.2, -0.66, -0.78, 0.26), (0.5, -0.66, -0.8, 0.28), (-0.6, -0.5, 0.9, 0.24), (-0.2, -0.4, 0.98, 0.28), (0.3, -0.4, 0.96, 0.3), (0.68, -0.44, 0.88, 0.2))], 0.05)
sock = part(washer, "hurt")
noodle(sock, mat("#ff8a2e", 0.7), [(0.3, -0.66, -0.5), (0.42, -0.72, -0.78), (0.44, -0.72, -0.98), (0.66, -0.72, -1.06)], [0.12, 0.12, 0.13, 0.11], 8)

# ---------------------------------------------------------------- trails: small, drawn many at a time
charm = {name: empty(f"trail_{name}") for name in ("bubbles", "hearts", "stars", "flowers", "notes", "pixels", "crumbs", "confetti", "snow", "canes")}
ball(charm["bubbles"], mat("#8fe4ff", 0.1), (0, 0, 0), (0.8, 0.5, 0.8), sub=2)
ball(charm["bubbles"], mat("#ffffff", 0.1), (-0.28, -0.42, 0.32), (0.22, 0.14, 0.16), sub=1)
plate(charm["hearts"], mat("#ff8fc0", 0.3), heart(0.95), 0.5)
plate(charm["stars"], mat("#ffe14a", 0.3), five(1.0), 0.5)
for x, z in around(5, 0.52):
    ball(charm["flowers"], mat("#ffffff", 0.5), (x, 0, z), (0.42, 0.24, 0.42), sub=1)
ball(charm["flowers"], mat("#ffb81f", 0.5), (0, -0.2, 0), (0.32, 0.2, 0.32), sub=1)
ball(charm["notes"], mat("#7a5cff", 0.4), (-0.24, 0, -0.52), (0.4, 0.26, 0.3), rot=(0, -0.4, 0), sub=2)
slab(charm["notes"], mat("#7a5cff", 0.4), 0.16, 1.3, 0.2, (0.08, 0, 0.14))
plate(charm["notes"], mat("#7a5cff", 0.4), [(0.0, 0.8), (0.62, 0.5), (0.6, 0.12), (0.0, 0.44)], 0.2)
for x, z, c in ((-0.36, 0.36, "#4fe88a"), (0.36, 0.36, "#38d9ff"), (-0.36, -0.36, "#38d9ff"), (0.36, -0.36, "#4fe88a")):
    slab(charm["pixels"], mat(c, 0.3), 0.72, 0.72, 0.5, (x, 0, z))
ball(charm["crumbs"], mat("#e0a04f", 0.9), (0, 0, 0), (0.8, 0.6, 0.66), 0.35, sub=2)
for x, z, c, t in ((-0.45, 0.4, "#ff5fa8", 0.5), (0.4, 0.5, "#ffd23f", -0.6), (0.1, -0.2, "#38b6ff", 1.2), (-0.5, -0.5, "#4fe88a", -0.2), (0.6, -0.5, "#a45cff", 0.8)):
    slab(charm["confetti"], mat(c, 0.4), 0.78, 0.4, 0.2, (x, 0, z)).rotation_euler = (0, t, 0)
for i in range(3):
    slab(charm["snow"], mat("#eafaff", 0.3), 1.9, 0.26, 0.3).rotation_euler = (0, i * math.pi / 3, 0)
for x, z in around(6, 0.62):
    ball(charm["snow"], mat("#bfeaff", 0.3), (x, 0, z), (0.2, 0.2, 0.2), sub=1)

ball(charm["canes"], mat("#f0283c", 0.3), (0, 0, 0), (0.85, 0.4, 0.85), sub=2)
for i in range(3):
    slab(charm["canes"], mat("#fffaf0", 0.3), 1.5, 0.24, 0.9).rotation_euler = (0, i * math.pi / 3, 0)

# ---------------------------------------------------------------- pals
rock = empty("pal_rock")
ball(rock, mat("#9a94b0", 0.9), (0, 0, 0), (0.9, 0.7, 0.68), 0.16)
for s, r in ((-1, 0.27), (1, 0.21)):
    ball(rock, white, (0.1 + s * 0.27, -0.62, 0.2), (r, 0.14, r), sub=2)
    ball(rock, ink, (0.16 + s * 0.27, -0.75, 0.12), (r * 0.5, 0.05, r * 0.5), sub=2)
plate(rock, red, [(-0.4, -0.2), (-0.1, -0.16), (0.36, -0.2), (0.3, -0.36), (-0.3, -0.36)], 0.12, (0, -0.62, 0))
balloon = empty("pal_balloon")
ball(balloon, mat("#ff4f5c", 0.12), (0, 0, 0.3), (0.74, 0.7, 0.86))
ball(balloon, mat("#ffb8c0", 0.1, 0.3), (-0.28, -0.56, 0.62), (0.16, 0.06, 0.22), rot=(0, 0.4, 0), sub=2)
tube(balloon, mat("#d92f40", 0.2), [(0, 0, -0.5), (0, 0, -0.66)], [0.05, 0.15], 8)
umbrella = empty("pal_umbrella")
for i in range(8):
    a0, a1 = i / 8 * math.tau, (i + 1) / 8 * math.tau
    bm = bmesh.new()
    rows = [[bm.verts.new((math.cos(a0 + (a1 - a0) * k / 3) * r, math.sin(a0 + (a1 - a0) * k / 3) * r, z + (0.06 if j == 3 and k in (1, 2) else 0))) for k in range(4)] for j, (r, z) in enumerate(((0.04, 1.02), (0.5, 0.92), (0.86, 0.68), (1.06, 0.36)))]
    for q0, q1 in zip(rows, rows[1:]):
        for k in range(3):
            bm.faces.new((q0[k], q0[k + 1], q1[k + 1], q1[k]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    obj(bm, umbrella, mat("#a45cff" if i % 2 else "#ffe9a8", 0.4)).modifiers.new("thick", "SOLIDIFY").thickness = 0.06
tube(umbrella, steel, [(0, 0, 1.2), (0, 0, -0.8)], [0.04, 0.04], 6)
noodle(umbrella, mat("#a8622c", 0.5), [(0, 0, -0.7), (0, 0, -0.95), (0.12, 0, -1.1), (0.26, 0, -0.98)], [0.07, 0.07, 0.07, 0.05], 8)
fish = empty("pal_fishbowl")
ball(fish, mat("#a8e8ff", 0.08), (0, 0.1, 0), (0.84, 0.66, 0.76), sub=3)
flat_ring(fish, mat("#eafaff", 0.08), (0, 0.1, 0.66), 0.46, 0.09)
fuse(fish, mat("#ff8a1f", 0.35), [((0.08, -0.5, 0), (0.34, 0.2, 0.25)), ((-0.36, -0.5, 0.1), (0.15, 0.08, 0.17)), ((-0.36, -0.5, -0.12), (0.15, 0.08, 0.16))], 0.04)
ball(fish, white, (0.2, -0.7, 0.06), (0.1, 0.05, 0.11), sub=2)
ball(fish, ink, (0.23, -0.75, 0.06), (0.05, 0.03, 0.06), sub=1)
for s, name in ((-1, "wingL"), (1, "wingR")):
    blade = part(fish, name, (0, 0.1, 1.0))
    slab(blade, red, 0.9, 0.09, 0.2, (s * 0.45, 0, 0))
tube(fish, steel, [(0, 0.1, 0.6), (0, 0.1, 1.0)], [0.05, 0.05], 6)
plane = empty("pal_plane")
plate(plane, mat("#fffaf0", 0.8), [(1.1, 0), (-0.9, 0.5), (-0.6, 0.06)], 0.08)
plate(plane, mat("#c9d8f5", 0.8), [(1.1, 0), (-0.6, 0.06), (-0.8, -0.34)], 0.1)
plate(plane, mat("#fffaf0", 0.8), [(1.1, 0), (-0.6, 0.06), (-0.5, -0.12)], 0.5)
lolly = empty("pal_lolly")
disc(lolly, mat("#ff6fae", 0.15), 0.66, 0.24, (0, 0, 0.5))
tube(lolly, white, [(math.cos(i * 0.42) * (0.04 + i * 0.019), -0.15, 0.5 + math.sin(i * 0.42) * (0.04 + i * 0.019)) for i in range(30)], [0.06] * 30, 6)
tube(lolly, cream, [(0, 0, -0.1), (0, 0, -1.1)], [0.07, 0.07], 8)
snail = empty("pal_snail")
noodle(snail, mat("#ffcf8a", 0.4), [(-0.9, 0, -0.44), (0, 0, -0.44), (0.6, 0, -0.38), (0.8, 0, 0.02)], [0.08, 0.24, 0.24, 0.2], 10)
ball(snail, mat("#a45cff", 0.3), (-0.12, 0, 0.12), (0.56, 0.4, 0.56))
tube(snail, mat("#e0c2ff", 0.3), [(-0.12 + math.cos(i * 0.5) * (0.05 + i * 0.018), -0.36 + i * 0.004, 0.12 + math.sin(i * 0.5) * (0.05 + i * 0.018)) for i in range(24)], [0.05] * 24, 5)
for x in (0.7, 0.96):
    tube(snail, mat("#ffcf8a", 0.4), [(0.8, 0, 0.1), (x, 0, 0.44)], [0.06, 0.04], 6)
    ball(snail, white, (x, -0.03, 0.5), (0.13, 0.12, 0.13), sub=2)
    ball(snail, ink, (x + 0.04, -0.14, 0.5), (0.06, 0.03, 0.07), sub=1)
yoyo = empty("pal_yoyo")
disc(yoyo, mat("#22c9a8", 0.2), 0.8, 0.22, (0, -0.2, 0))
disc(yoyo, mat("#22c9a8", 0.2), 0.8, 0.22, (0, 0.2, 0))
disc(yoyo, mat("#ffd23f", 0.2), 0.46, 0.1, (0, -0.34, 0))
plate(yoyo, mat("#ff4f86", 0.2), five(0.3), 0.08, (0, -0.41, 0))
kite = empty("pal_kite")
for pts, c in (([(0, 0), (0, 1.0), (0.7, 0.1)], "#38b6ff"), ([(0, 0), (0.7, 0.1), (0, -1.1)], "#ffd23f"), ([(0, 0), (0, -1.1), (-0.7, 0.1)], "#ff6fae"), ([(0, 0), (-0.7, 0.1), (0, 1.0)], "#4fe88a")):
    plate(kite, mat(c, 0.6), pts, 0.12)
ribbon = part(kite, "flapA", (0, 0, -1.1))
for i in range(4):
    plate(ribbon, (red, blue)[i % 2], [(0.05, 0), (0.2, -0.14), (-0.05, -0.12), (-0.2, -0.26), (-0.2, -0.02)], 0.08, (0.08 * (-1) ** i, 0, -i * 0.26))
puppet = empty("pal_sock")
sock_ = mat("#ff7a4a", 0.85)
noodle(puppet, sock_, [(-0.1, 0, -1.0), (-0.12, 0, -0.2), (0.0, 0, 0.3), (0.5, 0, 0.42)], [0.28, 0.3, 0.36, 0.3], 12)
tube(puppet, mat("#ffcf9a", 0.85), [(0.2, 0, 0.04), (0.62, 0, 0.06)], [0.22, 0.2], 10)
for z in (-0.9, -0.6):
    flat_ring(puppet, mat("#fff0d0", 0.85), (-0.11, 0, z), 0.3, 0.05)
for x, r in ((0.06, 0.2), (0.36, 0.17)):
    ball(puppet, white, (x, -0.26, 0.68), (r, 0.12, r), sub=2)
    ball(puppet, ink, (x + 0.05, -0.37, 0.68), (r * 0.5, 0.05, r * 0.5), sub=2)
for x in (-0.3, -0.12, 0.06):
    tube(puppet, yellow, [(x, 0.1, 0.56), (x - 0.12, 0.1, 0.94)], [0.07, 0.02], 6)

# ---------------------------------------------------------------- export
PREVIEW = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
if PREVIEW[1:]:
    for o in [o for o in bpy.context.scene.collection.objects if not o.parent and not o.name.startswith(tuple(PREVIEW[1:]))]:
        for piece in [*o.children_recursive, o]:
            bpy.data.objects.remove(piece)
roots = bake()
if not PREVIEW:
    export("wardrobe.glb", full=["dice", "washer"])

# ---------------------------------------------------------------- icons
cam = studio()
if PREVIEW:
    bpy.context.scene.render.film_transparent = False
    cols = 9
    for i, o in enumerate(roots):
        o.location = ((i % cols) * 3.2, 0, -(i // cols) * 3.2)
    rows = (len(roots) + cols - 1) // cols
    cam.data.ortho_scale, cam.location = cols * 3.2, ((cols - 1) * 1.6, -30, -(rows - 1) * 1.6)
    if cols < rows:
        cam.data.ortho_scale = rows * 3.2
    render(PREVIEW[0], 1800, int(1800 * rows / cols))
else:
    for o in bpy.context.scene.collection.objects:
        if o.name.endswith(("__giant", "__hurt")):  # only seen in the game
            for piece in o.children:
                piece.hide_render = True
    for o in roots:
        o.location = (0, 0, 500)
    framed_icons(cam, [o.name for o in roots if not o.name.startswith("corners_") and (o.name.endswith("_6") or o.name[-2] != "_")])

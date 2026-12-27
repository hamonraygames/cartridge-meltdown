# blender -b -P assets/build_wardrobe.py  ->  assets/wardrobe.glb and icons for everything in src/wardrobe.js
# Add "-- preview.png name name ..." to only render a contact sheet of those models.
# Hair and hats stand on z=0. Glasses, characters and body wear are in the hero's own space, with the face at FACE.
# Belts are 1 wide to each side and get stretched to fit. Parts named "__flap..." flutter.
import os, sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from clay import *
from persia import merlons, lotus, pillar, bulls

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
    ring(tree, mat("#fffaf0", 0.8), (0, 0, z + 0.07), r * 0.8, 0.045, rot=(math.pi / 2, 0, 0))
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
neck = [(1.2, -0.72, 0.1), (1.32, -0.76, 0.3), (1.28, -0.76, 0.48)]
noodle(swim, mat("#ff8fc4", 0.3), neck, [0.2, 0.15, 0.17], 10)  # a tiny flamingo looks ahead
ball(swim, mat("#ff8fc4", 0.3), (1.32, -0.76, 0.54), (0.23, 0.2, 0.2), sub=2)
tube(swim, ink, [(1.48, -0.76, 0.52), (1.7, -0.76, 0.36)], [0.09, 0.03], 8)
ball(swim, ink, (1.36, -0.96, 0.6), (0.05, 0.03, 0.06), sub=1)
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
plate(cloth, mat("#22b8a0", 0.6), [(0.5, 0.2), (-0.5, 0.34), (-1.1, 0.3), (-1.8, 0.5), (-2.4, 0.3), (-2.2, -0.2), (-2.42, -0.8), (-1.8, -1.0), (-1.0, -1.34), (-0.3, -1.4), (0.4, -1.1)], 0.12)
plate(cloth, yellow, [(-1.96, 0.48), (-2.42, 0.3), (-2.22, -0.2), (-2.44, -0.8), (-1.98, -0.98), (-1.98, -0.24)], 0.15)
for i in range(3):
    plate(cloth, yellow, five(0.16), 0.15, (-1.3 - (i % 2) * 0.3, 0, 0.08 - i * 0.38))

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
    ball(curse, glow("#7dffa0"), (FACE[0] + s * EYE, -0.84, 0.12), (0.13, 0.06, 0.15), sub=3)
for x, z in ((-1.0, 0.7), (1.02, 0.6), (-1.02, -0.6), (1.0, -0.66)):
    ball(curse, glow("#7dffa0"), (x, -0.2, z), (0.13, 0.13, 0.13), sub=3)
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

king = character("king", iris="#7a3f12", blush="#e8906a")
glaze, sand, night = mat("#12a5a8", 0.3), mat("#f0b987", 0.6), mat("#28305f", 0.45)
fuse(king, glaze, [((0, 0, -0.04), (0.82, 0.56, 0.7)), ((0, 0, -0.56), (0.92, 0.56, 0.4))])
ball(king, sand, (0.08, -0.2, 0.16), (0.7, 0.44, 0.48))
for i in range(5):  # the curled beard, cut square
    row = 7 - i // 2
    for k in range(row):
        x = FACE[0] + (k - (row - 1) / 2) * 0.16
        if i or abs(x - FACE[0]) > 0.2:
            ball(king, night, (x, -0.68 - 0.05 * math.cos((x - FACE[0]) * 2), -0.2 - i * 0.14), (0.1, 0.1, 0.09), sub=2)
for s in (-1, 1):
    noodle(king, night, [(FACE[0], -0.72, -0.12), (FACE[0] + s * 0.24, -0.76, -0.17), (FACE[0] + s * 0.44, -0.7, -0.08)], [0.07, 0.08, 0.03], 8)
    brow(king, FACE[0] + s * EYE, -0.74, 0.5, 0.2, -s * 0.03)
    for x, z in ((0.72, 0.26), (0.8, 0.08), (0.76, -0.1), (0.88, -0.04)):
        ball(king, night, (0.06 + s * x, -0.2, z), (0.13, 0.17, 0.12), sub=2)
for z, r in ((-0.86, 0.72), (-0.62, 0.88)):
    ring(king, gold, (0, 0, z), r, 0.05, rot=(math.pi / 2, 0, 0)).scale = (1, 1, 0.66)
crown = part(king, "top", (0.04, 0, 0.56))
merlons(crown)
hand = part(king, "wingR", (0.8, -0.3, -0.34))
noodle(hand, glaze, [(-0.1, 0, 0), (0.16, -0.12, -0.06), (0.3, -0.24, 0.1)], [0.16, 0.18, 0.15], 10)
ball(hand, sand, (0.32, -0.28, 0.16), (0.12, 0.11, 0.12), sub=2)
lotus(hand, (0.36, -0.3, 0.5), 0.3)
court = part(king, "giant")
for s in (-1, 1):
    pillar(court, (s * 1.42, 0.3, -0.9), 1.5, 0.2)
    bulls(court, (s * 1.42, 0.3, 0.68), 0.36)
plaster(king, 0.62, 0.44)

# ---------------------------------------------------------------- clothes cut from the surface of each body
CHARACTERS = ["toast", "dice", "cactus", "gloomy", "washer", "teapot", "robot", "mummy", "sandwich", "king"]


def solid(o):
    """The mesh of an object with its modifiers applied."""
    return bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get()))


def body_of(n):
    """One closed mesh around everything big on this body."""
    bpy.context.view_layer.update()
    parts = [o for o in bpy.data.objects[n].children if o.type == "MESH"] if n in CHARACTERS else bodies[n]
    space = [o.dimensions.x * o.dimensions.y * o.dimensions.z for o in parts]
    bm = bmesh.new()
    for o, size in zip(parts, space):
        if size > max(space) * 0.15:
            me = solid(o)
            me.transform(o.matrix_basis)
            bm.from_mesh(me)
    if n in CHARACTERS:
        hull = bmesh.ops.convex_hull(bm, input=bm.verts)
        bmesh.ops.delete(bm, geom=[g for g in {*hull["geom_interior"], *hull["geom_unused"]} if isinstance(g, bmesh.types.BMVert)], context="VERTS")
    return bm


def cloth(root, material, body, grow, cuts=(), hole=None, only=None):
    """A layer over the body. Keeps the inner side of every (point, direction) cut, without the hole, and only what is inside `only`."""
    o = obj(body.copy(), None, material)
    remesh = o.modifiers.new("even", "REMESH")
    remesh.mode, remesh.voxel_size = "VOXEL", 0.08
    o.modifiers.new("smooth", "SMOOTH").iterations = 2
    o.modifiers.new("grow", "DISPLACE").strength = grow
    o.modifiers["grow"].mid_level = 0
    o.modifiers.new("fewer", "DECIMATE").ratio = 0.3
    bm = bmesh.new()
    bm.from_mesh(solid(o))
    bpy.data.objects.remove(o)
    for (x, z), (dx, dz) in cuts:
        made = bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=(x, 0, z), plane_no=(dx, 0, dz), clear_outer=True)
        edges = [e for e in made["geom_cut"] if isinstance(e, bmesh.types.BMEdge)]
        if edges:
            bmesh.ops.holes_fill(bm, edges=edges)
    if not bm.faces:
        return bm.free()
    bmesh.ops.triangulate(bm, faces=bm.faces[:])
    o = obj(bm, root, material)
    for outline, how in ((hole, "DIFFERENCE"), (only, "INTERSECT")):
        if not outline:
            continue
        tool = plate(None, material, outline, 3, (0, -1.8, 0))  # from far in front to just inside the body
        tool.modifiers.clear()
        cut = o.modifiers.new("cut", "BOOLEAN")
        cut.operation, cut.object, cut.solver = how, tool, "EXACT"
        me = solid(o)
        o.modifiers.clear()
        o.data = me
        bpy.data.objects.remove(tool)
    if not o.data.polygons:
        bpy.data.objects.remove(o)
        return None
    for q in o.data.polygons:
        q.use_smooth = True
    o.data.set_sharp_from_angle(angle=0.8)
    return o


def face_hole(k=1.0, x=0.17, z=0.06, w=0.72, h=0.54):
    return [(x + w * k * math.copysign(abs(math.cos(a)) ** 0.7, math.cos(a)), z + h * k * math.copysign(abs(math.sin(a)) ** 0.7, math.sin(a))) for a in (i / 28 * math.tau for i in range(28))]


bodies = {}
for n, (_, _, outline) in HEROES.items():
    bodies[n] = [plate(None, white, outline, 1.0), plate(None, white, [(x * 0.68 + 0.04, z * 0.68) for x, z in outline], 0.3, (0, -0.44, 0))]

below, above, left, right = (lambda z: ((0, z), (0, 1))), (lambda z: ((0, z), (0, -1))), (lambda x: ((x, 0), (1, 0))), (lambda x: ((x, 0), (-1, 0)))
denim, denim2, rain, rain2 = mat("#3f6fd9", 0.7), mat("#2c4fa8", 0.7), mat("#ffc91f", 0.3), mat("#ffe89a", 0.3)
for n in [*HEROES, *CHARACTERS]:
    body = body_of(n)
    front = BVHTree.FromBMesh(body)
    hole = face_hole(0.82) if n == 1 else face_hole()
    bare = [left(0.62)] if n in (1, 3) else []  # their nose stays out

    def on(x, z):
        """The spot on the front of the body, if it is flat enough there."""
        at, normal, _, _ = front.ray_cast(Vector((x, -5, z)), Vector((0, 1, 0)))
        return at.y if at and normal.y < -0.7 else None

    pants = empty(f"wear_pants_{n}")
    cloth(pants, denim, body, 0.06, [below(-0.46)])
    cloth(pants, denim2, body, 0.085, [below(-0.44), above(-0.54)])
    for x0, x1 in ((-0.54, -0.36), (0.78, 0.94)):
        cloth(pants, denim, body, 0.05, [right(x0), left(x1), above(-0.5)])
        x = (x0 + x1) / 2
        if on(x, -0.48) is not None:
            ball(pants, gold, (x, on(x, -0.48) - 0.1, -0.48), (0.09, 0.05, 0.09), sub=2)
    if on(0.18, -0.72) is not None:
        slab(pants, denim2, 0.34, 0.24, 0.08, (0.18, on(0.18, -0.72) - 0.06, -0.72))

    coat = empty(f"wear_raincoat_{n}")
    cloth(coat, rain, body, 0.09, bare, hole)
    cloth(coat, rain2, body, 0.12, bare, hole, face_hole(0.95) if n == 1 else face_hole(1.13))
    for x in (-0.1, 0.18, 0.46):
        if on(x, -0.72) is not None:
            ball(coat, mat("#f0762e", 0.4), (x, on(x, -0.72) - 0.1, -0.72), (0.08, 0.05, 0.08), sub=2)

    pyjamas = empty(f"wear_pyjamas_{n}")
    cloth(pyjamas, mat("#fff6e0", 0.8), body, 0.08, bare, hole)
    for i in range(6):
        z = -1.24 + i * 0.46
        cloth(pyjamas, mat("#5fb8ff", 0.8), body, 0.1, [*bare, below(z + 0.22), above(z)], hole)

    dots = empty(f"wear_dots_{n}")
    k = 0.26 if n == 1 else 0.36
    for i, (x, z) in enumerate(((q + (row % 2) / 2) * k, row * k * 0.86) for row in range(-5, 6) for q in range(-5, 6)):
        on_face = ((x - 0.17) / 0.74) ** 2 + ((z - 0.06) / 0.58) ** 2 < (0.7 if n == 1 else 1)
        at, normal, _, _ = front.ray_cast(Vector((x, -5, z)), Vector((0, 1, 0)))
        if at and normal.y < -0.4 and not on_face:
            disc(dots, mat(("#ff3f98", "#2f8fff", "#fffaf0")[i % 3], 0.4), k * 0.36, 0.1, at).rotation_euler = Vector((0, -1, 0)).rotation_difference(normal).to_euler()
    body.free()
for plates in bodies.values():
    for o in plates:
        bpy.data.objects.remove(o)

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
    framed_icons(cam, [o.name for o in roots if not o.name.startswith("corners_") and (o.name.endswith("_6") or not o.name.startswith(("wear_pants", "wear_raincoat", "wear_pyjamas", "wear_dots")))])

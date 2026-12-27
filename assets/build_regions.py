# blender -b -P assets/build_regions.py  ->  assets/regions.glb and icons: things from all over the world, see src/regions.js.
# Headgear stands on z=0. Things to hold have their grip at the middle and point to +x. Beards and moustaches are in the hero's own space.
# Add "-- preview.png name ..." to only render a contact sheet.
import os, sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from mathutils import Matrix
from clay import *
from persia import GOLD, STONE, PINK, PETAL, TURQUOISE, merlons, lotus, flutes, pillar, bulls

white, cream, ink = mat("#fffdf6", 0.4), mat("#fff0d0", 0.7), mat("#2b1650", 0.4)
red, brown, felt, night = mat("#e8323c", 0.45), mat("#8a4a26", 0.6), mat("#3a3346", 0.85), mat("#28305f", 0.45)
wine, rose = mat("#b01f3a", 0.75), mat("#e88a95", 0.75)
FACE = (0.16, -0.62, 0.12)


def bend(points, steps=5):
    """More points, on a smooth line through these."""
    pts = [Vector(q) for q in (points[0], *points, points[-1])]
    out = []
    for a, b, c, d in zip(pts, pts[1:], pts[2:], pts[3:]):
        for t in (i / steps for i in range(steps)):
            out.append(b + (c - a) * t / 2 + (a * 2 - b * 5 + c * 4 - d) * t * t / 2 + (b * 3 - a - c * 3 + d) * t ** 3 / 2)
    return [*out, pts[-1]]


def noodle(root, material, points, radii, sides=8):
    return tube(root, material, bend(points), [r[0] for r in bend([(r, 0, 0) for r in radii])], sides)


def sheet(root, at, nu, nv, paint, thick=0.06):
    """A bent cloth woven from little squares. at(u, v) is a point, paint(i, j) the material of a square."""
    grid = [[Vector(at(i / nu, j / nv)) for j in range(nv + 1)] for i in range(nu + 1)]
    for material in {paint(i, j) for i in range(nu) for j in range(nv)}:
        bm = bmesh.new()
        spots = {}
        spot = lambda i, j: spots.setdefault((i, j), bm.verts.new(grid[i][j])) if (i, j) not in spots else spots[i, j]
        for i in range(nu):
            for j in range(nv):
                if paint(i, j) == material:
                    bm.faces.new((spot(i, j), spot(i + 1, j), spot(i + 1, j + 1), spot(i, j + 1)))
        obj(bm, root, material).modifiers.new("thick", "SOLIDIFY").thickness = thick


def yazdi(i, j):
    return (cream if i % 2 and j % 2 else rose) if i % 2 or j % 2 else wine


# ---------------------------------------------------------------- Iran
def hat_shapoo(root):
    disc(root, felt, 0.86, 0.09, (0, 0, 0)).rotation_euler = (math.pi / 2, 0, 0)
    ring(root, felt, (0, 0, 0.03), 0.84, 0.07, rot=(math.pi / 2, 0, 0))
    cylinder(root, felt, (0, 0, 0), 0.55, 0.56, 0.5, sides=24)
    fuse(root, felt, [((s * 0.17, 0, 0.6), (0.36, 0.46, 0.2)) for s in (-1, 1)], 0.05)  # pinched on top
    flat_ring(root, mat("#17121f", 0.35), (0, 0, 0.13), 0.55, 0.1)
    plate(root, mat("#17121f", 0.35), [(0.02, 0.1), (0.2, 0.17), (0.2, -0.17), (0.02, -0.1), (-0.16, -0.17), (-0.16, 0.17)], 0.08, (0.26, -0.58, 0.14))


def eyes_luti(root):
    hair = mat("#2a1c26", 0.6)
    for s in (-1, 1):
        noodle(root, hair, [(FACE[0], -0.84, -0.14), (FACE[0] + s * 0.24, -0.9, -0.22), (FACE[0] + s * 0.54, -0.86, -0.2), (FACE[0] + s * 0.76, -0.8, 0.0), (FACE[0] + s * 0.74, -0.8, 0.14)], [0.12, 0.17, 0.13, 0.07, 0.02], 10)
        tube(root, hair, [(FACE[0] + s * 0.1, -0.9, 0.44), (FACE[0] + s * 0.3, -0.92, 0.56), (FACE[0] + s * 0.54, -0.86, 0.46)], [0.05, 0.1, 0.04], 8)


def eyes_beard(root):
    for i in range(6):
        row = 8 - i // 2
        for k in range(row):
            x = (k - (row - 1) / 2) * 0.155
            if i > 1 or abs(x) > 0.44:  # room for a smile
                ball(root, night, (FACE[0] + x, -0.8 - 0.08 * math.cos(x * 2), -0.18 - i * 0.14), (0.1, 0.1, 0.09), sub=2)
    for s in (-1, 1):
        noodle(root, night, [(FACE[0], -0.9, 0.06), (FACE[0] + s * 0.24, -0.92, 0.0), (FACE[0] + s * 0.46, -0.84, 0.12)], [0.08, 0.09, 0.03], 8)
        ball(root, GOLD, (FACE[0] + s * 0.14, -0.9, -0.92), (0.07, 0.07, 0.07), sub=2)


def wear_dastmal(root):
    """Over one shoulder, as it should be."""
    def fall(u, v):
        x = -0.92 + v * 0.42 + u * 0.2
        return (x, -0.62 - 0.12 * math.sin(u * math.pi) - 0.03 * math.sin(v * 9), 1.62 - u * 1.3)
    sheet(root, fall, 13, 5, yazdi)
    for i in range(5):
        x = -0.7 + i * 0.09
        tube(root, cream, [(x, -0.62, 0.32), (x + 0.01, -0.64, 0.16)], [0.03, 0.02], 6)
    noodle(root, GOLD, [(0.12, -0.74, 0.28), (0.36, -0.8, 0.1), (0.62, -0.74, 0.26)], [0.035] * 3, 6)  # a watch chain
    disc(root, GOLD, 0.13, 0.08, (0.66, -0.76, 0.18))


def dastmal(root):
    """Cracked like a whip: narrow in the hand, wide at the end."""
    def fly(u, v):
        wide = 0.16 + 0.52 * u ** 0.7
        return (u * 2.5 - 0.2, -0.1 * math.sin(v * 7 + u * 5), (v - 0.5) * wide * 2 + math.sin(u * 5.5) * 0.24 * u)
    sheet(root, fly, 15, 7, yazdi)
    ball(root, wine, (-0.2, 0, 0), (0.17, 0.15, 0.17), sub=2)
    for i in range(7):
        x, y, z = fly(1, (i + 0.5) / 7)
        tube(root, cream, [(x, y, z), (x + 0.24, y, z + 0.03)], [0.035, 0.02], 6)


def hat_merlon(root):
    merlons(root, 0.62)


def lotus_held(root):
    lotus(root, (0, 0, 0), 0.62, 0)
    for o in root.children:
        o.matrix_basis = Matrix.Translation((0.9, 0, 0)) @ Matrix.Rotation(1.2, 4, "Y") @ o.matrix_basis
    noodle(root, mat("#3f9a5a", 0.6), [(-0.5, 0, -0.06), (0.2, 0, 0.05), (0.9, 0, 0)], [0.07] * 3, 8)


def bull_capital(root):
    bulls(root, (0, 0, -0.5), 1.0)


def column(root):
    flutes(root, (0, 0, -1), 2.0, 0.5)


def hat_felt(root):
    wool = mat("#a87a4c", 0.95)
    tube(root, wool, [(0, 0, 0), (0, 0, 0.36), (0, 0, 0.62), (0, 0, 0.74)], [0.62, 0.58, 0.4, 0.14], 24, caps=False)
    ball(root, wool, (0, 0, 0.74), (0.15, 0.15, 0.1), sub=2)
    flat_ring(root, mat("#8a5f38", 0.95), (0, 0, 0.08), 0.6, 0.11)
    for i in range(12):
        a = i / 12 * math.tau
        ball(root, TURQUOISE if i % 2 else cream, (math.cos(a) * 0.64, math.sin(a) * 0.6, 0.18), (0.06, 0.06, 0.06), sub=2)


CARPET = {"#": mat("#a8243a", 0.85), "o": mat("#1f3f7a", 0.85), ".": mat("#ffe2ad", 0.85), "+": mat("#17a398", 0.85), "*": mat("#ffb52e", 0.85)}
WEAVE = ["oooooooooooooooo", "o.*.*.*..*.*.*.o", "o*############*o", "o.#..#.++.#..#.o", "o*#.+#+**+#+.#*o", "o.##+.*oo*.+##.o",
         "o.##+.*oo*.+##.o", "o*#.+#+**+#+.#*o", "o.#..#.++.#..#.o", "o*############*o", "o.*.*.*..*.*.*.o", "oooooooooooooooo"]


def rug(root):
    """Seen from above and in front."""
    sheet(root, lambda u, v: ((u - 0.5) * 3.2, (0.5 - v) * 0.7, (0.5 - v) * 1.4 + 0.05 * math.sin(u * 6)), 16, 12, lambda i, j: CARPET[WEAVE[j][i]], 0.08)
    for s in (-1, 1):
        for i in range(9):
            v = (i + 0.5) / 9
            tube(root, cream, [(s * 1.6, (0.5 - v) * 0.7, (0.5 - v) * 1.4), (s * 1.84, (0.5 - v) * 0.7, (0.5 - v) * 1.4 - 0.05)], [0.035, 0.02], 5)


def rug_roll(root):
    tube(root, CARPET["#"], [(-0.9, 0, 0), (0.9, 0, 0)], [0.34, 0.34], 16, caps=False)
    for x, c in ((-0.78, "o"), (-0.56, "."), (-0.4, "+"), (0.4, "+"), (0.56, "."), (0.78, "o")):
        tube(root, CARPET[c], [(x - 0.06, 0, 0), (x + 0.06, 0, 0)], [0.37, 0.37], 16, caps=False)
    for i in range(3):
        plate(root, CARPET["*"], [(0.16, 0), (0, 0.16), (-0.16, 0), (0, -0.16)], 0.1, ((i - 1) * 0.26, -0.33, 0))
    for s in (-1, 1):
        for i in range(8):
            a = i / 8 * math.tau
            tube(root, cream, [(s * 0.9, math.cos(a) * 0.28, math.sin(a) * 0.28), (s * 1.08, math.cos(a) * 0.32, math.sin(a) * 0.32)], [0.04, 0.02], 5)


def simorgh(root):
    fire, flame, teal, plum = mat("#ff7a2e", 0.5), mat("#ffc23a", 0.45), mat("#14b3a6", 0.4), mat("#8a3fc0", 0.45)
    fuse(root, fire, [((0, 0, 0), (0.66, 0.44, 0.46)), ((0.5, 0, 0.22), (0.4, 0.34, 0.36)), ((-0.5, 0, -0.02), (0.4, 0.28, 0.28))])
    tube(root, fire, [(0.56, 0, 0.2), (0.86, 0, 0.56), (0.92, 0, 0.88)], [0.32, 0.23, 0.26], 14)
    ball(root, flame, (0.18, -0.3, -0.14), (0.42, 0.22, 0.32))
    ball(root, fire, (0.96, 0, 0.98), (0.37, 0.33, 0.35))
    eyes(root, (1.0, -0.3, 1.04), ((-0.12, 0.15), (0.16, 0.14)), iris="#0f8f86", frown=0)
    beak(root, (1.26, -0.04, 0.92), 0.36, 0.13, "#ffd23f")
    for i, (dx, dz, c) in enumerate(((-0.5, 0.46, teal), (-0.26, 0.64, plum), (0.02, 0.7, teal))):  # the crest
        noodle(root, flame, [(0.9, 0, 1.24), (0.9 + dx * 0.5, 0, 1.3 + dz * 0.6), (0.9 + dx, 0, 1.24 + dz)], [0.06, 0.05, 0.04], 6)
        ball(root, c, (0.9 + dx, 0, 1.26 + dz), (0.12, 0.09, 0.14), sub=2)
    for i in range(5):
        ball(root, teal if i % 2 else flame, (0.66 + i * 0.06, -0.3, 0.3 + i * 0.1), (0.09, 0.06, 0.09), sub=2)
    feathers = [(0.5, 0.0), (0.42, 0.5), (0.0, 1.5), (-0.34, 1.72), (-0.42, 1.36), (-0.74, 1.4), (-0.72, 1.02), (-1.0, 0.96), (-0.86, 0.62), (-1.06, 0.46), (-0.6, 0.0)]
    for side, y in (("L", -0.36), ("R", 0.36)):
        w = empty(f"simorgh__wing{side}", root, (-0.02, y, 0.16))
        for k, m, dy in ((1.0, plum, 0.05), (0.8, teal, 0.0), (0.58, flame, -0.05), (0.36, fire, -0.1)):
            plate(w, m, [(x * k, z * k) for x, z in feathers], 0.1, (0, dy * (1 if y < 0 else -1), 0))
    for i, (z, long, c) in enumerate(((0.34, 1.7, teal), (0.02, 2.1, plum), (-0.32, 1.8, teal), (-0.62, 1.3, plum))):  # the train
        tail = empty(f"simorgh__flap{i}", root, (-0.66, 0.02 * i, 0))
        noodle(tail, flame, [(0, 0, 0), (-0.5 * long, 0, z * 0.5 + 0.1), (-long, 0, z)], [0.13, 0.11, 0.06], 8)
        for k in (0.4, 0.62):
            for s in (-1, 1):
                tube(tail, fire, [(-long * k, 0, z * k + 0.06), (-long * k - 0.22, 0, z * k + 0.06 + s * 0.2)], [0.06, 0.02], 6)
        ball(tail, c, (-long, 0, z), (0.3, 0.1, 0.25))
        ball(tail, flame, (-long, -0.08, z), (0.18, 0.06, 0.15), sub=2)
        ball(tail, night, (-long, -0.12, z), (0.09, 0.05, 0.08), sub=2)


def tahdig(root):
    """Three pieces, so you can see who ate one."""
    crust, rice = mat("#f0a02a", 0.35), mat("#ffdf8a", 0.6)
    rng = random.Random(5)
    for i, name in enumerate("ABC"):
        piece = empty(f"tahdig__flap{name}", root)
        a0, a1 = i / 3 * math.tau + 0.06, (i + 1) / 3 * math.tau - 0.06
        rim = [(math.cos(a) * r, math.sin(a) * r) for a, r in ((a0 + (a1 - a0) * k / 12, 1 + 0.035 * (-1) ** k) for k in range(13))]
        middle = (math.cos((a0 + a1) / 2) * 0.06, math.sin((a0 + a1) / 2) * 0.06)
        plate(piece, crust, [middle, *rim], 0.26)
        plate(piece, mat("#d97a1a", 0.4), [(x * 0.9 + middle[0], z * 0.9 + middle[1]) for x, z in [middle, *rim]], 0.12, (0, -0.1, 0))
        for _ in range(26):
            a, r = rng.uniform(a0 + 0.1, a1 - 0.1), rng.uniform(0.3, 0.92)
            ball(piece, rice if rng.random() < 0.7 else crust, (math.cos(a) * r, -0.17, math.sin(a) * r), (0.1, 0.05, 0.045), rot=(0, rng.uniform(0, 3), 0), sub=1)


def item_tahdig(root):
    tahdig(root)
    for i in range(5):  # saffron and barberries
        ball(root, red, (-0.3 + i * 0.16, -0.24, 0.1 * (-1) ** i), (0.08, 0.06, 0.08), sub=2)


def item_simorgh(root):
    """One of her feathers. Whoever holds it can call her."""
    for k, c, dy in ((1.0, "#8a3fc0", 0.0), (0.78, "#14b3a6", -0.05), (0.54, "#ffc23a", -0.1), (0.3, "#28305f", -0.15)):
        vane = [(0, -0.34), (0.3, -0.1), (0.52, 0.34), (0.44, 0.82), (0.12, 1.14), (-0.3, 1.0), (-0.52, 0.6), (-0.46, 0.14), (-0.2, -0.16)]
        plate(root, mat(c, 0.4), [(x * k, 0.44 + (z - 0.44) * k) for x, z in vane], 0.12, (0, dy, 0))
    noodle(root, GOLD, [(-0.12, -0.2, -1.1), (0.02, -0.2, -0.5), (0, -0.2, 0.1)], [0.05, 0.07, 0.03], 8)
    for s in (-1, 1):
        for z in (-0.62, -0.42):
            noodle(root, mat("#ff7a2e", 0.5), [(0, -0.04, z - 0.1), (s * 0.24, -0.04, z + 0.02), (s * 0.36, -0.04, z + 0.24)], [0.07, 0.07, 0.02], 6)


def fruit_pomegranate(root):
    skin = mat("#d9213f", 0.3)
    ball(root, skin, (0, 0, -0.06), (0.86, 0.8, 0.82), 0.03)
    for i in range(6):
        a = i / 6 * math.tau
        tube(root, skin, [(math.cos(a) * 0.13, math.sin(a) * 0.13, 0.66), (math.cos(a) * 0.3, math.sin(a) * 0.3, 1.06)], [0.13, 0.02], 8)
    ball(root, mat("#ffe9b8", 0.6), (0.26, -0.56, -0.02), (0.46, 0.34, 0.5))  # torn open
    for i, (x, z) in enumerate(((0, 0), (0.2, 0.12), (-0.18, 0.14), (0.04, 0.27), (0.2, -0.14), (-0.16, -0.16), (0.03, -0.3), (0.3, 0.0), (-0.3, 0.0))):
        ball(root, mat("#ff2f55", 0.12, 0.15), (0.24 + x, -0.9 + abs(x) * 0.3 + abs(z) * 0.2, -0.02 + z), (0.11, 0.09, 0.12), sub=2)
    ball(root, mat("#ffb0b8", 0.2, 0.2), (-0.48, -0.56, 0.34), (0.11, 0.05, 0.16), sub=2)


def fruit_aril(root):
    tube(root, mat("#ff2f55", 0.12, 0.15), [(0, 0, -0.4), (0, 0, 0.1), (0, 0, 0.8)], [0.5, 0.62, 0.12], 12)
    ball(root, mat("#ffd0d8", 0.1, 0.4), (-0.22, -0.5, 0.2), (0.14, 0.08, 0.22), sub=2)


def pal_tea(root):
    """A slim-waisted glass, and a sugar cube for between your teeth."""
    tea, glass = mat("#d9571a", 0.08, 0.12), mat("#fff2dc", 0.08)
    tube(root, tea, [(0, 0, -0.62), (0, 0, -0.36), (0, 0, -0.04), (0, 0, 0.24), (0, 0, 0.5)], [0.34, 0.44, 0.27, 0.38, 0.44], 20, caps=False)
    tube(root, glass, [(0, 0, 0.5), (0, 0, 0.72)], [0.45, 0.5], 20, caps=False)
    for z, r in ((0.72, 0.5), (-0.04, 0.29)):
        flat_ring(root, GOLD, (0, 0, z), r, 0.04)
    ball(root, mat("#ffd9a0", 0.1, 0.5), (-0.2, -0.36, 0.3), (0.05, 0.03, 0.16), sub=2)
    cylinder(root, white, (0, 0, -0.82), 0.82, 0.1, 0.94, sides=24)
    flat_ring(root, GOLD, (0, 0, -0.72), 0.92, 0.04)
    for x, t in ((0.62, 0.2), (0.76, 0.7)):
        slab(root, white, 0.22, 0.22, 0.22, (x, -0.42, -0.58)).rotation_euler = (0.2, t, 0)
    steam = empty("pal_tea__flapA", root, (0, 0, 0.8))
    for x in (-0.16, 0.14):
        noodle(steam, mat("#ffffff", 0.9, 0.3), [(x, 0, 0), (x + 0.12, 0, 0.22), (x - 0.06, 0, 0.44), (x + 0.06, 0, 0.7)], [0.03, 0.06, 0.05, 0.01], 6)


def trail_lotus(root):
    lotus(root, (0, 0, -0.5), 1.1, 0)


# ---------------------------------------------------------------- nesting dolls
def painted(root, at, k, shawl, dress):
    """One painted wooden doll."""
    x, y, z = at
    tube(root, mat(shawl, 0.25), [(x, y, z - 0.98 * k), (x, y, z - 0.4 * k), (x, y, z + 0.16 * k), (x, y, z + 0.6 * k), (x, y, z + 0.86 * k)], [0.6 * k, 0.74 * k, 0.5 * k, 0.46 * k, 0.2 * k], 18, caps=False)
    ball(root, mat(shawl, 0.25), (x, y, z + 0.86 * k), (0.2 * k, 0.2 * k, 0.12 * k), sub=2)
    ball(root, mat("#ffdcb8", 0.4), (x + 0.04 * k, y - 0.24 * k, z + 0.5 * k), (0.33 * k, 0.26 * k, 0.33 * k), sub=2)
    ball(root, mat("#6b3a22", 0.5), (x + 0.04 * k, y - 0.3 * k, z + 0.72 * k), (0.26 * k, 0.19 * k, 0.12 * k), sub=2)
    for s in (-1, 1):
        ball(root, ink, (x + (0.04 + s * 0.13) * k, y - 0.49 * k, z + 0.5 * k), (0.045 * k, 0.03 * k, 0.06 * k), sub=1)
        ball(root, mat("#ff7f8f", 0.5), (x + (0.04 + s * 0.2) * k, y - 0.46 * k, z + 0.39 * k), (0.07 * k, 0.03 * k, 0.05 * k), sub=1)
    ball(root, red, (x + 0.04 * k, y - 0.51 * k, z + 0.36 * k), (0.06 * k, 0.03 * k, 0.035 * k), sub=1)
    ball(root, mat(dress, 0.3), (x + 0.02 * k, y - 0.4 * k, z - 0.4 * k), (0.48 * k, 0.4 * k, 0.44 * k), sub=2)
    for i in range(5):
        a = i / 5 * math.tau
        ball(root, mat("#ff5a7a", 0.4), (x + (0.02 + math.cos(a) * 0.17) * k, y - 0.76 * k, z + (-0.4 + math.sin(a) * 0.17) * k), (0.12 * k, 0.07 * k, 0.12 * k), sub=1)
    ball(root, GOLD, (x + 0.02 * k, y - 0.82 * k, z - 0.4 * k), (0.1 * k, 0.06 * k, 0.1 * k), sub=1)


def doll(root):
    painted(root, (0, 0, 0), 1, "#e8323c", "#ffd23f")


def hat_doll(root):
    """The upper half of a big one."""
    wood = mat("#e8323c", 0.25)
    tube(root, wood, [(0, 0, 0), (0, 0, 0.2), (0, 0, 0.6), (0, 0, 1.0), (0, 0, 1.24)], [0.72, 0.66, 0.5, 0.44, 0.18], 20, caps=False)
    ball(root, wood, (0, 0, 1.22), (0.2, 0.2, 0.12), sub=2)
    flat_ring(root, mat("#ffcf8a", 0.6), (0, 0, 0.03), 0.7, 0.07)
    ball(root, mat("#ffdcb8", 0.4), (0.06, -0.24, 0.84), (0.33, 0.26, 0.33), sub=2)
    ball(root, mat("#6b3a22", 0.5), (0.06, -0.3, 1.06), (0.26, 0.19, 0.12), sub=2)
    for s in (-1, 1):
        ball(root, ink, (0.06 + s * 0.13, -0.49, 0.84), (0.045, 0.03, 0.06), sub=1)
        ball(root, mat("#ff7f8f", 0.5), (0.06 + s * 0.21, -0.46, 0.73), (0.07, 0.03, 0.05), sub=1)
        for z in (0.16, 0.3):
            ball(root, GOLD, (s * 0.34, -0.52 + z * 0.2, z), (0.08, 0.05, 0.08), sub=1)
    ball(root, red, (0.06, -0.51, 0.7), (0.06, 0.03, 0.035), sub=1)
    ball(root, mat("#ffd23f", 0.3), (0.04, -0.6, 0.3), (0.14, 0.06, 0.14), sub=2)


def pal_dolls(root):
    for x, z, k, shawl, dress in ((-0.7, 0.0, 0.86, "#e8323c", "#ffd23f"), (0.34, -0.25, 0.62, "#2f8fd0", "#ffffff"), (1.06, -0.42, 0.42, "#3fae5a", "#ffe9a0")):
        painted(root, (x, 0, z), k, shawl, dress)


def snack_sushka(root):
    crust = mat("#e39a3f", 0.35)
    ring(root, crust, (0, 0, 0), 0.66, 0.3)
    rng = random.Random(3)
    for _ in range(26):
        a, b = rng.uniform(0, math.tau), rng.uniform(-0.9, 0.9)
        r = 0.66 + 0.28 * math.sin(b)
        ball(root, ink, (math.cos(a) * r, -0.29 * math.cos(b), math.sin(a) * r), (0.035,) * 3, sub=1)


# ---------------------------------------------------------------- a party with a pinata
PAPER = ["#ff4f9a", "#ffd23f", "#2fc4d8", "#8a4fe0", "#ff7a2e", "#5fd35a"]


def fringe(root, x, z, wide, deep, color, y=0.0, teeth=9):
    """A strip of cut paper."""
    outline = [(-wide, deep), (wide, deep)]
    for i in range(teeth):
        a, b = wide - 2 * wide * i / teeth, wide - 2 * wide * (i + 0.5) / teeth
        outline += [(a, 0), (b, 0.07)]
    plate(root, mat(color, 0.8), [*outline, (-wide, 0)], 0.06, (x, y, z))


def pinata(root):
    """A paper llama, full of sweets. It hangs from the middle of its back."""
    fuse(root, mat("#ff4f9a", 0.8), [((0, 0, 0), (0.86, 0.42, 0.46)), ((0.62, 0, 0.4), (0.27, 0.26, 0.6)), ((0.74, 0, 0.96), (0.36, 0.28, 0.27)), ((-0.8, 0, 0.26), (0.2, 0.16, 0.2))])
    for i in range(5):
        fringe(root, -0.04, -0.4 + i * 0.17, 0.62 + 0.14 * math.sin((i + 0.5) / 5 * math.pi), 0.18, PAPER[(i + 1) % 6], -0.4 - 0.05 * math.sin((i + 0.5) / 5 * math.pi))
    for i in range(3):
        fringe(root, 0.62, 0.36 + i * 0.16, 0.27, 0.16, PAPER[(i + 3) % 6], -0.27, 5)
    for x in (-0.55, -0.26, 0.24, 0.52):
        for i in range(3):
            cylinder(root, mat(PAPER[(i * 2 + 1) % 6], 0.8), (x, 0.1 if x in (-0.26, 0.24) else -0.14, -0.98 + i * 0.2), 0.15, 0.2, 0.12, sides=12)
    for s in (-1, 1):
        tube(root, mat("#ffd23f", 0.8), [(0.66, s * 0.14, 1.16), (0.62, s * 0.2, 1.44)], [0.11, 0.04], 8)
    ball(root, white, (0.84, -0.25, 1.02), (0.12, 0.07, 0.13), sub=2)
    ball(root, ink, (0.87, -0.31, 1.02), (0.06, 0.04, 0.08), sub=2)
    ball(root, mat("#ffc2dd", 0.8), (1.04, -0.02, 0.9), (0.15, 0.2, 0.13), sub=2)


def hat_fringe(root):
    """A paper party cone, all fringes."""
    for i in range(6):
        r = 0.74 - i * 0.115
        cylinder(root, mat(PAPER[i], 0.8), (0, 0, i * 0.2), r, 0.24, r - 0.17, sides=18)
        for k in range(9):
            a = (k + i / 2) / 9 * math.tau
            tube(root, mat(PAPER[i], 0.8), [(math.cos(a) * r, math.sin(a) * r, i * 0.2 + 0.03), (math.cos(a) * r * 1.12, math.sin(a) * r * 1.12, i * 0.2 - 0.07)], [0.09, 0.02], 4)
    for i in range(7):
        a = i / 7 * math.tau
        tube(root, mat(PAPER[i % 6], 0.8), [(0, 0, 1.2), (math.cos(a) * 0.16, math.sin(a) * 0.16, 1.5), (math.cos(a) * 0.36, math.sin(a) * 0.36, 1.5)], [0.05, 0.05, 0.02], 6)


def party_stick(root):
    for i in range(8):
        tube(root, mat(PAPER[i % 6], 0.6), [(-0.5 + i * 0.26, 0, 0), (-0.24 + i * 0.26, 0, 0)], [0.11, 0.11], 10, caps=False)
    for i in range(7):
        a = i / 7 * math.tau
        tube(root, mat(PAPER[i % 6], 0.8), [(1.56, 0, 0), (1.74, math.cos(a) * 0.16, math.sin(a) * 0.2), (1.78, math.cos(a) * 0.3, math.sin(a) * 0.36)], [0.05, 0.05, 0.02], 5)


def snack_churro(root):
    dough = mat("#d98a3a", 0.6)
    for s in (-1, 1):
        noodle(root, dough, [(-0.7, 0, -0.2 + s * 0.24), (0, -0.05, -0.12 + s * 0.24), (0.62, 0, 0.1 + s * 0.26)], [0.22, 0.24, 0.2], 6)
    ball(root, mat("#5a2c16", 0.25), (0.62, -0.02, 0.1), (0.34, 0.27, 0.5))
    rng = random.Random(9)
    for _ in range(22):
        x, s = rng.uniform(-0.75, 0.3), rng.choice((-1, 1))
        ball(root, white, (x, -0.24, -0.2 + (x + 0.7) * 0.2 + s * 0.24 + rng.uniform(-0.12, 0.12)), (0.03,) * 3, sub=1)


# ---------------------------------------------------------------- a drum and marigolds
def marigold(root, at, k, color):
    x, y, z = at
    ball(root, mat(color, 0.7), at, (0.2 * k, 0.16 * k, 0.2 * k), sub=2)
    for i in range(7):
        a = i / 7 * math.tau
        ball(root, mat(color, 0.7), (x + math.cos(a) * 0.17 * k, y - 0.02, z + math.sin(a) * 0.17 * k), (0.1 * k, 0.1 * k, 0.1 * k), sub=1)
    ball(root, mat("#ffe27a", 0.7), (x, y - 0.14 * k, z), (0.09 * k, 0.06 * k, 0.09 * k), sub=1)


def hat_marigold(root):
    for i in range(12):
        a = i / 12 * math.tau
        marigold(root, (math.cos(a) * 0.66, math.sin(a) * 0.62, 0.12 + 0.05 * (i % 2)), 1.0, "#ff8a1f" if i % 2 else "#ffc21f")
    for i, x in enumerate((-0.3, 0.0, 0.3)):
        marigold(root, (x, -0.42, 0.42 + (0.14 if i == 1 else 0)), 1.0, "#ffc21f" if i % 2 else "#ff8a1f")
        tube(root, mat("#3fae5a", 0.6), [(x, -0.2, 0.2), (x * 1.5, 0.1, 0.86 + (0.14 if i == 1 else 0))], [0.12, 0.02], 8)


def wear_garland(root):
    for i in range(13):
        a = math.pi * (1.08 + i / 12 * 0.84)
        x, z = math.cos(a) * 0.78, math.sin(a) * 0.74
        marigold(root, (x + 0.05, -0.62 - 0.16 * math.cos(x * 1.6), z + 0.46), 0.86, "#ff8a1f" if i % 2 else "#ffc21f")


def dhol(root):
    """A big two-headed drum, lying on its side."""
    wood, rope = mat("#c0432a", 0.4), mat("#ffe9b8", 0.7)
    tube(root, wood, [(-0.8, 0, 0), (-0.4, 0, 0), (0.4, 0, 0), (0.8, 0, 0)], [0.56, 0.7, 0.7, 0.56], 20, caps=False)
    for s in (-1, 1):
        ball(root, rope, (s * 0.78, 0, 0), (0.1, 0.57, 0.57), sub=3)
        tube(root, GOLD, [(s * 0.72, 0, 0), (s * 0.8, 0, 0)], [0.62, 0.62], 20, caps=False)
    for i in range(12):
        a, b = i / 12 * math.tau, (i + 0.5) / 12 * math.tau
        for p, q in ((a, b), (b, a + math.tau / 12)):
            left, right = (p, q) if p == a else (q, p)
            tube(root, rope, [(-0.74, math.cos(left) * 0.62, math.sin(left) * 0.62), (0, math.cos((left + right) / 2) * 0.76, math.sin((left + right) / 2) * 0.76), (0.74, math.cos(right) * 0.62, math.sin(right) * 0.62)], [0.03] * 3, 5, caps=False)
    for s, c in ((-1, "#2fc4d8"), (1, "#ffc21f")):
        ball(root, mat(c, 0.7), (s * 0.5, -0.66, -0.36), (0.13, 0.13, 0.13), sub=2)
        tube(root, mat(c, 0.7), [(s * 0.5, -0.66, -0.4), (s * 0.5, -0.68, -0.76)], [0.06, 0.12], 8)


def fruit_mango(root):
    fuse(root, mat("#ffb01f", 0.35), [((-0.1, 0, -0.1), (0.72, 0.62, 0.78)), ((0.3, 0, -0.36), (0.44, 0.44, 0.44))], 0.07)
    ball(root, mat("#ff6a3a", 0.35), (-0.3, -0.1, 0.24), (0.48, 0.54, 0.44))
    tube(root, brown, [(-0.16, 0, 0.62), (-0.08, 0, 0.9)], [0.07, 0.05], 8)
    plate(root, mat("#3fae5a", 0.6), [(0, 0), (0.3, 0.24), (0.72, 0.2), (0.4, -0.02)], 0.08, (-0.08, 0, 0.78))
    ball(root, mat("#fff0b0", 0.2, 0.2), (0.24, -0.62, 0.16), (0.12, 0.05, 0.2), sub=2)


# ---------------------------------------------------------------- a paper dragon and lanterns
JADE, SCALE = mat("#1fae8a", 0.45), mat("#ffc93a", 0.45)


def dragon(root):
    """The head. Its body follows, see render/props.js."""
    fuse(root, red, [((-0.1, 0, 0.08), (0.66, 0.56, 0.52)), ((0.5, 0, 0.0), (0.5, 0.42, 0.3))])
    ball(root, SCALE, (0.94, 0, 0.12), (0.2, 0.34, 0.18), sub=2)
    tube(root, SCALE, [(0.0, 0, -0.4), (0.42, 0, -0.5), (0.86, 0, -0.36)], [0.28, 0.24, 0.16], 12)  # the jaw
    for x in (0.3, 0.52, 0.74):
        for z, tip in ((-0.24, -0.38),):
            tube(root, white, [(x, -0.3, z), (x + 0.02, -0.32, tip)], [0.07, 0.02], 6)
    eyes(root, (0.2, -0.42, 0.42), ((-0.2, 0.2), (0.24, 0.19)), iris="#1a8f6a", frown=0)
    for s in (-1, 1):
        noodle(root, SCALE, [(-0.2, s * 0.24, 0.5), (-0.5, s * 0.34, 0.92), (-0.3, s * 0.36, 1.26), (-0.62, s * 0.4, 1.4)], [0.11, 0.09, 0.07, 0.02], 8)
        noodle(root, SCALE, [(0.96, s * 0.24, 0.04), (1.24, s * 0.4, -0.2), (1.02, s * 0.46, -0.56)], [0.06, 0.05, 0.02], 6)
    for i in range(9):
        a = math.pi * (0.55 + i / 8 * 0.95)
        noodle(root, JADE if i % 2 else SCALE, [(-0.3 + math.cos(a) * 0.4, 0, math.sin(a) * 0.4), (-0.36 + math.cos(a) * 0.84, 0, math.sin(a) * 0.76), (-0.44 + math.cos(a) * 1.02, 0, math.sin(a) * 1.02 + 0.1)], [0.2, 0.14, 0.02], 8)


def dragon_part(root):
    """One hoop of the body."""
    ball(root, red, (0, 0, 0), (0.7, 0.62, 0.64), sub=2)
    for x in (-0.3, 0.3):
        ring(root, SCALE, (x, 0, 0), 0.58, 0.07, rot=(0, 0, math.pi / 2))
    ball(root, SCALE, (0, -0.1, -0.34), (0.5, 0.5, 0.36), sub=2)
    tube(root, JADE, [(0.1, 0, 0.5), (-0.08, 0, 0.82), (-0.3, 0, 0.96)], [0.2, 0.12, 0.02], 8)


def pearl(root):
    """What every dragon runs after."""
    tube(root, mat("#c0432a", 0.5), [(-0.7, 0, 0), (0.9, 0, 0)], [0.07, 0.07], 8)
    ball(root, mat("#fff6e0", 0.12, 0.35), (1.2, 0, 0), (0.36, 0.36, 0.36), sub=2)
    for i in range(6):
        a = i / 6 * math.tau
        tube(root, SCALE, [(1.2 + math.cos(a) * 0.36, 0, math.sin(a) * 0.36), (1.2 + math.cos(a + 0.4) * 0.66, 0, math.sin(a + 0.4) * 0.66)], [0.1, 0.01], 6)


def lantern(root, at, k):
    x, y, z = at
    ball(root, mat("#f0313c", 0.4, 0.25), at, (0.72 * k, 0.72 * k, 0.58 * k))
    for i in range(6):
        a = i / 6 * math.pi
        rib = ring(root, SCALE, at, 0.725 * k, 0.028 * k, rot=(0, 0, a))
        rib.scale = (1, 1, 0.8)
    for s in (-1, 1):
        cylinder(root, SCALE, (x, y, z + s * 0.6 * k - 0.07 * k), 0.34 * k, 0.14 * k, sides=16)


def hat_lantern(root):
    lantern(root, (0, 0, 0.56), 0.94)
    ring(root, SCALE, (0, 0, 1.34), 0.14, 0.045)


def pal_lantern(root):
    lantern(root, (0, 0, 0), 1)
    ring(root, SCALE, (0, 0, 0.8), 0.14, 0.04)
    ball(root, SCALE, (0, 0, -0.76), (0.12, 0.12, 0.12), sub=2)
    for i in range(5):
        tube(root, red, [((i - 2) * 0.05, 0, -0.8), ((i - 2) * 0.09, 0, -1.4)], [0.04, 0.03], 6)


def fruit_lychee(root):
    rough = mat("#d93a4f", 0.7)
    ball(root, rough, (0, 0, 0), (0.78, 0.74, 0.78))
    for i in range(46):  # evenly spread bumps
        z = 1 - 2 * (i + 0.5) / 46
        a, r = i * 2.39996, math.sqrt(1 - z * z)
        ball(root, rough, (math.cos(a) * r * 0.76, math.sin(a) * r * 0.72, z * 0.76), (0.1, 0.1, 0.1), sub=1)
    ball(root, mat("#fff4f0", 0.15, 0.1), (0.24, -0.42, -0.1), (0.42, 0.4, 0.46))
    tube(root, brown, [(0, 0, 0.74), (0.06, 0, 1.02)], [0.07, 0.05], 8)
    plate(root, mat("#3fae5a", 0.6), [(0, 0), (0.26, 0.22), (0.68, 0.16), (0.38, -0.04)], 0.08, (0.05, 0, 0.9))


BUILD = [doll, hat_doll, pal_dolls, snack_sushka, pinata, hat_fringe, party_stick, snack_churro, hat_marigold, wear_garland, dhol, fruit_mango,
         dragon, dragon_part, pearl, hat_lantern, pal_lantern, fruit_lychee,
         hat_shapoo, eyes_luti, eyes_beard, wear_dastmal, dastmal, hat_merlon, lotus_held, bull_capital, column, hat_felt, rug, rug_roll, simorgh, tahdig, item_tahdig, item_simorgh,
         fruit_pomegranate, fruit_aril, pal_tea, trail_lotus]
# What you catch: headgear, what is held, and what is on the face.
CATCH = {"luti": (hat_shapoo, dastmal, eyes_luti), "king": (hat_merlon, lotus_held, eyes_beard), "carpet": (hat_felt, rug_roll, None),
         "dolls": (hat_doll, doll, None), "pinata": (hat_fringe, party_stick, None), "dhol": (hat_marigold, dhol, None), "dragon": (hat_lantern, pearl, None)}
ICONS = ["hat_shapoo", "eyes_luti", "eyes_beard", "wear_dastmal", "hat_merlon", "hat_felt", "fruit_pomegranate", "pal_tea", "trail_lotus", "item_simorgh", "hat_doll", "pal_dolls", "hat_fringe", "pinata", "hat_marigold", "wear_garland", "hat_lantern", "pal_lantern"]

for build in BUILD:
    build(empty(build.__name__))
for name, (head, held, face) in CATCH.items():
    root = empty(f"pow_{name}")
    for part, build, loc, turn, k in (("arms", held, (-0.6, -0.3, -0.7), -0.35, 0.62), ("head", head, (0, 0, 0.1), 0, 0.9), ("face", face, (-0.14, 0.2, 0.0), 0, 0.85)):
        if build:
            holder = empty(f"pow_{name}__{part}", root, loc)
            holder.rotation_euler, holder.scale = (0, turn, 0), (k,) * 3
            build(holder)

finish("regions.glb", full=["dastmal"], icons=[*ICONS, *(f"pow_{name}" for name in CATCH)])

# blender -b -P assets/build_worlds2.py  ->  assets/worlds2.glb and icons for the silly worlds
# Add "-- preview.png name name ..." to only render a contact sheet of those models.
import os, sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from clay import *
from mathutils import Euler, Matrix

ink, white, shirt = mat("#2b1650", 0.4), mat("#fffdf6", 0.3), mat("#fff8ea", 0.7)
brass, chrome, orange = metal("#ffc93a", 0.25), metal("#cfd9ea", 0.2), mat("#ff9a2e", 0.45)
red, wood, dark_wood = mat("#d8303c", 0.45), mat("#9a5a34", 0.6), mat("#6b3a2a", 0.6)


def turn(parts, pivot, rot):
    """Rotates finished parts around a point."""
    move = Matrix.Translation(pivot) @ Euler(rot).to_matrix().to_4x4() @ Matrix.Translation(-Vector(pivot))
    for o in parts:
        o.matrix_basis = move @ o.matrix_basis


def curve(parent, material, points, r, sides=6):
    return tube(parent, material, points, [r] * len(points), sides, caps=sides > 5)


def pinstripes(root, material, at, size, count=9):
    """Fine lines from top to bottom, on the side you can see."""
    for i in range(count):
        a = math.pi * (1.02 + 0.96 * i / (count - 1))
        curve(root, material, [(at[0] + math.cos(a) * math.cos(b) * size[0] * 1.012, at[1] + math.sin(a) * math.cos(b) * size[1] * 1.012, at[2] + math.sin(b) * size[2] * 1.012)
                               for b in (-1.1 + 2.2 * k / 5 for k in range(6))], 0.018, 4)


def fedora(root, at, size, color, band, lean=(0.12, 0.2, 0)):
    x, y, z = at
    felt = mat(color, 0.75)
    parts = [
        tube(root, felt, [(x, y, z - 0.03 * size), (x, y, z + 0.03 * size)], [0.86 * size, 0.86 * size], 28, caps=False),
        flat_ring(root, felt, (x, y, z), 0.84 * size, 0.06 * size),
        fuse(root, felt, [((x, y, z + 0.18 * size), (0.52 * size, 0.48 * size, 0.24 * size)), ((x - 0.2 * size, y, z + 0.46 * size), (0.3 * size, 0.36 * size, 0.2 * size)),
                          ((x + 0.2 * size, y, z + 0.42 * size), (0.26 * size, 0.32 * size, 0.18 * size))], 0.05),
        tube(root, mat(band, 0.6), [(x, y, z + 0.04 * size), (x, y, z + 0.18 * size)], [0.545 * size, 0.535 * size], 24, caps=False)]
    turn(parts, at, lean)


# ---------------------------------------------------------------- fowl play
suit, line = mat("#4d5c9c", 0.65), mat("#cdd6f7", 0.7)
yolk = mat("#ffd552", 0.55)

wise = empty("wiseguy")
ball(wise, suit, (-0.1, 0, -0.3), (0.84, 0.68, 0.64), 0.0)
pinstripes(wise, line, (-0.1, 0, -0.3), (0.84, 0.68, 0.64))
ball(wise, yolk, (0.14, 0, 0.34), (0.58, 0.53, 0.52), 0.02)
ball(wise, shirt, (0.34, -0.3, -0.16), (0.32, 0.42, 0.34))
for s_ in (-1, 1):
    plate(wise, mat("#36427a", 0.6), [(0.0, 0.0), (s_ * 0.3, 0.26), (s_ * 0.34, 0.02), (s_ * 0.06, -0.42)][::s_], 0.08, (0.34, -0.68, -0.12))
plate(wise, red, [(-0.07, 0.2), (0.07, 0.2), (0.1, -0.2), (0, -0.32), (-0.1, -0.2)][::-1], 0.08, (0.35, -0.74, -0.14))
eyes(wise, (0.3, -0.46, 0.38), ((-0.2, 0.2), (0.21, 0.19)), lid="#e0ac2a", iris="#7a4a2a", frown=0.08, brow_up=1.25)
beak(wise, (0.6, -0.1, 0.22), 0.44, 0.2)
curve(wise, mat("#e8c98a", 0.7), [(0.84, -0.26, 0.12), (1.22, -0.34, 0.2)], 0.025)  # toothpick
fedora(wise, (0.1, 0, 0.78), 0.8, "#6a78bd", "#2b1650")
legs(wise, -0.05, -0.84, 0.26)
wings(wise, -0.34, 0.66, -0.1, [(0.28, 0.14), (-0.2, 0.28), (-0.7, 0.24), (-0.58, 0.02), (-0.76, -0.18), (-0.3, -0.3), (0.16, -0.2)], "#5e6eb4", 0.16)

pigeon = empty("stool_pigeon")
grey = mat("#8fa3c4", 0.6)
fuse(pigeon, grey, [((-0.14, 0, 0.02), (0.7, 0.54, 0.5)), ((-0.8, 0, -0.08), (0.36, 0.24, 0.16)), ((0.3, 0, 0.42), (0.34, 0.34, 0.42))], 0.055)
ball(pigeon, grey, (0.38, 0, 0.84), (0.42, 0.4, 0.38))
for z, c in ((0.44, "#3fbf9a"), (0.3, "#9a6fe0")):  # shiny collar
    flat_ring(pigeon, mat(c, 0.25), (0.32, 0, z), 0.34, 0.08)
eyes(pigeon, (0.5, -0.34, 0.92), ((-0.2, 0.23), (0.22, 0.22)), iris="#ff7a2a", frown=-0.12, brow_up=1.45)
tube(pigeon, mat("#5a5470", 0.5), [(0.74, -0.06, 0.78), (1.14, -0.1, 0.72)], [0.13, 0.03], 10)
ball(pigeon, white, (0.78, -0.06, 0.88), (0.12, 0.13, 0.08), sub=2)
tube(pigeon, grey, [(0.2, -0.46, 0.12), (0.62, -0.66, 0.24), (0.98, -0.7, 0.2)], [0.18, 0.13, 0.1], 10)  # it was him
tube(pigeon, grey, [(0.94, -0.7, 0.2), (1.34, -0.72, 0.22)], [0.075, 0.05], 8)
for dz in (-0.08, -0.15):
    ball(pigeon, grey, (1.02, -0.72, 0.2 + dz), (0.1, 0.07, 0.05), sub=2)
tube(pigeon, red, [(-0.1, 0, -0.66), (-0.1, 0, -0.62), (-0.1, 0, -0.46), (-0.1, 0, -0.42)], [0.62, 0.68, 0.68, 0.6], 24, caps=False)
flat_ring(pigeon, brass, (-0.1, 0, -0.66), 0.65, 0.06)
cylinder(pigeon, chrome, (-0.1, 0, -1.3), 0.1, 0.66)
flat_ring(pigeon, chrome, (-0.1, 0, -1.0), 0.32, 0.045)
tube(pigeon, chrome, [(-0.1, 0, -1.4), (-0.1, 0, -1.34), (-0.1, 0, -1.26)], [0.5, 0.5, 0.12], 20, caps=False)
wings(pigeon, -0.3, 0.5, 0.12, [(0.2, 0.1), (-0.2, 0.22), (-0.8, 0.12), (-0.6, -0.06), (-0.78, -0.22), (-0.2, -0.24), (0.14, -0.14)], "#6f84ad", 0.14)

# A violin case that opens like a crocodile.
case, velvet = mat("#8a4634", 0.35), mat("#e0384f", 0.8)
half = [(1.2, 0.0), (1.2, 0.2), (0.62, 0.24), (0.5, 0.44), (0.2, 0.52), (-0.04, 0.38), (-0.26, 0.4), (-0.5, 0.62), (-0.86, 0.6), (-1.1, 0.34), (-1.14, 0.0)]
violin = empty("violin")
plate(violin, case, [(x, -z - 0.03) for x, z in half], 0.86)
plate(violin, velvet, [(x * 0.92, -z * 0.3 + 0.02) for x, z in half], 0.66)
lid = empty("violin__lid", violin, (-1.08, 0, 0))
plate(lid, case, [(x + 1.08, z + 0.03) for x, z in half][::-1], 0.86)
plate(lid, velvet, [(x * 0.92 + 1.08, z * 0.3 - 0.02) for x, z in half][::-1], 0.66)
for root_, up, dx in ((violin, -1, 0), (lid, 1, 1.08)):
    curve(root_, brass, [(x * 0.9 + dx, -0.45, up * (z * 0.86 + 0.02)) for x, z in half[1:-1]], 0.03)
    for i in range(7):
        x = 1.02 - i * 0.24 + (0.12 if up > 0 else 0)
        tube(root_, white, [(x + dx, -0.4, up * 0.02), (x + dx, -0.42, -up * 0.17)], [0.085, 0.01], 8, caps=False)
for x, r in ((-0.62, 0.25), (-0.12, 0.23)):
    ball(lid, case, (x + 1.08, -0.26, 0.6), (r * 1.25, r, r * 1.2))
    eye(lid, (x + 1.08, -0.44, 0.64), r, lid="#6b3226", iris="#e8a020")
    brow(lid, x + 1.08, -0.64, 0.92, 0.2, 0.09 if x > -0.3 else -0.09)
for x in (0.75, -0.85):
    slab(violin, brass, 0.16, 0.2, 0.1, (x, -0.46, -0.1))
ball(violin, brass, (-0.2, -0.47, -0.26), (0.09, 0.03, 0.07), sub=2)  # a note, so nobody worries
curve(violin, brass, [(-0.13, -0.47, -0.25), (-0.13, -0.47, -0.06), (-0.02, -0.47, -0.1)], 0.022)
tube(violin, dark_wood, [(-0.28, -0.1, -0.44), (-0.24, -0.1, -0.68), (0.14, -0.1, -0.68), (0.18, -0.1, -0.44)], [0.07] * 4, 8)

ball_ = empty("meatball")
ball(ball_, mat("#b8693a", 0.75), (0, 0, 0), (0.92, 0.88, 0.88), 0.16)
fuse(ball_, mat("#e63a2a", 0.18), [((0, 0, 0.62), (0.72, 0.68, 0.38)), ((-0.6, -0.42, 0.34), (0.2, 0.2, 0.36)), ((0.7, -0.3, 0.44), (0.16, 0.2, 0.3)), ((-0.16, -0.7, 0.56), (0.18, 0.16, 0.24)), ((0.3, 0.6, 0.4), (0.3, 0.2, 0.3))], 0.05)
for a in (-0.4, 0.5):  # basil
    turn([ball(ball_, mat("#4fb04a", 0.5), (0.0, -0.1, 1.06), (0.3, 0.16, 0.06))], (0, -0.1, 1.0), (0, a, a))
eyes(ball_, (0.16, -0.8, 0.12), ((-0.26, 0.24), (0.27, 0.23)), lid="#8a4a2a", iris="#3f8a3a", frown=0.13)
curve(ball_, ink, [(-0.08, -0.85, -0.36), (0.14, -0.88, -0.28), (0.36, -0.82, -0.36)], 0.045)
for i, (x, z) in enumerate(((-0.5, -0.4), (0.62, -0.3), (-0.66, 0.0), (0.1, -0.66))):
    ball(ball_, mat("#7f4526", 0.8), (x, -0.62 + abs(x) * 0.18, z), (0.1, 0.08, 0.08), sub=2)

dente = empty("al_dente")
tube(dente, white, [(0, 0, -0.86), (0, 0, -0.78), (0, 0, -0.56), (0, 0, -0.46)], [0.5, 0.62, 1.08, 1.16], 28, caps=False)
flat_ring(dente, red, (0, 0, -0.47), 1.12, 0.06)
pasta = mat("#ffd87a", 0.45)
ball(dente, mat("#e8a840", 0.6), (0, 0, -0.16), (0.78, 0.7, 0.54))
rng = random.Random(4)
for i in range(17):  # noodles
    tilt, spin, r = rng.uniform(-0.75, 0.75), rng.uniform(0, 3), rng.uniform(0.8, 1.0)
    loop = [(math.cos(a) * 0.84 * r, 0, math.sin(a) * 0.62 * r) for a in (k / 18 * math.tau for k in range(19))]
    noodle_ = curve(dente, pasta, loop, 0.075, 5)
    turn([noodle_], (0, 0, 0), (tilt, 0, spin))
    noodle_.location.z = -0.12
for x, z in ((-0.86, -0.4), (0.84, -0.36), (0.1, -0.44)):  # some hang over the edge
    curve(dente, pasta, [(x * 0.7, -0.76, z + 0.06), (x, -0.98, z), (x * 1.06, -1.0, z - 0.34), (x * 0.96, -0.98, z - 0.5)], 0.07)
fuse(dente, mat("#e63a2a", 0.18), [((-0.05, 0, 0.42), (0.56, 0.52, 0.2)), ((0.36, -0.4, 0.3), (0.16, 0.18, 0.18)), ((-0.42, -0.36, 0.28), (0.16, 0.18, 0.2))], 0.05)
eyes(dente, (0.14, -0.86, 0.02), ((-0.27, 0.25), (0.27, 0.23)), lid="#eebf52", iris="#c8342a", frown=0.12)
tube(dente, chrome, [(-0.24, 0, 0.4), (-0.52, 0, 1.36)], [0.06, 0.08], 8)
for i in range(3):
    flat_ring(dente, pasta, (-0.28 - i * 0.03, 0, 0.62 + i * 0.12), 0.2 - i * 0.03, 0.075)


def cat_face(root, x, y, z, k, cross):
    """k: size of the head."""
    fur, cream_ = mat("#ff9f43", 0.7), mat("#fff1d8", 0.7)
    for s in (-1, 1):
        tip = (0.78, 0.5) if cross else (0.44, 0.76)
        for dy, r, color in ((0.05, 0.28, fur), (-0.1, 0.16, mat("#ff9fb0", 0.7))):
            tube(root, color, [(x + s * 0.33 * k, y + dy * k, z + 0.24 * k), (x + s * tip[0] * k, y + dy * k, z + tip[1] * k * (1 if dy > 0 else 0.92))], [r * k, 0.03 * k], 12)
        ball(root, cream_, (x + s * 0.13 * k, y - 0.46 * k, z - 0.2 * k), (0.19 * k, 0.14 * k, 0.14 * k), sub=2)
        for dz in (0.06, -0.08):
            curve(root, white, [(x + s * 0.28 * k, y - 0.5 * k, z - 0.18 * k), (x + s * 0.8 * k, y - 0.5 * k, z + (dz - 0.16) * k)], 0.018 * k)
        if cross:
            eye(root, (x + s * 0.24 * k, y - 0.42 * k, z + 0.1 * k), 0.2 * k, look=(0, 0, 0), iris="#7ddf4a")
            brow(root, x + s * 0.24 * k, y - 0.6 * k, z + 0.36 * k, 0.17 * k, s * 0.1 * k)
        else:
            curve(root, ink, [(x + s * (0.24 + dx) * k, y - 0.53 * k, z + dz * k) for dx, dz in ((-0.14, 0.02), (-0.06, 0.12), (0.06, 0.12), (0.14, 0.02))], 0.04 * k)
    ball(root, fur, (x, y, z), (0.56 * k, 0.48 * k, 0.48 * k))
    ball(root, mat("#ff6f91", 0.4), (x, y - 0.6 * k, z - 0.1 * k), (0.07 * k, 0.05 * k, 0.05 * k), sub=2)
    for dx in (-0.16, 0, 0.16):
        curve(root, mat("#d9702a", 0.7), [(x + dx * k, y - 0.34 * k, z + 0.4 * k), (x + dx * 1.2 * k, y - 0.46 * k, z + 0.24 * k)], 0.045 * k)
    if cross:
        ball(root, ink, (x, y - 0.5 * k, z - 0.36 * k), (0.14 * k, 0.08 * k, 0.12 * k), sub=2)
        for s in (-1, 1):
            tube(root, white, [(x + s * 0.08 * k, y - 0.58 * k, z - 0.26 * k), (x + s * 0.08 * k, y - 0.6 * k, z - 0.4 * k)], [0.035 * k, 0.005], 6, caps=False)


fur, stripe = mat("#ff9f43", 0.7), mat("#d9702a", 0.7)
cushion = mat("#7a3fb0", 0.7)
for name, cross in (("cat", False), ("cat_cross", True)):
    cat = empty(name)
    if cross:
        fuse(cat, fur, [((-0.5, 0, -0.06), (0.42, 0.4, 0.5)), ((-0.14, 0, 0.2), (0.44, 0.38, 0.4)), ((0.26, 0, 0), (0.4, 0.38, 0.44))], 0.055)
        for x in (-0.6, -0.36, 0.2, 0.44):
            tube(cat, fur, [(x, -0.12, -0.2), (x, -0.14, -0.72)], [0.16, 0.12], 10)
        tube(cat, fur, [(-0.8, 0, 0.1), (-1.06, 0, 0.5), (-1.0, 0, 1.0), (-0.86, 0, 1.3)], [0.12, 0.27, 0.3, 0.05], 12, lump=0.08)
        cat_face(cat, 0.5, -0.2, 0.42, 0.9, True)
        for x in (-0.5, -0.2, 0.05):
            curve(cat, stripe, [(x, -0.2, 0.58), (x, -0.38, 0.3), (x, -0.42, 0.04)], 0.05)
    else:
        fuse(cat, fur, [((-0.24, 0, -0.26), (0.8, 0.54, 0.46)), ((0.3, 0, -0.3), (0.5, 0.46, 0.4))], 0.055)
        tube(cat, fur, [(-0.9, -0.1, -0.4), (-0.9, -0.5, -0.56), (-0.4, -0.66, -0.6), (0.1, -0.62, -0.58)], [0.14, 0.15, 0.14, 0.09], 10)
        cat_face(cat, 0.36, -0.2, 0.12, 0.95, False)
        for x in (-0.7, -0.44, -0.18):
            curve(cat, stripe, [(x, -0.16, 0.2), (x, -0.42, 0.06), (x, -0.54, -0.16)], 0.05)
    slab(cat, cushion, 2.2, 0.34, 1.3, (-0.1, 0, -0.9))
    for x in (-1.2, 1.0):
        ball(cat, brass, (x, -0.6, -0.9), (0.11, 0.11, 0.14), sub=2)

glove = empty("glove")  # does the patting
fingers = [((math.cos(a) * 0.34, 0, math.sin(a) * 0.3), (math.cos(a) * long, 0, math.sin(a) * long)) for a, long in ((0.35, 0.82), (-0.08, 0.92), (-0.5, 0.84))]
ball(glove, white, (0, 0, 0), (0.46, 0.3, 0.42))
for a, b in [*fingers, ((-0.02, -0.06, -0.24), (0.2, -0.1, -0.66))]:
    tube(glove, white, [a, b], [0.2, 0.17], 14)
tube(glove, white, [(-0.34, 0, 0.04), (-0.62, 0, 0.08)], [0.26, 0.36], 18, caps=False)
turn([flat_ring(glove, white, (-0.62, 0, 0.08), 0.34, 0.09)], (-0.62, 0, 0.08), (0, math.pi / 2, 0))
for a in (0.3, 0.0, -0.3):
    curve(glove, ink, [(-0.16 + abs(a) * 0.1, -0.3, a * 0.5), (0.12, -0.31, a * 0.62)], 0.028)

don = empty("don")
leather, trim = mat("#a8324a", 0.4), mat("#c9485f", 0.4)
back = [(-1.02, -0.9), (1.02, -0.9), (1.12, 0.5), (0.98, 1.06), (0.5, 1.3), (0, 1.38), (-0.5, 1.3), (-0.98, 1.06), (-1.12, 0.5)]
plate(don, leather, back, 0.44, (0, 0.42, 0))
curve(don, brass, [(x * 0.94, 0.17, z * 0.94) for x, z in back[1:]], 0.045)
for x, z in ((-0.72, 0.86), (0.76, 0.86), (-0.84, 0.36), (0.86, 0.36)):
    ball(don, brass, (x, 0.18, z), (0.07, 0.05, 0.07), sub=2)
slab(don, leather, 2.3, 0.56, 1.1, (0, 0, -0.98))
for s_ in (-1, 1):
    tube(don, trim, [(s_ * 1.06, 0.4, -0.42), (s_ * 1.06, -0.62, -0.42)], [0.3, 0.3], 18)
    disc(don, leather, 0.25, 0.1, (s_ * 1.06, -0.9, -0.42))
    ball(don, brass, (s_ * 1.06, -0.96, -0.42), (0.08, 0.05, 0.08), sub=2)
    slab(don, leather, 0.44, 0.7, 1.0, (s_ * 1.06, 0, -0.78))
    tube(don, dark_wood, [(s_ * 0.9, -0.4, -1.2), (s_ * 0.98, -0.44, -1.46)], [0.13, 0.08], 10)
coat = mat("#3f466e", 0.65)
ball(don, coat, (0, -0.06, -0.3), (0.86, 0.7, 0.72))
pinstripes(don, line, (0, -0.06, -0.3), (0.86, 0.7, 0.72), 11)
feather = mat("#efe6da", 0.6)
fuse(don, feather, [((0.04, -0.12, 0.56), (0.54, 0.5, 0.52)), ((-0.18, -0.24, 0.28), (0.34, 0.36, 0.24)), ((0.32, -0.24, 0.28), (0.34, 0.36, 0.24))], 0.055)  # jowls
plate(don, white, [(-0.34, 0.3), (0.38, 0.3), (0.42, -0.1), (0.04, -0.42), (-0.36, -0.1)][::-1], 0.1, (0.04, -0.8, -0.1))  # napkin
for x, z, r in ((-0.1, -0.1, 0.09), (0.2, -0.2, 0.06), (0.12, 0.02, 0.05)):
    ball(don, mat("#e63a2a", 0.3), (0.04 + x, -0.85, -0.1 + z), (r, 0.03, r * 0.8), sub=2)
eyes(don, (0.12, -0.56, 0.66), ((-0.23, 0.22), (0.25, 0.21)), lid="#d6c8b8", iris="#6a4a9a", frown=0.06, brow_up=1.3)
tube(don, orange, [(0.3, -0.5, 0.44), (0.64, -0.72, 0.4), (0.88, -0.78, 0.26)], [0.24, 0.17, 0.05], 14)
for s_ in (-1, 1):
    tube(don, mat("#4a4258", 0.6), [(0.34, -0.7, 0.3), (0.34 + s_ * 0.26, -0.74, 0.25), (0.34 + s_ * 0.46, -0.66, 0.38)], [0.08, 0.08, 0.015], 8)
tube(don, mat("#e0a558", 0.7), [(0.66, -0.74, 0.28), (1.22, -0.94, 0.36)], [0.055, 0.06], 8)  # a breadstick, for his nerves
for x, z in ((-0.26, 1.12), (0.0, 1.22), (0.24, 1.14)):  # comb, slicked back
    tube(don, red, [(x * 0.4 + 0.06, -0.06, 0.96), (x - 0.1, 0.0, z)], [0.13, 0.11], 10)
ball(don, red, (0.56, -0.6, 0.1), (0.1, 0.08, 0.2), sub=2)
lap = empty("don__head", don)
fuse(lap, fur, [((-0.2, -0.86, -0.62), (0.46, 0.3, 0.26)), ((-0.62, -0.8, -0.7), (0.24, 0.22, 0.2))], 0.05)  # his cat
cat_face(lap, 0.22, -0.94, -0.48, 0.52, False)
tube(lap, fur, [(-0.78, -0.86, -0.66), (-0.94, -1.0, -0.4), (-0.84, -1.0, -0.16)], [0.09, 0.09, 0.05], 8)
wings(don, 0.66, 0.6, -0.12, [(-0.1, 0.22), (0.24, 0.3), (0.76, 0.24), (0.62, 0.02), (0.78, -0.16), (0.3, -0.3), (-0.1, -0.18)][::-1], "#4f588a", 0.18)

# scenery, base at z=0
stage = empty("stage")
for i in range(13):
    x = -1.5 + i * 0.25
    drop = 0.95 * (1 - abs(x) / 1.5) ** 1.5
    tube(stage, mat("#c02f4a" if i % 2 else "#a02440", 0.8), [(x, 0, 0.3 + drop), (x * 0.97, 0, 1.5), (x * 0.94, 0, 2.9)], [0.17, 0.14, 0.13], 10, caps=False)
for i in range(6):
    x = -1.25 + i * 0.5
    ball(stage, mat("#e0455f", 0.8), (x, -0.16, 2.72), (0.29, 0.14, 0.26))
curve(stage, brass, [(-1.6, -0.1, 2.95), (1.6, -0.1, 2.95)], 0.07)
slab(stage, wood, 3.5, 0.34, 1.6, (0, 0, 0.17))
for i in range(8):
    ball(stage, glow("#ffd98a"), (-1.5 + i * 0.43, -0.82, 0.34), (0.09, 0.07, 0.1), sub=2)
cylinder(stage, chrome, (0.0, -0.2, 0.34), 0.03, 0.9, sides=8)
ball(stage, mat("#4a4a66", 0.4), (0.0, -0.2, 1.28), (0.1, 0.1, 0.13), sub=2)

counter = empty("bar")
slab(counter, dark_wood, 2.9, 2.3, 0.3, (0, 0.5, 1.5))
for z in (1.25, 1.8, 2.35):
    slab(counter, wood, 2.7, 0.08, 0.4, (0, 0.3, z))
    for i in range(8):
        x = -1.15 + i * 0.33
        c = ["#3fae7a", "#e8a23a", "#c8405a", "#4f7fd6", "#e8e0c8"][(i * 3 + int(z * 4)) % 5]
        tube(counter, mat(c, 0.2), [(x, 0.24, z + 0.04), (x, 0.24, z + 0.26), (x, 0.24, z + 0.33), (x, 0.24, z + 0.44)], [0.095, 0.095, 0.035, 0.035], 10, caps=False)
slab(counter, wood, 3.1, 0.9, 0.7, (0, -0.3, 0.45))
slab(counter, mat("#d99a5a", 0.35), 3.3, 0.14, 0.94, (0, -0.32, 0.96))
for x in (-1.0, 0, 1.0):
    slab(counter, dark_wood, 0.8, 0.56, 0.08, (x, -0.66, 0.44))
curve(counter, brass, [(-1.5, -0.8, 0.16), (1.5, -0.8, 0.16)], 0.05)

booth = empty("booth")
cloth, check = mat("#fffaf0", 0.8), mat("#e0384a", 0.8)
tube(booth, cloth, [(0, 0, 0.42), (0, 0, 0.98), (0, 0, 1.02)], [1.06, 0.98, 0.94], 26, caps=False)
for i in range(13):
    a = math.pi * (1 + i / 12)
    for k in range(3):
        if (i + k) % 2:
            turn([slab(booth, check, 0.24, 0.17, 0.05, (0, -1.045 + k * 0.026, 0.52 + k * 0.175))], (0, 0, 0), (0, 0, a - math.pi * 1.5))
cylinder(booth, dark_wood, (0, 0, 0), 0.2, 0.5)
flat_ring(booth, dark_wood, (0, 0, 0.05), 0.42, 0.09)
tube(booth, mat("#3f8a5a", 0.25), [(-0.1, 0, 1.0), (-0.1, 0, 1.28), (-0.1, 0, 1.42), (-0.1, 0, 1.6)], [0.17, 0.18, 0.07, 0.06], 12, caps=False)
cylinder(booth, shirt, (-0.1, 0, 1.6), 0.05, 0.26, sides=8)
ball(booth, glow("#ffb84a"), (-0.1, 0, 1.95), (0.06, 0.06, 0.13), sub=2)
fuse(booth, shirt, [((-0.14, -0.05, 1.58), (0.1, 0.09, 0.08)), ((-0.04, -0.06, 1.5), (0.05, 0.06, 0.12))], 0.035)  # wax
tube(booth, white, [(0.5, -0.2, 1.02), (0.5, -0.2, 1.1)], [0.22, 0.34], 18, caps=False)
ball(booth, pasta, (0.5, -0.2, 1.14), (0.26, 0.24, 0.13), 0.05)
ball(booth, mat("#a5503a", 0.6), (0.5, -0.24, 1.28), (0.11, 0.11, 0.1), sub=2)

tank = empty("aquarium")  # he sleeps with the fishes, and he snores
slab(tank, dark_wood, 2.0, 0.7, 0.9, (0, 0, 0.35))
slab(tank, mat("#5fc4e0", 0.12, 0.12), 1.86, 1.1, 0.8, (0, 0, 1.24))
slab(tank, wood, 2.0, 0.14, 0.92, (0, 0, 1.84))
ball(tank, mat("#f0d59a", 0.9), (0, -0.36, 0.78), (0.86, 0.1, 0.1))
fish = mat("#ff8a3a", 0.4)
ball(tank, fish, (0.1, -0.44, 1.26), (0.36, 0.1, 0.26))
plate(tank, fish, [(-0.2, 0), (-0.52, 0.22), (-0.44, 0), (-0.52, -0.22)], 0.08, (0, -0.44, 1.26))
curve(tank, ink, [(0.2, -0.55, 1.32), (0.27, -0.55, 1.28), (0.34, -0.54, 1.32)], 0.022)
fedora(tank, (0.14, -0.44, 1.5), 0.26, "#4d5c9c", "#e0384a", (0, 0.15, 0))
for x, z, r in ((0.52, 1.42, 0.045), (0.6, 1.56, 0.06), (0.54, 1.7, 0.035)):
    ball(tank, white, (x, -0.44, z), (r, 0.03, r), sub=2)
for x, h in ((-0.7, 0.6), (-0.58, 0.42), (0.76, 0.5)):
    curve(tank, mat("#4fae6a", 0.6), [(x, -0.42, 0.78), (x + 0.07, -0.43, 0.78 + h * 0.5), (x - 0.03, -0.42, 0.78 + h)], 0.045)

portrait = empty("portrait")  # every painting is of the cat
slab(portrait, brass, 1.7, 2.0, 0.16, (0, 0, 0))
slab(portrait, mat("#2f5a5a", 0.8), 1.4, 1.7, 0.1, (0, -0.06, 0))
ball(portrait, mat("#b03048", 0.7), (0, -0.1, -0.66), (0.62, 0.1, 0.36))
ball(portrait, shirt, (0, -0.18, -0.48), (0.24, 0.06, 0.2))
cat_face(portrait, 0, -0.02, 0.08, 0.86, False)
for s_ in (-1, 1):
    plate(portrait, mat("#7a3fb0", 0.6), [(0, 0), (s_ * 0.24, 0.12), (s_ * 0.24, -0.12)][::-s_], 0.08, (0, -0.28, -0.4))

lamp = empty("tiffany")
cylinder(lamp, mat("#6b4a2a", 0.5), (0, 0, 0.6), 0.03, 5, sides=6)
tube(lamp, mat("#3f9a72", 0.35), [(0, 0, 0.62), (0, 0, 0.5), (0, 0, 0.2), (0, 0, 0.0)], [0.12, 0.3, 0.7, 0.86], 20, caps=False)
flat_ring(lamp, brass, (0, 0, 0.0), 0.85, 0.05)
for i in range(10):
    a = i / 10 * math.tau
    ball(lamp, mat("#ffcf5a" if i % 2 else "#ff6a5a", 0.3), (math.cos(a) * 0.74, math.sin(a) * 0.74, 0.17), (0.12, 0.12, 0.09), sub=2)
ball(lamp, glow("#fff0b0"), (0, 0, -0.04), (0.2, 0.2, 0.2), sub=2)

upright = empty("upright")
black = mat("#4a3a6a", 0.25)
slab(upright, black, 2.0, 1.5, 0.6, (0, 0.2, 0.86))
slab(upright, black, 2.1, 0.12, 0.8, (0, 0.14, 1.64))
slab(upright, black, 2.1, 0.2, 0.6, (0, -0.36, 0.72))
slab(upright, white, 1.8, 0.07, 0.34, (0, -0.44, 0.86))
for i in range(12):
    if i % 7 not in (2, 6):
        slab(upright, ink, 0.07, 0.07, 0.2, (-0.8 + i * 0.145, -0.36, 0.91))
for x in (-0.92, 0.92):
    cylinder(upright, black, (x, -0.52, 0), 0.07, 0.68, sides=10)
slab(upright, shirt, 0.6, 0.42, 0.05, (0, -0.16, 1.2))
tube(upright, chrome, [(0.62, 0, 1.7), (0.62, 0, 1.95)], [0.09, 0.14], 12, caps=False)  # tips
for a in (-0.3, 0.2):
    turn([slab(upright, mat("#6fc46a", 0.7), 0.1, 0.3, 0.03, (0.62, 0, 2.02))], (0.62, 0, 1.9), (0, a, 0))

rack = empty("coat_rack")
cylinder(rack, wood, (0, 0, 0), 0.07, 2.3, sides=10)
flat_ring(rack, wood, (0, 0, 0.06), 0.42, 0.07)
for s_, z in ((-1, 1.7), (1, 1.96), (-1, 2.2)):
    curve(rack, brass, [(0, 0, z), (s_ * 0.36, 0, z + 0.05), (s_ * 0.42, 0, z + 0.2)], 0.045)
    fedora(rack, (s_ * 0.42, 0, z + 0.2), 0.4, {1.7: "#6a78bd", 1.96: "#b0506a", 2.2: "#5a9a7a"}[z], "#2b1650", (0, s_ * 0.2, 0))
trench = mat("#d9b078", 0.8)
plate(rack, trench, [(0.12, 1.82), (0.62, 1.82), (0.86, 1.6), (0.9, 0.98), (0.74, 0.98), (0.7, 1.4), (0.76, 0.5), (0.0, 0.5), (0.08, 1.4)][::-1], 0.26, (0, -0.1, 0))
for x in (0.26, 0.5):
    turn([slab(rack, mat("#b98a52", 0.8), 0.14, 0.4, 0.08, (x, -0.25, 1.62))], (x, -0.25, 1.62), (0, 0.4 if x > 0.3 else -0.4, 0))
slab(rack, mat("#8a5a34", 0.7), 0.7, 0.1, 0.3, (0.39, -0.1, 1.16))

# ---------------------------------------------------------------- the big flop
RAINBOW = ["#ff4f6a", "#ff9a2e", "#ffe04a", "#4fd87a", "#3fa8ff", "#a86cff"]
sky, sun_, cream = mat("#3fa8ff", 0.4), mat("#ffd23f", 0.45), mat("#fff4dc", 0.6)
nose = mat("#ff2f45", 0.12)


def wig(root, at, k, colors):
    """A row of curls from ear to ear, over the top."""
    x, y, z = at
    for i, c in enumerate(colors):
        a = math.pi * (1.06 - 1.12 * i / (len(colors) - 1))
        for dy in (-0.2, 0.22):
            ball(root, mat(c, 0.8), (x + math.cos(a) * 0.6 * k, y + dy * k, z + math.sin(a) * 0.5 * k), (0.27 * k, 0.28 * k, 0.27 * k), 0.05)


def ruff(root, at, r, colors, n=12):
    for i in range(n):
        a = i / n * math.tau
        ball(root, mat(colors[i % len(colors)], 0.7), (at[0] + math.cos(a) * r, at[1] + math.sin(a) * r * 0.9, at[2]), (r * 0.3, r * 0.3, r * 0.2), sub=2)


def drum(root, material, x, z0, z1, r0, r1):
    """Flat on top."""
    tube(root, material, [(x, 0, z0), (x, 0, z1), (x, 0, z1 + 0.01)], [r0, r1, 0.01], 26, caps=False)


def smile(root, x, y, z, w, r):
    curve(root, nose, [(x - w, y + 0.05, z + w * 0.5), (x - w * 0.5, y, z), (x + w * 0.5, y, z), (x + w, y + 0.05, z + w * 0.5)], r)


def dots(root, at, size, color, spots, r):
    """Spots on the near side of a ball. spots: (turn, height), in radians."""
    for a, b in spots:
        n = Vector((math.sin(a) * math.cos(b), -math.cos(a) * math.cos(b), math.sin(b)))
        d = ball(root, mat(color, 0.6), [at[i] + n[i] * size[i] for i in range(3)], (r, 0.03, r), sub=2)
        d.rotation_euler = (-b, 0, a)


giggles = empty("giggles")
ball(giggles, sky, (-0.06, 0, -0.36), (0.72, 0.62, 0.56))
dots(giggles, (-0.06, 0, -0.36), (0.72, 0.62, 0.56), "#ffe04a", ((-0.9, 0.1), (-0.3, -0.35), (0.35, 0.12), (0.9, -0.2), (0.1, -0.8)), 0.12)
ruff(giggles, (0.02, 0, 0.04), 0.54, ["#fff4dc", "#ff4f6a"])
ball(giggles, mat("#ffe07a", 0.55), (0.08, 0, 0.42), (0.6, 0.55, 0.52), 0.02)
wig(giggles, (0.02, 0.04, 0.46), 1.0, RAINBOW)
ball(giggles, white, (0.3, -0.36, 0.2), (0.36, 0.2, 0.2))
smile(giggles, 0.3, -0.57, 0.16, 0.2, 0.045)
eyes(giggles, (0.26, -0.46, 0.5), ((-0.2, 0.2), (0.21, 0.19)), iris="#3a7ae0", frown=-0.1, brow_up=1.35)
ball(giggles, nose, (0.42, -0.62, 0.32), (0.16, 0.16, 0.16))
tube(giggles, mat("#a86cff", 0.5), [(0.06, 0, 0.98), (0.0, 0, 1.4)], [0.24, 0.03], 14, caps=False)
ball(giggles, sun_, (0.0, 0, 1.42), (0.1, 0.1, 0.1), sub=2)
for x in (-0.3, 0.26):  # size 48
    fuse(giggles, nose, [((x, -0.2, -0.98), (0.2, 0.2, 0.13)), ((x + 0.24, -0.24, -0.98), (0.2, 0.19, 0.15))], 0.05)
wings(giggles, -0.4, 0.58, -0.2, [(0.2, 0.12), (-0.2, 0.28), (-0.66, 0.24), (-0.54, 0.02), (-0.7, -0.16), (-0.26, -0.26), (0.12, -0.16)], "#ffd23f", 0.16)

twisty = empty("twisty")  # a balloon dog
pop = mat("#ff5fae", 0.08)
def sausage(a, b, r):
    a, b = Vector(a), Vector(b)
    tube(twisty, pop, [a.lerp(b, t) for t in (0.02, 0.2, 0.5, 0.8, 0.98)], [r * 0.4, r * 0.92, r, r * 0.92, r * 0.4], 14)
sausage((-0.62, 0, 0.06), (0.36, 0, 0.1), 0.3)
sausage((0.36, 0, 0.1), (0.5, 0, 0.62), 0.2)
sausage((0.42, 0, 0.74), (1.24, 0, 0.6), 0.3)
for s_ in (-1, 1):
    sausage((0.42, s_ * 0.14, 0.72), (0.12, s_ * 0.34, 1.34), 0.2)
    sausage((0.36, s_ * 0.18, 0.02), (0.5, s_ * 0.26, -0.86), 0.21)
    sausage((-0.6, s_ * 0.18, 0.02), (-0.72, s_ * 0.26, -0.86), 0.21)
sausage((-0.66, 0, 0.12), (-0.98, 0, 0.66), 0.17)
ball(twisty, pop, (-1.03, 0, 0.8), (0.13, 0.13, 0.15), sub=2)
tube(twisty, pop, [(1.24, 0, 0.6), (1.36, 0, 0.58)], [0.04, 0.12], 10, caps=False)  # the knot is its nose
eyes(twisty, (0.74, -0.24, 0.92), ((-0.18, 0.2), (0.2, 0.19)), iris="#7a3fd0", frown=0.07, brow_up=1.35)
for x, z in ((-0.36, 0.26), (0.7, 0.62), (0.44, -0.3)):
    ball(twisty, white, (x, -0.26, z), (0.11, 0.03, 0.05), sub=2)

seal = empty("seal")
skin, tub = mat("#7f8fc0", 0.25), mat("#ff4f6a", 0.5)
fuse(seal, skin, [((-0.34, 0, -0.26), (0.62, 0.5, 0.4)), ((0.06, 0, 0.02), (0.44, 0.44, 0.52)), ((0.24, 0, 0.5), (0.38, 0.38, 0.4)), ((0.52, 0, 0.62), (0.26, 0.26, 0.22)), ((-0.96, 0, -0.18), (0.3, 0.16, 0.14)), ((-1.14, 0, 0.06), (0.16, 0.3, 0.18))], 0.05)
ball(seal, mat("#c6d2ee", 0.4), (0.16, -0.24, -0.04), (0.28, 0.24, 0.4))
ruff(seal, (0.14, 0, 0.26), 0.42, ["#ffe04a", "#fff4dc"], 11)
ball(seal, ink, (0.78, -0.02, 0.76), (0.1, 0.12, 0.09), sub=2)
for dz in (0.02, -0.08):
    curve(seal, white, [(0.62, -0.24, 0.6), (0.8, -0.46, 0.58 + dz * 2)], 0.02)
eyes(seal, (0.34, -0.32, 0.72), ((-0.15, 0.18), (0.18, 0.17)), iris="#2b3a80", frown=-0.06, brow_up=1.35)
drum(seal, tub, -0.1, -1.2, -0.62, 0.86, 0.68)
for z, r in ((-1.18, 0.86), (-0.64, 0.7)):
    flat_ring(seal, sun_, (-0.1, 0, z), r, 0.06)
plate(seal, sun_, star(5, 0.45, 0.24), 0.06, (-0.1, -0.8, -0.92))
wings(seal, 0.0, 0.42, -0.1, [(0.12, 0.08), (0.1, -0.2), (-0.2, -0.5), (-0.5, -0.56), (-0.34, -0.2), (-0.1, 0.12)][::-1], "#6f7fb2", 0.14)

beach = empty("beach_ball")
ball(beach, white, (0, 0, 0), (0.9, 0.9, 0.9))
for i, c in enumerate(("#ff4f6a", "#3fa8ff", "#ffd23f")):
    a = i / 3 * math.tau
    for s_ in (-0.24, 0, 0.24):
        curve(beach, mat(c, 0.3), [(math.cos(a + s_ * math.cos(b)) * math.cos(b) * 0.8, math.sin(a + s_ * math.cos(b)) * math.cos(b) * 0.8, math.sin(b) * 0.8) for b in (-1.45 + 2.9 * k / 8 for k in range(9))], 0.17)
    for s_ in (-1, 1):
        ball(beach, nose, (0, 0, s_ * 0.9), (0.2, 0.2, 0.07), sub=2)
turn(beach.children, (0, 0, 0), (0.5, 0.4, 0))

kaboom = empty("kaboomer")
iron, trim_ = mat("#4a5fc8", 0.3), mat("#ffd23f", 0.35)
barrel = [tube(kaboom, iron, [(-0.86, 0, 0), (-0.7, 0, 0), (0.1, 0, 0), (0.86, 0, 0), (1.04, 0, 0)], [0.4, 0.56, 0.52, 0.56, 0.62], 26, caps=False),
          ball(kaboom, iron, (-0.8, 0, 0), (0.3, 0.46, 0.46)), ball(kaboom, trim_, (-1.12, 0, 0), (0.13, 0.13, 0.13), sub=2),
          tube(kaboom, trim_, [(0.9, 0, 0), (1.1, 0, 0)], [0.62, 0.66], 26, caps=False), tube(kaboom, ink, [(1.06, 0, 0), (1.09, 0, 0)], [0.54, 0.5], 24),
          tube(kaboom, trim_, [(-0.42, 0, 0), (-0.28, 0, 0)], [0.57, 0.56], 26, caps=False)]
turn(barrel, (0, 0, 0), (0, -0.16, 0))
eyes(kaboom, (0.3, -0.52, 0.2), ((-0.25, 0.23), (0.25, 0.22)), lid="#33449a", iris="#ff7a2a", frown=0.12)
curve(kaboom, ink, [(0.1, -0.54, -0.2), (0.3, -0.57, -0.14), (0.52, -0.54, -0.2)], 0.04)
curve(kaboom, cream, [(-0.62, 0, 0.42), (-0.7, 0, 0.66), (-0.54, 0, 0.8)], 0.04)
for x, r in ((-0.34, 0.5),):
    disc(kaboom, mat("#ff4f6a", 0.45), r, 0.14, (x, -0.62, -0.5))
    turn([ring(kaboom, trim_, (x, -0.66, -0.5), r, 0.07)], (x, 0, 0), (0, 0, 0))
    plate(kaboom, trim_, star(5, 0.45, r * 0.62), 0.06, (x, -0.74, -0.5))
    ball(kaboom, white, (x, -0.8, -0.5), (0.09, 0.05, 0.09), sub=2)
tube(kaboom, mat("#ff4f6a", 0.45), [(0.34, 0, -0.4), (0.56, 0, -0.96)], [0.2, 0.14], 12)
slab(kaboom, trim_, 0.7, 0.12, 0.6, (0.56, 0, -0.98))

juggler = empty("pie_eyes")  # on one wheel
fuse(juggler, white, [((-0.02, 0, -0.1), (0.5, 0.44, 0.48)), ((0.1, 0, 0.34), (0.26, 0.26, 0.3)), ((-0.5, 0, -0.1), (0.24, 0.2, 0.14))], 0.05)
for z, r in ((-0.38, 0.45), (-0.16, 0.51), (0.06, 0.48)):
    flat_ring(juggler, mat("#e0384a", 0.6), (-0.02, 0, z), r * 0.98, 0.06)
ball(juggler, white, (0.14, 0, 0.7), (0.46, 0.42, 0.4))
eyes(juggler, (0.26, -0.36, 0.78), ((-0.2, 0.23), (0.22, 0.22)), iris="#1fae8a", frown=-0.13, brow_up=1.35)
tube(juggler, orange, [(0.4, -0.2, 0.6), (0.72, -0.26, 0.58), (1.04, -0.28, 0.5)], [0.2, 0.17, 0.1], 14)
ball(juggler, nose, (0.52, -0.34, 0.74), (0.13, 0.13, 0.13))
ball(juggler, mat("#3a3560", 0.5), (0.08, 0, 1.1), (0.34, 0.34, 0.26))
flat_ring(juggler, mat("#3a3560", 0.5), (0.08, 0, 1.03), 0.36, 0.07)
curve(juggler, mat("#4fae5a", 0.6), [(0.12, -0.3, 1.14), (0.18, -0.32, 1.44)], 0.025)
for i in range(5):  # daisy
    ball(juggler, white, (0.18 + math.cos(i * math.tau / 5) * 0.11, -0.33, 1.48 + math.sin(i * math.tau / 5) * 0.11), (0.075, 0.04, 0.075), sub=2)
ball(juggler, sun_, (0.18, -0.37, 1.48), (0.06, 0.04, 0.06), sub=2)
slab(juggler, nose, 0.5, 0.12, 0.3, (0, 0, -0.6))
cylinder(juggler, chrome, (0, 0, -0.9), 0.05, 0.3, sides=8)
ring(juggler, ink, (0, 0, -1.02), 0.38, 0.085)
ring(juggler, chrome, (0, 0, -1.02), 0.28, 0.03)
for i in range(4):
    a = i / 4 * math.pi
    curve(juggler, chrome, [(math.cos(a) * 0.3, 0, -1.02 + math.sin(a) * 0.3), (-math.cos(a) * 0.3, 0, -1.02 - math.sin(a) * 0.3)], 0.018, 5)
for y, dx, dz in ((-0.2, 0.16, 0.06), (0.2, -0.16, -0.06)):
    tube(juggler, orange, [(0.06, y, -0.5), (0.24, y, -0.8), (dx, y, -1.02 + dz)], [0.07, 0.06, 0.06], 8)
    ball(juggler, orange, (dx + 0.08, y, -1.04 + dz), (0.17, 0.09, 0.06), sub=2)
wings(juggler, -0.1, 0.44, 0.04, [(0.12, -0.1), (0.18, 0.14), (0.0, 0.56), (-0.22, 0.72), (-0.3, 0.5), (-0.42, 0.46), (-0.3, 0.1), (-0.12, -0.12)], "#ffffff", 0.14)

honk = empty("honkleberry")
paint, spot = mat("#ff4358", 0.2), "#ffe04a"
fuse(honk, paint, [((0.1, 0, -0.5), (1.24, 0.66, 0.42)), ((-0.1, 0, -0.16), (0.86, 0.62, 0.42)), ((0.96, 0, -0.42), (0.42, 0.6, 0.34))], 0.07)
for x, z, r in ((-0.86, -0.44, 0.13), (-0.46, -0.74, 0.1), (0.62, -0.26, 0.12), (0.28, -0.78, 0.11), (1.16, -0.62, 0.1)):
    ball(honk, mat(spot, 0.5), (x, -0.63 + abs(x) * 0.12, z), (r, 0.07, r), sub=2)
slab(honk, chrome, 0.34, 0.12, 1.2, (1.36, 0, -0.78))
slab(honk, chrome, 0.3, 0.12, 1.1, (-1.12, 0, -0.78))
ball(honk, glow("#fff2a0"), (1.3, -0.36, -0.36), (0.14, 0.18, 0.18), sub=2)
for x in (-0.66, 0.78):
    ring(honk, ink, (x, -0.58, -0.94), 0.27, 0.13)
    disc(honk, sun_, 0.17, 0.12, (x, -0.66, -0.94))
    ball(honk, nose, (x, -0.74, -0.94), (0.07, 0.05, 0.07), sub=2)
for x, c in ((-0.52, "#4fd87a"), (0.1, "#3fa8ff")):  # there is always room for two more
    slab(honk, mat("#bfeaff", 0.1), 0.5, 0.4, 0.06, (x, -0.62, -0.18))
    ball(honk, mat("#ffe07a", 0.5), (x, -0.64, -0.2), (0.2, 0.07, 0.17), sub=2)
    ball(honk, nose, (x + 0.04, -0.72, -0.22), (0.06, 0.05, 0.06), sub=2)
    for s_ in (-1, 1):
        ball(honk, ink, (x + s_ * 0.09, -0.7, -0.14), (0.028, 0.02, 0.05), sub=2)
        ball(honk, mat(c, 0.8), (x + s_ * 0.2, -0.65, -0.1), (0.08, 0.06, 0.09), sub=2)
ball(honk, mat("#7a5fe0", 0.6), (-0.06, 0, 0.18), (0.72, 0.6, 0.42))
ruff(honk, (0.0, 0, 0.42), 0.66, ["#fff4dc", "#ffd23f", "#4fd87a"], 15)
ball(honk, white, (0.06, 0, 0.98), (0.72, 0.66, 0.62), 0.02)
for s_, x in ((-1, -0.62), (1, 0.7)):
    for dx, dz, r in ((0, 0, 0.27), (0.2, 0.18, 0.24), (0.22, -0.14, 0.22), (0.02, 0.28, 0.2)):
        ball(honk, mat("#3fd07a", 0.8), (x + s_ * dx, 0.0, 1.08 + dz), (r, r * 1.1, r), 0.06)
ball(honk, cream, (0.3, -0.42, 0.7), (0.44, 0.26, 0.24))
smile(honk, 0.3, -0.7, 0.64, 0.27, 0.06)
for dx in (-0.12, 0.12):  # goofy teeth
    slab(honk, white, 0.17, 0.17, 0.06, (0.3 + dx * 0.75, -0.71, 0.56))
eyes(honk, (0.24, -0.6, 1.14), ((-0.26, 0.26), (0.27, 0.22)), iris="#ff7a2a", frown=-0.09, brow_up=1.35)
ball(honk, nose, (0.4, -0.84, 0.88), (0.23, 0.23, 0.23))
for x, h in ((-0.12, 0.2), (0.06, 0.28), (0.24, 0.2)):
    ball(honk, red, (x, 0.02, 1.58 + h * 0.3), (0.13, 0.12, h), sub=2)
cylinder(honk, mat("#5a48c0", 0.5), (-0.36, -0.1, 1.5), 0.17, 0.3)
flat_ring(honk, mat("#5a48c0", 0.5), (-0.36, -0.1, 1.5), 0.24, 0.05)
flat_ring(honk, sun_, (-0.36, -0.1, 1.56), 0.17, 0.03)
tube(honk, brass, [(0.72, -0.62, 0.12), (1.0, -0.66, 0.16), (1.3, -0.7, 0.22)], [0.05, 0.07, 0.24], 16, caps=False)  # honk
ball(honk, ink, (0.64, -0.62, 0.1), (0.15, 0.13, 0.13), sub=2)
tube(honk, sun_, [(-0.9, -0.5, -0.1), (-1.2, -0.7, 0.06), (-1.36, -0.72, -0.1)], [0.1, 0.09, 0.08], 10)  # whose leg is that?
fuse(honk, nose, [((-1.4, -0.74, -0.18), (0.13, 0.14, 0.12)), ((-1.58, -0.76, -0.1), (0.15, 0.14, 0.15))], 0.04)
wings(honk, -0.5, 0.66, 0.26, [(0.2, 0.1), (-0.16, 0.3), (-0.7, 0.34), (-0.6, 0.1), (-0.8, -0.06), (-0.3, -0.2), (0.12, -0.14)], "#ffffff", 0.18)

# scenery, base at z=0
stand = empty("bleachers")
crowd = random.Random(2)
for row in range(3):
    slab(stand, mat("#3f7fd0" if row % 2 else "#e8485a", 0.7), 3.6, 0.5, 0.6, (0, row * 0.55, 0.25 + row * 0.5))
    for i in range(7):
        x, y, z = -1.5 + i * 0.5 + row % 2 * 0.12, row * 0.55 - 0.1, 0.72 + row * 0.5 + crowd.uniform(-0.05, 0.06)
        ball(stand, mat(crowd.choice(["#ffe07a", "#ffffff", "#ffb35a", "#8fd0ff", "#ff9fc0"]), 0.7), (x, y, z), (0.2, 0.19, 0.26), sub=2)
        tube(stand, orange, [(x, y - 0.18, z + 0.04), (x, y - 0.32, z)], [0.06, 0.01], 6, caps=False)
        for s_ in (-1, 1):
            ball(stand, ink, (x + s_ * 0.08, y - 0.17, z + 0.12), (0.028, 0.02, 0.04), sub=1)

pole = empty("tent_pole")
for i in range(12):
    cylinder(pole, mat("#ff4f6a" if i % 2 else "#fff4dc", 0.6), (0, 0, i * 0.5), 0.13, 0.5, sides=14)
flat_ring(pole, sun_, (0, 0, 0.08), 0.24, 0.1)
for s_ in (-1, 1):
    rope_ = [(s_ * k * 0.6, -0.05, 4.8 - 0.9 * (1 - (1 - k / 5) ** 2) - 0.0) for k in range(6)]
    curve(pole, cream, rope_, 0.025, 5)
    for k in range(5):
        (x0, _, z0), (x1, _, z1) = rope_[k], rope_[k + 1]
        plate(pole, mat(RAINBOW[(k * 2 + (s_ > 0)) % 6], 0.7), [(-0.17, 0.0), (0.17, 0.0), (0, -0.42)][::-1], 0.04, ((x0 + x1) / 2, -0.06, (z0 + z1) / 2))

hoop = empty("fire_hoop")
cylinder(hoop, chrome, (0, 0, 0), 0.07, 0.9)
flat_ring(hoop, tub, (0, 0, 0.08), 0.5, 0.1)
ring(hoop, sun_, (0, 0, 1.75), 0.84, 0.1)
for i in range(14):
    a = i / 14 * math.tau
    h = 0.36 + (i * 5 % 3) * 0.08
    tube(hoop, glow("#ff9a2e" if i % 2 else "#ffd23f"), [(math.cos(a) * 0.9, -0.03, 1.75 + math.sin(a) * 0.9), (math.cos(a) * 1.0, -0.03, 1.8 + math.sin(a) * 0.98 + h * 0.4), (math.cos(a) * 0.98, -0.03, 1.8 + math.sin(a) * 0.98 + h)], [0.1, 0.11, 0.01], 8)

swing = empty("trapeze")
for x in (-0.6, 0.6):
    curve(swing, cream, [(x, 0, 0.0), (x * 0.94, 0, 3.4)], 0.03, 6)
curve(swing, wood, [(-0.74, 0, 0), (0.74, 0, 0)], 0.06)
for s_ in (-1, 1):  # holding on by its feet
    tube(swing, orange, [(s_ * 0.18, -0.02, 0.02), (s_ * 0.16, 0, -0.4)], [0.06, 0.06], 8)
    plate(swing, sun_, [(0, 0.1), (s_ * 0.5, -0.2), (s_ * 0.42, -0.36), (0, -0.16)][::-s_], 0.1, (s_ * 0.34, 0, -0.76))
ball(swing, sun_, (0, 0, -0.74), (0.42, 0.38, 0.42))
ball(swing, nose, (0, -0.02, -0.52), (0.4, 0.37, 0.18))
ball(swing, sun_, (0, 0, -1.22), (0.32, 0.3, 0.3))
tube(swing, orange, [(0, -0.26, -1.18), (0, -0.46, -1.14)], [0.09, 0.01], 8, caps=False)
for s_ in (-1, 1):
    ball(swing, white, (s_ * 0.12, -0.25, -1.3), (0.1, 0.05, 0.11), sub=2)
    ball(swing, ink, (s_ * 0.12, -0.3, -1.32), (0.045, 0.03, 0.055), sub=2)

cart = empty("popcorn_cart")
slab(cart, tub, 1.5, 0.8, 0.8, (0, 0, 0.8))
slab(cart, mat("#d8f4ff", 0.12), 1.3, 0.9, 0.7, (0, 0, 1.62))
for i in range(16):
    ball(cart, mat("#fff0b0" if i % 3 else "#ffd97a", 0.8), (-0.52 + (i % 8) * 0.15, -0.37, 1.3 + (i // 8) * 0.15 + (i % 3) * 0.04), (0.11, 0.06, 0.1), 0.04, sub=2)
for i in range(7):
    tube(cart, mat("#ff4f6a" if i % 2 else "#fff4dc", 0.7), [(-0.78 + i * 0.26, 0.4, 2.3), (-0.78 + i * 0.26, -0.3, 2.26), (-0.78 + i * 0.26, -0.56, 2.08)], [0.14, 0.14, 0.13], 8)
for s_ in (-1, 1):
    curve(cart, sun_, [(s_ * 0.68, -0.36, 1.2), (s_ * 0.68, -0.36, 2.2)], 0.05)
ring(cart, sun_, (0.36, -0.5, 0.42), 0.38, 0.07)
for i in range(4):
    a = i / 4 * math.pi
    curve(cart, sun_, [(0.36 + math.cos(a) * 0.36, -0.5, 0.42 + math.sin(a) * 0.36), (0.36 - math.cos(a) * 0.36, -0.5, 0.42 - math.sin(a) * 0.36)], 0.03, 5)
plate(cart, sun_, star(5, 0.45, 0.24), 0.05, (-0.36, -0.43, 0.84))
cylinder(cart, wood, (-0.56, -0.3, 0), 0.07, 0.45, sides=8)

bunch = empty("balloons")
for i, (x, z, r) in enumerate(((-0.5, 2.3, 0.4), (0.46, 2.36, 0.42), (0.0, 2.8, 0.44), (-0.2, 1.86, 0.36), (0.5, 1.72, 0.34))):
    y = -0.2 if i % 2 else 0.1
    ball(bunch, mat(RAINBOW[i], 0.1), (x, y, z), (r, r, r * 1.16))
    ball(bunch, white, (x - r * 0.35, y - r * 0.82, z + r * 0.45), (r * 0.16, 0.03, r * 0.22), sub=2)
    curve(bunch, cream, [(x, y, z - r * 1.15), (x * 0.4, 0, 1.0), (0, 0, 0.3)], 0.018, 5)
drum(bunch, tub, 0, 0, 0.3, 0.3, 0.2)

podium = empty("podium")
for z, r, c in ((0, 1.0, "#3f7fd0"), (0.55, 0.7, "#ff4f6a")):
    drum(podium, mat(c, 0.6), 0, z, z + 0.55, r, r * 0.86)
    for dz, k in ((0.05, 1.0), (0.52, 0.88)):
        flat_ring(podium, sun_, (0, 0, z + dz), r * k, 0.05)
    for i in (-1, 0, 1):
        turn([plate(podium, cream, star(5, 0.45, r * 0.2), 0.05, (0, -r * 0.95, z + 0.28))], (0, 0, 0), (0, 0, i * 0.7))

dive = empty("high_dive")
for x in (-0.3, 0.3):
    curve(dive, cream, [(x, 0, 0), (x, 0, 4.6)], 0.06)
for i in range(11):
    curve(dive, tub, [(-0.3, 0, 0.35 + i * 0.4), (0.3, 0, 0.35 + i * 0.4)], 0.04, 6)
slab(dive, sun_, 1.5, 0.1, 0.6, (0.4, 0, 4.6))
ball(dive, white, (0.96, 0, 4.98), (0.24, 0.23, 0.3))  # having second thoughts
tube(dive, orange, [(1.14, -0.08, 5.04), (1.34, -0.1, 5.0)], [0.08, 0.01], 8, caps=False)
ball(dive, ink, (1.06, -0.19, 5.12), (0.04, 0.03, 0.06), sub=2)
tube(dive, mat("#3f7fd0", 0.5), [(1.24, 0, 0), (1.24, 0, 0.4)], [0.22, 0.28], 16, caps=False)  # into this
drum(dive, mat("#8fe8ff", 0.1), 1.24, 0.3, 0.34, 0.26, 0.26)

FOWL = "wiseguy stool_pigeon violin meatball al_dente don"
FLOP = "giggles twisty seal kaboomer pie_eyes honkleberry"

# ---------------------------------------------------------------- the wrong way up
BAT_WING = [(0.0, 0.3), (0.44, 0.56), (0.92, 0.3), (0.82, -0.1), (0.62, 0.02), (0.5, -0.34), (0.32, -0.14), (0.08, -0.36)]


def bat_wings(root, x, y, z, k, color):
    for side, s in (("L", -1), ("R", 1)):
        w = empty(f"{root.name}__wing{side}", root, (x + s * 0.4 * k, y, z))
        plate(w, mat(color, 0.6), [(s * a * k, b * k) for a, b in BAT_WING][::-s], 0.1)


def bat_face(root, at, k, fur_, inside_):
    x, y, z = at
    ball(root, mat(fur_, 0.75), at, (0.56 * k, 0.5 * k, 0.5 * k), 0.02)
    for s in (-1, 1):
        for dy, r, c in ((0.06, 0.25, fur_), (-0.12, 0.15, inside_)):
            tube(root, mat(c, 0.7), [(x + s * 0.32 * k, y + dy * k, z + 0.24 * k), (x + s * 0.52 * k, y + dy * k, z + 0.62 * k), (x + s * 0.56 * k, y + dy * k, z + 0.86 * k)], [r * k, r * 0.8 * k, 0.03], 12)
    ball(root, mat(inside_, 0.6), (x + 0.12 * k, y - 0.44 * k, z - 0.12 * k), (0.2 * k, 0.13 * k, 0.13 * k), sub=2)
    for s in (-1, 1):
        ball(root, ink, (x + (0.12 + s * 0.07) * k, y - 0.56 * k, z - 0.1 * k), (0.035 * k, 0.02, 0.045 * k), sub=2)
        tube(root, white, [(x + (0.12 + s * 0.13) * k, y - 0.46 * k, z - 0.24 * k), (x + (0.12 + s * 0.13) * k, y - 0.5 * k, z - 0.42 * k)], [0.055 * k, 0.008], 6, caps=False)


def shut_eyes(root, x, y, z, gap, w):
    for s in (-1, 1):
        curve(root, ink, [(x + s * gap + dx * w, y, z + dz * w) for dx, dz in ((-1, 0.25), (-0.45, -0.2), (0.45, -0.2), (1, 0.25))], 0.04)


def nightcap(root, at, k, color):
    """The tip falls up, as things do here."""
    x, y, z = at
    tube(root, mat(color, 0.7), [(x, y, z), (x - 0.06 * k, y, z + 0.5 * k), (x - 0.2 * k, y, z + 0.95 * k), (x - 0.12 * k, y, z + 1.4 * k)], [0.5 * k, 0.36 * k, 0.2 * k, 0.06 * k], 16)
    turn([flat_ring(root, white, (x, y, z), 0.47 * k, 0.1 * k)], at, (0, 0, 0))
    ball(root, white, (x - 0.12 * k, y, z + 1.5 * k), (0.15 * k, 0.15 * k, 0.15 * k), sub=2)


def perch(root, z, w):
    curve(root, brass, [(-w, -0.06, z), (w, -0.06, z)], 0.075, 8)
    for s in (-1, 1):
        ball(root, brass, (s * w, -0.06, z), (0.14, 0.14, 0.14), sub=2)
        for dx in (-0.08, 0, 0.08):
            tube(root, ink, [(s * 0.2 + dx, -0.04, z + 0.14), (s * 0.2 + dx, -0.17, z + 0.05), (s * 0.2 + dx, -0.12, z - 0.1)], [0.04, 0.05, 0.03], 6)


livery = mat("#e0384f", 0.55)
bell = empty("bellbat")  # carries your luggage to the ceiling
fuse(bell, livery, [((0, 0, -0.42), (0.5, 0.42, 0.5)), ((0, 0, -0.12), (0.42, 0.36, 0.3))], 0.05)
bat_face(bell, (0.04, 0, 0.3), 1.0, "#8a5a78", "#ffb0b8")
eyes(bell, (0.16, -0.42, 0.42), ((-0.2, 0.2), (0.21, 0.19)), lid="#6e4460", iris="#ffb12e", frown=0.07, brow_up=1.3)
cylinder(bell, livery, (0.04, 0, 0.72), 0.3, 0.26, 0.33)
drum(bell, livery, 0.04, 0.9, 0.98, 0.33, 0.33)
flat_ring(bell, brass, (0.04, 0, 0.75), 0.31, 0.045)
for z in (-0.18, -0.38, -0.58):
    for x in (-0.1, 0.2):
        ball(bell, brass, (x, -0.42 + abs(z + 0.38) * 0.1, z), (0.055, 0.05, 0.055), sub=2)
perch(bell, -1.0, 0.66)
bat_wings(bell, -0.02, 0.1, -0.16, 0.95, "#5a3a6e")

flick = empty("switcheroo")
slab(flick, cream, 1.42, 1.84, 0.34)
slab(flick, mat("#ffd9a8", 0.5), 1.16, 1.56, 0.1, (0, -0.2, 0))
eyes(flick, (0.0, -0.36, 0.38), ((-0.3, 0.27), (0.31, 0.25)), lid="#e8b98a", iris="#2fa88a", frown=0.12)
slab(flick, ink, 0.34, 0.56, 0.08, (0.02, -0.28, -0.18))
tube(flick, nose, [(0.02, -0.28, -0.18), (0.02, -0.62, 0.06)], [0.12, 0.17], 12)  # the switch is its nose
smile(flick, 0.02, -0.29, -0.62, 0.26, 0.05)
for z in (0.82, -0.82):
    ball(flick, chrome, (0, -0.2, z), (0.07, 0.05, 0.07), sub=2)
for s in (-1, 1):
    tube(flick, orange, [(s * 0.3, 0, -0.9), (s * 0.32, -0.04, -1.16)], [0.08, 0.07], 8)
    ball(flick, orange, (s * 0.32 + 0.08, -0.1, -1.2), (0.2, 0.14, 0.07), sub=2)

clock = empty("cuckoo")
timber = mat("#a8623a", 0.6)
plate(clock, timber, [(-0.72, -0.7), (0.72, -0.7), (0.72, 0.3), (0, 0.84), (-0.72, 0.3)], 0.6)
for s in (-1, 1):
    turn([slab(clock, mat("#4fae8a", 0.6), 1.2, 0.17, 0.86, (0, -0.03, 0.0))], (0, 0, 0), (0, s * 0.66, 0))
    clock.children[-1].location += Vector((s * 0.46, 0, 0.62))
disc(clock, cream, 0.58, 0.12, (0, -0.32, -0.14))
turn([ring(clock, brass, (0, -0.36, -0.14), 0.57, 0.06)], (0, 0, 0), (0, 0, 0))
for i in range(12):
    a = i / 12 * math.tau
    ball(clock, ink, (math.cos(a) * 0.47, -0.39, -0.14 + math.sin(a) * 0.47), (0.03, 0.02, 0.03), sub=1)
eyes(clock, (0.0, -0.42, 0.06), ((-0.2, 0.19), (0.21, 0.18)), iris="#c8502a", frown=0.09, brow_up=1.25)
hand = empty("cuckoo__lid", clock, (0, -0.52, -0.2))
plate(hand, red, [(0.06, 0.06), (-0.5, 0.05), (-0.5, 0.14), (-0.82, 0), (-0.5, -0.14), (-0.5, -0.05), (0.06, -0.06)], 0.07)
ball(hand, red, (0, -0.03, 0), (0.11, 0.07, 0.11), sub=2)
ball(clock, sun_, (0, -0.3, 0.98), (0.22, 0.24, 0.2), sub=2)  # the cuckoo
tube(clock, orange, [(0.0, -0.5, 0.98), (0.02, -0.72, 0.95)], [0.08, 0.01], 8, caps=False)
for s in (-1, 1):
    ball(clock, ink, (s * 0.09, -0.5, 1.05), (0.03, 0.025, 0.04), sub=2)
for x, z in ((-0.36, -1.16), (0.36, -1.02)):
    curve(clock, brass, [(x, 0, -0.7), (x, 0, z)], 0.025)
    tube(clock, mat("#6b8a4a", 0.7), [(x, 0, z + 0.06), (x, 0, z - 0.06), (x, 0, z - 0.24)], [0.07, 0.12, 0.05], 10)

moth = empty("moth")
fluff = mat("#fff0d2", 0.9)
fuse(moth, fluff, [((0, 0, 0.1), (0.44, 0.4, 0.42)), ((-0.06, 0, -0.44), (0.32, 0.3, 0.44))], 0.05)
for z, r in ((-0.36, 0.33), (-0.62, 0.27)):
    flat_ring(moth, mat("#c98a5a", 0.8), (-0.06, 0, z), r, 0.05)
ruff(moth, (0, 0, -0.2), 0.36, ["#fff8ea"], 11)
eyes(moth, (0.08, -0.36, 0.2), ((-0.22, 0.25), (0.24, 0.24)), iris="#5a3fb0", frown=-0.13, brow_up=1.3)
smile(moth, 0.08, -0.4, -0.1, 0.1, 0.035)
for s in (-1, 1):
    curve(moth, ink, [(s * 0.14, 0, 0.46), (s * 0.3, 0, 0.8), (s * 0.56, 0, 0.96)], 0.03)
    for k in (0.3, 0.6, 0.9):
        curve(moth, ink, [(s * (0.18 + k * 0.36), 0, 0.56 + k * 0.42), (s * (0.1 + k * 0.4), 0, 0.78 + k * 0.38)], 0.02, 5)
for side, s in (("L", -1), ("R", 1)):
    w = empty(f"moth__wing{side}", moth, (s * 0.3, 0.12, 0.0))
    for color, outline, y in (("#c98a5a", [(0, 0.16), (0.5, 0.74), (1.0, 0.62), (0.92, 0.1), (0.66, -0.06), (0.72, -0.5), (0.36, -0.62), (0, -0.2)], 0), ("#f0c08a", [(0.12, 0.14), (0.52, 0.56), (0.84, 0.48), (0.76, 0.14), (0.3, 0.0)], -0.07)):
        plate(w, mat(color, 0.8), [(s * x, z) for x, z in outline][::-s], 0.08, (0, y, 0))
    ball(w, mat("#5a3fb0", 0.6), (s * 0.62, -0.13, 0.32), (0.14, 0.03, 0.14), sub=2)

snore = empty("snorer")
frame = mat("#7a4fb0", 0.5)
for x, h in ((-1.02, 0.86), (0.98, 0.46)):
    slab(snore, frame, 0.18, h + 0.62, 1.0, (x, 0, h / 2 - 0.36))
    ball(snore, brass, (x, -0.36, h - 0.02), (0.13, 0.13, 0.13), sub=2)
slab(snore, white, 1.9, 0.34, 0.92, (0, 0, -0.3))
fuse(snore, mat("#4fb8c8", 0.75), [((0.3, -0.02, -0.02), (0.72, 0.52, 0.3)), ((0.76, 0, -0.04), (0.24, 0.46, 0.26))], 0.055)
for x in (0.06, 0.4, 0.72):
    ball(snore, mat("#ffe08a", 0.7), (x, -0.52, 0.02), (0.1, 0.05, 0.1), sub=2)
ball(snore, white, (-0.56, 0.05, 0.02), (0.44, 0.48, 0.24))
bat_face(snore, (-0.4, -0.12, 0.38), 0.84, "#a07ad0", "#ffc0d8")
shut_eyes(snore, -0.3, -0.56, 0.44, 0.19, 0.13)
eyes(snore, (-0.3, -0.52, 0.5), ((-0.19, 0.2), (0.2, 0.19)), iris="#e0384f", frown=0.12, brow_up=1.25)
nightcap(snore, (-0.44, -0.08, 0.72), 0.62, "#e0384f")

zed = empty("zed")
plate(zed, mat("#8fe0ff", 0.25), [(-0.72, 0.78), (0.72, 0.78), (0.72, 0.42), (-0.12, -0.42), (0.72, -0.42), (0.72, -0.78), (-0.72, -0.78), (-0.72, -0.42), (0.12, 0.42), (-0.72, 0.42)][::-1], 0.42)
pillow = empty("pillow")
fuse(pillow, white, [((0, 0, 0), (0.86, 0.36, 0.56)), *[((s * 0.76, 0, t * 0.46), (0.2, 0.14, 0.17)) for s in (-1, 1) for t in (-1, 1)]], 0.06)
for x in (-0.36, 0, 0.36):
    curve(pillow, mat("#7fa8f0", 0.7), [(x, -0.24, -0.5), (x, -0.37, 0), (x, -0.24, 0.5)], 0.05)

lord = empty("lord_doze")
gown, quilt = mat("#3f8f8a", 0.7), mat("#ffd98a", 0.7)
fuse(lord, gown, [((0, 0, -0.44), (0.74, 0.6, 0.62)), ((0, 0, 0.0), (0.58, 0.5, 0.36)), ((0.04, 0, -0.9), (0.6, 0.5, 0.24))], 0.06)
for s, a in ((-1, 0.36), (1, 0.36)):
    tube(lord, quilt, [(s * 0.34, -0.3, 0.26), (s * 0.12 + 0.05, -0.56, -0.24)], [0.13, 0.1], 10)
tube(lord, quilt, [(0.05, -0.58, -0.24), (0.05, -0.62, -0.66), (0.08, -0.5, -1.06)], [0.09, 0.1, 0.08], 10)
flat_ring(lord, red, (0, 0, -0.46), 0.7, 0.07)
for x, z in ((0.26, -0.62), (0.34, -0.76)):
    tube(lord, red, [(0.2, -0.6, -0.48), (x, -0.68, z)], [0.05, 0.06], 8)
bat_face(lord, (0.04, -0.04, 0.62), 1.24, "#7a5aa8", "#ffb8cc")
for s in (-1, 1):  # whiskers a butler would envy
    tube(lord, white, [(0.18, -0.68, 0.36), (0.18 + s * 0.28, -0.7, 0.3), (0.18 + s * 0.5, -0.58, 0.46)], [0.09, 0.1, 0.02], 10)
eyes(lord, (0.2, -0.6, 0.86), ((-0.27, 0.26), (0.28, 0.24)), lid="#5f4488", iris="#e8743a", frown=-0.04, brow_up=1.25)
nightcap(lord, (0.0, 0, 1.12), 0.92, "#ffd98a")
perch(lord, -1.26, 1.06)
ball(lord, sun_, (-0.72, -0.5, -0.34), (0.2, 0.17, 0.22))  # his chicken. He would not sleep without it
ball(lord, sun_, (-0.7, -0.54, -0.04), (0.17, 0.15, 0.16))
tube(lord, orange, [(-0.66, -0.68, -0.05), (-0.62, -0.84, -0.08)], [0.06, 0.01], 6, caps=False)
for dx in (-0.08, 0.06):
    ball(lord, ink, (-0.68 + dx, -0.68, 0.02), (0.028, 0.02, 0.028), sub=1)
ball(lord, red, (-0.7, -0.52, 0.12), (0.05, 0.05, 0.07), sub=2)
bat_wings(lord, 0.0, 0.16, -0.1, 1.4, "#4a3a86")

# scenery, base at z=0. In the game all of it hangs from the ceiling.
chair = empty("wing_chair")
seat = mat("#e8743a", 0.65)
slab(chair, seat, 1.3, 1.7, 0.34, (0, 0.36, 1.15))
slab(chair, seat, 1.3, 0.4, 1.0, (0, -0.1, 0.55))
for s in (-1, 1):
    slab(chair, mat("#d05f2a", 0.65), 0.28, 0.74, 1.0, (s * 0.72, -0.1, 0.72))
    for y in (-0.42, 0.4):
        cylinder(chair, dark_wood, (s * 0.62, y, 0), 0.07, 0.36, sides=8)
ball(chair, mat("#4fb8c8", 0.7), (0, -0.3, 0.98), (0.4, 0.2, 0.34))

four = empty("poster_bed")
slab(four, wood, 3.2, 0.4, 1.6, (0, 0, 0.5))
for x in (-1.5, 1.5):
    for y in (-0.7, 0.7):
        cylinder(four, dark_wood, (x, y, 0), 0.09, 2.6, sides=10)
        ball(four, brass, (x, y, 2.66), (0.13, 0.13, 0.13), sub=2)
slab(four, dark_wood, 0.16, 1.1, 1.4, (-1.5, 0, 1.0))
slab(four, white, 2.8, 0.34, 1.4, (0, 0, 0.84))
fuse(four, mat("#7fa8f0", 0.75), [((0.4, 0, 1.0), (1.0, 0.74, 0.24)), ((0.0, 0, 1.1), (0.5, 0.5, 0.26))], 0.08)
ball(four, white, (-1.05, 0, 1.12), (0.36, 0.5, 0.18))
bat_face(four, (-0.8, -0.1, 1.34), 0.62, "#8a5a78", "#ffb0b8")  # room 12, do not disturb
shut_eyes(four, -0.72, -0.43, 1.4, 0.13, 0.09)

tall = empty("grandfather")
slab(tall, wood, 0.9, 2.0, 0.6, (0, 0, 1.1))
slab(tall, wood, 1.16, 0.9, 0.74, (0, 0, 2.4))
plate(tall, dark_wood, [(-0.66, 0), (0.66, 0), (0, 0.42)], 0.7, (0, 0, 2.86))
disc(tall, cream, 0.36, 0.1, (0, -0.4, 2.4))
curve(tall, ink, [(0, -0.48, 2.4), (0, -0.48, 2.62)], 0.03)
curve(tall, ink, [(0, -0.48, 2.4), (0.16, -0.48, 2.32)], 0.03)
slab(tall, dark_wood, 0.56, 1.4, 0.06, (0, -0.31, 1.1))
curve(tall, brass, [(0, -0.38, 1.7), (0.1, -0.38, 0.8)], 0.03)
disc(tall, brass, 0.17, 0.08, (0.1, -0.4, 0.74))
slab(tall, dark_wood, 1.1, 0.2, 0.74, (0, 0, 0.1))

table = empty("dining_table")
slab(table, wood, 2.6, 0.16, 1.3, (0, 0, 1.12))
slab(table, white, 1.5, 0.06, 1.36, (0, 0, 1.22))
for x in (-1.1, 1.1):
    for y in (-0.46, 0.46):
        cylinder(table, dark_wood, (x, y, 0), 0.09, 1.06, sides=8)
for x in (-0.7, 0.7):
    disc_ = tube(table, white, [(x, -0.3, 1.24), (x, -0.3, 1.32)], [0.2, 0.32], 16, caps=False)
    ball(table, mat("#e63a2a" if x < 0 else "#6fc46a", 0.4), (x, -0.3, 1.34), (0.2, 0.2, 0.12), sub=2)
tube(table, mat("#7fd0e8", 0.3), [(0, 0, 1.26), (0, 0, 1.4), (0, 0, 1.6), (0, 0, 1.72)], [0.12, 0.22, 0.14, 0.17], 12, caps=False)
for a, c in ((-0.4, "#ff7fa8"), (0, "#ffd23f"), (0.4, "#ff9a2e")):
    curve(table, mat("#4fae5a", 0.7), [(0, 0, 1.66), (a * 0.7, -0.04, 2.1)], 0.03, 5)
    ball(table, mat(c, 0.6), (a * 0.7, -0.06, 2.16), (0.15, 0.13, 0.15), sub=2)
for x in (-1.75, 1.75):  # nobody has fallen off yet
    slab(table, wood, 0.7, 0.12, 0.7, (x, 0, 0.66))
    slab(table, wood, 0.12, 1.0, 0.7, (x * 1.18, 0, 1.2))
    for dx in (-0.26, 0.26):
        cylinder(table, wood, (x + dx, -0.26, 0), 0.05, 0.64, sides=6)

books = empty("bookcase")
slab(books, dark_wood, 2.0, 2.9, 0.4, (0, 0.2, 1.45))
shelf = random.Random(7)
for z in (0.3, 1.1, 1.9):
    slab(books, wood, 1.8, 0.1, 0.6, (0, -0.06, z))
    x = -0.8
    while x < 0.7:
        w, h = shelf.uniform(0.12, 0.2), shelf.uniform(0.42, 0.6)
        slab(books, mat(shelf.choice(["#e0384f", "#4fb8c8", "#ffd98a", "#6fc46a", "#7fa8f0"]), 0.7), w, h, 0.3, (x + w / 2, -0.14, z + 0.05 + h / 2))
        x += w + 0.02

fan = empty("ceiling_fan")
cylinder(fan, brass, (0, 0, 0), 0.06, 1.0, sides=8)
drum(fan, brass, 0, 0.9, 1.15, 0.26, 0.2)
for i in range(4):
    turn([slab(fan, wood, 1.3, 0.06, 0.36, (0.86, 0, 1.0))], (0, 0, 1.0), (0.2, 0, i / 4 * math.tau))
ball(fan, glow("#fff0b0"), (0, 0, 1.22), (0.2, 0.2, 0.16), sub=2)

WRONG = "bellbat switcheroo cuckoo moth snorer lord_doze"

finish("worlds2.glb", full=["don", "honkleberry", "lord_doze"], icons=[*FOWL.split(), *FLOP.split(), *WRONG.split()])

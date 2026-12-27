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

FOWL = "wiseguy stool_pigeon violin meatball al_dente don"

finish("worlds2.glb", full=["don"], icons=FOWL.split())

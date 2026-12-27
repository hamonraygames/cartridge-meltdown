# blender -b -P assets/build_worlds3.py  ->  assets/worlds3.glb and icons for the ring and the flying pans
# Add "-- preview.png name name ..." to only render a contact sheet of those models.
import os, sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from clay import *
from mathutils import Euler, Matrix

ink, white, cream = mat("#2b1650", 0.4), mat("#fffdf6", 0.3), mat("#fff1d8", 0.7)
brass, chrome, orange = metal("#ffc93a", 0.25), metal("#cfd9ea", 0.2), mat("#ff9a2e", 0.45)
red, blue, wood, dark_wood = mat("#e8323c", 0.3), mat("#2f7df0", 0.3), mat("#9a5a34", 0.6), mat("#6b3a2a", 0.6)


def turn(parts, pivot, rot):
    """Rotates finished parts around a point."""
    move = Matrix.Translation(pivot) @ Euler(rot).to_matrix().to_4x4() @ Matrix.Translation(-Vector(pivot))
    for o in parts:
        o.matrix_basis = move @ o.matrix_basis


def curve(parent, material, points, r, sides=6):
    return tube(parent, material, points, [r] * len(points), sides, caps=sides > 5)


def boxing_glove(parent, at, k, skin, cuff=white):
    """Knuckles towards +X, thumb on the side you see."""
    x, y, z = at
    ball(parent, skin, (x + 0.12 * k, y, z + 0.04 * k), (0.5 * k, 0.4 * k, 0.42 * k))
    ball(parent, skin, (x + 0.3 * k, y, z - 0.1 * k), (0.34 * k, 0.36 * k, 0.3 * k))
    tube(parent, skin, [(x - 0.14 * k, y - 0.3 * k, z + 0.02 * k), (x + 0.1 * k, y - 0.42 * k, z + 0.16 * k), (x + 0.3 * k, y - 0.4 * k, z + 0.14 * k)], [0.13 * k, 0.15 * k, 0.12 * k], 12)
    tube(parent, cuff, [(x - 0.6 * k, y, z), (x - 0.3 * k, y, z)], [0.33 * k, 0.3 * k], 18, caps=False)
    ring(parent, cuff, (x - 0.6 * k, y, z), 0.31 * k, 0.05 * k, rot=(0, 0, math.pi / 2))
    curve(parent, ink, [(x + 0.4 * k, y - 0.36 * k, z - 0.06 * k), (x + 0.56 * k, y - 0.22 * k, z - 0.02 * k)], 0.022 * k)


def comb(root, x, z, k, material=red):
    for dx, dz, r in ((-0.22, 0.0, 0.17), (0.0, 0.1, 0.2), (0.22, 0.02, 0.16)):
        ball(root, material, (x + dx * k, 0, z + dz * k), (r * k, 0.12 * k, r * 1.3 * k), sub=2)


def plaster(root, at, k, tilt=0.5):
    x, y, z = at
    parts = [slab(root, mat("#f0c090", 0.7), 0.44 * k, 0.15 * k, 0.05, (x, y, z)), slab(root, cream, 0.15 * k, 0.15 * k, 0.07, (x, y, z))]
    turn(parts, at, (0, tilt, 0))


def smile(root, points, r=0.045):
    curve(root, ink, points, r)


# ---------------------------------------------------------------- pecking order
jab = empty("jabber")
down = mat("#ffd552", 0.6)
fuse(jab, down, [((-0.06, 0, -0.26), (0.72, 0.62, 0.6)), ((0.12, 0, 0.36), (0.54, 0.5, 0.5))], 0.055)
tube(jab, blue, [(-0.06, 0, -0.84), (-0.06, 0, -0.66), (-0.06, 0, -0.42)], [0.5, 0.72, 0.74], 24, caps=False)
flat_ring(jab, white, (-0.06, 0, -0.42), 0.73, 0.07)
ring(jab, red, (0.1, 0, 0.44), 0.53, 0.14, rot=(0, 0, math.pi / 2 - 0.35))  # head guard
tube(jab, red, [(-0.34, 0, 0.62), (0.0, 0, 0.94), (0.4, 0, 0.86)], [0.17, 0.19, 0.15], 12)
eyes(jab, (0.38, -0.44, 0.46), ((-0.19, 0.19), (0.2, 0.18)), iris="#2f7df0", frown=0.12, brow_up=1.3)
beak(jab, (0.62, -0.06, 0.24), 0.4, 0.19)
plaster(jab, (0.02, -0.6, 0.1), 0.7)
legs(jab, -0.06, -0.84, 0.26)
for side, y in (("L", -0.72), ("R", 0.62)):
    w = empty(f"jabber__wing{side}", jab, (-0.2, y, -0.08))
    tube(w, down, [(0, 0, 0), (0.34, 0, -0.1), (0.6, 0, 0.04)], [0.17, 0.15, 0.14], 10)
    boxing_glove(w, (0.86, 0, 0.1), 0.74, red)

paw = empty("southpaw")
navy, light = mat("#5b7fd6", 0.55), mat("#a9c4ff", 0.6)
fuse(paw, navy, [((-0.1, 0, -0.2), (0.9, 0.72, 0.74)), ((0.0, 0, 0.5), (0.62, 0.56, 0.52))], 0.06)
ball(paw, light, (0.22, -0.3, -0.16), (0.54, 0.5, 0.5))
tube(paw, white, [(-0.1, 0, -0.98), (-0.1, 0, -0.78), (-0.1, 0, -0.5)], [0.6, 0.86, 0.88], 24, caps=False)
flat_ring(paw, brass, (-0.1, 0, -0.52), 0.88, 0.09)
comb(paw, -0.02, 1.0, 1.2)
eyes(paw, (0.3, -0.48, 0.58), ((-0.21, 0.21), (0.23, 0.2)), lid="#4766b4", iris="#e8a020", frown=0.15, brow_up=1.25)
beak(paw, (0.6, -0.06, 0.34), 0.42, 0.22)
legs(paw, -0.1, -0.98, 0.32)
guard = empty("southpaw__lid", paw, (-0.3, 0, -0.1))  # both gloves in front of the face
for y, z, k in ((-0.62, 0.42, 1.12), (0.4, 0.62, 1.05)):
    tube(guard, navy, [(0, y * 0.8, 0), (0.56, y * 1.1, -0.2), (0.86, y, z * 0.5)], [0.22, 0.2, 0.18], 12)
    boxing_glove(guard, (1.2, y, z), k, red)

bag = empty("punchbag")
leather, patch = mat("#c4532f", 0.5), mat("#8f3520", 0.6)
tube(bag, leather, [(0, 0, -1.12), (0, 0, -1.0), (0, 0, 0.0), (0, 0, 0.86), (0, 0, 1.0)], [0.5, 0.68, 0.74, 0.66, 0.46], 28, caps=False)
for z, r in ((-0.86, 0.71), (0.74, 0.69)):
    tube(bag, patch, [(0, 0, z - 0.1), (0, 0, z + 0.1)], [r + 0.02, r + 0.02], 28, caps=False)
for x in (-0.36, 0.36):
    curve(bag, chrome, [(x, 0, 0.94), (0, 0, 1.4)], 0.05)
ring(bag, chrome, (0, 0, 1.46), 0.12, 0.05)
eyes(bag, (0.1, -0.68, 0.24), ((-0.25, 0.23), (0.26, 0.22)), lid="#a34526", iris="#6b3a2a", frown=-0.12, brow_up=1.3)
smile(bag, [(-0.12, -0.72, -0.24), (0.1, -0.76, -0.16), (0.34, -0.7, -0.26)])
plaster(bag, (-0.34, -0.68, -0.4), 1, -0.5)
for i in range(4):  # stitches
    curve(bag, cream, [(0.42 + (i % 2) * 0.06, -0.62, -0.62 + i * 0.1), (0.56, -0.54, -0.6 + i * 0.1)], 0.022, 5)

lift = empty("lifter")
pink, vest = mat("#ff9fb8", 0.6), mat("#a86cff", 0.5)
fuse(lift, pink, [((-0.02, 0, 0.04), (0.92, 0.6, 0.52)), ((0, 0, -0.5), (0.52, 0.46, 0.4)), ((0.08, 0, 0.56), (0.44, 0.42, 0.4))], 0.055)
tube(lift, vest, [(0, 0, -0.96), (0, 0, -0.7), (0, 0, -0.36), (0.0, 0, -0.1)], [0.42, 0.57, 0.58, 0.74], 24, caps=False)
flat_ring(lift, brass, (0, 0, -0.42), 0.6, 0.1)
ring(lift, red, (0.06, 0, 0.72), 0.42, 0.07, rot=(math.pi / 2, 0.1, 0))  # sweatband
eyes(lift, (0.26, -0.38, 0.58), ((-0.17, 0.17), (0.18, 0.16)), iris="#a86cff", frown=0.12, brow_up=1.5)
beak(lift, (0.46, -0.04, 0.4), 0.34, 0.16)
for s in (-1, 1):  # a moustache that lifts too
    tube(lift, dark_wood, [(0.4, -0.4, 0.32), (0.4 + s * 0.24, -0.46, 0.26), (0.4 + s * 0.42, -0.4, 0.4)], [0.08, 0.08, 0.02], 8)
    tube(lift, pink, [(s * 0.72, -0.08, 0.16), (s * 0.98, -0.12, 0.44), (s * 0.8, -0.1, 0.86)], [0.24, 0.2, 0.15], 12)
    ball(lift, pink, (s * 0.92, -0.1, 0.4), (0.26, 0.24, 0.27))
legs(lift, 0, -0.96, 0.24)


def barbell(root, z=0.0):
    tube(root, chrome, [(-1.3, -0.1, z), (1.3, -0.1, z)], [0.06, 0.06], 10)
    for s in (-1, 1):
        for x, r, c in ((1.0, 0.44, ink), (1.17, 0.34, red), (1.3, 0.24, brass)):
            tube(root, c, [(s * (x - 0.07), -0.1, z), (s * (x + 0.07), -0.1, z)], [r, r], 24, caps=False)


barbell(empty("lifter__head", lift, (0, 0, 0.98)))
barbell(empty("barbell"))

ref = empty("ref_hen")
fuse(ref, white, [((-0.08, 0, -0.24), (0.76, 0.62, 0.62)), ((0.12, 0, 0.44), (0.48, 0.46, 0.46))], 0.055)
for i in range(7):  # stripes
    a = math.pi * (1.04 + 0.92 * i / 6)
    tube(ref, ink, [(-0.08 + math.cos(a) * math.cos(b) * 0.775, math.sin(a) * math.cos(b) * 0.64, -0.24 + math.sin(b) * 0.635) for b in (-0.9 + 1.7 * k / 5 for k in range(6))],
         [0.02, 0.06, 0.075, 0.075, 0.06, 0.02], 6, caps=False)
for s in (-1, 1):
    tube(ref, red, [(0.3, -0.5, 0.06), (0.3 + s * 0.24, -0.54, 0.06)], [0.05, 0.15], 10)
comb(ref, 0.0, 0.92, 0.9)
eyes(ref, (0.32, -0.38, 0.54), ((-0.18, 0.2), (0.2, 0.19)), iris="#2a2140", frown=0.1, brow_up=1.35)
beak(ref, (0.54, -0.04, 0.34), 0.36, 0.17)
ball(ref, brass, (0.98, -0.12, 0.24), (0.17, 0.13, 0.13), sub=2)  # whistle
tube(ref, brass, [(0.94, -0.12, 0.3), (0.74, -0.12, 0.32)], [0.06, 0.05], 8)
legs(ref, -0.08, -0.84, 0.26)
wings(ref, -0.34, 0.62, -0.06, FEATHERS, "#e8e2f4", 0.16)

card = empty("red_card")
slab(card, red, 1.1, 1.5, 0.16)
slab(card, mat("#ff8a80", 0.4), 0.8, 1.2, 0.2)
fist = empty("fist")
boxing_glove(fist, (0, 0, 0), 1.7, red)

pecks = empty("big_pecks")
gold_, skin = mat("#ffb02e", 0.55), mat("#ffc860", 0.55)
fuse(pecks, gold_, [((0, 0, 0.16), (1.08, 0.72, 0.6)), ((-0.02, 0, -0.44), (0.62, 0.52, 0.5)), ((0.1, 0, 0.86), (0.46, 0.44, 0.46))], 0.065)
for s in (-1, 1):  # the pecks of Big Pecks
    plate(pecks, skin, [(0.12 + s * x, z) for x, z in ((0.03, 0.4), (0.5, 0.36), (0.6, 0.16), (0.44, -0.04), (0.03, 0.0))][::-s], 0.3, (0, -0.58, 0))
for z in (-0.2, -0.4):
    for s in (-1, 1):
        ball(pecks, skin, (0.1 + s * 0.17, -0.46, z), (0.17, 0.12, 0.12), sub=2)
tube(pecks, red, [(0, 0, -1.1), (0, 0, -0.9), (0, 0, -0.56)], [0.52, 0.72, 0.64], 28, caps=False)
for s in (-1, 1):
    tube(pecks, white, [(s * 0.5, -0.42, -0.6), (s * 0.58, -0.46, -1.06)], [0.06, 0.07], 8)
tube(pecks, dark_wood, [(0, 0, -0.68), (0, 0, -0.46)], [0.69, 0.67], 28, caps=False)
disc(pecks, brass, 0.36, 0.14, (0.12, -0.72, -0.56))  # the belt
plate(pecks, red, [(x * 0.24, z * 0.24) for x, z in star(5, 0.5)][::-1], 0.1, (0.12, -0.82, -0.56))
for s in (-1, 1):
    disc(pecks, brass, 0.17, 0.1, (0.12 + s * 0.48, -0.6, -0.56))
comb(pecks, 0.04, 1.34, 1.5)
eyes(pecks, (0.26, -0.4, 0.98), ((-0.2, 0.2), (0.21, 0.19)), lid="#d98a1e", iris="#c8203f", frown=0.16, brow_up=1.25)
beak(pecks, (0.52, -0.04, 0.76), 0.46, 0.22)
slab(pecks, brass, 0.1, 0.13, 0.08, (0.76, -0.24, 0.62))  # gold tooth
plaster(pecks, (-0.12, -0.48, 1.18), 0.7, 0.7)
ball(pecks, red, (0.5, -0.12, 0.44), (0.12, 0.12, 0.2), sub=2)
for i, (x, z) in enumerate(((-0.9, -0.4), (-1.06, -0.1), (-0.98, 0.24))):  # tail
    tube(pecks, mat(("#2fa89a", "#2f7df0", "#a86cff")[i], 0.5), [(-0.5, 0.1, -0.4), (x, 0.14, z), (x - 0.34, 0.14, z + 0.3)], [0.16, 0.17, 0.04], 10)
legs(pecks, 0, -1.1, 0.32, 1.1)
for side, y in (("L", -0.74), ("R", 0.7)):
    w = empty(f"big_pecks__wing{side}", pecks, (0.0 if y < 0 else 0.2, y, 0.3))
    s = -1 if y < 0 else 1
    ball(w, gold_, (s * 0.5, 0, 0.02), (0.36, 0.3, 0.32))
    tube(w, gold_, [(s * 0.5, 0, 0), (s * 0.94, -0.06, -0.24), (s * 0.98, -0.12, 0.2)], [0.27, 0.24, 0.2], 12)
    before = set(bpy.data.objects)
    boxing_glove(w, (s * 0.98 - 0.02, -0.14, 0.52), 1.0, red)
    turn([o for o in bpy.data.objects if o not in before], (s * 0.98, -0.14, 0.46), (0, -math.pi / 2 + 0.35, 0))

# scenery, base at z=0
square = empty("boxing_ring")
slab(square, mat("#3557b8", 0.6), 4.4, 0.7, 2.4, (0, 0, 0.35))
slab(square, mat("#e6f0ff", 0.7), 4.5, 0.12, 2.5, (0, 0, 0.72))
for x in (-2.1, 2.1):
    for y in (-1.1, 1.1):
        cylinder(square, red if x < 0 else blue, (x, y, 0.7), 0.13, 1.5, sides=12)
        ball(square, brass, (x, y, 2.24), (0.16, 0.16, 0.12), sub=2)
for z, c in ((1.2, red), (1.6, white), (2.0, blue)):
    for y in (-1.1, 1.1):
        curve(square, c, [(-2.1, y, z), (0, y, z - 0.05), (2.1, y, z)], 0.05)
    for x in (-2.1, 2.1):
        curve(square, c, [(x, -1.1, z), (x, 1.1, z)], 0.05)
for x in (-1.2, 0, 1.2):
    plate(square, brass, [(a * 0.22 + x, b * 0.22 + 0.34) for a, b in star(5, 0.5)], 0.08, (0, -1.22, 0))

fans = empty("fans")
shirts = ["#ff5c77", "#ffd23f", "#4fd87a", "#3fa8ff", "#a86cff", "#ff9a2e"]
for row in range(3):
    slab(fans, mat("#4a3270", 0.8), 4.2, 0.5, 0.8, (0, row * 0.8, 0.25 + row * 0.56))
    for i in range(6):
        x = -1.75 + i * 0.7 + (row % 2) * 0.22
        c = shirts[(i * 5 + row * 2) % 6]
        z = 0.86 + row * 0.56
        ball(fans, mat(c, 0.7), (x, row * 0.8 - 0.1, z), (0.28, 0.24, 0.3), sub=2)
        ball(fans, mat("#ffe9a8", 0.7), (x, row * 0.8 - 0.14, z + 0.36), (0.22, 0.2, 0.21), sub=2)
        tube(fans, orange, [(x + 0.02, row * 0.8 - 0.3, z + 0.34), (x + 0.06, row * 0.8 - 0.48, z + 0.32)], [0.07, 0.01], 6, caps=False)
        for dx in (-0.07, 0.11):
            ball(fans, ink, (x + dx, row * 0.8 - 0.33, z + 0.42), (0.035, 0.02, 0.04), sub=1)
for x, c, s in ((-1.1, "#ff5c77", 5), (0.9, "#3fa8ff", 3)):  # signs
    curve(fans, wood, [(x, 0.6, 1.8), (x, 0.6, 2.7)], 0.05)
    slab(fans, white, 1.0, 0.64, 0.08, (x, 0.56, 2.9))
    plate(fans, mat(c, 0.6), [(a * 0.22 + x, b * 0.22 + 2.9) for a, b in star(s, 0.5)], 0.08, (0, 0.5, 0))

rig = empty("light_rig")
for y in (-0.2, 0.2):
    for z in (0.0, 0.4):
        curve(rig, chrome, [(-2.0, y, z), (2.0, y, z)], 0.045)
for i in range(8):
    curve(rig, chrome, [(-2.0 + i * 0.5, -0.2, 0.4 * (i % 2)), (-1.5 + i * 0.5, -0.2, 0.4 * ((i + 1) % 2))], 0.03, 5)
for x in (-1.6, 1.6):
    curve(rig, chrome, [(x, 0, 0.4), (x, 0, 4)], 0.03, 5)
for i, x in enumerate((-1.5, -0.5, 0.5, 1.5)):
    tube(rig, ink, [(x, 0, -0.06), (x + 0.06, -0.06, -0.3), (x + 0.12, -0.12, -0.62)], [0.14, 0.24, 0.32], 16, caps=False)
    ball(rig, glow(("#fff3b0", "#ff9fd0")[i % 2]), (x + 0.12, -0.12, -0.62), (0.29, 0.29, 0.09), sub=2)

jumbo = empty("jumbo_screen")
slab(jumbo, ink, 2.9, 1.9, 0.5, (0, 0, 0))
slab(jumbo, glow("#ff4f8a"), 2.6, 1.6, 0.1, (0, -0.26, 0))
slab(jumbo, glow("#3a1c74"), 2.44, 1.44, 0.1, (0, -0.3, 0))
for dx, pts in ((-0.62, [(-0.3, 0.45), (-0.3, -0.45)]), (-0.62, [(0.26, 0.45), (-0.24, 0.0), (0.28, -0.45)])):
    curve(jumbo, glow("#ffe047"), [(x + dx, -0.38, z) for x, z in pts], 0.1)
ring(jumbo, glow("#ffe047"), (0.56, -0.38, 0), 0.42, 0.1)
for x in (-1.1, 1.1):
    curve(jumbo, chrome, [(x, 0, 0.9), (x, 0, 4)], 0.05)

cup = empty("big_cup")
slab(cup, dark_wood, 1.3, 0.5, 1.0, (0, 0, 0.25))
tube(cup, brass, [(0, 0, 0.5), (0, 0, 0.62), (0, 0, 1.0), (0, 0, 1.3), (0, 0, 1.9), (0, 0, 2.3)], [0.46, 0.3, 0.13, 0.4, 0.72, 0.78], 28, caps=False)
flat_ring(cup, brass, (0, 0, 2.3), 0.76, 0.07)
for s in (-1, 1):
    curve(cup, brass, [(s * 0.7, 0, 2.1), (s * 1.12, 0, 2.06), (s * 1.02, 0, 1.6), (s * 0.5, 0, 1.4)], 0.08)
eyes(cup, (0.06, -0.72, 1.92), ((-0.24, 0.17), (0.24, 0.17)), iris="#6b3a2a", frown=0)
smile(cup, [(-0.14, -0.66, 1.62), (0.06, -0.7, 1.54), (0.26, -0.66, 1.62)], 0.04)

stool = empty("corner_stool")
cylinder(stool, red, (0, 0, 0.8), 0.5, 0.18)
for a in range(4):
    b = math.pi / 4 + a * math.pi / 2
    curve(stool, chrome, [(math.cos(b) * 0.3, math.sin(b) * 0.3, 0.8), (math.cos(b) * 0.5, math.sin(b) * 0.5, 0)], 0.05)
tube(stool, white, [(-0.34, -0.5, 1.02), (-0.1, -0.56, 1.02), (0.12, -0.52, 1.0)], [0.12, 0.12, 0.1], 8)
tube(stool, blue, [(0.95, -0.1, 0), (0.95, -0.1, 0.62)], [0.3, 0.4], 20, caps=False)
ball(stool, mat("#9fe6ff", 0.1), (0.95, -0.1, 0.6), (0.37, 0.37, 0.06), sub=2)
ball(stool, mat("#ffd552", 0.8), (0.86, -0.2, 0.68), (0.2, 0.16, 0.13), 0.04, sub=2)

rack = empty("weight_rack")
for x in (-1.0, 1.0):
    slab(rack, ink, 0.16, 1.7, 0.7, (x, 0, 0.85))
for z in (0.4, 1.0, 1.6):
    slab(rack, chrome, 2.0, 0.1, 0.6, (0, 0, z))
    for i in range(3):
        x = -0.62 + i * 0.62
        c = mat(shirts[(i + int(z * 3)) % 6], 0.4)
        curve(rack, chrome, [(x - 0.14, -0.1, z + 0.2), (x + 0.14, -0.1, z + 0.2)], 0.05)
        for s in (-1, 1):
            tube(rack, c, [(x + s * 0.1, -0.1, z + 0.2), (x + s * 0.24, -0.1, z + 0.2)], [0.17, 0.17], 14, caps=False)

# ---------------------------------------------------------------- unidentified frying objects
iron, inside, alien = metal("#4a4f6b", 0.35), metal("#6f7698", 0.4), mat("#7ddf4a", 0.45)
beam = glow("#8dff6a")


def pan_ship(root, z, r, lamp="#8dff6a", handle=True):
    """A frying pan that flies, handle at the back."""
    tube(root, iron, [(0, 0, z - 0.3 * r), (0, 0, z - 0.26 * r), (0, 0, z), (0, 0, z + 0.08 * r)], [0.6 * r, 0.76 * r, r, r], 32, caps=False)
    flat_ring(root, inside, (0, 0, z + 0.08 * r), 0.98 * r, 0.06 * r)
    ball(root, glow(lamp), (0, 0, z - 0.3 * r), (0.5 * r, 0.5 * r, 0.1 * r), sub=2)
    if handle:
        tube(root, iron, [(-0.9 * r, 0, z + 0.02), (-1.3 * r, 0, z + 0.12 * r)], [0.1 * r, 0.1 * r], 10)
        tube(root, red, [(-1.24 * r, 0, z + 0.1 * r), (-1.8 * r, 0, z + 0.26 * r)], [0.13 * r, 0.16 * r], 12)
    for i in range(5):
        a = math.pi * (1.1 + 0.8 * i / 4)
        ball(root, glow(("#ffe047", "#ff6fd8")[i % 2]), (math.cos(a) * 0.93 * r, math.sin(a) * 0.93 * r, z - 0.1 * r), (0.08 * r, 0.05 * r, 0.08 * r), sub=1)


def antenna(root, x, z, dx, k, tip="#ff6fd8"):
    curve(root, alien, [(x, 0, z), (x + dx * 0.5 * k, 0, z + 0.3 * k), (x + dx * k, 0, z + 0.42 * k)], 0.045 * k)
    ball(root, glow(tip), (x + dx * k, 0, z + 0.44 * k), (0.12 * k, 0.12 * k, 0.12 * k), sub=2)


def three_eyes(root, at, r, lid=None, iris="#c8203f"):
    group = empty(f"{root.name}__eyes", root, at)
    for dx, dz, k in ((-1.02, 0, 0.92), (1.02, 0, 0.92), (0, 0.72, 1.12)):
        eye(group, (dx * r, -0.04 if dz else 0.02, dz * r), r * k, lid=lid, iris=iris)


zorp = empty("zorp")
pan_ship(zorp, -0.42, 1.06)
fuse(zorp, alien, [((0, 0, 0.0), (0.56, 0.5, 0.46)), ((0.04, 0, 0.42), (0.5, 0.45, 0.42))], 0.055)
three_eyes(zorp, (0.12, -0.4, 0.42), 0.2)
beak(zorp, (0.48, -0.06, 0.16), 0.34, 0.16, "#ffb43c")
antenna(zorp, -0.12, 0.76, -0.36, 1)
antenna(zorp, 0.2, 0.78, 0.36, 1)
wings(zorp, -0.24, 0.5, 0.02, [(x * 0.8, z * 0.8) for x, z in FEATHERS], "#5fc236", 0.14)

cow = empty("space_cow")
patch_ = mat("#8a5fd6", 0.7)
fuse(cow, white, [((-0.24, 0, -0.12), (0.8, 0.56, 0.52)), ((0.5, 0, 0.26), (0.4, 0.38, 0.4))], 0.055)
for at, size in (((-0.5, -0.44, 0.06), (0.26, 0.14, 0.24)), ((-0.02, -0.5, -0.24), (0.2, 0.12, 0.18)), ((-0.24, -0.2, 0.36), (0.3, 0.24, 0.08))):
    ball(cow, patch_, at, size, 0.05, sub=2)
for x in (-0.72, -0.42, 0.06, 0.32):
    tube(cow, white, [(x, -0.2 if x in (-0.72, 0.06) else 0.2, -0.4), (x + 0.06, -0.24 if x in (-0.72, 0.06) else 0.24, -0.84)], [0.15, 0.13], 10)
    ball(cow, ink, (x + 0.07, -0.24 if x in (-0.72, 0.06) else 0.24, -0.9), (0.15, 0.14, 0.09), sub=2)
ball(cow, mat("#ff9fb8", 0.5), (-0.2, -0.1, -0.6), (0.24, 0.24, 0.16), sub=2)
ball(cow, mat("#ffb8c8", 0.5), (0.8, -0.06, 0.12), (0.24, 0.32, 0.2))
for y in (-0.3, -0.06):
    ball(cow, ink, (0.94, y - 0.06, 0.16), (0.04, 0.05, 0.05), sub=1)
eyes(cow, (0.54, -0.32, 0.42), ((-0.16, 0.17), (0.18, 0.16)), iris="#6b3a2a", frown=-0.12, brow_up=1.5)
for s in (-1, 1):
    ball(cow, patch_, (0.42, s * 0.42, 0.52), (0.1, 0.2, 0.1), sub=2)
    tube(cow, cream, [(0.4, s * 0.18, 0.6), (0.44, s * 0.3, 0.8)], [0.08, 0.02], 8)
ring(cow, chrome, (0.52, 0, 0.26), 0.68, 0.05)  # her space helmet
flat_ring(cow, chrome, (0.4, 0, -0.26), 0.46, 0.08)
curve(cow, glow("#dffaff"), [(0.08, -0.2, 0.52), (0.18, -0.22, 0.7), (0.34, -0.22, 0.8)], 0.035)
curve(cow, white, [(-1.0, 0, 0.0), (-1.24, 0, -0.1), (-1.3, 0, 0.24)], 0.05)
ball(cow, patch_, (-1.3, 0, 0.3), (0.1, 0.1, 0.14), sub=2)

ray = empty("beamer")
pan_ship(ray, 0.1, 1.12, "#ffe047")
glass = mat("#bff4ff", 0.1)
ball(ray, glass, (0, 0, 0.2), (0.66, 0.6, 0.62))
ball(ray, alien, (0.1, -0.36, 0.42), (0.34, 0.3, 0.32))
three_eyes(ray, (0.14, -0.6, 0.42), 0.14)
curve(ray, white, [(-0.44, -0.42, 0.4), (-0.34, -0.42, 0.6), (-0.14, -0.36, 0.76)], 0.035)
antenna(ray, 0, 0.78, 0.0, 0.8, "#ffe047")
tube(ray, chrome, [(0.86, 0, -0.1), (1.16, 0, -0.16), (1.3, 0, -0.18)], [0.14, 0.22, 0.4], 18, caps=False)  # the beam gun
ball(ray, beam, (1.28, 0, -0.18), (0.08, 0.34, 0.34), sub=2)

holo = empty("holly")
cyan, faint = glow("#6ff2ff"), glow("#2f9fd8")
for i in range(9):  # built from scan lines
    z = -0.6 + i * 0.19
    r = [0.42, 0.6, 0.68, 0.66, 0.56, 0.46, 0.48, 0.44, 0.28][i]
    tube(holo, cyan if i % 2 else faint, [(0.06 * (i > 4), 0, z), (0.06 * (i > 4), 0, z + 0.12)], [r, r], 24, caps=False)
eyes(holo, (0.26, -0.4, 0.58), ((-0.18, 0.18), (0.19, 0.17)), iris="#1c4fb8", frown=0.1, brow_up=1.4)
tube(holo, glow("#fff3b0"), [(0.48, -0.04, 0.4), (0.86, -0.04, 0.34)], [0.16, 0.02], 10)
for dx, r in ((-0.14, 0.12), (0.06, 0.16), (0.26, 0.12)):
    ball(holo, glow("#ff8fe0"), (dx, 0, 1.12), (r, 0.08, r * 1.2), sub=2)
tube(holo, ink, [(0, 0, -1.02), (0, 0, -0.86)], [0.62, 0.54], 24, caps=False)
flat_ring(holo, cyan, (0, 0, -0.86), 0.5, 0.05)
wings(holo, -0.2, 0.58, 0.04, FEATHERS, "#6ff2ff", 0.08)

hole = empty("gulp")
void = mat("#1a0b38", 0.25)
ball(hole, void, (0, 0, 0), (0.78, 0.74, 0.78))
for r, t, c, lean in ((1.12, 0.1, "#ff9a3c", 0.32), (1.34, 0.07, "#ff4fa8", 0.38), (0.94, 0.05, "#ffe9a0", 0.26)):
    ring(hole, glow(c), (0, 0, 0), r, t, rot=(math.pi / 2 + lean, 0.22, 0))
eyes(hole, (0.1, -0.68, 0.26), ((-0.25, 0.23), (0.26, 0.22)), iris="#ff7a2a", frown=0.12, brow_up=1.3)
ball(hole, mat("#ff4f6a", 0.4), (0.12, -0.66, -0.24), (0.28, 0.14, 0.22))
ball(hole, ink, (0.12, -0.72, -0.22), (0.23, 0.12, 0.17))
for x in (0.0, 0.24):
    tube(hole, white, [(x, -0.82, -0.08), (x, -0.84, -0.2)], [0.05, 0.01], 6, caps=False)

spud = empty("spud")
fuse(spud, mat("#c99a5b", 0.85), [((0, 0, 0), (0.9, 0.74, 0.7)), ((0.46, 0, 0.2), (0.46, 0.5, 0.46)), ((-0.4, 0.1, -0.2), (0.5, 0.5, 0.44))], 0.07)
for x, z in ((-0.4, 0.24), (0.3, -0.34), (0.5, 0.36), (-0.1, -0.1), (-0.62, -0.26)):
    ball(spud, mat("#8f6438", 0.9), (x, -0.62 + abs(x) * 0.2, z), (0.13, 0.08, 0.1), sub=2)
curve(spud, alien, [(-0.5, 0, 0.5), (-0.6, 0, 0.8), (-0.44, 0, 0.94)], 0.06)

lord = empty("overlord_omelet")
wok = mat("#7a3fb0", 0.35)
tube(lord, iron, [(0, 0, -1.0), (0, 0, -0.96), (0, 0, -0.6), (0, 0, -0.3)], [0.5, 0.8, 1.26, 1.44], 36, caps=False)
flat_ring(lord, brass, (0, 0, -0.3), 1.42, 0.09)
ball(lord, beam, (0, 0, -1.0), (0.56, 0.56, 0.12), sub=2)
for i in range(7):
    a = math.pi * (1.06 + 0.88 * i / 6)
    ball(lord, glow(("#ffe047", "#ff6fd8", "#6ff2ff")[i % 3]), (math.cos(a) * 1.32, math.sin(a) * 1.32, -0.5), (0.12, 0.08, 0.12), sub=2)
for s in (-1, 1):
    curve(lord, iron, [(s * 1.4, 0, -0.3), (s * 1.74, 0, -0.1), (s * 1.62, 0, 0.12), (s * 1.34, 0, -0.1)], 0.09)
fuse(lord, wok, [((0, 0, -0.14), (0.84, 0.66, 0.44)), ((0.0, 0, 0.12), (0.6, 0.5, 0.36))], 0.06)  # robe
ball(lord, alien, (0.06, 0, 0.42), (0.66, 0.58, 0.54))
fuse(lord, white, [((0, 0, 0.94), (0.94, 0.72, 0.26)), ((-0.6, -0.2, 0.78), (0.34, 0.34, 0.2)), ((0.66, -0.2, 0.82), (0.34, 0.32, 0.2)), ((0.1, -0.52, 0.86), (0.3, 0.24, 0.16)), ((-0.24, -0.5, 0.8), (0.16, 0.16, 0.24))], 0.055)
ball(lord, mat("#ffb81f", 0.2), (0.0, -0.06, 1.12), (0.52, 0.48, 0.34))  # his great brain
for pts in ([(-0.34, -0.4, 1.2), (-0.1, -0.5, 1.28), (0.0, -0.46, 1.38)], [(0.36, -0.38, 1.2), (0.16, -0.5, 1.22), (0.1, -0.42, 1.36)]):
    curve(lord, mat("#e8901a", 0.3), pts, 0.035)
three_eyes(lord, (0.16, -0.54, 0.4), 0.23, lid="#5fb236", iris="#c8203f")
beak(lord, (0.6, -0.1, 0.18), 0.4, 0.2, "#ffb43c")
for i in range(5):  # a crown of forks
    a = (i - 2) * 0.42
    x, z = math.sin(a) * 0.5, 1.4 + math.cos(a) * 0.1
    curve(lord, brass, [(x, 0, z - 0.1), (x * 1.3, 0, z + 0.16)], 0.045)
    for dx in (-0.08, 0, 0.08):
        curve(lord, brass, [(x * 1.3 + dx, 0, z + 0.16), (x * 1.4 + dx * 1.2, 0, z + 0.4)], 0.026, 5)
for side, y in (("L", -0.6), ("R", 0.56)):
    w = empty(f"overlord_omelet__wing{side}", lord, (-0.5 if y < 0 else 0.6, y, 0.02))
    s = -1 if y < 0 else 1
    tube(w, alien, [(0, 0, 0), (s * 0.34, -0.1, -0.06), (s * 0.6, -0.14, 0.24)], [0.15, 0.13, 0.12], 10)
    curve(w, wood, [(s * 0.58, -0.16, 0.06), (s * 0.72, -0.16, 0.78)], 0.055)
    if y < 0:
        slab(w, chrome, 0.34, 0.5, 0.06, (s * 0.76, -0.16, 1.0))  # spatula
    else:
        for i in range(4):  # whisk
            a = i / 4 * math.pi
            curve(w, chrome, [(s * 0.72, -0.16, 0.76), (s * 0.72 + math.cos(a) * 0.17, -0.16 + math.sin(a) * 0.17, 1.06), (s * 0.78, -0.16, 1.3),
                              (s * 0.72 - math.cos(a) * 0.17, -0.16 - math.sin(a) * 0.17, 1.06), (s * 0.72, -0.16, 0.76)], 0.022, 5)

# scenery, base at z=0
planet = empty("pie_planet")
ball(planet, mat("#ff8f5c", 0.7), (0, 0, 0), (1, 1, 1))
for z, r, c in ((0.42, 0.92, "#ffc07a"), (-0.1, 1.0, "#ffe0a0"), (-0.52, 0.87, "#e86a4a")):
    tube(planet, mat(c, 0.7), [(0, 0, z - 0.08), (0, 0, z + 0.08)], [r * 1.01, r * 1.0], 32, caps=False)
ring(planet, mat("#ffe9b8", 0.5), (0, 0, 0), 1.6, 0.14, rot=(math.pi / 2 + 0.3, 0.3, 0))
ring(planet, mat("#d98aff", 0.5), (0, 0, 0), 1.9, 0.07, rot=(math.pi / 2 + 0.3, 0.3, 0))

cheese = empty("cheese_rock")
plate(cheese, mat("#ffd23f", 0.55), [(-1.3, 0), (1.3, 0), (1.3, 0.5), (-1.3, 1.35)], 1.0)
for x, z, r in ((-0.8, 0.7, 0.24), (-0.1, 0.36, 0.2), (0.5, 0.42, 0.16), (-0.36, 0.9, 0.12), (0.95, 0.24, 0.12)):
    ball(cheese, mat("#d9961e", 0.7), (x, -0.48, z), (r, 0.08, r), sub=2)
ball(cheese, mat("#d9961e", 0.7), (0.3, -0.1, 0.84), (0.3, 0.24, 0.08), sub=2)

rocket = empty("milk_rocket")
slab(rocket, white, 1.0, 1.9, 0.9, (0, 0, 1.5))
plate(rocket, red, [(-0.5, 0), (0.5, 0), (0.12, 0.6), (0.12, 0.9), (-0.12, 0.9), (-0.12, 0.6)], 0.88, (0, 0, 2.45))
slab(rocket, red, 1.02, 0.24, 0.92, (0, 0, 0.72))
ring(rocket, brass, (0, -0.46, 1.9), 0.26, 0.07)
ball(rocket, mat("#4a9fe8", 0.1), (0, -0.44, 1.9), (0.24, 0.07, 0.24), sub=2)
fuse(rocket, mat("#3a3450"), [((-0.2, -0.46, 1.2), (0.2, 0.04, 0.15)), ((0.24, -0.46, 1.36), (0.13, 0.04, 0.11))], 0.035)
for s in (-1, 1):
    plate(rocket, red, [(s * 0.46, 1.2), (s * 1.0, 0.3), (s * 1.0, 0.0), (s * 0.46, 0.6)][::-s], 0.14)
tube(rocket, chrome, [(0, 0, 0.3), (0, 0, 0.62)], [0.42, 0.26], 20, caps=False)

dish = empty("radar_dish")
tube(dish, iron, [(0, 0, 0), (0, 0, 1.2)], [0.42, 0.16], 14)
bowl = [tube(dish, white, [(0, 0, 1.3), (0, 0, 1.4), (0, 0, 1.66), (0, 0, 1.94)], [0.16, 0.6, 1.0, 1.16], 32, caps=False), flat_ring(dish, red, (0, 0, 1.94), 1.14, 0.06),
        curve(dish, chrome, [(0, 0, 1.4), (0, 0, 2.5)], 0.04), ball(dish, glow("#ff6fd8"), (0, 0, 2.5), (0.13, 0.13, 0.13), sub=2)]
turn(bowl, (0, 0, 1.3), (0.5, 0.6, 0))

flag = empty("egg_flag")
curve(flag, chrome, [(0, 0, 0), (0, 0, 2.2)], 0.05)
plate(flag, mat("#4a9fe8", 0.6), [(0.04, 1.3), (0.7, 1.36), (1.3, 1.26), (1.3, 2.08), (0.7, 2.18), (0.04, 2.12)], 0.08)
fuse(flag, white, [((0.62, -0.05, 1.7), (0.34, 0.05, 0.24)), ((0.8, -0.05, 1.8), (0.2, 0.05, 0.18)), ((0.46, -0.05, 1.6), (0.18, 0.05, 0.14))], 0.03)
ball(flag, mat("#ffb81f", 0.3), (0.64, -0.1, 1.72), (0.15, 0.08, 0.15), sub=2)
ball(flag, mat("#b9b0d8", 0.9), (0, 0, 0), (0.5, 0.4, 0.16), 0.04)

shaker = empty("salt_tower")
for x, c, h in ((-0.6, "#f4f6ff", 2.3), (0.6, "#4a4666", 1.8)):
    tube(shaker, mat(c, 0.35), [(x, 0, 0), (x, 0, h * 0.5), (x, 0, h)], [0.56, 0.42, 0.44], 24, caps=False)
    ball(shaker, chrome, (x, 0, h), (0.46, 0.46, 0.3))
    for a in range(3):
        ball(shaker, ink, (x - 0.16 + a * 0.16, -0.24, h + 0.24), (0.04, 0.04, 0.04), sub=1)
    for k in range(3):
        slab(shaker, glow("#ffe047"), 0.13, 0.17, 0.08, (x - 0.2 + k * 0.2, -0.46, h * 0.36 + (k % 2) * 0.26))

toaster = empty("toaster_base")
slab(toaster, metal("#ff8fa8", 0.3), 2.4, 1.4, 1.2, (0, 0, 0.8))
slab(toaster, ink, 2.44, 0.16, 1.24, (0, 0, 0.12))
for x, z in ((-0.5, 1.62), (0.5, 1.84)):
    plate(toaster, mat("#e0a45a", 0.8), [(x - 0.42, z - 0.4), (x + 0.42, z - 0.4), (x + 0.42, z + 0.2), (x + 0.3, z + 0.36), (x - 0.3, z + 0.36), (x - 0.42, z + 0.2)], 0.24)
eyes(toaster, (0, -0.62, 0.94), ((-0.36, 0.2), (0.36, 0.2)), iris="#c8203f", frown=0)
smile(toaster, [(-0.24, -0.63, 0.56), (0, -0.64, 0.46), (0.24, -0.63, 0.56)], 0.05)
cylinder(toaster, brass, (1.24, -0.1, 0.9), 0.1, 0.12)

RING = "jabber southpaw punchbag lifter ref_hen big_pecks"
PANS = "zorp space_cow beamer holly gulp overlord_omelet"

finish("worlds3.glb", full=["big_pecks", "overlord_omelet"], icons=[*RING.split(), *PANS.split()])

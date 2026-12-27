# The mid bosses besides the gunship. Run: Blender -b -P assets/build_mids.py [-- preview.png name ...]
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from clay import *

red, orange, cream, dark = mat("#e8323c", 0.55), mat("#ff9a2e", 0.5), mat("#fff3dc", 0.75), mat("#2b1a3a", 0.5)


def comb(root, x, z, k):
    for dx, r in ((-0.2, 0.15), (0, 0.2), (0.2, 0.15)):
        ball(root, red, (x + dx * k, 0, z), (r * k, r * 0.7 * k, r * 1.3 * k), sub=2)


# ---------------------------------------------------------------- mother cluck
mother = empty("mother")
fuse(mother, mat("#f2a7b8", 0.75), [((-0.1, 0, -0.05), (0.98, 0.72, 0.72)), ((0.42, 0, 0.62), (0.52, 0.46, 0.5)), ((-0.95, 0, 0.32), (0.42, 0.3, 0.36))])
ball(mother, mat("#ffdbe2", 0.75), (0.32, -0.42, -0.1), (0.52, 0.34, 0.46))
eyes(mother, (0.5, -0.46, 0.72), ((-0.2, 0.2), (0.2, 0.18)), lid="#d97f95", frown=0.12)
beak(mother, (0.86, -0.1, 0.56), 0.42, 0.18)
for y in (-0.12, 0.1):
    ball(mother, red, (0.94, y, 0.26), (0.1, 0.08, 0.18), sub=2)
# curlers and a flowery headscarf
for x, z in ((0.1, 1.06), (0.42, 1.16), (0.74, 1.04)):
    tube(mother, mat("#7fd0e8", 0.5), [(x, -0.2, z), (x, 0.2, z)], [0.15, 0.15], 12)
    ring(mother, mat("#ffffff", 0.6), (x, -0.22, z), 0.11, 0.035)
wings(mother, -0.25, 0.68, 0.1, FEATHERS, "#e98aa0")
# the nest
for i in range(3):
    flat_ring(mother, mat(("#a5712f", "#c48a3c", "#8f5d24")[i], 0.9), (0, 0, -0.66 - i * 0.16), 1.02 - i * 0.12, 0.15)
rng = random.Random(3)
for i in range(16):
    a = rng.uniform(0, math.tau)
    tube(mother, mat("#e0b45a", 0.9), [(math.cos(a) * 0.95, math.sin(a) * 0.95, -0.7), (math.cos(a + 0.3) * 1.24, math.sin(a + 0.3) * 1.24, -0.62 + rng.uniform(-0.2, 0.16))], [0.04, 0.02], 6)

chick = empty("chick")
fuse(chick, mat("#ffd84a", 0.75), [((0, 0, -0.1), (0.78, 0.7, 0.72)), ((0.1, 0, 0.4), (0.62, 0.56, 0.54))])
eyes(chick, (0.24, -0.52, 0.48), ((-0.22, 0.2), (0.2, 0.18)), frown=0)
beak(chick, (0.62, -0.06, 0.32), 0.3, 0.14)
for a in (-0.16, 0.0, 0.16):
    tube(chick, mat("#ffd84a", 0.75), [(a * 0.5, 0, 0.86), (a * 1.6 - 0.05, 0, 1.16)], [0.06, 0.02], 6)
wings(chick, -0.2, 0.6, 0.0, [(x * 0.62, z * 0.62) for x, z in FEATHERS], "#f7bf2a", 0.12)
legs(chick, 0, -0.72, 0.24, 0.8)

# ---------------------------------------------------------------- totally one person
coat = empty("coat")
tan, tan2 = mat("#c99a5b", 0.75), mat("#a87a41", 0.75)
tube(coat, tan, [(0, 0, -1.55), (0, 0, -0.8), (0.02, 0, 0.1), (0, 0, 0.62)], [0.86, 0.7, 0.62, 0.42], 22, 0.03)
plate(coat, tan2, [(0.02, 0.62), (0.52, 0.5), (0.36, 0.0)], 0.12, (0, -0.56, 0.05))
plate(coat, tan2, [(-0.02, 0.62), (-0.36, 0.0), (-0.5, 0.5)], 0.12, (0, -0.56, 0.05))
flat_ring(coat, dark, (0.01, 0, -0.36), 0.66, 0.09)
slab(coat, metal("#ffcf3f"), 0.3, 0.26, 0.1, (0.1, -0.72, -0.36))
for z in (-0.02, -0.72, -1.1):
    disc(coat, dark, 0.07, 0.08, (0.06, -0.72 - max(0, -z - 0.6) * 0.16, z))
# someone is looking out between the buttons
for z, x in ((-0.92, 0.34), (0.02, 0.32)):
    ball(coat, dark, (x, -0.58 if z > -0.5 else -0.66, z), (0.24, 0.12, 0.15), sub=2)
    for dx in (-0.09, 0.1):
        ball(coat, glow("#ffffff"), (x + dx, -0.68 if z > -0.5 else -0.76, z), (0.07, 0.04, 0.08), sub=2)
fuse(coat, cream, [((0.05, 0, 0.92), (0.46, 0.42, 0.46))])
eyes(coat, (0.2, -0.38, 1.0), ((-0.19, 0.17), (0.17, 0.15)), lid="#e8d3a8", frown=0)
beak(coat, (0.42, -0.06, 0.86), 0.36, 0.14)
for s in (-1, 1):  # a very real moustache
    tube(coat, dark, [(0.52, -0.24, 0.72), (0.52 + s * 0.2, -0.3, 0.66), (0.52 + s * 0.36, -0.26, 0.78)], [0.08, 0.07, 0.02], 8)
flat_ring(coat, mat("#5b4a7a", 0.6), (0.02, 0, 1.28), 0.5, 0.09)
cylinder(coat, mat("#5b4a7a", 0.6), (0.02, 0, 1.28), 0.38, 0.36, 0.32)
flat_ring(coat, red, (0.02, 0, 1.37), 0.37, 0.05)
for side, y in (("L", -0.6), ("R", 0.6)):
    arm = empty(f"coat__wing{side}", coat, (-0.25, y, 0.25))
    tube(arm, tan, [(0, 0, 0), (0.1, y * 0.25, -0.35), (0.42, y * 0.3, -0.62)], [0.2, 0.19, 0.2], 12)
    ball(arm, cream, (0.5, y * 0.3, -0.68), (0.17, 0.12, 0.14), sub=2)
legs(coat, 0.05, -1.55, 0.3)

hen = empty("coat_hen")
fuse(hen, cream, [((-0.05, 0, -0.1), (0.8, 0.62, 0.64)), ((0.36, 0, 0.44), (0.44, 0.4, 0.44)), ((-0.72, 0, 0.24), (0.34, 0.24, 0.3))])
eyes(hen, (0.44, -0.38, 0.54), ((-0.18, 0.17), (0.17, 0.15)), frown=0)
beak(hen, (0.72, -0.06, 0.42), 0.32, 0.13)
comb(hen, 0.34, 0.92, 1)
wings(hen, -0.15, 0.58, 0, [(x * 0.8, z * 0.8) for x, z in FEATHERS], "#ecd2a0", 0.14)
legs(hen, 0, -0.62, 0.24)

# ---------------------------------------------------------------- pogo pete
pogo = empty("pogo")
fuse(pogo, mat("#4fc2a4", 0.7), [((-0.05, 0, 0.3), (0.76, 0.66, 0.7)), ((0.16, 0, 0.78), (0.58, 0.52, 0.48)), ((-0.72, 0, 0.42), (0.3, 0.2, 0.3))])
ball(pogo, mat("#d8fff0", 0.75), (0.26, -0.38, 0.22), (0.44, 0.32, 0.42))
eyes(pogo, (0.3, -0.48, 0.86), ((-0.24, 0.24), (0.22, 0.21)), iris="#e8323c", frown=0.14)
beak(pogo, (0.68, -0.06, 0.66), 0.4, 0.17)
ball(pogo, red, (0.1, 0, 1.12), (0.62, 0.56, 0.36))  # a crash helmet
flat_ring(pogo, cream, (0.1, 0, 1.06), 0.6, 0.07)
for y in (-0.3, 0, 0.3):
    ball(pogo, cream, (0.12, y, 1.42 - abs(y) * 0.5), (0.4, 0.07, 0.08), sub=2)
cylinder(pogo, metal("#ffcf3f"), (0.62, 0, -0.95), 0.07, 1.2, sides=10)
tube(pogo, metal("#ffcf3f"), [(0.62, -0.5, 0.22), (0.62, 0.5, 0.22)], [0.07, 0.07], 10)
tube(pogo, dark, [(0.62, -0.62, 0.22), (0.62, -0.36, 0.22)], [0.1, 0.1], 10)
slab(pogo, metal("#cfd3ea"), 0.5, 0.1, 0.8, (0.52, 0, -0.62))
coil = [(0.62 + math.cos(i / 8 * math.tau) * 0.17, math.sin(i / 8 * math.tau) * 0.17, -0.72 - i * 0.022) for i in range(33)]
tube(pogo, metal("#cfd3ea"), coil, [0.045] * 33, 6)
ball(pogo, dark, (0.62, 0, -1.5), (0.2, 0.2, 0.13))
for y in (-0.24, 0.24):
    tube(pogo, orange, [(0.05, y, -0.3), (0.2, y, -0.5), (0.5, y, -0.54)], [0.11, 0.09, 0.09], 8)
wings(pogo, -0.2, 0.62, 0.36, FEATHERS, "#36a488")

# ---------------------------------------------------------------- the telly
telly = empty("telly")
wood, wood2 = mat("#a5602f", 0.6), mat("#7a4320", 0.6)
slab(telly, wood, 2.1, 1.7, 1.0)
slab(telly, wood2, 1.44, 1.3, 0.2, (-0.22, -0.5, 0))
slab(telly, glow("#7fe8ff"), 1.24, 1.08, 0.2, (-0.22, -0.56, 0))
eyes(telly, (-0.2, -0.7, 0.16), ((-0.27, 0.25), (0.27, 0.25)), iris="#a02fd0", frown=0.12, brow_up=1.35)
tube(telly, dark, [(-0.6, -0.7, -0.26), (-0.4, -0.72, -0.36), (-0.02, -0.72, -0.36), (0.2, -0.7, -0.24)], [0.04, 0.06, 0.06, 0.04], 8)
for z, c in ((0.46, "#ffcf3f"), (0.06, "#ff5c77")):
    disc(telly, metal(c), 0.17, 0.2, (0.76, -0.56, z))
    slab(telly, dark, 0.05, 0.24, 0.08, (0.76, -0.68, z))
for z in (-0.28, -0.42, -0.56):
    slab(telly, wood2, 0.34, 0.06, 0.1, (0.76, -0.52, z))
for i, x in enumerate((-0.62, 0.62)):
    tube(telly, metal("#cfd3ea"), [(0, 0, 0.84), (x, 0, 1.56)], [0.05, 0.03], 8)
    ball(telly, red, (x, 0, 1.6), (0.12, 0.12, 0.12), sub=2)
ball(telly, dark, (0, 0, 0.86), (0.26, 0.24, 0.16), sub=2)
legs(telly, 0.3, -0.84, 0.3, 1.2)
legs(telly, -0.4, -0.84, 0.3, 1.2)
wings(telly, -0.1, 0.62, -0.05, [(x * 0.9 - 0.9, z * 0.9) for x, z in FEATHERS], "#ffd84a")

finish("mids.glb", full=["mother", "coat", "pogo", "telly"], icons=["mother", "coat", "pogo", "telly"])

# The holiday season: ~/Applications/Blender.app/Contents/MacOS/Blender -b -P assets/build_holiday.py [-- preview.png]
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from clay import *

RED, GREEN, GOLD, SNOW = "#e8323c", "#1f9d57", "#ffc02e", "#fffaf0"

santa_hat(empty("hat_santa"), 0, 0.08, 1.1)

# ---------------------------------------------------------------- treats, eaten like fruit
cane = empty("treat_cane")
hook = [(-0.34, -0.95), (-0.34, -0.55), (-0.34, -0.15), (-0.34, 0.25), (-0.26, 0.62), (0.02, 0.84), (0.32, 0.74), (0.46, 0.44)]
for i, (a, b) in enumerate(zip(hook, hook[1:])):
    tube(cane, mat(SNOW if i % 2 else RED, 0.25), [(a[0], 0, a[1]), (b[0], 0, b[1])], [0.2, 0.2], 12)

bauble = empty("treat_bauble")
ball(bauble, metal("#3f7bff", 0.15), (0, 0, -0.12), (0.8, 0.8, 0.8))
for z, r in ((-0.12, 0.8), (0.2, 0.74)):
    ring(bauble, metal(GOLD, 0.2), (0, 0, z), r, 0.07, rot=(math.pi / 2, 0, 0))
tube(bauble, metal(GOLD, 0.2), [(0, 0, 0.62), (0, 0, 0.84)], [0.2, 0.18], 12)
ring(bauble, metal(GOLD, 0.2), (0, 0, 0.96), 0.13, 0.04)

ginger = empty("treat_ginger")
fuse(ginger, mat("#c9793a", 0.7), [((0, 0, 0.5), (0.46, 0.2, 0.44)), ((0, 0, -0.12), (0.42, 0.2, 0.48)),
                                   ((-0.46, 0, 0.06), (0.36, 0.18, 0.18)), ((0.46, 0, 0.06), (0.36, 0.18, 0.18)),
                                   ((-0.24, 0, -0.68), (0.22, 0.18, 0.34)), ((0.24, 0, -0.68), (0.22, 0.18, 0.34))])
for x in (-0.16, 0.16):
    ball(ginger, mat("#2b1650", 0.3), (x, -0.22, 0.58), (0.07, 0.04, 0.09), sub=2)
tube(ginger, mat(SNOW), [(-0.18, -0.21, 0.36), (0, -0.23, 0.28), (0.18, -0.21, 0.36)], [0.04] * 3, 8)
for z, c in ((0.02, RED), (-0.26, GREEN)):
    ball(ginger, mat(c, 0.25), (0, -0.22, z), (0.09, 0.06, 0.09), sub=2)
for x, z in ((-0.62, 0.06), (0.62, 0.06), (-0.25, -0.78), (0.25, -0.78)):
    tube(ginger, mat(SNOW), [(x - (0 if abs(x) > 0.5 else 0.15), -0.19, z - (0.13 if abs(x) > 0.5 else 0)),
                             (x + (0 if abs(x) > 0.5 else 0.15), -0.19, z + (0.13 if abs(x) > 0.5 else 0))], [0.04] * 2, 8)

cookie = empty("treat_star")
points = [(z, x) for x, z in star(5, 0.56, 0.98)]
plate(cookie, mat("#f0b45a", 0.7), points, 0.34)
plate(cookie, mat(SNOW, 0.5), [(x * 0.74, z * 0.74) for x, z in points], 0.16, (0, -0.16, 0))
for i in range(7):
    a = i * 2.4
    ball(cookie, mat((RED, GREEN, "#3f7bff")[i % 3], 0.3), (math.cos(a) * 0.09 * i ** 0.75, -0.27, math.sin(a) * 0.09 * i ** 0.75), (0.07, 0.05, 0.07), sub=2)

pudding = empty("treat_pudding")
ball(pudding, mat("#5c2a22", 0.6), (0, 0, -0.14), (0.82, 0.8, 0.74), 0.05)
fuse(pudding, mat(SNOW, 0.3), [((0, 0, 0.36), (0.66, 0.66, 0.3)), ((-0.44, -0.4, 0.14), (0.17, 0.2, 0.28)),
                               ((0.02, -0.62, 0.06), (0.18, 0.16, 0.34)), ((0.5, -0.36, 0.16), (0.16, 0.2, 0.26))])
for x in (-0.24, 0.24):
    ball(pudding, mat(GREEN, 0.4), (x, -0.06, 0.7), (0.26, 0.08, 0.13), rot=(0, 0.35 if x < 0 else -0.35, 0), sub=2)
ball(pudding, mat(RED, 0.2), (0, -0.08, 0.76), (0.15, 0.15, 0.15), sub=2)

# ---------------------------------------------------------------- the daily present, and the sleigh
present = empty("present")
slab(present, mat(RED, 0.45), 1.6, 1.2, 1.4, (0, 0, -0.2))
slab(present, mat("#ff5a5f", 0.45), 1.76, 0.34, 1.56, (0, 0, 0.5))
slab(present, mat(GOLD, 0.3), 0.32, 1.24, 1.46, (0, 0, -0.2))
slab(present, mat(GOLD, 0.3), 0.34, 0.38, 1.62, (0, 0, 0.5))
for side in (-1, 1):
    ring(present, mat(GOLD, 0.3), (side * 0.32, -0.1, 0.9), 0.27, 0.1, squash=0.72)
ball(present, mat(GOLD, 0.3), (0, -0.12, 0.8), (0.17, 0.17, 0.15), sub=2)

sleigh = empty("sleigh")
plate(sleigh, mat(RED, 0.35), [(1.0, 0.62), (0.86, 0.1), (0.3, -0.06), (-0.4, 0.0), (-0.74, 0.5), (-1.12, 0.98), (-1.3, 0.86), (-1.24, 0.1), (-0.96, -0.52), (0.86, -0.52), (1.24, -0.14), (1.36, 0.42), (1.2, 0.7)], 1.3)
for y in (-0.68, 0.68):
    tube(sleigh, metal(GOLD, 0.2), [(-1.2, y, -0.92), (0.7, y, -0.92), (1.3, y, -0.8), (1.62, y, -0.42), (1.5, y, -0.12)], [0.08] * 5, 10)
    for x in (-0.7, 0.6):
        tube(sleigh, metal(GOLD, 0.2), [(x, y * 0.9, -0.5), (x, y, -0.92)], [0.07, 0.07], 8)
    tube(sleigh, metal(GOLD, 0.2), [(-1.2, y * 0.98, 0.94), (-0.8, y * 0.98, 0.54), (-0.42, y * 0.98, 0.03), (0.3, y * 0.98, -0.04), (0.86, y * 0.98, 0.14), (1.06, y * 0.98, 0.64)], [0.06] * 6, 8)
ball(sleigh, mat("#7a4a2a", 0.8), (-0.12, 0, 0.62), (0.72, 0.56, 0.72), 0.08)
ring(sleigh, mat(GOLD, 0.4), (-0.12, 0, 1.16), 0.3, 0.07, rot=(math.pi / 2, 0, 0))
fuse(sleigh, mat("#7a4a2a", 0.8), [((-0.12, 0, 1.3), (0.34, 0.3, 0.16))])
for x, z, c, k in ((0.6, 0.3, GREEN, 0.5), (0.36, 0.8, "#3f7bff", 0.4)):
    slab(sleigh, mat(c, 0.4), k, k, 0.5, (x, -0.2, z))
    slab(sleigh, mat(SNOW, 0.4), k * 0.24, k * 1.04, 0.54, (x, -0.2, z))

# ---------------------------------------------------------------- export
PREVIEW = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
roots = bake()
if not PREVIEW:
    export("holiday.glb")
cam = studio()
if PREVIEW:
    bpy.context.scene.render.film_transparent = False
    for i, o in enumerate(roots):
        o.location = ((i % 4) * 3.4, 0, -(i // 4) * 3.2)
    cam.data.ortho_scale = 13.8
    cam.location = (5.1, -30, -1.5)
    render(PREVIEW[0], 1400, 680)
else:
    for o in roots:
        o.location = (0, 0, 500)
    framed_icons(cam, ["present"])

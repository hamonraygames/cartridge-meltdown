# blender -b -P assets/build_silly.py  ->  assets/silly.glb and icons: the joke costumes and the food.
# Headgear stands on z=0. Things to hold have their grip at the middle and point to +x.
# Add "-- preview.png" to only render a contact sheet.
import os, sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from clay import *

white, cream, ink = mat("#fffdf6", 0.4), mat("#fff0d0", 0.7), mat("#2b1650", 0.4)
red, gold, brown, crust = mat("#e8323c", 0.45), metal("#ffc93a", 0.25), mat("#8a4a26", 0.6), mat("#d98a3a", 0.6)


# ---------------------------------------------------------------- headgear
def fedora(root):
    felt = mat("#3a3550", 0.8)
    ring(root, felt, (0, 0, 0.02), 0.78, 0.13, rot=(math.pi / 2, 0, 0))
    disc(root, felt, 0.8, 0.1).rotation_euler = (math.pi / 2, 0, 0)
    fuse(root, felt, [((-0.18, 0, 0.42), (0.42, 0.46, 0.4)), ((0.2, 0, 0.36), (0.36, 0.4, 0.34)), ((0, 0, 0.1), (0.6, 0.56, 0.2))])
    flat_ring(root, mat("#fffaf0", 0.6), (0, 0, 0.14), 0.58, 0.1)
    tube(root, red, [(-0.42, -0.42, 0.2), (-0.62, -0.5, 0.66)], [0.09, 0.02], 8)


def bun(root):
    grey = mat("#d5d3e6", 0.8)
    fuse(root, grey, [((0, 0, 0.02), (0.78, 0.66, 0.3)), ((-0.5, 0, -0.1), (0.32, 0.5, 0.3)), ((0.5, 0, -0.06), (0.3, 0.5, 0.26))])
    ball(root, grey, (0, 0, 0.5), (0.36, 0.34, 0.32), 0.03)
    for s in (-1, 1):
        tube(root, mat("#ff6fae", 0.3), [(-s * 0.5, 0, 0.28), (s * 0.5, 0, 0.78)], [0.04, 0.04], 8)
        ball(root, gold, (s * 0.52, 0, 0.8), (0.09, 0.09, 0.09), sub=2)


def helm(root):
    iron = metal("#aab6d6", 0.3)
    ball(root, iron, (0, 0, 0.12), (0.72, 0.66, 0.6))
    flat_ring(root, gold, (0, 0, 0.06), 0.72, 0.11)
    tube(root, gold, [(0, -0.66, 0.1), (0, -0.5, 0.5), (0, 0, 0.74)], [0.08, 0.08, 0.06], 8)
    for s in (-1, 1):
        ball(root, gold, (s * 0.7, 0, 0.26), (0.14, 0.2, 0.2), sub=2)
        tube(root, cream, [(s * 0.7, 0, 0.26), (s * 1.08, 0, 0.36), (s * 1.22, 0, 0.72), (s * 1.12, 0, 1.06)], [0.18, 0.17, 0.11, 0.03], 12)
    for x in (-0.44, 0.44):
        tube(root, mat("#ff9a3c", 0.8), [(x * 1.5, 0.1, 0), (x * 1.75, 0.05, -0.4), (x * 1.6, 0, -0.76)], [0.14, 0.13, 0.05], 10)


def wig(root):
    for s, c in ((-1, "#ff4fa0"), (1, "#38b6ff")):
        fuse(root, mat(c, 0.8), [((s * 0.62, 0, 0.1), (0.4, 0.4, 0.4)), ((s * 0.86, 0, -0.18), (0.3, 0.34, 0.3)), ((s * 0.42, 0, 0.42), (0.34, 0.34, 0.32))])
    tube(root, mat("#ffd23f", 0.5), [(0, 0, 0.1), (0, 0, 0.98)], [0.36, 0.05], 16)
    for z, c in ((0.3, "#ff4a5f"), (0.56, "#4fd06a")):
        flat_ring(root, mat(c, 0.5), (0, 0, z), 0.37 - z * 0.3, 0.05)
    ball(root, white, (0, 0, 1.02), (0.14, 0.14, 0.14), sub=2)


def lucky_hat(root):
    green = mat("#1f9d4d", 0.7)
    disc(root, green, 0.92, 0.12).rotation_euler = (math.pi / 2, 0, 0)
    tube(root, green, [(0, 0, 0.04), (0, 0, 0.92)], [0.54, 0.64], 20, caps=False)
    disc(root, green, 0.62, 0.1, (0, 0, 0.92)).rotation_euler = (math.pi / 2, 0, 0)
    flat_ring(root, ink, (0, 0, 0.2), 0.56, 0.1)
    ring(root, gold, (0, -0.64, 0.2), 0.16, 0.05)
    clover(root, 0.24, (0.42, -0.5, 0.56))


def ears(root):
    fur = mat("#8a5a34", 0.85)
    fuse(root, fur, [((0, 0, 0.02), (0.72, 0.62, 0.3)), ((0.06, 0, 0.3), (0.2, 0.2, 0.26)), ((-0.12, 0, 0.26), (0.18, 0.18, 0.2))])
    for s in (-1, 1):
        ball(root, fur, (s * 0.86, 0, -0.1), (0.38, 0.2, 0.4))
        ball(root, mat("#f0bf8a", 0.8), (s * 0.88, -0.14, -0.1), (0.25, 0.12, 0.27))


# ---------------------------------------------------------------- things to hold and throw
def violin_case(root):
    leather = mat("#4a2f2a", 0.5)
    outline = [(2.0, 0.24), (1.3, 0.26), (1.0, 0.42), (0.5, 0.36), (0.2, 0.5), (-0.3, 0.5), (-0.5, 0.2), (-0.5, -0.2), (-0.3, -0.5), (0.2, -0.5), (0.5, -0.36), (1.0, -0.42), (1.3, -0.26), (2.0, -0.24)][::-1]
    plate(root, leather, outline, 0.44)
    plate(root, mat("#6b4438", 0.5), [(x * 0.8 + 0.14, z * 0.72) for x, z in outline], 0.52)
    for x in (0.0, 1.2):
        slab(root, gold, 0.16, 0.14, 0.6, (x, 0, -0.3))
    ring(root, ink, (0.6, 0, 0.44), 0.2, 0.06)


def slipper(root):
    sole = [(1.3, 0.1), (1.0, 0.36), (0.4, 0.3), (-0.3, 0.32), (-0.6, 0.1), (-0.6, -0.1), (-0.3, -0.32), (0.4, -0.3), (1.0, -0.36), (1.3, -0.1)][::-1]
    plate(root, mat("#b0365f", 0.7), sole, 0.16).rotation_euler = (0.3, 0, 0)
    plate(root, mat("#ffc2d8", 0.8), [(x * 0.9 + 0.03, z * 0.8) for x, z in sole], 0.12, (0, -0.1, 0.07)).rotation_euler = (0.3, 0, 0)
    fuse(root, mat("#ff5c93", 0.8), [((0.82, -0.2, 0.2), (0.4, 0.3, 0.26)), ((0.5, -0.18, 0.16), (0.2, 0.3, 0.22))])
    ball(root, white, (0.72, -0.44, 0.42), (0.2, 0.2, 0.2), 0.05, sub=2)


def axe(root):
    tube(root, brown, [(-0.5, 0, 0), (1.5, 0, 0)], [0.09, 0.08], 10)
    plate(root, metal("#dfe6ff", 0.2), [(1.0, 0.1), (0.72, 0.78), (1.24, 0.92), (1.62, 0.72), (1.44, 0.1)], 0.18)
    plate(root, metal("#8790b5", 0.3), [(0.98, 0.12), (1.44, 0.12), (1.46, -0.2), (0.96, -0.2)], 0.26)


def pie(root):
    tube(root, metal("#cfd9ea", 0.3), [(0, 0.24, 0), (0, 0, 0)], [0.6, 0.8], 20, caps=False)
    disc(root, crust, 0.86, 0.18)
    fuse(root, white, [((math.cos(a) * 0.44, -0.16, math.sin(a) * 0.44), (0.3, 0.2, 0.3)) for a in (i / 7 * math.tau for i in range(7))] + [((0, -0.28, 0), (0.42, 0.26, 0.42))])
    ball(root, red, (0, -0.58, 0.04), (0.17, 0.17, 0.17), sub=2)


def clover(root, k=1.0, at=(0, 0, 0)):
    x, y, z = at
    leaf = mat("#4fd06a", 0.5)
    for i in range(4):
        a = math.pi / 4 + i / 4 * math.tau
        for turn in (-0.3, 0.3):
            ball(root, leaf, (x + math.cos(a + turn) * 0.5 * k, y - 0.02 * i, z + math.sin(a + turn) * 0.5 * k), (0.28 * k, 0.12 * k, 0.28 * k), sub=2)
        ball(root, leaf, (x + math.cos(a) * 0.26 * k, y, z + math.sin(a) * 0.26 * k), (0.2 * k, 0.1 * k, 0.2 * k), sub=2)
    tube(root, mat("#2f9a4a", 0.6), [(x, y + 0.04, z), (x + 0.1 * k, y + 0.04, z - 0.6 * k), (x - 0.1 * k, y + 0.04, z - 1.1 * k)], [0.07 * k] * 3, 8)


def banana(root):
    skin = mat("#ffd92e", 0.45)
    tube(root, skin, [(-0.86, 0, 0.36), (-0.5, 0, -0.06), (0, 0, -0.24), (0.5, 0, -0.06), (0.84, 0, 0.36)], [0.1, 0.26, 0.31, 0.26, 0.1], 10)
    tube(root, mat("#7a5a1a", 0.7), [(0.84, 0, 0.36), (0.96, 0, 0.62)], [0.09, 0.07], 8)
    ball(root, mat("#7a5a1a", 0.7), (-0.88, 0, 0.4), (0.09, 0.09, 0.09), sub=2)


def longship(root):
    wood, dark = mat("#b8743a", 0.7), mat("#7a4526", 0.7)
    plate(root, wood, [(1.5, 0.3), (-1.5, 0.3), (-1.3, -0.2), (-0.8, -0.44), (0.8, -0.44), (1.3, -0.2)], 0.9)
    plate(root, dark, [(1.54, 0.34), (-1.54, 0.34), (-1.5, 0.18), (1.5, 0.18)], 1.0)
    tube(root, wood, [(1.3, 0, 0), (1.72, 0, 0.5), (1.6, 0, 1.0), (1.86, 0, 1.2)], [0.26, 0.2, 0.17, 0.2], 12)
    beak(root, (1.9, 0, 1.2), 0.5, 0.17)
    ball(root, white, (1.86, -0.18, 1.3), (0.1, 0.06, 0.1), sub=2)
    ball(root, ink, (1.9, -0.23, 1.3), (0.05, 0.03, 0.05), sub=1)
    for i, z in enumerate((1.4, 1.52)):
        ball(root, red, (1.66 + i * 0.14, 0, z), (0.1, 0.07, 0.13), sub=2)
    tube(root, wood, [(-1.3, 0, 0), (-1.72, 0, 0.5), (-1.56, 0, 1.0), (-1.3, 0, 0.94)], [0.26, 0.17, 0.12, 0.05], 12)
    tube(root, dark, [(0, 0, 0.2), (0, 0, 2.0)], [0.08, 0.07], 8)
    for i in range(5):
        slab(root, red if i % 2 else white, 0.42, 1.1, 0.1, (-0.84 + i * 0.42, -0.06, 1.3))
    for i, c in enumerate(("#38b6ff", "#ffd23f", "#4fd06a", "#ff6fae")):
        disc(root, mat(c, 0.5), 0.24, 0.1, (-0.96 + i * 0.62, -0.54, 0.1))
        ball(root, gold, (-0.96 + i * 0.62, -0.6, 0.1), (0.08, 0.06, 0.08), sub=2)
    for x in (-0.7, 0.62):  # the crew
        ball(root, white, (x, -0.2, 0.5), (0.26, 0.22, 0.26))
        ball(root, metal("#aab6d6", 0.3), (x, -0.2, 0.68), (0.24, 0.22, 0.16))
        beak(root, (x + 0.2, -0.3, 0.5), 0.2, 0.09)
        ball(root, ink, (x + 0.1, -0.41, 0.58), (0.045, 0.03, 0.055), sub=1)


def piano(root):
    black = mat("#2a2140", 0.2)
    slab(root, black, 2.0, 1.5, 0.8, (0, 0.1, 0.16))
    slab(root, mat("#4a3a78", 0.2), 1.7, 0.56, 0.1, (0, -0.32, 0.54))
    slab(root, black, 2.16, 0.2, 1.3, (0, -0.1, -0.12))
    slab(root, white, 1.84, 0.12, 0.4, (0, -0.66, 0.02))
    for i in range(9):
        if i % 4 != 3:
            slab(root, ink, 0.09, 0.1, 0.26, (-0.78 + i * 0.195, -0.6, 0.1))
    for x in (-0.94, 0.94):
        tube(root, black, [(x, -0.6, -0.1), (x, -0.6, -0.86)], [0.1, 0.08], 10)
        ball(root, gold, (x, -0.6, -0.9), (0.11, 0.11, 0.11), sub=2)
    for s in (-1, 1):  # it did not ask for this either
        ball(root, white, (s * 0.26, -0.42, 0.6), (0.2, 0.1, 0.22), sub=2)
        ball(root, ink, (s * 0.26, -0.5, 0.52), (0.09, 0.05, 0.1), sub=2)


# ---------------------------------------------------------------- dinner
def drumstick(root):
    tube(root, white, [(-0.1, 0, -0.1), (-0.8, 0, -0.62)], [0.13, 0.11], 10)
    for dx, dz in ((-0.1, 0.06), (0.06, -0.12)):
        ball(root, white, (-0.82 + dx, 0, -0.64 + dz), (0.15, 0.14, 0.15), sub=2)
    fuse(root, crust, [((0.3, 0, 0.24), (0.58, 0.5, 0.54)), ((-0.1, 0, -0.06), (0.34, 0.32, 0.32))])
    ball(root, mat("#ffc27a", 0.3, 0.2), (0.24, -0.42, 0.46), (0.2, 0.08, 0.12), sub=2)


def roast(root):
    disc(root, mat("#dfe6ff", 0.25), 1.06, 0.12, (0, 0, -0.5)).rotation_euler = (math.pi / 2, 0, 0)
    fuse(root, crust, [((0, 0, -0.06), (0.74, 0.6, 0.46)), ((0.2, 0, 0.18), (0.44, 0.44, 0.36)), ((-0.5, -0.3, -0.12), (0.32, 0.24, 0.26))])
    for y in (-0.36, 0.36):
        tube(root, white, [(-0.6, y, 0.0), (-1.0, y, 0.34)], [0.1, 0.09], 8)
        ball(root, white, (-1.02, y, 0.38), (0.14, 0.12, 0.14), sub=2)
    for i in range(7):
        ball(root, mat("#4fd06a", 0.6), (math.cos(i * 0.9) * 0.86, math.sin(i * 0.9) * 0.8, -0.4), (0.2, 0.16, 0.12), sub=2)


def bucket(root):
    for i in range(8):
        a, b = i / 8 * math.tau, (i + 1) / 8 * math.tau
        plate(root, red if i % 2 else white, [(-0.21, -0.7), (0.21, -0.7), (0.27, 0.24), (-0.27, 0.24)], 0.1, (math.sin((a + b) / 2) * 0.56, -math.cos((a + b) / 2) * 0.56, 0)).rotation_euler = (0, 0, (a + b) / 2)
    fuse(root, crust, [((x, y, z), (0.32, 0.3, 0.28)) for x, y, z in ((-0.34, -0.2, 0.34), (0.3, -0.24, 0.32), (0, 0.1, 0.56), (0.02, -0.34, 0.42))])
    tube(root, white, [(0.3, 0, 0.5), (0.56, 0, 0.96)], [0.09, 0.09], 8)
    ball(root, white, (0.58, 0, 1.0), (0.14, 0.12, 0.13), sub=2)


def hotdog(root):
    for y, z in ((-0.26, -0.1), (0.26, 0.0)):
        ball(root, mat("#e8a85a", 0.7), (0, y, z), (0.98, 0.3, 0.36))
    tube(root, mat("#d9483a", 0.35), [(-1.0, 0, 0.2), (0, 0, 0.16), (1.0, 0, 0.2)], [0.22, 0.24, 0.22], 12)
    tube(root, mat("#ffd23f", 0.3), [(-0.8 + i * 0.2, -0.12 * (-1) ** i, 0.42) for i in range(9)], [0.06] * 9, 6)


MEALS = [drumstick, roast, bucket, hotdog]
HEADS = {"viking": (helm, axe), "don": (fedora, violin_case), "clown": (wig, pie), "lucky": (lucky_hat, clover), "grandma": (bun, slipper), "monkey": (ears, banana)}

for build in [*MEALS, longship, piano, *(b for pair in HEADS.values() for b in pair)]:
    build(empty({"clover": "clover4"}.get(build.__name__, build.__name__)))
for name, (head, held) in HEADS.items():  # both together, to catch
    root = empty(f"pow_{name}")
    for part, build, loc, turn, k in (("arms", held, (-0.5, -0.4, -0.6), -0.3, 0.72), ("head", head, (0, 0, 0.05), 0, 0.9)):
        holder = empty(f"pow_{name}__{part}", root, loc)
        holder.rotation_euler, holder.scale = (0, turn, 0), (k,) * 3
        build(holder)

# ---------------------------------------------------------------- export
roots = bake()
PREVIEW = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
if not PREVIEW:
    export("silly.glb")
cam = studio()
if PREVIEW:
    bpy.context.scene.render.film_transparent = False
    for i, o in enumerate(roots):
        o.location = ((i % 6) * 3.6, 0, -(i // 6) * 3.4)
    cam.data.ortho_scale, cam.location = 22, (9, -30, -5.4)
    render(PREVIEW[0], 1500, 1100)
else:
    for o in roots:
        o.location = (0, 0, 500)
    framed_icons(cam, [f"pow_{name}" for name in HEADS] + [m.__name__ for m in MEALS])

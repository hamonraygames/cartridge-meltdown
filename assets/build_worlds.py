# blender -b -P assets/build_worlds.py  ->  assets/worlds.glb and icons for the worlds that load after the title
# Add "-- preview.png name name ..." to only render a contact sheet of those models.
import ast, os

here = os.path.dirname(os.path.abspath(__file__))
# Only the helpers of build_models.py: importing it would run the whole build.
tools = ast.parse(open(os.path.join(here, "build_models.py")).read())
tools.body = [n for n in tools.body if isinstance(n, (ast.Import, ast.ImportFrom, ast.FunctionDef))
              or isinstance(n, ast.Assign) and getattr(n.targets[0], "id", "") in ("MATERIALS", "SPHERE")]
exec(compile(tools, "build_models.py", "exec"))
bpy.ops.wm.read_factory_settings(use_empty=True)


def eyes(root, loc, pair, lid=None, iris="#4a35b8", frown=0.1, brow_up=1.5):
    """Two blinking eyes, (dx, radius) each, with angry brows."""
    group = empty(f"{root.name}__eyes", root, loc)
    for i, (dx, r) in enumerate(pair):
        eye(group, (dx, 0.02, 0), r, lid=lid, iris=iris)
        if frown:
            brow(root, loc[0] + dx, loc[1] - r * 0.75, loc[2] + r * brow_up, r * 0.82, frown if i else -frown)


def wings(root, x, y, z, outline, color, thick=0.18):
    for side, sy in (("L", -y), ("R", y)):
        wing(f"{root.name}__wing{side}", root, (x, sy, z), outline, color, thick)


def cylinder(parent, material, loc, r, h, r2=None, sides=20, lump=0.0):
    x, y, z = loc
    return tube(parent, material, [(x, y, z), (x, y, z + h)], [r, r if r2 is None else r2], sides, lump, caps=False)


def flat_ring(parent, material, loc, r, thick):
    return ring(parent, material, loc, r, thick, rot=(math.pi / 2, 0, 0))


FEATHERS = [(0.28, 0.14), (-0.2, 0.34), (-0.8, 0.24), (-0.6, 0.02), (-0.86, -0.18), (-0.36, -0.32), (0.16, -0.2)]
cream, ink, white = mat("#ffe9c2"), mat("#2b1650", 0.4), mat("#fffdf6", 0.3)
brass, chrome = metal("#ffc93a", 0.25), metal("#cfd9ea", 0.2)

# ---------------------------------------------------------------- bath time
squeaky = empty("squeaky")
fuse(squeaky, mat("#ff6fae", 0.25), [((-0.1, 0, -0.3), (0.9, 0.68, 0.52)), ((0.3, 0, 0.36), (0.56, 0.52, 0.54)), ((-0.86, 0, 0.04), (0.3, 0.24, 0.26)),
                                     ((-1.08, 0, 0.26), (0.14, 0.14, 0.16))])
for z, r in ((0.14, 0.2), (0.0, 0.15)):  # flat bill
    ball(squeaky, mat("#ff9417", 0.3), (0.98, -0.06, z + 0.1), (0.36, 0.34, r * 0.55))
eyes(squeaky, (0.42, -0.5, 0.46), ((-0.19, 0.2), (0.22, 0.18)), lid="#e04a8c", iris="#1f7fd6")
ball(squeaky, mat("#3fb6e8", 0.3), (0.2, 0, 0.6), (0.58, 0.55, 0.42))  # bathing cap
flat_ring(squeaky, mat("#fffdf6", 0.3), (0.22, 0, 0.62), 0.54, 0.06)
for x, y, z in ((0.05, -0.42, 0.84), (0.4, -0.36, 0.86), (0.2, 0, 1.04)):
    for i in range(5):
        a = i / 5 * math.tau
        ball(squeaky, white, (x + math.cos(a) * 0.1, y - 0.03, z + math.sin(a) * 0.1), (0.07, 0.05, 0.07), sub=1)
    ball(squeaky, mat("#ffd23f"), (x, y - 0.07, z), (0.06, 0.05, 0.06), sub=1)
wings(squeaky, -0.2, 0.62, -0.2, [(0.3, 0.1), (-0.2, 0.26), (-0.74, 0.34), (-0.6, -0.02), (-0.2, -0.24), (0.2, -0.16)], "#ff8fc2")

soap = empty("soap")
plate(soap, mat("#9b6bff", 0.18), [(0.9, 0.5), (0.7, 0.62), (-0.7, 0.62), (-0.9, 0.5), (-0.9, -0.5), (-0.7, -0.62), (0.7, -0.62), (0.9, -0.5)], 0.9)
plate(soap, mat("#c3a4ff", 0.18), [(0.68, 0.42), (-0.68, 0.42), (-0.68, -0.42), (0.68, -0.42)], 0.2, (0, -0.42, 0))
eyes(soap, (0.14, -0.56, 0.1), ((-0.26, 0.22), (0.26, 0.2)), lid="#7a4ae0", iris="#ff4f9a", frown=0)
tube(soap, ink, [(-0.02, -0.56, -0.24), (0.16, -0.58, -0.3), (0.36, -0.56, -0.2)], [0.03, 0.045, 0.03], 8)
foam = mat("#ffffff", 0.35)
fuse(soap, foam, [((x, y, z), (r, r, r)) for x, y, z, r in ((-0.6, 0, 0.62, 0.3), (-0.2, -0.1, 0.74, 0.36), (0.26, 0, 0.68, 0.3), (0.6, 0, 0.58, 0.22), (-0.86, -0.1, 0.34, 0.22))], 0.06)
for x, z, r in ((-1.12, 0.62, 0.13), (-1.3, 0.2, 0.09), (0.86, 0.94, 0.11)):
    ball(soap, mat("#d9f6ff", 0.1), (x, -0.1, z), (r, r, r), sub=2)

puffin = empty("puffin")
fuse(puffin, mat("#26365f", 0.5), [((-0.12, 0, -0.2), (0.72, 0.6, 0.68)), ((0.26, 0, 0.4), (0.54, 0.5, 0.5)), ((-0.78, 0, -0.3), (0.3, 0.22, 0.2))])
ball(puffin, white, (0.12, -0.2, -0.22), (0.5, 0.46, 0.52))
ball(puffin, white, (0.42, -0.14, 0.4), (0.4, 0.4, 0.38))
for x, c, r in ((0.8, "#ffcf3f", 0.33), (0.98, "#ff7a2e", 0.3), (1.16, "#e8323c", 0.2)):  # striped beak
    ball(puffin, mat(c, 0.35), (x, -0.08, 0.28 - (x - 0.8) * 0.2), (0.2, 0.2, r))
eyes(puffin, (0.4, -0.54, 0.54), ((-0.18, 0.18), (0.2, 0.17)), iris="#1f8fd6", frown=0)
for dx in (-0.18, 0.2):  # diving mask
    ring(puffin, mat("#2fce6b", 0.3), (0.4 + dx, -0.56, 0.54), 0.23, 0.06)
tube(puffin, mat("#2fce6b", 0.3), [(-0.3, -0.42, 0.5), (0.0, -0.56, 0.54)], [0.07, 0.07], 8)
tube(puffin, mat("#ff4f4f", 0.3), [(0.7, -0.4, 0.02), (0.1, -0.62, 0.1), (-0.32, -0.5, 0.5), (-0.36, -0.46, 1.3)], [0.08] * 4, 10)
ball(puffin, mat("#ffd23f"), (-0.36, -0.46, 1.34), (0.12, 0.12, 0.12), sub=2)
legs(puffin, -0.1, -0.8, 0.28)
wings(puffin, -0.16, 0.6, -0.1, FEATHERS, "#33477c")

plunger = empty("plunger")
tube(plunger, mat("#e8423c", 0.35), [(0, 0, -0.95), (0, 0, -0.8), (0, 0, -0.35), (0, 0, 0.05), (0, 0, 0.2)], [0.98, 0.98, 0.86, 0.5, 0.24], 26, caps=False)
flat_ring(plunger, mat("#a81f2e", 0.35), (0, 0, -0.9), 0.95, 0.1)
cylinder(plunger, mat("#e0a860", 0.6), (0, 0, 0.15), 0.13, 1.2)
ball(plunger, mat("#c98a45", 0.6), (0, 0, 1.38), (0.17, 0.17, 0.14), sub=2)
eyes(plunger, (0.14, -0.82, -0.34), ((-0.27, 0.24), (0.27, 0.22)), lid="#b32a34", iris="#2fa84a", frown=0.12)
wings(plunger, -0.1, 0.62, 0.2, [(x * 0.8, z * 0.9 + 0.1) for x, z in FEATHERS], "#ffb84a", 0.14)

admiral = empty("admiral")
fuse(admiral, mat("#ffd02e", 0.22), [((-0.12, 0, -0.42), (1.05, 0.8, 0.62)), ((0.34, 0, 0.36), (0.66, 0.62, 0.62)), ((-1.0, 0, -0.08), (0.36, 0.3, 0.3)),
                                     ((-1.26, 0, 0.2), (0.16, 0.16, 0.2))], 0.06)
for z, r, c in ((0.3, 0.13, "#ff8a1f"), (0.12, 0.1, "#e06a10")):
    ball(admiral, mat(c, 0.3), (1.08, -0.08, z), (0.44, 0.42, r))
eyes(admiral, (0.5, -0.6, 0.52), ((-0.23, 0.22), (0.24, 0.2)), lid="#d9a010", iris="#2454c9", frown=0.14)
navy = mat("#24377f", 0.45)
plate(admiral, navy, [(-0.75, 0.78), (1.35, 0.78), (1.2, 1.0), (0.85, 1.34), (0.3, 1.56), (-0.25, 1.34), (-0.6, 1.0)], 0.62)  # two-cornered hat
tube(admiral, brass, [(-0.75, -0.34, 0.8), (-0.55, -0.34, 1.02), (-0.22, -0.34, 1.34), (0.3, -0.34, 1.56), (0.82, -0.34, 1.34), (1.16, -0.34, 1.02), (1.35, -0.34, 0.8)], [0.06] * 7, 8)
plate(admiral, brass, [(px * 0.2, pz * 0.2) for px, pz in star(5, 0.5)], 0.1, (0.3, -0.38, 1.12))
tube(admiral, mat("#e8323c", 0.5), [(-0.6, -0.5, -0.02), (0.0, -0.78, -0.3), (0.62, -0.66, -0.62)], [0.09] * 3, 8)  # sash
for x, z in ((0.02, -0.5), (0.26, -0.56)):
    disc(admiral, brass, 0.12, 0.08, (x, -0.8, z))
cylinder(admiral, chrome, (0.95, -0.2, -0.62), 0.13, 0.16)  # the valve
tube(admiral, chrome, [(0.8, -0.3, -0.5), (1.12, -0.34, -0.5)], [0.14, 0.11], 12, caps=False)
wings(admiral, -0.2, 0.74, -0.28, [(0.4, 0.12), (-0.2, 0.34), (-0.86, 0.44), (-0.7, 0.0), (-0.26, -0.3), (0.26, -0.2)], "#f0b010", 0.24)

# scenery, base at z=0
tub = empty("bathtub")
tube(tub, mat("#ffffff", 0.2), [(0, 0, 0.3), (0, 0, 0.45), (0, 0, 0.9), (0, 0, 1.3)], [0.7, 0.86, 1.02, 1.08], 28, caps=False)
for o in tub.children:
    o.scale = (1.7, 1, 1)
fuse(tub, mat("#f2fbff", 0.5), [((x, y, 1.34 + h), (r, r, r * 0.8)) for x, y, h, r in
     ((-1.3, 0, 0, 0.42), (-0.7, -0.3, 0.12, 0.5), (0, -0.2, 0.05, 0.46), (0.6, -0.3, 0.2, 0.52), (1.25, 0, 0, 0.44), (0.1, 0.3, 0.3, 0.5))], 0.09)
for x in (-1.0, 1.0):
    tube(tub, brass, [(x, -0.5, 0.42), (x * 1.16, -0.62, 0.2), (x * 1.1, -0.66, 0.05)], [0.16, 0.1, 0.14], 10)
tap = empty("faucet")
cylinder(tap, chrome, (0, 0, 0), 0.34, 1.9, 0.26)
tube(tap, chrome, [(0, 0, 1.8), (0.2, 0, 2.3), (0.8, 0, 2.4), (1.2, 0, 2.1), (1.25, 0, 1.7)], [0.26, 0.24, 0.22, 0.2, 0.24], 16)
for sx, c in ((-1, "#ff4f5e"), (1, "#3f8fff")):
    tube(tap, chrome, [(0, 0, 0.8), (sx * 0.66, 0, 0.8)], [0.13, 0.13], 10)
    for k in range(2):
        tube(tap, mat(c, 0.3), [(sx * 0.7, -0.3 * k, 0.8 - 0.32 * (1 - k)), (sx * 0.7, 0.3 * k, 0.8 + 0.32 * (1 - k))], [0.11, 0.11], 8)
fuse(tap, mat("#7fdcff", 0.1), [((1.25, 0, 1.3), (0.14, 0.14, 0.17)), ((1.25, 0, 1.46), (0.05, 0.05, 0.14))], 0.04)
bottle = empty("bottle")
tube(bottle, mat("#ff8a4a", 0.3), [(0, 0, 0), (0, 0, 0.1), (0, 0, 1.4), (0, 0, 1.75), (0, 0, 1.9)], [0.5, 0.58, 0.58, 0.4, 0.2], 22, caps=False)
cylinder(bottle, white, (0, 0, 1.86), 0.14, 0.3)
tube(bottle, white, [(-0.16, 0, 2.2), (0.42, 0, 2.2), (0.5, 0, 2.08)], [0.13, 0.1, 0.07], 10)
disc(bottle, white, 0.42, 0.12, (0, -0.54, 0.75))
fuse(bottle, mat("#ff5c9a", 0.4), [((-0.04, -0.62, 0.68), (0.2, 0.05, 0.13)), ((0.12, -0.62, 0.86), (0.12, 0.05, 0.12))], 0.03)
boat = empty("toy_boat")
plate(boat, mat("#e8423c", 0.35), [(-1.0, 0.7), (1.15, 0.78), (0.8, 0.2), (0.6, 0.1), (-0.7, 0.1), (-0.85, 0.2)], 0.7)
slab(boat, white, 1.7, 0.12, 0.74, (0.02, 0, 0.6))
cylinder(boat, mat("#c98a45", 0.6), (0.05, 0, 0.7), 0.06, 1.7)
plate(boat, white, [(0.0, 0.9), (0.0, 2.3), (-0.9, 0.95)], 0.08)
plate(boat, mat("#ffd23f", 0.5), [(0.12, 0.9), (0.12, 2.0), (0.85, 0.95)], 0.08)
rolls = empty("loo_rolls")
for x, z in ((-0.56, 0), (0.56, 0), (0, 0.78)):
    disc(rolls, mat("#ffffff", 0.9), 0.54, 0.9, (x, 0, z + 0.54))
    ring(rolls, mat("#dfe6f5", 0.9), (x, -0.45, z + 0.54), 0.36, 0.02)
    disc(rolls, mat("#b98a5e", 0.8), 0.2, 0.94, (x, 0, z + 0.54))
plate(rolls, mat("#ffffff", 0.9), [(0.44, 1.32), (0.54, 1.32), (0.62, 0.5), (0.52, 0.46)], 0.8)
mug = empty("brush_mug")
tube(mug, mat("#35c4b4", 0.3), [(0, 0, 0), (0, 0, 0.08), (0, 0, 1.1)], [0.5, 0.56, 0.6], 22, caps=False)
for a, c in ((-0.35, "#ff5c9a"), (0.3, "#8a5cff")):
    tube(mug, mat(c, 0.3), [(a * 0.6, 0, 0.6), (a * 1.6, 0, 2.3)], [0.08, 0.08], 8)
    slab(mug, white, 0.24, 0.46, 0.2, (a * 1.6 + 0.12, 0, 2.2)).rotation_euler = (0, a * 0.55, 0)
shower = empty("shower")
tube(shower, chrome, [(0, 0, 5), (0, 0, 0.9), (0, 0, 0.6)], [0.1, 0.1, 0.16], 10, caps=False)
tube(shower, chrome, [(0, 0, 0.62), (0, 0, 0.2), (0, 0, 0.05)], [0.16, 0.9, 0.94], 26, caps=False)
for i in range(9):
    a = i * 2.4
    r = 0.2 + i * 0.07
    tube(shower, mat("#7fdcff", 0.1), [(math.cos(a) * r, math.sin(a) * r, -0.1 - (i % 3) * 0.4), (math.cos(a) * r, math.sin(a) * r, -0.45 - (i % 3) * 0.4)], [0.02, 0.05], 6)

BATH = "squeaky soap puffin plunger admiral toy_boat"

# ---------------------------------------------------------------- the spooky roost
boo = empty("boo_hen")
sheet = mat("#f4f1ff", 0.75)
profile = [(1.02 - 1.62 * k / 9, 0.72 * math.sin(math.pi / 2 * min(1, (k + 0.25) / 4.2)) + max(0, k - 4) * 0.05) for k in range(10)]
tube(boo, sheet, [(0, 0, z) for z, _ in profile], [r for _, r in profile], 28, lump=0.05, caps=False)
for i in range(11):  # ragged hem
    a = i / 11 * math.tau
    x, y = math.cos(a) * 0.86, math.sin(a) * 0.86
    tube(boo, sheet, [(x, y, -0.48), (x * 1.06, y * 1.06, -0.72 - (i % 2) * 0.16)], [0.25, 0.1], 10)
for dx in (-0.22, 0.26):
    ball(boo, mat("#4a3a7a", 0.8), (0.2 + dx, -0.62, 0.46), (0.27, 0.12, 0.3))
eyes(boo, (0.2, -0.7, 0.46), ((-0.22, 0.19), (0.26, 0.18)), iris="#7a3fe0", frown=0.09)
tube(boo, mat("#ff9a2e", 0.45), [(0.5, -0.3, 0.2), (1.16, -0.3, 0.06)], [0.22, 0.03], 12)
for x, h in ((-0.06, 1.18), (0.14, 1.3), (0.34, 1.18)):  # the comb sticks out of the sheet
    tube(boo, mat("#e8323c", 0.5), [(0.12, 0, 0.9), (x, 0, h)], [0.08, 0.12], 8)
plate(boo, mat("#c9b8ff", 0.8), [(-0.16, -0.16), (0.16, -0.16), (0.16, 0.16), (-0.16, 0.16)], 0.08, (0.3, -0.84, -0.22)).rotation_euler = (0, 0.2, 0.2)
legs(boo, 0.0, -0.8, 0.26)
wings(boo, -0.3, 0.72, 0.0, [(0.26, 0.16), (-0.3, 0.3), (-0.86, 0.36), (-0.74, 0.08), (-0.9, -0.12), (-0.3, -0.24), (0.16, -0.16)], "#dcd6ff", 0.16)

bone, socket = mat("#fff3d6", 0.45), mat("#2b1650", 0.6)
bones = empty("bones")
fuse(bones, bone, [((0.32, 0, 0.52), (0.52, 0.44, 0.46)), ((0.62, 0, 0.4), (0.3, 0.3, 0.22))], 0.05)
for dx in (-0.1, 0.34):
    ball(bones, socket, (0.3 + dx, -0.38, 0.58), (0.17, 0.12, 0.2))
    ball(bones, glow("#7dff6a"), (0.33 + dx, -0.5, 0.58), (0.075, 0.04, 0.085), sub=2)
tube(bones, mat("#ffb12e", 0.45), [(0.78, -0.06, 0.4), (1.3, -0.06, 0.26)], [0.22, 0.03], 12)
tube(bones, bone, [(0.2, 0, 0.2), (-0.05, 0, -0.1), (-0.4, 0, -0.34), (-0.86, 0, -0.2), (-1.16, 0, 0.12)], [0.1, 0.1, 0.1, 0.08, 0.05], 8)
for x, z, r in ((0.1, -0.1, 0.36), (-0.16, -0.28, 0.4), (-0.42, -0.38, 0.34)):  # ribs
    ring(bones, bone, (x, 0, z), r, 0.075, rot=(0, -0.5, 0.95), squash=1.15)
for y in (-0.24, 0.24):
    tube(bones, bone, [(-0.3, y, -0.6), (-0.2, y, -0.86), (-0.3, y, -1.08)], [0.07, 0.1, 0.07], 8)
    for dx in (0.26, -0.18):
        tube(bones, bone, [(-0.3, y, -1.08), (-0.3 + dx, y, -1.12)], [0.07, 0.04], 6)
for side, y in (("L", -0.4), ("R", 0.4)):
    w = empty(f"bones__wing{side}", bones, (-0.1, y, 0.0))
    tube(w, bone, [(0, 0, 0), (-0.4, 0, 0.34), (-0.86, 0, 0.5)], [0.08, 0.09, 0.06], 8)
    for x, z in ((-0.4, 0.3), (-0.62, 0.38), (-0.84, 0.46)):
        tube(w, bone, [(x, 0, z), (x - 0.1, 0, z - 0.42)], [0.055, 0.03], 6)

heap = empty("bone_heap")  # what is left of it for a moment
for i, (x, z, a) in enumerate(((-0.6, -0.8, 0.2), (0.1, -0.86, -0.15), (0.6, -0.78, 0.5), (-0.2, -0.6, 1.0), (0.34, -0.56, -0.7))):
    dx, dz = math.cos(a) * 0.36, math.sin(a) * 0.36
    tube(heap, bone, [(x - dx, -0.1 * i, z - dz), (x + dx, -0.1 * i, z + dz)], [0.1, 0.1], 8)
fuse(heap, bone, [((0, -0.2, -0.24), (0.5, 0.44, 0.42)), ((0.3, -0.2, -0.36), (0.3, 0.3, 0.22))], 0.05)
for dx in (-0.1, 0.3):
    ball(heap, socket, (dx, -0.58, -0.2), (0.16, 0.12, 0.18))
    ball(heap, glow("#7dff6a"), (dx + 0.02, -0.7, -0.2), (0.07, 0.04, 0.07), sub=2)
tube(heap, mat("#ffb12e", 0.45), [(0.48, -0.26, -0.36), (0.96, -0.26, -0.5)], [0.2, 0.03], 12)

spider = empty("spider")
ball(spider, mat("#6a35c9", 0.4), (-0.12, 0, 0.1), (0.74, 0.7, 0.7), 0.03)
ball(spider, mat("#8a55ee", 0.4), (0.22, -0.3, -0.22), (0.46, 0.42, 0.42))
for z, r in ((0.34, 0.6), (0.08, 0.7)):
    flat_ring(spider, mat("#ffb12e", 0.4), (-0.12, 0, z), r, 0.055)
eyes(spider, (0.3, -0.68, -0.16), ((-0.2, 0.2), (0.2, 0.2)), lid="#5a2ab0", iris="#e8323c", frown=0.08)
for dx in (-0.12, 0.12):
    ball(spider, white, (0.3 + dx, -0.7, -0.44), (0.05, 0.05, 0.1), sub=2)
for side in (-1, 1):
    for i, (reach, top) in enumerate(((1.25, 0.72), (1.42, 0.4), (1.34, 0.04), (1.05, -0.24))):
        tube(spider, mat("#3a1a78", 0.45), [(side * 0.4, 0, 0.0), (side * reach * 0.76, -0.1, top + 0.18), (side * reach, -0.14, top - 0.62)], [0.09, 0.08, 0.03], 8)
cylinder(spider, mat("#2b1a4a", 0.4), (-0.12, 0, 0.72), 0.44, 0.06)
cylinder(spider, mat("#2b1a4a", 0.4), (-0.12, 0, 0.76), 0.26, 0.42, 0.3)
cylinder(spider, mat("#ff4f86", 0.4), (-0.12, 0, 0.79), 0.29, 0.12)

pot = empty("cauldron")
iron = mat("#3a3f5c", 0.35)
tube(pot, iron, [(0, 0, -0.86 + 1.3 * k / 8) for k in range(9)], [0.98 * math.sin(math.pi * (0.16 + 0.62 * k / 8)) for k in range(9)], 26, caps=False)
flat_ring(pot, mat("#565d85", 0.35), (0, 0, 0.44), 0.7, 0.13)
fuse(pot, mat("#7dff4a", 0.15, 0.25), [((x, y, 0.5 + h), (r, r, r * 0.8)) for x, y, h, r in ((-0.36, 0, 0, 0.28), (0.06, -0.1, 0.08, 0.32), (0.4, 0, 0.0, 0.26), (-0.12, 0, 0.3, 0.16))], 0.05)
for x, z, r in ((0.3, 1.0, 0.1), (-0.3, 1.16, 0.07)):
    ball(pot, mat("#a6ff7a", 0.1, 0.2), (x, 0, z), (r, r, r), sub=2)
eyes(pot, (0.14, -0.84, -0.04), ((-0.27, 0.23), (0.27, 0.21)), lid="#2c3048", iris="#3fbf4a", frown=0.1)
half = [(0.14 + 0.36 * math.cos(a), -0.38 + 0.22 * math.sin(a)) for a in (math.pi + i / 10 * math.pi for i in range(11))]
plate(pot, mat("#7dff4a", 0.3, 0.3), half, 0.1, (0, -0.86, 0))
for x in (-0.55, 0.55):
    tube(pot, iron, [(x, 0, -0.66), (x * 1.25, 0, -1.08)], [0.15, 0.09], 8)

bat = empty("bat")
ball(bat, mat("#ff5a8a", 0.55), (0, 0, 0), (0.62, 0.56, 0.6), 0.03)
for x in (-0.26, 0.3):
    tube(bat, mat("#ff5a8a", 0.55), [(x, 0, 0.4), (x * 1.3, 0, 0.92)], [0.2, 0.02], 10)
eyes(bat, (0.12, -0.52, 0.08), ((-0.21, 0.21), (0.21, 0.2)), lid="#d13a68", iris="#ffb12e", frown=0)
for dx in (-0.1, 0.12):
    tube(bat, white, [(0.14 + dx, -0.54, -0.2), (0.14 + dx, -0.56, -0.38)], [0.06, 0.01], 6, caps=False)
for side, sx in (("L", -1), ("R", 1)):
    w = empty(f"bat__wing{side}", bat, (sx * 0.45, 0.1, 0.05))
    plate(w, mat("#8a2a5c", 0.6), [(sx * x, z) for x, z in ((0, -0.2), (0.1, 0.36), (0.6, 0.66), (1.1, 0.4), (0.98, -0.06), (0.74, 0.12), (0.56, -0.24), (0.34, -0.02))][::sx], 0.1)

hoo = empty("hoo_door")
wood, plank, stone = mat("#8a4f2c", 0.7), mat("#a5652f", 0.7), mat("#7d86b0", 0.8)
arch_line = [(-0.9, -1.25), (0.9, -1.25), (0.9, 0.35)] + [(0.9 * math.cos(a), 0.35 + 0.95 * math.sin(a)) for a in (i / 12 * math.pi for i in range(1, 12))] + [(-0.9, 0.35)]
plate(hoo, wood, arch_line, 0.5)
for i, x in enumerate((-0.66, -0.22, 0.22, 0.66)):
    slab(hoo, plank, 0.38, 1.5 + (0.44 if abs(x) < 0.5 else 0.1), 0.12, (x, -0.27, -0.4 + (0.22 if abs(x) < 0.5 else 0.05)))
for i in range(13):  # stones around the frame
    a = i / 12 * math.pi
    ball(hoo, stone, (1.08 * math.cos(a), 0, 0.38 + 1.12 * math.sin(a)), (0.19, 0.36, 0.17), 0.05)
for side in (-1, 1):
    for z in (0.02, -0.38, -0.78, -1.16):
        ball(hoo, stone, (side * 1.08, 0, z), (0.2, 0.36, 0.2), 0.05)
    tube(hoo, plank, [(side * 0.62, -0.1, 1.2), (side * 0.86, -0.1, 1.74)], [0.24, 0.03], 10)  # ear tufts
    ring(hoo, brass, (side * 0.4, -0.42, 0.42), 0.4, 0.08)
    disc(hoo, mat("#ffdf8a", 0.4), 0.38, 0.1, (side * 0.4, -0.38, 0.42))
eyes(hoo, (0, -0.52, 0.42), ((-0.4, 0.28), (0.4, 0.28)), lid="#c98a2a", iris="#e8741e", frown=0.15, brow_up=1.75)
tube(hoo, brass, [(0, -0.5, 0.22), (0, -0.78, 0.0), (0, -0.62, -0.22)], [0.2, 0.17, 0.05], 12)  # beak holds the knocker
for z in (-0.72, -1.06):
    slab(hoo, mat("#3a3f5c", 0.4), 1.5, 0.12, 0.1, (0, -0.36, z))
knocker = empty("hoo_door__head", hoo, (0, -0.72, -0.12))
ring(knocker, brass, (0, 0, -0.36), 0.34, 0.09)
ball(knocker, brass, (0, -0.02, -0.72), (0.16, 0.14, 0.15), sub=2)
wings(hoo, -0.95, 0.12, -0.1, [(0.1, 0.36), (-0.4, 0.62), (-0.95, 0.5), (-0.74, 0.18), (-0.96, -0.1), (-0.66, -0.24), (-0.76, -0.52), (-0.2, -0.4), (0.1, -0.2)], "#b5743a", 0.2)

# scenery
castle = empty("castle")
far = mat("#4a4f86", 0.85)
for x, w, h in ((-0.95, 0.62, 2.0), (0, 1.3, 1.5), (0.95, 0.56, 2.5), (0.28, 0.4, 2.9)):
    cylinder(castle, far, (x, 0, 0), w / 2 * 1.08, h, w / 2, 14)
    tube(castle, mat("#7a3f8a", 0.8), [(x, 0, h - 0.03), (x, 0, h + w * 1.15)], [w * 0.66, 0.02], 14, caps=False)
    for i in range(int(h / 0.6)):
        slab(castle, glow("#ffd37a"), 0.12, 0.2, 0.06, (x + (-0.08 if i % 2 else 0.08) * w, -w / 2 * 1.02, 0.5 + i * 0.55))
grave = empty("grave")
plate(grave, mat("#8f97bd", 0.85), [(-0.5, 0), (0.5, 0), (0.5, 0.9)] + [(0.5 * math.cos(a), 0.9 + 0.42 * math.sin(a)) for a in (i / 8 * math.pi for i in range(1, 8))] + [(-0.5, 0.9)], 0.3)
fuse(grave, mat("#6a72a0", 0.8), [((0, -0.17, 0.82), (0.17, 0.05, 0.23))], 0.04)  # an egg, rest in pieces
tube(grave, mat("#e9ecff", 0.7), [(-0.17, -0.23, 0.84), (-0.06, -0.24, 0.78), (0.03, -0.24, 0.87), (0.17, -0.23, 0.8)], [0.02] * 4, 6)
ball(grave, mat("#4f8f5a", 0.9), (0, -0.2, 0.02), (0.74, 0.5, 0.13), 0.04)
tree = empty("dead_tree")
bark = mat("#574372", 0.85)
tube(tree, bark, [(0, 0, 0), (0.06, 0, 0.7), (-0.1, 0, 1.4), (0.1, 0, 2.1)], [0.3, 0.2, 0.17, 0.1], 12, lump=0.06)
for pts in ([(-0.06, 0, 1.2), (-0.6, 0, 1.6), (-0.76, 0, 2.2), (-1.1, 0, 2.4)], [(0, 0, 1.6), (0.6, 0, 1.9), (0.8, 0, 2.5)], [(0.6, 0, 1.9), (1.1, 0, 1.96), (1.3, 0, 1.7)],
            [(0.1, 0, 2.1), (-0.1, 0, 2.6), (0.1, 0, 3.0)], [(-0.7, 0, 1.95), (-0.45, 0, 2.5)]):
    tube(tree, bark, pts, [0.12 - 0.1 * i / (len(pts) - 1) for i in range(len(pts))], 8)
ball(tree, mat("#2b1650"), (0.0, -0.2, 1.0), (0.13, 0.08, 0.18), sub=2)
pump = empty("pumpkin")
fuse(pump, mat("#ff8a2a", 0.5), [((math.cos(a) * 0.4, math.sin(a) * 0.36, 0.46), (0.38, 0.38, 0.46)) for a in (i / 7 * math.tau for i in range(7))], 0.06)
tube(pump, mat("#4f8f3a"), [(0, 0, 0.86), (0.04, 0, 1.1), (0.2, 0, 1.2)], [0.1, 0.08, 0.06], 8)
for x in (-0.28, 0.28):
    plate(pump, glow("#ffe14a"), [(-0.13, -0.1), (0.13, -0.1), (0, 0.13)], 0.1, (x, -0.72, 0.6))
plate(pump, glow("#ffe14a"), [(-0.4, 0.36), (-0.2, 0.28), (-0.1, 0.36), (0.02, 0.27), (0.14, 0.36), (0.24, 0.28), (0.4, 0.36), (0.2, 0.14), (-0.2, 0.14)], 0.1, (0, -0.72, 0))
chandelier = empty("chandelier")
tube(chandelier, mat("#8a7f3f", 0.4), [(0, 0, 0.3), (0, 0, 6)], [0.04, 0.04], 6, caps=False)
flat_ring(chandelier, brass, (0, 0, 0.3), 0.9, 0.09)
for i in range(6):
    a = i / 6 * math.tau
    x, y = math.cos(a) * 0.9, math.sin(a) * 0.9
    tube(chandelier, brass, [(x, y, 0.3), (0, 0, 1.0)], [0.035, 0.035], 6)
    cylinder(chandelier, white, (x, y, 0.36), 0.09, 0.32, sides=8)
    ball(chandelier, glow("#ffb84a"), (x, y, 0.82), (0.08, 0.08, 0.15), sub=2)
gate = empty("fence")
for i in range(6):
    x = -1.25 + i * 0.5
    tube(gate, mat("#3a3f66", 0.5), [(x, 0, 0), (x, 0, 1.2 + (i % 2) * 0.2), (x, 0, 1.5 + (i % 2) * 0.2)], [0.06, 0.06, 0.005], 6)
for z in (0.35, 1.05):
    tube(gate, mat("#3a3f66", 0.5), [(-1.4, 0, z), (1.4, 0, z)], [0.05, 0.05], 6)
crow = empty("ghost_lamp")  # a little ghost out for a walk
fuse(crow, mat("#bff5e0", 0.5, 0.35), [((0, 0, 0.8), (0.42, 0.36, 0.46)), ((-0.1, 0, 0.4), (0.38, 0.3, 0.36)), ((-0.36, 0, 0.08), (0.2, 0.18, 0.18)), ((-0.62, 0, -0.04), (0.1, 0.1, 0.1))], 0.05)
for dx in (-0.04, 0.24):
    ball(crow, mat("#2b1650"), (dx, -0.36, 0.86), (0.07, 0.05, 0.11), sub=2)
tube(crow, brass, [(0.3, -0.1, 0.56), (0.72, -0.1, 0.62), (0.72, -0.1, 0.44)], [0.04] * 3, 6)
ball(crow, glow("#ffd37a"), (0.72, -0.1, 0.26), (0.15, 0.15, 0.19), sub=2)

ROOST = "boo_hen bones spider cauldron hoo_door pumpkin"

# ---------------------------------------------------------------- the valley of the wings
linen, linen2, gold, lapis, sand = mat("#f3e4c0", 0.8), mat("#d9c391", 0.85), mat("#ffc23a", 0.3), mat("#2a63d6", 0.4), mat("#e2b06a", 0.85)

ibis = empty("mummy_ibis")
ball(ibis, linen, (-0.12, 0, -0.1), (0.82, 0.64, 0.66), 0.03)
ball(ibis, linen, (0.4, 0, 0.62), (0.44, 0.4, 0.42), 0.02)
tube(ibis, linen, [(0.18, 0, 0.1), (0.36, 0, 0.5)], [0.36, 0.3], 12)
for z, r, x in ((0.18, 0.72, -0.1), (-0.12, 0.83, -0.12), (-0.42, 0.68, -0.14)):  # bandages
    ring(ibis, linen2, (x, 0, z), r, 0.05, rot=(math.pi / 2 + 0.1, 0.14 * (1 if z > 0 else -1), 0), squash=0.8)
flat_ring(ibis, linen2, (0.4, 0, 0.84), 0.36, 0.05)
tube(ibis, mat("#3a4a6a", 0.45), [(0.7, -0.06, 0.6), (1.05, -0.08, 0.56), (1.36, -0.08, 0.3), (1.46, -0.08, -0.02)], [0.15, 0.12, 0.08, 0.02], 10)
eyes(ibis, (0.5, -0.36, 0.68), ((-0.18, 0.19), (0.18, 0.18)), lid="#d9c391", iris="#1fa8a0", frown=0.08)
tube(ibis, linen, [(-0.72, 0, 0.1), (-1.1, 0, 0.3), (-1.3, 0, 0.12), (-1.55, 0, 0.26)], [0.1, 0.09, 0.08, 0.05], 8)  # a loose end
legs(ibis, -0.1, -0.68, 0.24)
wings(ibis, -0.2, 0.6, 0.05, [(0.3, 0.16), (-0.24, 0.3), (-0.86, 0.32), (-0.7, 0.08), (-0.84, -0.14), (-0.24, -0.26), (0.2, -0.16)], "#fff3d6", 0.14)

scarab = empty("scarab")
ball(scarab, sand, (0.3, 0, -0.1), (0.86, 0.8, 0.86), 0.09)
ball(scarab, mat("#12a39a", 0.25), (-0.5, -0.3, 0.42), (0.6, 0.52, 0.5))
ball(scarab, mat("#0c7f86", 0.25), (-0.06, -0.42, 0.66), (0.36, 0.38, 0.34))
tube(scarab, mat("#0a5f6a", 0.4), [(-1.0, -0.72, 0.5), (-0.6, -0.86, 0.56), (-0.2, -0.76, 0.72)], [0.03, 0.035, 0.03], 6)
eyes(scarab, (0.06, -0.76, 0.76), ((-0.15, 0.16), (0.17, 0.16)), lid="#0c7f86", iris="#e8741e", frown=0.06)
for x, z in ((-0.7, 0.1), (-0.36, 0.08), (0.0, 0.3)):
    tube(scarab, mat("#0a5f6a", 0.4), [(x, -0.56, z), (x + 0.12, -0.84, z - 0.24), (x + 0.36, -0.86, z - 0.38)], [0.08, 0.07, 0.03], 6)
for s_ in (-1, 1):
    tube(scarab, gold, [(0.16, -0.42 + s_ * 0.16, 0.9), (0.4, -0.42 + s_ * 0.2, 1.16)], [0.05, 0.08], 6)

snake = empty("cobra")
hood = [(0, 0.86), (0.4, 0.74), (0.66, 0.3), (0.62, -0.2), (0.3, -0.72), (-0.3, -0.72), (-0.62, -0.2), (-0.66, 0.3), (-0.4, 0.74)]
plate(snake, mat("#2f9e5a", 0.4), hood[::-1], 0.3, (-0.1, 0.1, 0))
plate(snake, mat("#ffd25a", 0.5), [(x * 0.7, z * 0.8) for x, z in hood[::-1]], 0.1, (-0.1, -0.1, -0.06))
tube(snake, mat("#37b567", 0.4), [(0, 0, 0.3), (-0.06, 0, -0.6), (0, 0, -1.3)], [0.4, 0.34, 0.36], 14)
neck = empty("cobra_neck")
tube(neck, mat("#37b567", 0.4), [(0, 0, -1.2), (0.12, 0, -3), (-0.12, 0, -6), (0.1, 0, -9), (0, 0, -13)], [0.36, 0.38, 0.4, 0.42, 0.44], 14)
for i in range(16):
    cylinder(neck, mat("#ffd25a", 0.5), (0, 0, -1.5 - i * 0.72), 0.45, 0.16, sides=14)
fuse(snake, mat("#37b567", 0.4), [((0.08, -0.12, 0.5), (0.5, 0.44, 0.4)), ((0.44, -0.16, 0.36), (0.38, 0.34, 0.25))], 0.05)
eyes(snake, (0.22, -0.52, 0.64), ((-0.19, 0.2), (0.19, 0.18)), lid="#2f9e5a", iris="#d43a2a", frown=0.09)
for dy in (-0.09, 0.09):
    tube(snake, mat("#ff4f6a", 0.4), [(0.74, -0.18, 0.28), (1.02, -0.2, 0.24), (1.2, -0.2 + dy, 0.24 + dy)], [0.05, 0.04, 0.015], 6)

sphinx = empty("sphinx")
fuse(sphinx, sand, [((-0.5, 0, -0.42), (0.7, 0.52, 0.5)), ((0.12, 0, -0.3), (0.52, 0.5, 0.56))], 0.05)
for y in (-0.32, 0.32):
    tube(sphinx, sand, [(0.1, y, -0.76), (1.16, y, -0.8)], [0.2, 0.19], 10)
tube(sphinx, sand, [(-1.1, 0, -0.4), (-1.42, 0, 0.0), (-1.2, 0, 0.36)], [0.1, 0.08, 0.13], 8)
slab(sphinx, mat("#c98f4a", 0.8), 2.6, 0.2, 1.2, (-0.06, 0, -1.06))
ball(sphinx, lapis, (0.2, 0.04, 0.42), (0.66, 0.6, 0.62))
for side in (-1, 1):  # the headcloth hangs down both sides
    plate(sphinx, lapis, [(-0.2, 0.5), (0.2, 0.5), (0.3, -0.42), (-0.3, -0.42)], 0.2, (0.2 + side * 0.52, -0.22, 0.05))
    slab(sphinx, gold, 0.5, 0.09, 0.24, (0.2 + side * 0.54, -0.22, -0.12))
    slab(sphinx, gold, 0.46, 0.09, 0.24, (0.2 + side * 0.53, -0.22, 0.14))
ball(sphinx, sand, (0.28, -0.24, 0.4), (0.5, 0.46, 0.5), 0.03)
slab(sphinx, gold, 0.86, 0.14, 0.2, (0.26, -0.56, 0.78))
eyes(sphinx, (0.3, -0.66, 0.5), ((-0.2, 0.2), (0.21, 0.2)), lid="#c98f4a", iris="#1fa8a0", frown=0.05)
tube(sphinx, mat("#ff9a2e", 0.45), [(0.56, -0.62, 0.26), (0.98, -0.7, 0.16)], [0.17, 0.03], 10)
for x, h in ((0.06, 1.2), (0.26, 1.32), (0.46, 1.2)):
    tube(sphinx, mat("#e8323c", 0.5), [(0.24, 0, 0.94), (x, 0, h)], [0.08, 0.12], 8)

king = empty("pharaoh")
nug = mat("#ffcf4a", 0.32)
ball(king, nug, (0, 0, -0.42), (0.96, 0.8, 0.84), 0.04)
ball(king, lapis, (0.04, 0.12, 0.5), (0.86, 0.66, 0.74))
for side in (-1, 1):
    plate(king, lapis, [(-0.26, 0.62), (0.22, 0.62), (0.34, -0.7), (-0.34, -0.7)], 0.3, (0.06 + side * 0.72, -0.24, 0.0))
    for i in range(4):
        slab(king, gold, 0.56 + i * 0.03, 0.12, 0.34, (0.06 + side * 0.72, -0.24, 0.4 - i * 0.3))
for a in (-0.9, -0.45, 0, 0.45, 0.9):
    tube(king, gold, [(0.05 + 0.88 * math.sin(a) * k, -0.36 + (1 - k) * -0.1, 0.56 + 0.76 * math.cos(a) * k) for k in (0.86, 1.02)], [0.09, 0.05], 8)
ball(king, nug, (0.1, -0.3, 0.42), (0.62, 0.52, 0.6), 0.02)
ring(king, gold, (0.1, -0.34, 0.86), 0.5, 0.09, rot=(math.pi / 2, 0, 0))
fuse(king, gold, [((0.16, -0.86, 0.98), (0.12, 0.1, 0.16)), ((0.18, -0.9, 1.2), (0.13, 0.11, 0.12))], 0.04)  # a tiny chick on the crown
tube(king, mat("#ff8a2a"), [(0.26, -0.96, 1.2), (0.42, -0.98, 1.16)], [0.06, 0.01], 6)
eyes(king, (0.14, -0.78, 0.5), ((-0.25, 0.25), (0.26, 0.25)), lid="#e0a92a", iris="#8a3fe0", frown=0.12)
for dx in (-0.44, 0.46):  # eye paint
    tube(king, ink, [(0.14 + dx, -0.74, 0.44), (0.14 + dx * 1.45, -0.66, 0.36)], [0.05, 0.015], 6)
tube(king, mat("#ff8a2a", 0.4), [(0.4, -0.74, 0.2), (0.96, -0.86, 0.08)], [0.25, 0.03], 14)
tube(king, lapis, [(0.26, -0.78, 0.0), (0.3, -0.92, -0.42)], [0.09, 0.12], 8)
collar = [(0.92 * math.cos(a), 0.34 * math.sin(a)) for a in (math.pi + i / 12 * math.pi for i in range(13))]
for i, c in enumerate(("#ffc23a", "#1fc0b0", "#e8433c")):
    tube(king, mat(c, 0.35), [(x * (0.92 - i * 0.02), -0.5 - 0.34 * math.sqrt(max(0, 1 - (x / 0.93) ** 2)), z - 0.12 - i * 0.14) for x, z in collar], [0.08] * 13, 8)
legs(king, 0.05, -1.16, 0.34)
wings(king, -0.7, 0.66, -0.3, [(0.3, 0.26), (-0.3, 0.44), (-0.86, 0.5), (-0.72, 0.18), (-0.92, -0.06), (-0.64, -0.2), (-0.7, -0.44), (-0.1, -0.34), (0.2, -0.2)], "#ffb52e", 0.2)
tube(king, gold, [(0.86, -0.6, -1.0), (0.98, -0.66, 0.1), (1.04, -0.66, 0.46), (0.9, -0.66, 0.66), (0.72, -0.66, 0.54)], [0.07] * 5, 8)  # his crook

jar = empty("jar")
tube(jar, mat("#d9703a", 0.55), [(0, 0, z) for z in (-1.0, -0.86, -0.4, 0.1, 0.46, 0.62, 0.74)], [0.42, 0.56, 0.78, 0.76, 0.48, 0.42, 0.56], 24, caps=False)
for z, r in ((-0.52, 0.775), (0.16, 0.755)):
    flat_ring(jar, lapis, (0, 0, z), r, 0.055)
for i in range(7):
    a = math.pi + (i + 0.5) / 7 * math.pi
    ball(jar, gold, (math.cos(a) * 0.79, math.sin(a) * 0.79, -0.18), (0.09, 0.05, 0.13), sub=2)
fuse(jar, mat("#2a8f8a", 0.45), [((0, 0, 0.78), (0.52, 0.5, 0.2)), ((0.04, 0, 1.08), (0.27, 0.25, 0.27))], 0.05)
tube(jar, gold, [(0.22, -0.02, 1.12), (0.46, -0.02, 1.04)], [0.09, 0.02], 8)
for dx in (0.02, 0.17):
    ball(jar, ink, (dx, -0.21, 1.17), (0.035, 0.03, 0.045), sub=2)
gegg = empty("gold_egg")
ball(gegg, mat("#ffcf3a", 0.18, 0.15), (0, 0, 0), (0.74, 0.74, 0.94))

# scenery
pyr = empty("pyramid")
for i in range(7):
    w = 2.5 - i * 0.34
    slab(pyr, mat("#d9a55a" if i % 2 else "#e6b76e", 0.9), w, 0.27, w, (0, 0, 0.13 + i * 0.26))
tube(pyr, gold, [(0, 0, 1.8), (0, 0, 2.24)], [0.36, 0.01], 4, caps=False)
slab(pyr, mat("#5a3a4a"), 0.3, 0.42, 0.1, (0, -1.24, 0.2))
obe = empty("obelisk")
tube(obe, mat("#d99a62", 0.8), [(0, 0, 0.2), (0, 0, 2.7)], [0.36, 0.24], 4)
tube(obe, gold, [(0, 0, 2.7), (0, 0, 3.05)], [0.25, 0.01], 4, caps=False)
slab(obe, mat("#b87a4a", 0.85), 0.8, 0.24, 0.8, (0, 0, 0.12))
colossus = empty("colossus")  # a giant sitting hen
stone2 = mat("#c98a5a", 0.85)
slab(colossus, mat("#b0744a", 0.9), 1.7, 0.5, 1.3, (0, 0, 0.25))
fuse(colossus, stone2, [((0, 0, 1.05), (0.72, 0.6, 0.68)), ((0.02, -0.08, 1.95), (0.46, 0.42, 0.46)), ((0, -0.3, 0.66), (0.6, 0.5, 0.26))], 0.07)
for x in (-0.44, 0.48):
    plate(colossus, stone2, [(-0.12, 0.34), (0.12, 0.34), (0.2, -0.42), (-0.2, -0.42)], 0.3, (x, -0.06, 1.8))
tube(colossus, mat("#b0744a", 0.8), [(0.1, -0.42, 1.88), (0.3, -0.76, 1.8)], [0.15, 0.02], 8)
for dx in (-0.12, 0.24):
    ball(colossus, mat("#5a3a4a"), (dx, -0.46, 2.06), (0.07, 0.05, 0.08), sub=2)
tube(colossus, stone2, [(0, 0, 2.36), (0, 0, 2.7)], [0.3, 0.18], 14)
pil = empty("pillar")
cylinder(pil, mat("#e8c48a", 0.8), (0, 0, 0), 0.42, 2.2, 0.36, 16)
cylinder(pil, mat("#b87a4a", 0.85), (0, 0, 0), 0.56, 0.22)
tube(pil, mat("#2aa39a", 0.6), [(0, 0, 2.1), (0, 0, 2.4), (0, 0, 2.62)], [0.36, 0.5, 0.72], 16, caps=False)
slab(pil, mat("#b87a4a", 0.85), 1.5, 0.2, 1.1, (0, 0, 2.7))
for z, c in ((0.5, "#2a63d6"), (0.66, "#e8433c"), (1.8, "#2a63d6"), (1.96, "#e8433c")):
    flat_ring(pil, mat(c, 0.6), (0, 0, z), 0.41, 0.06)
camel = empty("camel")
fur = mat("#d08a4a", 0.8)
fuse(camel, fur, [((-0.2, 0, 1.15), (0.86, 0.42, 0.46)), ((-0.56, 0, 1.6), (0.3, 0.28, 0.34)), ((0.12, 0, 1.6), (0.3, 0.28, 0.34))], 0.06)
tube(camel, fur, [(0.5, 0, 1.1), (0.98, 0, 1.15), (1.12, 0, 1.75), (1.12, 0, 2.1)], [0.26, 0.21, 0.17, 0.18], 12)
fuse(camel, fur, [((1.2, 0, 2.18), (0.3, 0.24, 0.24)), ((1.46, 0, 2.08), (0.22, 0.2, 0.17))], 0.05)
for x in (-0.8, -0.56, 0.24, 0.46):
    tube(camel, fur, [(x, 0.16 if x in (-0.8, 0.46) else -0.16, 1.0), (x, 0.16 if x in (-0.8, 0.46) else -0.16, 0)], [0.13, 0.1], 8)
plate(camel, mat("#e8433c", 0.7), [(-0.34, 0.3), (0.34, 0.3), (0.4, -0.4), (-0.4, -0.4)], 0.1, (-0.22, -0.42, 1.3))
slab(camel, gold, 0.8, 0.09, 0.14, (-0.22, -0.43, 0.96))
for dx in (0, 0.16):
    ball(camel, white, (1.2 + dx, -0.22, 2.3), (0.09, 0.06, 0.1), sub=2)
    ball(camel, ink, (1.23 + dx, -0.28, 2.29), (0.045, 0.03, 0.05), sub=2)
bowl = empty("brazier")
for a in (0.5, 2.6, 4.7):
    tube(bowl, brass, [(math.cos(a) * 0.5, math.sin(a) * 0.5, 0), (0, 0, 0.8), (-math.cos(a) * 0.3, -math.sin(a) * 0.3, 1.1)], [0.06, 0.06, 0.05], 6)
tube(bowl, brass, [(0, 0, 1.0), (0, 0, 1.2), (0, 0, 1.4)], [0.2, 0.52, 0.64], 16, caps=False)
for x, h, r, c in ((0, 2.3, 0.4, "#ff8a2a"), (-0.28, 1.9, 0.24, "#ff8a2a"), (0.3, 2.0, 0.24, "#ff8a2a"), (0.02, 1.95, 0.22, "#ffe14a")):
    tube(bowl, glow(c), [(x * 0.6, -0.2 if c == "#ffe14a" else 0, 1.36), (x, -0.2 if c == "#ffe14a" else 0, 1.36 + (h - 1.36) * 0.4), (x * 1.1, 0, h)], [r * 0.8, r, 0.01], 10, caps=False)

NILE = "mummy_ibis scarab cobra sphinx pharaoh camel"

# ---------------------------------------------------------------- the bad bakery
icing, mint, choco, dough_, sponge = mat("#ff8fc0", 0.35), mat("#7fe0c0", 0.4), mat("#7a4228", 0.45), mat("#ffe2ad", 0.6), mat("#e8a85a", 0.75)
SPRINKLES = ["#ffd23f", "#4ec9ff", "#ff4f7a", "#7dff8a", "#fffdf6"]


def sprinkles(root, spots, size=0.05):
    for i, (x, y, z) in enumerate(spots):
        a = i * 1.9
        tube(root, mat(SPRINKLES[i % 5], 0.4), [(x - math.cos(a) * 0.08, y, z - math.sin(a) * 0.08), (x + math.cos(a) * 0.08, y, z + math.sin(a) * 0.08)], [size, size], 6, caps=False)


muffin = empty("muffin")
for i in range(16):  # paper case with folds
    a = i / 16 * math.tau
    tube(muffin, mat("#4ec9c0" if i % 2 else "#fffdf6", 0.6), [(math.cos(a) * 0.46, math.sin(a) * 0.46, -0.86), (math.cos(a) * 0.7, math.sin(a) * 0.7, -0.1)], [0.12, 0.17], 6, caps=False)
ball(muffin, mat("#ffd23f", 0.6), (0, 0, 0.1), (0.72, 0.68, 0.56), 0.03)
for z, r in ((0.5, 0.5), (0.72, 0.36), (0.92, 0.2)):
    ball(muffin, icing, (-0.04, 0, z), (r, r, r * 0.52), 0.03)
ball(muffin, mat("#e8283c", 0.2), (-0.04, 0, 1.12), (0.15, 0.15, 0.15), sub=2)
eyes(muffin, (0.2, -0.6, 0.18), ((-0.21, 0.21), (0.23, 0.2)), lid="#e0a92a", iris="#d4387a", frown=0.1)
tube(muffin, mat("#ff8a2a", 0.4), [(0.52, -0.4, 0.02), (1.0, -0.46, -0.08)], [0.18, 0.03], 10)
sprinkles(muffin, [(-0.34, -0.36, 0.56), (0.06, -0.5, 0.6), (0.24, -0.3, 0.76), (-0.2, -0.28, 0.82)], 0.035)
legs(muffin, 0, -0.78, 0.24)
wings(muffin, -0.4, 0.62, 0.02, [(0.24, 0.12), (-0.2, 0.26), (-0.66, 0.28), (-0.54, 0.02), (-0.2, -0.22), (0.16, -0.14)], "#ffe06a", 0.14)

donut = empty("donut")
ring(donut, sponge, (0, 0, 0), 0.66, 0.34)
ring(donut, mat("#5a7dff", 0.3), (0, -0.1, 0), 0.66, 0.31)
sprinkles(donut, [(math.cos(a) * r, -0.41, math.sin(a) * r) for a, r in ((0.3, 0.7), (1.0, 0.6), (1.6, 0.74), (3.3, 0.72), (4.0, 0.6), (4.6, 0.7), (5.3, 0.62), (5.9, 0.76))])
eyes(donut, (0.0, -0.46, 0.5), ((-0.27, 0.24), (0.27, 0.23)), lid="#3f5fd6", iris="#d4387a", frown=0.12)
tube(donut, ink, [(-0.2, -0.42, -0.6), (0.02, -0.44, -0.7), (0.26, -0.42, -0.58)], [0.035, 0.05, 0.035], 8)
for dx in (-0.06, 0.12):
    plate(donut, white, [(-0.05, 0.06), (0.05, 0.06), (0, -0.07)][::-1], 0.05, (dx, -0.47, -0.7))

pop = empty("popcorn")
box = [(-0.62, 0.3), (0.62, 0.3), (0.46, -0.98), (-0.46, -0.98)]
plate(pop, white, box[::-1], 0.8)
for x in (-0.42, 0.0, 0.42):
    plate(pop, mat("#8a4fe0", 0.5), [(x - 0.1, 0.3), (x + 0.1, 0.3), (x * 0.76 + 0.08, -0.98), (x * 0.76 - 0.08, -0.98)][::-1], 0.08, (0, -0.42, 0))
for i, (x, y, z, r) in enumerate(((-0.44, -0.1, 0.42, 0.26), (0, -0.2, 0.5, 0.3), (0.44, -0.1, 0.42, 0.26), (-0.22, 0.05, 0.72, 0.26), (0.24, 0, 0.74, 0.27), (0, 0, 0.96, 0.2))):
    fuse(pop, mat("#fff1b8" if i % 2 else "#fffdf6", 0.7), [((x + math.cos(a) * r * 0.5, y, z + math.sin(a) * r * 0.5), (r * 0.62, r * 0.7, r * 0.62)) for a in (0.4, 2.0, 3.6, 5.2)], 0.05)
eyes(pop, (0.08, -0.52, -0.08), ((-0.23, 0.22), (0.23, 0.2)), lid="#dcd2ff", iris="#e8541e", frown=0.11)
ball(pop, ink, (0.1, -0.46, -0.5), (0.2, 0.06, 0.13))
ball(pop, mat("#ff5c77"), (0.1, -0.5, -0.56), (0.12, 0.05, 0.06), sub=2)

dough = empty("dough")
fuse(dough, dough_, [((0, 0, 0), (0.86, 0.74, 0.76)), ((-0.56, 0, -0.34), (0.42, 0.4, 0.36)), ((0.56, 0, -0.34), (0.42, 0.4, 0.36)), ((-0.12, 0, 0.56), (0.42, 0.4, 0.36))], 0.06)
eyes(dough, (0.12, -0.66, 0.14), ((-0.27, 0.23), (0.27, 0.26)), lid="#eec27a", iris="#8a4fe0", frown=0)
ball(dough, ink, (0.14, -0.72, -0.3), (0.15, 0.06, 0.12))
for dx in (-0.46, 0.68):
    ball(dough, mat("#ff9fb0", 0.7), (dx + 0.02, -0.6, -0.16), (0.13, 0.06, 0.09), sub=2)
tube(dough, mat("#fffdf6", 0.8), [(-0.5, -0.3, 0.62), (-0.1, -0.4, 0.9), (0.3, -0.3, 0.72)], [0.12, 0.16, 0.1], 8)  # flour

chef = empty("chef")
goose = mat("#fffaf0", 0.55)
fuse(chef, goose, [((-0.1, 0, -0.5), (0.94, 0.74, 0.7)), ((-0.9, 0, -0.26), (0.34, 0.28, 0.26)), ((0.2, 0, 0.1), (0.42, 0.4, 0.5)), ((0.26, 0, 0.6), (0.54, 0.48, 0.48))], 0.055)
eyes(chef, (0.34, -0.46, 0.7), ((-0.23, 0.23), (0.24, 0.22)), lid="#e6dccb", iris="#2f6fd6", frown=0.13)
for z, r in ((0.42, 0.2), (0.28, 0.14)):
    ball(chef, mat("#ff8a1f", 0.35), (0.94, -0.1, z), (0.42, 0.32, r * 0.62))
for side in (-1, 1):  # a very proud moustache
    tube(chef, choco, [(0.72, -0.44, 0.5), (0.72 + side * 0.24, -0.56, 0.42), (0.72 + side * 0.44, -0.5, 0.58)], [0.09, 0.09, 0.015], 8)
cylinder(chef, white, (0.18, 0, 0.98), 0.42, 0.36)
fuse(chef, white, [((0.18 + math.cos(a) * 0.32, math.sin(a) * 0.3, 1.46), (0.32, 0.32, 0.28)) for a in (i / 6 * math.tau for i in range(6))] + [((0.18, 0, 1.58), (0.34, 0.34, 0.26))], 0.05)
flat_ring(chef, icing, (0.18, 0, 1.04), 0.42, 0.06)
flat_ring(chef, mat("#e8323c", 0.5), (0.2, 0, 0.12), 0.44, 0.1)  # neckerchief
plate(chef, mat("#e8323c", 0.5), [(-0.16, 0.1), (0.16, 0.1), (0.02, -0.26)][::-1], 0.08, (0.4, -0.48, 0.02))
ball(chef, mint, (0.12, -0.24, -0.54), (0.74, 0.58, 0.58))  # apron
plate(chef, white, [(-0.24, 0.12), (0.24, 0.12), (0.18, -0.16), (-0.18, -0.16)][::-1], 0.06, (0.24, -0.82, -0.56))
tube(chef, sponge, [(-0.3, -0.9, -0.86), (0.98, -0.9, -0.1)], [0.17, 0.17], 14)  # rolling pin
for a, b in (((-0.3, -0.9, -0.86), (-0.52, -0.9, -0.99)), ((0.98, -0.9, -0.1), (1.2, -0.9, 0.03))):
    tube(chef, choco, [a, b], [0.07, 0.08], 8)
legs(chef, -0.05, -1.12, 0.34)
wings(chef, -0.5, 0.74, -0.2, [(0.36, 0.26), (-0.2, 0.44), (-0.92, 0.46), (-0.72, 0.16), (-0.96, -0.08), (-0.64, -0.2), (-0.7, -0.46), (-0.1, -0.34), (0.24, -0.2)], "#fff4e0", 0.18)

pancake = empty("pancake")
tube(pancake, sponge, [(0, 0, -0.2), (0, 0, -0.15), (0, 0, 0.12), (0, 0, 0.2)], [0.86, 1, 1, 0.9], 26, caps=False)
ball(pancake, sponge, (0, 0, 0.16), (0.92, 0.92, 0.07))
flat_ring(pancake, dough_, (0, 0, -0.02), 0.97, 0.08)
fuse(pancake, mat("#a8521f", 0.12), [((0, 0, 0.18), (0.6, 0.5, 0.09)), ((0.4, -0.52, 0.08), (0.14, 0.24, 0.12)), ((-0.36, -0.52, 0.06), (0.12, 0.24, 0.14))], 0.04)
slab(pancake, mat("#ffe98a", 0.35), 0.34, 0.16, 0.34, (0, -0.1, 0.32))

# scenery
cake = empty("layer_cake")
for z, r, c in ((0.0, 1.1, icing), (0.72, 0.84, mint), (1.36, 0.58, icing)):
    cylinder(cake, sponge, (0, 0, z), r, 0.5, sides=26)
    cylinder(cake, c, (0, 0, z + 0.44), r * 1.04, 0.24, r * 0.98, 26)
    ball(cake, c, (0, 0, z + 0.66), (r * 0.99, r * 0.99, 0.07))
    for i in range(int(r * 13)):
        a = i / int(r * 13) * math.tau
        tube(cake, c, [(math.cos(a) * r, math.sin(a) * r, z + 0.5), (math.cos(a) * r * 1.02, math.sin(a) * r * 1.02, z + 0.3 - (i % 3) * 0.08)], [0.12, 0.09], 6)
ball(cake, mat("#e8283c", 0.2), (0, 0, 2.2), (0.2, 0.2, 0.2))
oven = empty("oven")
slab(oven, mat("#e85a6a", 0.4), 1.7, 1.7, 1.1, (0, 0, 0.95))
slab(oven, mat("#fff1d8", 0.5), 1.78, 0.36, 1.16, (0, 0, 1.92))
slab(oven, mat("#3a2440"), 1.24, 0.86, 0.1, (0, -0.56, 0.86))
slab(oven, glow("#ffb03a"), 1.04, 0.66, 0.08, (0, -0.6, 0.86))
for x in (-0.3, 0.3):
    ball(oven, choco, (x, -0.66, 0.68), (0.2, 0.06, 0.15))  # something is baking
tube(oven, chrome, [(-0.6, -0.7, 1.42), (0.6, -0.7, 1.42)], [0.06, 0.06], 8)
for x in (-0.6, -0.2, 0.2, 0.6):
    ball(oven, choco, (x, -0.6, 1.92), (0.1, 0.07, 0.1), sub=2)
tube(oven, chrome, [(0.5, 0, 2.1), (0.5, 0, 3.4)], [0.2, 0.2], 12, caps=False)
lolly = empty("lollipop")
tube(lolly, white, [(0, 0, 0), (0, 0, 1.7)], [0.07, 0.07], 8)
swirl = []
for i in range(44):
    a, r = i / 43 * math.tau * 2.6, 0.06 + 0.6 * i / 43
    swirl.append((math.cos(a) * r, -0.16, 2.2 + math.sin(a) * r))
disc(lolly, icing, 0.72, 0.3, (0, 0, 2.2))
tube(lolly, white, swirl, [0.07] * 44, 6)
mixer = empty("mixer")
mint2 = mat("#5fcfb4", 0.3)
slab(mixer, mint2, 1.7, 0.2, 0.9, (0, 0, 0.1))
tube(mixer, mint2, [(-0.6, 0, 0.1), (-0.62, 0, 1.3)], [0.3, 0.26], 14)
tube(mixer, mint2, [(-0.7, 0, 1.5), (0.0, 0, 1.56), (0.62, 0, 1.5)], [0.34, 0.38, 0.28], 16)
tube(mixer, chrome, [(0.4, 0, 1.3), (0.4, 0, 0.9)], [0.08, 0.05], 8)
tube(mixer, chrome, [(0.34, 0, 0.22), (0.34, 0, 0.5), (0.34, 0, 0.96)], [0.3, 0.5, 0.58], 20, caps=False)
ball(mixer, dough_, (0.34, 0, 0.92), (0.52, 0.52, 0.12))
ball(mixer, icing, (0.92, 0, 1.5), (0.08, 0.18, 0.18), sub=2)
pans = empty("pans")
tube(pans, brass, [(-1.3, 0, 0), (1.3, 0, 0)], [0.05, 0.05], 8)
for x in (-1.1, 1.1):
    tube(pans, brass, [(x, 0, 0), (x, 0, 6)], [0.03, 0.03], 6, caps=False)
for x, r, c in ((-0.85, 0.4, "#d9703a"), (0.05, 0.5, "#5a5f7a"), (0.9, 0.34, "#d9703a")):
    tube(pans, choco, [(x, -0.04, -0.04), (x, -0.04, -0.7)], [0.05, 0.06], 8)
    disc(pans, metal(c, 0.3), r, 0.18, (x, -0.04, -0.7 - r))
    disc(pans, metal("#3a3f55", 0.4), r * 0.8, 0.06, (x, -0.14, -0.7 - r))
milk = empty("milk")
slab(milk, white, 0.9, 1.3, 0.8, (0, 0, 0.65))
plate(milk, mat("#4ea8f0", 0.4), [(-0.45, 0), (0.45, 0), (0.1, 0.44), (0.1, 0.64), (-0.1, 0.64), (-0.1, 0.44)], 0.78, (0, 0, 1.3))
slab(milk, mat("#4ea8f0", 0.4), 0.92, 0.24, 0.82, (0, 0, 0.16))
fuse(milk, mat("#3a3450"), [((-0.16, -0.41, 0.86), (0.2, 0.04, 0.15)), ((0.2, -0.41, 0.6), (0.15, 0.04, 0.13))], 0.035)  # cow spots
sweets = empty("candy_jar")
tube(sweets, mat("#cfeef5", 0.1), [(0, 0, 0), (0, 0, 0.1), (0, 0, 0.3)], [0.5, 0.62, 0.66], 20, caps=False)
ball(sweets, icing, (0, 0, 0.6), (0.5, 0.5, 0.46))
for i in range(30):
    a = i / 10 * math.tau + (i // 10) * 0.3
    ball(sweets, mat(SPRINKLES[(i * 3 + i // 10) % 5], 0.25), (math.cos(a) * 0.45, math.sin(a) * 0.45, 0.36 + (i // 10) * 0.26), (0.17, 0.17, 0.16), sub=2)
for z, r in ((0.3, 0.66), (0.98, 0.6)):
    flat_ring(sweets, mat("#eafcff", 0.1), (0, 0, z), r, 0.045)
cylinder(sweets, mat("#e85a6a", 0.4), (0, 0, 1.04), 0.6, 0.2, 0.56)
ball(sweets, mat("#e85a6a", 0.4), (0, 0, 1.32), (0.14, 0.14, 0.14), sub=2)
ball(sweets, mat("#e85a6a", 0.4), (0, 0, 1.22), (0.55, 0.55, 0.05), sub=2)

BAKERY = "muffin donut popcorn dough chef layer_cake"

# ---------------------------------------------------------------- export
roots = [o for o in bpy.context.scene.collection.objects if not o.parent]
BOSSES = ("admiral", "hoo_door", "pharaoh", "chef")
PREVIEW = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
if PREVIEW[1:]:
    for o in [o for o in roots if o.name not in PREVIEW[1:]]:
        for part in [*o.children_recursive, o]:
            bpy.data.objects.remove(part)
    roots = [bpy.data.objects[name] for name in PREVIEW[1:]]
bpy.context.view_layer.update()
for root in roots:
    bake_shade(root)
join_parts()
if not PREVIEW:
    # Fewer triangles in the game, as in build_models.py. The icons below still use the full models.
    for o in [o for o in bpy.context.scene.collection.objects if o.type == "MESH"]:
        if len(o.data.polygons) > 300 and not o.name.startswith(BOSSES) and not (o.parent and o.parent.name.startswith(BOSSES)):
            o.modifiers.new("fewer", "DECIMATE").ratio = 0.4
    out = os.path.join(here, "worlds.glb")
    bpy.ops.export_scene.gltf(filepath=out, export_apply=True, export_yup=True, export_vertex_color="NAME", export_vertex_color_name="shade", export_all_vertex_colors=False,
                              export_texcoords=False, export_meshopt_compression_enable=True)
    print("wrote", out, os.path.getsize(out) // 1024, "KB")
    for o in [o for o in bpy.context.scene.collection.objects if o.type == "MESH"]:
        o.modifiers.clear()

# ---------------------------------------------------------------- icons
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
scene.render.film_transparent = not PREVIEW
scene.render.image_settings.color_mode = "RGBA"

if PREVIEW:
    cols = 6
    for i, o in enumerate(roots):
        o.location = ((i % cols) * 3.6, 0, -(i // cols) * 3.8)
    rows = (len(roots) + cols - 1) // cols
    cam.data.ortho_scale = cols * 3.6
    cam.location = ((cols - 1) * 1.8, -30, -(rows - 1) * 1.9 + 0.5)
    render(PREVIEW[0], 1500, int(1500 * rows * 3.8 / (cols * 3.6)))
else:
    for o in roots:
        o.location = (0, 0, 500)
    for name in " ".join((BATH, ROOST, NILE, BAKERY)).split():  # framed to fit
        o = bpy.data.objects[name]
        points = [m.matrix_world @ Vector(c) - o.matrix_world.translation for m in o.children_recursive if m.type == "MESH" for c in m.bound_box]
        left, right, low, high = (f(p[i] for p in points) for i in (0, 2) for f in (min, max))
        o.location = (0, 0, 0)
        cam.location = ((left + right) / 2, -30, (low + high) / 2)
        cam.data.ortho_scale = max(right - left, high - low) * 1.12
        render(os.path.join(here, "icons", f"{name}.png"), 160, 160)
        o.location = (0, 0, 500)

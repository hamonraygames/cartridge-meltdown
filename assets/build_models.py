# blender -b -P assets/build_models.py  ->  assets/models.glb and assets/icons/*.png
# Add "-- preview.png name name ..." to only render a contact sheet of those models.
import os, sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from clay import *
from mathutils import Matrix


def mirror_tiles(parent, colors, r, loc=(0, 0, 0), seg=18, rings=11):
    """Flat mirror tiles over a dark ball."""
    ball(parent, mat("#2a2350", 0.4), loc, (r * 0.975,) * 3, sub=4)
    rnd = random.Random(7)
    picks = None
    for ci, color in enumerate(colors):
        bm = bmesh.new()
        bmesh.ops.create_uvsphere(bm, u_segments=seg, v_segments=rings, radius=r)
        bm.faces.ensure_lookup_table()
        faces = list(bm.faces)
        if picks is None:
            picks = [rnd.randrange(len(colors)) for _ in faces]
        keep = {f for f, k in zip(faces, picks) if k == ci}
        rims = bmesh.ops.inset_individual(bm, faces=list(keep), thickness=r * 0.018)["faces"]
        bmesh.ops.delete(bm, geom=[f for f in bm.faces if f not in keep], context="FACES")
        o = obj(bm, parent, mat(color, 0.25), loc)
        for poly in o.data.polygons:
            poly.use_smooth = False


# ---------------------------------------------------------------- heroes
for sides, (color, light, outline) in HEROES.items():
    root = empty(f"hero_{sides}")
    plate(root, mat(color, 0.5), outline, 1.0)
    # raised lighter face, so the body reads as a moulded toy
    plate(root, mat(light, 0.5), [(x * 0.68 + 0.04, z * 0.68) for x, z in outline], 0.3, (0, -0.44, 0))
    jet(root)
    face = empty(f"hero_{sides}__eyes", root, (0.16, -0.62, 0.12))
    small = sides == 1
    r = 0.21 if small else 0.27
    for side in (-1, 1):
        eye(face, (side * r * 1.12, 0, 0), r)
        if not small:
            ball(root, mat("#ff8fa8", 0.6), (0.17 + side * 0.5, -0.58, -0.14), (0.11, 0.04, 0.07), sub=2)
        brow(root, 0.16 + side * r * 1.12, -0.74, 0.12 + r * 1.45, r * 0.72, -side * (-0.09 if small else 0.07))
    if small:  # the last corner is worried
        ball(root, mat("#3a0f28"), (0.18, -0.64, -0.26), (0.09, 0.05, 0.11))
    else:  # open grin
        half = [(0.18 + 0.29 * math.cos(a), -0.2 + 0.24 * math.sin(a))
                for a in (math.pi + i / 10 * math.pi for i in range(11))]
        plate(root, mat("#3a0f28"), half, 0.14, (0, -0.6, 0))
        ball(root, mat("#ff7a9c"), (0.18, -0.67, -0.35), (0.13, 0.04, 0.065), sub=2)


# ---------------------------------------------------------------- enemies
def bone(parent, a, b, r=0.09):
    white = mat("#fff3dc", 0.5)
    tube(parent, white, [a, b], [r, r], 8)
    side = (Vector(b) - Vector(a)).normalized().cross(Vector((0, 1, 0))) * r * 1.1
    for end in (a, b):
        for s in (-1, 1):
            ball(parent, white, Vector(end) + side * s, (r * 1.5,) * 3, sub=2)


def spots(parent, color, places, y):
    for x, z, r in places:
        ball(parent, mat(color, 0.7), (x, y, z), (r, 0.07, r * 0.8), sub=2)


dodo = empty("clay_dodo")
teal, cream, comb_red, pelt = mat("#1fa99c"), mat("#ffe9c2"), mat("#ff5d5d", 0.55), mat("#f0a63c", 0.8)
fuse(dodo, teal, [((-0.2, 0, -0.34), (0.8, 0.68, 0.6)), ((0.2, 0, 0.34), (0.74, 0.66, 0.66)), ((-0.86, 0, -0.1), (0.34, 0.28, 0.26))])
ball(dodo, cream, (0.12, -0.3, -0.26), (0.5, 0.46, 0.36))
beak(dodo, (0.76, -0.14, 0.2), 0.7, 0.32)
tube(dodo, mat("#e07a1c", 0.45), [(1.26, -0.14, 0.26), (1.46, -0.14, 0.14), (1.46, -0.14, -0.06)], [0.17, 0.17, 0.05], 12)
eyes(dodo, (0.36, -0.62, 0.46), ((-0.25, 0.29), (0.31, 0.26)), lid="#17807a", iris="#d9531e", brow_up=1.36)
# a cave bird: hair tied round a bone, and a pelt over one shoulder
for dx, h in ((-0.22, 1.36), (0.08, 1.56), (0.38, 1.38)):
    tube(dodo, comb_red, [(0.12, 0, 0.92), (dx, 0, h)], [0.1, 0.17], 10)
bone(dodo, (-0.26, -0.18, 1.02), (0.5, -0.18, 1.08))
fuse(dodo, pelt, [((-0.2, 0, -0.52), (0.85, 0.73, 0.42)), ((-0.3, -0.1, -0.2), (0.5, 0.62, 0.3))])
spots(dodo, "#8a4a1c", ((-0.45, -0.42, 0.13), (-0.08, -0.6, 0.15), (0.24, -0.42, 0.1)), -0.72)
for x, z in ((-1.42, 0.36), (-1.5, 0.04), (-1.26, 0.6)):
    tube(dodo, comb_red, [(-0.95, 0, -0.04), (x, 0, z)], [0.12, 0.11], 8)
legs(dodo, -0.14, -0.86, 0.32, 1.1)
wings(dodo, -0.3, 0.72, -0.06, FEATHERS, "#137a74", 0.22)

ptero = empty("ptero")
coral, plum = "#ff6247", "#7b32e8"
fuse(ptero, mat(coral), [((-0.24, 0, -0.16), (0.68, 0.48, 0.46)), ((0.42, 0, 0.2), (0.68, 0.58, 0.58)), ((-0.9, 0, -0.16), (0.34, 0.2, 0.18))])
ball(ptero, mat("#ffd3a8"), (-0.08, -0.22, -0.3), (0.48, 0.36, 0.28))
beak(ptero, (0.88, -0.1, 0.1), 0.94, 0.27)
for x in (1.12, 1.32, 1.52):  # one tooth more than it needs
    tube(ptero, mat("#fffdf6", 0.3), [(x, -0.26, 0.04), (x, -0.27, -0.1)], [0.06, 0.012], 6, caps=False)
# an old leather flying cap with the crest sticking out
fuse(ptero, mat("#8a4f2a", 0.6), [((0.3, 0, 0.42), (0.64, 0.6, 0.42)), ((0.02, -0.08, 0.12), (0.26, 0.56, 0.34))])
tube(ptero, mat(plum), [(0.1, 0, 0.72), (-0.34, 0, 1.02), (-0.92, 0, 1.06)], [0.24, 0.17, 0.05])
for dx, r in ((0.3, 0.3), (0.86, 0.27)):
    ring(ptero, metal("#ffcf3f"), (dx, -0.55, 0.32), r, 0.065)
eyes(ptero, (0.56, -0.5, 0.32), ((-0.26, 0.26), (0.3, 0.23)), lid="#d1442c", iris="#7b32e8", brow_up=1.55)
for z in (0.16, -0.12):  # scarf
    tube(ptero, mat("#ffcf3f", 0.7), [(-0.05, -0.3, -0.08), (-0.6, -0.4, z * 0.5), (-1.12, -0.36, z + 0.1)], [0.13, 0.14, 0.05], 8)
tube(ptero, mat(coral), [(-1.05, 0, -0.18), (-1.4, 0, -0.18), (-1.66, 0, 0.06)], [0.1, 0.06, 0.03])
ball(ptero, mat(plum), (-1.7, 0, 0.1), (0.2, 0.08, 0.17), sub=2)
for name, y in (("ptero__wingL", -0.44), ("ptero__wingR", 0.44)):
    w = wing(name, ptero, (-0.16, y, 0.02), [(0.38, 0), (0.12, 0.8), (-0.35, 1.4), (-0.46, 0.84), (-0.9, 0.9),
                                             (-0.72, 0.44), (-1.1, 0.26), (-0.4, -0.06)], plum, 0.12)
    tube(w, mat(coral), [(0.34, 0, 0), (0.1, 0, 0.76), (-0.34, 0, 1.38)], [0.12, 0.09, 0.045], 8)

def eggshell(parent, loc, size, n=9):
    """The lower half of a cracked shell, worn as pants."""
    bm = bmesh.new()
    rows = []
    for k in range(9):
        a = -math.pi / 2 + (k + 0.3) / 8.3 * math.pi / 2
        crack = 0.3 if k == 8 else 0
        rows.append([bm.verts.new((math.cos(a) * math.cos(i / n * math.pi) * size[0], math.cos(a) * math.sin(i / n * math.pi) * size[1],
                                   (math.sin(a) + (crack if i % 2 else 0)) * size[2])) for i in range(2 * n)])
    for low, up in zip(rows, rows[1:]):
        for i in range(2 * n):
            j = (i + 1) % (2 * n)
            bm.faces.new((low[i], low[j], up[j], up[i]))
    bm.faces.new(rows[0][::-1])
    o = obj(bm, parent, mat("#fff8e8", 0.35), loc)
    o.modifiers.new("thick", "SOLIDIFY").thickness = 0.09
    return o


rex = empty("rex_cluck")
gold, red, ivory = mat("#f5b51e"), mat("#e8323c", 0.5), mat("#fffdf6", 0.3)
fuse(rex, gold, [((-0.36, 0, -0.36), (0.84, 0.7, 0.72)), ((0.06, 0, 0.14), (0.62, 0.56, 0.6)), ((0.3, 0, 0.74), (0.8, 0.66, 0.6)),
                 ((0.94, 0, 0.62), (0.52, 0.48, 0.34)), ((-1.1, 0, -0.5), (0.5, 0.38, 0.34)), ((-1.56, 0, -0.3), (0.32, 0.26, 0.24)),
                 ((-1.8, 0, 0.02), (0.2, 0.17, 0.24))], 0.05)
ball(rex, mat("#ffe6a8"), (0.12, -0.34, -0.14), (0.46, 0.38, 0.44))
# a big hooked beak, wide open
tube(rex, mat("#ff8a1f", 0.4), [(0.86, -0.08, 0.68), (1.4, -0.08, 0.62), (1.72, -0.08, 0.3)], [0.36, 0.27, 0.07], 18)
tube(rex, mat("#d9621a", 0.4), [(0.5, -0.08, 0.02), (1.02, -0.08, -0.18), (1.46, -0.08, -0.08)], [0.28, 0.23, 0.09], 16)
ball(rex, mat("#5a0f22"), (0.9, -0.12, 0.2), (0.46, 0.3, 0.26))
tube(rex, mat("#ff6f91", 0.35), [(0.7, -0.3, 0.02), (1.08, -0.34, 0.02), (1.36, -0.3, 0.12)], [0.13, 0.15, 0.09], 10)
for i, x in enumerate((0.72, 0.92, 1.12, 1.32)):
    tube(rex, ivory, [(x, -0.36, 0.42), (x + 0.02, -0.4, 0.2 + i % 2 * 0.05)], [0.095, 0.012], 8, caps=False)
for x in (0.84, 1.06, 1.26):
    tube(rex, ivory, [(x, -0.3, -0.06), (x, -0.33, 0.13)], [0.075, 0.012], 8, caps=False)
ball(rex, mat("#8a3a0c"), (1.34, -0.31, 0.72), (0.06, 0.04, 0.04), sub=2)
eyes(rex, (0.38, -0.62, 0.92), ((-0.27, 0.29), (0.31, 0.25)), lid="#d9930c", iris="#d9261e", frown=0.15, brow_up=1.4)
for x, z, k in ((-0.3, 1.34, 0.8), (0.02, 1.5, 1.05), (0.38, 1.56, 1.1), (0.7, 1.4, 0.8)):
    ball(rex, red, (x, 0, z), (0.21 * k, 0.16 * k, 0.31 * k))
for y in (-0.16, 0.12):
    ball(rex, red, (0.6, y, -0.24), (0.13, 0.11, 0.24))
for x, z, h in ((-0.62, 0.62, 0.44), (-0.98, 0.14, 0.42), (-1.4, 0.0, 0.32), (-1.78, 0.32, 0.24)):  # back plates
    plate(rex, mat("#ff7a2e", 0.5), [(-0.2 * h / 0.4, -0.12), (0.2 * h / 0.4, -0.06), (-0.12, h)], 0.16, (x, 0, z))
spots(rex, "#d9930c", ((-0.72, 0.16, 0.13), (-0.5, 0.0, 0.09), (-0.28, 0.44, 0.1)), -0.52)
eggshell(rex, (-0.34, 0, -0.44), (0.99, 0.86, 0.8))
for y in (-0.42, 0.42):
    tube(rex, mat("#ff9a2e", 0.5), [(-0.24, y, -1.06), (-0.2, y, -1.36)], [0.2, 0.17], 12)
    for dx, dy in ((0.44, 0), (0.34, -0.2), (0.34, 0.2)):
        tube(rex, mat("#ff9a2e", 0.5), [(-0.2, y, -1.42), (-0.2 + dx, y + dy, -1.46)], [0.16, 0.11], 10)
        ball(rex, ivory, (-0.12 + dx, y + dy, -1.48), (0.1, 0.05, 0.05), sub=2)
for side, y in (("L", -0.62), ("R", 0.62)):  # such tiny arms, such a big drumstick
    arm = empty(f"rex_cluck__wing{side}", rex, (0.02, y, -0.02))
    tube(arm, mat("#d98f0c"), [(0, 0, 0), (0.24, y * 0.2, -0.12), (0.42, y * 0.22, 0.02)], [0.15, 0.12, 0.11], 10)
    for a in (-0.09, 0.09):
        tube(arm, ivory, [(0.46, y * 0.22, 0.04 + a), (0.6, y * 0.26, 0.06 + a * 1.4)], [0.05, 0.01], 6, caps=False)
    if side == "L":
        bone(arm, (0.22, -0.24, 0.02), (0.5, -0.26, -0.02), 0.065)
        fuse(arm, mat("#b5622a", 0.35), [((0.66, -0.28, -0.05), (0.24, 0.2, 0.22)), ((0.84, -0.28, -0.08), (0.16, 0.15, 0.16))], 0.045)

bloat = empty("bloater")
skin = mat("#72ff47", 0.25, 0.12, name="tint")
fuse(bloat, skin, [((0, 0, 0), (1.0, 0.9, 0.96)), ((-0.6, -0.2, 0.68), (0.27, 0.27, 0.27)),
                   ((0.74, -0.1, 0.56), (0.21, 0.21, 0.21)), ((-0.88, -0.25, -0.36), (0.23, 0.23, 0.23))])
ball(bloat, mat("#ffffff", 0.2, 0.3), (-0.5, -0.76, 0.5), (0.2, 0.08, 0.12), rot=(0, -0.6, 0), sub=2)
face = empty("bloater__eyes", bloat, (0.05, -0.9, 0.16))
for side, r in ((-1, 0.31), (1, 0.27)):  # so sour that one eye is shutting
    eye(face, (side * 0.31, 0, 0), r, (-side * 0.25, 0, 0.05), lid=None if side < 0 else "#3f9e2a", iris="#e8a51e")
brow(bloat, -0.26, -1.06, 0.62, 0.24, 0.12)
brow(bloat, 0.38, -1.04, 0.52, 0.22, -0.12)
ball(bloat, mat("#ff9ab0", 0.6), (-0.6, -0.72, -0.14), (0.15, 0.05, 0.1), sub=2)
ball(bloat, mat("#ff9ab0", 0.6), (0.68, -0.66, -0.14), (0.14, 0.05, 0.1), sub=2)
ring(bloat, mat("#2f7f22", 0.4), (0.05, -0.9, -0.34), 0.14, 0.07)
ball(bloat, mat("#3a0f28"), (0.05, -0.92, -0.34), (0.11, 0.06, 0.11), sub=2)
for i in range(6):  # puckered lips
    a = i / 6 * math.tau
    tube(bloat, mat("#2f7f22", 0.4), [(0.05 + math.cos(a) * 0.19, -0.9, -0.34 + math.sin(a) * 0.19), (0.05 + math.cos(a) * 0.28, -0.88, -0.34 + math.sin(a) * 0.28)], [0.03, 0.012], 6)
tube(bloat, mat("#5b3a1e"), [(0, 0, 0.88), (0.08, 0, 1.14), (0.26, 0, 1.28)], [0.1, 0.08, 0.06], 8)
for side, a in ((-1, 0.35), (1, -0.5)):
    ball(bloat, mat("#3fbf4a"), (side * 0.32, -0.04, 1.08), (0.36, 0.16, 0.12), rot=(0, a, 0), sub=2)
for x in (-0.3, 0.36):  # drops of itself
    ball(bloat, mat("#eaff7a", 0.1, 0.3), (x * 2.7, -0.5, -0.5 - x * 0.3), (0.08, 0.06, 0.12), sub=2)

# ---------------------------------------------------------------- other worlds' enemies
bot = empty("disco_bot")
violet, dark = "#8b2fe0", "#2a1a55"
chrome, gilt = metal("#cfd3ea", 0.3), metal("#ffcf3f", 0.3)
slab(bot, mat(violet, 0.35), 1.24, 0.92, 0.92, (0, 0, -0.34))
slab(bot, mat("#b265ff", 0.35), 1.24, 0.86, 0.92, (0.06, 0, 0.5))
fuse(bot, mat("#3a1f6e", 0.9), [((-0.02, 0, 1.02), (0.78, 0.6, 0.42)), ((-0.6, 0, 0.72), (0.34, 0.46, 0.4)), ((0.62, 0, 0.8), (0.3, 0.44, 0.36))], 0.06)  # an afro
tube(bot, glow("#ff4fc3"), [(-0.4, -0.3, 1.2), (-0.62, -0.32, 1.5)], [0.05, 0.05], 6)
for i in range(4):
    tube(bot, glow("#ff4fc3"), [(-0.52 + i * 0.09, -0.3, 1.1 + i * 0.05), (-0.62 + i * 0.09, -0.32, 1.26 + i * 0.05)], [0.025, 0.025], 6)
slab(bot, mat("#17102e", 0.2), 1.06, 0.6, 0.16, (0.12, -0.42, 0.48))
face = empty("disco_bot__eyes", bot, (0.14, -0.52, 0.58))
for dx in (-0.25, 0.27):
    plate(face, glow("#4ef7ff"), [(math.cos(i / 10 * math.tau + math.pi / 2) * (0.13 if i % 2 else 0.23), math.sin(i / 10 * math.tau + math.pi / 2) * (0.13 if i % 2 else 0.23)) for i in range(10)], 0.08, (dx, 0, 0))
tube(bot, glow("#4ef7ff"), [(-0.1, -0.53, 0.3), (0.12, -0.53, 0.24), (0.36, -0.53, 0.32)], [0.03, 0.04, 0.03], 8)
plate(bot, mat("#ffe9f7", 0.4), [(-0.34, 0.08), (0.42, 0.08), (0.05, -0.56)], 0.1, (0, -0.46, 0))  # open shirt
disc(bot, gilt, 0.19, 0.1, (0.05, -0.56, -0.26))
ball(bot, glow("#ff4fc3"), (0.05, -0.63, -0.26), (0.1, 0.04, 0.1), sub=2)
for s in (-1, 1):
    tube(bot, gilt, [(0.05 + s * 0.12, -0.55, -0.12), (0.05 + s * 0.3, -0.52, 0.08)], [0.03, 0.03], 6)
for x, k in ((-0.32, -0.14), (0.34, 0.16)):  # flares and platform shoes
    tube(bot, mat("#ff4fc3", 0.4), [(x, 0, -0.74), (x + k * 0.5, 0, -1.02), (x + k, 0, -1.26)], [0.19, 0.2, 0.36], 14, caps=False)
    slab(bot, gilt, 0.56, 0.17, 0.5, (x + k + 0.08, 0, -1.34))
for name, y in (("disco_bot__wingL", -0.58), ("disco_bot__wingR", 0.58)):
    w = empty(name, bot, (-0.24, y, -0.1))
    tube(w, chrome, [(0, 0, 0), (-0.42, 0, -0.18), (-0.74, 0, 0.26)], [0.12, 0.11, 0.1], 10)
    ball(w, mat("#ff4fc3", 0.4), (-0.66, 0, 0.1), (0.19, 0.17, 0.12), sub=2)
    ball(w, gilt, (-0.78, 0, 0.34), (0.19, 0.17, 0.17), sub=2)
    tube(w, gilt, [(-0.8, 0, 0.42), (-0.9, 0, 0.72)], [0.075, 0.07], 8)
orb = empty("mirror_ball")
mirror_tiles(orb, ["#7f9bff", "#b7c8ff", "#5a6be0", "#ff8ae2"], 1.0)
face = empty("mirror_ball__eyes", orb, (0.2, -0.93, 0.1))
for dx, r in ((-0.31, 0.32), (0.31, 0.28)):
    eye(face, (dx, 0, 0), r, lid="#3a3f9c", iris="#ff3fa4")
    brow(orb, 0.2 + dx, -1.06, 0.55, 0.25, -0.12 if dx < 0 else 0.12)
ball(orb, mat("#ff2a85", 0.25), (0.24, -0.98, -0.42), (0.2, 0.1, 0.09), sub=2)  # lipstick
ball(orb, mat("#3a0f28"), (0.24, -1.05, -0.42), (0.11, 0.05, 0.03), sub=2)
tube(orb, metal("#ffcf3f", 0.3), [(0.9, -0.3, -0.12), (0.72, -0.86, -0.42), (0.52, -1.0, -0.44)], [0.04, 0.035, 0.035], 8)
ball(orb, mat("#17102e", 0.3), (0.5, -1.02, -0.44), (0.09, 0.07, 0.08), sub=2)
ring(orb, metal("#ffcf3f", 0.35), (0, 0, 0.02), 1.08, 0.09, arc=0.5)
for x in (-1.08, 1.08):
    ball(orb, mat("#ff4f9a", 0.4), (x, 0, 0), (0.2, 0.32, 0.36))

santa = empty("santa_chicken")
snow, suit, furM = mat("#fff8ee"), mat("#e8323c", 0.65), mat("#fffaf0", 0.85)
fuse(santa, snow, [((-0.12, 0, -0.2), (0.8, 0.68, 0.66)), ((0.26, 0, 0.38), (0.7, 0.64, 0.62)), ((-0.86, 0, 0.1), (0.36, 0.28, 0.32))])
fuse(santa, suit, [((-0.14, 0, -0.42), (0.88, 0.76, 0.52)), ((-0.1, -0.02, -0.16), (0.76, 0.68, 0.32))])
for i in range(16):
    a = i / 16 * math.tau
    ball(santa, furM, (-0.12 + math.cos(a) * 0.72, math.sin(a) * 0.62, -0.76), (0.16, 0.15, 0.12), sub=2)
tube(santa, mat("#2b1a3a", 0.4), [(-0.7, -0.52, -0.38), (-0.1, -0.79, -0.42), (0.46, -0.58, -0.38)], [0.085] * 3, 8)
slab(santa, metal("#ffcf3f"), 0.28, 0.24, 0.1, (0.1, -0.8, -0.41))
beak(santa, (0.76, -0.12, 0.28), 0.5, 0.27, "#ffb12e")
for x, z, r in ((0.6, 0.0, 0.2), (0.84, -0.04, 0.2), (0.7, -0.22, 0.17), (0.42, -0.02, 0.15)):  # beard
    ball(santa, furM, (x, -0.4, z), (r, r * 0.8, r))
eyes(santa, (0.34, -0.6, 0.5), ((-0.25, 0.28), (0.29, 0.25)), lid="#d9d3e6", iris="#2a7fd6", brow_up=1.36)
santa_hat(santa, 0.16, 0.92, 1.12)
fuse(santa, mat("#8a5a2e", 0.85), [((-0.86, 0.1, 0.36), (0.46, 0.42, 0.5)), ((-0.6, 0.0, 0.0), (0.2, 0.2, 0.2))], 0.06)  # the sack
slab(santa, mat("#7b3fe0", 0.4), 0.3, 0.28, 0.28, (-1.0, 0.02, 0.86))
slab(santa, mat("#2fce6b", 0.4), 0.26, 0.24, 0.26, (-0.7, 0.0, 0.88))
slab(santa, metal("#ffcf3f"), 0.07, 0.3, 0.3, (-1.0, 0.0, 0.86))
legs(santa, -0.12, -0.84, 0.32, 1.05)
wings(santa, -0.16, 0.76, -0.12, FEATHERS, "#dfe6f5", 0.2)
ginger = empty("ginger_tank")
cookie, icing = "#c4752f", mat("#fff6e6", 0.7)
fuse(ginger, mat(cookie), [((0, 0, 0.55), (0.72, 0.4, 0.62)), ((0, 0, -0.3), (0.62, 0.38, 0.62)),
                           ((-0.72, 0, -0.08), (0.42, 0.28, 0.24)), ((0.72, 0, -0.08), (0.42, 0.28, 0.24)),
                           ((-0.34, 0, -0.95), (0.3, 0.3, 0.36)), ((0.34, 0, -0.95), (0.3, 0.3, 0.36))])
face = empty("ginger_tank__eyes", ginger, (0.08, -0.38, 0.66))
for dx, r in ((-0.26, 0.26), (0.26, 0.23)):
    eye(face, (dx, 0, 0), r, lid="#8f4f1c", iris="#3f8f3a")
    brow(ginger, 0.08 + dx, -0.54, 1.03, 0.2, -0.11 if dx < 0 else 0.11)
tube(ginger, icing, [(-0.6, -0.26, 0.86), (-0.44, -0.3, 1.06), (-0.24, -0.34, 0.98), (-0.06, -0.34, 1.12), (0.14, -0.34, 1.02)], [0.05] * 5, 8)
plate(ginger, mat("#3a0f18"), [(-0.24, 0.36), (0.42, 0.36), (0.3, 0.14), (-0.12, 0.14)], 0.12, (0, -0.42, 0))
for x in (-0.12, 0.06, 0.24):
    slab(ginger, mat("#fffdf6", 0.3), 0.13, 0.1, 0.1, (x, -0.48, 0.32))
for s in (-1, 1):  # a bow tie made of sweets
    plate(ginger, mat("#e8323c", 0.3), [(0, 0.03), (s * 0.3, 0.15), (s * 0.3, -0.15), (0, -0.03)][::s], 0.14, (0.04, -0.42, 0.04))
for z, c in ((-0.24, "#ffcf3f"), (-0.5, "#2fce6b")):
    ball(ginger, mat(c, 0.3), (0.02, -0.4, z), (0.12, 0.08, 0.12), sub=2)
for x in (-0.9, 0.9):
    tube(ginger, icing, [(x, -0.24, 0.1), (x * 0.94, -0.3, -0.08), (x, -0.24, -0.26)], [0.045] * 3, 8)
hook = [(1.08, -0.3, -0.9), (1.08, -0.3, -0.5), (1.08, -0.3, -0.1), (1.08, -0.3, 0.3), (1.14, -0.3, 0.56), (1.34, -0.3, 0.64), (1.48, -0.3, 0.48)]
for i in range(6):
    tube(ginger, mat("#e8323c" if i % 2 else "#fff8ee", 0.4), hook[i:i + 2], [0.1, 0.1], 10)
for x in (-0.36, 0.36):
    tube(ginger, icing, [(x - 0.24, -0.24, -1.02), (x, -0.32, -0.94), (x + 0.24, -0.24, -1.02)], [0.045] * 3, 8)

# ---------------------------------------------------------------- other bosses
dj = empty("dj_mirror")
mirror_tiles(dj, ["#6f7dff", "#c0ccff", "#4b46d6", "#ff6fd8", "#54e8ff"], 1.0, seg=26, rings=16)
black = mat("#17102e", 0.15)
for x, z, k in ((-0.32, 0.22, 1), (0.44, 0.24, 0.94)):  # star shades
    points = [(px * k, pz * k) for px, pz in ((math.cos(i / 10 * math.tau + math.pi / 2) * (0.27 if i % 2 else 0.5), math.sin(i / 10 * math.tau + math.pi / 2) * (0.27 if i % 2 else 0.5)) for i in range(10))]
    plate(dj, metal("#ffcf3f", 0.25), points, 0.16, (x, -0.98, z))
    plate(dj, glow("#ff3fa4"), [(px * 0.74, pz * 0.74) for px, pz in points], 0.1, (x, -1.06, z))
    ball(dj, glow("#ffffff"), (x - 0.09 * k, -1.13, z + 0.11), (0.05, 0.02, 0.07), sub=2)
tube(dj, metal("#ffcf3f", 0.25), [(-0.1, -1.04, 0.24), (0.22, -1.04, 0.25)], [0.05, 0.05], 8)
# a grin full of gold
half = [(0.1 + 0.52 * math.cos(a), -0.3 + 0.42 * math.sin(a)) for a in (math.pi + i / 14 * math.pi for i in range(15))]
plate(dj, mat("#3a0f28"), half, 0.18, (0, -0.94, 0))
for i in range(5):
    slab(dj, metal("#ffcf3f", 0.25) if i == 3 else mat("#fffdf6", 0.3), 0.17, 0.16, 0.1, (-0.26 + i * 0.18, -1.02, -0.38))
ball(dj, mat("#ff6f91", 0.4), (0.12, -1.0, -0.62), (0.22, 0.06, 0.08), sub=2)
# hair as high as the bass is low
fuse(dj, mat("#ff2a85", 0.35), [((-0.4, 0, 0.92), (0.42, 0.44, 0.3)), ((0.04, -0.1, 1.08), (0.52, 0.46, 0.36)), ((0.5, -0.2, 1.2), (0.36, 0.36, 0.3)), ((0.74, -0.24, 1.06), (0.2, 0.24, 0.2))], 0.05)
for y in (-0.46, -0.3):
    tube(dj, mat("#ff8ac0", 0.35), [(-0.5, y, 1.02), (-0.02, y - 0.12, 1.24 - y * 0.1), (0.5, y - 0.18, 1.3)], [0.03, 0.06, 0.03], 8)
ring(dj, metal("#ffcf3f", 0.35), (0, 0.2, 0.05), 1.16, 0.12, arc=0.5)
for x in (-1.14, 1.14):
    ball(dj, black, (x * 0.96, 0, 0), (0.2, 0.46, 0.5))
    ball(dj, mat("#ff2a85", 0.4), (x * 1.06, 0, 0), (0.24, 0.38, 0.42))
    ball(dj, glow("#ffe14a"), (x * 1.12, -0.2, 0), (0.14, 0.22, 0.17), sub=2)
for i in range(11):  # chain
    a = math.pi * (1.14 + i / 10 * 0.72)
    ball(dj, metal("#ffcf3f", 0.25), (math.cos(a) * 0.86, -0.74, 0.0 + math.sin(a) * 0.94), (0.085, 0.07, 0.085), sub=2)
disc(dj, metal("#ffcf3f", 0.25), 0.25, 0.12, (0.0, -0.78, -1.06))
plate(dj, glow("#4ef7ff"), [(0.02, 0.17), (-0.1, -0.02), (-0.01, -0.02), (-0.04, -0.17), (0.1, 0.04), (0.02, 0.04)], 0.08, (0, -0.86, -1.06))
for name, x in (("dj_mirror__wingL", 1.0), ("dj_mirror__wingR", -1.0)):
    w = empty(name, dj, (x, -0.2, -0.62))
    tube(w, mat("#4b46d6", 0.4), [(0, 0, 0), (x * 0.3, -0.2, -0.24), (x * 0.52, -0.3, 0.06)], [0.13, 0.12, 0.11], 10)
    disc(w, black, 0.44, 0.08, (x * 0.58, -0.42, 0.26))
    ring(w, mat("#4a3f78", 0.3), (x * 0.58, -0.46, 0.26), 0.31, 0.015)
    disc(w, glow("#ffe14a"), 0.15, 0.1, (x * 0.58, -0.44, 0.26))
    ball(w, mat("#fffaf0", 0.5), (x * 0.48, -0.44, -0.04), (0.17, 0.16, 0.15), sub=2)

mecha = empty("mecha_rooster")
steel, plateM, coat, fur = metal("#b4c3da", 0.25), metal("#5d6c8c", 0.35), metal("#d8283a", 0.3), mat("#fffaf0", 0.85)
rivet = metal("#ffcf3f", 0.25)
fuse(mecha, coat, [((-0.25, 0, -0.36), (0.94, 0.78, 0.74)), ((-0.96, 0, -0.16), (0.36, 0.34, 0.32))], 0.05)
fuse(mecha, steel, [((0.2, 0, 0.42), (0.7, 0.6, 0.62)), ((0.1, 0, 0.1), (0.56, 0.52, 0.4))], 0.05)
ring(mecha, plateM, (0.2, 0, 0.42), 0.68, 0.035, rot=(0, 0, math.pi / 2))
# a furnace for a belly, buckled in
disc(mecha, plateM, 0.42, 0.24, (-0.02, -0.72, -0.4))
disc(mecha, glow("#ff7a1f"), 0.31, 0.26, (-0.02, -0.74, -0.4))
ball(mecha, glow("#ffe047"), (-0.02, -0.86, -0.48), (0.17, 0.04, 0.13), sub=2)
for dx in (-0.17, 0, 0.17):
    tube(mecha, plateM, [(-0.02 + dx, -0.9, -0.12), (-0.02 + dx, -0.9, -0.68)], [0.035, 0.035], 6)
for i in range(8):
    a = i / 8 * math.tau
    ball(mecha, rivet, (-0.02 + math.cos(a) * 0.37, -0.85, -0.4 + math.sin(a) * 0.37), (0.045, 0.03, 0.045), sub=1)
for i in range(22):
    a = i / 22 * math.tau
    ball(mecha, fur, (-0.25 + math.cos(a) * 0.76, math.sin(a) * 0.62, -0.9), (0.17, 0.16, 0.15), sub=2)
beak(mecha, (0.74, -0.14, 0.42), 0.76, 0.33, "#ffb12e")
for x, z, r in ((0.52, 0.06, 0.24), (0.8, 0.0, 0.25), (0.3, -0.02, 0.2), (0.66, -0.2, 0.23), (0.92, -0.18, 0.17), (0.76, -0.4, 0.16)):
    ball(mecha, fur, (x, -0.42, z), (r, r * 0.8, r))
group = empty("mecha_rooster__eyes", mecha, (0.34, -0.56, 0.62))
eye(group, (-0.24, 0.02, 0), 0.29, lid="#7f8fae", iris="#d9261e")
disc(group, mat("#2a2f45", 0.3), 0.32, 0.2, (0.33, -0.02, 0))
ring(group, rivet, (0.33, -0.12, 0), 0.31, 0.05)
disc(group, glow("#ff3b4e"), 0.19, 0.16, (0.35, -0.12, 0))
ball(group, glow("#ffffff"), (0.4, -0.21, 0.07), (0.05, 0.02, 0.05), sub=1)
brow(mecha, 0.08, -0.8, 1.02, 0.26, -0.14)
brow(mecha, 0.7, -0.78, 1.04, 0.24, 0.14)
santa_hat(mecha, 0.14, 1.06, 1.25)
for y, z in ((0.2, 0.86), (-0.12, 0.7)):  # chimneys, for whoever is on the list
    tube(mecha, mat("#a8483a", 0.8), [(-0.72, y, 0.1), (-0.78, y, z)], [0.17, 0.17], 10, caps=False)
    ring(mecha, fur, (-0.78, y, z), 0.17, 0.08, rot=(math.pi / 2, 0, 0))
    ball(mecha, mat("#2a2030"), (-0.78, y, z), (0.13, 0.13, 0.04), sub=2)
tube(mecha, rivet, [(-1.2, 0, -0.16), (-1.62, 0, -0.16)], [0.08, 0.08], 10)  # he is only wound up
for s in (-1, 1):
    ring(mecha, rivet, (-1.72, 0, -0.16 + s * 0.24), 0.2, 0.075)
for side, y in (("L", -0.8), ("R", 0.8)):
    arm = empty(f"mecha_rooster__wing{side}", mecha, (-0.4, y, -0.12))
    ball(arm, steel, (0, 0, 0), (0.2, 0.16, 0.2), sub=2)
    tube(arm, coat, [(0, 0, 0), (-0.26, y * 0.16, -0.3), (0.0, y * 0.24, -0.5)], [0.15, 0.15, 0.14], 10)
    ball(arm, fur, (0.02, y * 0.24, -0.52), (0.19, 0.17, 0.15), sub=2)
    ring(arm, steel, (0.18, y * 0.24, -0.62), 0.14, 0.06, arc=0.75)
for y in (-0.4, 0.4):
    tube(mecha, plateM, [(-0.25, y, -0.95), (-0.32, y, -1.18), (-0.2, y, -1.4)], [0.16, 0.12, 0.14], 10)
    ball(mecha, mat("#2a2030", 0.35), (-0.08, y, -1.46), (0.36, 0.2, 0.17))
    ring(mecha, fur, (-0.2, y, -1.3), 0.15, 0.07, rot=(math.pi / 2, 0, 0))

circle = empty("perfect_circle")
night, brass = mat("#33124f", 0.2), metal("#ffcf3f", 0.22)
ball(circle, night, (0, 0, 0), (1.0, 1.0, 1.0), sub=5)
ball(circle, mat("#7a3fb0", 0.2), (-0.5, -0.72, 0.5), (0.2, 0.06, 0.11), rot=(0, -0.7, 0), sub=2)
ball(circle, mat("#fffdf6", 0.2), (0.12, -0.62, 0.16), (0.62, 0.44, 0.62), sub=4)
ring(circle, brass, (0.16, -0.86, 0.16), 0.6, 0.07)  # a monocle, of course
for i in range(9):
    ball(circle, brass, (0.76 + math.sin(i * 0.42) * 0.14, -0.72, 0.04 - i * 0.1), (0.035,) * 3, sub=1)
group = empty("perfect_circle__eyes", circle, (0.22, -1.03, 0.14))
disc(group, glow("#ff2a85"), 0.34, 0.1, (0, 0.02, 0))
ring(group, mat("#8a0f4a", 0.3), (0, -0.04, 0), 0.33, 0.04)
disc(group, mat("#160620", 0.15), 0.19, 0.1, (0.03, -0.06, 0))
ball(group, glow("#ffffff"), (0.13, -0.12, 0.13), (0.08, 0.03, 0.08), sub=2)
ball(group, glow("#ffffff"), (-0.08, -0.12, -0.1), (0.035, 0.02, 0.035), sub=1)
bm = bmesh.new()  # a very bored eyelid
bmesh.ops.create_icosphere(bm, subdivisions=4, radius=1)
bmesh.ops.scale(bm, vec=(0.655, 0.5, 0.655), verts=bm.verts)
bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=(0, 0, 0.24), plane_no=(0.12, 0.1, 1), clear_inner=True)
obj(bm, circle, mat("#5a2a86", 0.3), (0.12, -0.62, 0.16))
tube(circle, mat("#1a0a2a", 0.3), [(-0.46, -1.0, 0.66), (0.1, -1.16, 0.86), (0.66, -0.96, 0.98)], [0.05, 0.09, 0.05], 10)
for s in (-1, 1):  # a moustache drawn with a compass
    tube(circle, mat("#1a0a2a", 0.3), [(0.14, -0.98, -0.5), (0.14 + s * 0.24, -0.98, -0.56), (0.14 + s * 0.46, -0.9, -0.44), (0.14 + s * 0.42, -0.9, -0.26), (0.14 + s * 0.3, -0.94, -0.32)],
         [0.075, 0.075, 0.05, 0.035, 0.03], 8)
tube(circle, mat("#ff4f8f", 0.3), [(-0.02, -0.9, -0.7), (0.16, -0.92, -0.76), (0.36, -0.86, -0.68)], [0.03, 0.05, 0.03], 8)
for i in range(18):  # ruff
    a = i / 18 * math.tau
    ball(circle, mat("#fffaf0", 0.7), (math.cos(a) * 0.62, math.sin(a) * 0.62, -0.92 + (i % 2) * 0.08), (0.2, 0.2, 0.13), sub=2)
halo_ring = dict(rot=(1.25, 0.3, 0))
ring(circle, brass, (0, 0, 0), 1.36, 0.06, **halo_ring)
turn = Matrix.Rotation(0.3, 3, "Y") @ Matrix.Rotation(1.25, 3, "X")
for i, (n, c) in enumerate(((3, "#22c3ee"), (4, "#2fce6b"), (5, "#ffbe1a"))):  # shapes it has already caught
    at = turn @ Vector((math.cos(3.5 + i * 1.05) * 1.36, 0, math.sin(3.5 + i * 1.05) * 1.36))
    plate(circle, mat(c, 0.35), [(0.17 * math.cos(k / n * math.tau + 0.5), 0.17 * math.sin(k / n * math.tau + 0.5)) for k in range(n)], 0.16, at)
    ring(circle, glow("#ffd6ef"), at, 0.21, 0.02)
for i in range(7):
    a = i / 7 * math.tau
    c, s = math.cos(a), math.sin(a)
    tube(circle, brass, [(c * 0.42, s * 0.42, 0.92), (c * 0.54, s * 0.54, 1.44)], [0.18, 0.03], 8)
    ball(circle, glow("#ff2a85"), (c * 0.54, s * 0.54, 1.48), (0.09,) * 3, sub=2)
ball(circle, mat("#b0184e", 0.6), (0, 0, 1.02), (0.4, 0.4, 0.26))
flat_ring(circle, mat("#fffaf0", 0.8), (0, 0, 0.92), 0.46, 0.13)

pod = empty("pod")
plate(pod, mat("#6c4a9c", 0.35), [(math.cos(i / 6 * math.tau), math.sin(i / 6 * math.tau)) for i in range(6)], 0.8)
ring(pod, metal("#ffcf3f", 0.3), (0, -0.42, 0), 0.62, 0.1)
disc(pod, glow("#4ef7ff"), 0.42, 0.2, (0, -0.42, 0))
tube(pod, mat("#2a1a55", 0.3), [(0.7, 0, 0), (1.5, 0, 0)], [0.32, 0.26], 14, caps=False)

# ---------------------------------------------------------------- gunship, pickups and hats
gun = empty("gunship")
hullM, trim, leather = mat("#d8574a", 0.5), metal("#ffcf3f", 0.35), mat("#7a4526", 0.6)
fuse(gun, hullM, [((-0.14, 0, 0.16), (1.36, 0.76, 0.74)), ((0.84, 0, 0.08), (0.74, 0.68, 0.64)), ((-1.18, 0, 0.2), (0.6, 0.44, 0.42))], 0.05)
for y, z in ((-0.3, 0.86), (-0.62, 0.56)):
    tube(gun, mat("#f6e3c0", 0.6), [(-1.5, y * 0.55, 0.2 + (z - 0.2) * 0.55), (-0.9, y * 0.94, z * 0.92), (-0.1, y * 1.02, z), (0.3, y * 1.02, z * 0.98)], [0.04, 0.06, 0.07, 0.05], 8)
for x, w in ((-0.72, 0.72), (0.2, 0.78)):
    ring(gun, trim, (x, 0, 0.16), w, 0.07, rot=(0, 0, math.pi / 2))
slab(gun, mat("#4aa3c4", 0.7), 0.42, 0.34, 0.14, (-0.3, -0.72, 0.22))
for dx, dz in ((-0.2, 0.1), (0.2, 0.1), (-0.2, -0.1), (0.2, -0.1)):
    tube(gun, mat("#fff3dc"), [(-0.3 + dx - 0.05, -0.8, 0.22 + dz), (-0.3 + dx + 0.05, -0.8, 0.22 + dz)], [0.022, 0.022], 6)
# the basket, and the one who is supposed to be steering
for x in (-0.62, 0.2):
    tube(gun, mat("#f0d9b0"), [(x, -0.3, -0.36), (x * 0.9 - 0.02, -0.34, -0.72)], [0.035, 0.035], 6)
plate(gun, mat("#b57a3c", 0.85), [(-0.74, 0.2), (0.32, 0.2), (0.2, -0.3), (-0.6, -0.3)], 0.62, (0, -0.1, -0.88))
for z in (-0.7, -0.94):
    tube(gun, leather, [(-0.72, -0.42, z), (0.28, -0.42, z)], [0.05, 0.05], 8)
ball(gun, mat("#ffd84a", 0.7), (-0.2, -0.26, -0.56), (0.24, 0.22, 0.22))
ball(gun, leather, (-0.22, -0.24, -0.46), (0.25, 0.23, 0.16))
for dx in (-0.09, 0.09):
    ball(gun, mat("#fffdf6", 0.2), (-0.16 + dx, -0.45, -0.54), (0.075, 0.05, 0.085), sub=2)
    ball(gun, mat("#140c24", 0.1), (-0.15 + dx, -0.5, -0.54), (0.035, 0.02, 0.045), sub=1)
tube(gun, mat("#ff9a2e"), [(-0.13, -0.46, -0.63), (-0.08, -0.6, -0.65)], [0.05, 0.012], 6)
for x, c in ((-0.86, "#33254f"), (0.42, "#33254f")):  # bombs over the side
    ball(gun, mat(c, 0.25), (x, -0.3, -0.92), (0.16, 0.16, 0.16))
    ball(gun, glow("#ffd23f"), (x + 0.05, -0.32, -0.73), (0.05,) * 3, sub=1)
# the face: a flying cap, goggles pushed up, and a moustache it is very proud of
fuse(gun, leather, [((0.72, 0, 0.44), (0.62, 0.64, 0.4)), ((0.42, -0.2, 0.06), (0.2, 0.52, 0.42))], 0.05)
for x in (0.62, 1.06):
    ring(gun, trim, (x, -0.52, 0.76), 0.18, 0.055)
    ball(gun, mat("#8fe6ff", 0.1, 0.15), (x, -0.5, 0.76), (0.16, 0.08, 0.16), sub=2)
eyes(gun, (0.92, -0.6, 0.2), ((-0.26, 0.29), (0.32, 0.25)), lid="#a83c34", iris="#e88a12", frown=0.14, brow_up=1.4)
ball(gun, mat("#5a0f22"), (1.06, -0.52, -0.36), (0.32, 0.16, 0.15))
for x in (0.92, 1.08, 1.24):
    tube(gun, mat("#fffdf6", 0.3), [(x, -0.66, -0.28), (x, -0.68, -0.42)], [0.07, 0.012], 8, caps=False)
for s in (-1, 1):
    tube(gun, mat("#f6e3c0", 0.7), [(1.08, -0.7, -0.12), (1.08 + s * 0.26, -0.74, -0.2), (1.08 + s * 0.5, -0.62, -0.04), (1.08 + s * 0.54, -0.58, 0.1)], [0.1, 0.12, 0.07, 0.02], 10)
plate(gun, mat("#4aa3c4", 0.6), [(-1.2, 0.4), (-0.75, 0.6), (-1.25, 1.24), (-1.7, 1.2)], 0.16)
plate(gun, mat("#4aa3c4", 0.6), [(-1.2, 0.0), (-0.8, -0.2), (-1.3, -0.75), (-1.7, -0.65)], 0.16)
for name, y in (("gunship__wingL", -0.4), ("gunship__wingR", 0.4)):
    w = empty(name, gun, (-1.72, y * 0.3, 0.2))
    for a in (0.0, math.pi):
        plate(w, trim, [(0.05, 0.02), (0.13, 0.66), (-0.13, 0.66), (-0.05, 0.02)], 0.1).rotation_euler = (0, a, 0)
    ball(w, mat("#2a1a55", 0.3), (0, 0, 0), (0.16, 0.16, 0.16), sub=2)

leafM, stemM = mat("#3fbf4a", 0.6), mat("#6b4a22", 0.8)


def shine(parent, x, z, r=0.16, y=-0.8):
    ball(parent, mat("#ffffff", 0.2, 0.4), (x, y, z), (r, r * 0.4, r * 0.65), rot=(0, -0.6, 0), sub=2)


def smile(parent, x, y, z, k=1.0, cheeks="#ff9ab0"):
    """The face of someone who does not know they are lunch."""
    ink = mat("#2b1622", 0.25)
    for s in (-1, 1):
        ball(parent, ink, (x + s * 0.2 * k, y, z), (0.075 * k, 0.05, 0.1 * k), sub=2)
        ball(parent, mat("#ffffff", 0.2, 0.6), (x + s * 0.2 * k + 0.025 * k, y - 0.045, z + 0.035 * k), (0.028 * k, 0.015, 0.032 * k), sub=1)
        ball(parent, mat(cheeks, 0.6), (x + s * 0.36 * k, y + 0.04, z - 0.12 * k), (0.085 * k, 0.05, 0.05 * k), sub=2)
    tube(parent, ink, [(x - 0.1 * k, y - 0.01, z - 0.1 * k), (x, y - 0.02, z - 0.17 * k), (x + 0.1 * k, y - 0.01, z - 0.1 * k)], [0.026 * k, 0.034 * k, 0.026 * k], 6)


def leaf(parent, material, a, b, w):
    """A folded leaf with a rib."""
    a, b = Vector(a), Vector(b)
    mid = (a + b) / 2 + Vector((0, -0.06, w * 0.3))
    tube(parent, material, [a, a.lerp(mid, 0.6), mid, b], [w * 0.2, w * 0.8, w, 0.02], 8)
    tube(parent, mat("#9be36a", 0.5), [a + Vector((0, -w * 0.4, w * 0.2)), mid + Vector((0, -w * 0.92, w * 0.2)), b], [0.025, 0.03, 0.01], 5)


cherry = empty("fruit_cherry")
for x, z in ((-0.45, -0.35), (0.48, -0.5)):
    ball(cherry, mat("#f0143c", 0.25), (x, 0, z), (0.56, 0.54, 0.54), 0.03)
    shine(cherry, x - 0.24, z + 0.3, 0.13, -0.4)
    smile(cherry, x + 0.04, -0.53, z - 0.02, 0.9)
    tube(cherry, stemM, [(x, 0, z + 0.45), (x * 0.5, 0, 0.5), (0.1, 0, 0.98)], [0.06, 0.055, 0.07], 8)
leaf(cherry, leafM, (0.1, 0, 0.98), (0.86, -0.05, 0.86), 0.2)
ball(cherry, stemM, (0.1, 0, 1.0), (0.13, 0.12, 0.08), sub=2)
orange = empty("fruit_orange")
ball(orange, mat("#ff9417", 0.45), (0, 0, -0.08), (0.95, 0.9, 0.9), 0.04)
shine(orange, -0.44, 0.42, 0.16, -0.66)
leaf(orange, leafM, (0.04, 0, 0.84), (0.74, -0.1, 1.06), 0.2)
smile(orange, 0.06, -0.88, -0.1, 1.5, "#ff6a3c")
for x, z in ((-0.62, -0.3), (-0.5, -0.56), (0.64, -0.42), (0.7, 0.14), (0.5, 0.42)):
    ball(orange, mat("#e87a08", 0.5), (x, -0.9 * math.sqrt(1 - (x / 0.96) ** 2 - ((z + 0.08) / 0.92) ** 2), z), (0.04, 0.03, 0.04), sub=1)
tube(orange, stemM, [(0, 0, 0.75), (0, 0, 1.0)], [0.08, 0.07], 8)
melon = empty("fruit_melon")
arcp = lambda r: [(r * math.cos(a), 0.45 + r * math.sin(a)) for a in (math.pi + i / 16 * math.pi for i in range(17))]
plate(melon, mat("#2f9e4a", 0.5), arcp(1.15), 0.62)
plate(melon, mat("#e9ffd0", 0.5), arcp(1.0), 0.68)
plate(melon, mat("#ff4a5f", 0.45), arcp(0.9), 0.74)
smile(melon, 0, -0.39, 0.1, 1.2, "#ff8a9a")
for x, z in ((-0.62, 0.26), (0.62, 0.26), (-0.34, -0.26), (0.34, -0.26), (0, 0.3)):
    ball(melon, mat("#2b1622", 0.3), (x, -0.38, z), (0.06, 0.04, 0.1), sub=2)
grape = empty("fruit_grape")
for x, z in ((-0.56, 0.4), (0, 0.5), (0.56, 0.4), (-0.3, -0.02), (0.3, -0.02), (0, -0.46), (0.03, -0.88)):
    ball(grape, mat("#8d3fe8" if z < 0.45 else "#a95cff", 0.2), (x, 0, z), (0.37, 0.37, 0.37))
    shine(grape, x - 0.1, z + 0.14, 0.08, -0.3)
tube(grape, stemM, [(0, 0, 0.7), (0.08, 0, 1.08)], [0.08, 0.06], 8)
leaf(grape, leafM, (0, 0, 0.84), (-0.76, -0.1, 0.96), 0.24)
leaf(grape, leafM, (0.02, 0, 0.86), (0.62, -0.1, 0.84), 0.17)
smile(grape, 0.3, -0.36, 0.0, 0.62, "#ff8ad8")
smile(grape, -0.3, -0.36, 0.0, 0.62, "#ff8ad8")
berry = empty("fruit_berry")
fuse(berry, mat("#ff3355", 0.35), [((0, 0, 0.18), (0.82, 0.7, 0.6)), ((0, 0, -0.3), (0.56, 0.5, 0.6)), ((0, 0, -0.78), (0.24, 0.22, 0.24))], 0.06)
smile(berry, 0.02, -0.66, 0.08, 1.2, "#ff8a9a")
shine(berry, -0.46, 0.44, 0.13, -0.52)
for x, z in ((-0.6, 0.12), (-0.2, 0.4), (0.24, 0.42), (0.6, 0.12), (-0.26, -0.34), (0.26, -0.34), (0, -0.56)):
    ball(berry, mat("#ffe27a", 0.4), (x, -0.66 + abs(x) * 0.25 + max(0, -z) * 0.35, z), (0.05, 0.04, 0.08), sub=1)
for i in range(5):
    a = (i - 2) * 0.6
    tube(berry, leafM, [(0, 0, 0.7), (math.sin(a) * 0.6, -0.2, 0.78 + math.cos(a) * 0.18)], [0.14, 0.03], 8)

def five(r):
    return [(z, x) for x, z in star(5, 0.56, r)]


# ---------------------------------------------------------------- special enemies: one silhouette, one trick each
tiki = empty("tiki")
wood, woodDark = mat("#b8713a", 0.75), mat("#7a4524", 0.8)
tube(tiki, wood, [(0, 0, -0.82), (0, 0, -0.7), (0, 0, 0), (0, 0, 0.7), (0, 0, 0.82)], [0.84, 0.96, 0.9, 0.96, 0.84], 28, lump=0.04, caps=False)
for z in (-0.72, 0.72):
    ring(tiki, woodDark, (0, 0, z), 0.95, 0.09, rot=(math.pi / 2, 0, 0))
paint = mat("#ff5d5d", 0.5, 0.1, name="tint")
plate(tiki, paint, [(-0.62, 0.52), (0.78, 0.52), (0.62, 0.22), (0.14, 0.12), (0.08, -0.12), (0.0, 0.12), (-0.46, 0.22)], 0.2, (0, -0.88, 0))
face = empty("tiki__eyes", tiki, (0.08, -0.98, 0.16))
for dx in (-0.34, 0.34):
    eye(face, (dx, 0, 0), 0.3, lid="#7a4524", iris="#ff9a1f")
    ring(tiki, woodDark, (0.08 + dx, -0.9, 0.16), 0.33, 0.05)
plate(tiki, mat("#3a0f18"), [(-0.46, -0.2), (0.64, -0.2), (0.54, -0.58), (-0.36, -0.58)], 0.16, (0, -0.88, 0))
for i in range(4):
    x = -0.3 + i * 0.26
    slab(tiki, mat("#fff6e0", 0.35), 0.2, 0.15, 0.12, (x, -0.98, -0.28 if i % 2 else -0.5))
for x in (-1, 1):
    ball(tiki, woodDark, (x * 0.98, 0, 0.1), (0.18, 0.22, 0.36))
    ring(tiki, metal("#ffcf3f"), (x * 1.08, -0.1, -0.4), 0.17, 0.05)
    tube(tiki, mat("#fff6e0", 0.5), [(0.08 + x * 0.52, -0.84, -0.14), (0.08 + x * 0.66, -0.76, -0.36)], [0.05, 0.05], 6)
for i in range(13):  # grass skirt
    a = math.pi + i / 12 * math.pi
    tube(tiki, mat("#e0b45a" if i % 2 else "#c9973a", 0.9), [(math.cos(a) * 0.95, math.sin(a) * 0.95, -0.7), (math.cos(a) * 1.08, math.sin(a) * 1.08, -1.08)], [0.13, 0.03], 6)
for i, (a, h) in enumerate(((-0.85, 0.24), (-0.42, 0.42), (0, 0.56), (0.42, 0.42), (0.85, 0.24))):
    tube(tiki, leafM if i % 2 else paint, [(a * 0.6, 0, 0.8), (a * 1.0, 0, 0.8 + h * 0.6), (a * 1.35, 0, 0.8 + h)], [0.1, 0.16, 0.03], 8)

shelly = empty("shelly")
shellM, plateG = mat("#3f8f5a", 0.4), mat("#8fd06a", 0.35)
tube(shelly, shellM, [(0, 0, -0.42 + 1.22 * math.sin(k / 8 * math.pi / 2)) for k in range(9)],
     [1.18 * math.cos(k / 8 * math.pi / 2) + 0.03 for k in range(9)], 28, caps=False)
for x, z, r in ((0.0, 0.18, 0.36), (-0.62, -0.02, 0.26), (0.62, -0.02, 0.26), (-0.34, 0.5, 0.2), (0.34, 0.5, 0.2)):
    y = -1.2 * math.sqrt(max(0.05, 1 - (x / 1.2) ** 2 - ((z + 0.42) / 1.25) ** 2))
    n = Vector((x, y * 0.95, z + 0.42)).normalized()
    p = plate(shelly, plateG, [(r * math.cos(i / 6 * math.tau), r * math.sin(i / 6 * math.tau)) for i in range(6)], 0.16, (x, y, z))
    p.rotation_euler = (-n.z * 0.9, 0, math.atan2(n.x, -n.y))
ring(shelly, metal("#ffcf3f"), (0, 0, -0.42), 1.16, 0.13, rot=(math.pi / 2, 0, 0))
for a, z in ((-0.62, 0.66), (0, 0.86), (0.62, 0.66)):
    tube(shelly, mat("#fff0d2", 0.35), [(a * 0.9, 0, z - 0.1), (a * 1.25, 0, z + 0.36)], [0.17, 0.015], 10, caps=False)
ball(shelly, mat("#e8d59a"), (0, 0, -0.5), (1.0, 0.9, 0.2))
head = empty("shelly__head", shelly, (0.95, -0.1, -0.22))
skinG = "#b8e07a"
fuse(head, mat(skinG, 0.55), [((0.06, 0, 0.02), (0.36, 0.3, 0.28)), ((0.42, 0, 0.2), (0.5, 0.44, 0.46))])
for dx, r in ((-0.17, 0.25), (0.27, 0.22)):
    eye(head, (0.4 + dx, -0.38, 0.38), r, lid="#7fb04c", iris="#c9412f")
    ring(head, mat("#5a2a1a", 0.3), (0.4 + dx, -0.42, 0.38), r * 1.12, 0.035)
ball(head, mat("#ff9a8a", 0.6), (0.16, -0.4, 0.06), (0.1, 0.04, 0.07), sub=2)
fuse(head, mat("#fffaf0", 0.85), [((0.28, 0, 0.62), (0.34, 0.36, 0.16)), ((0.02, 0, 0.44), (0.16, 0.36, 0.22))], 0.05)
tube(head, mat("#5a2a1a"), [(0.36, -0.44, 0.02), (0.58, -0.42, -0.04), (0.78, -0.32, 0.04)], [0.03, 0.04, 0.03], 6)
for x in (-0.6, 0.0, 0.55):
    ball(head, mat(skinG, 0.55), (x - 0.95, -0.42, -0.42), (0.24, 0.2, 0.22))

# A wobbly dessert out of a fluted mould, with cream and a berry on top.
jelly = empty("jelly")
goo = mat("#ff5a6e", 0.12, 0.16, name="tint_jelly")
flutes = [(math.cos(i / 10 * math.tau), math.sin(i / 10 * math.tau)) for i in range(10)]
fuse(jelly, goo, [((0, 0, -0.4), (0.84, 0.72, 0.52)), ((0, 0, 0.24), (0.7, 0.6, 0.56))] +
     [((c * 0.74, s * 0.62, -0.5), (0.27, 0.27, 0.42)) for c, s in flutes] +
     [((c * 0.54, s * 0.46, 0.3), (0.21, 0.21, 0.42)) for c, s in flutes], 0.045)
cream = mat("#fff6e6", 0.5)
for r, z in ((0.42, 0.74), (0.29, 0.92), (0.15, 1.06)):
    ring(jelly, cream, (0, 0, z), r * 0.62, r * 0.42, rot=(math.pi / 2, 0, 0))
ball(jelly, mat("#c2185b", 0.2), (0.05, -0.04, 1.22), (0.19, 0.19, 0.18))
ball(jelly, mat("#ffffff", 0.1, 0.5), (-0.02, -0.2, 1.29), (0.05, 0.03, 0.05), sub=2)
ball(jelly, mat("#ffffff", 0.1, 0.5), (-0.62, -0.42, 0.42), (0.05, 0.04, 0.16), rot=(0, 0.2, 0), sub=2)
tube(jelly, mat("#fffaf0", 0.3), [(0, 0, -0.98), (0, 0, -0.86)], [0.7, 1.12], 28, caps=False)
face = empty("jelly__eyes", jelly, (0.08, -0.72, 0.16))
for x, z, r in ((-0.26, 0.02, 0.3), (0.24, 0.16, 0.2), (0.44, -0.2, 0.14)):
    eye(face, (x, 0, z), r, iris="#8a2be2")
tube(jelly, mat("#5a1230"), [(-0.2, -0.95, -0.42), (0.04, -0.99, -0.5), (0.3, -0.95, -0.4)], [0.05, 0.075, 0.05], 8)

pen = empty("penguin")
navy = "#22315e"
fuse(pen, mat(navy, 0.5), [((-0.1, 0, 0.0), (0.66, 0.56, 0.66)), ((0.16, 0, 0.58), (0.52, 0.48, 0.48)), ((-0.62, 0, -0.18), (0.3, 0.24, 0.2))])
ball(pen, mat("#f7fbff"), (0.12, -0.2, -0.08), (0.48, 0.44, 0.52))
ball(pen, mat("#f7fbff"), (0.3, -0.16, 0.5), (0.36, 0.36, 0.34))
beak(pen, (0.6, -0.12, 0.48), 0.4, 0.17, "#ffb12e")
tube(pen, metal("#ffcf3f"), [(-0.32, -0.14, 0.72), (0.2, -0.52, 0.76), (0.68, -0.2, 0.74)], [0.06, 0.07, 0.06], 8)
face = empty("penguin__eyes", pen, (0.34, -0.46, 0.68))
for dx, r in ((-0.22, 0.25), (0.27, 0.22)):
    ring(pen, metal("#ffcf3f"), (0.34 + dx, -0.5, 0.68), r * 1.16, 0.055)
    eye(face, (dx, 0.02, 0), r, lid=navy, iris="#1f8fd6")
ring(pen, mat("#e8323c", 0.7), (0.1, 0, 0.26), 0.52, 0.13, rot=(math.pi / 2, 0.15, 0))
for z in (0.3, 0.1):
    tube(pen, mat("#e8323c", 0.7), [(-0.4, -0.1, 0.24), (-0.9, -0.1, z + 0.12), (-1.3, -0.1, z)], [0.12, 0.12, 0.07], 8)
for name, y in (("penguin__wingL", -0.52), ("penguin__wingR", 0.52)):
    wing(name, pen, (-0.08, y, 0.1), [(0.14, 0.12), (-0.2, 0.14), (-0.66, -0.16), (-0.58, -0.32), (-0.1, -0.2)], "#2f4482", 0.18)
sled = mat("#e8323c", 0.3)
tube(pen, sled, [(-1.0, 0, -0.78), (0.7, 0, -0.78), (1.1, 0, -0.66), (1.26, 0, -0.4)], [0.2, 0.24, 0.18, 0.08], 14)
tube(pen, metal("#cfd3ea"), [(-1.5, 0, -0.78), (-1.0, 0, -0.78)], [0.3, 0.22], 14, caps=False)
ball(pen, glow("#ffb12e"), (-1.5, 0, -0.78), (0.1, 0.22, 0.22), sub=2)
for x in (-0.55, 0.05):
    slab(pen, mat("#fff8ee", 0.4), 0.2, 0.34, 0.1, (x, -0.22, -0.78))

gift = empty("gift")
wrap, ribbon = mat("#7b3fe0", 0.4), metal("#ffcf3f")
slab(gift, wrap, 1.7, 1.15, 1.5, (0, 0, -0.42))
slab(gift, ribbon, 0.34, 1.18, 1.56, (0, 0, -0.42))
for x, z in ((-0.55, -0.2), (0.55, -0.2), (-0.55, -0.7), (0.55, -0.7)):
    plate(gift, mat("#ff8ad8", 0.4), [(px * 0.15, pz * 0.15) for px, pz in star(5, 0.5)], 0.08, (x, -0.76, z))
slab(gift, mat("#1d0f33"), 1.5, 0.36, 1.3, (0, 0, 0.26))
for i in range(6):
    x = -0.62 + i * 0.25
    tube(gift, mat("#fffdf6", 0.3), [(x, -0.7, 0.14), (x, -0.72, 0.36)], [0.1, 0.012], 8, caps=False)
lidG = empty("gift__wingL", gift, (-0.8, 0, 0.42))
slab(lidG, wrap, 1.86, 0.36, 1.66, (0.84, 0, 0.16))
slab(lidG, ribbon, 0.34, 0.39, 1.72, (0.84, 0, 0.16))
for dx, r in ((-0.3, 0.24), (0.3, 0.21)):
    eye(lidG, (0.88 + dx, -0.88, 0.2), r, lid="#5a2ab0", iris="#e8323c")
for sx in (-1, 1):
    ring(lidG, mat("#ffb12e", 0.3), (0.84 + sx * 0.34, 0, 0.56), 0.26, 0.11, squash=0.8)
ball(lidG, ribbon, (0.84, 0, 0.48), (0.18,) * 3)
ball(gift, mat("#ff4f7a", 0.4), (0.5, -0.84, 0.06), (0.24, 0.14, 0.34))

# A bug made of a broken picture: torn rows, a bitten-out side and blocks that drift off.
glitch = empty("glitch")
teal, blue, pink, sun = "#19e6a0", "#12b5c9", "#ff4fb0", "#ffd23f"
for x, z, w, h, color in ((0.18, 0.6, 1.0, 0.24, teal), (0.02, 0.36, 1.5, 0.24, teal), (0.2, 0.12, 1.5, 0.24, teal), (-0.12, -0.12, 1.3, 0.24, blue),
                          (0.14, -0.36, 1.36, 0.24, blue), (0.36, -0.6, 0.76, 0.2, "#3a6be0"),
                          (0.64, 0.84, 0.16, 0.26, teal), (0.8, 1.02, 0.24, 0.2, sun),  # its only feeler
                          (0.1, -0.8, 0.18, 0.24, "#3a6be0"), (0.62, -0.86, 0.18, 0.36, "#3a6be0"),
                          (-0.66, 0.66, 0.24, 0.24, pink), (-1.0, 0.3, 0.18, 0.18, sun), (-0.98, -0.2, 0.26, 0.26, blue), (-0.72, -0.62, 0.2, 0.2, pink), (1.06, -0.2, 0.16, 0.16, pink)):
    slab(glitch, mat(color, 0.35), w, h, 0.16, (x, 0, z)).scale = (1, 3, 1)
face = empty("glitch__eyes", glitch, (0, -0.3, 0.2))
for x, z, r in ((0.04, 0.02, 0.44), (0.62, 0.1, 0.26)):
    slab(face, glow("#ffffff"), r, r, 0.1, (x, 0, z))
    slab(face, mat("#2b1650"), r * 0.5, r * 0.5, 0.1, (x + r * 0.14, -0.06, z - r * 0.08))
for x, z in ((0.1, -0.26), (0.3, -0.34), (0.5, -0.26)):
    slab(glitch, mat("#0a2a3a"), 0.21, 0.12, 0.1, (x, -0.26, z))

bandit = empty("bandit")
fuse(bandit, mat("#3d3a5c", 0.55), [((-0.1, 0, -0.14), (0.68, 0.58, 0.58)), ((0.38, 0, 0.4), (0.54, 0.5, 0.48)), ((-0.8, 0, -0.1), (0.4, 0.2, 0.16))])
ball(bandit, mat("#f7f2ea"), (0.1, -0.22, -0.24), (0.46, 0.42, 0.38))
plate(bandit, mat("#14101f", 0.6), [(-0.2, 0.84), (0.42, 0.74), (1.08, 0.82), (1.0, 0.3), (0.64, 0.22), (0.44, 0.36), (0.22, 0.2), (-0.12, 0.3)], 0.2, (0, -0.44, 0))
face = empty("bandit__eyes", bandit, (0.42, -0.56, 0.52))
for dx, r in ((-0.24, 0.26), (0.3, 0.23)):
    eye(face, (dx, 0, 0), r, lid="#3d3a5c", iris="#ffb400")
tube(bandit, mat("#e8323c", 0.6), [(-0.1, -0.3, 0.02), (0.36, -0.52, -0.06), (0.8, -0.26, 0.02)], [0.1, 0.13, 0.1], 10)
beak(bandit, (0.82, -0.1, 0.32), 0.5, 0.19, "#ffcf3f")
for dx, h in ((-0.02, 1.02), (0.16, 1.14)):
    tube(bandit, mat("#6b63a8"), [(0.24, 0, 0.8), (dx, 0, h)], [0.08, 0.05], 8)
fuse(bandit, mat("#c99a5a", 0.85), [((-0.78, 0.0, 0.46), (0.58, 0.5, 0.52)), ((-0.42, -0.06, 0.12), (0.2, 0.2, 0.2))])
ring(bandit, mat("#e8323c", 0.6), (-0.46, -0.04, 0.16), 0.2, 0.06, rot=(math.pi / 2, 0.7, 0))
plate(bandit, metal("#ffc21a"), [(px * 0.26, pz * 0.26) for px, pz in star(5, 0.5)], 0.1, (-0.8, -0.5, 0.46))
for x, z, a in ((-1.02, 0.94, 0.4), (-0.72, 1.02, -0.3), (-0.5, 0.9, 0.2)):
    disc(bandit, metal("#ffc21a"), 0.19, 0.09, (x, -0.1, z)).rotation_euler = (0.3, a, 0)
legs(bandit, -0.1, -0.62, 0.28)
for name, y in (("bandit__wingL", -0.58), ("bandit__wingR", 0.58)):
    wing(name, bandit, (-0.06, y, -0.04), [(0.26, 0.12), (-0.2, 0.3), (-0.8, 0.2), (-0.56, 0.0), (-0.84, -0.18), (-0.36, -0.28), (0.16, -0.18)], "#5a5590", 0.2)

# ---------------------------------------------------------------- power-ups: a badge you can tell apart by outline alone
def badge(name):
    root = empty(name)
    back = [(1.16 * math.cos(i / 40 * math.tau), 1.16 * math.sin(i / 40 * math.tau)) for i in range(40)]
    plate(root, metal("#ffc21a", 0.22), back, 0.34, (0, 0.2, 0))
    ring(root, mat("#fffdf0", 0.25), (0, -0.02, 0), 1.06, 0.09)
    for i in range(12):
        a = (i + 0.5) / 12 * math.tau
        ball(root, metal("#ffe9a0", 0.2), (math.cos(a) * 1.07, -0.11, math.sin(a) * 1.07), (0.055,) * 3, sub=1)
    ball(root, mat("#ffffff", 0.15, 0.3), (-0.6, -0.12, 0.6), (0.17, 0.04, 0.08), rot=(0, -0.78, 0), sub=2)
    plate(root, mat("#ffffff", 0.3, 0.12, name="tint"), [(x * 0.86, z * 0.86) for x, z in back], 0.34, (0, 0.06, 0))
    return root


inkM, whiteM = mat("#2b1650", 0.3), mat("#fffdf6", 0.25)
b = badge("pow_spread")
for a in (-0.6, 0, 0.6):
    c, d = math.cos(a), math.sin(a)
    tube(b, whiteM, [(-0.6, -0.34, 0), (-0.6 + c * 1.0, -0.34, d * 1.0)], [0.1, 0.15], 10)
    head = plate(b, metal("#ffcf3f"), [(0.36, 0), (-0.18, 0.3), (-0.18, -0.3)], 0.26, (-0.6 + c * 1.2, -0.36, d * 1.2))
    head.rotation_euler = (0, -a, 0)
ball(b, inkM, (-0.62, -0.36, 0), (0.24, 0.2, 0.24))
b = badge("pow_thunder")
zigzag = [(0.2, 0.86), (-0.52, -0.1), (-0.06, -0.1), (-0.24, -0.86), (0.54, 0.2), (0.08, 0.2)]
plate(b, inkM, [(x * 1.2, z * 1.14) for x, z in zigzag], 0.2, (0, -0.26, 0))
plate(b, metal("#ffd62e"), zigzag, 0.34, (0, -0.42, 0))
b = badge("pow_rocket")
shaft = empty("tmp", b)
tube(b, mat("#ff4a3a", 0.3), [(-0.42, -0.4, -0.42), (0.2, -0.4, 0.2)], [0.32, 0.34], 16, caps=False)
tube(b, whiteM, [(0.18, -0.4, 0.18), (0.46, -0.4, 0.46), (0.78, -0.4, 0.78)], [0.34, 0.26, 0.03], 16)
disc(b, metal("#ffcf3f"), 0.2, 0.1, (0.04, -0.74, 0.04))
disc(b, glow("#4ef7ff"), 0.13, 0.12, (0.04, -0.76, 0.04))
for o in ([(-0.62, 0.12), (-0.16, 0.22), (-0.34, -0.1), (-0.72, -0.26)], [(0.12, -0.62), (0.22, -0.16), (-0.1, -0.34), (-0.26, -0.72)]):
    plate(b, inkM, o, 0.16, (0, -0.4, 0))
ball(b, glow("#ffb12e"), (-0.6, -0.4, -0.6), (0.2, 0.18, 0.2), sub=2)
bpy.data.objects.remove(shaft)
b = badge("pow_sonic")
tube(b, whiteM, [(-0.56, -0.4, 0), (-0.2, -0.4, 0), (0.24, -0.4, 0), (0.42, -0.4, 0)], [0.2, 0.24, 0.52, 0.6], 20, caps=False)
ring(b, metal("#ffcf3f"), (0.42, -0.4, 0), 0.6, 0.07, rot=(0, 0, math.pi / 2))
ball(b, inkM, (-0.6, -0.4, 0), (0.17, 0.24, 0.24))
tube(b, inkM, [(-0.3, -0.4, -0.2), (-0.38, -0.4, -0.6)], [0.12, 0.11], 10)
for r in (0.26, 0.46):
    pts = [(0.62 + r * math.cos(a), -0.42, r * math.sin(a)) for a in (-0.8 + i / 8 * 1.6 for i in range(9))]
    tube(b, glow("#fff3b0"), pts, [0.05] * 9, 8)
b = badge("pow_twin")
for x, z, c, l in ((-0.32, 0.34, "#22c3ee", "#8fe6ff"), (0.32, -0.34, "#ff5fa8", "#ffb0d4")):
    tri = [(0.52, 0), (-0.34, 0.44), (-0.34, -0.44)]
    plate(b, mat(c, 0.35), tri, 0.4, (x, -0.4, z))
    plate(b, mat(l, 0.35), [(px * 0.66 - 0.02, pz * 0.66) for px, pz in tri], 0.12, (x, -0.6, z))
    for dx in (-0.12, 0.08):
        eye(b, (x + dx * 1.3, -0.68, z + 0.03), 0.125)
b = badge("pow_boomerang")
for sx in (-1, 1):
    tube(b, metal("#ffcf3f"), [(0, -0.42, 0.52), (sx * 0.34, -0.42, 0.22), (sx * 0.78, -0.42, -0.5)], [0.24, 0.23, 0.13], 12)
    ring(b, mat("#e8323c", 0.4), (sx * 0.52, -0.42, -0.06), 0.21, 0.055, rot=(math.pi / 2, sx * 0.55, 0))
boom = empty("boomerang")
for sx in (-1, 1):
    tube(boom, metal("#ffcf3f"), [(0, 0, 0.5), (sx * 0.4, 0, 0.16), (sx * 0.95, 0, -0.6)], [0.27, 0.25, 0.13], 12)
    ring(boom, mat("#e8323c", 0.4), (sx * 0.62, 0, -0.14), 0.22, 0.07, rot=(math.pi / 2, sx * 0.55, 0))

magnet = empty("item_magnet")
arcm = [(0.62 * math.cos(a), 0, 0.12 + 0.62 * math.sin(a)) for a in (i / 12 * math.pi for i in range(13))]
tube(magnet, mat("#e8323c", 0.25), [(0.62, 0, -0.36)] + arcm + [(-0.62, 0, -0.36)], [0.3] * 15, 14, caps=False)
for x in (-0.62, 0.62):
    tube(magnet, metal("#cfd3ea"), [(x, 0, -0.36), (x, 0, -0.8)], [0.31, 0.31], 14, caps=False)
    tube(magnet, glow("#8ff0ff"), [(x - 0.12, 0, -0.94), (x + 0.1, 0, -1.04), (x - 0.08, 0, -1.14), (x + 0.1, 0, -1.26)], [0.045] * 4, 6)
face = empty("item_magnet__eyes", magnet, (0, -0.3, 0.66))
for dx in (-0.22, 0.22):
    eye(face, (dx * 1.15, 0, 0), 0.26)
tube(magnet, mat("#3a0f28"), [(-0.1, -0.3, 0.42), (0, -0.32, 0.37), (0.1, -0.3, 0.42)], [0.03, 0.04, 0.03], 6)
tnt = empty("item_tnt")
for x, y in ((-0.42, -0.1), (0, -0.3), (0.42, -0.1)):
    tube(tnt, mat("#f0283c", 0.35), [(x, y, -0.85), (x, y, 0.62)], [0.27, 0.27], 16, caps=False)
    ball(tnt, mat("#ffd9c2", 0.7), (x, y, 0.62), (0.26, 0.26, 0.05), sub=2)
    tube(tnt, mat("#d9b98a"), [(x, y, 0.62), (x * 0.5, y, 0.95), (0.1, -0.2, 1.1)], [0.045] * 3, 6)
slab(tnt, inkM, 1.42, 0.5, 0.92, (0, -0.12, -0.12))
face = empty("item_tnt__eyes", tnt, (0, -0.62, -0.06))
for dx in (-0.26, 0.26):
    eye(face, (dx, 0, 0.04), 0.27, lid="#f0283c", iris="#ff7a1f")
    brow(tnt, dx, -0.8, 0.36, 0.22, 0.1 if dx > 0 else -0.1)
plate(tnt, mat("#fffdf6", 0.3), [(-0.26, -0.36), (0.26, -0.36), (0.18, -0.52), (-0.18, -0.52)], 0.08, (0, -0.4, 0))
ball(tnt, glow("#ffd23f"), (0.12, -0.2, 1.18), (0.2,) * 3, sub=2)

# ---------------------------------------------------------------- more treats
banana = empty("fruit_banana")
bend = [(-0.86 + 0.1 * k + 0.09 * k, 0, 0.62 - 1.35 * math.sin((k + 1) / 10 * math.pi) ** 0.9) for k in range(9)]
tube(banana, mat("#ffd92e", 0.4), bend, [0.13, 0.24, 0.32, 0.37, 0.38, 0.37, 0.32, 0.24, 0.13], 14)
ball(banana, stemM, (-0.94, 0, 0.36), (0.12, 0.12, 0.18), sub=2)
ball(banana, mat("#6b4a22"), (0.76, 0, 0.34), (0.1, 0.1, 0.12), sub=2)
shine(banana, -0.42, -0.26, 0.13, -0.32)
smile(banana, 0.02, -0.38, -0.42, 0.95, "#ffb04a")
tube(banana, mat("#e8b80c", 0.45), [(-0.6, -0.26, -0.1), (-0.3, -0.33, -0.62), (0.02, -0.34, -0.74), (0.36, -0.32, -0.6), (0.6, -0.24, -0.06)], [0.02, 0.035, 0.04, 0.035, 0.02], 6)
pine_ = empty("fruit_pineapple")
ball(pine_, mat("#ffae1f", 0.5), (0, 0, -0.32), (0.64, 0.62, 0.78), sub=4)
for row in range(5):
    for k in range(4):
        x, z = -0.42 + k * 0.28 + (row % 2) * 0.14 - 0.06, 0.2 - row * 0.26
        d = 1 - (x / 0.66) ** 2 - ((z + 0.32) / 0.8) ** 2
        if d > 0.12:
            ball(pine_, mat("#d9780f", 0.5), (x, -0.62 * math.sqrt(d), z), (0.075, 0.05, 0.075), sub=2)
for x in (-0.22, 0.26):  # on holiday
    disc(pine_, mat("#17102e", 0.12), 0.23, 0.1, (x, -0.68, -0.14))
    ball(pine_, glow("#ff6fd8"), (x - 0.07, -0.74, -0.07), (0.05, 0.02, 0.035), sub=1)
tube(pine_, mat("#17102e", 0.12), [(-0.6, -0.36, -0.06), (0.02, -0.72, -0.06), (0.62, -0.36, -0.06)], [0.04] * 3, 6)
tube(pine_, mat("#3a1a10"), [(-0.1, -0.68, -0.52), (0.04, -0.68, -0.6), (0.2, -0.66, -0.5)], [0.03, 0.04, 0.03], 6)
for i in range(7):
    a = (i - 3) * 0.36
    tube(pine_, leafM if i % 2 else mat("#2b8f57", 0.6), [(0, 0, 0.32), (math.sin(a) * 0.4, -0.06, 0.78), (math.sin(a) * 0.72, -0.1, 0.72 + math.cos(a) * 0.44)], [0.12, 0.13, 0.02], 8)


def gem(parent, material, r, loc=(0, 0, 0)):
    """A faceted cut stone."""
    bm = bmesh.new()
    rows = [(0.55, 0.62), (1.0, 0.22), (0.0, -1.0)]
    rings = [[bm.verts.new((rr * r * math.cos(k / 8 * math.tau), rr * r * math.sin(k / 8 * math.tau) * 0.8, z * r)) for k in range(8)] for rr, z in rows[:2]]
    tip = bm.verts.new((0, 0, -r))
    bm.faces.new(rings[0])
    for k in range(8):
        bm.faces.new((rings[0][k], rings[1][k], rings[1][(k + 1) % 8], rings[0][(k + 1) % 8]))
        bm.faces.new((rings[1][k], tip, rings[1][(k + 1) % 8]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    o = obj(bm, parent, material, loc)
    for p in o.data.polygons:
        p.use_smooth = False
    return o


diamond = empty("fruit_gem")
gem(diamond, mat("#38d9ff", 0.08, 0.12), 1.05, (0, 0, 0.15))
shine(diamond, -0.3, 0.44, 0.14, -0.78)

egg = empty("egg")
turn = [i / 16 * math.pi for i in range(17)]
tube(egg, mat("#fff1d0", 0.35), [(0, 0, 0.06 - 1.08 * math.cos(a)) for a in turn],
     [max(0.01, 0.86 * math.sin(a) * (1 - 0.14 * -math.cos(a))) for a in turn], 32, caps=False)
for x, z, r in ((-0.56, -0.2, 0.13), (0.5, -0.5, 0.17), (-0.36, -0.62, 0.12)):
    ball(egg, mat("#ff8a5c", 0.5), (x, -0.52, z), (r, 0.2, r), sub=2)
face = empty("egg__eyes", egg, (0.04, -0.72, 0.1))
for side, r in ((-1, 0.3), (1, 0.26)):
    eye(face, (side * 0.3, 0, 0), r, lid="#e0c89a", iris="#d9531e")
    brow(egg, 0.04 + side * 0.3, -0.94, 0.52, 0.24, side * 0.13)
plate(egg, mat("#3a0f28"), [(-0.26, -0.24), (0.36, -0.24), (0.24, -0.5), (-0.14, -0.5)], 0.14, (0, -0.76, 0))
for x in (-0.14, 0.05, 0.24):
    tube(egg, mat("#fffdf6", 0.3), [(x, -0.84, -0.25), (x, -0.85, -0.39)], [0.08, 0.012], 6, caps=False)
crack = [(-0.52, 0.62), (-0.34, 0.76), (-0.2, 0.6), (-0.02, 0.78), (0.14, 0.62), (0.32, 0.78), (0.46, 0.64)]
tube(egg, mat("#6b4a22"), [(x, -0.86 * math.sqrt(max(0.05, 1 - ((z - 0.06) / 1.1) ** 2 - (x / 0.8) ** 2)) - 0.02, z) for x, z in crack], [0.03] * 7, 6)

# Hats: base at z=0, worn on top of the hero.
party = empty("hat_party")
tube(party, mat("#ff4f9a", 0.5), [(0, 0, 0), (0, 0, 1.0)], [0.46, 0.04], 18, caps=False)
for z in (0.22, 0.52):
    ring(party, mat("#ffe14a", 0.4), (0, 0, z), 0.46 - z * 0.42, 0.05, rot=(math.pi / 2, 0, 0))
ball(party, mat("#38d9ff", 0.6), (0, 0, 1.04), (0.16, 0.16, 0.16), 0.05)
propeller = empty("hat_propeller")
for i, c in enumerate(("#ff5c5c", "#ffd23f", "#38b6ff", "#4fe88a")):
    ball(propeller, mat(c, 0.6), (-0.27 + i * 0.18, 0, 0.1), (0.24, 0.5 - abs(i - 1.5) * 0.06, 0.38 - abs(i - 1.5) * 0.05), sub=2)
ball(propeller, mat("#ff5c5c", 0.6), (0.52, -0.05, 0.02), (0.36, 0.4, 0.07))
tube(propeller, metal("#cfd3ea", 0.3), [(0, 0, 0.4), (0, 0, 0.66)], [0.05, 0.05], 8)
w = empty("hat_propeller__wingL", propeller, (0, 0, 0.68))
slab(w, mat("#ffd23f", 0.4), 1.0, 0.09, 0.2)
top = empty("hat_top")
tube(top, mat("#2b1a4a", 0.4), [(0, 0, 0), (0, 0, 0.85)], [0.4, 0.46], 20, caps=False)
tube(top, mat("#2b1a4a", 0.4), [(0, 0, -0.03), (0, 0, 0.05)], [0.72, 0.72], 24, caps=False)
tube(top, mat("#ff4f86", 0.4), [(0, 0, 0.07), (0, 0, 0.24)], [0.425, 0.435], 20, caps=False)
viking = empty("hat_viking")
ball(viking, metal("#9fb0c9", 0.3), (0, 0, 0.06), (0.56, 0.52, 0.44))
ring(viking, metal("#c98a2b", 0.4), (0, 0, 0.04), 0.54, 0.09, rot=(math.pi / 2, 0, 0))
for sx in (-1, 1):
    tube(viking, mat("#fff2d6", 0.4), [(sx * 0.48, 0, 0.18), (sx * 0.85, 0, 0.3), (sx * 0.92, 0, 0.78)], [0.17, 0.13, 0.02], 10)
wizard = empty("hat_wizard")
tube(wizard, mat("#5a3fe0", 0.6), [(0, 0, 0), (-0.02, 0, 0.55), (-0.2, 0, 1.0), (-0.5, 0, 1.18)], [0.44, 0.27, 0.13, 0.03], 18, caps=False)
tube(wizard, mat("#5a3fe0", 0.6), [(0, 0, -0.03), (0, 0, 0.05)], [0.78, 0.74], 24, caps=False)
tube(wizard, metal("#ffcf3f", 0.35), [(0, 0, 0.07), (0, 0, 0.19)], [0.445, 0.41], 18, caps=False)
plate(wizard, mat("#ffe14a", 0.3, 0.4), [(x * 0.15, z * 0.15) for x, z in five(1)], 0.08, (0.02, -0.36, 0.42))


def chef_hat(parent):
    fuse(parent, mat("#ffffff", 0.8), [((x, 0, z), (r, r, r * 0.8)) for x, z, r in ((-0.32, 0.6, 0.34), (0.32, 0.6, 0.34), (0, 0.72, 0.4), (0, 0.4, 0.38))], 0.06)
    tube(parent, mat("#f1f4ff", 0.7), [(0, 0, 0), (0, 0, 0.36)], [0.42, 0.42], 20, caps=False)


chef_hat(empty("hat_chef"))
crown = empty("hat_crown")
goldM = metal("#ffc21a", 0.22)
ring(crown, goldM, (0, 0, 0.08), 0.46, 0.13, rot=(math.pi / 2, 0, 0))
for i in range(6):
    a = i / 6 * math.tau
    tube(crown, goldM, [(math.cos(a) * 0.46, math.sin(a) * 0.46, 0.1), (math.cos(a) * 0.54, math.sin(a) * 0.54, 0.62)], [0.17, 0.03], 8)
    ball(crown, mat(["#ff2a55", "#38d9ff", "#4fe88a"][i % 3], 0.2, 0.2), (math.cos(a) * 0.55, math.sin(a) * 0.55, 0.66), (0.09,) * 3, sub=2)


def cowboy_hat(parent):
    leather = mat("#a8622c", 0.6)
    tube(parent, leather, [(0, 0, 0), (0, 0, 0.35), (0, 0, 0.62), (0, 0, 0.7)], [0.47, 0.42, 0.36, 0.2], 20, caps=False)
    for sx in (-1, 1):
        ball(parent, leather, (sx * 0.2, 0, 0.62), (0.22, 0.34, 0.16), sub=3)
        tube(parent, leather, [(0, 0, 0.02), (sx * 0.6, 0, 0.02), (sx * 0.98, 0, 0.26)], [0.2, 0.17, 0.09], 12)
    ball(parent, leather, (0, 0, 0.02), (0.82, 0.62, 0.09))
    tube(parent, mat("#e8323c", 0.5), [(0, 0, 0.09), (0, 0, 0.22)], [0.48, 0.46], 20, caps=False)
    plate(parent, metal("#ffcf3f", 0.3), [(x * 0.17, z * 0.17) for x, z in five(1)], 0.08, (0, -0.49, 0.18))


cowboy_hat(empty("hat_cowboy"))
cake = empty("hat_cake")
tube(cake, mat("#ffb3d1", 0.6), [(0, 0, 0), (0, 0, 0.42)], [0.56, 0.54], 22, caps=False)
ball(cake, mat("#fffaf0", 0.5), (0, 0, 0.42), (0.6, 0.58, 0.13))
for i in range(9):
    a = i / 9 * math.tau
    ball(cake, mat("#fffaf0", 0.5), (math.cos(a) * 0.53, math.sin(a) * 0.52, 0.33 - (i % 3) * 0.05), (0.13, 0.13, 0.17), sub=2)
    ball(cake, mat(["#38d9ff", "#ffe14a", "#4fe88a"][i % 3], 0.4), (math.cos(a) * 0.36, math.sin(a) * 0.34, 0.54), (0.06,) * 3, sub=2)
tube(cake, mat("#38b6ff", 0.5), [(0, 0, 0.45), (0, 0, 0.9)], [0.08, 0.08], 10)
ball(cake, glow("#ffd23f"), (0, 0, 1.06), (0.11, 0.11, 0.17), sub=2)
halo = empty("hat_halo")
ring(halo, glow("#ffe98a"), (0, 0, 0.42), 0.55, 0.1, rot=(math.pi / 2 - 0.35, 0, 0))
HATS = ["hat_party", "hat_propeller", "hat_chef", "hat_viking", "hat_top", "hat_wizard", "hat_crown", "hat_cowboy", "hat_cake", "hat_halo"]

# ---------------------------------------------------------------- costumes: headgear, arms, and both together as the pickup
def tails(parent, color, x, z, moving=None):
    """Two loose ends of cloth behind a knot. With a name they become parts the game can flutter."""
    ball(parent, mat(color, 0.6), (x, 0, z), (0.16, 0.2, 0.16), sub=2)
    for side, drop in (("wingL", 0.06), ("wingR", -0.3)):
        end = empty(f"{moving}__{side}", parent, (x, 0, z)) if moving else parent
        dx, dz = (0, 0) if moving else (x, z)
        plate(end, mat(color, 0.6), [(dx, dz + 0.1), (dx - 0.5, dz + 0.2 + drop), (dx - 1.05, dz + 0.16 + drop), (dx - 0.92, dz + drop),
                                     (dx - 1.08, dz - 0.16 + drop), (dx - 0.5, dz - 0.08 + drop), (dx, dz - 0.1)], 0.1)


def headband(parent, moving=None):
    band = ring(parent, mat("#f0283c", 0.55), (0, 0, 0.68), 0.7, 0.07, rot=(math.pi / 2, 0, 0), squash=0.92)
    band.scale = (1, 2.0, 1)
    tails(parent, "#f0283c", -0.76, 0.68, moving)


def machine_gun(parent):
    steel, dark = metal("#7d86a8", 0.3), mat("#38304f", 0.45)
    slab(parent, dark, 1.0, 0.42, 0.36, (0.1, 0, 0))
    slab(parent, mat("#5f8a4a", 0.6), 0.5, 0.46, 0.4, (0.1, -0.04, -0.36))
    tube(parent, steel, [(0.55, 0, 0.04), (1.35, 0, 0.04)], [0.17, 0.17], 14, caps=False)
    for x in (0.72, 0.92, 1.12):
        ring(parent, dark, (x, 0, 0.04), 0.18, 0.035, rot=(0, 0, math.pi / 2))
    tube(parent, dark, [(1.3, 0, 0.04), (1.75, 0, 0.04)], [0.09, 0.09], 12, caps=False)
    tube(parent, steel, [(1.66, 0, 0.04), (1.86, 0, 0.04)], [0.12, 0.16], 14, caps=False)
    plate(parent, mat("#a8622c", 0.6), [(-0.36, 0.14), (-0.36, -0.12), (-0.95, -0.32), (-0.95, 0.1)], 0.24)
    tube(parent, dark, [(-0.2, 0, 0.26), (0.0, 0, 0.42), (0.34, 0, 0.42), (0.46, 0, 0.24)], [0.05] * 4, 8)
    for i in range(7):  # the ammo belt
        a = i / 6
        x, z = 0.0 - 0.75 * a, 0.02 - 1.0 * a + 0.42 * a * a
        tube(parent, metal("#ffc21a", 0.25), [(x - 0.03, -0.24, z + 0.11), (x + 0.03, -0.42, z - 0.05)], [0.075, 0.05], 8)


def kabuto(parent):
    lacquer, trim = mat("#c4243c", 0.35), metal("#ffc93a", 0.22)
    ball(parent, mat("#3b3f7a", 0.35), (0, 0, 0.06), (0.62, 0.58, 0.5))
    for z, r in ((0.0, 0.66), (-0.13, 0.78), (-0.26, 0.9)):
        tube(parent, lacquer, [(0, 0, z + 0.1), (0, 0, z - 0.05)], [r - 0.1, r], 24, caps=False)
    ring(parent, trim, (0, 0, 0.09), 0.61, 0.06, rot=(math.pi / 2, 0, 0))
    ball(parent, trim, (0, 0, 0.58), (0.1, 0.1, 0.1), sub=2)
    for sx in (-1, 1):
        plate(parent, trim, [(sx * 0.04, 0.14), (sx * 0.34, 0.42), (sx * 0.5, 0.78), (sx * 0.48, 1.22), (sx * 0.76, 0.76), (sx * 0.6, 0.32), (sx * 0.28, 0.06)][::sx], 0.12, (0, -0.6, 0.06))
    disc(parent, trim, 0.17, 0.14, (0, -0.64, 0.2))


def katana(parent):
    tube(parent, mat("#3b3f7a", 0.6), [(-0.42, 0, -0.03), (0.2, 0, 0)], [0.1, 0.1], 10)
    for x in (-0.3, -0.14, 0.02):
        ring(parent, mat("#fff4dc", 0.5), (x, 0, -0.02), 0.1, 0.025, rot=(0, 0.5, math.pi / 2))
    ring(parent, metal("#ffc93a", 0.22), (0.24, 0, 0), 0.15, 0.07, rot=(0, 0, math.pi / 2))
    spine = [(0.26 + i * 0.25, 0.1 + 0.018 * i * i / 2) for i in range(8)]
    edge = [(x + 0.03, z - 0.2 + 0.004 * i) for i, (x, z) in enumerate(spine)]
    plate(parent, metal("#e4ecff", 0.15), spine + [(2.3, 0.62)] + edge[::-1], 0.1)
    plate(parent, glow("#dff6ff"), [(x, z + 0.07) for x, z in edge] + [(2.26, 0.58)] + edge[::-1], 0.13)


def hood(parent, moving=None):
    cloth = mat("#4a4fa0", 0.7)
    for cut, keep in ((0.46, 1), (-0.1, -1)):  # open around the eyes
        bm = bmesh.new()
        bmesh.ops.create_icosphere(bm, subdivisions=4, radius=1)
        bmesh.ops.scale(bm, vec=(0.98, 0.76, 1.0), verts=bm.verts)
        bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=(0, 0, cut), plane_no=(0, 0, keep), clear_inner=True)
        obj(bm, parent, cloth)
        ring(parent, mat("#7f86e0", 0.6), (0, 0, cut), 0.98 * math.sqrt(1 - cut * cut), 0.055, rot=(math.pi / 2, 0, 0), squash=0.78)
    tails(parent, "#4a4fa0", -0.92, 0.46, moving)


def kunai(parent):
    plate(parent, metal("#dfe6ff", 0.18), [(1.2, 0), (0.24, 0.36), (0.0, 0), (0.24, -0.36)], 0.2)
    plate(parent, mat("#ffffff", 0.3, 0.3), [(1.02, 0.02), (0.3, 0.24), (0.2, 0.02)], 0.24)
    tube(parent, mat("#3a2f66", 0.6), [(0.08, 0, 0), (-0.62, 0, 0)], [0.11, 0.11], 10)
    ring(parent, metal("#dfe6ff", 0.2), (-0.82, 0, 0), 0.2, 0.07)


def fried_egg(parent, x=0, y=0, k=1.0):
    fuse(parent, mat("#fffdf4", 0.4), [((x + dx * k, y, z * k), (r * k, 0.16 * k, r * k)) for dx, z, r in
                                       ((0, 0, 0.62), (0.44, 0.24, 0.4), (-0.4, 0.34, 0.38), (-0.3, -0.42, 0.42), (0.36, -0.4, 0.36))], 0.06 * k)
    ball(parent, mat("#ffb51f", 0.2), (x, y - 0.14 * k, 0), (0.36 * k, 0.22 * k, 0.36 * k))
    ball(parent, mat("#ffffff", 0.2, 0.5), (x - 0.12 * k, y - 0.34 * k, 0.14 * k), (0.08 * k, 0.04 * k, 0.06 * k), sub=2)


def frying_pan(parent):
    iron = mat("#4a4468", 0.35)
    tube(parent, mat("#d9483a", 0.5), [(-0.3, 0, 0), (0.55, 0, 0)], [0.12, 0.09], 12)
    disc(parent, iron, 0.74, 0.26, (1.25, 0, 0))
    ring(parent, metal("#aab2d0", 0.25), (1.25, -0.08, 0), 0.72, 0.08)
    fried_egg(parent, 1.25, -0.2, 0.6)


def revolver(parent):
    steel = metal("#c3cbe6", 0.22)
    plate(parent, mat("#8a4a26", 0.55), [(0.12, 0.08), (-0.26, 0.12), (-0.5, -0.62), (-0.12, -0.68)], 0.24)
    slab(parent, steel, 0.7, 0.34, 0.26, (0.2, 0, 0.12))
    tube(parent, steel, [(0.5, 0, 0.2), (1.45, 0, 0.2)], [0.12, 0.12], 14, caps=False)
    tube(parent, metal("#8790b5", 0.3), [(0.06, 0, 0.12), (0.5, 0, 0.12)], [0.24, 0.24], 8, caps=False)
    tube(parent, steel, [(-0.14, 0, 0.24), (-0.28, 0, 0.44)], [0.07, 0.05], 8)
    ring(parent, steel, (0.16, 0, -0.18), 0.15, 0.04)


def costume(name, head, head_at, arms, arms_at, arms_turn, size=0.8):
    root = empty(name)
    for part, build, loc, turn, scale in (("arms", arms, arms_at, arms_turn, size), ("head", head, head_at, 0, 0.95)):
        holder = empty(f"{name}__{part}", root, loc)
        holder.rotation_euler, holder.scale = (0, turn, 0), (scale,) * 3
        build(holder)


headband(empty("headband"), "headband")
hood(empty("hood"), "hood")
for build in (machine_gun, kabuto, katana, kunai, fried_egg, frying_pan, revolver):
    build(empty(build.__name__))
costume("pow_commando", headband, (0.3, -0.1, -0.1), machine_gun, (-0.25, -0.3, -0.3), -0.35, 0.85)
costume("pow_samurai", kabuto, (0, -0.5, 0.0), katana, (-0.95, -1.6, -0.7), -0.3, 0.95)
costume("pow_ninja", hood, (0, 0.1, 0.15), kunai, (-0.3, -0.95, -0.35), -0.6, 0.85)
costume("pow_chef", chef_hat, (0.1, 0, 0.05), frying_pan, (-0.95, -0.4, -0.7), -0.25, 0.9)
costume("pow_cowboy", cowboy_hat, (0, 0, 0.15), revolver, (-0.45, -0.4, -0.55), -0.2, 0.95)

slash = empty("slash")
for color, thin, y in (("#8fe0ff", 0.42, 0.05), ("#ffffff", 0.24, -0.05)):
    arc = [i / 20 * 2.7 - 1.35 for i in range(21)]
    outer = [(math.cos(a), math.sin(a)) for a in arc]
    inner = [(math.cos(a) - thin * math.cos(a / 1.35 * math.pi / 2), math.sin(a) * 0.98) for a in arc[1:-1]]
    plate(slash, glow(color), outer + inner[::-1], 0.04, (0, y, 0))
COSTUMES = ["pow_commando", "pow_samurai", "pow_ninja", "pow_chef", "pow_cowboy"]

# ---------------------------------------------------------------- letters and capsules
STROKES = {
    "s": [[(0.46, 0.5), (0.3, 0.68), (0.06, 0.76), (-0.2, 0.74), (-0.4, 0.6), (-0.46, 0.4), (-0.36, 0.2), (0, 0.02), (0.34, -0.14), (0.47, -0.36), (0.42, -0.58), (0.2, -0.74), (-0.06, -0.77), (-0.32, -0.7), (-0.5, -0.5)]],
    "h": [[(-0.44, 0.74), (-0.44, -0.74)], [(0.44, 0.74), (0.44, -0.74)], [(-0.44, 0), (0.44, 0)]],
    "a": [[(-0.52, -0.74), (0, 0.76), (0.52, -0.74)], [(-0.3, -0.24), (0.3, -0.24)]],
    "p": [[(-0.4, -0.74), (-0.4, 0.72), (0.08, 0.72), (0.32, 0.64), (0.45, 0.47), (0.45, 0.27), (0.32, 0.1), (0.08, 0.02), (-0.36, 0.02)]],
    "e": [[(0.42, 0.72), (-0.4, 0.72), (-0.4, -0.72), (0.42, -0.72)], [(-0.4, 0), (0.28, 0)]],
}
for (letter, strokes), c in zip(STROKES.items(), ("#ff4f7a", "#ff9a2e", "#ffd23f", "#4fe88a", "#38b6ff")):
    root = empty(f"letter_{letter}")
    for points in strokes:
        tube(root, mat(c, 0.25), [(x, 0, z) for x, z in points], [0.24] * len(points), 14)
double = empty("item_double")
for points in ([(-0.98, 0.3), (-0.3, -0.62)], [(-0.3, 0.3), (-0.98, -0.62)],
               [(0.08, 0.42), (0.36, 0.72), (0.74, 0.6), (0.8, 0.26), (0.12, -0.6), (0.92, -0.62)]):
    tube(double, mat("#4fe88a", 0.25), [(x, 0, z) for x, z in points], [0.19] * len(points), 12)
capsule = empty("capsule")
ball(capsule, mat("#ff4f9a", 0.2), (0, 0, 0), (0.9, 0.9, 0.9), sub=4)
dome = [i / 8 * math.pi / 2 for i in range(9)]
tube(capsule, mat("#fff8ec", 0.15), [(0, 0, 0.94 * math.sin(a)) for a in dome], [max(0.02, 0.94 * math.cos(a)) for a in dome], 32, caps=False)
ring(capsule, metal("#ffc21a", 0.22), (0, 0, 0), 0.94, 0.1, rot=(math.pi / 2, 0, 0))
plate(capsule, metal("#ffcf3f", 0.25), [(x * 0.42, z * 0.42) for x, z in five(1)], 0.2, (0, -0.94, 0))
shine(capsule, -0.4, 0.56, 0.16, -0.68)

# ---------------------------------------------------------------- bullets and icons
spike = empty("spike")
ball(spike, mat("#f0143c", 0.35), (0, 0, 0), (0.7, 0.7, 0.7), sub=3)
bm = bmesh.new()
bmesh.ops.create_icosphere(bm, subdivisions=1, radius=1)
tips = [v.co.copy() for v in bm.verts]
bm.free()
for d in tips:
    tube(spike, mat("#ff3a58", 0.35), [d * 0.5, d * 1.18], [0.27, 0.02], 8, caps=False)



def coin(name, face):
    root = empty(name)
    disc(root, metal("#ffb400", 0.2), 0.94, 0.36)
    ring(root, metal("#ffc93a", 0.18), (0, 0, 0), 0.96, 0.14)
    disc(root, mat(face, 0.3), 0.8, 0.44)
    for i in range(16):
        a = i / 16 * math.tau
        ball(root, metal("#ffe9a0", 0.2), (math.cos(a) * 0.96, -0.13, math.sin(a) * 0.96), (0.045,) * 3, sub=1)
    return root


plate(coin("coin", "#ffcf3f"), mat("#fff6c8", 0.25), [(x * 0.56, z * 0.56) for x, z in five(1)], 0.22, (0, -0.24, 0))
gem(coin("coin_gem", "#ff4f9a"), mat("#ffd0ea", 0.08, 0.1), 0.52, (0, -0.3, 0.08))
ice = coin("coin_ice", "#2f9be8")
for k in range(3):
    a = k / 3 * math.pi + math.pi / 2
    c, d = math.cos(a), math.sin(a)
    tube(ice, mat("#f2fdff", 0.15, 0.1), [(-c * 0.56, -0.28, -d * 0.56), (c * 0.56, -0.28, d * 0.56)], [0.075, 0.075], 8)
    for e in (-1, 1):
        for b in (-0.7, 0.7):
            tube(ice, mat("#f2fdff", 0.15, 0.1), [(e * c * 0.32, -0.28, e * d * 0.32), (e * c * 0.32 + e * 0.2 * math.cos(a + b), -0.28, e * d * 0.32 + e * 0.2 * math.sin(a + b))], [0.05, 0.05], 6)

bomb = empty("bomb")
ball(bomb, mat("#33254f", 0.25), (0, 0, 0), (1, 1, 1), sub=4)
ring(bomb, glow("#ff3b4e"), (0, 0, 0), 1.0, 0.1, rot=(math.pi / 2, 0, 0))
ball(bomb, mat("#fffdf6", 0.2), (-0.52, -0.66, 0.52), (0.17, 0.07, 0.11), rot=(0, -0.6, 0), sub=2)
for x in (-0.3, 0.32):
    eye(bomb, (x, -0.86, 0.28), 0.24, lid="#33254f", iris="#ff3b4e")
    brow(bomb, x, -1.0, 0.6, 0.22, 0.1 if x > 0 else -0.1)
plate(bomb, mat("#fffdf6", 0.3), [(-0.34, -0.24), (0.38, -0.24), (0.26, -0.48), (-0.22, -0.48)], 0.12, (0, -0.88, 0))
for x in (-0.12, 0.02, 0.16):
    tube(bomb, mat("#33254f", 0.3), [(x, -0.96, -0.24), (x, -0.95, -0.48)], [0.02, 0.02], 5)
tube(bomb, metal("#8f8ab3", 0.4), [(0, 0, 0.9), (0, 0, 1.12)], [0.28, 0.28], 12, caps=False)
tube(bomb, mat("#f0d9b0"), [(0, 0, 1.1), (0.1, 0, 1.35), (0.32, 0, 1.45)], [0.06, 0.06, 0.05], 8)
ball(bomb, glow("#ffd23f"), (0.36, 0, 1.47), (0.17, 0.17, 0.17), sub=2)

missile = empty("missile")
tube(missile, mat("#f0143c", 0.35), [(-0.7, 0, 0), (0.5, 0, 0)], [0.42, 0.42], 16, caps=False)
tube(missile, mat("#fff2e0", 0.3), [(0.48, 0, 0), (0.9, 0, 0), (1.3, 0, 0)], [0.42, 0.32, 0.05], 16)
for a in range(4):
    fin = plate(missile, mat("#8e0f2c", 0.4), [(-0.95, 0.85), (-0.45, 0.36), (-0.45, -0.1), (-0.85, 0.2)], 0.12)
    fin.rotation_euler = (a * math.pi / 2, 0, 0)
for y in (-0.36, 0.36):  # a shark, more or less
    ball(missile, mat("#fffdf6", 0.2), (0.34, y, 0.17), (0.17, 0.09, 0.15), sub=2)
    ball(missile, mat("#140c24", 0.1), (0.4, y * 1.2, 0.15), (0.08, 0.05, 0.08), sub=2)
    plate(missile, mat("#5a0f22"), [(0.14, -0.1), (0.94, -0.02), (0.8, -0.2), (0.2, -0.26)], 0.06, (0, y * 0.94, 0))
    for x in (0.28, 0.46, 0.64):
        tube(missile, mat("#fffdf6", 0.3), [(x, y * 1.06, -0.06), (x + 0.02, y * 1.06, -0.19)], [0.07, 0.01], 5, caps=False)
ball(missile, glow("#ffb12e"), (-0.85, 0, 0), (0.3, 0.24, 0.24), sub=2)

ICONS = ["heart", "shield", "bolt", "trophy", "clock", "flame", "hand"]
heart = empty("heart")
fuse(heart, mat("#ff2f5e", 0.25), [((sx * 0.4 * (1 - k * 0.9), 0, 0.3 - k * 0.98), (0.52 - k * 0.42, 0.42 - k * 0.3, 0.5 - k * 0.38))
                                   for sx in (-1, 1) for k in (0, 0.2, 0.4, 0.6, 0.8, 1.0)], 0.04)
ball(heart, mat("#ffffff", 0.2, 0.5), (-0.5, -0.36, 0.5), (0.2, 0.05, 0.12), rot=(0, -0.6, 0), sub=2)
ball(heart, mat("#ffffff", 0.2, 0.5), (-0.7, -0.27, 0.26), (0.06, 0.03, 0.07), sub=2)
ball(heart, mat("#ff8aa8", 0.3), (0.44, -0.36, 0.5), (0.22, 0.05, 0.16), sub=2)
shield = empty("shield")
crest = [(0, 1.05), (0.42, 0.86), (0.9, 0.8), (0.86, 0.05), (0.55, -0.6), (0, -1.05), (-0.55, -0.6), (-0.86, 0.05), (-0.9, 0.8), (-0.42, 0.86)]
plate(shield, mat("#e8f4ff", 0.3), crest, 0.5)
plate(shield, metal("#ffc93a", 0.22), [(x * 0.84, z * 0.84) for x, z in crest], 0.3, (0, -0.16, 0))
plate(shield, mat("#26b6ee", 0.25), [(x * 0.72, z * 0.72) for x, z in crest], 0.3, (0, -0.24, 0))
plate(shield, mat("#fffdf6", 0.25), [(x * 0.4, z * 0.4 + 0.08) for x, z in five(1)], 0.18, (0, -0.42, 0))
bolt = empty("bolt")
plate(bolt, metal("#ffc21a", 0.25), [(0.28, 1.1), (-0.66, -0.12), (-0.08, -0.12), (-0.3, -1.1), (0.7, 0.24), (0.1, 0.24)], 0.5)
plate(bolt, mat("#fff3a0", 0.2, 0.2), [(0.12, 0.78), (-0.42, 0.0), (0.02, 0.0), (-0.1, -0.6), (0.42, 0.13), (0.0, 0.13)], 0.2, (0, -0.24, 0))
trophy = empty("trophy")
tube(trophy, metal("#ffc21a", 0.25), [(0, 0, 0.9), (0, 0, 0.4), (0, 0, -0.05), (0, 0, -0.4)], [0.62, 0.56, 0.3, 0.12], 24, caps=False)
ball(trophy, mat("#8a5a10"), (0, 0, 0.88), (0.54, 0.54, 0.06))
for x in (-0.66, 0.66):
    ring(trophy, metal("#ffc21a", 0.25), (x, 0, 0.5), 0.28, 0.08)
tube(trophy, metal("#ffc21a", 0.25), [(0, 0, -0.3), (0, 0, -0.5), (0, 0, -0.62)], [0.13, 0.2, 0.44], 20, caps=False)
flat_ring(trophy, metal("#ffe08a", 0.2), (0, 0, 0.9), 0.6, 0.07)
plate(trophy, mat("#fffdf6", 0.25), [(x * 0.32, z * 0.32 + 0.44) for x, z in five(1)], 0.14, (0, -0.56, 0))
slab(trophy, mat("#6a3bb5", 0.4), 1.06, 0.38, 0.8, (0, 0, -0.78))
slab(trophy, metal("#ffc21a", 0.25), 0.5, 0.17, 0.1, (0, -0.42, -0.78))
clock = empty("clock")
disc(clock, mat("#ff6a4d", 0.3), 1.0, 0.45)
disc(clock, mat("#fffaf0", 0.4), 0.78, 0.5)
for s in (-1, 1):  # an alarm clock, already ringing
    ball(clock, metal("#ffc93a", 0.22), (s * 0.62, 0, 0.94), (0.34, 0.3, 0.26), rot=(0, s * 0.6, 0))
    tube(clock, mat("#2b1650"), [(s * 0.5, 0, -0.8), (s * 0.74, 0, -1.12)], [0.12, 0.1], 8)
ball(clock, metal("#ffc93a", 0.22), (0, 0, 1.12), (0.12, 0.12, 0.14), sub=2)
for i in range(12):
    a = i / 12 * math.tau
    ball(clock, mat("#ff4f7a" if i % 3 == 0 else "#b9a8d8", 0.4), (math.cos(a) * 0.64, -0.26, math.sin(a) * 0.64), (0.055 if i % 3 == 0 else 0.035,) * 3, sub=1)
for x, z in ((0, 0.52), (0.36, 0.16)):
    tube(clock, mat("#2b1650"), [(0, -0.3, 0), (x, -0.3, z)], [0.08, 0.07], 8)
flame = empty("flame")
fuse(flame, mat("#ff6a1f", 0.3), [((0, 0, -0.4), (0.66, 0.4, 0.6)), ((-0.12, 0, 0.1), (0.46, 0.34, 0.5)), ((0.06, 0, 0.55), (0.26, 0.2, 0.36)),
                                  ((0.14, 0, 0.92), (0.1, 0.1, 0.2)), ((0.48, 0, 0.12), (0.16, 0.14, 0.34))], 0.05)
ball(flame, mat("#ffd23f", 0.3, 0.6), (0, -0.28, -0.46), (0.46, 0.22, 0.48))
for x, r in ((-0.17, 0.16), (0.18, 0.14)):
    eye(flame, (x, -0.46, -0.34), r, iris="#e8213f")
    brow(flame, x, -0.58, -0.14, 0.13, 0.06 if x > 0 else -0.06)
ball(flame, mat("#8a1f0c"), (0.02, -0.5, -0.64), (0.12, 0.05, 0.08), sub=2)
hand = empty("hand")
fuse(hand, mat("#fff4e6", 0.5), [((0, 0, -0.35), (0.52, 0.34, 0.46)), ((-0.56, 0, -0.16), (0.26, 0.2, 0.17))] +
     [((-0.26, 0, 0.1 + k * 0.2), (0.19, 0.19, 0.2)) for k in range(5)] +
     [((x, -0.08, 0.06), (0.17, 0.2, 0.24)) for x in (0.06, 0.34)], 0.04)
slab(hand, mat("#ff4f9a", 0.5), 0.96, 0.36, 0.74, (0.02, 0, -0.88))
slab(hand, mat("#ffb0d4", 0.5), 0.98, 0.1, 0.78, (0.02, 0, -0.74))
ball(hand, metal("#ffc93a", 0.22), (0.3, -0.42, -0.92), (0.09, 0.05, 0.09), sub=2)

storm = empty("storm")
puff = mat("#5b4a8c", 0.7)
fuse(storm, puff, [((-0.1, 0, 0.12), (0.7, 0.54, 0.6)), ((-0.72, 0, -0.08), (0.42, 0.38, 0.36)), ((0.64, 0, -0.02), (0.5, 0.42, 0.42)),
                   ((0.3, 0, 0.5), (0.44, 0.38, 0.36)), ((-0.4, 0, 0.5), (0.34, 0.32, 0.3)), ((0, 0, -0.26), (0.94, 0.38, 0.24))], 0.05)
fuse(storm, mat("#8a78c4", 0.7), [((0.34, -0.12, 0.66), (0.3, 0.26, 0.2)), ((-0.42, -0.1, 0.62), (0.22, 0.22, 0.17)), ((0.76, -0.12, 0.18), (0.26, 0.26, 0.18))], 0.05)
face = empty("storm__eyes", storm, (-0.22, -0.52, 0.16))
for dx, r in ((-0.27, 0.28), (0.29, 0.28)):
    eye(face, (dx, 0, 0), r, look=(-0.35, 0, 0), lid="#4a3a78", iris="#e8213f")
    brow(storm, -0.22 + dx, -0.74, 0.56, 0.24, -0.12 if dx < 0 else 0.12)
plate(storm, mat("#1d0f33"), [(-0.52, -0.16), (0.1, -0.16), (0.0, -0.4), (-0.42, -0.4)], 0.14, (0, -0.46, 0))
for x in (-0.4, -0.22, -0.04):
    tube(storm, mat("#fffdf6", 0.3), [(x, -0.54, -0.17), (x, -0.55, -0.3)], [0.075, 0.012], 6, caps=False)
for x, k in ((-0.62, 0.8), (0.56, 0.95)):  # its feet are on fire, sort of
    plate(storm, glow("#ffe14a"), [(x + px * k, -0.86 + pz * k) for px, pz in ((0.1, 0.5), (-0.18, -0.02), (-0.02, -0.02), (-0.1, -0.42), (0.2, 0.1), (0.04, 0.1))], 0.12)

# ---------------------------------------------------------------- doors and what is behind them
door = empty("door")
edge = [(0.52, 0.98), (-0.52, 0.98), (-0.72, 0.8), (-0.72, -0.8), (-0.52, -0.98), (0.52, -0.98), (0.72, -0.8), (0.72, 0.8)]
rim = [(x, 0, z) for x, z in edge + edge[:2]]
tube(door, mat("#ffffff", 0.3, name="tint"), rim, [0.065] * len(rim), 12, caps=False)
for x, z in edge:
    ball(door, glow("#fff3c4"), (x, -0.07, z), (0.045,) * 3, sub=2)

buddy = empty("buddy")
fuse(buddy, mat("#ffd42e", 0.6), [((0, 0, 0), (0.74, 0.66, 0.7)), ((0.1, 0, 0.42), (0.56, 0.52, 0.5)), ((-0.72, 0, 0.12), (0.24, 0.18, 0.16))], 0.05)
for x, z, lean in ((-0.06, 1.0, -0.14), (0.1, 1.06, 0.04), (0.24, 0.98, 0.18)):
    tube(buddy, mat("#ff9a2e"), [(x, 0, z - 0.2), (x + lean, 0, z + 0.14)], [0.08, 0.03], 8)
tube(buddy, mat("#ff8a1f", 0.4), [(0.56, -0.12, 0.26), (0.98, -0.12, 0.2)], [0.17, 0.03], 12)
tube(buddy, mat("#5a3420", 0.5), [(-0.5, -0.2, 0.62), (0.1, -0.5, 0.74), (0.62, -0.2, 0.62)], [0.09] * 3, 8)
for x in (0.0, 0.4):
    ring(buddy, metal("#d9dcef"), (x, -0.52, 0.5), 0.2, 0.06)
face = empty("buddy__eyes", buddy, (0.2, -0.48, 0.5))
for dx in (-0.2, 0.2):
    eye(face, (dx, 0, 0), 0.18)
w = empty("buddy__wingL", buddy, (-0.2, -0.6, 0))
ball(w, mat("#ffb81f", 0.6), (-0.12, 0, -0.06), (0.34, 0.12, 0.22), rot=(0, 0.3, 0))
legs(buddy, 0.0, -0.62, 0.22, 0.6)

skull = empty("skull")
fuse(skull, mat("#fff1dc", 0.4), [((0, 0, 0.2), (0.86, 0.66, 0.74)), ((0, -0.06, -0.42), (0.5, 0.46, 0.3))], 0.05)
for x in (-0.34, 0.34):
    ball(skull, mat("#2b1650", 0.6), (x, -0.56, 0.12), (0.26, 0.14, 0.28))
    ball(skull, glow("#ff3b5c"), (x + 0.03, -0.7, 0.12), (0.1, 0.05, 0.11), sub=2)
    tube(skull, mat("#b3122f", 0.35), [(x * 1.7, 0, 0.62), (x * 2.7, 0, 0.94), (x * 2.5, 0, 1.3)], [0.19, 0.13, 0.02], 12)
ball(skull, mat("#2b1650", 0.6), (0, -0.64, -0.18), (0.08, 0.06, 0.11), sub=2)
for x in (-0.24, 0, 0.24):
    slab(skull, metal("#ffcf3f") if x > 0 else mat("#ffffff", 0.3), 0.21, 0.27, 0.18, (x, -0.42, -0.64))
tube(skull, mat("#8a6a5a"), [(0.1, -0.5, 0.86), (0.2, -0.58, 0.7), (0.1, -0.64, 0.6), (0.22, -0.68, 0.46)], [0.025] * 4, 5)
for x in (-0.34, 0.34):
    brow(skull, x, -0.72, 0.46, 0.24, 0.12 if x > 0 else -0.12)

# ---------------------------------------------------------------- scenery (base at z=0)
mesa = empty("mesa")
z = 0
for r, h, color in ((1.0, 0.42, "#b0566a"), (0.88, 0.34, "#d07a63"), (0.94, 0.2, "#a34f68"), (0.74, 0.4, "#e09a6c"), (0.82, 0.18, "#f3bd80")):
    tube(mesa, mat(color, 0.85), [(0, 0, z), (0, 0, z + 0.07), (0, 0, z + h - 0.05), (0, 0, z + h + 0.02)], [r * 0.93, r, r * 0.97, r * 0.88], 20, lump=0.09, caps=False)
    z += h
green = mat("#4fae5a", 0.7)
tube(mesa, green, [(0.3, -0.1, z - 0.1), (0.3, -0.1, z + 0.46)], [0.11, 0.1], 8)
for s, h in ((-1, 0.36), (1, 0.44)):
    tube(mesa, green, [(0.3, -0.1, z + 0.14), (0.3 + s * 0.2, -0.1, z + 0.16), (0.3 + s * 0.21, -0.1, z + h)], [0.07, 0.07, 0.06], 8)
ball(mesa, mat("#ff6fa8", 0.5), (0.3, -0.12, z + 0.58), (0.09, 0.08, 0.07), sub=2)
volcano = empty("volcano")
tube(volcano, mat("#8a5a86", 0.85), [(0, 0, 0), (0, 0, 0.8), (0, 0, 1.6)], [1.7, 0.85, 0.42], 24, lump=0.1, caps=False)
ball(volcano, glow("#ffa24a"), (0, 0, 1.6), (0.36, 0.36, 0.1), 0.03)
for dx in (-0.24, 0.24):  # it is not having a good day either
    ball(volcano, glow("#ffd37a"), (dx, -0.78, 0.98), (0.15, 0.05, 0.1), sub=2)
    ball(volcano, mat("#3a1030"), (dx, -0.84, 0.97), (0.06, 0.03, 0.08), sub=2)
    tube(volcano, mat("#5a2f58"), [(dx - 0.18, -0.8, 1.12 + (0.08 if dx < 0 else -0.05)), (dx + 0.18, -0.8, 1.12 + (-0.05 if dx < 0 else 0.08))], [0.06, 0.06], 6)
ball(volcano, glow("#ff7a3a"), (0, -1.02, 0.62), (0.26, 0.08, 0.13), sub=2)
for x, y, zz, r in ((0.1, 0, 1.98, 0.3), (0.34, 0, 2.3, 0.24), (0.22, 0, 2.56, 0.16)):
    ball(volcano, mat("#c9a8cf", 0.95), (x, y, zz), (r, r * 0.8, r * 0.85), 0.05)
for x, zz in ((-0.34, 1.12), (0.36, 1.2)):
    tube(volcano, glow("#ff7a3a"), [(x * 0.3, -0.4, 1.58), (x, -0.5 - (1.6 - zz) * 0.55, zz)], [0.08, 0.05], 8)
rock = empty("rock")
ball(rock, mat("#a96a6a", 0.85), (0, 0, 0.4), (1.0, 0.8, 0.62), 0.22)
ball(rock, mat("#c98a78", 0.85), (0.85, -0.2, 0.2), (0.45, 0.4, 0.34), 0.12)
fuse(rock, mat("#6fb35a", 0.9), [((-0.2, -0.02, 0.88), (0.6, 0.5, 0.18)), ((-0.56, -0.3, 0.72), (0.24, 0.24, 0.16)), ((0.24, -0.3, 0.76), (0.26, 0.26, 0.14))], 0.06)
for x in (-0.28, 0.12):  # fast asleep for nine thousand years
    tube(rock, mat("#4a2438"), [(x - 0.11, -0.8, 0.44), (x, -0.83, 0.38), (x + 0.11, -0.8, 0.44)], [0.025, 0.035, 0.025], 6)
ball(rock, mat("#4a2438"), (-0.08, -0.82, 0.22), (0.07, 0.04, 0.06), sub=2)
palm = empty("palm")
trunk = [(0, 0, 0), (0.1, 0, 0.6), (0.28, 0, 1.2), (0.52, 0, 1.75)]
tube(palm, mat("#96583a", 0.85), trunk, [0.18, 0.15, 0.13, 0.1], 10, lump=0.05)
for i in range(8):
    a = i / 8 * math.tau
    c, d = math.cos(a), math.sin(a)
    tube(palm, mat("#3fae62" if i % 2 else "#2b8f57"), [trunk[-1], (0.52 + c * 0.55, d * 0.5, 2.06), (0.52 + c * 1.1, d * 0.95, 1.5 + (i % 2) * 0.2)],
         [0.06, 0.21, 0.02], 8)
for k in range(1, 6):
    ring(palm, mat("#7a4028", 0.85), (0.012 * k * k + 0.03 * k, 0, k * 0.29), 0.175 - k * 0.012, 0.03, rot=(math.pi / 2, 0, 0))
for dx in (-0.13, 0.17):
    ball(palm, mat("#6b3420"), (0.52 + dx, -0.14, 1.6), (0.17, 0.17, 0.17), sub=2)
    for ex in (-0.05, 0.05):
        ball(palm, mat("#fffdf6", 0.3), (0.52 + dx + ex, -0.29, 1.63), (0.035, 0.02, 0.04), sub=1)
fern = empty("fern")
for i in range(7):
    a = (i - 3) * 0.42
    tube(fern, mat("#4fb36a" if i % 2 else "#2f9458"), [(0, 0, 0), (math.sin(a) * 0.45, -0.1, 0.6), (math.sin(a) * 1.0, -0.2, 0.5 + math.cos(a) * 0.35)],
         [0.05, 0.13, 0.02], 8)
cloud = empty("cloud")
for x in (-0.24, 0.24):
    tube(cloud, mat("#b9a8d8"), [(x - 0.1, -0.38, 0.06), (x, -0.42, 0.0), (x + 0.1, -0.38, 0.06)], [0.025, 0.035, 0.025], 6)
tube(cloud, mat("#b9a8d8"), [(-0.07, -0.4, -0.12), (0, -0.42, -0.16), (0.07, -0.4, -0.12)], [0.02, 0.03, 0.02], 6)
fuse(cloud, mat("#ffffff", 0.95), [((x, 0, zz), (r, r * 0.6, r * 0.8)) for x, zz, r in
     ((-0.9, 0, 0.45), (-0.3, 0.2, 0.66), (0.42, 0.1, 0.56), (0.98, -0.04, 0.36), (0.1, -0.1, 0.6))], 0.08)

speaker = empty("speaker")
slab(speaker, mat("#33215f", 0.45), 1.36, 2.2, 0.9, (0, 0, 1.12))
slab(speaker, mat("#6a35c9", 0.4), 1.18, 2.02, 0.1, (0, -0.46, 1.12))
for x in (-0.3, 0.3):  # two tweeters to see with
    disc(speaker, mat("#fffdf6", 0.3), 0.27, 0.12, (x, -0.52, 1.68))
    ring(speaker, glow("#38d9ff"), (x, -0.58, 1.68), 0.27, 0.035)
    disc(speaker, mat("#140c24", 0.2), 0.14, 0.12, (x - 0.05, -0.58, 1.66))
    ball(speaker, glow("#ffffff"), (x - 0.01, -0.66, 1.72), (0.045, 0.02, 0.045), sub=1)
    brow(speaker, x, -0.62, 2.0, 0.22, 0.1 if x > 0 else -0.1)
disc(speaker, mat("#1a1036"), 0.5, 0.12, (0, -0.5, 0.76))  # and a woofer to shout with
ring(speaker, glow("#ff4fc3"), (0, -0.58, 0.76), 0.5, 0.05)
ring(speaker, mat("#6a5a9c", 0.4), (0, -0.56, 0.76), 0.33, 0.03)
ball(speaker, mat("#ff6f91", 0.35), (0, -0.56, 0.6), (0.24, 0.1, 0.15), sub=2)
for x in (-0.12, 0.12):
    slab(speaker, mat("#fffdf6", 0.3), 0.2, 0.15, 0.1, (x, -0.6, 1.08))
for x in (-0.4, 0.4):
    ball(speaker, mat("#1a1036"), (x, -0.1, 0.02), (0.26, 0.34, 0.1), sub=2)
tower = empty("tower")
rnd = random.Random(3)
for x, w, h in ((-0.75, 0.7, 2.0), (0.05, 0.8, 3.0), (0.85, 0.66, 1.5)):
    slab(tower, mat("#2b1c58", 0.6), w, h, 0.7, (x, 0, h / 2))
    for i in range(int(h / 0.28) - 1):
        for dx in (-0.2, 0, 0.2):
            if rnd.random() < 0.5:
                slab(tower, glow(rnd.choice(["#c94f9f", "#3f9fc4", "#c9a04a"])), 0.1, 0.12, 0.04, (x + dx, -0.36, 0.28 + i * 0.28))
hanging = empty("hanging_ball")
tube(hanging, mat("#8f8ab3"), [(0, 0, 0.9), (0, 0, 6)], [0.03, 0.03], 6, caps=False)
mirror_tiles(hanging, ["#8d9bff", "#c9d3ff", "#ff9be6"], 1.0)
arch = empty("arch")
for r, c in ((1.5, "#ff4fc3"), (1.28, "#8a5cff"), (1.06, "#38d9ff")):
    ring(arch, glow(c), (0, 0, 0), r, 0.05, arc=0.5)

pine = empty("pine")
tube(pine, mat("#7a4a34", 0.85), [(0, 0, 0), (0, 0, 0.5)], [0.17, 0.15], 10, caps=False)
for k, (z0, r) in enumerate(((0.34, 0.9), (0.88, 0.72), (1.38, 0.52))):
    tube(pine, mat("#2c8068", 0.8), [(0, 0, z0 - 0.02), (0, 0, z0 + 0.1), (0, 0, z0 + 0.5), (0, 0, z0 + 0.84)], [r * 0.84, r, r * 0.5, 0.05], 16, lump=0.06, caps=False)
    fuse(pine, mat("#f4f9ff", 0.8), [((0, 0, z0 + 0.52), (r * 0.56, r * 0.56, 0.14))] + [((math.cos(a) * r * 0.55, math.sin(a) * r * 0.55, z0 + 0.4), (r * 0.17, r * 0.17, 0.15)) for a in (i / 7 * math.tau + k for i in range(7))], 0.06)
    for i, c in enumerate(("#ff4f7a", "#ffcf3f", "#4fa8e0")):
        a = -math.pi / 2 + (i - 1) * 0.75 + (k % 2) * 0.35
        ball(pine, mat(c, 0.2, 0.2), (math.cos(a) * r * 0.95, math.sin(a) * r * 0.95, z0 + 0.16), (0.075,) * 3, sub=2)
plate(pine, glow("#ffe14a"), [(x * 0.2, z * 0.2) for x, z in star(5, 0.5)], 0.1, (0, 0, 2.3)).rotation_euler = (0, math.pi / 2, 0)
snowman = empty("snowman")
coal = mat("#2b1650", 0.4)
fuse(snowman, mat("#f7fbff", 0.8), [((0, 0, 0.48), (0.68, 0.62, 0.54)), ((0, 0, 1.26), (0.52, 0.48, 0.48))], 0.055)
for dx, r in ((-0.15, 0.17), (0.2, 0.15)):
    eye(snowman, (0.06 + dx, -0.42, 1.42), r, lid="#cfdcf2", iris="#2a7fd6")
    brow(snowman, 0.06 + dx, -0.54, 1.64, 0.14, -0.07 if dx < 0 else 0.07)
tube(snowman, mat("#ff9a2e", 0.5), [(0.12, -0.44, 1.24), (0.34, -0.66, 1.2), (0.56, -0.82, 1.1)], [0.12, 0.08, 0.015], 10)
for i in range(5):
    ball(snowman, coal, (-0.12 + i * 0.1, -0.45 + abs(i - 2) * 0.01, 1.06 - (2 - abs(i - 2)) * 0.035), (0.04, 0.03, 0.04), sub=1)
for z in (0.72, 0.48, 0.24):
    ball(snowman, coal, (0.06, -0.62 + abs(z - 0.48) * 0.2, z), (0.07, 0.05, 0.07), sub=2)
flat_ring(snowman, mat("#e8323c", 0.7), (0, 0, 0.92), 0.4, 0.13)
tube(snowman, mat("#e8323c", 0.7), [(-0.24, -0.4, 0.9), (-0.34, -0.6, 0.66), (-0.3, -0.62, 0.38)], [0.12, 0.13, 0.1], 8)
tube(snowman, mat("#2b2a48", 0.5), [(-0.04, 0, 1.68), (-0.1, 0, 2.12)], [0.34, 0.38], 18, caps=False)
flat_ring(snowman, mat("#2b2a48", 0.5), (-0.04, 0, 1.68), 0.42, 0.08)
flat_ring(snowman, mat("#2fce6b", 0.5), (-0.05, 0, 1.78), 0.35, 0.05)
for s in (-1, 1):  # arms up: this is a robbery
    tube(snowman, mat("#6b4a22", 0.9), [(s * 0.5, 0, 0.72), (s * 0.86, -0.08, 0.96), (s * 0.94, -0.08, 1.3)], [0.055, 0.05, 0.04], 6)
    for dx in (-0.14, 0.12):
        tube(snowman, mat("#6b4a22", 0.9), [(s * 0.94, -0.08, 1.24), (s * 0.94 + dx, -0.08, 1.46)], [0.035, 0.02], 6)
house = empty("house")
slab(house, mat("#b5644e", 0.8), 1.6, 1.0, 1.3, (0, 0, 0.5))
plate(house, mat("#f4f9ff", 0.8), [(-1.12, 0.95), (1.12, 0.95), (0.1, 1.86), (-0.1, 1.86)], 1.6)
for i in range(9):  # icing on the eaves
    ball(house, mat("#f4f9ff", 0.8), (-1.0 + i * 0.25, -0.78, 0.94), (0.14, 0.1, 0.12 + (i % 2) * 0.08), sub=2)
for i, c in enumerate(("#ff4f7a", "#ffcf3f", "#4fd1a0", "#ff4f7a", "#4fa8e0")):
    ball(house, mat(c, 0.25), (-0.5 + i * 0.25, -0.84, 1.14 + (2 - abs(i - 2)) * 0.18), (0.09, 0.07, 0.09), sub=2)
ring(house, mat("#2c8068", 0.8), (0, -0.76, 0.5), 0.12, 0.045)
slab(house, mat("#6b3420"), 0.36, 0.6, 0.1, (0, -0.68, 0.3))
for x in (-0.52, 0.52):
    slab(house, glow("#ffd37a"), 0.32, 0.32, 0.08, (x, -0.68, 0.58))
slab(house, mat("#8f4a3c"), 0.26, 0.7, 0.26, (0.55, 0.1, 1.6))
cane = empty("cane")
pts = [(0, 0, k * 0.2) for k in range(8)] + [(0.32 - 0.32 * math.cos(a), 0, 1.4 + 0.32 * math.sin(a)) for a in (i / 7 * math.pi for i in range(1, 8))]
for i in range(len(pts) - 1):
    tube(cane, mat("#e8323c" if i % 2 else "#fff8ee", 0.4), [pts[i], pts[i + 1]], [0.11, 0.11], 12)

cart = empty("cartridge")
plate(cart, mat("#4b4468", 0.6), [(-0.8, 0), (0.8, 0), (0.8, 1.9), (0.62, 2.1), (-0.62, 2.1), (-0.8, 1.9)], 0.4)
slab(cart, mat("#c9558a", 0.6), 1.16, 1.0, 0.1, (0, -0.2, 1.2))
slab(cart, mat("#ffd37a", 0.6), 0.9, 0.16, 0.1, (0, -0.24, 1.56))
for x in (-0.2, 0.2):
    eye(cart, (x, -0.28, 1.24), 0.17)
tube(cart, mat("#3a0f28"), [(-0.16, -0.3, 0.98), (0, -0.32, 0.9), (0.16, -0.3, 0.98)], [0.03, 0.04, 0.03], 6)
for i in range(4):
    slab(cart, mat("#3a3452", 0.6), 0.9, 0.05, 0.06, (0, -0.2, 0.42 + i * 0.08))
for i in range(5):
    slab(cart, glow("#d9a02e"), 0.12, 0.22, 0.06, (-0.5 + i * 0.25, -0.2, 0.16))
chip = empty("chip")
slab(chip, mat("#2c2440", 0.4), 1.5, 0.7, 1.2, (0, 0, 0.45))
for i in range(5):
    tube(chip, metal("#cfd3ea", 0.3), [(-0.6 + i * 0.3, -0.6, 0.4), (-0.6 + i * 0.3, -0.85, 0.35), (-0.6 + i * 0.3, -0.85, 0)], [0.05] * 3, 6)
for x in (-0.28, 0.12):
    ball(chip, mat("#fffdf6", 0.2), (x, -0.62, 0.6), (0.14, 0.06, 0.16), sub=2)
    ball(chip, mat("#140c24", 0.1), (x + 0.03, -0.68, 0.59), (0.07, 0.03, 0.08), sub=2)
disc(chip, glow("#ff4f7a"), 0.09, 0.06, (0.52, -0.62, 0.64))
pylon = empty("pylon")
tube(pylon, mat("#3d3355", 0.5), [(0, 0, 0), (0, 0, 2.4)], [0.34, 0.16], 8, caps=False)
for zz in (0.7, 1.3, 1.9):
    ring(pylon, glow("#ffb42e"), (0, 0, zz), 0.36 - zz * 0.06, 0.05, rot=(math.pi / 2, 0, 0))
ball(pylon, glow("#ffe08a"), (0, 0, 2.55), (0.24, 0.24, 0.24))
crt = empty("crt")
slab(crt, mat("#8b7fa8", 0.5), 1.6, 1.3, 1.0, (0, 0, 0.8))
slab(crt, mat("#1d1330", 0.2), 1.16, 0.92, 0.12, (-0.12, -0.5, 0.84))
for i, c in enumerate(("#ff4f7a", "#ffcf3f", "#4fd1a0", "#4fa8e0")):
    slab(crt, glow(c), 0.24, 0.74, 0.06, (-0.48 + i * 0.24, -0.56, 0.84))
for x in (-0.32, 0.08):  # still watching you
    ball(crt, glow("#ffffff"), (x, -0.62, 0.92), (0.13, 0.03, 0.17), sub=2)
    ball(crt, mat("#140c24", 0.1), (x + 0.04, -0.66, 0.9), (0.065, 0.02, 0.09), sub=2)
tube(crt, mat("#140c24", 0.1), [(-0.3, -0.62, 0.62), (-0.12, -0.62, 0.56), (0.08, -0.62, 0.63)], [0.03, 0.04, 0.03], 8)
for z, c in ((1.12, "#ffcf3f"), (0.84, "#ff4f7a")):
    disc(crt, mat(c, 0.35), 0.09, 0.12, (0.64, -0.5, z))
for z in (0.5, 0.42, 0.34):
    slab(crt, mat("#4b4468"), 0.18, 0.035, 0.06, (0.64, -0.51, z))
for x in (-0.3, 0.3):
    tube(crt, metal("#cfd3ea", 0.3), [(0, 0, 1.42), (x * 1.6, 0, 2.02)], [0.045, 0.035], 6)
    ball(crt, mat("#ff4f7a", 0.3), (x * 1.6, 0, 2.05), (0.09,) * 3, sub=2)
    ball(crt, mat("#4b4468", 0.6), (x * 1.6, -0.1, 0.1), (0.2, 0.3, 0.1), sub=2)

# ---------------------------------------------------------------- export
if "--" in sys.argv:
    finish("models.glb", (), [])
    sys.exit()
roots = bake()
FACES = ["rex_cluck", "dj_mirror", "mecha_rooster", "perfect_circle"]
export("models.glb", full=["hero"], skip=set(ICONS) - {"heart", "shield", "bolt", "clock"}, big=["gunship", *FACES],
       far=["mesa", "volcano", "palm", "pine", "house"])

# ---------------------------------------------------------------- renders
cam = studio()
for o in roots:
    o.location = (0, 0, 500)
for name in [i for i in ICONS if i != "clock"] + ["rex_cluck", "perfect_circle"] + [f"hero_{n}" for n in HEROES] + ["coin", "gunship", "fruit_cherry", "bandit", "item_tnt", "buddy", "skull"] + HATS:
    o = bpy.data.objects[name]
    o.location = (0, 0, 0)
    head = name == "rex_cluck"
    cam.location = (0.55, -30, 0.55) if head else (0.1 if name in FACES else 0, -30, 0.12 if name in FACES else 0)
    if name in HATS:
        cam.location = (0, -30, 0.42)
    wide = name in FACES or name == "gunship"
    cam.data.ortho_scale = 2.5 if head else 3.6 if name == "gunship" else 3.3 if wide else 2.9 if name.startswith("hero") else 2.0 if name in HATS else 2.5
    render(os.path.join(here, "icons", f"{name}.png"), 160, 160)
    o.location = (0, 0, 500)

# The sticker album (STICKERS in config.js), the letters and the costumes: framed to fit.
framed_icons(cam, ["clock", "dj_mirror", "mecha_rooster", "clay_dodo", "ptero", "tiki", "shelly", "egg", "disco_bot", "mirror_ball", "jelly", "speaker", "bloater", "santa_chicken", "ginger_tank",
             "penguin", "gift", "snowman", "glitch", "storm", "crt", "cartridge", "capsule"] + [f"letter_{c}" for c in STROKES] + COSTUMES)

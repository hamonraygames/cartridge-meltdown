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

# ---------------------------------------------------------------- export
roots = [o for o in bpy.context.scene.collection.objects if not o.parent]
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
    out = os.path.join(here, "worlds.glb")
    bpy.ops.export_scene.gltf(filepath=out, export_apply=True, export_yup=True, export_vertex_color="NAME", export_vertex_color_name="shade", export_all_vertex_colors=False,
                              export_texcoords=False, export_meshopt_compression_enable=True)
    print("wrote", out, os.path.getsize(out) // 1024, "KB")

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
    for name in BATH.split():  # framed to fit
        o = bpy.data.objects[name]
        points = [m.matrix_world @ Vector(c) - o.matrix_world.translation for m in o.children_recursive if m.type == "MESH" for c in m.bound_box]
        left, right, low, high = (f(p[i] for p in points) for i in (0, 2) for f in (min, max))
        o.location = (0, 0, 0)
        cam.location = ((left + right) / 2, -30, (low + high) / 2)
        cam.data.ortho_scale = max(right - left, high - low) * 1.12
        render(os.path.join(here, "icons", f"{name}.png"), 160, 160)
        o.location = (0, 0, 500)

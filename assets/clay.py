# Shared by the build scripts: shapes, materials, baked shading, export and icons.
# Blender is Z-up: models face +X, and -Y is toward the game camera.
import bpy, bmesh, math, os, random, sys
from mathutils import Vector, noise
from mathutils.bvhtree import BVHTree

bpy.ops.wm.read_factory_settings(use_empty=True)
MATERIALS = {}


def mat(color, rough=0.72, glow=0.0, name=None, shiny=0.0):
    key = name or f"{color}_{rough}_{glow}_{shiny}"
    if key not in MATERIALS:
        m = bpy.data.materials.new(key)
        m.use_nodes = True
        rgb = [int(color[i:i + 2], 16) / 255 for i in (1, 3, 5)]
        lin = [c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4 for c in rgb]
        b = m.node_tree.nodes["Principled BSDF"]
        b.inputs["Base Color"].default_value = (*lin, 1)
        b.inputs["Roughness"].default_value = rough
        b.inputs["Metallic"].default_value = shiny
        if glow:
            b.inputs["Emission Color"].default_value = (*lin, 1)
            b.inputs["Emission Strength"].default_value = glow
        MATERIALS[key] = m
    return MATERIALS[key]


def metal(color, rough=0.25):
    return mat(color, rough, shiny=0.45)


def empty(name, parent=None, loc=(0, 0, 0)):
    o = bpy.data.objects.new(name, None)
    bpy.context.collection.objects.link(o)
    o.parent = parent
    o.location = loc
    return o


def obj(bm, parent, material, loc=(0, 0, 0), rot=(0, 0, 0), name="part"):
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    me.materials.append(material)
    for p in me.polygons:
        p.use_smooth = True
    o = bpy.data.objects.new(name, me)
    bpy.context.collection.objects.link(o)
    o.parent = parent
    o.location = loc
    o.rotation_euler = rot
    return o


def lumpy(bm, amount, scale=1.7):
    """Hand-pressed clay: push vertices along their normals by smooth noise."""
    bm.normal_update()
    for v in bm.verts:
        v.co += v.normal * noise.noise(v.co * scale) * amount


def ball(parent, material, loc, size, lump=0.0, rot=(0, 0, 0), sub=3):
    bm = bmesh.new()
    bmesh.ops.create_icosphere(bm, subdivisions=sub, radius=1)
    bmesh.ops.scale(bm, vec=Vector(size), verts=bm.verts)
    if lump:
        lumpy(bm, lump)
    return obj(bm, parent, material, loc, rot)


def fuse(parent, material, blobs, voxel=0.055):
    """Melt (centre, size) blobs into one smooth body."""
    bm = bmesh.new()
    for loc, size in blobs:
        made = bmesh.ops.create_icosphere(bm, subdivisions=3, radius=1)["verts"]
        bmesh.ops.scale(bm, vec=Vector(size), verts=made)
        bmesh.ops.translate(bm, vec=Vector(loc), verts=made)
    o = obj(bm, parent, material)
    remesh = o.modifiers.new("remesh", "REMESH")
    remesh.mode, remesh.voxel_size, remesh.use_smooth_shade = "VOXEL", voxel, True
    soften = o.modifiers.new("smooth", "SMOOTH")
    soften.factor, soften.iterations = 0.8, 6
    o.modifiers.new("decimate", "DECIMATE").ratio = 0.3
    return o


def tube(parent, material, points, radii, sides=10, lump=0.0, caps=True):
    """A soft tapered tube through the points, capped with balls."""
    bm = bmesh.new()
    pts = [Vector(p) for p in points]
    rings = []
    a = None
    for i, p in enumerate(pts):
        d = (pts[min(i + 1, len(pts) - 1)] - pts[max(i - 1, 0)]).normalized()
        # Carries the frame along: a fresh one per point would twist and pinch the tube.
        a = (a - d * a.dot(d)).normalized() if a else d.orthogonal().normalized()
        b = d.cross(a)
        rings.append([bm.verts.new(p + (a * math.cos(t) + b * math.sin(t)) * radii[i])
                      for t in (k / sides * math.tau for k in range(sides))])
    for r0, r1 in zip(rings, rings[1:]):
        for k in range(sides):
            bm.faces.new((r0[k], r0[(k + 1) % sides], r1[(k + 1) % sides], r1[k]))
    bm.faces.new(rings[0][::-1])
    bm.faces.new(rings[-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    if lump:
        lumpy(bm, lump)
    o = obj(bm, parent, material)
    for p, r in ((pts[0], radii[0]), (pts[-1], radii[-1])) if caps else ():
        ball(parent, material, p, (r, r, r), sub=2)
    return o


def plate(parent, material, outline, thick, loc=(0, 0, 0), name="part"):
    """A rounded slab from an (x, z) outline, facing the camera."""
    bm = bmesh.new()
    face = bm.faces.new([bm.verts.new((x, -thick / 2, z)) for x, z in outline])
    top = bmesh.ops.extrude_face_region(bm, geom=[face])["geom"]
    bmesh.ops.translate(bm, vec=(0, thick, 0), verts=[g for g in top if isinstance(g, bmesh.types.BMVert)])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    o = obj(bm, parent, material, loc, name=name)
    bev = o.modifiers.new("bevel", "BEVEL")
    bev.width, bev.segments, bev.limit_method = thick * 0.32, 4, "ANGLE"
    return o


def eye(parent, loc, r, look=(0.35, 0, 0), lid=None, iris="#4a35b8"):
    """An eye on a camera-facing surface; `look` moves the pupil, `lid` half-closes it."""
    x, y, z = loc
    ball(parent, mat("#fffdf6", 0.15), loc, (r, r * 0.6, r * 1.12))
    px, pz = x + look[0] * r, z + look[2] * r
    ball(parent, mat(iris, 0.2), (px, y - r * 0.42, pz), (r * 0.62, r * 0.3, r * 0.7), sub=3)
    ball(parent, mat("#140c24", 0.1), (px + r * 0.03, y - r * 0.54, pz), (r * 0.44, r * 0.24, r * 0.5), sub=2)
    ball(parent, mat("#ffffff", 0.2, 0.6), (px + r * 0.16, y - r * 0.78, pz + r * 0.24),
         (r * 0.17, r * 0.08, r * 0.17), sub=2)
    ball(parent, mat("#ffffff", 0.2, 0.4), (px - r * 0.16, y - r * 0.76, pz - r * 0.2),
         (r * 0.08, r * 0.05, r * 0.08), sub=1)
    if lid:
        bm = bmesh.new()
        bmesh.ops.create_icosphere(bm, subdivisions=3, radius=1)
        bmesh.ops.scale(bm, vec=(r * 1.09, r * 0.8, r * 1.2), verts=bm.verts)
        bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=(0, 0, r * 0.42), plane_no=(0, 0.25, 1), clear_inner=True)
        obj(bm, parent, mat(lid, 0.55), loc)


def brow(parent, x, y, z, w, tilt):
    tube(parent, mat("#2b1a3a"), [(x - w, y, z - tilt), (x, y - 0.03, z + 0.04), (x + w, y, z + tilt)],
         [0.045, 0.065, 0.045], 8)


def glow(color):
    """Unlit in the game (see merge() in Scene3D.js)."""
    return mat(color, 0.4, 1.0, name=f"glow_{color}")


def ring(parent, material, loc, r, thick, rot=(0, 0, 0), squash=1.0, arc=1.0):
    n = 40
    pts = [(math.cos(i / n * math.tau * arc) * r, 0, math.sin(i / n * math.tau * arc) * r * squash)
           for i in range(n + 1)]
    o = tube(parent, material, pts, [thick] * (n + 1), 10, caps=arc < 1)
    o.location, o.rotation_euler = loc, rot
    return o


def slab(parent, material, w, h, thick, loc=(0, 0, 0)):
    """Rounded box: w along x, h along z."""
    return plate(parent, material, [(w / 2, h / 2), (-w / 2, h / 2), (-w / 2, -h / 2), (w / 2, -h / 2)], thick, loc)


def disc(parent, material, r, thick, loc=(0, 0, 0)):
    return plate(parent, material, [(math.cos(i / 28 * math.tau) * r, math.sin(i / 28 * math.tau) * r)
                                    for i in range(28)], thick, loc)


def star(n, inner, r=1.0):
    return [((r if i % 2 == 0 else r * inner) * math.cos(i / (2 * n) * math.tau),
             (r if i % 2 == 0 else r * inner) * math.sin(i / (2 * n) * math.tau)) for i in range(2 * n)]


def beak(parent, base, length, r, color="#ff9a2e"):
    x, y, z = base
    tube(parent, mat(color, 0.45), [(x, y, z + r * 0.2), (x + length * 0.6, y, z + r * 0.2), (x + length, y, z - r * 0.4)],
         [r, r * 0.7, r * 0.2], 14)
    tube(parent, mat("#d9621a", 0.5), [(x, y, z - r * 0.62), (x + length * 0.55, y, z - r * 0.68)],
         [r * 0.6, r * 0.24], 12)


def wing(name, root, pivot, outline, color, thick=0.14):
    w = empty(name, root, pivot)
    plate(w, mat(color, 0.6), outline, thick)
    # a lighter top layer of feathers on the side you can see
    rgb = [min(255, int(int(color[i:i + 2], 16) * 1.22 + 18)) for i in (1, 3, 5)]
    plate(w, mat("#%02x%02x%02x" % tuple(rgb), 0.6), [(x * 0.68, z * 0.68) for x, z in outline], thick * 0.7,
          (0.02, math.copysign(thick * 0.55, pivot[1]), 0.01))
    return w


def legs(parent, x, z, spread, size=1.0):
    orange = mat("#ff9a2e", 0.5)
    for y in (-spread, spread):
        tube(parent, orange, [(x, y, z), (x + 0.02, y, z - 0.3 * size)], [0.1 * size, 0.08 * size], 8)
        for dx, dz in ((0.3, -0.05), (0.22, 0.05)):
            tube(parent, orange, [(x, y, z - 0.3 * size), (x + dx * size, y, z - (0.34 - dz) * size)],
                 [0.085 * size, 0.06 * size], 8)


def cylinder(parent, material, loc, r, h, r2=None, sides=20, lump=0.0):
    x, y, z = loc
    return tube(parent, material, [(x, y, z), (x, y, z + h)], [r, r if r2 is None else r2], sides, lump, caps=False)


def flat_ring(parent, material, loc, r, thick):
    return ring(parent, material, loc, r, thick, rot=(math.pi / 2, 0, 0))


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


FEATHERS = [(0.28, 0.14), (-0.2, 0.34), (-0.8, 0.24), (-0.6, 0.02), (-0.86, -0.18), (-0.36, -0.32), (0.16, -0.2)]


# The hero's shapes by number of corners: colour, light colour, outline.
HEROES = {
    1: ("#ff5c77", "#ff9bae", [(1.35, 0), (-0.9, 0.9), (-0.45, 0), (-0.9, -0.9)]),
    3: ("#22c3ee", "#8fe6ff", [(1.4, 0), (-0.8, 1.15), (-0.8, -1.15)]),
    4: ("#2fce6b", "#93efb4", [(1.05, 0), (0, 1.15), (-1.05, 0), (0, -1.15)]),
    5: ("#ffbe1a", "#ffe07e", [(1.15 * math.cos(i / 5 * math.tau), 1.15 * math.sin(i / 5 * math.tau)) for i in range(5)]),
    6: ("#9457f5", "#c6a2ff", [(1.12 * math.cos(i / 6 * math.tau), 1.12 * math.sin(i / 6 * math.tau)) for i in range(6)]),
    8: ("#e9e2ff", "#ffffff", star(8, 0.72, 1.3)),
}


def jet(root):
    """The nozzle and fins at the hero's back."""
    tube(root, mat("#3b2a63", 0.4), [(-0.62, 0, 0), (-1.12, 0, 0)], [0.24, 0.3], 14, caps=False)
    ball(root, glow("#ffb12e"), (-1.12, 0, 0), (0.08, 0.23, 0.23), sub=2)
    ring(root, metal("#ffcf3f"), (-1.08, 0, 0), 0.29, 0.06, rot=(0, 0, math.pi / 2))
    for sz in (-1, 1):
        plate(root, mat("#3b2a63", 0.4), [(-0.6, sz * 0.18), (-1.02, sz * 0.26), (-1.3, sz * 0.62), (-0.86, sz * 0.56)][::sz], 0.16)


def santa_hat(parent, x, z, size, lean=-0.35):
    red, white = mat("#e8323c", 0.6), mat("#fffaf0", 0.8)
    tube(parent, red, [(x, 0, z), (x + lean * 0.35 * size, 0, z + 0.5 * size), (x + lean * 1.1 * size, 0, z + 0.85 * size),
                       (x + lean * 2.0 * size, 0, z + 0.7 * size)], [0.48 * size, 0.34 * size, 0.18 * size, 0.07 * size], 16)
    ring(parent, white, (x, 0, z), 0.46 * size, 0.13 * size, rot=(math.pi / 2, 0, 0))
    ball(parent, white, (x + lean * 2.1 * size, 0, z + 0.66 * size), (0.17 * size,) * 3, 0.02)


# ---------------------------------------------------------------- shading and export
def bake_shade(root):
    """Paints soft contact shadows and a ground-to-sky gradient into the vertex colours."""
    parts = [o for o in [*root.children, *(c for g in root.children for c in g.children)] if o.type == "MESH"]
    graph = bpy.context.evaluated_depsgraph_get()
    points, faces = [], []
    for o in parts:
        o.data = bpy.data.meshes.new_from_object(o.evaluated_get(graph))
        o.modifiers.clear()
        base = len(points)
        points += [o.matrix_world @ v.co for v in o.data.vertices]
        faces += [[base + i for i in p.vertices] for p in o.data.polygons]
    tree = BVHTree.FromPolygons(points, faces)
    low, high = min(p.z for p in points), max(p.z for p in points)
    n = 0
    for o in parts:
        colors = o.data.color_attributes.new("shade", "BYTE_COLOR", "POINT")
        o.data.color_attributes.active_color = colors
        lit = o.active_material.name.startswith("glow_")
        turn = o.matrix_world.to_3x3()
        for v, slot in zip(o.data.vertices, colors.data):
            if lit:
                slot.color = (1, 1, 1, 1)
                n += 1
                continue
            normal = (turn @ v.normal).normalized()
            start = points[n] + normal * 0.015
            open_ = sum(tree.ray_cast(start, d, 0.55)[0] is None for d in ((normal * 1.05 + s).normalized() for s in SPHERE)) / len(SPHERE)
            shade = min(1, open_ * 1.12) * (0.84 + 0.16 * (points[n].z - low) / (high - low))
            # Shadows lean purple, like the outlines.
            slot.color = (0.38 + 0.62 * shade, 0.28 + 0.72 * shade, 0.46 + 0.54 * shade, 1)
            n += 1


SPHERE = [Vector((math.cos(i * 2.39996) * math.sqrt(1 - z * z), math.sin(i * 2.39996) * math.sqrt(1 - z * z), z))
          for i, z in ((i, 1 - (2 * i + 1) / 18) for i in range(18))]


def join_parts():
    """One mesh per material and moving part. "detail" meshes get no outline in the game."""
    groups = {}
    for o in [o for o in bpy.context.scene.collection.objects if o.type == "MESH"]:
        mid = sum((v.co for v in o.data.vertices), Vector()) / len(o.data.vertices)
        size = max((v.co - mid).length for v in o.data.vertices)
        groups.setdefault((o.parent, o.active_material, size > 0.3), []).append(o)
    for (parent, material, big), parts in groups.items():
        bm = bmesh.new()
        for o in parts:
            o.data.transform(o.matrix_local)
            bm.from_mesh(o.data)
        for v in bm.verts:  # round numbers compress much better
            v.co = [round(c * 1024) / 1024 for c in v.co]
        name = "body" if big else "detail"
        me = bpy.data.meshes.new(name)
        bm.to_mesh(me)
        bm.free()
        me.materials.append(material)
        me.color_attributes.active_color = me.color_attributes["shade"]
        for o in parts:
            bpy.data.objects.remove(o)
        whole = bpy.data.objects.new(name, me)
        bpy.context.scene.collection.objects.link(whole)
        whole.parent = parent


here = os.path.dirname(os.path.abspath(__file__))


def bake():
    """Shades and joins every model. Returns the models."""
    roots = [o for o in bpy.context.scene.collection.objects if not o.parent]
    bpy.context.view_layer.update()
    for root in roots:
        bake_shade(root)
    join_parts()
    return roots


def export(name, full=(), skip=(), big=(), far=()):
    """`full`: name starts of the models that keep all their triangles, `big`: half of them, `far`: scenery. The icons always use the full models."""
    for o in bpy.context.scene.collection.objects:
        root = o.parent.name if o.parent else o.name
        o.select_set(root not in skip)
        if o.type == "MESH" and root in far and len(o.data.polygons) > 60:
            o.modifiers.new("fewer", "DECIMATE").ratio = 0.25
        elif o.type == "MESH" and len(o.data.polygons) > 300 and not root.startswith(tuple(full)):
            o.modifiers.new("fewer", "DECIMATE").ratio = 0.5 if root.startswith(tuple(big)) else 0.4
    out = os.path.join(here, name)
    bpy.ops.export_scene.gltf(filepath=out, export_apply=True, export_yup=True, use_selection=True, export_vertex_color="NAME", export_vertex_color_name="shade", export_all_vertex_colors=False,
                              export_texcoords=False, export_meshopt_compression_enable=True)
    print("wrote", out, os.path.getsize(out) // 1024, "KB")
    for o in bpy.context.scene.collection.objects:
        o.modifiers.clear()


# ---------------------------------------------------------------- renders
def studio():
    """Lights and a camera. Returns the camera."""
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
    scene.render.film_transparent = True
    scene.render.image_settings.color_mode = "RGBA"
    return cam


def render(path, w, h):
    scene = bpy.context.scene
    scene.render.resolution_x, scene.render.resolution_y, scene.render.filepath = w, h, path
    bpy.ops.render.render(write_still=True)


def framed_icons(cam, names):
    """Each model alone, as large as fits."""
    for name in names:
        o = bpy.data.objects[name]
        points = [m.matrix_world @ Vector(c) - o.matrix_world.translation for m in o.children_recursive if m.type == "MESH" and not m.hide_render for c in m.bound_box]
        left, right, low, high = (f(p[i] for p in points) for i in (0, 2) for f in (min, max))
        o.location = (0, 0, 0)
        cam.location = ((left + right) / 2, -30, (low + high) / 2)
        cam.data.ortho_scale = max(right - left, high - low) * 1.12
        render(os.path.join(here, "icons", f"{name}.png"), 160, 160)
        o.location = (0, 0, 500)


def finish(glb, full, icons):
    """Exports and draws the icons. With "-- preview.png name name ..." it only draws a contact sheet of those models."""
    preview = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    if preview[1:]:
        for o in [o for o in bpy.context.scene.collection.objects if not o.parent and o.name not in preview[1:]]:
            for part in [*o.children_recursive, o]:
                bpy.data.objects.remove(part)
    roots = bake()
    if not preview:
        export(glb, full)
    cam = studio()
    if not preview:
        for o in roots:
            o.location = (0, 0, 500)
        framed_icons(cam, icons)
        return
    bpy.context.scene.render.film_transparent = False
    cols = 6
    for i, o in enumerate(roots):
        o.location = ((i % cols) * 3.6, 0, -(i // cols) * 3.8)
    rows = (len(roots) + cols - 1) // cols
    cam.data.ortho_scale = cols * 3.6
    cam.location = ((cols - 1) * 1.8, -30, -(rows - 1) * 1.9 + 0.5)
    render(preview[0], 1500, int(1500 * rows * 3.8 / (cols * 3.6)))

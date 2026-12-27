# Pieces of an old palace, shared by build_wardrobe.py and build_regions.py.
from clay import *

GOLD, STONE, STONE2 = metal("#ffc93a", 0.25), mat("#e9d3a6", 0.7), mat("#cfae78", 0.75)
TURQUOISE, PETAL, PINK = mat("#12a5a8", 0.3), mat("#fff3f7", 0.5), mat("#ff8fbe", 0.5)


def merlons(root, r=0.56):
    """A gold crown with stepped battlements."""
    cylinder(root, GOLD, (0, 0, 0), r, 0.36, r * 1.06, sides=24)
    flat_ring(root, TURQUOISE, (0, 0, 0.17), r * 1.05, 0.06)
    flat_ring(root, GOLD, (0, 0, 0.02), r * 1.04, 0.07)
    for i in range(8):
        a = (i + 0.5) / 8 * math.tau
        step = plate(root, GOLD, [(-0.2, 0), (0.2, 0), (0.2, 0.14), (0.12, 0.14), (0.12, 0.27), (0.05, 0.27), (0.05, 0.38), (-0.05, 0.38), (-0.05, 0.27), (-0.12, 0.27), (-0.12, 0.14), (-0.2, 0.14)], 0.1,
                     (math.cos(a) * r * 1.03, math.sin(a) * r * 1.03, 0.32))
        step.rotation_euler = (0, 0, a + math.pi / 2)
        ball(root, mat("#e0344a", 0.2), (math.cos(a) * r * 1.13, math.sin(a) * r * 1.13, 0.17), (0.055,) * 3, sub=2)


def lotus(root, at, k=1.0, stem=1.6):
    x, y, z = at
    if stem:
        tube(root, mat("#3f9a5a", 0.6), [(x - 0.12 * k, y, z - stem * k), (x + 0.04 * k, y, z - stem * 0.5 * k), (x, y, z)], [0.09 * k] * 3, 8)
    for turn, long, material in ((-1.15, 0.72, PINK), (1.15, 0.72, PINK), (-0.62, 0.95, PETAL), (0.62, 0.95, PETAL), (0, 1.08, PINK)):
        dx, dz = math.sin(turn), math.cos(turn)
        tube(root, material, [(x, y, z), (x + dx * 0.5 * long * k, y - 0.1 * k, z + dz * 0.5 * long * k), (x + dx * long * k, y, z + dz * long * k)], [0.13 * k, 0.24 * k, 0.03 * k], 10)
    ball(root, GOLD, (x, y - 0.16 * k, z + 0.08 * k), (0.2 * k, 0.14 * k, 0.16 * k), sub=2)


def pillar(root, at, high, r):
    """A fluted shaft on a bell-shaped foot."""
    x, y, z = at
    tube(root, STONE2, [(x, y, z), (x, y, z + r * 0.5), (x, y, z + r * 1.2)], [r * 1.7, r * 1.5, r * 1.05], 20, caps=False)
    flutes(root, at, high, r)


def flutes(root, at, high, r):
    x, y, z = at
    cylinder(root, STONE, at, r, high, sides=18)
    for i in range(10):
        a = i / 10 * math.tau
        tube(root, STONE2, [(x + math.cos(a) * r, y + math.sin(a) * r, z + 0.02), (x + math.cos(a) * r, y + math.sin(a) * r, z + high - 0.02)], [r * 0.13] * 2, 6, caps=False)


def bulls(root, at, k=1.0):
    """The capital: two bulls back to back."""
    x, y, z = at
    for dz, r in ((-0.06, 0.62), (0.1, 0.5)):
        cylinder(root, STONE2, (x, y, z + dz * k), r * k, 0.16 * k, sides=18)
    fuse(root, STONE, [((x, y, z + 0.52 * k), (0.86 * k, 0.36 * k, 0.32 * k))] +
         [((x + s * 0.98 * k, y, z + dz * k), size) for s in (-1, 1) for dz, size in ((0.72, (0.34 * k, 0.32 * k, 0.42 * k)), (1.12, (0.3 * k, 0.28 * k, 0.28 * k)))], 0.05 * max(0.5, k))
    for s in (-1, 1):
        ball(root, STONE2, (x + s * 1.3 * k, y, z + 1.0 * k), (0.2 * k, 0.22 * k, 0.17 * k), sub=2)
        flat = ring(root, GOLD, (x + s * 1.0 * k, y, z + 0.74 * k), 0.36 * k, 0.06 * k, rot=(math.pi / 2, s * 0.5, 0))
        for side in (-1, 1):
            tube(root, GOLD, [(x + s * 0.92 * k, y + side * 0.2 * k, z + 1.32 * k), (x + s * 0.94 * k, y + side * 0.42 * k, z + 1.5 * k), (x + s * 1.1 * k, y + side * 0.38 * k, z + 1.76 * k)], [0.09 * k, 0.08 * k, 0.02 * k], 8)
            ball(root, mat("#2b1650", 0.3), (x + s * 1.2 * k, y + side * 0.24 * k, z + 1.18 * k), (0.06 * k, 0.05 * k, 0.07 * k), sub=2)
        for i in range(3):
            ball(root, STONE2, (x + s * 0.74 * k, y - 0.3 * k, z + (0.5 + i * 0.16) * k), (0.09 * k, 0.07 * k, 0.09 * k), sub=2)

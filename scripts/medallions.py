"""The metal settings of the skill tree: silver for a skill, gold for one that others grow from, and the crowned one at the root.

    blender --background --python scripts/medallions.py -- <output folder>

Writes node-silver.webp, node-gold.webp and node-hub.webp, seen from straight above with a clear background and an open middle.
"""
import math
import sys
from pathlib import Path

import bpy
import numpy as np
from mathutils import Vector

OUT = Path(sys.argv[sys.argv.index("--") + 1])
OUT.mkdir(parents=True, exist_ok=True)
SIZE = 640


def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    s = bpy.context.scene
    s.render.engine = "CYCLES"
    prefs = bpy.context.preferences.addons["cycles"].preferences
    for kind in ("OPTIX", "CUDA", "NONE"):
        try:
            prefs.compute_device_type = kind
            prefs.get_devices()
            break
        except TypeError:
            continue
    for d in prefs.devices:
        d.use = d.type != "CPU"
    s.cycles.device = "GPU"
    s.cycles.samples = 160
    s.cycles.use_denoising = True
    s.render.film_transparent = True
    s.render.resolution_x = s.render.resolution_y = SIZE
    s.render.image_settings.file_format = "PNG"
    s.render.image_settings.color_mode = "RGBA"
    s.view_settings.view_transform = "AgX"
    s.view_settings.look = "AgX - Medium High Contrast"
    cam = bpy.data.objects.new("cam", bpy.data.cameras.new("cam"))
    cam.data.type, cam.data.ortho_scale = "ORTHO", 2.9
    cam.location = (0, 0, 6)
    s.collection.objects.link(cam)
    s.camera = cam
    # Metal is only as good as what it mirrors: a dark night with a moon, a cool band and a warm lantern.
    w = bpy.data.worlds.new("w")
    s.world = w
    w.use_nodes = True
    w.node_tree.nodes["Background"].inputs[0].default_value = (0.018, 0.04, 0.052, 1)
    for loc, size, power, colour in [((-2.4, 3.2, 3.6), 1.8, 260, (1.0, 0.96, 0.88)), ((3.4, 0.6, 2.2), 1.2, 110, (0.45, 0.85, 0.95)), ((0.4, -3.4, 1.8), 1.4, 60, (1.0, 0.72, 0.42)), ((0, 0, 5.5), 5.0, 55, (0.75, 0.88, 0.95))]:
        d = bpy.data.lights.new("a", "AREA")
        d.energy, d.color, d.size = power, colour, size
        o = bpy.data.objects.new("a", d)
        o.location = loc
        o.rotation_euler = (-Vector(loc)).to_track_quat("-Z", "Y").to_euler()
        s.collection.objects.link(o)


def metal(name, base, dark, rough):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    t = m.node_tree
    p = t.nodes["Principled BSDF"]
    p.inputs["Metallic"].default_value = 1.0
    ao = t.nodes.new("ShaderNodeAmbientOcclusion")
    ao.inputs["Distance"].default_value = 0.09
    noise = t.nodes.new("ShaderNodeTexNoise")
    noise.inputs["Scale"].default_value, noise.inputs["Detail"].default_value = 26, 8
    ramp = t.nodes.new("ShaderNodeMix")
    ramp.data_type = "RGBA"
    ramp.inputs[6].default_value, ramp.inputs[7].default_value = (*dark, 1), (*base, 1)
    power = t.nodes.new("ShaderNodeMath")
    power.operation, power.inputs[1].default_value = "POWER", 1.7
    t.links.new(ao.outputs["AO"], power.inputs[0])
    t.links.new(power.outputs[0], ramp.inputs[0])
    t.links.new(ramp.outputs[2], p.inputs["Base Color"])
    r = t.nodes.new("ShaderNodeMapRange")
    r.inputs["To Min"].default_value, r.inputs["To Max"].default_value = rough - 0.08, rough + 0.16
    t.links.new(noise.outputs[0], r.inputs[0])
    t.links.new(r.outputs[0], p.inputs["Roughness"])
    bump = t.nodes.new("ShaderNodeBump")
    bump.inputs["Strength"].default_value, bump.inputs["Distance"].default_value = 0.10, 0.01
    t.links.new(noise.outputs[0], bump.inputs["Height"])
    t.links.new(bump.outputs[0], p.inputs["Normal"])
    return m


def add(name, verts, faces, mat, smooth=True, bevel=0.0):
    me = bpy.data.meshes.new(name)
    me.from_pydata([tuple(v) for v in verts], [], faces)
    me.validate()
    o = bpy.data.objects.new(name, me)
    bpy.context.collection.objects.link(o)
    me.materials.append(mat)
    for f in me.polygons:
        f.use_smooth = smooth
    if bevel:
        b = o.modifiers.new("b", "BEVEL")
        b.width, b.segments, b.limit_method = bevel, 3, "ANGLE"
    return o


def turned(profile, mat, n=256):
    """A ring turned on a lathe from its cut, a list of (radius, height)."""
    k = len(profile)
    verts = [(r * math.cos(a), r * math.sin(a), z) for a in np.linspace(0, 2 * math.pi, n, endpoint=False) for r, z in profile]
    faces = [(i * k + j, i * k + (j + 1) % k, ((i + 1) % n) * k + (j + 1) % k, ((i + 1) % n) * k + j) for i in range(n) for j in range(k)]
    o = add("ring", verts, faces, mat)
    e = o.modifiers.new("e", "EDGE_SPLIT")
    e.split_angle = math.radians(40)
    return o


def tube(r, thick, z, mat, squash=1.0):
    return turned([(r + math.cos(a) * thick, z + math.sin(a) * thick * squash) for a in np.linspace(0, 2 * math.pi, 20, endpoint=False)], mat)


def blade(angle, r0, r1, width, z, high, mat, waist=0.34):
    """A leaf-shaped blade with a ridge, pointing outward."""
    c, s_ = math.cos(angle), math.sin(angle)
    at = lambda u, v, h: (c * u - s_ * v, s_ * u + c * v, h)
    mid = r0 + (r1 - r0) * waist
    v = [at(r0, 0, z), at(mid, width, z), at(r1, 0, z), at(mid, -width, z), at(mid, 0, z + high), at(r0, 0, z - 0.03), at(mid, width, z - 0.03), at(r1, 0, z - 0.03), at(mid, -width, z - 0.03)]
    return add("blade", v, [(0, 4, 1), (1, 4, 2), (2, 4, 3), (3, 4, 0), (0, 1, 6, 5), (1, 2, 7, 6), (2, 3, 8, 7), (3, 0, 5, 8)], mat, False)


def bead(angle, r, size, z, mat):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=32, ring_count=16, radius=size, location=(math.cos(angle) * r, math.sin(angle) * r, z))
    o = bpy.context.object
    o.data.materials.append(mat)
    for f in o.data.polygons:
        f.use_smooth = True


def shoot(name):
    s = bpy.context.scene
    s.render.filepath = str(OUT / f"{name}.png")
    bpy.ops.render.render(write_still=True)
    print("done", name)


SILVER, GOLD = ((0.72, 0.82, 0.85), (0.06, 0.11, 0.14), 0.30), ((0.93, 0.74, 0.42), (0.13, 0.075, 0.03), 0.28)
TURN = 2 * math.pi

# A skill: a plain silver collar with four small points.
reset()
m, dark = metal("silver", *SILVER), metal("dark", (0.16, 0.22, 0.25), (0.02, 0.035, 0.045), 0.42)
turned([(0.86, 0.0), (0.875, 0.10), (0.93, 0.13), (0.965, 0.06), (1.03, 0.05), (1.06, 0.12), (1.12, 0.09), (1.13, 0.0)], m)
for i in range(4):
    blade(i * TURN / 4 + math.pi / 2, 1.05, 1.30, 0.075, 0.07, 0.07, m)
for i in range(48):
    if i % 12:
        bead(i * TURN / 48 + math.pi / 2, 0.998, 0.016, 0.055, m)
shoot("node-silver")

# One that others grow from: gold, with longer blades and leaves between them.
reset()
m, dark = metal("gold", *GOLD), metal("dark", (0.30, 0.22, 0.12), (0.05, 0.03, 0.015), 0.4)
turned([(0.84, 0.0), (0.855, 0.11), (0.91, 0.15), (0.945, 0.07), (1.03, 0.06), (1.06, 0.14), (1.125, 0.11), (1.14, 0.0)], m)
for i in range(4):
    a = i * TURN / 4 + math.pi / 2
    blade(a, 1.02, 1.43, 0.115, 0.09, 0.10, m, 0.3)
    bead(a, 1.075, 0.042, 0.16, m)
    for side in (-1, 1):
        blade(a + side * 0.17, 1.07, 1.24, 0.05, 0.06, 0.05, m, 0.35)
    blade(a + TURN / 8, 1.06, 1.24, 0.07, 0.07, 0.07, m)
for i in range(64):
    if i % 16:
        bead(i * TURN / 64 + math.pi / 2, 0.988, 0.017, 0.068, m)
shoot("node-gold")

# The root: a crown of blades round a graduated dial.
reset()
m, dark = metal("gold", *GOLD), metal("dark", (0.22, 0.20, 0.15), (0.03, 0.025, 0.018), 0.4)
turned([(0.80, 0.0), (0.812, 0.12), (0.85, 0.15), (0.88, 0.08)], m)
turned([(0.87, 0.0), (0.88, 0.055), (1.03, 0.055), (1.04, 0.0)], dark)
turned([(1.02, 0.0), (1.035, 0.15), (1.085, 0.17), (1.12, 0.08), (1.13, 0.0)], m)
for i in range(72):
    a = i * TURN / 72
    long_ = i % 6 == 0
    blade(a, 0.905 if long_ else 0.945, 1.015, 0.012 if long_ else 0.007, 0.058, 0.022, m, 0.5)
for i in range(8):
    a = i * TURN / 8 + math.pi / 2
    big = i % 2 == 0
    blade(a, 1.06, 1.44 if big else 1.29, 0.13 if big else 0.10, 0.09, 0.12, m, 0.28)
    bead(a, 1.082, 0.05 if big else 0.034, 0.17, m)
    for side in (-1, 1):
        blade(a + side * 0.19, 1.09, 1.25 if big else 1.2, 0.05, 0.05, 0.05, m, 0.4)
shoot("node-hub")

"""
The paper lantern a sent message leaves on: a lacquered frame with brass caps, printed paper, a raft with a few petals.
It is rendered twice from the same spot, unlit under the moon and lit from inside.

    blender --background --factory-startup --python scripts/letter-lantern.py -- <out> --assets <folder> [--samples 160] [--size 640]

The pictures have a clear background. They end up in src/art/letter/ as WebP.
"""
import argparse
import math
import sys
from pathlib import Path

import bpy
import numpy as np
from mathutils import Vector

ap = argparse.ArgumentParser()
ap.add_argument("out")
ap.add_argument("--assets", required=True)
ap.add_argument("--samples", type=int, default=160)
ap.add_argument("--size", type=int, default=640)
args = ap.parse_args(sys.argv[sys.argv.index("--") + 1:])
LIB, OUT = Path(args.assets), Path(args.out)
OUT.mkdir(parents=True, exist_ok=True)
rng = np.random.default_rng(5)
TAU = math.tau


def rgb(h):
    c = [int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)]
    return tuple(v / 12.92 if v <= 0.04045 else ((v + 0.055) / 1.055) ** 2.4 for v in c) + (1.0,)


bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene


# ---------------------------------------------------------------- what is printed on the paper: a branch in blossom, as a mask
def print_mask(n=768, seed=0):
    r = np.random.default_rng(seed)
    yy, xx = np.mgrid[0:n, 0:n] / n
    ink = np.zeros((n, n), np.float32)

    def stroke(p, w0, w1):
        for i in range(len(p) - 1):
            a, b = np.array(p[i]), np.array(p[i + 1])
            d = b - a
            t = np.clip(((xx - a[0]) * d[0] + (yy - a[1]) * d[1]) / (d @ d + 1e-9), 0, 1)
            w = w0 + (w1 - w0) * (i + t) / (len(p) - 1)
            ink[:] = np.maximum(ink, np.clip((w - np.hypot(xx - a[0] - d[0] * t, yy - a[1] - d[1] * t)) * n / 2.5, 0, 1))

    def flower(x, y, s):
        turn, ang = r.random() * TAU, np.arctan2(yy - y, xx - x)
        rad = np.hypot(xx - x, yy - y)
        edge = s * (0.62 + 0.38 * np.abs(np.cos((ang - turn) * 2.5)) ** 0.7)
        petal = np.clip((edge - rad) * n / 3, 0, 1) * (0.55 + 0.25 * np.clip(rad / s, 0, 1))
        ink[:] = np.maximum(ink, petal)
        ink[:] = np.maximum(ink, np.clip((s * 0.17 - rad) * n / 2, 0, 1))

    def limb(x, y, a, length, w, depth):
        p, bend = [(x, y)], (r.random() - 0.5) * 0.5
        for _ in range(7):
            a += bend * 0.28 + (r.random() - 0.5) * 0.34
            x, y = x + math.cos(a) * length / 7, y + math.sin(a) * length / 7
            p.append((x, y))
            if depth and r.random() < 0.55:
                limb(x, y, a + (0.75 if r.random() < 0.5 else -0.75), length * 0.45, w * 0.5, depth - 1)
        stroke(p, w, w * 0.35)
        for q in p[2:]:
            if r.random() < 0.62:
                flower(q[0] + (r.random() - 0.5) * 0.05, q[1] + (r.random() - 0.5) * 0.05, 0.028 + r.random() * 0.026)
    limb(-0.02, 0.16 + r.random() * 0.1, 0.55, 0.95, 0.018, 2)
    img = bpy.data.images.new(f"print{seed}", n, n, float_buffer=True)
    img.colorspace_settings.name = "Non-Color"
    px = np.ones((n, n, 4), np.float32)
    px[..., :3] = (1 - ink)[..., None]
    img.pixels.foreach_set(px.ravel())
    img.pack()
    return img


# ---------------------------------------------------------------- materials
def material(name):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    t = m.node_tree
    return m, t, t.nodes["Principled BSDF"]


def wood():
    m, t, b = material("lacquer")
    c = t.nodes.new("ShaderNodeTexCoord")
    k = t.nodes.new("ShaderNodeMapping")
    k.inputs["Scale"].default_value = (2.2, 2.2, 2.2)
    t.links.new(c.outputs["Object"], k.inputs[0])

    def tex(kind, data):
        i = t.nodes.new("ShaderNodeTexImage")
        i.image = bpy.data.images.load(str(LIB / "tex" / "dark_planks" / f"{kind}.jpg"))
        i.projection, i.projection_blend = "BOX", 0.2
        if data:
            i.image.colorspace_settings.name = "Non-Color"
        t.links.new(k.outputs[0], i.inputs[0])
        return i.outputs[0]
    mix = t.nodes.new("ShaderNodeMix")
    mix.data_type, mix.blend_type = "RGBA", "MULTIPLY"
    mix.inputs[0].default_value = 1
    t.links.new(tex("Diffuse", False), mix.inputs[6])
    mix.inputs[7].default_value = rgb("#c98a6c")
    t.links.new(mix.outputs[2], b.inputs["Base Color"])
    b.inputs["Roughness"].default_value = 0.34
    b.inputs["Coat Weight"].default_value, b.inputs["Coat Roughness"].default_value = 0.45, 0.2
    return m


def brass():
    m, t, b = material("brass")
    b.inputs["Base Color"].default_value = rgb("#e2bd72")
    b.inputs["Metallic"].default_value, b.inputs["Roughness"].default_value = 1, 0.27
    return m


def petal():
    m, t, b = material("petal")
    b.inputs["Base Color"].default_value = rgb("#f4b9c8")
    b.inputs["Roughness"].default_value = 0.6
    b.inputs["Subsurface Weight"].default_value = 0.4
    return m


FLAMES = []


def paper(i, img):
    """Near the flame the paper is almost white; it warms to amber and then rose towards the top and the corners."""
    m, t, b = material(f"paper{i}")
    n, l = t.nodes, t.links
    g = n.new("ShaderNodeNewGeometry")
    d = n.new("ShaderNodeVectorMath")
    d.operation = "DISTANCE"
    s = n.new("ShaderNodeVectorMath")
    s.operation = "MULTIPLY"
    s.inputs[1].default_value = (1.05, 1.05, 0.80)
    l.new(g.outputs["Position"], s.inputs[0])
    l.new(s.outputs[0], d.inputs[0])
    d.inputs[1].default_value = (0, 0, 0.36 * 0.80)
    ramp = n.new("ShaderNodeValToRGB")
    e = ramp.color_ramp.elements
    e[0].position, e[0].color = 0.25, rgb("#ffd98e")
    e[1].position, e[1].color = 0.60, rgb("#c21f4e")
    for at, c in ((0.31, "#ffb04a"), (0.39, "#ff7f22"), (0.49, "#ee4526")):
        x = e.new(at)
        x.color = rgb(c)
    l.new(d.outputs["Value"], ramp.inputs[0])
    fall = n.new("ShaderNodeMapRange")
    for k, v in zip((1, 2, 3, 4), (0.24, 0.62, 1.0, 0.34)):
        fall.inputs[k].default_value = v
    l.new(d.outputs["Value"], fall.inputs[0])
    fibre = n.new("ShaderNodeTexNoise")
    fibre.inputs["Scale"].default_value, fibre.inputs["Detail"].default_value, fibre.inputs["Distortion"].default_value = 26, 9, 1.4
    rough = n.new("ShaderNodeMapRange")
    for k, v in zip((1, 2, 3, 4), (0.3, 0.7, 0.82, 1.12)):
        rough.inputs[k].default_value = v
    l.new(fibre.outputs[0], rough.inputs[0])
    uv = n.new("ShaderNodeTexImage")
    uv.image = img
    ink = n.new("ShaderNodeMapRange")
    ink.inputs[3].default_value, ink.inputs[4].default_value = 0.16, 1
    l.new(uv.outputs[0], ink.inputs[0])
    power = n.new("ShaderNodeValue")
    FLAMES.append(power)
    v = power.outputs[0]
    for o in (fall, rough, ink):
        k = n.new("ShaderNodeMath")
        k.operation = "MULTIPLY"
        l.new(v, k.inputs[0])
        l.new(o.outputs[0], k.inputs[1])
        v = k.outputs[0]
    tone = n.new("ShaderNodeMix")
    tone.data_type = "RGBA"
    l.new(ink.outputs[0], tone.inputs[0])
    tone.inputs[6].default_value, tone.inputs[7].default_value = rgb("#4a2733"), rgb("#d9cfb8")
    l.new(tone.outputs[2], b.inputs["Base Color"])
    b.inputs["Roughness"].default_value = 0.85
    l.new(ramp.outputs[0], b.inputs["Emission Color"])
    l.new(v, b.inputs["Emission Strength"])
    bump = n.new("ShaderNodeBump")
    bump.inputs["Strength"].default_value, bump.inputs["Distance"].default_value = 0.25, 0.01
    l.new(fibre.outputs[0], bump.inputs["Height"])
    l.new(bump.outputs[0], b.inputs["Normal"])
    return m


WOOD, BRASS, PETAL = wood(), brass(), petal()


def box(at, size, mat, edge=0.006, turn=(0, 0, 0)):
    bpy.ops.mesh.primitive_cube_add(size=1, location=at, rotation=turn)
    o = bpy.context.object
    o.scale = size
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    if edge:
        b = o.modifiers.new("b", "BEVEL")
        b.width, b.segments = edge, 3
    o.data.materials.append(mat)
    bpy.ops.object.shade_smooth_by_angle(angle=0.6)
    return o


# ---------------------------------------------------------------- the lantern; it stands on z = 0, the water
A, LOW, HIGH = 0.24, 0.115, 0.80
for i in range(7):
    box(((i - 3) * 0.122, 0, 0.068 + (rng.random() - 0.5) * 0.003), (0.113, 0.86 - 0.05 * abs(i - 3), 0.05), WOOD, 0.01, (0, 0, (rng.random() - 0.5) * 0.02))
for y in (-0.27, 0.27):
    box((0, y, 0.022), (0.84, 0.07, 0.05), WOOD, 0.012)
for sx in (-1, 1):
    for sy in (-1, 1):
        box((sx * A, sy * A, (LOW + HIGH) / 2), (0.040, 0.040, HIGH - LOW + 0.06), WOOD, 0.006)
        for z in (LOW - 0.012, HIGH + 0.022):
            box((sx * A, sy * A, z), (0.056, 0.056, 0.030), BRASS, 0.007)
        bpy.ops.mesh.primitive_uv_sphere_add(segments=24, ring_count=12, radius=0.021, location=(sx * A, sy * A, HIGH + 0.055))
        bpy.context.object.data.materials.append(BRASS)
        bpy.ops.object.shade_smooth()
for z, w in ((LOW, 0.040), (HIGH, 0.044)):
    for s in (-1, 1):
        box((s * A, 0, z), (w, A * 2, w), WOOD, 0.006)
        box((0, s * A, z), (A * 2, w, w), WOOD, 0.006)
# Two thin laths a side, off centre, so the branch has room.
for s in (-1, 1):
    for t in (-0.092, 0.092):
        box((s * (A + 0.004), t * 1.0, (LOW + HIGH) / 2), (0.013, 0.011, HIGH - LOW), WOOD, 0.002)
        box((t * 1.0, s * (A + 0.004), (LOW + HIGH) / 2), (0.011, 0.013, HIGH - LOW), WOOD, 0.002)
    for z in (0.62,):
        box((s * (A + 0.004), 0, z), (0.013, A * 2, 0.011), WOOD, 0.002)
        box((0, s * (A + 0.004), z), (A * 2, 0.013, 0.011), WOOD, 0.002)
SIDES = [((0, -A + 0.006), 0), ((A - 0.006, 0), math.pi / 2), ((0, A - 0.006), math.pi), ((-A + 0.006, 0), -math.pi / 2)]
for i, ((x, y), turn) in enumerate(SIDES):
    bpy.ops.mesh.primitive_plane_add(size=1, location=(x, y, (LOW + HIGH) / 2), rotation=(math.pi / 2, 0, turn))
    o = bpy.context.object
    o.scale = (A * 2, HIGH - LOW, 1)
    o.data.materials.append(paper(i, print_mask(seed=(3, 11, 4, 8)[i])))
# Petals, on the raft and beside it.
for i in range(34):
    x, y = (rng.random() - 0.5) * 0.86, (rng.random() - 0.5) * 0.86
    if max(abs(x), abs(y)) < A + 0.05:
        continue
    bpy.ops.mesh.primitive_uv_sphere_add(segments=16, ring_count=8, radius=0.027 + rng.random() * 0.012, location=(x, y, 0.099), rotation=(rng.random() * 0.4, rng.random() * 0.4, rng.random() * TAU))
    o = bpy.context.object
    o.scale = (1, 0.7, 0.16)
    o.data.materials.append(PETAL)
    bpy.ops.object.shade_smooth()

# ---------------------------------------------------------------- light and camera
world = bpy.data.worlds.new("w")
scene.world = world
world.use_nodes = True
world.node_tree.nodes["Background"].inputs[0].default_value = (0.022, 0.066, 0.088, 1)


def light(kind, at, power, colour, size):
    d = bpy.data.lights.new("l", kind)
    d.energy, d.color = power, rgb(colour)[:3]
    if kind == "AREA":
        d.size = size
    else:
        d.shadow_soft_size = size
    o = bpy.data.objects.new("l", d)
    o.location = at
    o.rotation_euler = (Vector((0, 0, 0.4)) - Vector(at)).to_track_quat("-Z", "Y").to_euler()
    scene.collection.objects.link(o)
    return d


moon = [(d, d.energy) for d in (light("AREA", (-2.6, 1.5, 2.8), 95, "#cfe8f2", 0.8), light("AREA", (2.4, 1.2, 1.4), 38, "#5fd0d6", 0.9), light("AREA", (-0.8, -3.0, 1.6), 14, "#a9d6de", 1.6))]
spill = [light("POINT", at, 0, c, 0.12) for at, c in (((0, -0.42, 0.26), "#ffb35c"), ((0.42, 0, 0.26), "#ff9a4c"), ((-0.42, 0, 0.26), "#ffa552"))]
cam = bpy.data.objects.new("cam", bpy.data.cameras.new("cam"))
cam.data.lens = 85
turn, up, far = math.radians(28), math.radians(11), 3.45
eye = Vector((math.sin(turn) * math.cos(up), -math.cos(turn) * math.cos(up), math.sin(up))) * far + Vector((0, 0, 0.42))
cam.location, cam.rotation_euler = eye, (Vector((0, 0, 0.42)) - eye).to_track_quat("-Z", "Y").to_euler()
scene.collection.objects.link(cam)
scene.camera = cam

r = scene.render
r.engine = "CYCLES"
prefs = bpy.context.preferences.addons["cycles"].preferences
prefs.compute_device_type = "OPTIX"
prefs.get_devices()
for d in prefs.devices:
    d.use = d.type != "CPU"
scene.cycles.device, scene.cycles.samples, scene.cycles.use_denoising = "GPU", args.samples, True
r.film_transparent = True
r.image_settings.file_format, r.image_settings.color_mode = "PNG", "RGBA"
r.resolution_x, r.resolution_y = args.size, round(args.size * 1.12)
for name, flame, exposure in (("dark", 0.0, 0.55), ("lit", 1.12, 0.0)):
    for f in FLAMES:
        f.outputs[0].default_value = flame
    for d in spill:
        d.energy = 1.1 if flame else 0
    for d, power in moon:
        d.energy = power * (0.42 if flame else 1)
    # The paper keeps the very colours it was given once it is lit.
    scene.view_settings.view_transform, scene.view_settings.look = ("Standard", "None") if flame else ("AgX", "AgX - Punchy")
    scene.view_settings.exposure = exposure
    r.filepath = str(OUT / f"lantern-{name}.png")
    bpy.ops.render.render(write_still=True)
    print("done", name, flush=True)

"""
Renders the site's environments in Blender: scanned rock, wood and plants (scripts/fetch-assets.py) set in scenes built by code.

    blender -b --factory-startup -P scripts/world.py -- <scene> <out> --assets <folder> [--size 3840x2160] [--samples 160] [--frames 300] [--depth] [--check]

Scenes: title, title-tall, night, path, path-tall, shore, grove, wall
With --frames the camera glides in and comes to rest on the still; without it, one still.
With --depth red holds distance (bright is near), green marks water and blue open sky, for parallax, ripples and stars.
Every prop is dropped onto the surface under it. --check lists any that float or sink, and renders nothing.
"""
import json
import math
import sys
from pathlib import Path

import bmesh
import bpy
import numpy as np
from bpy_extras.object_utils import world_to_camera_view
from mathutils import Matrix, Vector
from mathutils.bvhtree import BVHTree

argv = sys.argv[sys.argv.index("--") + 1:]
SCENE, OUT = argv[0], argv[1]
opt = lambda name, default: argv[argv.index(name) + 1] if name in argv else default
LIB = Path(opt("--assets", "world-assets")).resolve()
WIDTH, HEIGHT = (int(v) for v in opt("--size", "1920x1080").split("x"))
FRAMES = int(opt("--frames", "0"))
START, END = int(opt("--from", "1")), int(opt("--to", str(FRAMES)))
SAMPLES = int(opt("--samples", "32"))
DEPTH, CHECK = "--depth" in argv, "--check" in argv
CYCLES = not DEPTH
TALL = SCENE.endswith("-tall")
KIND = SCENE.replace("-tall", "")
FINE = WIDTH * HEIGHT > 3e6      # full detail only where it can be seen

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
link = scene.collection.objects.link
rng = np.random.default_rng(7)


def hexa(h, gain=1.0):
    c = [int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)]
    return tuple((v / 12.92 if v <= 0.04045 else ((v + 0.055) / 1.055) ** 2.4) * gain for v in c) + (1.0,)


# ---------------------------------------------------------------- looks
LOOKS = {
    # sky top, sky low, glow round the moon, fog, light colour, light power, fog density, how fast the fog thins with height
    "title": dict(top="#040a14", low="#1c4454", glow="#a9d5da", fog="#1b4252", sun="#d3e8f4", power=5.0, density=0.0011, tight=60, thin=0.020),
    "night": dict(top="#02050d", low="#12384a", glow="#6fb3c0", fog="#123446", sun="#bcd8ee", power=1.6, density=0.0013, tight=26, thin=0.018),
    "path": dict(top="#040914", low="#1d4658", glow="#a9d6e2", fog="#20495b", sun="#cfe5f4", power=4.4, density=0.0016, tight=30, thin=0.030),
    "shore": dict(top="#030812", low="#1b4054", glow="#a3d0db", fog="#1b4050", sun="#cfe6f4", power=3.0, density=0.0015, tight=26, thin=0.020),
    "grove": dict(top="#030c0d", low="#0f3338", glow="#8fc9c2", fog="#0d2c2c", sun="#c4ece4", power=5.6, density=0.0100, tight=22, thin=0.0),
    "wall": dict(top="#040608", low="#080c10", glow="#26343a", fog="#080b0e", sun="#cfe2ee", power=5.5, density=0.0),
}
L = LOOKS[KIND]


# ---------------------------------------------------------------- noise
def noise(x, y, seed=0):
    xi, yi = np.floor(x).astype(np.int64), np.floor(y).astype(np.int64)
    xf, yf = x - xi, y - yi
    u, v = xf * xf * xf * (xf * (xf * 6 - 15) + 10), yf * yf * yf * (yf * (yf * 6 - 15) + 10)

    def g(ix, iy, dx, dy):
        h = (ix * 374761393 + iy * 668265263 + seed * 1274126177) & 0xFFFFFFFF
        h = ((h ^ (h >> 13)) * 1274126177) & 0xFFFFFFFF
        a = ((h ^ (h >> 16)) & 0xFFFF) / 65536 * 2 * np.pi
        return np.cos(a) * dx + np.sin(a) * dy
    a = g(xi, yi, xf, yf) * (1 - u) + g(xi + 1, yi, xf - 1, yf) * u
    b = g(xi, yi + 1, xf, yf - 1) * (1 - u) + g(xi + 1, yi + 1, xf - 1, yf - 1) * u
    return (a * (1 - v) + b * v) * 1.5


def fbm(x, y, octaves=5, seed=0, ridged=False):
    total, amp, norm = 0, 1.0, 0
    for i in range(octaves):
        n = noise(x * 2 ** i, y * 2 ** i, seed + i)
        total = total + (1 - np.abs(n) * 2 if ridged else n) * amp
        norm += amp
        amp *= 0.5
    return total / norm


def slopes(x, y, seed):
    """Value noise with its slope, which is what lets the terrain below erode itself."""
    xi, yi = np.floor(x).astype(np.int64), np.floor(y).astype(np.int64)
    f, g = x - xi, y - yi
    u, v = f * f * f * (f * (f * 6 - 15) + 10), g * g * g * (g * (g * 6 - 15) + 10)
    du, dv = 30 * f * f * (f * (f - 2) + 1), 30 * g * g * (g * (g - 2) + 1)

    def r(ix, iy):
        h = (ix * 374761393 + iy * 668265263 + seed * 1274126177) & 0xFFFFFFFF
        h = ((h ^ (h >> 13)) * 1274126177) & 0xFFFFFFFF
        return ((h ^ (h >> 16)) & 0xFFFFF) / 0xFFFFF
    a, b, c, d = r(xi, yi), r(xi + 1, yi), r(xi, yi + 1), r(xi + 1, yi + 1)
    k1, k2, k3 = b - a, c - a, a - b - c + d
    return a + k1 * u + k2 * v + k3 * u * v, du * (k1 + k3 * v), dv * (k2 + k3 * u)


def eroded(x, y, octaves=11, seed=0):
    """Mountains: steep faces shed detail and gullies keep it."""
    a, amp, dx, dy = 0.0, 1.0, 0.0, 0.0
    for i in range(octaves):
        n, nx, ny = slopes(x, y, seed + i)
        dx, dy = dx + nx, dy + ny
        a = a + amp * n / (1 + dx * dx + dy * dy)
        amp *= 0.5
        x, y = (0.8 * x - 0.6 * y) * 2, (0.6 * x + 0.8 * y) * 2
    return a


# ---------------------------------------------------------------- shader helpers
class Nodes:
    def __init__(self, tree, clear=True):
        self.t = tree
        if clear:
            tree.nodes.clear()

    def new(self, kind, **props):
        n = self.t.nodes.new(kind)
        for k, v in props.items():
            setattr(n, k, v)
        return n

    def put(self, socket, value):
        if isinstance(value, bpy.types.NodeSocket):
            self.t.links.new(value, socket)
        else:
            socket.default_value = value

    def m(self, op, a, b=0.0, c=0.0, clamp=False):
        n = self.new("ShaderNodeMath", operation=op, use_clamp=clamp)
        for s, v in zip(n.inputs, (a, b, c)):
            self.put(s, v)
        return n.outputs[0]

    def dot(self, a, b):
        n = self.new("ShaderNodeVectorMath", operation="DOT_PRODUCT")
        self.put(n.inputs[0], a)
        self.put(n.inputs[1], b)
        return n.outputs["Value"]

    def mix(self, f, a, b):
        n = self.new("ShaderNodeMix", data_type="RGBA")
        self.put(n.inputs[0], f)
        self.put(n.inputs[6], a)
        self.put(n.inputs[7], b)
        return n.outputs[2]

    def noise(self, vector, scale, detail=6.0, rough=0.6, drift=0.0):
        n = self.new("ShaderNodeTexNoise")
        if drift and FRAMES:
            n.noise_dimensions = "4D"
            for f in (1, FRAMES):
                n.inputs["W"].default_value = (f - FRAMES) * drift
                n.inputs["W"].keyframe_insert("default_value", frame=f)
        self.put(n.inputs["Vector"], vector)
        n.inputs["Scale"].default_value = scale
        n.inputs["Detail"].default_value = detail
        n.inputs["Roughness"].default_value = rough
        return n.outputs[0]

    def ramp(self, f, stops):
        n = self.new("ShaderNodeValToRGB")
        e = n.color_ramp.elements
        while len(e) < len(stops):
            e.new(0.5)
        for el, (p, c) in zip(e, stops):
            el.position, el.color = p, c
        self.put(n.inputs[0], f)
        return n.outputs[0]


SUN = Vector((0, 1, 0.1)).normalized()   # set by each scene before materials are made


def finish(n, shader, fog=1.0):
    """Every surface fades into the air with distance, and the air glows toward the light."""
    out = next((q for q in n.t.nodes if q.type == "OUTPUT_MATERIAL" and q.is_active_output), None) or n.new("ShaderNodeOutputMaterial")
    if not fog or not L["density"]:
        n.t.links.new(shader, out.inputs[0])
        return
    cam, geo = n.new("ShaderNodeCameraData"), n.new("ShaderNodeNewGeometry")
    z = n.new("ShaderNodeSeparateXYZ")
    n.put(z.inputs[0], geo.outputs["Position"])
    height = n.m("POWER", 2.718, n.m("MULTIPLY", n.m("MAXIMUM", z.outputs[2], 0.0), -L["thin"]))
    d = n.m("MULTIPLY", n.m("MULTIPLY", cam.outputs["View Distance"], -L["density"] * fog), height)
    amount = n.m("SUBTRACT", 1.0, n.m("POWER", 2.718, d))
    toward = n.m("MAXIMUM", n.m("MULTIPLY", n.dot(geo.outputs["Incoming"], tuple(SUN)), -1.0), 0.0)
    colour = n.mix(n.m("POWER", toward, float(L.get("tight", 14))), hexa(L["fog"]), hexa(L["glow"], 0.55))
    em = n.new("ShaderNodeEmission")
    n.put(em.inputs[0], colour)
    mix = n.new("ShaderNodeMixShader")
    n.put(mix.inputs[0], amount)
    n.t.links.new(shader, mix.inputs[1])
    n.t.links.new(em.outputs[0], mix.inputs[2])
    n.t.links.new(mix.outputs[0], out.inputs[0])


def material(name, build, fog=1.0):
    mat = bpy.data.materials.new(name)
    n = Nodes(mat.node_tree)
    finish(n, build(n), fog)
    # The haze in each material glows faintly. Without this, every blade of grass would be sorted as a lamp.
    if fog > 0.3 and "Emission Strength" not in [l.to_socket.name for l in mat.node_tree.links]:
        mat.cycles.emission_sampling = "NONE"
    return mat


def stone(dark="#0c0b0d", light="#3a3432", scale=0.35, rough=0.82, bump=0.6, blocks=None, wear=None, gilded=None):
    def build(n):
        pos = n.new("ShaderNodeNewGeometry").outputs["Position"]
        a, b, c = n.noise(pos, scale, 12, 0.68), n.noise(pos, scale * 9, 8, 0.72), n.noise(pos, scale * 60, 4, 0.7)
        streak = n.new("ShaderNodeMapping")
        n.put(streak.inputs[0], pos)
        streak.inputs["Scale"].default_value = (1.0, 1.0, 0.12)
        run = n.noise(streak.outputs[0], scale * 5, 8, 0.65)
        colour = n.mix(n.m("MULTIPLY", n.m("MULTIPLY", a, n.m("ADD", b, 0.35)), n.m("ADD", run, 0.45), clamp=True), hexa(dark), hexa(light))
        height = n.m("ADD", n.m("ADD", a, n.m("MULTIPLY", b, 0.42)), n.m("MULTIPLY", c, 0.07))
        if blocks:
            t = n.new("ShaderNodeTexBrick")
            n.put(t.inputs["Vector"], n.new("ShaderNodeTexCoord").outputs["Object"])
            for k, v in (("Scale", 1.0), ("Brick Width", blocks[0]), ("Row Height", blocks[1]), ("Mortar Size", 0.055), ("Mortar Smooth", 0.35), ("Bias", 0.0)):
                t.inputs[k].default_value = v
            t.inputs["Color1"].default_value, t.inputs["Color2"].default_value = (0.42, 0.42, 0.42, 1), (1.25, 1.2, 1.12, 1)
            t.inputs["Mortar"].default_value = (0.14, 0.12, 0.12, 1)
            mul = n.new("ShaderNodeMix", data_type="RGBA", blend_type="MULTIPLY")
            mul.inputs[0].default_value = 0.85
            n.put(mul.inputs[6], colour)
            n.put(mul.inputs[7], t.outputs["Color"])
            colour = mul.outputs[2]
            height = n.m("SUBTRACT", height, n.m("MULTIPLY", t.outputs["Fac"], 0.75))
        if wear:
            edge = n.m("MULTIPLY", n.m("SUBTRACT", n.new("ShaderNodeNewGeometry").outputs["Pointiness"], 0.507), 22.0, clamp=True)
            colour = n.mix(n.m("MULTIPLY", edge, n.m("ADD", b, 0.2)), colour, hexa(wear))
        p = n.new("ShaderNodeBsdfPrincipled")
        roughness = n.m("SUBTRACT", rough + 0.12, n.m("MULTIPLY", b, 0.3))
        if gilded:
            g = n.new("ShaderNodeAttribute", attribute_name="gilt").outputs["Fac"]
            left = n.m("MULTIPLY", n.m("SUBTRACT", n.m("ADD", a, n.m("MULTIPLY", b, 0.6)), 0.62), 9.0, clamp=True)
            g = n.m("MULTIPLY", n.m("MULTIPLY", n.m("SUBTRACT", g, 0.35), 4.0, clamp=True), left)
            colour = n.mix(g, colour, hexa(gilded))
            roughness = n.m("SUBTRACT", roughness, n.m("MULTIPLY", g, 0.5))
            n.put(p.inputs["Metallic"], g)
        n.put(p.inputs["Base Color"], colour)
        n.put(p.inputs["Roughness"], roughness)
        bm = n.new("ShaderNodeBump")
        bm.inputs["Strength"].default_value = bump
        bm.inputs["Distance"].default_value = 0.25
        n.put(bm.inputs["Height"], height)
        n.put(p.inputs["Normal"], bm.outputs[0])
        return p.outputs[0]
    return material("stone", build)


def glow(name, colour, power, fog=0.0):
    def build(n):
        e = n.new("ShaderNodeEmission")
        e.inputs[0].default_value = hexa(colour)
        e.inputs[1].default_value = power
        return e.outputs[0]
    return material(name, build, fog)


# ---------------------------------------------------------------- geometry
def mesh(name, verts, faces, mat=None, smooth=False):
    me = bpy.data.meshes.new(name)
    verts = np.asarray(verts, dtype=np.float32)
    if isinstance(faces, np.ndarray):
        k = faces.shape[1]
        me.vertices.add(len(verts))
        me.vertices.foreach_set("co", verts.ravel())
        me.loops.add(faces.size)
        me.loops.foreach_set("vertex_index", faces.astype(np.int32).ravel())
        me.polygons.add(len(faces))
        me.polygons.foreach_set("loop_start", np.arange(0, faces.size, k, dtype=np.int32))
        me.update(calc_edges=True)
    else:
        me.from_pydata([tuple(v) for v in verts], [], faces)
    if smooth:
        me.polygons.foreach_set("use_smooth", np.ones(len(me.polygons), dtype=bool))
    o = bpy.data.objects.new(name, me)
    if mat:
        me.materials.append(mat)
    link(o)
    return o


def field(name, xs, ys, height, mat):
    gx, gy = np.meshgrid(xs, ys)
    v = np.stack([gx.ravel(), gy.ravel(), height(gx, gy).ravel()], 1)
    w = len(xs)
    i = (np.arange(len(ys) - 1)[:, None] * w + np.arange(w - 1)[None, :]).ravel()
    return mesh(name, v, np.stack([i, i + 1, i + w + 1, i + w], 1), mat, True)


def box(cx, cy, cz, sx, sy, sz, mat, turn=0.0, bevel=0.0):
    x, y, z = sx / 2, sy / 2, sz / 2
    v = [(a, b, c) for a in (-x, x) for b in (-y, y) for c in (-z, z)]
    o = mesh("box", v, [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)], mat)
    o.location, o.rotation_euler = (cx, cy, cz), (0, 0, turn)
    if bevel:
        b = o.modifiers.new("b", "BEVEL")
        b.width, b.segments = bevel, 2
    return o


def arc(cx, cy, r, a, b, n=40):
    return [(cx + math.cos(t) * r, cy + math.sin(t) * r) for t in np.linspace(a, b, n)]


def noise3(x, y, z, seed=0):
    i = [np.floor(v).astype(np.int32) for v in (x, y, z)]
    f = [(v - k).astype(np.float32) for v, k in zip((x, y, z), i)]
    f = [v * v * (3 - 2 * v) for v in f]

    def r(a, b, c):
        h = ((i[0] + a).astype(np.int64) * 374761393 + (i[1] + b) * 668265263 + (i[2] + c) * 2147483647 + seed * 1274126177) & 0xFFFFFFFF
        h = ((h ^ (h >> 13)) * 1274126177) & 0xFFFFFFFF
        return ((h ^ (h >> 16)) & 0xFFFF).astype(np.float32) / 65535
    lerp = lambda a, b, t: a + (b - a) * t
    q = [lerp(lerp(r(0, 0, c), r(1, 0, c), f[0]), lerp(r(0, 1, c), r(1, 1, c), f[0]), f[1]) for c in (0, 1)]
    return lerp(q[0], q[1], f[2]) * 2 - 1


def lathe(at, prof, mat, seg=48):
    v = [(math.cos(k / seg * 2 * math.pi) * r, math.sin(k / seg * 2 * math.pi) * r, h) for r, h in prof for k in range(seg)]
    f = [(i * seg + k, i * seg + (k + 1) % seg, (i + 1) * seg + (k + 1) % seg, (i + 1) * seg + k) for i in range(len(prof) - 1) for k in range(seg)]
    o = mesh("lathe", v, f, mat, True)
    o.location = at
    return o


def blossom(light="#f0e4ee", deep="#8f7d9c", through=0.5):
    def build(n):
        tone = n.new("ShaderNodeAttribute", attribute_name="tone").outputs["Fac"]
        c = n.mix(tone, hexa(deep), hexa(light))
        d, t = n.new("ShaderNodeBsdfDiffuse"), n.new("ShaderNodeBsdfTranslucent")
        n.put(d.inputs[0], c)
        n.put(t.inputs[0], c)
        mix = n.new("ShaderNodeMixShader")
        mix.inputs[0].default_value = through
        n.t.links.new(d.outputs[0], mix.inputs[1])
        n.t.links.new(t.outputs[0], mix.inputs[2])
        return mix.outputs[0]
    return material("blossom", build)


def blades_at(x, y, ground, mat, height=(0.5, 1.2), plumes=0.0):
    """Tufts at given spots: tall reeds, some carrying a pale feathered head."""
    k = len(x)
    if not k:
        return
    head = rng.random(k) < plumes
    tall = height[0] + (height[1] - height[0]) * rng.random(k) + head * 0.7
    turn, lean = rng.random(k) * np.pi, rng.normal(size=(k, 2)) * 0.2 + np.array([-0.18, 0])
    root = np.stack([x, y, ground(x, y) - 0.05], 1)
    side = np.stack([np.cos(turn), np.sin(turn), np.zeros(k)], 1)
    far = (1 + np.hypot(x, y) * 0.035)
    rings, tips = [], []
    for lv, w in ((0, 1), (0.4, 0.95), (0.7, 0.7), (0.86, 0.45), (1.0, 0.05)):
        c = root + np.stack([lean[:, 0] * lv ** 2 * tall, lean[:, 1] * lv ** 2 * tall, lv * tall], 1)
        e = (0.0030 * far * w * np.where(head & (lv > 0.65) & (lv < 1), 5.5, 1))[:, None] * side
        rings += [c - e, c + e]
        tips += [np.where(head & (lv > 0.65), 1.6, lv)] * 2
    v = np.stack(rings, 1).reshape(-1, 3)
    base = np.arange(k)[:, None] * 10
    o = mesh("reeds", v, np.concatenate([base + np.array([[i, i + 1, i + 3, i + 2]]) for i in range(0, 8, 2)]), mat)
    o.data.attributes.new("tip", "FLOAT", "POINT").data.foreach_set("value", np.stack(tips, 1).astype(np.float32).ravel())
    o.data.attributes.new("tone", "FLOAT", "POINT").data.foreach_set("value", np.repeat(rng.random(k), 10).astype(np.float32))


def grass_material(root, body, tip, plume=None, accent=None, shine=0.62):
    def build(n):
        def attr(name):
            return n.new("ShaderNodeAttribute", attribute_name=name).outputs["Fac"]
        t, tone = attr("tip"), attr("tone")
        c = n.ramp(n.m("DIVIDE", t, 1.6), [(0.0, hexa(root)), (0.4, hexa(body)), (0.68, hexa(tip)), (1.0, hexa(plume or tip))])
        c = n.mix(n.m("MULTIPLY", tone, 0.5), c, hexa(root))
        if accent:
            # Drifts of a second colour run through the field.
            pos = n.new("ShaderNodeNewGeometry").outputs["Position"]
            drift = n.m("MULTIPLY", n.m("SUBTRACT", n.m("ADD", n.noise(pos, 0.07, 4, 0.6), n.m("MULTIPLY", tone, 0.16)), 0.58), 9.0, clamp=True)
            c = n.mix(n.m("MULTIPLY", drift, n.m("MINIMUM", t, 1.0)), c, hexa(accent))
        d, tr = n.new("ShaderNodeBsdfDiffuse"), n.new("ShaderNodeBsdfTranslucent")
        n.put(d.inputs[0], c)
        n.put(tr.inputs[0], c)
        mix = n.new("ShaderNodeMixShader")
        mix.inputs[0].default_value = shine
        n.t.links.new(d.outputs[0], mix.inputs[1])
        n.t.links.new(tr.outputs[0], mix.inputs[2])
        return mix.outputs[0]
    return material("grass", build)


def ridges(layers, mat, seed=20):
    for i, (dist, high, wide, base) in enumerate(layers):
        deep = high * 3.2
        xs, ys = np.linspace(-wide, wide, 1500 if CYCLES else 700), np.linspace(0, deep, 420 if CYCLES else 200)

        def shape(gx, gy, i=i, high=high, deep=deep):
            s = high * 1.25
            up = np.clip(gy / deep, 0, 1)
            h = eroded(gx / s + i * 17.3 + seed, gy / s + i * 5.1, 11 if i < 2 else 9, seed + i * 13)
            broad = 0.5 + 0.5 * fbm(gx / (high * 3.4), gy / (high * 3.4) + i, 2, seed + i)
            return base + np.sin(up * np.pi) ** 0.75 * high * (0.1 + 0.92 * 1.35 * np.tanh(0.74 * h * (0.45 + 0.75 * broad)))      # no needles
        o = field(f"ridge{i}", xs, ys, shape, mat)
        o.location.y = dist


def peaks(name, tops, xs, ys, base, mat, seed=3, grain=0.17):
    """Alpine mountains: each top is (x, y, height, radius), with sharp ridges running down from it and gullies between."""
    def shape(gx, gy):
        out = np.full(np.broadcast(gx, gy).shape, 0.0)
        for i, (x, y, high, wide) in enumerate(tops):
            q = wide * 0.5
            dx = gx - x + fbm(gx / q + i * 7, gy / q, 6, seed + i) * wide * 0.20
            dy = gy - y + fbm(gx / q, gy / q + i * 5, 6, seed + 9 + i) * wide * 0.20
            a, d = np.arctan2(dy, dx), np.hypot(dx, dy)
            # Each ridge is a crease: the slope falls away on both sides of it.
            crease = np.abs(np.sin(a * 2.5 + i * 2.1 + d / wide * 0.8))
            side = np.abs(np.sin(a * 6 + i * 1.3 - d / wide * 2.2))
            t = np.clip(1 - d / wide * (1 + 0.55 * crease ** 0.8 + 0.16 * side), 0, 1)
            out = np.maximum(out, high * t ** 1.18)
        s_ = max(t[2] for t in tops)
        rough = eroded(gx / (s_ * 0.42) + seed, gy / (s_ * 0.42), 12, seed) - 0.5
        return base + out + rough * s_ * grain * np.clip(out / (s_ * 0.35), 0.2, 1)
    gx, gy = np.linspace(*xs, (3000 if FINE else 1600) if CYCLES else 700), np.linspace(*ys, (1100 if FINE else 620) if CYCLES else 260)
    kept = {}
    o = field(name, gx, gy, lambda x, y: kept.setdefault("h", shape(x, y)), mat)
    # Snow by the lie of the land: it slides off the steep faces, fills the gullies and leaves the ribs between them bare.
    h, dx, dy = kept["h"], gx[1] - gx[0], gy[1] - gy[0]
    fy, fx = np.fft.fftfreq(h.shape[0], dy)[:, None], np.fft.rfftfreq(h.shape[1], dx)[None, :]
    soft = lambda r: np.fft.irfft2(np.fft.rfft2(h) * np.exp(-2 * (math.pi * r) ** 2 * (fx * fx + fy * fy)), s=h.shape)
    k = max(t[2] for t in tops) / 200
    near, wide = soft(1.6 * k), soft(7 * k)
    sy, sx = np.gradient(near, dy, dx)
    snow = 1.13 - np.hypot(sx, sy) * 0.52 + np.clip((wide - near) / (2.2 * k), -0.45, 0.45) + np.clip((h - base) / (150 * k) - 0.45, -0.35, 0.12)
    o.data.attributes.new("snow", "FLOAT", "POINT").data.foreach_set("value", snow.ravel().astype(np.float32))
    return o


H = math.pi / 2


# ---------------------------------------------------------------- scanned surfaces
def image(path, data=False):
    im = bpy.data.images.load(str(path), check_existing=True)
    if data:
        im.colorspace_settings.name = "Non-Color"
    return im


def scanned(n, name, size, coords="Position", turn=0.35):
    """A photographed surface projected from three sides: colour, roughness and height."""
    mp = n.new("ShaderNodeMapping")
    n.put(mp.inputs[0], n.new("ShaderNodeNewGeometry").outputs["Position"] if coords == "Position" else n.new("ShaderNodeTexCoord").outputs["Object"])
    mp.inputs["Scale"].default_value = (1 / size,) * 3
    mp.inputs["Rotation"].default_value = (0, 0, turn)

    def tex(kind, data):
        t = n.new("ShaderNodeTexImage", projection="BOX", projection_blend=0.3)
        t.image = image(LIB / "tex" / name / f"{kind}.jpg", data)
        n.put(t.inputs[0], mp.outputs[0])
        return t.outputs[0]
    return tex("Diffuse", False), tex("Rough", True), tex("Displacement", True)


def tinted(n, colour, tint, sat, gain):
    h = n.new("ShaderNodeHueSaturation")
    h.inputs["Saturation"].default_value, h.inputs["Value"].default_value = sat, gain
    n.put(h.inputs["Color"], colour)
    mul = n.new("ShaderNodeMix", data_type="RGBA", blend_type="MULTIPLY")
    mul.inputs[0].default_value = 1.0
    n.put(mul.inputs[6], h.outputs[0])
    mul.inputs[7].default_value = hexa(tint)
    return mul.outputs[2]


def settled(n, line, soft=6.0, broken=0.5, scale=0.9):
    """Where snow or moss can lie: on faces that look up, with a ragged edge."""
    geo = n.new("ShaderNodeNewGeometry")
    z = n.new("ShaderNodeSeparateXYZ")
    n.put(z.inputs[0], geo.outputs["Normal"])
    rag = n.m("MULTIPLY", n.m("SUBTRACT", n.noise(geo.outputs["Position"], scale, 10, 0.68), 0.5), broken)
    return n.m("MULTIPLY", n.m("SUBTRACT", n.m("ADD", z.outputs[2], rag), line), soft, clamp=True)


def surface(name, size, tint="#ffffff", sat=0.4, gain=1.0, deep=0.05, wet=0.0, snow=None, moss=None, wear=0.0, coords="Position", macro=0.12, fog=1.0, second=None, inlaid=None):
    """Scanned rock, wood or tile, cooled to the moonlight. snow and moss are lines between 0 and 1: lower settles on more."""
    def build(n):
        c, r, h = scanned(n, name, size, coords)
        c2, r2, h2 = scanned(n, second or name, size * 0.27, coords, 1.1)      # a closer look, so nothing is soft up close
        c = tinted(n, n.mix(0.32, c, c2), tint, sat, gain)
        pos = n.new("ShaderNodeNewGeometry").outputs["Position"]
        broad = n.noise(pos, macro, 6, 0.6)
        c = n.mix(n.m("MULTIPLY", n.m("SUBTRACT", 0.62, broad), 2.2, clamp=True), c, hexa("#03060a"))
        height = n.m("ADD", h, n.m("MULTIPLY", h2, 0.3))
        rough = n.m("SUBTRACT", r, wet)
        if wear:
            edge = n.m("MULTIPLY", n.m("SUBTRACT", n.new("ShaderNodeNewGeometry").outputs["Pointiness"], 0.508), 18.0, clamp=True)
            c = n.mix(n.m("MULTIPLY", edge, n.m("MULTIPLY", n.m("ADD", h2, 0.2), wear)), c, hexa("#c4d8dd"))
        if moss is not None:
            f = settled(n, moss, 4.0, 0.9, 0.7)
            c = n.mix(n.m("MULTIPLY", f, 0.85), c, n.mix(n.noise(pos, 6, 8, 0.7), hexa("#0b1f1a"), hexa("#3f6f5c")))
            rough = n.m("ADD", rough, n.m("MULTIPLY", f, 0.3))
        if snow is not None:
            if snow == "laid":      # worked out with the land, see peaks()
                lies = n.new("ShaderNodeAttribute", attribute_name="snow").outputs["Fac"]
                f = n.m("MULTIPLY", n.m("SUBTRACT", n.m("ADD", lies, n.m("MULTIPLY", n.m("SUBTRACT", n.noise(pos, 0.16, 8, 0.7), 0.5), 0.5)), 0.44), 6.0, clamp=True)
            else:
                f = settled(n, snow)
            c = n.mix(f, c, n.mix(n.noise(pos, 1.7, 6, 0.6), hexa("#9dbccb"), hexa("#dcecf3")))
            rough = n.mix(f, rough, (0.62,) * 3 + (1,))
            height = n.m("ADD", height, n.m("MULTIPLY", f, 0.5))
        p = n.new("ShaderNodeBsdfPrincipled")
        n.put(p.inputs["Base Color"], c)
        n.put(p.inputs["Roughness"], rough)
        if inlaid:
            line, groove = inlaid(n)
            height = n.m("SUBTRACT", height, n.m("MULTIPLY", groove, 6.0))
            n.put(p.inputs["Emission Color"], hexa("#a6f5e0"))
            n.put(p.inputs["Emission Strength"], n.m("MULTIPLY", line, 5.5))
        bm = n.new("ShaderNodeBump")
        bm.inputs["Strength"].default_value, bm.inputs["Distance"].default_value = 1.0, deep
        n.put(bm.inputs["Height"], height)
        n.put(p.inputs["Normal"], bm.outputs[0])
        return p.outputs[0]
    return material(name, build, fog)


BROUGHT = {}


def bring(asset, *names, tint="#b9d0da", sat=0.4, gain=0.8, snow=None, moss=None, fog=1.0):
    """Scanned models from the asset folder, their own materials cooled to match. Returns objects to copy from."""
    key = (asset, names, tint, sat, gain, snow)
    if key in BROUGHT:
        return BROUGHT[key]
    with bpy.data.libraries.load(str(LIB / asset / f"{asset}.blend")) as (src, dst):
        dst.objects = [n for n in src.objects if n in names] if names else [n for n in src.objects if "geometry_nodes" not in n]
    got = [o for o in dst.objects if o and o.type == "MESH"]
    for m in {s.material for o in got for s in o.material_slots if s.material}:
        n = Nodes(m.node_tree, clear=False)
        for q in list(m.node_tree.nodes):
            if q.type != "TEX_IMAGE" or not q.image:
                continue
            file = Path(bpy.path.abspath(q.image.filepath, library=q.image.library))
            if not file.exists():
                q.image.filepath = str(LIB / asset / "textures" / file.name)
            if "diff" in file.name.lower():
                outs = [l.to_socket for l in q.outputs["Color"].links]
                c = tinted(n, q.outputs["Color"], tint, sat, gain)
                if moss is not None:
                    c = n.mix(n.m("MULTIPLY", settled(n, moss, 4.0, 0.9, 1.4), 0.8), c, hexa("#2c5547"))
                if snow is not None:
                    c = n.mix(settled(n, snow, 6.0, 0.55, 2.0), c, hexa("#d3e6ee"))
                for s in outs:
                    n.put(s, c)
        out = next(q for q in m.node_tree.nodes if q.type == "OUTPUT_MATERIAL")
        finish(n, out.inputs[0].links[0].from_socket, fog)
        m.cycles.emission_sampling = "NONE"
    BROUGHT[key] = got
    return got


# ---------------------------------------------------------------- placing things
PLACED, TREES = [], {}


def below(obj):
    """A search tree of an object in world space, for finding its surface."""
    if obj.name not in TREES:
        bpy.context.view_layer.update()
        dg = bpy.context.evaluated_depsgraph_get()
        TREES[obj.name] = (BVHTree.FromObject(obj, dg), obj.matrix_world.copy(), obj.matrix_world.inverted())
    return TREES[obj.name]


def ground_at(x, y, on, top=400.0):
    """Height and slope of the highest surface under a spot."""
    best = None
    for o in on:
        tree, there, back = below(o)
        hit, normal, _, _ = tree.ray_cast(back @ Vector((x, y, top)), (back.to_3x3() @ Vector((0, 0, -1))).normalized())
        if hit is not None:
            p = there @ hit
            if best is None or p.z > best[0]:
                best = (p.z, (there.to_3x3() @ normal).normalized())
    return best


def copy(src, at, turn=0.0, size=1.0, tilt=(0.0, 0.0), name=None):
    o = src.copy()
    o.location, o.rotation_mode = at, "XYZ"
    o.rotation_euler, o.scale = (tilt[0], tilt[1], turn), (size,) * 3 if not hasattr(size, "__len__") else size
    link(o)
    if name:
        o["prop"] = name
    return o


def seat(src, x, y, on, foot=0.4, turn=0.0, size=1.0, sink=0.03, name=None, lean=0.0):
    """Stands a prop on whatever is under it. The lowest point under its foot decides, so no edge hangs in the air."""
    spots = [ground_at(x + math.cos(a) * foot * size, y + math.sin(a) * foot * size, on) for a in np.linspace(0, 2 * math.pi, 8, endpoint=False)] + [ground_at(x, y, on)]
    spots = [s for s in spots if s]
    if not spots:
        raise SystemExit(f"nothing under {name or src.name} at {x:.1f}, {y:.1f}")
    z = min(s[0] for s in spots) - sink * size
    up = spots[-1][1]
    o = copy(src, (x, y, z), turn, size, (-up.y * lean, up.x * lean), name or src.name)
    PLACED.append((name or src.name, o, on))
    return o


class Kit:
    """Builds a prop from overlapping parts as one mesh, and can tell whether every part really touches the rest."""

    def __init__(self):
        self.parts = []

    def add(self, v, f, slot=0, smooth=False):
        self.parts.append((np.asarray(v, dtype=float), [tuple(int(i) for i in q) for q in f], slot, smooth))
        return self

    def box(self, at, size, slot=0, turn=0.0, tilt=(0.0, 0.0), edge=0.02):
        x, y, z = (s / 2 for s in size)
        e = min(edge, x * 0.6, y * 0.6, z * 0.6)
        v = []
        for a in (-1, 1):
            for b in (-1, 1):
                for c in (-1, 1):
                    v += [(a * x, b * (y - e), c * (z - e)), (a * (x - e), b * y, c * (z - e)), (a * (x - e), b * (y - e), c * z)]
        k = lambda a, b, c, i: ((a > 0) * 4 + (b > 0) * 2 + (c > 0)) * 3 + i
        f = []
        for s in (-1, 1):
            f += [[k(s, -1, -1, 0), k(s, 1, -1, 0), k(s, 1, 1, 0), k(s, -1, 1, 0)][::s], [k(1, s, -1, 1), k(-1, s, -1, 1), k(-1, s, 1, 1), k(1, s, 1, 1)][::s], [k(-1, -1, s, 2), k(1, -1, s, 2), k(1, 1, s, 2), k(-1, 1, s, 2)][::s]]
            for t in (-1, 1):
                f += [[k(s, t, -1, 0), k(s, t, 1, 0), k(s, t, 1, 1), k(s, t, -1, 1)][::-s * t], [k(s, -1, t, 0), k(s, 1, t, 0), k(s, 1, t, 2), k(s, -1, t, 2)][::s * t], [k(-1, s, t, 1), k(1, s, t, 1), k(1, s, t, 2), k(-1, s, t, 2)][::-s * t]]
                for u in (-1, 1):
                    f.append([k(s, t, u, 0), k(s, t, u, 1), k(s, t, u, 2)][::s * t * u])
        m = np.array(Matrix.Translation(at) @ Matrix.Rotation(turn, 4, "Z") @ Matrix.Rotation(tilt[1], 4, "Y") @ Matrix.Rotation(tilt[0], 4, "X"))
        return self.add(np.array(v) @ m[:3, :3].T + m[:3, 3], f, slot)

    def loft(self, rows, slot=0, sides=0, seg=72, at=(0, 0, 0), turn=0.0, lift=0.0, reach=1.0, smooth=True, rough=0.0):
        """Rings stacked into a turned or many-sided shape. lift raises the corners of the outer rings, as on a temple roof."""
        t = np.arange(seg) / seg * 2 * math.pi
        if sides:
            w = math.pi / sides
            shape = math.cos(w) / np.cos((t % (2 * w)) - w)
            corner = np.abs((t % (2 * w)) - w) / w
        else:
            shape, corner = np.ones(seg), np.zeros(seg)
        v = []
        for r, z in rows:
            q = r * shape * (1 + rough * noise(np.cos(t) * 2 + 9, np.sin(t) * 2 + z * 3))
            v.append(np.stack([at[0] + np.cos(t + turn) * q, at[1] + np.sin(t + turn) * q, at[2] + z + lift * corner ** 3 * min(1.0, r / reach) ** 3], 1))
        f = [(i * seg + k, i * seg + (k + 1) % seg, (i + 1) * seg + (k + 1) % seg, (i + 1) * seg + k) for i in range(len(rows) - 1) for k in range(seg)]
        f += [tuple(range(seg))[::-1], tuple(range((len(rows) - 1) * seg, len(rows) * seg))]
        return self.add(np.concatenate(v), f, slot, smooth)

    def tube(self, pts, r, slot=0, seg=10):
        pts = [Vector(p) for p in pts]
        v, side = [], None
        for i, p in enumerate(pts):
            d = (pts[min(i + 1, len(pts) - 1)] - pts[max(i - 1, 0)]).normalized()
            side = (side - d * side.dot(d)).normalized() if side else d.orthogonal().normalized()
            b, w = d.cross(side), r[i] if hasattr(r, "__len__") else r
            v += [p + (side * math.cos(a) + b * math.sin(a)) * w for a in np.arange(seg) / seg * 2 * math.pi]
        f = [(i * seg + k, i * seg + (k + 1) % seg, (i + 1) * seg + (k + 1) % seg, (i + 1) * seg + k) for i in range(len(pts) - 1) for k in range(seg)]
        f += [tuple(range(seg))[::-1], tuple(range((len(pts) - 1) * seg, len(pts) * seg))]
        return self.add([tuple(p) for p in v], f, slot, True)

    def loose(self, near=0.004):
        """Parts that touch nothing else."""
        trees = [BVHTree.FromPolygons([tuple(p) for p in v], f) for v, f, _, _ in self.parts]
        lo, hi = [v.min(0) - near for v, *_ in self.parts], [v.max(0) + near for v, *_ in self.parts]
        seen, todo = {0}, [0]
        while todo:
            a = todo.pop()
            for b in range(len(trees)):
                if b in seen or (lo[a] > hi[b]).any() or (lo[b] > hi[a]).any():
                    continue
                if trees[a].overlap(trees[b]) or any(trees[a].find_nearest(tuple(p), near)[0] for p in self.parts[b][0][:400]):
                    seen.add(b)
                    todo.append(b)
        return len(trees) - len(seen)

    def make(self, name, *mats, sharp=32):
        """One mesh. The object is not in the scene yet: seat or copy it."""
        if CHECK and self.loose():
            print(f"CHECK {name}: {self.loose()} of {len(self.parts)} parts are not attached")
        me, base, v, f, slot = bpy.data.meshes.new(name), 0, [], [], []
        for pv, pf, s, _ in self.parts:
            v.append(pv)
            f += [tuple(i + base for i in q) for q in pf]
            slot += [s] * len(pf)
            base += len(pv)
        me.from_pydata([tuple(p) for p in np.concatenate(v)], [], f)
        for m in mats:
            me.materials.append(m)
        me.polygons.foreach_set("material_index", slot)
        me.polygons.foreach_set("use_smooth", [True] * len(f))
        bm = bmesh.new()
        bm.from_mesh(me)
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        bm.to_mesh(me)
        bm.free()
        me.set_sharp_from_angle(angle=math.radians(sharp))
        return bpy.data.objects.new(name, me)


def foot_of(o, on):
    """How far the lowest points of a prop are above (or below) what it stands on, and how tall it is."""
    v = np.empty(len(o.data.vertices) * 3)
    o.data.vertices.foreach_get("co", v)
    m = np.array(o.matrix_basis)
    v = v.reshape(-1, 3) @ m[:3, :3].T + m[:3, 3]
    high = v[:, 2].max() - v[:, 2].min()
    foot = v[v[:, 2] < v[:, 2].min() + high * 0.03]
    foot = foot[:: max(1, len(foot) // 24)]
    return [p[2] - g[0] for p in foot if (g := ground_at(p[0], p[1], on))], high


def check_seats():
    """Each placed prop must touch what it stands on and not be buried."""
    bad = 0
    bpy.context.view_layer.update()
    for name, o, on in PLACED:
        gaps, high = foot_of(o, on)
        if not gaps or max(gaps) > 0.03 or -min(gaps) > high * (0.95 if "rocks" in name else 0.8 if name == "plinth" else 0.45):
            bad += 1
            print(f"CHECK {name} at {tuple(round(c, 1) for c in o.location)}: gap {max(gaps, default=9):.2f} m, depth {-min(gaps, default=0):.2f} of {high:.2f} m")
    print(f"CHECK {len(PLACED)} placed, {bad} to fix")


# ---------------------------------------------------------------- props
PALE = "#ffe2b4"      # the one light that is not the moon


def paper(power=5.0, name="paper"):
    """Lit paper: brightest by the flame, with fibres in it."""
    def build(n):
        at = n.new("ShaderNodeTexCoord").outputs["Generated"]
        s = n.new("ShaderNodeSeparateXYZ")
        n.put(s.inputs[0], at)
        fibre = n.noise(n.new("ShaderNodeTexCoord").outputs["Object"], 38, 8, 0.7)
        heart = n.m("SUBTRACT", 1.0, n.m("MULTIPLY", n.m("ABSOLUTE", n.m("SUBTRACT", s.outputs[2], 0.42)), 1.35), clamp=True)
        e = n.new("ShaderNodeEmission")
        n.put(e.inputs[0], n.mix(heart, hexa("#e8b878"), hexa("#fff3dc")))
        n.put(e.inputs[1], n.m("MULTIPLY", n.m("MULTIPLY", n.m("ADD", n.m("POWER", heart, 1.8), 0.16), n.m("ADD", 0.72, n.m("MULTIPLY", fibre, 0.55))), power))
        return e.outputs[0]
    return material(name, build, 0.2)


def raft_lantern(wood, lit):
    """A paper lantern in a wooden frame, on a raft of planks."""
    k = Kit()
    for i in range(5):
        k.box(((i - 2) * 0.128, 0, 0.035), (0.12, 0.66, 0.05), 0, edge=0.008)
    for y in (-0.22, 0.22):
        k.box((0, y, 0.005), (0.62, 0.07, 0.05), 0, edge=0.008)
    for x in (-0.19, 0.19):
        for y in (-0.19, 0.19):
            k.box((x, y, 0.36), (0.032, 0.032, 0.64), 0, edge=0.005)
    for z in (0.085, 0.36, 0.655):
        for a in (-0.19, 0.19):
            k.box((a, 0, z), (0.026, 0.38, 0.026), 0, edge=0.004).box((0, a, z), (0.38, 0.026, 0.026), 0, edge=0.004)
    for a in (-0.182, 0.182):
        k.box((a, 0, 0.37), (0.006, 0.372, 0.585), 1, edge=0.001).box((0, a, 0.37), (0.372, 0.006, 0.585), 1, edge=0.001)
        k.box((0, a * 1.04, 0.37), (0.014, 0.014, 0.58), 0, edge=0.002).box((a * 1.04, 0, 0.37), (0.014, 0.014, 0.58), 0, edge=0.002)
    return k.make("raft-lantern", wood, lit)


def plank_boat():
    """An open boat of overlapping planks, with seats, oars and posts at both ends. Its stern post tops out at (2.42, 0, 1.0)."""
    n_, rows = 60, 11
    t = np.linspace(0, 1, n_)
    beam, keel = np.sin(np.pi * np.clip(t * 0.90 + 0.05, 0, 1)) ** 0.60, 0.05 + 1.25 * np.abs(t - 0.52) ** 3 * 2.2
    top = 0.56 + 1.55 * np.abs(t - 0.5) ** 2.3
    skin = []
    for j in range(rows):
        u = j / (rows - 1)
        lap = 0.018 * (1 - (u * 5 % 1))          # overlapping strakes
        skin.append(np.stack([(t - 0.5) * 4.9, (np.sin(u * H * 0.96) ** 0.8) * 0.74 * beam + lap * beam, keel + (top - keel) * u ** 1.25], 1))
    left = np.concatenate(skin)
    v = np.concatenate([left, left * [1, -1, 1]])
    g = lambda off, flip: [((j * n_ + i + off), (j * n_ + i + 1 + off), ((j + 1) * n_ + i + 1 + off), ((j + 1) * n_ + i + off))[::flip] for j in range(rows - 1) for i in range(n_ - 1)]
    k = Kit()
    hull = [(v[:, :], g(0, 1) + g(rows * n_, -1))]
    outer_, inner_ = v, np.concatenate([left * [0.985, 1, 1] - [0, 0.035, -0.02], (left * [0.985, 1, 1] - [0, 0.035, -0.02]) * [1, -1, 1]])
    k.add(np.concatenate([outer_, inner_]), g(0, 1) + g(rows * n_, -1) + [tuple(i + 2 * rows * n_ for i in q)[::-1] for q in g(0, 1) + g(rows * n_, -1)], 0)
    rim = skin[-1]
    for s in (-1, 1):
        k.tube([(p[0], p[1] * s - 0.012 * s, p[2]) for p in rim], 0.034, 0, 8)
    for x in (-1.35, 0.05, 1.35):
        i = int((x / 4.9 + 0.5) * (n_ - 1))
        k.box((x, 0, top[i] - 0.17), (0.27, 1.40 * beam[i] + 0.05, 0.045), 0, edge=0.008)
        k.box((x, 0, top[i] - 0.30), (0.07, 1.25 * beam[i], 0.24), 0, edge=0.008)
    k.box((0, 0, 0.13), (3.4, 0.62, 0.05), 0, edge=0.01)
    for s in (-1, 1):
        k.box((-2.42 if s < 0 else 2.42, 0, 0.62), (0.10, 0.10, 0.95), 0, 0, (0, 0.30 * s), 0.015)
        k.tube([(-1.65, 0.20 * s, 0.512), (1.9, 0.30 * s, 0.512)], 0.024, 0, 8)      # resting on the seats
        k.box((-1.75, 0.20 * s, 0.512), (0.62, 0.13, 0.022), 0, 0.03 * s, (0, 0), 0.006)
    return k.make("boat", surface("dark_planks", 1.0, "#bccbd0", 0.3, 1.05, 0.006, coords="Object", wear=0.4))


def hung_lantern(wood, lit):
    """A round paper lantern on a bent pole. The foot of the pole stands at the origin, the lantern hangs at (-0.62, 0, 1.62)."""
    k = Kit()
    k.tube([(0, 0, -0.5), (0, 0, 0.9), (-0.03, 0, 1.55), (-0.13, 0, 1.96), (-0.33, 0, 2.17), (-0.62, 0, 2.20)], [0.026, 0.025, 0.022, 0.019, 0.016, 0.012], 0, 10)
    k.tube([(-0.62, 0, 2.205), (-0.62, 0, 1.90)], 0.006, 0, 6)
    c, h, r = (-0.62, 0, 1.40), 0.46, 0.185
    belly = lambda t: r * (0.56 + 0.44 * math.sin(math.pi * (0.10 + 0.80 * t)) ** 0.8)
    k.loft([(belly(t) * (1 + (0.022 if i % 2 else 0.0)), t * h) for i, t in enumerate(np.linspace(0, 1, 21))], 1, seg=40, at=c)
    for i in range(1, 20, 2):
        t = i / 20
        k.tube([(c[0] + math.cos(a) * belly(t) * 1.024, math.sin(a) * belly(t) * 1.024, c[2] + t * h) for a in np.linspace(0, 2 * math.pi, 37)], 0.0036, 0, 5)
    for z, q in ((-0.035, belly(0)), (h - 0.012, belly(1))):
        k.loft([(q * 1.0, 0), (q * 1.05, 0.006), (q * 1.05, 0.04), (q * 1.0, 0.047)], 0, seg=36, at=(c[0], 0, c[2] + z))
    return k.make("hung-lantern", wood, lit)


def stone_lantern(rock, lit):
    """A garden lantern of six sides: foot, shaft, table, fire box, roof and finial."""
    k = Kit()
    k.loft([(0.66, -0.25), (0.66, 0.10), (0.62, 0.15), (0.5, 0.17)], 0, 6)
    k.loft([(0.46, 0.14), (0.47, 0.22), (0.42, 0.30), (0.30, 0.34), (0.24, 0.35)])
    k.loft([(0.225, 0.30), (0.21, 0.52), (0.205, 0.70), (0.235, 0.73), (0.24, 0.78), (0.205, 0.81), (0.205, 1.12), (0.23, 1.24), (0.29, 1.30)])
    k.loft([(0.26, 1.27), (0.36, 1.33), (0.50, 1.42), (0.52, 1.45), (0.52, 1.53), (0.49, 1.56), (0.3, 1.565)], 0, 6)
    k.loft([(0.38, 1.55), (0.38, 1.615), (0.36, 1.63), (0.2, 1.63)], 0, 6)
    k.loft([(0.2, 1.90), (0.37, 1.91), (0.38, 1.93), (0.38, 1.985), (0.3, 1.99)], 0, 6)
    for i in range(6):
        a = i * math.pi / 3
        k.box((math.cos(a) * 0.335, math.sin(a) * 0.335, 1.77), (0.075, 0.075, 0.34), 0, a, edge=0.012)
        b = a + math.pi / 6
        k.box((math.cos(b) * 0.285, math.sin(b) * 0.285, 1.77), (0.02, 0.022, 0.32), 0, b, edge=0.004).box((math.cos(b) * 0.285, math.sin(b) * 0.285, 1.77), (0.02, 0.32, 0.02), 0, b, edge=0.004)
    k.loft([(0.30, 1.60), (0.305, 1.77), (0.30, 1.94)], 1, 6)
    k.loft([(0.34, 1.96), (0.62, 1.965), (0.735, 1.985), (0.75, 2.02), (0.735, 2.06), (0.60, 2.115), (0.44, 2.20), (0.29, 2.32), (0.20, 2.42), (0.17, 2.45)], 0, 6, 144, lift=0.13, reach=0.75)
    k.loft([(0.15, 2.42), (0.21, 2.46), (0.22, 2.49), (0.13, 2.53), (0.10, 2.56), (0.15, 2.62), (0.168, 2.69), (0.14, 2.77), (0.07, 2.85), (0.012, 2.90)])
    return k.make("stone-lantern", rock, lit)


def gate(wood, stone_, lit, cord):
    """A torii: two leaning posts on footing stones, two beams through and over them, a rope, and lanterns hung from the lower beam."""
    k, wide, high = Kit(), 2.0, 4.3
    for s in (-1, 1):
        k.loft([(0.40, -0.6), (0.40, 0.16), (0.36, 0.22), (0.24, 0.23)], 1, 0, 40, (s * wide, 0, 0))
        k.tube([(s * (wide - 0.10 * t), 0, 0.12 + (high + 0.06) * t) for t in np.linspace(0, 1, 6)], [0.20, 0.196, 0.19, 0.184, 0.178, 0.172], 0, 28)
        k.box((s * 2.18, 0, 3.32), (0.10, 0.30, 0.12), 0, edge=0.01)
    k.box((0, 0, 3.32), (5.0, 0.15, 0.27), 0, edge=0.02)
    n = 28
    for i in range(n):
        a, b = -2.86 + 5.72 * i / n, -2.86 + 5.72 * (i + 1) / n
        m, rise = (a + b) / 2, lambda x: 0.30 * abs(x / 2.86) ** 2.6
        tip = math.atan2(rise(b) - rise(a), b - a)
        k.box((m, 0, high + 0.05 + rise(m)), ((b - a) * 1.06, 0.30, 0.22), 0, 0, (0, -tip), 0.012)
        k.box((m, 0, high + 0.24 + rise(m)), ((b - a) * 1.06, 0.42, 0.20), 0, 0, (0, -tip), 0.012)
        k.box((m, 0, high + 0.355 + rise(m)), ((b - a) * 1.06, 0.54, 0.06), 0, 0, (0, -tip), 0.008)
    k.box((0, 0, 3.86), (0.20, 0.14, 0.94), 0, edge=0.01).box((0, -0.09, 3.82), (0.46, 0.07, 0.62), 0, edge=0.012).box((0, -0.125, 3.82), (0.34, 0.02, 0.50), 1, edge=0.004)
    rope = [(x, -0.20, 2.96 - 0.20 * (1 - (x / 1.86) ** 2)) for x in np.linspace(-1.86, 1.86, 40)]
    k.tube(rope, [0.045 + 0.022 * math.cos(x[0] / 1.86 * math.pi / 2) + 0.007 * (i % 2) for i, x in enumerate(rope)], 3, 12)
    for x in (-1.1, -0.37, 0.37, 1.1):
        z = 2.96 - 0.20 * (1 - (x / 1.86) ** 2)
        for j, d in enumerate((0, 0.045, 0, 0.045)):
            k.box((x + d, -0.20 - 0.004 * j, z - 0.07 - 0.10 * j), (0.085, 0.008, 0.115), 3, edge=0.001)
    for s in (-1, 1):
        x = s * 1.28
        k.tube([(x, 0, 3.22), (x, 0, 2.62)], 0.012, 3, 6)
        k.loft([(0.05, 2.62), (0.15, 2.60), (0.16, 2.56), (0.12, 2.555)], 0, 0, 24, (x, 0, 0)).loft([(0.12, 2.02), (0.16, 2.025), (0.15, 1.985), (0.05, 1.97)][::-1], 0, 0, 24, (x, 0, 0))
        k.loft([(0.13, 2.02), (0.185, 2.10), (0.21, 2.29), (0.185, 2.48), (0.13, 2.565)], 2, 0, 32, (x, 0, 0))
        for t in np.linspace(2.08, 2.50, 6):
            r = float(np.interp(t, (2.02, 2.10, 2.29, 2.48, 2.565), (0.13, 0.185, 0.21, 0.185, 0.13))) + 0.001
            k.tube([(x + math.cos(a) * r, math.sin(a) * r, t) for a in np.linspace(0, 2 * math.pi, 25)], 0.005, 0, 5)
    return k.make("gate", wood, stone_, lit, cord)


def pagoda(wood, tile, lit, stone_, tiers=3):
    k = Kit()
    k.box((0, 0, 0.0), (6.4, 6.4, 1.6), 3, edge=0.08).box((0, -3.6, -0.15), (2.0, 1.2, 0.9), 3, edge=0.05).box((0, -4.3, -0.4), (2.0, 0.9, 0.7), 3, edge=0.05)
    z = 0.78
    for i in range(tiers):
        w, r = 4.2 - 0.62 * i, 4.6 - 0.55 * i
        k.box((0, 0, z + 1.15), (w * 0.93, w * 0.93, 2.4), 2, edge=0.01)
        for a in range(4):
            t = a * H
            c, s = math.cos(t), math.sin(t)
            put_ = lambda x, y, zz, sx, sy, sz: k.box((c * x - s * y, s * x + c * y, zz), (sx, sy, sz), 0, t, edge=0.012)
            for x in np.linspace(-w / 2, w / 2, 5):
                put_(x, -w / 2 + 0.02, z + 1.15, 0.17, 0.17, 2.4)
            for zz in (0.10, 0.75, 2.1):
                put_(0, -w / 2 + 0.02, z + zz, w, 0.13, 0.15)
            for x in np.linspace(-w / 2, w / 2, 21):
                put_(x, -w / 2 + 0.03, z + 1.43, 0.035, 0.04, 1.3)
            put_(0, -w / 2 + 0.02, z + 0.42, w, 0.09, 0.56)
            put_(0, -w / 2 - 0.38, z + 0.05, w + 0.95, 0.75, 0.10)
            put_(0, -w / 2 - 0.70, z + 0.62, w + 1.5, 0.06, 0.06)
            for x in np.linspace(-w / 2 - 0.68, w / 2 + 0.68, 9):
                put_(x, -w / 2 - 0.70, z + 0.33, 0.06, 0.06, 0.6)
            for x in np.linspace(-r * 0.62, r * 0.62, 25):
                put_(x, -w / 2 - (r * 0.70 - w / 2) / 2, z + 2.36, 0.07, r * 0.70 - w / 2 + 0.3, 0.09)
        k.loft([(w * 0.6, 2.26), (r * 0.94, 2.40), (r, 2.44), (r, 2.54), (r * 0.80, 2.70), (r * 0.60, 2.93), (r * 0.46, 3.18), (r * 0.40, 3.32)], 1, 4, 160, (0, 0, z), H / 2, 0.55, r)
        z += 3.18
    r = 4.6 - 0.55 * (tiers - 1)
    k.loft([(r * 0.42, -0.1), (r * 0.30, 0.28), (r * 0.17, 0.62), (0.22, 0.86), (0.2, 0.95)], 1, 4, 80, (0, 0, z), H / 2)
    k.tube([(0, 0, z + 0.7), (0, 0, z + 4.0)], [0.07, 0.03], 0, 10)
    for j in range(6):
        k.loft([(0.05, 0), (0.30 - 0.03 * j, 0.02), (0.30 - 0.03 * j, 0.08), (0.05, 0.10)], 0, 0, 24, (0, 0, z + 1.15 + j * 0.36))
    return k.make("pagoda", wood, tile, lit, stone_)


# ---------------------------------------------------------------- the mark, in stone
def bezier_arc(x0, y0, r, x1, y1, large, sweep, n=48):
    """An SVG arc with equal radii, as points after the first."""
    dx, dy = (x0 - x1) / 2, (y0 - y1) / 2
    half = math.hypot(dx, dy)
    k = math.sqrt(max(0.0, r * r - half * half)) / half * (-1 if large == sweep else 1)
    cx, cy = (x0 + x1) / 2 + k * dy, (y0 + y1) / 2 - k * dx
    a, b = math.atan2(y0 - cy, x0 - cx), math.atan2(y1 - cy, x1 - cx)
    if sweep and b < a:
        b += 2 * math.pi
    if not sweep and b > a:
        b -= 2 * math.pi
    return [(cx + math.cos(t) * r, cy + math.sin(t) * r) for t in np.linspace(a, b, n)[1:]]


# The outlines of src/ui/Emblem.jsx (60 x 40, y down), turned to x from the middle and y up.
up = lambda q: [(x - 32, 52 - y) for x, y in q]
P = [up([(2, 12), (19, 12)] + bezier_arc(19, 12, 12.25, 19, 36.5, 0, 1) + [(10.5, 36.5), (10.5, 46), (2, 52)]),
     up([(10.5, 19.7), (10.5, 28.8), (19, 28.8)] + bezier_arc(19, 28.8, 4.55, 19, 19.7, 0, 0)[:-1])]
D = [up([(29.7, 12), (42, 12)] + bezier_arc(42, 12, 20, 42, 52, 0, 1, 80) + [(29.7, 52), (29.7, 36.5)] + bezier_arc(29.7, 36.5, 16.25, 29.7, 12, 0, 0)[:-1]),
     up([(42.5, 21.8), (42.5, 42.2), (56.2, 32)])]


def carve(loops, depth, seed, bites, step):
    """A letter as a distance field: great dressed blocks, tight joints, worn corners, a few stones lost."""
    import openvdb
    lo, hi = min(x for x, _ in loops[0]), max(x for x, _ in loops[0])
    xs, ys, zs = np.arange(lo - 1.5, hi + 1.5, step), np.arange(-3.0, 42, step), np.arange(-depth / 2 - 1, depth / 2 + 1, step)
    gx, gy = np.meshgrid(xs, ys, indexing="ij")
    flat, inside, outer = np.full(gx.shape, 1e9), np.zeros(gx.shape, bool), None
    for q in loops:
        for (ax, ay), (bx, by) in zip(q, q[1:] + q[:1]):
            ex, ey = bx - ax, by - ay
            t = np.clip(((gx - ax) * ex + (gy - ay) * ey) / max(ex * ex + ey * ey, 1e-9), 0, 1)
            flat = np.minimum(flat, np.hypot(gx - ax - t * ex, gy - ay - t * ey))
            if ay != by:
                inside ^= ((ay > gy) != (by > gy)) & (gx < ax + (gy - ay) / (by - ay) * ex)
        outer = flat.copy() if outer is None else outer
    edge = outer <= flat + 0.6
    flat = np.where(inside, -flat, flat)
    bw, bh = 7.4, 5.0
    row = np.floor(gy / bh)
    col = np.floor(gx / bw + 0.5 * (row % 2))
    jx, jy = (0.5 - np.abs((gx / bw + 0.5 * (row % 2)) % 1 - 0.5)) * bw, (0.5 - np.abs((gy / bh) % 1 - 0.5)) * bh
    pick = lambda k: (np.sin(row * 127.1 + col * 311.7 + k * 74.7 + seed) * 43758.5453) % 1
    joint = np.exp(-(np.minimum(jx, jy) / 0.075) ** 2)
    lost = np.where((pick(3) > 0.94) & (flat > -3.0) & edge, 1.2 + 1.5 * pick(4), 0)
    groove = np.exp(-((flat + 1.75) / 0.16) ** 4)
    panel = 0.30 * np.clip((-flat - 2.7) / 0.12, 0, 1)      # the face inside the line is cut back a little
    face = depth / 2 - 0.10 * pick(1) - 0.26 * joint - 0.30 * groove - panel
    rim = flat + (0.10 * pick(5) + 0.24 * joint) * np.where(edge, 1, 0.3) + lost
    X, Y, Z = (np.broadcast_to(v, (len(xs), len(ys), len(zs))).astype(np.float32) for v in (gx[:, :, None], gy[:, :, None], zs[None, None, :]))
    a, b = rim[:, :, None].astype(np.float32), (np.abs(zs)[None, None, :] - face[:, :, None]).astype(np.float32)
    k = 0.30      # a dressed arris, slightly worn
    d = np.maximum(a, b) + np.maximum(k - np.abs(a - b), 0) ** 2 / (4 * k)
    for x, y, z, rad in bites:
        q = np.sqrt((X - x) ** 2 + (Y - y) ** 2 + (Z - z) ** 2) - rad
        near = np.abs(q) < 2.5
        q[near] += 1.0 * noise3(X[near] * 0.6, Y[near] * 0.6, Z[near] * 0.6, seed + 3) + 0.45 * noise3(X[near] * 1.7, Y[near] * 1.7, Z[near] * 1.7, seed + 4) + 0.2 * noise3(X[near] * 4, Y[near] * 4, Z[near] * 4, seed + 7)
        d = np.maximum(d, -q)
    near = np.abs(d) < 1.0
    x, y, z = X[near], Y[near], Z[near]
    chip = np.clip(noise3(x * 0.55, y * 0.55, z * 0.55, seed + 8) - 0.15, 0, 1)
    corner = np.exp(-np.abs(np.broadcast_to(a, d.shape)[near] - np.broadcast_to(b, d.shape)[near]) / 0.55)
    d[near] += 0.9 * chip * corner + 0.055 * noise3(x * 0.9, y * 0.9, z * 0.9, seed + 1) + 0.045 * noise3(x * 2.7, y * 2.7, z * 2.7, seed + 2)
    crack = np.abs(noise3(x * 0.13 + 7, y * 0.13, z * 0.09, seed + 5) + 0.35 * noise3(x * 0.6, y * 0.6, z * 0.4, seed + 6))
    d[near] += 0.42 * np.exp(-(crack / 0.013) ** 2)
    grid = openvdb.FloatGrid(9.0)
    grid.copyFromArray(d.astype(np.float32))
    pts, quads = grid.convertToQuads(isovalue=0.0)
    co = pts * step + np.array([xs[0], ys[0], zs[0]])
    # How far each point lies from the outline, kept smooth so the lit line can be drawn sharp at any size.
    i, j = np.clip(pts[:, 0], 0, len(xs) - 1.001), np.clip(pts[:, 1], 0, len(ys) - 1.001)
    i0, j0 = i.astype(int), j.astype(int)
    u, w = i - i0, j - j0
    far = (flat[i0, j0] * (1 - u) + flat[i0 + 1, j0] * u) * (1 - w) + (flat[i0, j0 + 1] * (1 - u) + flat[i0 + 1, j0 + 1] * u) * w
    front = np.clip((np.abs(co[:, 2]) - (depth / 2 - 0.75)) * 6, 0, 1)
    return co, quads[:, ::-1], far, front


def light_line(n):
    """The seam of light that runs round the letters: a crisp line in a shallow groove, broken where the stone has gone."""
    attr = lambda name: n.new("ShaderNodeAttribute", attribute_name=name).outputs["Fac"]
    off, front = n.m("ABSOLUTE", n.m("ADD", attr("far"), 1.75)), attr("front")
    line = n.m("MULTIPLY", n.m("MULTIPLY", n.m("SUBTRACT", 0.085, off), 60.0, clamp=True), front)
    pos = n.new("ShaderNodeNewGeometry").outputs["Position"]
    alive = n.m("MULTIPLY", n.m("SUBTRACT", n.noise(pos, 0.42, 5, 0.6), 0.36), 9.0, clamp=True)
    thin = n.m("ADD", 0.45, n.m("MULTIPLY", n.noise(pos, 1.6, 6, 0.65), 1.1))
    return n.m("MULTIPLY", n.m("MULTIPLY", line, alive), thin), n.m("MULTIPLY", n.m("MULTIPLY", n.m("SUBTRACT", 0.16, off), 20.0, clamp=True), front)


def monument(at, scale, turn, mat, depth=8.0):
    bites = [[(-30.5, 40.5, 2.2, 2.6), (-14.0, 40.8, 3.6, 2.0), (-0.8, 24, 3.6, 2.0)], [(24.5, 34.5, 3.2, 2.9), (29.6, 12, 3.4, 1.8), (6, 40.8, 3.6, 1.7)]]
    out = []
    for i, loops in enumerate((P, D)):
        co, quads, far, front = carve(loops, depth, 11 + i * 5, bites[i], 0.105 if FINE else 0.17)
        o = mesh("monument", co, quads, mat, True)
        o.data.attributes.new("far", "FLOAT", "POINT").data.foreach_set("value", far.astype(np.float32))
        o.data.attributes.new("front", "FLOAT", "POINT").data.foreach_set("value", front.astype(np.float32))
        o.rotation_euler, o.location, o.scale = (H, 0, turn), at, (scale,) * 3
        out.append(o)
    return out


# ---------------------------------------------------------------- growing things
def bloom_tree(x, y, on, size=0.5, turn=0.0, leaf="#d9cdea", gain=1.5):
    """A scanned tree in flower."""
    src = bring("jacaranda_tree", "jacaranda_tree_LOD1", tint="#9fb0b8", sat=0.35, gain=0.7)[0]
    for m in src.data.materials:
        if "leaves" in m.name and "bloom" not in m:
            m["bloom"] = 1
            n = Nodes(m.node_tree, clear=False)
            for q in list(m.node_tree.nodes):
                if q.type == "TEX_IMAGE" and q.image and "diff" in q.image.filepath.lower():
                    mix = next(l.to_node for l in q.outputs["Color"].links)
                    mix.inputs["Saturation"].default_value, mix.inputs["Value"].default_value = 0.0, 3.4 * gain
                    mix.outputs[0].links[0].to_node.inputs[7].default_value = hexa(leaf)
    return seat(src, x, y, on, 0.9, turn, size, 0.55, "tree")


def rocks(spots, on, name="rocks", moss=0.55, snow=None, sink=0.18, gain=0.75):
    kinds = bring("rock_moss_set_01", tint="#b3cad4", sat=0.35, gain=gain, moss=moss, snow=snow) + bring("rock_moss_set_02", tint="#b3cad4", sat=0.35, gain=gain, moss=moss, snow=snow)
    got = []
    for i, (x, y, s) in enumerate(spots):
        o = seat(kinds[(i * 5 + 3) % len(kinds)], x, y, on, 0.45, rng.random() * 6.28, s * (0.85 + 0.3 * rng.random()), sink, name, 0.7)
        # No edge may hang in the air, and a stone that has gone right under is not worth keeping.
        gaps, high = foot_of(o, on)
        if gaps and max(gaps) > 0:
            o.location.z -= max(gaps) + 0.02 * s
            gaps, high = foot_of(o, on)
        if not gaps or max(gaps) > 0.02 or -min(gaps) > high * 0.9:
            PLACED.pop()
            bpy.data.objects.remove(o)
        else:
            got.append(o)
    return got


def sprinkle(asset, names, spots, ground, size, tint="#a9cfc4", sat=0.6, gain=0.9):
    """Small plants, many of them, each rooted at the height of the ground."""
    kinds = bring(asset, *names, tint=tint, sat=sat, gain=gain)
    for x, y in spots:
        s = size[0] + (size[1] - size[0]) * rng.random()
        copy(kinds[int(rng.random() * len(kinds))], (x, y, float(ground(np.array([x]), np.array([y]))[0]) - 0.02 * s), rng.random() * 6.28, s, (rng.normal() * 0.08, rng.normal() * 0.08))


def shores(seed, near, far, mat, spots, name="shore"):
    """Low islands and banks that break the surface."""
    def ground(x, y):
        h = np.full(np.broadcast(x, y).shape, -3.0)
        for cx, cy, w, d, top in spots:
            e = np.hypot((x - cx) / w, (y - cy) / d) + 0.30 * fbm(x / 7 + seed, y / 7, 4, seed)
            h = np.maximum(h, top * (1 - e ** 2) + 0.30 * fbm(x / 2.6, y / 2.6, 5, seed + 3))
        return h
    m = 1500 if FINE else 800
    return ground, field(name, np.linspace(*near, m), np.linspace(*far, m), ground, mat)


# ---------------------------------------------------------------- water, moon, camera
def water(ripple=1.0, tint="#03131a", rough=0.012):
    """Still water: long swells, fine ripples up close, and calm patches that mirror the sky."""
    def build(n):
        pos, far = n.new("ShaderNodeNewGeometry").outputs["Position"], n.new("ShaderNodeCameraData").outputs["View Distance"]
        long = n.new("ShaderNodeMapping")
        n.put(long.inputs[0], pos)
        long.inputs["Scale"].default_value = (0.40, 1.0, 1.0)
        calm = n.m("MULTIPLY", n.m("SUBTRACT", n.noise(pos, 0.05, 4, 0.55), 0.40), 4.0, clamp=True)
        w = [n.noise(long.outputs[0], s, d, 0.58, k) for s, d, k in ((0.50, 5, 0.006), (1.9, 5, 0.014), (6.5, 4, 0.03), (19.0, 3, 0.05))]
        h = n.m("ADD", n.m("ADD", w[0], n.m("MULTIPLY", w[1], 0.30)), n.m("ADD", n.m("MULTIPLY", w[2], 0.085), n.m("MULTIPLY", w[3], 0.022)))
        p = n.new("ShaderNodeBsdfPrincipled")
        p.inputs["Base Color"].default_value = hexa(tint)
        p.inputs["IOR"].default_value, p.inputs["Specular IOR Level"].default_value = 1.33, 0.75
        p.inputs["Roughness"].default_value = rough
        bm = n.new("ShaderNodeBump")
        bm.inputs["Distance"].default_value = 0.085 * ripple
        n.put(bm.inputs["Strength"], n.m("MULTIPLY", n.m("DIVIDE", 1.0, n.m("ADD", 1.0, n.m("MULTIPLY", far, 0.014))), n.m("ADD", 0.35, n.m("MULTIPLY", calm, 0.65))))
        n.put(bm.inputs["Height"], h)
        n.put(p.inputs["Normal"], bm.outputs[0])
        return p.outputs[0]
    o = mesh("water", [(-3000, -60, 0), (3000, -60, 0), (3000, 5000, 0), (-3000, 5000, 0)], [(0, 1, 2, 3)], material("water", build, 0.6))
    o.pass_index = 1
    return o


def moon(size, power=1.0, tint="#eaf5f4"):
    """The real face of the moon, from a mapped photograph."""
    def build(n):
        s = n.new("ShaderNodeSeparateXYZ")
        n.put(s.inputs[0], n.new("ShaderNodeTexCoord").outputs["Object"])
        x, y = s.outputs[0], s.outputs[1]
        z = n.m("SQRT", n.m("MAXIMUM", n.m("SUBTRACT", 1.0, n.m("ADD", n.m("MULTIPLY", x, x), n.m("MULTIPLY", y, y))), 0.0))
        at = n.new("ShaderNodeCombineXYZ")
        n.put(at.inputs[0], n.m("ADD", n.m("DIVIDE", n.m("ARCTAN2", x, z), 2 * math.pi), 0.5))
        n.put(at.inputs[1], n.m("ADD", n.m("DIVIDE", n.m("ARCSINE", y), math.pi), 0.5))
        t = n.new("ShaderNodeTexImage", interpolation="Cubic")
        t.image = image(LIB / "moon.jpg")
        n.put(t.inputs[0], at.outputs[0])
        g = n.new("ShaderNodeGamma")
        n.put(g.inputs[0], t.outputs[0])
        g.inputs[1].default_value = 0.92
        c = tinted(n, g.outputs[0], tint, 0.12, 2.5)
        limb = n.m("ADD", 0.62, n.m("MULTIPLY", n.m("POWER", z, 0.55), 0.38))
        e = n.new("ShaderNodeEmission")
        n.put(e.inputs[0], c)
        n.put(e.inputs[1], n.m("MULTIPLY", limb, power))
        return e.outputs[0]
    far = 2600
    ring = [(math.cos(a), math.sin(a), 0) for a in np.linspace(0, 2 * math.pi, 256, endpoint=False)]
    o = mesh("moon", ring, [tuple(range(256))], material("moon", build, 0))
    o.scale = (far * math.tan(size),) * 3
    o.location = Vector(CAM) + SUN * far
    o.rotation_euler = SUN.to_track_quat("Z", "Y").to_euler()
    o.visible_shadow = o.visible_diffuse = False


CAM = (0, 0, 2.2)


def camera(at, look, lens=35, glide=None):
    """Everything is in focus. With frames, the camera glides in from an offset and comes to rest on the still."""
    cam = bpy.data.cameras.new("cam")
    cam.lens, cam.clip_end, cam.clip_start = lens, 6000, 0.05
    cam.sensor_fit = "VERTICAL" if TALL else "HORIZONTAL"
    if TALL:
        cam.sensor_height = 36
    o = bpy.data.objects.new("cam", cam)
    link(o)
    scene.camera = o
    target = Vector(look)

    def place(frame):
        k = 0
        if glide and FRAMES:
            k = 1 - (frame - 1) / max(FRAMES - 1, 1)
            k = k * k * k * (k * (6 * k - 15) + 10) * 0.45 + k ** 3 * 0.55
        o.location = Vector(at) + Vector(glide[0] if glide else (0, 0, 0)) * k
        o.rotation_euler = (o.location - (target + Vector(glide[1] if glide else (0, 0, 0)) * k)).to_track_quat("Z", "Y").to_euler()
    place(1)
    return o, place


def traveller(x, y, on, turn=math.pi, size=1.12):
    """The figure made by scripts/traveller.py, feet and staff on the same stone."""
    with bpy.data.libraries.load(str(LIB / "traveller.blend")) as (src, dst):
        dst.objects = [n for n in src.objects if n not in ("cam", "l") and not n.startswith("l.")]
    root = bpy.data.objects.new("traveller", None)
    link(root)
    flame = None
    for o in dst.objects:
        if o is None or o.type == "LIGHT" or o.type == "CAMERA":
            continue
        link(o)
        o.parent = root
        if o.name.startswith("flame"):
            flame = o
    spots = [ground_at(x + dx * size, y + dy * size, on)[0] for dx, dy in ((0, 0), (0.12, 0.1), (-0.12, 0.1), (math.cos(turn) * 0.49, math.sin(turn) * 0.49))]
    root.location, root.rotation_euler, root.scale = (x, y, min(spots)), (0, 0, turn), (size,) * 3
    if CHECK:
        print(f"CHECK traveller: feet and staff within {max(spots) - min(spots):.3f} m of the stone")
    bpy.context.view_layer.update()
    for m in {s.material for o in dst.objects if o and o.type in ("MESH", "CURVE") for s in o.material_slots if s.material}:
        n = Nodes(m.node_tree, clear=False)
        out = next(q for q in m.node_tree.nodes if q.type == "OUTPUT_MATERIAL")
        finish(n, out.inputs[0].links[0].from_socket)
        if m.name != "paper":
            m.cycles.emission_sampling = "NONE"
    return flame.matrix_world.translation.copy()


# ---------------------------------------------------------------- light and sky
def sky(stars=False, clouds=0.5):
    w = bpy.data.worlds.new("sky")
    scene.world = w
    n = Nodes(w.node_tree)
    out, bg = n.new("ShaderNodeOutputWorld"), n.new("ShaderNodeBackground")
    d = n.new("ShaderNodeTexCoord").outputs["Generated"]
    sep = n.new("ShaderNodeSeparateXYZ")
    n.put(sep.inputs[0], d)
    up = n.m("POWER", n.m("MAXIMUM", sep.outputs[2], 0.0), 0.62)
    c = n.mix(n.m("MULTIPLY", up, 1.75, clamp=True), hexa(L["low"]), hexa(L["top"]))
    near = n.m("MAXIMUM", n.dot(d, tuple(SUN)), 0.0)
    c = n.mix(n.m("MULTIPLY", n.m("POWER", near, 2.2 * L.get("tight", 12)), 0.6), c, hexa(L["glow"], 0.8))
    if clouds:
        mp = n.new("ShaderNodeMapping")
        n.put(mp.inputs[0], d)
        mp.inputs["Scale"].default_value = (1.0, 1.0, 6.5)
        k = n.noise(mp.outputs[0], 2.6, 9, 0.62)
        band = n.m("MULTIPLY", n.m("SMOOTH_MAX", n.m("SUBTRACT", k, 0.5), 0.0, 0.05), 5.0, clamp=True)
        lit = n.mix(n.m("POWER", near, 9.0), hexa(L["top"], 1.6), hexa(L["glow"], 0.9))
        c = n.mix(n.m("MULTIPLY", band, clouds), c, lit)
    if stars:
        v = n.new("ShaderNodeTexVoronoi")
        n.put(v.inputs["Vector"], d)
        v.inputs["Scale"].default_value = 430
        s = n.m("POWER", n.m("SUBTRACT", 1.0, n.m("MULTIPLY", v.outputs["Distance"], 5.5), clamp=True), 3.0)
        bright = n.new("ShaderNodeSeparateColor")
        n.put(bright.inputs[0], v.outputs["Color"])
        s = n.m("MULTIPLY", n.m("MULTIPLY", s, n.m("POWER", bright.outputs[0], 14.0)), n.m("MULTIPLY", up, 5.0))
        band = n.m("POWER", n.m("SUBTRACT", 1.0, n.m("ABSOLUTE", n.dot(d, tuple(Vector((0.62, -0.25, 0.74)).normalized())))), 9.0)
        dust = n.m("MULTIPLY", band, n.m("MULTIPLY", n.noise(d, 5.5, 10, 0.68), 1.3))
        c = n.mix(n.m("MULTIPLY", dust, 0.7, clamp=True), c, hexa("#7f9fe0", 0.55))
        c = n.mix(n.m("MULTIPLY", s, 1.0, clamp=True), c, hexa("#eaf2ff", 2.6))
    n.put(bg.inputs[0], c)
    n.t.links.new(bg.outputs[0], out.inputs[0])


def sunlight(power=None, direction=None, colour=None, angle=0.02):
    li = bpy.data.lights.new("sun", "SUN")
    li.energy = L["power"] if power is None else power
    li.color = hexa(colour or L["sun"])[:3]
    li.angle = angle
    o = bpy.data.objects.new("sun", li)
    o.rotation_euler = (direction or SUN).to_track_quat("Z", "Y").to_euler()
    link(o)


def lamp(at, colour, power, size=0.4):
    li = bpy.data.lights.new("lamp", "POINT")
    li.energy, li.color, li.shadow_soft_size = power, hexa(colour)[:3], size
    o = bpy.data.objects.new("lamp", li)
    o.location = at
    link(o)
    return o


def area(at, to, colour, power, sx, sy):
    li = bpy.data.lights.new("area", "AREA")
    li.shape, li.size, li.size_y, li.energy, li.color = "RECTANGLE", sx, sy, power, hexa(colour)[:3]
    o = bpy.data.objects.new("area", li)
    o.location = at
    o.rotation_euler = (Vector(at) - Vector(to)).to_track_quat("Z", "Y").to_euler()
    link(o)


def air(density, size=(260, 260, 90), at=(0, 110, 40), tint="#ffffff"):
    """Thin haze that light can be seen in: this is what draws the shafts."""
    def build(n):
        v = n.new("ShaderNodeVolumeScatter")
        v.inputs["Color"].default_value = hexa(tint)
        v.inputs["Density"].default_value = density
        v.inputs["Anisotropy"].default_value = 0.72
        return v.outputs[0]
    mat = bpy.data.materials.new("air")
    n = Nodes(mat.node_tree)
    out = n.new("ShaderNodeOutputMaterial")
    n.t.links.new(build(n), out.inputs["Volume"])
    box(*at, *size, mat)


# ---------------------------------------------------------------- scenes
marks = {}
place = None
WET = dict(tint="#a9bcc4", sat=0.3)


def spread(k, cx, cy, w, d, keep=lambda x, y: True):
    """k random spots inside an oval."""
    a, q = rng.random(k) * 6.283, np.sqrt(rng.random(k))
    return [(x, y) for x, y in zip(cx + np.cos(a) * q * w, cy + np.sin(a) * q * d) if keep(x, y)]


if KIND == "title":
    mx, my, s = (0.0, 104.0, 0.60) if TALL else (21.0, 98.0, 0.74)
    turn, base = math.radians(-8), 0.9
    CAM = (0, 0, 2.6)
    # The moon stands in the play button cut into the D.
    hole = Vector((mx + 15.2 * s * math.cos(turn), my + 15.2 * s * math.sin(turn), base + 20 * s))
    SUN = (hole - Vector(CAM)).normalized()
    sky(stars=True, clouds=0.42)
    moon(math.radians(7.6 if TALL else 8.4), 1.15)
    lake = water()
    rock = surface("grey_plaster_02", 9.0, "#c2d3da", 0.25, 0.62, 0.10, 0.10, moss=0.93, wear=0.6, coords="Object", second="marble_cliff_02", inlaid=light_line)
    laid = surface("castle_wall_slates", 5.0, "#aebfc7", 0.25, 0.62, 0.08, 0.16, moss=0.86, wear=0.4)
    letters = monument((mx, my, base), s, turn, rock)
    across, back = Vector((math.cos(turn), math.sin(turn), 0)), Vector((-math.sin(turn), math.cos(turn), 0))
    # The platform: courses of dressed stone, each set on the one below, stepping down into the water.
    k = Kit()
    for i, (out, top, high) in enumerate(((0.0, 1.35, 1.5), (1.7, 0.86, 1.3), (3.4, 0.38, 1.1))):
        wide, deep = 62 * s + out * 2, 15 * s + out * 2
        k.box((0, 0, top - high / 2 - 0.02), (wide - 1.0, deep - 1.0, high - 0.04), edge=0.02)
        for side, long in ((-1, wide), (1, wide)):
            x = -long / 2
            while x < long / 2 - 0.5:
                w = min(1.7 + 1.9 * rng.random(), long / 2 - x)
                k.box((x + w / 2, side * (deep / 2 - 0.85), top - high / 2 - 0.05 * rng.random()), (w - 0.035, 1.72, high), 0, (rng.random() - 0.5) * 0.012, ((rng.random() - 0.5) * 0.012, 0), 0.06)
                x += w
        for side in (-1, 1):
            y = -deep / 2 + 1.7
            while y < deep / 2 - 1.8:
                k.box((side * (wide / 2 - 0.85), y + 1.1, top - high / 2 - 0.05 * rng.random()), (1.72, 2.16, high), 0, 0, (0, 0), 0.06)
                y += 2.2
    # A flight of steps from the water up to the platform.
    sx = (-3.0 if TALL else -16.0) * s
    for i in range(7):
        k.box((sx, -(15 * s / 2 + 5.4 - i * 0.78), 0.10 + i * 0.185), (7.0, 1.5, 0.62), 0, edge=0.05)
    base_ = k.make("platform", laid)
    base_.location, base_.rotation_euler = (mx, my, 0), (0, 0, turn)
    link(base_)
    lantern = stone_lantern(surface("grey_plaster_02", 1.6, "#b5c6cd", 0.25, 0.72, 0.02, 0.05, moss=0.90, wear=0.5, coords="Object"), paper(7))
    for dx in (-5.0, 5.0):
        q = Vector((mx, my, 0)) + across * (sx + dx) - back * (15 * s / 2 + 0.35)
        o = seat(lantern, q.x, q.y, [base_], 0.62, turn, 1.35, 0.01, "stone lantern")
        lamp(o.location + Vector((0, -0.75, 2.45)), PALE, 260, 0.3)
    # Stones across the water, from the near bank to the foot of the steps.
    tx, ty = (-1.3, 21.0) if TALL else (6.4, 21.5)
    foot = Vector((mx, my, 0)) + across * sx - back * (15 * s / 2 + 6.6)
    way = lambda y: tx + (foot.x - tx) * max(0.0, (y - ty) / (foot.y - ty)) ** 1.25 - 0.055 * min(0.0, y - ty) * (1 if TALL else 2.2)
    k, y = Kit(), (4.6 if TALL else -10.0)      # the film starts further back, and both must scatter alike
    stones = []
    while y < foot.y:
        r = 1.0 + 0.32 * rng.random()
        if abs(y - ty) < 1.3:
            y, r = ty, 1.42
        stones.append((way(y) + (0 if y == ty else (rng.random() - 0.5) * 0.5), y, r))
        y += (2.62 if r > 1.4 else 2.36) + 0.3 * rng.random()
    slab = surface("castle_wall_slates", 2.4, "#a9bac2", 0.25, 0.66, 0.035, 0.22, moss=0.965, wear=0.35, second="grey_plaster_02")
    k = Kit()
    for i, (x, y, r) in enumerate(stones):
        q = [(r * 0.80, 0.245), (r * 0.93, 0.225), (r * 0.985, 0.17), (r, 0.08), (r * 0.985, -0.15), (r * 0.9, -0.9)]
        k.loft([(a * (1 + 0.02 * math.sin(i * 3.1 + j)), b) for j, (a, b) in enumerate(q)][::-1], 0, 0, 120, (x, y, 0), rng.random() * 6, rough=0.26)
    k.loose = lambda *_: 0      # stepping stones stand apart on purpose
    path = k.make("stones", slab)
    link(path)
    flame = traveller(way(ty), ty, [path], math.pi - 0.16)
    lamp(flame + Vector((0, 0.0, -0.32)), PALE, 34, 0.06)
    ridges([(420, 40, 760, -7), (820, 84, 1400, -14), (1500, 140, 2400, -24)], surface("cliff_side", 60, "#a9c0cc", 0.2, 1.0, 3.0, snow=0.66, macro=0.01))
    spots = [(-14.5, 18.5, 6.2, 5.2, 0.75), (-33, 62, 14, 9, 2.0), (15.2, 17.5, 5.2, 5.4, 0.9), (68, 118, 20, 14, 2.4)] if not TALL else [(-7.2, 16.5, 3.5, 4, 0.6), (-25, 76, 11, 10, 2.2), (8.2, 16.5, 3.4, 4.4, 0.75), (33, 92, 12, 12, 2.4)]
    soil = surface("mossy_rock", 3.2, "#a8c2bb", 0.5, 0.42, 0.08, 0.15, second="gravel_floor_02")
    ground, bank = shores(5, (-90, 100), (2, 150), soil, spots)
    for i, (cx, cy, w, d, top) in enumerate(spots):
        near = cy < 40
        ring = [(cx + math.cos(a) * w * (0.92 + 0.12 * rng.random()), cy + math.sin(a) * d * (0.92 + 0.12 * rng.random()), (0.34 if near else 1.0) * (0.6 + 0.8 * rng.random())) for a in np.linspace(0, 6.283, 15 if near else 20, endpoint=False)]
        rocks([q for q in ring if ground_at(q[0], q[1], [bank])[0] > -1.4], [bank], "bank rocks", 0.62)
        keep = lambda x, y: float(ground(np.array([x]), np.array([y]))[0]) > 0.02
        if not near:
            sprinkle("grass_medium_02", ("grass_medium_02_c", "grass_medium_02_d", "grass_medium_02_e"), spread(1400 if FINE else 500, cx, cy, w, d, keep), ground, (2.2, 4.0), "#9fcabf", 0.45, 0.62)
        if near:
            sprinkle("grass_medium_02", ("grass_medium_02_a", "grass_medium_02_b", "grass_medium_02_c", "grass_medium_02_d", "grass_medium_02_e"), spread(1500 if FINE else 500, cx, cy, w, d, keep), ground, (0.8, 1.7), "#9fcabf", 0.45, 0.62)
            sprinkle("fern_02", (), spread(110, cx, cy, w * 0.9, d * 0.9, keep), ground, (0.5, 1.0), "#9ccabb", 0.5, 0.6)
    trees = [(-33, 63, 0.95, 0.4), (66, 122, 1.35, 2.0), (17.0, 19.4, 0.36, 3.6)] if not TALL else [(-24, 77, 0.9, 0.4), (32, 93, 0.95, 2.0), (8.8, 18.0, 0.30, 3.6)]
    for x, y, z, t in trees:
        bloom_tree(x, y, [bank], z, t)
    blades = grass_material("#050c0d", "#1d3032", "#5d7c7c", "#b9cfcb", None, 0.55)
    for cx, cy, w, d, top in spots[::2]:
        q = np.array(spread(22000 if FINE else 8000, cx, cy, w, d))
        ok = ground(q[:, 0], q[:, 1]) > -0.10
        blades_at(q[ok, 0], q[ok, 1], ground, blades, (0.35, 1.05), 0.05)
    drift = raft_lantern(surface("dark_planks", 0.9, "#a9b8bd", 0.3, 0.8, 0.004, coords="Object"), paper(5.5))
    for x, y, z in ([(-7.5, 30, 1.15), (-3.2, 41, 1.2), (-15, 47, 1.3), (1.0, 60, 1.5), (13.5, 38, 1.2), (-24, 60, 1.5), (-9, 73, 1.7), (30, 58, 1.5), (43, 72, 1.7)] if not TALL else [(-5.2, 27, 1.15), (4.8, 33, 1.15), (-8, 45, 1.3), (8.2, 51, 1.4), (-4.2, 62, 1.6), (13, 68, 1.7)]):
        o = copy(drift, (x, y, 0.0), rng.random() * 1.5, z, (rng.normal() * 0.02, rng.normal() * 0.02))
        lamp((x, y, 0.42 * z), PALE, 46 * z, 0.16 * z)
    sunlight(angle=0.03)
    sunlight(0.85, Vector((-0.62, -0.62, 0.48)).normalized(), "#86b3cf", 0.5)
    # Sky light from the left and front, so the carved faces can be read against the moon.
    area((mx - 52, my - 17, 40), (mx + 6, my, 11), "#b5dbe6", 210000, 24, 14)      # raking, so the cut stone shows
    area((-30, 20, 34), (mx, my, 13), "#7fa6c4", 90000, 50, 30)
    look = (0, 100, 16.5) if TALL else (0, 98, 13.6)
    cam, place = camera(CAM, look, 29 if TALL else 33, ((-3.0 if TALL else -7.0, -15.0, -1.6), (0, 0, -9.0)))

elif KIND == "night":
    # Behind the skill tree: an islet for its roots, open water, and snow mountains. The glow and the props stand
    # to the sides, so that nothing bright lies behind the branches.
    CAM = (0, 0, 3.2)
    SUN = Vector((0.42, 1, 0.10)).normalized()
    sky(stars=True, clouds=0.25)
    water(0.75)
    cx, cy = -3.75, 20.5
    soil = surface("mossy_rock", 2.6, "#a8c2bb", 0.5, 0.42, 0.07, 0.15, second="gravel_floor_02")
    ground, bank = shores(5, (-52, 28), (8, 60), soil, [(cx, cy, 6.0, 3.9, 0.9), (-36, 47, 12, 6, 1.5)])
    ring = [(cx + math.cos(t) * 6.0 * (0.88 + 0.2 * rng.random()), cy + math.sin(t) * 3.9 * (0.88 + 0.2 * rng.random()), 0.34 + 0.75 * rng.random() ** 1.6) for t in np.linspace(0.1, 6.2, 46)]
    rocks([q for q in ring if ground_at(q[0], q[1], [bank])[0] > -0.9], [bank], "islet rocks", 0.6)
    rocks([(-36 + math.cos(t) * 11 * (0.9 + 0.2 * rng.random()), 47 + math.sin(t) * 5.4, 0.8 + 1.3 * rng.random()) for t in np.linspace(0, 6.2, 26) if ground_at(-36 + math.cos(t) * 11, 47 + math.sin(t) * 5.4, [bank])[0] > -0.9], [bank], "far rocks", 0.6)
    land = lambda x, y: float(ground(np.array([x]), np.array([y]))[0])
    keep = lambda x, y: land(x, y) > 0.12
    sprinkle("grass_medium_02", ("grass_medium_02_b", "grass_medium_02_c", "grass_medium_02_d", "grass_medium_02_e"), spread(1900 if FINE else 700, cx, cy, 6.0, 3.8, keep), ground, (0.45, 1.05), "#9fcabf", 0.45, 0.55)
    sprinkle("fern_02", (), spread(80, cx, cy, 5.8, 3.6, keep), ground, (0.4, 0.8), "#9ccabb", 0.5, 0.55)
    sprinkle("grass_medium_02", ("grass_medium_02_c", "grass_medium_02_d", "grass_medium_02_e"), spread(700 if FINE else 250, -36, 47, 11, 5, keep), ground, (1.4, 2.6), "#9fcabf", 0.45, 0.6)
    bloom_tree(-37, 48, [bank], 0.8, 2.0)
    wood = surface("dark_planks", 0.9, "#a9b8bd", 0.3, 0.9, 0.004, coords="Object")
    hang, boat, drift = hung_lantern(wood, paper(6.5, "paper-hung")), plank_boat(), raft_lantern(wood, paper(5.5))
    for x, y, turn in [(-12.1, 23.5, 2.85), (7.4, 30.0, 2.50), (18.5, 47.0, 0.15), (-12.5, 60.0, 2.75)]:
        b = copy(boat, (x, y, -0.17), turn, 1.0, (0.03, 0.0))
        bpy.context.view_layer.update()
        foot = b.matrix_world @ Vector((2.30, 0, 0.78))
        copy(hang, foot, turn, 1.0)
        c, s_ = math.cos(turn), math.sin(turn)
        lamp(foot + Vector((-0.62 * c, -0.62 * s_, 1.62)), PALE, 95, 0.12)
    for x, y, z in [(-10.2, 17.5, 1.05), (-17.0, 34, 1.15), (-21.5, 38, 1.2), (-9.5, 40, 1.2), (-26, 57, 1.4), (5.4, 18.5, 1.05), (8.3, 22.5, 1.05), (3.9, 25.5, 1.05), (11.5, 27.5, 1.1), (15.0, 35, 1.2), (10.0, 42, 1.25), (22.5, 45, 1.3), (7.5, 55, 1.4), (27, 62, 1.5), (18, 74, 1.7), (2.5, 78, 1.7), (-20, 88, 1.8), (30, 98, 2.0)]:
        copy(drift, (x, y, 0.0), rng.random() * 1.5, z, (rng.normal() * 0.02, rng.normal() * 0.02))
        lamp((x, y, 0.42 * z), PALE, 40 * z, 0.16 * z)
    cliff = surface("cliff_side", 60, "#a9c0cc", 0.2, 0.55, 2.0, snow="laid", macro=0.01)
    ridges([(300, 15, 620, -5)], surface("cliff_side", 40, "#7f97a3", 0.2, 0.45, 2.0, snow=0.95, macro=0.01), 33)
    at = lambda u, d: (u - 0.5) * 1.3846 * d
    # The highest stand to the left and right; behind the tree the range opens.
    peaks("range", [(at(0.02, 800), 800, 150, 330), (at(0.145, 860), 860, 196, 400), (at(0.26, 930), 930, 118, 300), (at(0.38, 1000), 1000, 96, 330), (at(0.50, 930), 930, 142, 320), (at(0.63, 850), 850, 200, 410), (at(0.765, 930), 930, 158, 350), (at(0.90, 830), 830, 190, 390), (at(1.03, 790), 790, 150, 330)], (-760, 760), (420, 1300), -10, cliff)
    peaks("far range", [(at(u, 1900), 1900, h, 800) for u, h in ((-0.02, 300), (0.085, 345), (0.22, 290), (0.33, 235), (0.45, 290), (0.565, 400), (0.70, 330), (0.835, 410), (0.97, 330))], (-1700, 1700), (1100, 2800), -16, cliff, 11)
    sunlight(3.4, Vector((-0.80, -0.42, 0.46)).normalized(), "#bcd8ee", 0.02)
    sunlight(0.5, Vector((0.5, -0.6, 0.5)).normalized(), "#8fbad4", 0.3)
    marks["islet"] = Vector((cx, cy - 0.6, land(cx, cy - 0.6)))
    cam, place = camera(CAM, (0, 90, 17.2), 26)

elif KIND == "path":
    SUN = Vector((0.262, 1, 0.215)).normalized() if not TALL else Vector((0.045, 1, 0.225)).normalized()
    CAM = (0, 0, 30)
    sky(stars=True, clouds=0.40)
    # Where each gate stands, and which way the stair runs through it. The stair climbs straight through a gate,
    # rests on a landing, crosses the slope, and turns up again.
    if TALL:
        way = [(-8.5, 64, 5.5, 0.30), (8.8, 84, 17.5, -0.30), (-7.5, 107, 31, 0.28), (6.5, 133, 48, -0.12)]
    else:
        way = [(13, 84, 10.5, 0.42), (45, 101, 21.5, -0.36), (20, 122, 34.5, 0.36), (41, 148, 51, -0.10)]
    corners = []
    for i, (x, y, z, h) in enumerate(way):
        dx, dy = math.sin(h), math.cos(h)
        corners += [(x - dx * 10.5, y - dy * 10.5, z - 4.7), (x - dx * 2.6, y - dy * 2.6, z), (x + dx * 3.2, y + dy * 3.2, z)]
    x0, y0, z0 = corners[0]
    corners = [(x0 - 13, y0 - 15, z0 - 9.0), (x0 - 4, y0 - 6, z0 - 3.2)] + corners + [(corners[-1][0] - 0.6, corners[-1][1] + 9, corners[-1][2] + 3.0), (corners[-1][0] - 0.8, corners[-1][1] + 14, corners[-1][2] + 3.0)]
    pts = np.array(corners, dtype=float)
    fine = np.concatenate([np.linspace(a, b, max(4, int(np.hypot(*(b - a)[:2]) / 0.1)), endpoint=False) for a, b in zip(pts[:-1], pts[1:])] + [pts[-1:]])
    # Round the turns in plan only, and keep the ground at each gate level.
    for _ in range(260):
        fine[1:-1, :2] = (fine[:-2, :2] + fine[1:-1, :2] * 2 + fine[2:, :2]) / 4
    coarse = fine[::6]
    bx = np.array([p[0] for p in way])
    lo, hi = bx.min() - 3, bx.max() + 3
    rise = (way[3][2] - way[0][2]) / (way[3][1] - way[0][1])
    bulk = lambda x, y: way[0][2] + (y - way[0][1]) * rise - 0.95 * np.clip(lo - 4 - x, 0, None) ** 1.04 - 0.85 * np.clip(x - hi - 7, 0, None) ** 1.05 - 1.35 * np.clip(y - way[3][1] - 17, 0, None)
    over = coarse[:, 2] - bulk(coarse[:, 0], coarse[:, 1])

    def slope(x, y):
        shape = np.broadcast(x, y).shape
        q = np.stack([np.broadcast_to(x, shape).ravel(), np.broadcast_to(y, shape).ravel()], 1)
        out = np.empty(len(q))
        for i in range(0, len(q), 60000):
            a = q[i:i + 60000]
            d2 = (a[:, 0:1] - coarse[None, :, 0]) ** 2 + (a[:, 1:2] - coarse[None, :, 1]) ** 2
            j = d2.argmin(1)
            off = np.sqrt(d2[np.arange(len(a)), j])
            w = 1 / (d2 + 1.5) ** 1.6
            lift = (w * over).sum(1) / (w.sum(1) + 1 / 26 ** 3.2)
            h = bulk(a[:, 0], a[:, 1]) + lift
            free = np.clip((off - 2.9) / 7.0, 0, 1)
            free = free * free * (3 - 2 * free)
            crag = eroded(a[:, 0] / 30 + 5, a[:, 1] / 30 + 2, 12 if FINE else 10, 41)
            h = h + free * ((crag - 0.62) * 17 + 1.1 * fbm(a[:, 0] / 5.2, a[:, 1] / 5.2, 6, 9, True)) + np.clip(off - 1.9, 0, 1) * 0.35 * fbm(a[:, 0] / 1.3, a[:, 1] / 1.3, 5, 4)
            # Broken into ledges where it is steep.
            step = 3.4
            bent = h + 5.5 * fbm(a[:, 0] / 21, a[:, 1] / 21, 4, 77)
            ledge = (np.floor(bent / step) + np.clip((bent / step % 1 - 0.55) / 0.45, 0, 1)) * step - bent + h
            some = 0.42 * free * np.clip(0.55 + 1.6 * fbm(a[:, 0] / 15, a[:, 1] / 15, 3, 51), 0, 1)
            h = h * (1 - some) + ledge * some
            bed = coarse[j, 2] - 0.42
            near = np.clip((off - 1.75) / 1.7, 0, 1)
            out[i:i + 60000] = bed * (1 - near) + h * near
        return out.reshape(shape)

    n_ = (1900, 1500) if FINE else (900, 700)
    land = field("mountain", np.linspace(-60 if TALL else -40, 60 if TALL else 110, n_[0]), np.linspace(34, 205, n_[1]), slope,
                 surface("cliff_side", 13, "#b4c8d2", 0.22, 0.95, 0.55, snow=0.70, wear=0.35, macro=0.05, second="marble_cliff_02"))
    ridges([(330, 110, 620, -52), (680, 200, 1150, -80), (1300, 340, 2000, -110)], surface("cliff_side", 80, "#a4bcc9", 0.2, 0.95, 4.0, snow=0.66, macro=0.008))
    # The stair: a tread wherever the way has climbed a step, landings where it is level, and a kerb along both sides.
    k = Kit()
    k.loose = lambda *_: 0
    run = np.concatenate([[0], np.cumsum(np.hypot(*np.diff(fine[:, :2], axis=0).T))])
    along = lambda d: np.array([np.interp(d, run, fine[:, c]) for c in range(3)])
    d, half, riser = 0.0, 1.62, 0.19
    while d < run[-1] - 0.5:
        e, z = d + 0.34, along(d)[2]
        while e < run[-1] and along(e)[2] < z + riser and e - d < 1.1:
            e += 0.04
        a, b = along(d), along(min(e, run[-1]))
        t = math.atan2(b[1] - a[1], b[0] - a[0])
        k.box(((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, max(a[2], b[2]) - 0.27 + 0.012 * rng.random()), (e - d + 0.10, half * 2 + 0.05 * rng.random(), 0.54), 0, t + (rng.random() - 0.5) * 0.012, (0, 0), 0.028)
        d = e
    for side in (-1, 1):
        d = 0.0
        while d < run[-1] - 1.2:
            a, b = along(d), along(d + 0.98)
            t = math.atan2(b[1] - a[1], b[0] - a[0])
            nx, ny = -math.sin(t) * side * (half + 0.13), math.cos(t) * side * (half + 0.13)
            grade = math.atan2(b[2] - a[2], 0.98)
            k.box(((a[0] + b[0]) / 2 + nx, (a[1] + b[1]) / 2 + ny, (a[2] + b[2]) / 2 - 0.08), (1.04, 0.30, 0.78), 0, t + (rng.random() - 0.5) * 0.02, (0, -grade), 0.035)
            d += 0.98
    laid = surface("castle_wall_slates", 2.6, "#c3d3da", 0.22, 0.95, 0.03, snow=0.985, wear=0.5, second="grey_plaster_02")
    stair = k.make("stair", laid)
    link(stair)
    timber, footing = surface("dark_planks", 1.1, "#d9e2e2", 0.25, 2.5, 0.006, coords="Object", wear=0.3), surface("grey_plaster_02", 1.2, "#c3d3da", 0.25, 0.9, 0.02, coords="Object")
    cord = material("cord", lambda n: (lambda p: (n.put(p.inputs["Base Color"], hexa("#c9d8d4")), p.outputs[0])[1])(n.new("ShaderNodeBsdfPrincipled")))
    arch = gate(timber, footing, paper(8), cord)
    for i, (x, y, z, h) in enumerate(way):
        size = 1.02 + 0.14 * i
        # Both posts stand on the landing's edge, square to the stair, with the steps passing between them.
        o = seat(arch, x, y, [stair, land], 0.3, -h, (size, size, size) if False else size, 0.0, f"gate {i + 1}")
        o.location.z = z
        for s in (-1, 1):
            q = Vector((x + math.cos(-h) * s * 1.28 * size, y + math.sin(-h) * s * 1.28 * size, z + 2.29 * size))
            lamp(q + Vector((0, -0.35, 0)), PALE, 210 * size, 0.2)
        marks[f"stop{i + 1}"] = Vector((x, y, z + 2.4 * size))
    small = stone_lantern(footing, paper(8))
    # Each stair lantern has its own pier, built up from the slope to just above the kerb.
    pier = Kit().box((0, 0, -1.9), (0.74, 0.74, 3.8), 0, edge=0.03).box((0, 0, 0.03), (0.86, 0.86, 0.14), 0, edge=0.03).make("lantern pier", footing)
    d = 5.0
    while d < run[-1] - 3:
        a, b = along(d), along(d + 0.3)
        t = math.atan2(b[1] - a[1], b[0] - a[0])
        clear = min(math.hypot(a[0] - g[0], a[1] - g[1]) for g in way) > 3.4
        if clear:
            for side in (-1, 1):
                q = (a[0] - math.sin(t) * side * (half + 0.68), a[1] + math.cos(t) * side * (half + 0.68))
                base = copy(pier, (*q, a[2] + 0.38), t, 1.0, name="lantern pier")
                o = seat(small, *q, [base], 0.5, t, 0.52, 0.0, "stair lantern")
                lamp(o.location + Vector((0, -0.34, 0.95)), PALE, 34, 0.14)
        d += 6.4
    # The way ends at a tower on the summit.
    top = along(run[-1])
    house = pagoda(timber, surface("grey_roof_tiles_02", 1.4, "#b9cbd4", 0.25, 0.95, 0.03, snow=0.80, coords="Object"), paper(3.4, "window"), footing)
    tower = copy(house, (top[0], top[1] + 4.4, top[2] + 0.12), 0.0, 0.86, name="pagoda")
    lamp((top[0], top[1] - 0.6, top[2] + 2.4), PALE, 900, 0.6)
    clear_of = lambda x, y, r: np.hypot(coarse[:, 0] - x, coarse[:, 1] - y).min() > r
    spots = [(x, y, 0.9 + 1.7 * rng.random() ** 2) for x, y in zip(rng.uniform(lo - 14, hi + 16, 420), rng.uniform(way[0][1] - 24, way[3][1] + 12, 420)) if clear_of(x, y, 4.6)][:230]
    rocks(spots, [land], "slope rocks", None, 0.70, 0.22, 1.0)
    pines = [(way[0][0] + 6.5, way[0][1] + 4.5, 0.36), (way[1][0] + 7.0, way[1][1] + 2.5, 0.42), (way[2][0] - 7.5, way[2][1] + 3.0, 0.44), (way[3][0] + 8.0, way[3][1] + 4.0, 0.48), (way[1][0] - 9, way[1][1] + 9, 0.34), (way[3][0] - 9.5, way[3][1] + 1, 0.40)]
    for x, y, z in pines:
        if clear_of(x, y, 3.6):
            bloom_tree(x, y, [land], z, rng.random() * 6, "#cfd6ee", 1.3)
    moon(math.radians(4.9), 1.2)
    lake = water(0.8)
    lake.location.z = -36
    sunlight(angle=0.02)
    sunlight(3.6, Vector((-0.66, -0.55, 0.52)).normalized(), "#a3c9e0", 0.05)
    cam, place = camera((0, 0, 30) if not TALL else (0, 0, 27), (0, 100, 33.5) if not TALL else (0, 100, 8), 30 if not TALL else 31)

elif KIND == "shore":
    SUN = Vector((-0.27, 1, 0.235)).normalized()
    CAM = (0, 0, 3.0)
    sky(stars=True, clouds=0.5)
    moon(math.radians(4.4), 1.2)
    lake = water(0.85)
    spots = [(-7.0, 30.5, 5.0, 4.4, 1.15), (42, 60, 22, 9, 2.0), (-50, 64, 18, 12, 2.2)]
    soil = surface("mossy_rock", 3.0, "#a8c2bb", 0.5, 0.5, 0.08, 0.15, second="gravel_floor_02")
    ground, bank = shores(9, (-75, 75), (3, 90), soil, spots)
    # The pier: scanned planks laid end to end on scanned posts that go down into the water, running to the island.
    lay = dict(tint="#b7c8ce", sat=0.3, gain=1.05)
    planks = bring("modular_wooden_pier", "modular_wooden_pier_planks", **lay)[0]
    a, b = Vector((1.55, 4.2, 0)), Vector((-5.7, 26.8, 0))
    way = (b - a).normalized()
    turn, long = math.atan2(-way.x, way.y), 2.13
    deck, side = 0.92, Vector((math.cos(turn), math.sin(turn), 0))
    count = int(round((b - a).length / long))
    for i in range(count):
        # The planks run 2.2 m back from their own origin. Every other length is laid the other way round.
        c = a + way * long * (i + 1) - side * 0.975 if i % 2 else a + way * long * i + side * 0.975
        copy(planks, (c.x, c.y, deck), turn + (0 if i % 2 else math.pi), 1.0, name="pier")
        q = a + way * long * (i + 0.5)
        for s in (-1, 1):
            k = Kit().tube([(0, 0, -2.4), (0, 0, 0.34)], 0.105, 0, 20)
            p = q + side * s * 0.98
            copy(k.make("pile", surface("dark_planks", 0.7, "#b7c8ce", 0.3, 0.9, 0.006, coords="Object")) if (i, s) == (0, -1) else pile, (p.x, p.y, deck), name="pile")
            if (i, s) == (0, -1):
                pile = [o for o in bpy.data.objects if o.name.startswith("pile")][-1]
    beams = Kit()
    for s in (-1, 1):
        for i in range(count):
            q = a + way * long * (i + 0.5) + side * s * 0.80
            beams.box((q.x, q.y, deck - 0.115), (0.15, long + 0.06, 0.20), 0, turn, edge=0.012)
    for i in range(count):
        q = a + way * long * (i + 0.5)
        beams.box((q.x, q.y, deck - 0.30), (2.30, 0.17, 0.19), 0, turn, edge=0.012)
    link(beams.make("beams", surface("dark_planks", 0.7, "#b7c8ce", 0.3, 0.9, 0.006, coords="Object")))
    # Three stone steps bring the pier's end down onto the island.
    footing = surface("grey_plaster_02", 1.5, "#b9cbd2", 0.25, 0.85, 0.02, 0.05, moss=0.92, wear=0.5, coords="Object")
    end = a + way * long * count
    k = Kit()
    for i in range(3):
        c = end + way * (0.35 + i * 0.62)
        k.box((c.x, c.y, deck - 0.10 - i * 0.12 - 0.45), (2.3, 0.80, 0.94), 0, turn, edge=0.03)
    steps = k.make("landing", footing)
    link(steps)
    lantern = stone_lantern(footing, paper(8))
    lx, ly = -7.4, 30.6
    k = Kit()
    k.loft([(1.55, -0.9), (1.55, 0.22), (1.50, 0.28), (1.0, 0.29)], 0, 6, 72)
    plinth = seat(k.make("plinth", footing), lx, ly, [bank], 1.2, 0.4, 1.0, -0.02, "plinth")
    plinth.location.z = ground_at(lx, ly, [bank])[0] + 0.05
    o = seat(lantern, lx, ly, [plinth], 0.6, 0.35, 1.9, 0.01, "stone lantern")
    marks["fire"] = o.location + Vector((0, 0, 1.77 * 1.9))
    lamp(o.location + Vector((0, -1.0, 1.77 * 1.9)), PALE, 560, 0.35)
    lamp(o.location + Vector((1.0, 0.2, 1.77 * 1.9)), PALE, 260, 0.35)
    ring = [(-7.0 + math.cos(t) * 4.7 * (0.9 + 0.16 * rng.random()), 30.5 + math.sin(t) * 4.1 * (0.9 + 0.16 * rng.random()), 0.32 + 0.55 * rng.random()) for t in np.linspace(0.2, 6.2, 34)]
    rocks([q for q in ring if (Vector((q[0], q[1], 0)) - end).length > 2.0 and ground_at(q[0], q[1], [bank])[0] > -0.8], [bank], "shore rocks", 0.6)
    keep = lambda x, y: float(ground(np.array([x]), np.array([y]))[0]) > 0.10 and (Vector((x, y, 0)) - end).length > 1.7 and math.hypot(x - lx, y - ly) > 1.7
    sprinkle("grass_medium_02", ("grass_medium_02_b", "grass_medium_02_c", "grass_medium_02_d", "grass_medium_02_e"), spread(1500 if FINE else 500, -7, 30.5, 4.6, 4.0, keep), ground, (0.7, 1.5), "#9fcabf", 0.45, 0.62)
    sprinkle("fern_02", (), spread(60, -7, 30.5, 4.4, 3.8, keep), ground, (0.5, 0.95), "#9ccabb", 0.5, 0.6)
    # A plank boat, moored to the pier.
    boat = plank_boat()
    boat = copy(boat, (3.55, 13.6, -0.17), 1.30, 1.0, (0.035, 0.0))
    bpy.context.view_layer.update()
    bow = boat.matrix_world @ Vector((-2.42, 0, 1.0))
    post = min((a + way * long * (i + 0.5) + side * 0.98 for i in range(count)), key=lambda q: (q - bow).length) + Vector((0, 0, deck + 0.20))
    k = Kit().tube([bow.lerp(post, t) - Vector((0, 0, 0.34 * math.sin(math.pi * t))) for t in np.linspace(0, 1, 24)], 0.017, 0, 8)
    for p in (bow, post):
        k.tube([p + Vector((math.cos(t) * 0.115, math.sin(t) * 0.115, 0.03 * math.sin(t * 2))) for t in np.linspace(0, 4 * math.pi, 40)], 0.018, 0, 8)
    k.loose = lambda *_: 0
    link(k.make("mooring rope", material("rope", lambda n: (lambda p: (n.put(p.inputs["Base Color"], hexa("#8f9c98")), p.outputs[0])[1])(n.new("ShaderNodeBsdfPrincipled")))))
    bloom_tree(41, 60, [bank], 0.95, 1.0)
    bloom_tree(-53, 65, [bank], 1.0, 3.0)
    for cx, cy, w, d, _ in spots[1:]:
        rocks([(cx + math.cos(t) * w * 0.95, cy + math.sin(t) * d * 0.95, 0.8 + rng.random()) for t in np.linspace(0, 6.2, 26) if ground_at(cx + math.cos(t) * w * 0.95, cy + math.sin(t) * d * 0.95, [bank])[0] > -1.0], [bank], "far rocks", 0.6)
        sprinkle("grass_medium_02", ("grass_medium_02_c", "grass_medium_02_d", "grass_medium_02_e"), spread(900 if FINE else 300, cx, cy, w, d, lambda x, y: float(ground(np.array([x]), np.array([y]))[0]) > 0.05), ground, (2.2, 4.0), "#9fcabf", 0.45, 0.62)
    ridges([(280, 74, 560, -10), (560, 140, 1000, -16), (1200, 270, 1900, -26)], surface("cliff_side", 60, "#a9c0cc", 0.2, 0.95, 3.0, snow=0.66, macro=0.01))
    drift = raft_lantern(surface("dark_planks", 0.9, "#a9b8bd", 0.3, 0.8, 0.004, coords="Object"), paper(5.5))
    for x, y, z in [(5.8, 25, 1.1), (8.6, 34, 1.2), (4.4, 44, 1.3), (12.5, 55, 1.5), (6.5, 70, 1.6), (18, 84, 1.8), (9, 108, 2.0), (22, 134, 2.3), (-17, 47, 1.3), (-23, 74, 1.6)]:
        copy(drift, (x, y, 0.0), rng.random() * 1.5, z, (rng.normal() * 0.02, rng.normal() * 0.02))
        lamp((x, y, 0.42 * z), PALE, 46 * z, 0.16 * z)
    sunlight(angle=0.03)
    sunlight(1.0, Vector((0.55, -0.62, 0.5)).normalized(), "#8fbad4", 0.3)
    cam, place = camera(CAM, (0, 60, 8.2), 32)

elif KIND == "grove":
    SUN = Vector((0.30, 1, 0.50)).normalized()
    CAM = (0, 0, 2.2)
    sky(clouds=0.2)
    ground = lambda x, y: 0.9 * fbm(x / 30, y / 30, 4, 3) + 0.16 * fbm(x / 3.2, y / 3.2, 4, 8) * np.clip(np.abs(x - 0.06 * y) / 3 - 0.4, 0, 1)
    soil = field("ground", np.linspace(-75, 75, 1500 if FINE else 500), np.linspace(-5, 125, 1300 if FINE else 450), ground, surface("mossy_rock", 1.7, "#7fa893", 0.55, 0.34, 0.05, moss=0.45, second="gravel_floor_02", macro=0.2))

    def cane_look(n):
        t, node = (n.new("ShaderNodeAttribute", attribute_name=k).outputs["Fac"] for k in ("tone", "node"))
        pos = n.new("ShaderNodeNewGeometry").outputs["Position"]
        mp = n.new("ShaderNodeMapping")
        n.put(mp.inputs[0], pos)
        mp.inputs["Scale"].default_value = (9.0, 9.0, 0.35)
        grain = n.noise(mp.outputs[0], 4.0, 8, 0.65)
        c = n.mix(n.m("MULTIPLY", n.m("ADD", t, n.m("MULTIPLY", grain, 0.7)), 0.62, clamp=True), hexa("#12342b"), hexa("#6fa58a"))
        c = n.mix(n.m("MULTIPLY", n.m("SUBTRACT", n.noise(pos, 1.3, 8, 0.7), 0.56), 5.0, clamp=True), c, hexa("#1a2c28"))
        c = n.mix(node, c, hexa("#b9d2c2"))
        p = n.new("ShaderNodeBsdfPrincipled")
        n.put(p.inputs["Base Color"], c)
        n.put(p.inputs["Roughness"], n.m("ADD", 0.26, n.m("MULTIPLY", grain, 0.25)))
        bm = n.new("ShaderNodeBump")
        bm.inputs["Distance"].default_value = 0.002
        n.put(bm.inputs["Height"], grain)
        n.put(p.inputs["Normal"], bm.outputs[0])
        return p.outputs[0]
    cane, leaf, twig = material("cane", cane_look), blossom("#b4e2cd", "#1f544a", 0.6), stone("#16251f", "#4c6f5f", 2.0)
    v, f, tone, node, leaves, stems, count, seg = [], [], [], [], [], [], 0, 18
    ang = np.arange(seg) / seg * 2 * math.pi
    for c in range(1500 if FINE else 1000):
        y = 5.5 + 96 * rng.random() ** 0.85 if c % 5 < 2 else 42 + 78 * rng.random()
        x = (rng.random() - 0.5) * (15 + y * 1.7)
        lane = 2.4 + 0.05 * y if y < 66 else 0
        if lane and abs(x - 0.06 * y) < lane:
            x = 0.06 * y + math.copysign(lane + rng.random() * 3, x - 0.06 * y)
        r, h = 0.055 + 0.06 * rng.random(), 13 + 8 * rng.random()
        z = float(ground(np.array([x]), np.array([y]))[0]) - 0.15
        bx_, by_, hue = rng.normal() * 1.3, rng.normal() * 1.0, rng.random()
        gap, t, rows = 0.030 + 0.008 * rng.random(), 0.0, []
        while t < 1:
            rows += [(t, 1.0, 0), (t + 0.0016, 1.02, 0.4), (t + 0.0024, 1.13, 1), (t + 0.0032, 1.03, 0.7), (t + 0.0042, 0.985, 0.2)]
            t += gap
        for t, w, m in rows:
            q = r * w * (1 - 0.62 * t)
            v.append(np.stack([x + bx_ * t * t + np.cos(ang) * q, y + by_ * t * t + np.sin(ang) * q, np.full(seg, z + t * h)], 1))
            tone.append(np.full(seg, hue)), node.append(np.full(seg, m))
        i, g = np.meshgrid(np.arange(len(rows) - 1), np.arange(seg), indexing="ij")
        i, g = i.ravel(), g.ravel()
        f.append(count + np.stack([i * seg + g, i * seg + (g + 1) % seg, (i + 1) * seg + (g + 1) % seg, (i + 1) * seg + g], 1))
        count += len(rows) * seg
        for t in np.arange(0.34, 0.99, gap):
            for _ in range(2):
                # Twigs leave the cane at its joints, and carry the leaves.
                a, l = rng.random() * 6.283, (0.55 + 0.8 * rng.random()) * (1.25 - 0.6 * t)
                p0 = np.array([x + bx_ * t * t, y + by_ * t * t, z + t * h])
                d = np.array([math.cos(a), math.sin(a), 0.55])
                pts_ = [p0 + d * l * u - np.array([0, 0, 0.55]) * (l * u) ** 2 for u in (0, 0.35, 0.7, 1.0)]
                stems.append(pts_)
                for _ in range(13 if FINE else 8):
                    u = 0.35 + 0.65 * rng.random()
                    leaves.append(p0 + d * l * u - np.array([0, 0, 0.55]) * (l * u) ** 2)
    o = mesh("canes", np.concatenate(v), np.concatenate(f), cane, True)
    o.data.attributes.new("tone", "FLOAT", "POINT").data.foreach_set("value", np.concatenate(tone).astype(np.float32))
    o.data.attributes.new("node", "FLOAT", "POINT").data.foreach_set("value", np.concatenate(node).astype(np.float32))
    cu = bpy.data.curves.new("twigs", "CURVE")
    cu.dimensions, cu.bevel_depth, cu.bevel_resolution = "3D", 0.006, 0
    for q in stems:
        sp = cu.splines.new("POLY")
        sp.points.add(3)
        sp.points.foreach_set("co", [c for p in q for c in (*p, 1)])
    cu.materials.append(twig)
    link(bpy.data.objects.new("twigs", cu))
    c = np.array(leaves)
    n_ = len(c)
    long = np.stack([rng.normal(size=n_), rng.normal(size=n_), -0.45 - 0.7 * rng.random(n_)], 1)
    long /= np.linalg.norm(long, axis=1)[:, None]
    wide = np.cross(long, rng.normal(size=(n_, 3)))
    wide /= np.linalg.norm(wide, axis=1)[:, None]
    q = 0.15 + 0.15 * rng.random((n_, 1))
    sag = np.array([0, 0, -1]) * q * 0.12
    o = mesh("leaves", np.stack([c, c + long * q * 0.3 + wide * q * 0.055, c + long * q * 0.65 + wide * q * 0.045 + sag * 0.4, c + long * q + sag, c + long * q * 0.65 - wide * q * 0.045 + sag * 0.4, c + long * q * 0.3 - wide * q * 0.055], 1).reshape(-1, 3), np.arange(n_ * 6).reshape(-1, 6), leaf)
    o.data.attributes.new("tone", "FLOAT", "POINT").data.foreach_set("value", np.repeat(rng.random(n_), 6).astype(np.float32))
    slab = surface("castle_wall_slates", 1.6, "#b4c9c5", 0.3, 0.85, 0.015, 0.1, moss=0.965, wear=0.5, second="grey_plaster_02")
    k, y = Kit(), 4.4
    k.loose = lambda *_: 0
    while y < 78:
        # Cut slabs, bedded in the path.
        deep = 0.62 + 0.22 * rng.random()
        x = 0.06 * y + (rng.random() - 0.5) * 0.10
        k.box((x, y + deep / 2, float(ground(np.array([x]), np.array([y]))[0]) + 0.02), (2.1 + 0.25 * rng.random(), deep, 0.22), 0, -0.06 + (rng.random() - 0.5) * 0.03, ((rng.random() - 0.5) * 0.012, (rng.random() - 0.5) * 0.012), 0.022)
        y += deep + 0.09
    walk = k.make("walk", slab)
    link(walk)
    rock = surface("grey_plaster_02", 1.0, "#b7ccc8", 0.25, 0.85, 0.012, 0.03, moss=0.90, wear=0.5, coords="Object")
    lantern = stone_lantern(rock, paper(8))
    lit = [(13.5, 2.55, 0.80), (24, -2.9, 0.86), (37, 3.4, 0.95), (54, -4.0, 1.05), (72, 4.6, 1.2)]
    for y, d, z in lit:
        x = 0.06 * y + d
        o = seat(lantern, x, y, [soil], 0.62, 0.3 + rng.random(), z, 0.02, "stone lantern")
        for dx, dy in ((0, -0.75), (-0.7 * math.copysign(1, d), 0.1)):
            lamp(o.location + Vector((dx * z, dy * z, 1.77 * z)), PALE, 75 * z, 0.25)
    off = lambda x, y, r: abs(x - 0.06 * y) > r and all(math.hypot(x - 0.06 * b - d, y - b) > 1.0 for b, d, _ in lit)
    rocks([(x, y, 0.22 + 0.5 * rng.random() ** 2) for x, y in spread(330, 0, 34, 24, 30) if off(x, y, 1.75) and y > 5][:150], [soil], "path rocks", 0.45)
    keep = lambda x, y: off(x, y, 1.5) and y > 4
    sprinkle("fern_02", (), spread(2600 if FINE else 1100, 2, 26, 17, 24, keep), ground, (0.8, 2.0), "#a6dcc6", 0.6, 0.8)
    sprinkle("grass_medium_02", ("grass_medium_02_a", "grass_medium_02_b", "grass_medium_02_c", "grass_medium_02_d", "grass_medium_02_e"), spread(26000 if FINE else 9000, 2, 24, 17, 22, keep), ground, (0.7, 1.7), "#a6dcc6", 0.6, 0.62)
    # Fallen leaves, on the ground and blown onto the path.
    c = np.stack([rng.normal(size=60000) * 9 + 1.6, 4 + 60 * rng.random(60000) ** 1.3], 1)
    c = c[(np.abs(c[:, 0]) < 26)]
    on = np.abs(c[:, 0] - 0.06 * c[:, 1]) < 1.0
    c = c[~on | (rng.random(len(c)) < 0.10)]
    on = np.abs(c[:, 0] - 0.06 * c[:, 1]) < 1.0
    z = ground(c[:, 0], c[:, 1]) + np.where(on, 0.142, 0.012)
    t, q = rng.random(len(c)) * 6.283, 0.07 + 0.07 * rng.random(len(c))
    d, w = np.stack([np.cos(t) * q, np.sin(t) * q, (rng.random(len(c)) - 0.5) * 0.012], 1), np.stack([-np.sin(t) * q * 0.13, np.cos(t) * q * 0.13, 0 * q], 1)
    c = np.column_stack([c, z])
    o = mesh("litter", np.stack([c - d, c - d * 0.2 + w, c + d, c - d * 0.2 - w], 1).reshape(-1, 3), np.arange(len(c) * 4).reshape(-1, 4), stone("#5d7f6c", "#c5d6c2", 1.0))
    sunlight(angle=0.02)
    area((-12, -2, 14), (3, 24, 2), "#9fd8cd", 1500, 14, 10)
    air(0.0022, (150, 130, 40), (0, 62, 15), "#8fd0cc")
    cam, place = camera(CAM, (1.5, 40, 5.4), 28)

elif KIND == "wall":
    SUN = Vector((-1, -0.35, 0.8)).normalized()
    sky(clouds=0.0)

    def h(x, z):
        # Great slabs with open joints, chipped along their edges.
        row = np.floor((z + 13) / 6.5)
        u = (x + 22 + 4 * (row % 2)) / 9.0
        jx, jz = (0.5 - np.abs(u % 1 - 0.5)) * 9.0, (0.5 - np.abs(((z + 13) / 6.5) % 1 - 0.5)) * 6.5
        near = np.minimum(jx, jz) + 0.05 * fbm(x * 1.4, z * 1.4, 6, 11)
        joint = 1 / (1 + np.exp((near - 0.06) / 0.012))
        chip = np.clip(0.34 - near, 0, 1) * np.clip(fbm(x / 0.9, z / 0.9, 6, 21) - 0.05, 0, 1) * 1.1
        crack = np.exp(-((fbm(x / 6, z / 6, 8, 31)) / 0.0035) ** 2) * (fbm(x / 9, z / 9, 2, 8) > 0.08)
        return fbm(x / 7, z / 7, 9, 4) * 0.10 - joint * 0.5 - chip - crack * 0.05 + ((np.sin(row * 91.7 + np.floor(u) * 47.3) * 43758.5) % 1) * 0.09
    slab = field("slab", np.linspace(-22, 22, 2600 if FINE else 900), np.linspace(-13, 13, 1540 if FINE else 520), h, surface("grey_plaster_02", 8.0, "#a9bcc6", 0.12, 0.50, 0.10, 0.12, wear=0.6, coords="Object", second="mossy_rock", macro=0.2))
    slab.rotation_euler = (H, 0, 0)
    metal = material("silver", lambda n: (lambda p: (n.put(p.inputs["Base Color"], hexa("#d6e8e8")), n.put(p.inputs["Metallic"], 1.0), n.put(p.inputs["Roughness"], n.m("ADD", 0.16, n.m("MULTIPLY", n.noise(n.new("ShaderNodeNewGeometry").outputs["Position"], 5.0, 8, 0.7), 0.3))), p.outputs[0])[3])(n.new("ShaderNodeBsdfPrincipled")))
    # A measured drawing of the mark, laid into the stone in silver.
    s, cx = 0.118, 6.2
    at = lambda x, y: (cx + x * s, -0.16, (y - 20) * s)
    k = Kit()
    k.loose = lambda *_: 0
    for q in P + D:
        k.tube([at(*p) for p in q + q[:2]], 0.075, 0, 14)
    circle = lambda x, y, r, w: k.tube([at(x + math.cos(t) * r, y + math.sin(t) * r) for t in np.linspace(0, 2 * math.pi, 200)], w, 0, 8)
    for x, y, r, w in ((0, 20, 45, 0.05), (0, 20, 43.4, 0.016), (10, 20, 20, 0.014), (-13, 27.75, 12.25, 0.014), (-13, 27.75, 16.25, 0.014), (0, 20, 36.06, 0.018)):
        circle(x, y, r, w)
    for y in (0, 20, 40, 15.5):
        k.tube([at(-62, y), at(62, y)], 0.012, 0, 6)
    for x in (-30, -21.5, -2.3, 10.5, 30):
        k.tube([at(x, -34), at(x, 72)], 0.012, 0, 6)
    for i in range(72):
        t, inner_ = i / 72 * 2 * math.pi, 40.4 if i % 6 == 0 else 42.4
        k.tube([at(math.cos(t) * inner_, 20 + math.sin(t) * inner_), at(math.cos(t) * 43.4, 20 + math.sin(t) * 43.4)], 0.022, 0, 6)
    link(k.make("inlay", metal))
    area((-15, -5, 13), (7, 0, 0), "#cfe6f2", 15000, 3, 3)
    area((8, -19, 15), (9, 0, 0), "#bfe9e4", 6200, 16, 2)
    area((22, -13, -9), (9, 0, 0), "#4a66a8", 6200, 6, 6)
    cam, place = camera((0, -20, 0), (0, 0, 0), 30)

# ---------------------------------------------------------------- render
if CHECK:
    check_seats()
    sys.exit(0)

r = scene.render
r.resolution_x, r.resolution_y, r.resolution_percentage = WIDTH, HEIGHT, 100
r.engine = "CYCLES" if CYCLES else "BLENDER_EEVEE"


def tune(target, **values):
    for k, v in values.items():
        try:
            setattr(target, k, v)
        except (AttributeError, TypeError) as e:
            print("skip", k, e)


if CYCLES:
    prefs = bpy.context.preferences.addons["cycles"].preferences
    prefs.compute_device_type = "OPTIX"
    prefs.get_devices()
    for dev in prefs.devices:
        dev.use = dev.type == "OPTIX"
    tune(scene.cycles, device="GPU", samples=SAMPLES, use_adaptive_sampling=True, adaptive_threshold=0.012, use_denoising=True, denoiser="OPENIMAGEDENOISE",
         denoising_use_gpu=True, denoising_input_passes="RGB_ALBEDO_NORMAL", denoising_prefilter="ACCURATE", denoising_quality="HIGH", max_bounces=6, diffuse_bounces=3,
         glossy_bounces=3, transmission_bounces=3, transparent_max_bounces=16, volume_bounces=0, sample_clamp_indirect=4.0, sample_clamp_direct=30.0, blur_glossy=0.4,
         caustics_reflective=False, caustics_refractive=False, pixel_filter_type="BLACKMAN_HARRIS", filter_width=1.25, use_light_tree=True)
    r.use_persistent_data = bool(FRAMES)
view = scene.view_settings
tune(view, view_transform="AgX", look="AgX - Medium High Contrast", exposure=float(opt("--exposure", "0")))

if DEPTH:
    m = bpy.data.materials.new("depth")
    n = Nodes(m.node_tree)
    d = n.new("ShaderNodeCameraData").outputs["View Distance"]
    near, far = {"grove": (4, 90), "wall": (18, 26), "path": (55, 700), "shore": (6, 500)}.get(KIND, (4, 500))
    v = n.m("SUBTRACT", 1.0, n.m("DIVIDE", n.m("LOGARITHM", n.m("DIVIDE", d, near), 2.718), math.log(far / near)), clamp=True)
    e = n.new("ShaderNodeEmission")
    both = n.new("ShaderNodeCombineColor")
    n.put(both.inputs[0], v)
    n.put(both.inputs[1], n.new("ShaderNodeObjectInfo").outputs["Object Index"])
    n.put(e.inputs[0], both.outputs[0])
    n.t.links.new(e.outputs[0], n.new("ShaderNodeOutputMaterial").inputs[0])
    bpy.context.view_layer.material_override = m
    for o in list(bpy.data.objects):
        if any(s.material and s.material.name == "air" for s in o.material_slots):
            bpy.data.objects.remove(o)
    # Blue is open sky, so that the site only lets real stars flicker, never the snow on a far ridge.
    sky_ = scene.world.node_tree
    sky_.nodes.clear()
    back = sky_.nodes.new("ShaderNodeBackground")
    back.inputs[0].default_value = (0, 0, 1, 1)
    sky_.links.new(back.outputs[0], sky_.nodes.new("ShaderNodeOutputWorld").inputs[0])
    tune(view, view_transform="Raw", look="None")
    tune(scene.eevee, taa_render_samples=8, use_raytracing=False)

r.image_settings.file_format = "PNG"
r.image_settings.color_mode = "RGB"
r.image_settings.color_depth = "8" if DEPTH else "16"

if marks:
    bpy.context.view_layer.update()
    at = {k: [round(c, 4) for c in world_to_camera_view(scene, scene.camera, p)[:2]] for k, p in marks.items()}
    print("MARKS", json.dumps({k: [x, round(1 - y, 4)] for k, (x, y) in at.items()}))

if FRAMES:
    # The whole glide is keyed and rendered in one go: the scene is sent to the graphics card once, not once a frame.
    cam_ = scene.camera
    for f in range(1, FRAMES + 1):
        place(f)
        cam_.keyframe_insert("location", frame=f)
        cam_.keyframe_insert("rotation_euler", frame=f)
    r.use_overwrite, r.use_placeholder = False, False      # an interrupted film carries on where it stopped
    scene.frame_start, scene.frame_end = START, END
    r.filepath = OUT
    bpy.ops.render.render(animation=True)
else:
    scene.frame_set(1)
    r.filepath = OUT
    bpy.ops.render.render(write_still=True)

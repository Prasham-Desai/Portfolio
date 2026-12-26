"""
The skill trees, modelled and lit in 3D: twisted wood wrapped in scanned bark, roots over a mossy mound, moss where the
moon reaches, and blossom made of real petals. Every branch ends exactly where the site puts a stone, and the stones and
name plates (which are not in the picture) still cast their shadows on the wood.

    node scripts/tree-plans.mjs plans.json
    blender --background --factory-startup --python scripts/trees.py -- plans.json <out> --assets <folder> [--only unreal-wide] [--scale 2] [--samples 96]

The pictures have a clear background. scripts/export-trees.py turns them into the files the site uses.
"""
import argparse
import json
import math
import sys
from pathlib import Path

import bpy
import numpy as np
from mathutils import Vector

ap = argparse.ArgumentParser()
ap.add_argument("plans")
ap.add_argument("out")
ap.add_argument("--assets", required=True)
ap.add_argument("--only", default="")
ap.add_argument("--scale", type=float, default=2.0)
ap.add_argument("--samples", type=int, default=96)
args = ap.parse_args(sys.argv[sys.argv.index("--") + 1:])
LIB, OUT = Path(args.assets), Path(args.out)
OUT.mkdir(parents=True, exist_ok=True)
U = 0.01                 # one point of the layout, in metres
HUB, STONE = 52, 34
TAU = 2 * math.pi


def rgb(h, k=1.0):
    c = [int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)]
    return tuple((v / 12.92 if v <= 0.04045 else ((v + 0.055) / 1.055) ** 2.4) * k for v in c)


def lerp(a, b, t):
    return tuple(x + (y - x) * t for x, y in zip(a, b))


# ---------------------------------------------------------------- noise and bark height, for real relief
def noise2(x, y, seed=0):
    i, j = np.floor(x).astype(np.int64), np.floor(y).astype(np.int64)
    f, g = x - i, y - j
    f, g = f * f * (3 - 2 * f), g * g * (3 - 2 * g)

    def r(a, b):
        h = ((i + a) * 374761393 + (j + b) * 668265263 + seed * 1274126177) & 0xFFFFFFFF
        h = ((h ^ (h >> 13)) * 1274126177) & 0xFFFFFFFF
        return ((h ^ (h >> 16)) & 0xFFFF) / 65535.0
    return (r(0, 0) * (1 - f) + r(1, 0) * f) * (1 - g) + (r(0, 1) * (1 - f) + r(1, 1) * f) * g


def picture(name, kind):
    path = LIB / "tex" / name / f"{kind}.jpg"
    if not path.exists():
        return None
    img = bpy.data.images.load(str(path), check_existing=True)
    if kind != "Diffuse":
        img.colorspace_settings.name = "Non-Color"
    return img


def heights(name):
    img = picture(name, "Displacement")
    w, h = img.size
    a = np.empty(w * h * 4, np.float32)
    img.pixels.foreach_get(a)
    return a.reshape(h, w, 4)[::2, ::2, 0]


RELIEF = {}


def relief(name, u, v):
    if name not in RELIEF:
        RELIEF[name] = heights(name)
    a = RELIEF[name]
    return a[(v * a.shape[0]).astype(int) % a.shape[0], (u * a.shape[1]).astype(int) % a.shape[1]]


# ---------------------------------------------------------------- materials
class Nodes:
    def __init__(self, mat):
        self.t = mat.node_tree
        self.t.nodes.clear()

    def new(self, kind, **props):
        n = self.t.nodes.new(kind)
        for k, v in props.items():
            setattr(n, k, v)
        return n

    def put(self, sock, v):
        if isinstance(v, bpy.types.NodeSocket):
            self.t.links.new(v, sock)
        else:
            sock.default_value = v

    def m(self, op, a, b=0.0, clamp=False):
        n = self.new("ShaderNodeMath", operation=op, use_clamp=clamp)
        self.put(n.inputs[0], a)
        self.put(n.inputs[1], b)
        return n.outputs[0]

    def mix(self, f, a, b, how="MIX"):
        n = self.new("ShaderNodeMix", data_type="RGBA", blend_type=how)
        self.put(n.inputs[0], f)
        self.put(n.inputs[6], a if isinstance(a, bpy.types.NodeSocket) else (*a, 1))
        self.put(n.inputs[7], b if isinstance(b, bpy.types.NodeSocket) else (*b, 1))
        return n.outputs[2]

    def noise(self, vec, scale, detail=5, rough=0.6):
        n = self.new("ShaderNodeTexNoise")
        self.put(n.inputs["Vector"], vec)
        n.inputs["Scale"].default_value, n.inputs["Detail"].default_value, n.inputs["Roughness"].default_value = scale, detail, rough
        return n.outputs[0]


def material(name, build):
    if name in bpy.data.materials:
        return bpy.data.materials[name]
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    n = Nodes(mat)
    out = n.new("ShaderNodeOutputMaterial")
    n.put(out.inputs[0], build(n))
    return mat


def scanned(asset, tile=1.0, gain=1.0, cool="#b9cdd0", sat=0.45, moss=0.0, deep=0.02, glow=None):
    """A scan, cooled to the moonlight, with moss on what faces up."""
    def build(n):
        uv = n.new("ShaderNodeTexCoord").outputs["UV"]
        mp = n.new("ShaderNodeMapping")
        mp.inputs["Scale"].default_value = (1 / tile,) * 3
        n.put(mp.inputs[0], uv)
        img = lambda kind: n.new("ShaderNodeTexImage", image=picture(asset, kind))
        d, r, h, nm = img("Diffuse"), img("Rough"), img("Displacement"), img("nor_gl")
        for q in (d, r, h, nm):
            n.put(q.inputs[0], mp.outputs[0])
        hsv = n.new("ShaderNodeHueSaturation")
        hsv.inputs["Saturation"].default_value, hsv.inputs["Value"].default_value = sat, gain
        n.put(hsv.inputs["Color"], d.outputs[0])
        c = n.mix(1.0, hsv.outputs[0], rgb(cool), "MULTIPLY")
        # Cracks go dark, ridges catch the light.
        c = n.mix(n.m("MULTIPLY", n.m("SUBTRACT", 0.52, h.outputs[0]), 2.4, True), c, rgb("#05090b"))
        geo = n.new("ShaderNodeNewGeometry")
        edge = n.m("MULTIPLY", n.m("SUBTRACT", geo.outputs["Pointiness"], 0.52), 9.0, True)
        c = n.mix(n.m("MULTIPLY", edge, 0.35), c, rgb("#d5e4e0"))
        rough = r.outputs[0]
        if moss:
            z = n.new("ShaderNodeSeparateXYZ")
            n.put(z.inputs[0], geo.outputs["Normal"])
            rag = n.m("SUBTRACT", n.noise(geo.outputs["Position"], 5.5, 8, 0.7), 0.5)
            f = n.m("MULTIPLY", n.m("SUBTRACT", n.m("ADD", z.outputs[2], n.m("MULTIPLY", rag, 1.5)), 1.0 - moss), 3.5, True)
            fine = n.noise(geo.outputs["Position"], 70, 4, 0.7)
            c = n.mix(n.m("MULTIPLY", f, 0.9), c, n.mix(fine, rgb("#0a1b18"), rgb("#4c7a68")))
            rough = n.m("ADD", rough, n.m("MULTIPLY", f, 0.3), True)
        p = n.new("ShaderNodeBsdfPrincipled")
        n.put(p.inputs["Base Color"], c)
        n.put(p.inputs["Roughness"], rough)
        p.inputs["Specular IOR Level"].default_value = 0.35
        nn = n.new("ShaderNodeNormalMap")
        nn.inputs["Strength"].default_value = 1.2
        n.put(nn.inputs["Color"], nm.outputs[0])
        b = n.new("ShaderNodeBump")
        b.inputs["Strength"].default_value, b.inputs["Distance"].default_value = 0.8, deep
        n.put(b.inputs["Height"], h.outputs[0])
        n.put(b.inputs["Normal"], nn.outputs[0])
        n.put(p.inputs["Normal"], b.outputs[0])
        return p.outputs[0]
    return build


def petal(tint, pale):
    def build(n):
        r = n.new("ShaderNodeTexCoord").outputs["UV"]
        x = n.new("ShaderNodeSeparateXYZ")
        n.put(x.inputs[0], r)
        rnd = n.new("ShaderNodeObjectInfo").outputs["Random"]
        base = n.mix(rnd, lerp(rgb(tint), rgb("#2c6f80"), 0.42), lerp(rgb(tint), (0.92, 0.97, 1), 0.30 + pale))
        c = n.mix(n.m("MULTIPLY", x.outputs[0], 3.6, True), rgb("#e8cf94"), base)
        c = n.mix(n.m("MULTIPLY", n.m("SUBTRACT", x.outputs[0], 0.72), 1.6, True), c, n.mix(0.55, c, (1, 1, 1)))
        d, t, a = n.new("ShaderNodeBsdfPrincipled"), n.new("ShaderNodeBsdfTranslucent"), n.new("ShaderNodeMixShader")
        d.inputs["Roughness"].default_value = 0.55
        n.put(d.inputs["Base Color"], c)
        n.put(t.inputs[0], c)
        a.inputs[0].default_value = 0.42
        n.put(a.inputs[1], d.outputs[0])
        n.put(a.inputs[2], t.outputs[0])
        return a.outputs[0]
    return build


# ---------------------------------------------------------------- meshes
def mesh(name, v, faces, mat, uv=None, smooth=True):
    me = bpy.data.meshes.new(name)
    v, faces = np.asarray(v, np.float32), np.asarray(faces, np.int32)
    me.vertices.add(len(v))
    me.vertices.foreach_set("co", v.ravel())
    k = faces.shape[1]
    me.loops.add(faces.size)
    me.loops.foreach_set("vertex_index", faces.ravel())
    me.polygons.add(len(faces))
    me.polygons.foreach_set("loop_start", np.arange(0, faces.size, k, dtype=np.int32))
    me.polygons.foreach_set("use_smooth", np.full(len(faces), smooth))
    if uv is not None:
        me.uv_layers.new(name="UVMap").data.foreach_set("uv", np.asarray(uv, np.float32)[faces.ravel()].ravel())
    me.update(calc_edges=True)
    if mat:
        me.materials.append(mat)
    o = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(o)
    return o


def walked(p, gap):
    p = np.asarray(p, float)
    seg = np.r_[0, np.cumsum(np.linalg.norm(np.diff(p, axis=0), axis=1))]
    n = max(6, int(seg[-1] / gap))
    s = np.linspace(0, seg[-1], n)
    q = np.stack([np.interp(s, seg, p[:, i]) for i in range(3)], 1)
    for _ in range(3):          # round off the corners of the polyline
        q[1:-1] = (q[:-2] + 2 * q[1:-1] + q[2:]) / 4
    return q, s


def frames(p):
    t = np.gradient(p, axis=0)
    t /= np.linalg.norm(t, axis=1, keepdims=True) + 1e-9
    a = np.zeros_like(p)
    ref = np.array([0, -1.0, 0]) if abs(t[0][1]) < 0.9 else np.array([1.0, 0, 0])
    a[0] = ref - t[0] * ref.dot(t[0])
    a[0] /= np.linalg.norm(a[0])
    for i in range(1, len(p)):
        q = a[i - 1] - t[i] * a[i - 1].dot(t[i])
        a[i] = q / (np.linalg.norm(q) + 1e-9)
    return a, np.cross(t, a)


def tube(path, radius, mat, seed, tile=0.55, bark="japanese_camphor_bark", rough=0.16, raise_=0.20):
    """One strand of wood: an uneven tube with the relief of its bark."""
    p, s = walked(path, 0.013)
    n, seg = len(p), int(np.clip(radius(0.0) * 260, 14, 84))
    r = np.array([max(0.004, radius(i / (n - 1))) for i in range(n)])
    a, b = frames(p)
    th = np.linspace(0, TAU, seg + 1)
    T, L = np.meshgrid(th, s)
    turns = max(1, round(TAU * r.mean() / tile))
    u, v = T / TAU * turns, L / tile + seed * 0.37
    lump = noise2(np.cos(T) * 1.4 + seed * 3.1, L * 3.2 + np.sin(T) * 1.4, seed) - 0.5
    knots = np.clip(noise2(np.cos(T) + seed, L * 1.3 + np.sin(T), seed + 5) - 0.68, 0, 1) * 1.9
    R = r[:, None] * (1 + rough * 2 * lump + knots * 0.6 + (relief(bark, u % 1, v % 1) - 0.5) * raise_ * 2)
    pos = p[:, None, :] + a[:, None, :] * (np.cos(T) * R)[..., None] + b[:, None, :] * (np.sin(T) * R)[..., None]
    w = seg + 1
    i = (np.arange(n - 1)[:, None] * w + np.arange(seg)[None, :]).ravel()
    return mesh("wood", pos.reshape(-1, 3), np.stack([i, i + 1, i + w + 1, i + w], 1), mat, np.stack([u * tile, v * tile], -1).reshape(-1, 2))


def eased(t):
    return t * t * (3 - 2 * t)


def bough(path, w0, w1, mats, rng, strands, turns=None):
    """Several strands wound round each other over a core."""
    p, s = walked(path, 0.02)
    n, long_ = len(p), s[-1]
    a, b = frames(p)
    wide = lambda t: (w0 + (w1 - w0) * t ** 0.75) / 2
    if strands < 2:
        tube(path, lambda t: wide(t) * 0.92, mats["bark"], int(rng.integers(1, 9999)))
        # A thin runner climbs round it.
        ph, k = rng.random() * TAU, long_ / 0.42
        q = [p[i] + (a[i] * math.cos(ph + TAU * k * i / n) + b[i] * math.sin(ph + TAU * k * i / n)) * wide(i / n) * 1.02 for i in range(n)]
        tube(q, lambda t: max(0.007, wide(t) * 0.24) * (1 - 0.5 * t), mats["bark"], int(rng.integers(1, 9999)))
        return
    turns = turns if turns is not None else long_ / (w0 * 5.5)
    for j in range(strands):
        ph, wob = j / strands * TAU + rng.random() * 0.5, rng.random() * TAU
        fat = 0.40 + 0.22 * rng.random()
        q = []
        for i in range(n):
            t = i / (n - 1)
            ang = ph + TAU * turns * t + math.sin(t * 4 + wob) * 0.35
            off = wide(t) * (0.62 + 0.10 * math.sin(t * 7 + wob)) * min(1, 0.35 + t * 4)
            q.append(p[i] + (a[i] * math.cos(ang) + b[i] * math.sin(ang)) * off)
        tube(q, lambda t, f=fat: wide(t) * f * (1.05 - 0.1 * t), mats["bark"], int(rng.integers(1, 9999)))
    tube(p, lambda t: wide(t) * 0.42, mats["bark"], 3, rough=0.1)


def flower(name, mat, cup):
    v, f, uv = [], [], []
    for k in range(5):
        a0 = k * TAU / 5
        rows = 5
        for i in range(rows):
            t = i / (rows - 1)
            half = 0.46 * math.sin(math.pi * min(1, 0.1 + t * 0.82)) ** 0.8 * (1 if t < 1 else 0.72)
            for j in (-1, 0, 1):
                x, y = 0.06 + t * (0.94 - (0.09 if j == 0 and t == 1 else 0)), j * half
                z = cup * t * t + 0.10 * abs(j) * math.sin(t * 3.1) - (0.05 if j == 0 else 0)
                v.append((x * math.cos(a0) - y * math.sin(a0), x * math.sin(a0) + y * math.cos(a0), z))
                uv.append((t, 0.5 + j * 0.5))
        o = k * rows * 3
        for i in range(rows - 1):
            for j in range(2):
                q = o + i * 3 + j
                f.append((q, q + 3, q + 4, q + 1))
    o = mesh(name, v, f, mat, uv)
    o.hide_render = True
    return o.data


def leaf(name, mat):
    v = [(0, 0, 0), (0.35, 0.2, 0.05), (0.35, 0, 0), (0.35, -0.2, 0.05), (1, 0, -0.08)]
    o = mesh(name, v, [(0, 2, 1, 1), (0, 3, 2, 2)][:0] or [(0, 2, 4, 1), (0, 3, 4, 2)], mat, [(0, 0.5), (0.4, 1), (0.4, 0.5), (0.4, 0), (1, 0.5)])
    o.hide_render = True
    return o.data


def put(data, at, scale, euler):
    o = bpy.data.objects.new(data.name, data)
    o.location, o.scale, o.rotation_euler = at, (scale,) * 3, euler
    bpy.context.scene.collection.objects.link(o)
    return o


def bring(asset, pick=None):
    with bpy.data.libraries.load(str(LIB / asset / f"{asset}.blend")) as (src, dst):
        dst.objects = [n for n in src.objects if "geometry_nodes" not in n and (not pick or any(k in n for k in pick))]
    got = [o for o in dst.objects if o and o.type == "MESH"]
    for m in {s.material for o in got for s in o.material_slots if s.material}:
        for q in m.node_tree.nodes:
            if q.type == "TEX_IMAGE" and q.image:
                file = Path(bpy.path.abspath(q.image.filepath, library=q.image.library))
                if not file.exists():
                    q.image.filepath = str(LIB / asset / "textures" / file.name)
                if "diff" in file.name.lower():     # cooled to the night
                    t = m.node_tree
                    outs = [l.to_socket for l in q.outputs["Color"].links]
                    h = t.nodes.new("ShaderNodeHueSaturation")
                    h.inputs["Hue"].default_value, h.inputs["Saturation"].default_value, h.inputs["Value"].default_value = 0.56, 0.7, 0.85
                    t.links.new(q.outputs["Color"], h.inputs["Color"])
                    for s in outs:
                        t.links.new(h.outputs[0], s)
    return got


# ---------------------------------------------------------------- one tree
def start(plan):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    s = bpy.context.scene
    s.render.engine = "CYCLES"
    prefs = bpy.context.preferences.addons["cycles"].preferences
    prefs.compute_device_type = "OPTIX"
    prefs.get_devices()
    for d in prefs.devices:
        d.use = d.type != "CPU"
    s.cycles.device, s.cycles.samples, s.cycles.use_denoising = "GPU", args.samples, True
    s.cycles.denoiser = "OPENIMAGEDENOISE"
    s.cycles.max_bounces, s.cycles.transparent_max_bounces = 5, 8
    s.render.film_transparent = True
    s.render.image_settings.file_format, s.render.image_settings.color_mode = "PNG", "RGBA"
    s.view_settings.view_transform, s.view_settings.look = "AgX", "AgX - Medium High Contrast"
    s.view_settings.exposure = 0.35
    w, h = plan["w"] + plan["margin"] * 2, plan["h"] + plan["margin"] * 2
    s.render.resolution_x, s.render.resolution_y = round(w * args.scale), round(h * args.scale)
    cam = bpy.data.objects.new("cam", bpy.data.cameras.new("cam"))
    cam.data.type, cam.data.ortho_scale = "ORTHO", max(w, h) * U
    cam.location, cam.rotation_euler = (0, -30, -plan["h"] / 2 * U), (math.pi / 2, 0, 0)
    cam.data.clip_end = 100
    s.collection.objects.link(cam)
    s.camera = cam
    world = bpy.data.worlds.new("w")
    s.world = world
    world.use_nodes = True
    world.node_tree.nodes["Background"].inputs[0].default_value = (0.030, 0.075, 0.098, 1)
    world.node_tree.nodes["Background"].inputs[1].default_value = 0.9
    for direction, power, colour, soft in [((-0.50, 0.62, -0.60), 4.4, "#dcecf5", 0.09), ((0.80, -0.55, -0.12), 2.6, "#5fd0d6", 0.2), ((-0.1, 0.9, 0.35), 0.35, "#ffcf96", 0.5)]:
        d = bpy.data.lights.new("sun", "SUN")
        d.energy, d.color, d.angle = power, rgb(colour), soft
        o = bpy.data.objects.new("sun", d)
        o.rotation_euler = Vector(direction).to_track_quat("-Z", "Y").to_euler()
        s.collection.objects.link(o)


def lamp(at, tint, power, size):
    d = bpy.data.lights.new("lamp", "POINT")
    d.energy, d.color, d.shadow_soft_size = power, rgb(tint), size
    o = bpy.data.objects.new("lamp", d)
    o.location = at
    bpy.context.scene.collection.objects.link(o)


def grow(plan):
    start(plan)
    rng = np.random.default_rng(sum(map(ord, plan["name"])))
    vine, tint, w, k = plan["kind"] == "vine", plan["tint"], plan["w"], 0.62 if plan["kind"] == "vine" else 1.0
    at = lambda x, y, d=0.0: np.array([(x - w / 2) * U, d, -y * U])
    stone = 18 * 1.16 if vine else STONE
    size = {q["id"]: (18 * 1.75 if vine else HUB) if q["hub"] else stone for q in plan["spots"]}
    mats = {"bark": material("bark", scanned("japanese_camphor_bark", 1.0, 1.2, "#bccdd0", 0.5, moss=0.40))}

    # What the picture must leave free: the stones and, on trees, the names under them.
    plates = []
    for q in plan["spots"]:
        if vine:
            plates.append((q["x"] + size[q["id"]] * 1.1, q["y"] - 17, q["x"] + 400, q["y"] + 17))
        elif not q["hub"]:
            wide = min(len(q["name"]) * 9.4 + 18, 150)
            two = len(q["name"]) * 9.4 + 18 > 150
            plates.append((q["x"] - wide / 2, q["y"] + STONE * 1.28, q["x"] + wide / 2, q["y"] + STONE * 1.28 + (50 if two else 30)))

    def free(x, y, m=5):
        return all((x - q["x"]) ** 2 + (y - q["y"]) ** 2 > (size[q["id"]] * 1.06 + m) ** 2 for q in plan["spots"]) and all(not (a - m < x < c + m and b - m < y < d + m) for a, b, c, d in plates)

    # The stones and plates themselves stay out of the picture, but not out of the light.
    ghosts = []
    for q in plan["spots"]:
        r = size[q["id"]] * U
        ring = [(math.cos(a) * f * r * (0.6 if q["hub"] else 1), 0, math.sin(a) * f * r * (0.6 if q["hub"] else 1)) for a in np.linspace(0, TAU, 48, endpoint=False) for f in (0.0, 1.12)]
        o = mesh("ghost", ring, [(i * 2, i * 2 + 1, (i * 2 + 3) % 96, (i * 2 + 2) % 96) for i in range(48)], None)
        o.location = at(q["x"], q["y"], -0.42 * k)
        ghosts.append(o)
    if not vine:
        for a, b, c, d in plates:
            o = mesh("ghost", [at(a, b, -0.36), at(c, b, -0.36), at(c, d, -0.36), at(a, d, -0.36)], [(0, 1, 2, 3)], None)
            ghosts.append(o)
    for o in ghosts:
        o.visible_camera = o.visible_glossy = o.visible_diffuse = o.visible_transmission = False

    width = lambda n: (6.5 + n * 5.2) * U * (0.5 if vine else 1.0)
    ends, along = [], []
    for b in plan["branches"]:
        sway, n = (rng.random() - 0.5) * 0.5 * k, len(b["pts"])
        path = [at(x, y, math.sin(i / (n - 1) * math.pi) * sway + (0.04 if vine else 0.0)) for i, (x, y) in enumerate(b["pts"])]
        bough(path, width(b["under"]) * 1.1, width(0.35) if b["leaf"] else width(b["under"] - 1), mats, rng, 1 if b["under"] == 1 else int(np.clip(b["under"] + 1, 3, 6)))
        along.append((b, path))
        if b["leaf"]:
            ends.append(b["pts"][-1])

    clouds = []             # (x, y, depth, how wide, how high)

    def twig(x, y, d, angle, long_, thick, deep=0):
        """A fine branching twig that carries blossom at its tips."""
        pts, a = [at(x, y, d)], angle
        px, py, pd = x, y, d
        for _ in range(7):
            a += (rng.random() - 0.5) * 0.42
            px, py, pd = px + math.sin(a) * long_ / 7, py - math.cos(a) * long_ / 7, pd + (rng.random() - 0.5) * 0.09
            pts.append(at(px, py, pd))
        if not free(px, py, 2):
            return
        tube(pts, lambda t: max(0.006, thick * U * (1 - 0.75 * t)), mats["bark"], int(rng.integers(1, 9999)), rough=0.1)
        clouds.append((px, py, pd, long_ * 0.34, long_ * 0.27))
        if deep:
            for side in (-1, 1):
                j = 3 + int(rng.integers(0, 3))
                q = pts[j]
                twig(q[0] / U + w / 2, -q[2] / U, q[1], angle + side * (0.5 + rng.random() * 0.45), long_ * 0.55, thick * 0.55, deep - 1)

    if vine:
        for b, path in along:
            for _ in range(5 if b["under"] > 1 else 3):
                q = b["pts"][int(len(b["pts"]) * (0.1 + 0.8 * rng.random()))]
                twig(q[0], q[1], -0.05, (-1 if rng.random() < 0.7 else 1) * (0.7 + rng.random()), 13 + rng.random() * 11, 1.8)
    else:
        for x, y in ends:   # every stone at a tip has a crown of blossom behind it
            for a in np.linspace(-1.5, 1.5, 6):
                twig(x + math.sin(a) * 10, y - math.cos(a) * 10, 0.16 + rng.random() * 0.25, a + (rng.random() - 0.5) * 0.5, STONE * (1.35 + rng.random() * 1.15), 2.6, 1)
            for _ in range(34):
                a, q = (rng.random() + rng.random() - 1) * 1.95, 1.05 + rng.random() ** 0.8 * 1.15
                clouds.append((x + math.sin(a) * STONE * q * 1.12, y - math.cos(a) * STONE * q, 0.05 + rng.random() * 0.55, STONE * (0.36 + rng.random() * 0.22), STONE * (0.26 + rng.random() * 0.18)))
        for b, path in along:
            for _ in range(5 if b["under"] < 3 else 7):
                i = int(len(b["pts"]) * (0.18 + 0.7 * rng.random()))
                q, e = b["pts"][i], b["pts"][min(len(b["pts"]) - 1, i + 1)]
                run = math.atan2(e[0] - q[0], -(e[1] - q[1]))
                if free(q[0], q[1], 0):
                    twig(q[0], q[1], (rng.random() - 0.5) * 0.3, run + (1 if rng.random() < 0.5 else -1) * (0.55 + rng.random() * 0.6), 26 + rng.random() * 30, 3.0, 1)

    # Blossom: whole flowers with bent petals, facing every way but mostly outward and up.
    blooms = [flower(f"flower{i}", material(f"petal{i}", petal(tint, 0.18 * i)), cup) for i, cup in enumerate((0.18, 0.42, 0.75))]
    leaves_ = leaf("leaf", material("leaf", petal("#2c6a5c", -0.3)))
    per = (11 if vine else 17)
    for x, y, d, rx, ry in clouds:
        for _ in range(per):
            a, q = rng.random() * TAU, math.sqrt(rng.random())
            px, py, pd = x + math.cos(a) * q * rx, y + math.sin(a) * q * ry, d + (rng.random() - 0.62) * rx * U * 1.3
            if not free(px, py, 4):
                continue
            size_ = (0.030 + rng.random() * 0.034) * (0.72 if vine else 1.0)
            put(blooms[int(rng.integers(0, 3))], at(px, py, pd), size_, (math.pi / 2 + (rng.random() - 0.35) * 1.5, (rng.random() - 0.5) * 1.6, rng.random() * TAU))
        for _ in range(per // 2):
            a, q = rng.random() * TAU, rng.random() ** 0.4 * 1.15
            px, py = x + math.cos(a) * q * rx, y + math.sin(a) * q * ry
            if free(px, py, 5):
                put(leaves_, at(px, py, d + rng.random() * 0.12), 0.055 + rng.random() * 0.045, tuple(rng.random(3) * TAU))

    if not vine:
        hub = next(q for q in plan["spots"] if q["hub"])
        cx, foot = hub["x"], plan["foot"]
        H = HUB * U
        # The mound falls away from the tree on every side, most of all toward us.
        def ground(x, y):
            rho = np.sqrt((x / 1.35) ** 2 + (y * 1.0) ** 2)
            return -foot * U + 0.03 - 0.045 * rho - 0.055 * rho ** 2 + (noise2(x * 1.7 + 9, y * 1.7 + 4, 2) - 0.5) * 0.10 + (noise2(x * 6, y * 6, 3) - 0.5) * 0.035
        gx, gy = np.meshgrid(np.linspace(-5.2, 5.2, 900), np.linspace(-3.2, 2.0, 420))
        gz = ground(gx, gy)
        rel = relief("forrest_ground_01", (gx / 2.2) % 1, (gy / 2.2) % 1)
        n = gx.shape[1]
        i = (np.arange(gx.shape[0] - 1)[:, None] * n + np.arange(n - 1)[None, :]).ravel()
        mesh("mound", np.stack([gx.ravel(), gy.ravel(), (gz + (rel - 0.5) * 0.09).ravel()], 1), np.stack([i, i + 1, i + n + 1, i + n], 1), material("ground", scanned("forrest_ground_01", 2.2, 0.62, "#8fb0b4", 0.45, moss=0.22)), np.stack([gx.ravel(), gy.ravel()], 1))
        # Every strand of the trunk runs on as a root.
        many = 12
        base, rootway = at(cx, hub["y"]), []
        for j in range(many):
            ph = j / many * TAU + rng.random() * 0.25
            turn, reach, fat = 0.95 + rng.random() * 0.45, (2.8 + rng.random() * 2.6) * (0.75 + 0.5 * abs(math.sin(ph))), 0.17 + rng.random() * 0.12
            q, steps, drop = [], 46, base[2] + foot * U
            for i in range(steps):
                t = i / (steps - 1)
                if t < 0.42:            # down the trunk, winding
                    s_ = t / 0.42
                    a, rad = ph + turn * s_, H * (0.62 + 0.06 * math.sin(s_ * 5 + j * 2.4) + 0.08 * s_ ** 2 + 0.22 * s_ ** 6)
                    q.append((base[0] + math.sin(a) * rad, -math.cos(a) * rad * 0.9, base[2] + 0.30 * H - (drop + 0.10 * H) * s_ + 0.02))
                else:                   # and out over the ground
                    s_ = min(1.0, (t - 0.42) / 0.58)
                    a = ph + turn + math.sin(s_ * 5 + j) * 0.16 * s_
                    rad = H * 0.92 + reach * H * s_ ** 1.1
                    x, y = base[0] + math.sin(a) * rad, -math.cos(a) * rad * 0.9
                    lift = 0.42 * H * (1 - s_) ** 2.2 + 0.05 + 0.055 * math.sin(s_ * 9 + j * 2) * (1 - s_ * 0.6) - 0.10 * s_ ** 3
                    q.append((x, y, float(ground(np.array([x]), np.array([y]))[0]) + lift))
                    rootway.append((x, y, 0.10 + 0.16 * (1 - s_)))
            tube(q, lambda t, f=fat: H * f * (1.0 if t < 0.4 else max(0.0, 1 - (t - 0.4) / 0.6) ** 0.7 * 0.95 + 0.04), mats["bark"], int(rng.integers(1, 9999)), raise_=0.24)
        tube([base + np.array([0, 0, 0.2 * H]), at(cx, foot)], lambda t: H * 0.46, mats["bark"], 5, rough=0.1)
        # Grass, ferns and mossy stones, denser toward the tree.
        green = bring("grass_medium_01") + bring("grass_medium_02")
        ferns, stones = bring("fern_02"), bring("rock_moss_set_01")
        rootway = np.array(rootway)
        clear = lambda x, y: bool((np.hypot(rootway[:, 0] - x, rootway[:, 1] - y) > rootway[:, 2]).all())

        def scatter(kind, count, lo, hi, spread, sink=0.0):
            for _ in range(count):
                x, y = rng.normal() * spread, 0.3 - rng.random() ** 0.8 * 2.6
                if abs(x) > 4.6 or not clear(x, y):
                    continue
                o = kind[int(rng.integers(0, len(kind)))]
                c = bpy.data.objects.new("s", o.data)
                size_ = (lo + rng.random() * (hi - lo)) / max(o.dimensions.x, o.dimensions.y, o.dimensions.z, 1e-3)
                c.scale, c.rotation_euler = (size_,) * 3, (0, 0, rng.random() * TAU)
                c.location = (x, y, float(ground(np.array([x]), np.array([y]))[0]) - sink * size_)
                bpy.context.scene.collection.objects.link(c)
        scatter(green, 3000, 0.10, 0.27, 2.3, 0.02)
        scatter(ferns, 46, 0.26, 0.52, 2.0)
        scatter(stones, 26, 0.12, 0.42, 2.1, 0.05)
        # Fallen petals.
        for _ in range(260):
            x, y = rng.normal() * 1.8, -abs(rng.normal()) * 0.9
            put(blooms[0], (x, y, float(ground(np.array([x]), np.array([y]))[0]) + 0.05), 0.028 + rng.random() * 0.02, tuple((rng.random(3) - 0.5) * 1.2))
        lamp(at(cx, hub["y"] + HUB * 0.4, -1.1), tint, 26, 0.35)
        lamp(at(cx - 170, foot - 6, -1.6), "#ffd9a0", 7, 0.2)
    for q in plan["spots"]:
        if not q["hub"]:
            lamp(at(q["x"], q["y"], -0.25), tint, 1.5 if not vine else 0.5, 0.2)
    s = bpy.context.scene
    s.render.filepath = str(OUT / f"{plan['name']}.png")
    bpy.ops.render.render(write_still=True)
    print("done", plan["name"], len(s.objects), "objects", flush=True)


for plan in json.loads(Path(args.plans).read_text()):
    if not args.only or plan["name"] in args.only.split(","):
        RELIEF.clear()
        grow(plan)

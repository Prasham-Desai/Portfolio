"""
Makes the models of the Lantern Garden: props from scripts/world.py, scanned rocks and a tree brought down to
game size, and two robed, animated figures dressed on a motion-captured skeleton.

    blender -b --factory-startup -P scripts/garden-models.py -- props <out.glb> --assets <folder>
    blender -b --factory-startup -P scripts/garden-models.py -- people <out.glb> --assets <folder> --body <Xbot.glb>
"""
import sys
from pathlib import Path

here = Path(__file__).resolve().parent
source = (here / "world.py").read_text(encoding="utf8")
exec(compile(source[:source.index("# ---------------------------------------------------------------- scenes")].replace("LOOKS[KIND]", "LOOKS[\"title\"]"), "world.py", "exec"))


def bare(keep=()):
    for o in list(scene.collection.objects):
        scene.collection.objects.unlink(o) if o in keep else bpy.data.objects.remove(o)


def slim(o, faces):
    """Fewer faces, same outline."""
    if o.name not in scene.collection.objects:
        link(o)
    bpy.context.view_layer.objects.active = o
    now = sum(len(p.vertices) - 2 for p in o.data.polygons)
    if now > faces:
        m = o.modifiers.new("slim", "DECIMATE")
        m.ratio = faces / now
        bpy.context.view_layer.update()
        me = bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get()))
        o.modifiers.clear()
        o.data = me
    return o


def paint(o, colour, ao=0.8, reach=0.6, floor=True):
    """Colour per corner: colour(material index, vertex) times how open the spot is to the sky."""
    me = o.data
    tree = BVHTree.FromPolygons([tuple(v.co) for v in me.vertices], [tuple(p.vertices) for p in me.polygons])
    rays = [Vector((math.cos(a) * math.sqrt(1 - z * z), math.sin(a) * math.sqrt(1 - z * z), z)) for i in range(28) for z, a in [((i + 0.5) / 28, i * 2.39996)]]
    open_ = []
    for v in me.vertices:
        n, hits = v.normal, 0.0
        turn = n.to_track_quat("Z", "Y")
        for r in rays:
            d = turn @ r
            at = v.co + n * 0.012
            if floor and d.z < 0 and at.z + d.z * reach < 0:
                hits += 0.8
            elif tree.ray_cast(at, d, reach)[0] is not None:
                hits += 1
        open_.append(1 - ao * hits / len(rays))
    layer = me.color_attributes.new("Color", "BYTE_COLOR", "CORNER")
    for p in me.polygons:
        for i in p.loop_indices:
            v = me.loops[i].vertex_index
            c = colour(p.material_index, v, i)
            layer.data[i].color = (*[min(1.0, q * open_[v]) for q in c[:3]], 1)
    return o


def plain(o, names):
    """Materials only carry a name here; the game gives them their look."""
    me = o.data
    for i, n in enumerate(names):
        m = bpy.data.materials.get(n) or bpy.data.materials.new(n)
        if i < len(me.materials):
            me.materials[i] = m
        else:
            me.materials.append(m)
    return o


def sampled(o, gain=1.0):
    """Colour looked up in the scan's own photograph."""
    me, uv = o.data, o.data.uv_layers.active.data
    images = []
    for m in me.materials:
        im = next((q.image for q in m.node_tree.nodes if q.type == "TEX_IMAGE" and q.image and "diff" in q.image.filepath.lower()), None)
        im.scale(512, 512)
        px = np.empty(512 * 512 * 4, dtype=np.float32)
        im.pixels.foreach_get(px)
        images.append(px.reshape(512, 512, 4))
    def at(slot, v, i):
        u, w = uv[i].uv
        c = images[slot][int(w * 512) % 512, int(u * 512) % 512, :3]
        c = np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)
        grey = float(c @ (0.3, 0.6, 0.1))
        return [(q * 0.45 + grey * 0.55) * gain for q in c]
    return at


def write(out, **more):
    for o in scene.collection.objects:
        o.select_set(True)
    bpy.ops.export_scene.gltf(filepath=out, export_format="GLB", export_yup=True, export_apply=False, export_texcoords=False, export_cameras=False, export_lights=False, **more)
    print("WROTE", out, Path(out).stat().st_size // 1024, "KB")


# ---------------------------------------------------------------- props
def flowering_tree(mat):
    """An old garden cherry: a leaning trunk, limbs that dip and rise, and the places where blossom sits."""
    k, tips, r = Kit(), [], np.random.default_rng(11)

    def limb(at, d, length, thick, depth):
        pts, rad, p, d = [at], [thick], Vector(at), Vector(d).normalized()
        n = 7 if depth < 2 else 5
        for i in range(1, n + 1):
            t = i / n
            d = (d + Vector((r.normal(0, 0.16), r.normal(0, 0.16), r.normal(0.02, 0.12) + (0.06 if depth else 0.0)))).normalized()
            p = p + d * (length / n)
            pts.append(tuple(p))
            rad.append(thick * (1 - 0.62 * t))
        k.tube(pts, rad, 0, 9 if depth < 1 else 6 if depth < 2 else 4)
        if depth >= 2:
            for q in pts[1:]:
                for _ in range(5 if depth == 3 else 3):
                    tips.append(tuple(Vector(q) + Vector(r.normal(0, 0.075, 3))))
        if depth < 3:
            kids = (5, 4, 3)[depth]
            for j in range(kids):
                i = n if j == 0 else int(r.integers(2 if depth else 4, n + 1))
                turn = j * 2 * math.pi / kids + r.uniform(-0.5, 0.5)
                out = d.orthogonal().normalized()
                out.rotate(Matrix.Rotation(turn, 3, d))
                go = (d * (0.55 if depth else 0.35) + out * (0.95 if depth else 1.1) + Vector((0, 0, 0.12))).normalized()
                back = Vector(pts[i]) - go * rad[i] * 0.4
                limb(tuple(back), go, length * (0.82, 0.62, 0.6)[depth] * r.uniform(0.85, 1.12), rad[i] * (0.86 if j == 0 else 0.68), depth + 1)

    k.loft([(0.27, -0.06), (0.2, 0.06), (0.155, 0.2)], 0, 0, 14, rough=0.3)
    limb((0, 0, 0.1), (0.22, 0.05, 1), 1.05, 0.155, 0)
    o = k.make("tree", mat, sharp=60)
    return o, tips


def moon_gate(mat):
    """The way out: a round opening in a wall, ringed with cut stones, on a low step."""
    k, r, cz, wide, high, d = Kit(), 0.98, 1.1, 1.5, 2.42, 0.3
    n = 96
    v, f = [], []
    for y in (-d, d):
        for i in range(n):
            a = i / n * 2 * math.pi
            c, s = math.cos(a), math.sin(a)
            v.append((c * (r + 0.1), y, cz + s * (r + 0.1)))
        for i in range(n):
            a = i / n * 2 * math.pi
            c, s = math.cos(a), math.sin(a)
            q = min(wide / abs(c) if abs(c) > 1e-6 else 9e9, ((high - cz) / s if s > 0 else (cz + 0.02) / -s) if abs(s) > 1e-6 else 9e9)
            v.append((c * q, y, cz + s * q))
    for i in range(n):
        j = (i + 1) % n
        f += [(i, j, n + j, n + i), (2 * n + i, 3 * n + i, 3 * n + j, 2 * n + j), (n + i, n + j, 3 * n + j, 3 * n + i), (i, 2 * n + i, 2 * n + j, j)]
    k.add(v, f, 1)
    m = 24
    for i in range(m):
        a = (i + 0.5) / m * 2 * math.pi
        k.box((math.cos(a) * (r + 0.15), 0, cz + math.sin(a) * (r + 0.15)), (0.31, 2 * d + 0.17 + 0.03 * (i % 2), 2 * math.pi * (r + 0.15) / m * 0.985), 0, 0, (0, -a), 0.026)
    k.box((0, -0.02, 0.05), (2.5, 1.06, 0.1), 0, edge=0.025).box((0, -0.05, 0.02), (3.0, 1.4, 0.08), 0, edge=0.025)
    k.box((0, 0, high - 0.02), (3.02, 2 * d + 0.1, 0.09), 0, edge=0.015)
    o = k.make("moon-gate", mat, mat)
    bm = bmesh.new()
    bm.from_mesh(o.data)
    slab = [q for q in bm.faces if q.material_index == 1]
    top = max(slab, key=lambda q: q.calc_center_median().z)
    if top.normal.z < 0:
        bmesh.ops.reverse_faces(bm, faces=slab)
    bm.to_mesh(o.data)
    bm.free()
    return o


def props(out):
    stone_ = material("game-stone", lambda n: n.new("ShaderNodeBsdfDiffuse").outputs[0])
    made = []
    lantern = plain(slim(stone_lantern(stone_, stone_), 7000), ["stone", "glow"])
    made.append(paint(lantern, lambda s, v, i: (1, 1, 1), 0.9, 0.5))
    arch = plain(slim(gate(stone_, stone_, stone_, stone_), 26000), ["wood", "stone", "glow", "cord"])
    made.append(paint(arch, lambda s, v, i: (1, 1, 1), 0.8, 0.5))
    kinds = bring("rock_moss_set_01") + bring("rock_moss_set_02")
    kinds.sort(key=lambda o: -max(o.dimensions))
    for i, o in enumerate(kinds[:4]):
        o = o.copy()
        o.data = o.data.copy()
        o.name = f"rock{i}"
        look = sampled(slim(o, 900), 2.6)
        size = max(o.data.vertices, key=lambda v: v.co.xy.length).co.xy.length
        o.data.transform(Matrix.Scale(0.5 / size, 4))
        o.scale = (1, 1, 1)
        o.location = (0, 0, 0)
        paint(o, look, 0.75, 0.3)
        plain(o, ["scan"] * len(o.data.materials))
        made.append(o)
    wood_, tips = flowering_tree(stone_)
    made.append(plain(paint(wood_, lambda s, v, i: (1, 1, 1), 0.7, 0.4), ["bark"]))
    cloud = bpy.data.meshes.new("bloom")
    cloud.from_pydata(tips, [], [])
    made.append(bpy.data.objects.new("bloom", cloud))
    moon = plain(moon_gate(stone_), ["stone", "plaster"])
    made.append(paint(moon, lambda s, v, i: (1, 1, 1), 0.85, 0.5))
    bare(made)
    for o in made:
        o.location = (0, 0, 0)
        link(o)
        print("PROP", o.name, len(o.data.vertices), "vertices", [round(v, 2) for v in o.dimensions])
    write(out, export_vertex_color="ACTIVE", export_all_vertex_colors=True, use_mesh_vertices=True, export_animations=False)


# ---------------------------------------------------------------- people
def people(out):
    bpy.ops.import_scene.gltf(filepath=opt("--body", "Xbot.glb"))
    rig = next(o for o in bpy.data.objects if o.type == "ARMATURE")
    parts = [o for o in bpy.data.objects if o.type == "MESH" and o.parent is not None]
    inv = {o: o.matrix_world.copy() for o in parts}
    bone = lambda n: rig.matrix_world @ rig.data.bones[f"mixamorig:{n}"].head_local
    P = {n: bone(n) for n in ("Hips", "Spine", "Spine1", "Spine2", "Neck", "Head", "LeftArm", "LeftForeArm", "LeftHand", "RightArm", "RightForeArm", "RightHand", "LeftUpLeg", "LeftLeg", "LeftFoot", "RightUpLeg", "RightLeg", "RightFoot")}
    print("BONES", {k: [round(c, 3) for c in v] for k, v in P.items()})
    front = -1 if (rig.matrix_world @ rig.data.bones["mixamorig:LeftToeBase"].head_local).y < P["LeftFoot"].y else 1
    top = P["Head"].z

    class Cloth:
        """Tubes of cloth round the skeleton, each point following the bones it hangs from."""
        def __init__(self):
            self.v, self.f, self.c, self.w = [], [], [], []

        def rings(self, rows, colour, weigh, seg=28, close=(False, False)):
            """rows: centre, half width x, half depth y, optional axis pair."""
            base = len(self.v)
            for r, (at, a, b, u, w) in enumerate(rows):
                for i in range(seg):
                    t = i / seg * 2 * math.pi
                    p = Vector(at) + Vector(u) * math.cos(t) * a + Vector(w) * math.sin(t) * b
                    self.v.append(p)
                    self.c.append(colour(r / max(1, len(rows) - 1), t, p))
                    self.w.append(weigh(p))
            for r in range(len(rows) - 1):
                for i in range(seg):
                    j = (i + 1) % seg
                    self.f.append((base + r * seg + i, base + r * seg + j, base + (r + 1) * seg + j, base + (r + 1) * seg + i))
            if close[0]:
                self.f.append(tuple(base + i for i in range(seg))[::-1])
            if close[1]:
                self.f.append(tuple(base + (len(rows) - 1) * seg + i for i in range(seg)))
            return self

    X, Y, Z = (1, 0, 0), (0, 1, 0), (0, 0, 1)
    step = lambda a, b, v: min(1.0, max(0.0, (v - a) / (b - a)))
    hip, knee = P["LeftUpLeg"].z, P["LeftLeg"].z

    def skirt_weight(p):
        side, down = step(-0.09, 0.09, p.x), step(hip + 0.07, hip - 0.14, p.z)
        # Cloth behind the leg is pushed by the shin as it kicks back; cloth in front mostly hangs from the thigh.
        shin = (0.3 + 0.62 * step(0.06, -0.07, (p.y - P["Hips"].y) * front)) * step(knee + 0.08, knee - 0.2, p.z)
        w = {"Hips": 1 - down}
        for n, s in (("Left", side), ("Right", 1 - side)):
            w[f"{n}UpLeg"] = down * s * (1 - shin)
            w[f"{n}Leg"] = down * s * shin
        return w

    def torso_weight(p):
        names = ["Hips", "Spine", "Spine1", "Spine2"]
        zs = [P[n].z for n in names]
        for i in range(3):
            if p.z < zs[i + 1]:
                k = step(zs[i], zs[i + 1], p.z)
                return {names[i]: 1 - k, names[i + 1]: k}
        k = step(P["Neck"].z - 0.02, P["Neck"].z + 0.07, p.z)
        return {"Spine2": 1 - k, "Neck": k}

    def arm_weight(side):
        sh, el = P[f"{side}Arm"], P[f"{side}ForeArm"]
        def w(p):
            x = abs(p.x)
            a, k = step(abs(sh.x) - 0.05, abs(sh.x) + 0.04, x), step(abs(el.x) - 0.05, abs(el.x) + 0.05, x)
            return {"Spine2": 1 - a, f"{side}Arm": a * (1 - k), f"{side}ForeArm": a * k}
        return w

    def folds(base, deep, n=7, dark=0.45):
        def c(k, t, p):
            s = 0.5 + 0.5 * math.sin(t * n + p.z * 5) * (0.35 + 0.65 * k)
            return [b * (1 - dark * s) + d * dark * s for b, d in zip(base, deep)]
        return c

    def dress(name, robe, deep, trim, hem, spread, wide_sleeve, hood):
        k = Cloth()
        waist = hip + 0.13
        cx, cy = 0.0, P["Hips"].y
        # Skirt, with folds that open towards the hem.
        rows = []
        for i in range(13):
            t = i / 12
            z = waist + 0.02 - (waist + 0.02 - hem) * t
            rows.append(((cx, cy, z), 0.158 + spread * t ** 0.85, 0.125 + spread * 0.92 * t ** 0.85, X, Y))
        start = len(k.v)
        k.rings(rows, folds(robe, deep, 9, 0.6), skirt_weight, 44)
        for i in range(start, len(k.v)):
            r, t = (i - start) // 44, ((i - start) % 44) / 44 * 2 * math.pi
            d = 0.017 * (r / 12) * math.sin(t * 9)
            k.v[i] += Vector((math.cos(t) * d, math.sin(t) * d, 0))
        # The hem is the same cloth, a finger wider, following the same folds.
        start = len(k.v)
        k.rings([(rows[-1][0][:2] + (hem + h,), rows[-1][1] + w, rows[-1][2] + w, X, Y) for h, w in ((0.052, 0.0), (0.05, 0.007), (0.0, 0.009), (-0.006, 0.0))], lambda *_: trim, skirt_weight, 44)
        for i in range(start, len(k.v)):
            t = ((i - start) % 44) / 44 * 2 * math.pi
            d = 0.017 * math.sin(t * 9)
            k.v[i] += Vector((math.cos(t) * d, math.sin(t) * d, 0))
        # Coat, belt and collar.
        sy, cz = P["Spine2"].y, P["Neck"].z
        k.rings([((cx, cy, waist - 0.01), 0.162, 0.13, X, Y), ((cx, cy, waist + 0.12), 0.168, 0.134, X, Y), ((cx, sy, waist + 0.24), 0.186, 0.142, X, Y), ((cx, sy, cz - 0.13), 0.205, 0.138, X, Y), ((cx, sy, cz - 0.05), 0.172, 0.115, X, Y), ((cx, sy, cz + 0.01), 0.098, 0.088, X, Y), ((cx, sy, cz + 0.05), 0.07, 0.074, X, Y)],
                folds(robe, deep, 4, 0.35), torso_weight, 30)
        k.rings([((cx, cy, waist - 0.02), 0.171, 0.139, X, Y), ((cx, cy, waist - 0.012), 0.179, 0.147, X, Y), ((cx, cy, waist + 0.075), 0.179, 0.147, X, Y), ((cx, cy, waist + 0.083), 0.171, 0.139, X, Y)], lambda *_: trim, torso_weight, 30)
        # Two collar bands that cross on the chest.
        for s in (-1, 1):
            band = []
            for i in range(10):
                t = i / 9
                x, z = s * (0.082 - 0.165 * t), cz + 0.035 - (cz + 0.035 - waist - 0.07) * t
                depth = float(np.interp(z, [waist, waist + 0.24, cz - 0.13, cz - 0.05, cz + 0.01, cz + 0.05], [0.134, 0.142, 0.138, 0.115, 0.088, 0.076]))
                wide = float(np.interp(z, [waist, waist + 0.24, cz - 0.13, cz - 0.05, cz + 0.01, cz + 0.05], [0.165, 0.186, 0.205, 0.172, 0.098, 0.074]))
                y = sy + front * (depth * math.sqrt(max(0.05, 1 - (x / wide) ** 2)) + 0.006)
                band.append(((x, y, z), 0.022, 0.007, X, Y))
            k.rings(band, lambda *_: trim, torso_weight, 8, (True, True))
        # Sleeves, wide at the wrist.
        for side, s in (("Left", 1), ("Right", -1)):
            a, e, h = P[f"{side}Arm"], P[f"{side}ForeArm"], P[f"{side}Hand"]
            rows = []
            for i in range(11):
                t = i / 10
                q = a.lerp(e, t / 0.52) if t < 0.52 else e.lerp(h, (t - 0.52) / 0.48 * 0.93)
                start_x = Vector((s * 0.03, 0, 0)) * (1 - t)
                r = 0.078 + (wide_sleeve - 0.078) * t ** 1.5
                rows.append((q - start_x - Vector((0, 0, (r - 0.075) * 0.75)), r * 0.86, r, Y, Z))
            k.rings(rows, folds(robe, deep, 5, 0.5), arm_weight(side), 20)
            k.rings([(rows[-1][0] - Vector((s * 0.03, 0, 0)), rows[-1][1] + 0.004, rows[-1][2] + 0.004, Y, Z), (rows[-1][0] + Vector((s * 0.004, 0, 0)), rows[-1][1] + 0.004, rows[-1][2] + 0.004, Y, Z)], lambda *_: trim, arm_weight(side), 20)
        head = lambda p: {"Head": 1.0}
        hx = Vector((0, P["Head"].y, top + 0.085))
        if hood:
            # A deep hood: rings from the brow round to the back of the head, open at the face.
            rows = []
            for i in range(10):
                t = i / 9
                a = math.radians(-28 + 178 * t)
                ring_y = hx.y + front * math.cos(a) * 0.132
                r = 0.03 + 0.128 * math.sin(math.radians(38 + 142 * t)) if i else 0.128
                rows.append(((0, ring_y, hx.z + 0.012 - 0.03 * t), max(0.012, r), max(0.012, r * 1.14), X, Z))
            k.rings(rows, folds(robe, deep, 3, 0.35), head, 26, (False, True))
            k.rings([(rows[0][0], rows[0][1] + 0.005, rows[0][2] + 0.005, X, Z), ((0, rows[0][0][1] - front * 0.014, rows[0][0][2]), rows[0][1] + 0.006, rows[0][2] + 0.006, X, Z)], lambda *_: trim, head, 26)
            # Cowl, and a short cape over the shoulders.
            k.rings([((0, sy, cz + 0.1), 0.088, 0.092, X, Y), ((0, sy, cz + 0.045), 0.125, 0.12, X, Y), ((0, sy, cz - 0.02), 0.196, 0.15, X, Y), ((0, sy - front * 0.008, cz - 0.1), 0.25, 0.176, X, Y), ((0, sy - front * 0.012, cz - 0.2), 0.268, 0.2, X, Y)], folds(deep, robe, 6, 0.5), lambda p: {"Spine2": 1.0} if p.z < cz + 0.02 else {"Neck": 1.0}, 32)
        else:
            # A wide hat of woven straw, tied over a cloth.
            z = top + 0.155
            straw = lambda k_, t, p: [q * (0.72 + 0.28 * (0.5 + 0.5 * math.sin(t * 46)) * (0.6 + 0.4 * math.sin(k_ * 40))) for q in (0.80, 0.66, 0.42)]
            k.rings([((0, hx.y, z + 0.13), 0.008, 0.008, X, Y), ((0, hx.y, z + 0.118), 0.05, 0.05, X, Y), ((0, hx.y, z + 0.07), 0.16, 0.16, X, Y), ((0, hx.y, z + 0.012), 0.28, 0.28, X, Y), ((0, hx.y, z - 0.022), 0.345, 0.345, X, Y), ((0, hx.y, z - 0.034), 0.345, 0.345, X, Y), ((0, hx.y, z + 0.0), 0.27, 0.27, X, Y), ((0, hx.y, z + 0.05), 0.12, 0.12, X, Y)], straw, head, 40, (True, True))
            k.rings([((0, hx.y - front * 0.01, hx.z + 0.1), 0.05, 0.06, X, Y), ((0, hx.y - front * 0.006, hx.z + 0.07), 0.1, 0.112, X, Y), ((0, hx.y - front * 0.012, hx.z), 0.112, 0.122, X, Y), ((0, hx.y - front * 0.02, hx.z - 0.09), 0.1, 0.108, X, Y), ((0, sy, cz + 0.02), 0.092, 0.09, X, Y)], folds(deep, robe, 5, 0.4), lambda p: {"Head": step(cz, cz + 0.09, p.z), "Neck": 1 - step(cz, cz + 0.09, p.z)}, 22, (True, False))
        me = bpy.data.meshes.new(name)
        me.from_pydata([tuple(p) for p in k.v], [], k.f)
        me.polygons.foreach_set("use_smooth", [True] * len(k.f))
        o = bpy.data.objects.new(name, me)
        link(o)
        c = me.color_attributes.new("Color", "BYTE_COLOR", "POINT")
        for i, q in enumerate(k.c):
            c.data[i].color = (*q, 1)
        groups = {}
        for i, w in enumerate(k.w):
            for b, v in w.items():
                if v > 0.001:
                    groups.setdefault(b, o.vertex_groups.new(name=f"mixamorig:{b}") if b not in groups else groups[b]).add([i], v, "REPLACE")
        return o

    def flesh(name, skin):
        """Hands, feet and face from the captured body; the rest is under the robe."""
        out_ = []
        for src in parts:
            o = src.copy()
            o.data = src.data.copy()
            o.modifiers.clear()
            o.parent = None
            o.matrix_world = Matrix()
            o.data.transform(inv[src])
            link(o)
            bm = bmesh.new()
            bm.from_mesh(o.data)
            gone = [v for v in bm.verts if (v.co.z > hip - 0.12 and abs(v.co.x) < abs(P["LeftHand"].x) - 0.1 and v.co.z < P["Neck"].z + 0.03)]
            bmesh.ops.delete(bm, geom=gone, context="VERTS")
            bm.to_mesh(o.data)
            bm.free()
            slim(o, 2600 if len(o.data.vertices) > 6000 else 500)
            for a in list(o.data.color_attributes):
                o.data.color_attributes.remove(a)
            c = o.data.color_attributes.new("Color", "BYTE_COLOR", "POINT")
            for i, v in enumerate(o.data.vertices):
                boots = v.co.z < knee
                c.data[i].color = (*(skin[1] if boots else skin[0]), 1)
            o.data.materials.clear()
            out_.append(o)
        return out_

    looks = {
        "player": dict(robe=(0.055, 0.165, 0.2), deep=(0.014, 0.05, 0.068), trim=(0.62, 0.72, 0.66), hem=0.34, spread=0.125, wide_sleeve=0.115, hood=True),
        "warden": dict(robe=(0.13, 0.115, 0.235), deep=(0.036, 0.03, 0.078), trim=(0.56, 0.4, 0.17), hem=0.12, spread=0.15, wide_sleeve=0.15, hood=False),
    }
    made = []
    for name, look in looks.items():
        pieces = [dress(name, **look), *flesh(name, ((0.09, 0.075, 0.066), (0.018, 0.022, 0.026)))]
        for o in bpy.context.selected_objects:
            o.select_set(False)
        for o in pieces:
            o.select_set(True)
        bpy.context.view_layer.objects.active = pieces[0]
        bpy.ops.object.join()
        o = pieces[0]
        o.data.materials.clear()
        o.data.materials.append(bpy.data.materials.new(name))
        o.data.uv_layers.new() if not o.data.uv_layers else None
        m = o.modifiers.new("rig", "ARMATURE")
        m.object = rig
        o.data.transform(rig.matrix_world.inverted())
        o.parent = rig
        made.append(o)
        print("PERSON", name, len(o.data.vertices), "vertices")
    for o in list(bpy.data.objects):
        if o not in made and o is not rig:
            bpy.data.objects.remove(o)
    for a in list(bpy.data.actions):
        if not any(a.name.startswith(n) for n in ("idle", "run", "walk", "sneak_pose")):
            bpy.data.actions.remove(a)
    print("CLIPS", [a.name for a in bpy.data.actions])
    write(out, export_vertex_color="ACTIVE", export_all_vertex_colors=True, export_animation_mode="ACTIONS", export_skins=True, export_optimize_animation_size=True)


{"props": props, "people": people}[SCENE](OUT)

"""A traveller seen from behind: straw hat, wind-blown cape, staff with a lantern. Saved once, used by the scenes.
   blender -b --factory-startup -P scripts/traveller.py -- <human bundle.blend> <assets>/traveller.blend [preview.png]
   The body comes from Blender's own Human Base Meshes bundle (CC0)."""
import math, sys
import bpy, numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree
a = sys.argv[sys.argv.index("--") + 1:]
bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene
with bpy.data.libraries.load(a[0]) as (src, dst): dst.objects = ["GEO-body_male_realistic"]
body = dst.objects[0]; sc.collection.objects.link(body); body.parent = None
for m in list(body.modifiers): body.modifiers.remove(m)
body.matrix_world.identity()
v = np.empty(len(body.data.vertices) * 3, np.float32); body.data.vertices.foreach_get("co", v); v = v.reshape(-1, 3)
v -= [(v[:, 0].min() + v[:, 0].max()) / 2, np.median(v[:, 1]), v[:, 2].min()]; v *= 1.76 / v[:, 2].max()
print("BODY", v.min(0), v.max(0), len(v))
# arms down and a little forward; the right one stays out to hold the staff
for side in (-1, 1):
    pivot = np.array([side * 0.165, 0.0, 1.44]); arm = v[:, 0] * side > 0.155
    w = np.clip((v[:, 0] * side - 0.13) / 0.09, 0, 1) * (v[:, 2] > 0.7)
    hand = v[np.argmax(v[:, 0] * side)] - pivot
    now = math.atan2(hand[2], hand[0] * side); goal = math.radians(-76 if side < 0 else -58)
    t = (goal - now) * w; q = v - pivot
    c, s = np.cos(t), np.sin(t)
    x, z = q[:, 0] * side * c - q[:, 2] * s, q[:, 0] * side * s + q[:, 2] * c
    v[:, 0], v[:, 2] = np.where(w > 0, x * side + pivot[0], v[:, 0]), np.where(w > 0, z + pivot[2], v[:, 2])
body.data.vertices.foreach_set("co", v.ravel()); body.data.update()
import bmesh
bm = bmesh.new(); bm.from_mesh(body.data)
bmesh.ops.delete(bm, geom=[q for q in bm.verts if 0.11 < q.co.z < 0.98 and abs(q.co.x) < 0.30 and not (abs(q.co.x) > 0.21 and q.co.z > 0.62)], context="VERTS"); bm.to_mesh(body.data); bm.free()   # hidden by the trousers
def mat(name, colour, rough=0.85, weave=0.0, scale=300):
    m = bpy.data.materials.new(name); m.use_nodes = True; n = m.node_tree; p = n.nodes["Principled BSDF"]
    p.inputs["Base Color"].default_value = (*colour, 1); p.inputs["Roughness"].default_value = rough
    if weave:
        uv = n.nodes.new("ShaderNodeTexCoord"); no = n.nodes.new("ShaderNodeTexNoise"); no.inputs["Scale"].default_value = scale; no.inputs["Detail"].default_value = 6
        b = n.nodes.new("ShaderNodeBump"); b.inputs["Strength"].default_value = weave; b.inputs["Distance"].default_value = 0.004
        n.links.new(uv.outputs["Object"], no.inputs["Vector"]); n.links.new(no.outputs[0], b.inputs["Height"]); n.links.new(b.outputs[0], p.inputs["Normal"])
    return m
dark, cloth, trim = mat("trav-dark", (0.012, 0.016, 0.02)), mat("trav-cloth", (0.035, 0.055, 0.068), 0.9, 0.5), mat("trav-trim", (0.10, 0.14, 0.15), 0.8, 0.5)
straw, wood = mat("trav-straw", (0.20, 0.17, 0.115), 0.8, 0.6, 120), mat("trav-wood", (0.05, 0.042, 0.035), 0.6, 0.5, 60)
body.data.materials.clear(); body.data.materials.append(dark)
def mesh(name, verts, faces, m, smooth=True):
    me = bpy.data.meshes.new(name); me.from_pydata([tuple(map(float, q)) for q in verts], [], [tuple(map(int, f)) for f in faces]); me.materials.append(m)
    if smooth: me.polygons.foreach_set("use_smooth", [True] * len(me.polygons))
    o = bpy.data.objects.new(name, me); sc.collection.objects.link(o); return o
def rings(prof, seg, fold=None, m=None, name="r", open_=False):
    vs = []
    for i, (r, z, sx, sy) in enumerate(prof):
        for k in range(seg):
            t = k / seg * 2 * math.pi; f = fold(t, i / (len(prof) - 1)) if fold else 1
            vs.append((math.cos(t) * r * sx * f, math.sin(t) * r * sy * f, z))
    fs = [(i * seg + k, i * seg + (k + 1) % seg, (i + 1) * seg + (k + 1) % seg, (i + 1) * seg + k) for i in range(len(prof) - 1) for k in range(seg)]
    return mesh(name, vs, fs, m)
# hakama: wide pleated trousers read as one skirt from behind
rings([(0.135 + 0.125 * t ** 1.1, 1.06 - 0.985 * t, 1.12, 0.86) for t in np.linspace(0, 1, 26)], 160, lambda t, h: 1 + 0.075 * h ** 0.6 * abs(math.sin(t * 9)) ** 0.7 - 0.25 * h * math.exp(-(math.sin(t - math.pi / 2) / 0.12) ** 2) * (math.sin(t) < 0), cloth, "hakama")
rings([(0.140, 1.10, 1.12, 0.80), (0.146, 1.08, 1.12, 0.80), (0.146, 1.00, 1.12, 0.80), (0.140, 0.98, 1.12, 0.80)], 64, None, trim, "sash")
rings([(0.088, 1.44, 1.15, 1.0), (0.108, 1.47, 1.1, 1.0), (0.104, 1.52, 1.05, 1.0), (0.092, 1.565, 1.0, 1.0), (0.082, 1.56, 1.0, 1.0)], 64, lambda t, h: 1 + 0.03 * math.sin(t * 5 + h * 4), trim, "scarf").location = (0, 0.035, 0)
# cape: a cone of cloth over the shoulders, then let physics drape it in a side wind
seg, rows = 132, 50
top = [(0.085, 1.500), (0.125, 1.475), (0.195, 1.445)]
prof = top + [(0.225 + 0.300 * t, 1.43 - 1.02 * t) for t in np.linspace(0.02, 1, rows)]
cape = rings([(r, z, 1.18, 0.96) for r, z in prof], seg, lambda t, h: 1 + 0.05 * h * math.sin(t * 11), cloth, "cape")
g = cape.vertex_groups.new(name="pin"); g.add(list(range(seg * 2)), 1.0, "REPLACE"); g.add(list(range(seg * 2, seg * 3)), 0.6, "REPLACE")
body.modifiers.new("c", "COLLISION"); body.collision.thickness_outer = 0.012; body.collision.cloth_friction = 12
for n in ("hakama", "sash"):
    o = bpy.data.objects[n]; o.modifiers.new("c", "COLLISION"); o.collision.thickness_outer = 0.01
c = cape.modifiers.new("cloth", "CLOTH"); s = c.settings
s.quality, s.mass, s.tension_stiffness, s.compression_stiffness, s.shear_stiffness, s.bending_stiffness = 5, 0.22, 18, 18, 6, 0.35
s.vertex_group_mass, s.pin_stiffness, s.air_damping = "pin", 1.0, 1.2
c.collision_settings.use_self_collision, c.collision_settings.distance_min, c.collision_settings.self_distance_min, c.collision_settings.collision_quality = True, 0.010, 0.008, 2
bpy.ops.object.effector_add(type="WIND", location=(1.5, -0.3, 1.0), rotation=(0, math.radians(-97), math.radians(14))); w = bpy.context.object; w.field.strength, w.field.noise, w.field.flow = 230, 1.6, 0.5
bpy.ops.object.effector_add(type="TURBULENCE", location=(0, 0, 0.8)); t = bpy.context.object; t.field.strength, t.field.size = 6, 0.4
end = 44; sc.frame_end = end; c.point_cache.frame_end = end
for f in range(1, end + 1): sc.frame_set(f)
dg = bpy.context.evaluated_depsgraph_get(); done = bpy.data.meshes.new_from_object(cape.evaluated_get(dg))
new = bpy.data.objects.new("cape-set", done); sc.collection.objects.link(new); bpy.data.objects.remove(cape)
for o in (w, t): bpy.data.objects.remove(o)
for n in ("hakama", "sash"): bpy.data.objects[n].modifiers.clear()
body.modifiers.clear()
new.modifiers.new("t", "SOLIDIFY").thickness = 0.007; ss = new.modifiers.new("s", "SUBSURF"); ss.levels = ss.render_levels = 2
bb = np.array([v.co for v in done.vertices]); print("CAPE", bb.min(0), bb.max(0))
# kasa: a woven straw hat, tilted a little from the head itself. A band inside it rests on the head and holds the crown LIFT above it
LIFT = 0.045
head = float(v[:, 2].max()); skull = v[v[:, 2] > head - 0.12]; top = skull[skull[:, 2] > head - 0.06]
hv, seg, over = [], 120, 7
prof = [(0, 0.085), (0.02, 0.083), (0.08, 0.056), (0.17, 0.006), (0.26, -0.052), (0.315, -0.092), (0.318, -0.098), (0.312, -0.099), (0.25, -0.055), (0.17, -0.003), (0.08, 0.047), (0.02, 0.074), (0.0, 0.076)]
for r, z in prof:
    for k in range(seg):
        t = k / seg * 2 * math.pi
        hv.append((math.cos(t) * r, math.sin(t) * r, z + 0.0025 * (k % 2) * (r > 0.03)))
hf = [(i * seg + k, i * seg + (k + 1) % seg, (i + 1) * seg + (k + 1) % seg, (i + 1) * seg + k) for i in range(len(prof) - 1) for k in range(seg)]
hat = mesh("kasa", hv, hf, straw)
hat.rotation_euler = (math.radians(4), math.radians(2), 0); hat.location = ((top[:, 0].min() + top[:, 0].max()) / 2, (top[:, 1].min() + top[:, 1].max()) / 2, head)
bpy.context.view_layer.update()
lining = BVHTree.FromPolygons([hat.matrix_world @ Vector(q) for q in hv], hf[over * seg:]); up = Vector((0, 0, 1))
drop = min(d for d in (lining.ray_cast(Vector(map(float, q)), up)[3] for q in skull) if d is not None) - LIFT
hat.location.z -= drop; print("HAT let down by", round(drop, 3))
bx, by = (top[:, 0].max() - top[:, 0].min()) / 2 + 0.004, (top[:, 1].max() - top[:, 1].min()) / 2 + 0.004
foot = [Vector((hat.location.x + math.cos(k / 64 * 2 * math.pi) * bx, hat.location.y + math.sin(k / 64 * 2 * math.pi) * by, head - 0.062)) for k in range(64)]
mesh("band", foot + [q + up * (lining.ray_cast(q, up)[3] - drop + 0.001) for q in foot], [(k, (k + 1) % 64, (k + 1) % 64 + 64, k + 64) for k in range(64)], trim)
# staff in the right hand, planted on the ground, with a lantern hung from its crook
hand = v[np.argmax(v[:, 0])] if True else None
palm = v[(v[:, 0] > v[:, 0].max() - 0.12)].mean(0); print("PALM", palm)
def tube(name, pts, r, m, seg=12):
    cu = bpy.data.curves.new(name, "CURVE"); cu.dimensions, cu.bevel_depth, cu.bevel_resolution = "3D", 1.0, 3
    sp = cu.splines.new("POLY"); sp.points.add(len(pts) - 1)
    for p, q in zip(sp.points, pts): p.co = (*q, 1)
    for i, p in enumerate(sp.points): p.radius = r[i] if hasattr(r, "__len__") else r
    cu.use_fill_caps = True; cu.materials.append(m); o = bpy.data.objects.new(name, cu); sc.collection.objects.link(o); return o
x, y = float(palm[0]), float(palm[1])
crook = [(x, y, 0.0), (x, y, 0.7), (x + 0.004, y, 1.4), (x + 0.006, y, 2.12)] + [(x + 0.006 + 0.13 * (1 - math.cos(t)), y, 2.12 + 0.13 * math.sin(t)) for t in np.linspace(0.3, 2.75, 14)]
tube("staff", crook, [0.016] * 4 + [0.014 - 0.0005 * i for i in range(14)], wood)
tip = Vector(crook[-1]); tube("cord", [tip, tip - Vector((0, 0, 0.10))], 0.0025, trim)
L = tip - Vector((0, 0, 0.10)); 
for z, r, h in ((0.0, 0.058, 0.016), (-0.235, 0.062, 0.016)):
    rings([(0.001, L.z + z, 1, 1), (r, L.z + z, 1, 1), (r, L.z + z - h, 1, 1), (0.001, L.z + z - h, 1, 1)], 24, None, wood, "cap").location = (L.x, L.y, 0)
for k in range(6):
    t = k / 6 * 2 * math.pi; p = Vector((L.x + math.cos(t) * 0.057, L.y + math.sin(t) * 0.057, L.z)); tube("rib", [p - Vector((0, 0, 0.012)), p - Vector((0, 0, 0.24))], 0.0035, wood)
paper = mat("trav-paper", (0.8, 1, 0.94)); p = paper.node_tree.nodes["Principled BSDF"]; p.inputs["Emission Color"].default_value = (0.72, 1.0, 0.90, 1); p.inputs["Emission Strength"].default_value = 9
rings([(0.050, L.z - 0.012, 1, 1), (0.053, L.z - 0.12, 1, 1), (0.050, L.z - 0.238, 1, 1)], 24, None, paper, "paper").location = (L.x, L.y, 0)
e = bpy.data.objects.new("flame", None); e.location = L - Vector((0, 0, 0.13)); sc.collection.objects.link(e)
for o in sc.collection.objects:
    if o.type == "MESH" and o.name == body.name:
        bpy.context.view_layer.objects.active = o
bpy.ops.file.pack_all(); bpy.ops.wm.save_as_mainfile(filepath=a[1])
if len(a) > 2:
    cam = bpy.data.objects.new("cam", bpy.data.cameras.new("cam")); sc.collection.objects.link(cam); sc.camera = cam; cam.data.lens = 60
    cam.location = (0.9, 4.6, 1.5); cam.rotation_euler = (cam.location - Vector((0.1, 0, 1.12))).to_track_quat("Z", "Y").to_euler()
    for loc, en, col, size in (((-3, -4, 3), 700, (0.75, 0.9, 1), 1.5), ((3, 4, 3), 420, (0.55, 0.8, 0.9), 3)):
        l = bpy.data.lights.new("l", "AREA"); l.energy, l.color, l.size = en, col, size; o = bpy.data.objects.new("l", l); o.location = loc; o.rotation_euler = (o.location - Vector((0, 0, 1))).to_track_quat("Z", "Y").to_euler(); sc.collection.objects.link(o)
    r = sc.render; r.engine = "CYCLES"; sc.cycles.samples = 48; r.resolution_x, r.resolution_y = 800, 900; r.filepath = a[2]
    pr = bpy.context.preferences.addons["cycles"].preferences; pr.compute_device_type = "OPTIX"; pr.get_devices(); [setattr(d, "use", d.type == "OPTIX") for d in pr.devices]; sc.cycles.device = "GPU"
    bpy.ops.render.render(write_still=True)

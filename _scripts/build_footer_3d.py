import bpy, os
from math import pi
from mathutils import Vector

BASE = r"C:\Users\User\Desktop\Anima Studio"
FONT = os.path.join(BASE, "_scripts", "fonts", "Inter3-SemiBold.otf")
MASCOT = os.path.join(BASE, "assets", "mascotte", "yeti_web.glb")  # version optimisée (60k tris)
OUT_DIR = os.path.join(BASE, "assets", "mascotte")
os.makedirs(OUT_DIR, exist_ok=True)
OUT_GLB = os.path.join(OUT_DIR, "anima_footer_3d.glb")
PREVIEW = os.path.join(OUT_DIR, "footer_3d_preview.png")

# ── Monde final (Blender, Z-up) : lettres DEBOUT — largeur = X, hauteur = Z,
#    profondeur = Y (faces avant vers -Y). L'export Blender→glTF (Z-up→Y-up)
#    donnera alors un wordmark vertical correct pour three.js. ──
CAP_H = 2.0
CAP_RATIO = 0.7276              # Inter : cap/em — pour le cadrage (boîte 1 em)
EM = CAP_H / CAP_RATIO          # 2.749 unités = la boîte 15.25vw du CSS
EXTRUDE = 0.07
BEVEL = 0.009

bpy.ops.wm.read_factory_settings(use_empty=True)
font = bpy.data.fonts.load(FONT)

def make_text(body, size):
    cu = bpy.data.curves.new("probe", 'FONT')
    cu.body = body
    cu.font = font
    cu.size = size
    cu.align_x = 'LEFT'
    cu.extrude = EXTRUDE
    cu.bevel_depth = BEVEL
    cu.bevel_resolution = 2
    cu.resolution_u = 2
    ob = bpy.data.objects.new("probe", cu)
    bpy.context.scene.collection.objects.link(ob)
    bpy.context.view_layer.objects.active = ob
    ob.select_set(True)
    bpy.ops.object.convert(target='MESH')
    return ob

# ═══════════════ CALIBRATION (Blender 5.3 lit l'upm d'Inter de travers) ═══════════════
probe = make_text("H", 1.0)
cap_per_unit = max(v.co.y for v in probe.data.vertices)   # texte à plat : hauteur = Y
FONT_SIZE = CAP_H / cap_per_unit
probe_mesh = probe.data
bpy.data.objects.remove(probe)
bpy.data.meshes.remove(probe_mesh)
print(f"[CALIB] cap/unit={cap_per_unit:.4f} -> FONT_SIZE={FONT_SIZE:.3f}")

# ═══════════════ LETTRES (créées à plat puis redressées) ═══════════════
letters = make_text("ANIMA STUDIO", FONT_SIZE)
letters.rotation_euler = (pi / 2, 0, 0)      # (x,y,z) -> (x,-z,y) : debout, face vers -Y
bpy.context.view_layer.objects.active = letters
letters.select_set(True)
bpy.ops.object.transform_apply(rotation=True)
letters.name = "Letters"

mat_letters = bpy.data.materials.new("LetterMat")
mat_letters.use_nodes = True
bsdf = mat_letters.node_tree.nodes["Principled BSDF"]
bsdf.inputs["Base Color"].default_value = (0.906, 0.894, 0.871, 1.0)  # #e7e4de
bsdf.inputs["Roughness"].default_value = 0.85
letters.data.materials.append(mat_letters)

me = letters.data
front_y = min(v.co.y for v in me.vertices)   # les faces avant regardent -Y
xs_all = [v.co.x for v in me.vertices]
ink_x0, ink_x1 = min(xs_all), max(xs_all)
mins = Vector((1e9,) * 3); maxs = Vector((-1e9,) * 3)
for c in letters.bound_box:
    w = letters.matrix_world @ Vector(c)
    mins = Vector(map(min, mins, w)); maxs = Vector(map(max, maxs, w))
letters_w = maxs.x - mins.x
offset_x = -mins.x - letters_w / 2
print(f"[LETTERS] width={letters_w:.3f} capTopZ={maxs.z:.3f} frontY={front_y:.4f}")

# ═══════════════ GLYPHES (projection x le long des arêtes) ═══════════════
import numpy as np
step = 0.02
cols = int((ink_x1 - ink_x0) / step) + 1
occ = np.zeros(cols, dtype=bool)
for e in me.edges:
    xa = me.vertices[e.vertices[0]].co.x
    xb = me.vertices[e.vertices[1]].co.x
    for c in range(max(0, int((min(xa, xb) - ink_x0) / step)),
                   min(cols - 1, int((max(xa, xb) - ink_x0) / step)) + 1):
        occ[c] = True
glyphs = []
g0 = None
for c in range(cols):
    if occ[c] and g0 is None:
        g0 = c
    elif not occ[c] and g0 is not None and c * step - g0 * step > 0.12:
        glyphs.append((ink_x0 + g0 * step, ink_x0 + c * step)); g0 = None
if g0 is not None:
    glyphs.append((ink_x0 + g0 * step, ink_x1))
print(f"[GLYPHS] {len(glyphs)}")
assert len(glyphs) == 11, "11 glyphes attendus (ANIMA STUDIO)"
gA0, gA1 = glyphs[4]            # dernier « A » de ANIMA

# ═══════════════ BARRE DU « A » DU MILIEU (raycast dans ce glyphe) ═══════════════
rows = int((0.95 * CAP_H - 0.25 * CAP_H) / step) + 1
gc0 = int((gA0 - ink_x0) / step); gc1 = int((gA1 - ink_x0) / step)
qualifying = []                  # (z, x0, x1)
for r in range(rows):
    zz = 0.25 * CAP_H + r * step
    run = None
    for c in range(gc0, gc1 + 1):
        xx = ink_x0 + c * step
        ok, _l, _n, _i = letters.ray_cast((xx, front_y - 0.02, zz), (0, 1, 0), distance=0.25)
        if ok and run is None:
            run = xx
        elif not ok and run is not None:
            if CAP_H * 0.5 < xx - run < CAP_H * 0.9:
                qualifying.append((zz, run, xx))
            run = None
    if run is not None and CAP_H * 0.5 < (ink_x0 + gc1 * step) - run < CAP_H * 0.9:
        qualifying.append((zz, run, ink_x0 + gc1 * step))
assert qualifying, "aucune barre détectée dans le A"
bar_z = max(q[0] for q in qualifying)                    # bord supérieur de la barre
top_row = [q for q in qualifying if q[0] > bar_z - 2 * step]
bx0 = min(q[1] for q in top_row); bx1 = max(q[2] for q in top_row)
bar_cx = (bx0 + bx1) / 2
print(f"[BAR] barTopZ={bar_z:.3f} centreX(local)={bar_cx:.3f} largeur={bx1 - bx0:.3f}")

# ═══════════════ MASCOTTE ═══════════════
bpy.ops.import_scene.gltf(filepath=MASCOT)
meshes = [o for o in bpy.context.scene.objects
          if o.type == 'MESH' and o.name != "Letters"]   # ne JAMAIS fusionner les lettres !
assert meshes, "aucun mesh de mascotte importé"
bpy.ops.object.select_all(action='DESELECT')
for o in meshes:
    o.select_set(True)
bpy.context.view_layer.objects.active = meshes[0]
if len(meshes) > 1:
    bpy.ops.object.join()
yeti = bpy.context.view_layer.objects.active
yeti.name = "Yeti"

mmins = Vector((1e9,) * 3); mmaxs = Vector((-1e9,) * 3)
for c in yeti.bound_box:
    w = yeti.matrix_world @ Vector(c)
    mmins = Vector(map(min, mmins, w)); mmaxs = Vector(map(max, mmaxs, w))
m_size = mmaxs - mmins
fit = (CAP_H * 0.55) / m_size.z   # le yeti importé est déjà debout (Z-up)
yeti.scale = (fit, fit, fit)
bpy.context.view_layer.objects.active = yeti
bpy.ops.object.transform_apply(scale=True)
mmins = Vector((1e9,) * 3); mmaxs = Vector((-1e9,) * 3)
for c in yeti.bound_box:
    w = yeti.matrix_world @ Vector(c)
    mmins = Vector(map(min, mmins, w)); mmaxs = Vector(map(max, mmaxs, w))
half_d = (mmaxs.y - mmins.y) / 2
# pieds à l'origine, centré en x et en profondeur
yeti.location = (-(mmins.x + mmaxs.x) / 2, -(mmins.y + mmaxs.y) / 2, -mmins.z)
bpy.ops.object.transform_apply(location=True)
# assis sur la barre : pieds posés, corps légèrement devant les lettres (y plus négatif)
sit_z = bar_z - CAP_H * 0.02
yeti.location = (bar_cx, front_y - half_d * 0.35, sit_z)
print(f"[YETI] pos=({bar_cx:.3f},{front_y - half_d*0.35:.3f},{sit_z:.3f}) h=1.1")

# ═══════════════ CADRAGE (repère exact pour three.js) ═══════════════
FRUSTUM_W = letters_w * 1.004
letters.location.x += offset_x
yeti.location.x += offset_x
CAM_Z = EM / 2 - EM * 0.1364      # cadre z ∈ [-0.375, 2.374] : ligne de base à 86.4 %
print(f"[FRAME] frustumW={FRUSTUM_W:.3f} frustumH={EM:.3f} camZ={CAM_Z:.3f}")

cam_data = bpy.data.cameras.new("Cam")
cam_data.type = 'ORTHO'
cam_data.ortho_scale = FRUSTUM_W
cam = bpy.data.objects.new("Cam", cam_data)
cam.location = (0, -10, CAM_Z)
cam.rotation_euler = (pi / 2, 0, 0)   # regarde vers +Y (les lettres)
bpy.context.scene.collection.objects.link(cam)
bpy.context.scene.camera = cam

world = bpy.data.worlds.new("World"); bpy.context.scene.world = world
world.use_nodes = True
world.node_tree.nodes["Background"].inputs[0].default_value = (0.961, 0.949, 0.929, 1)
world.node_tree.nodes["Background"].inputs[1].default_value = 1.0

light_objs = []
def add_area(name, loc, energy, target=(0, 0, 0.8)):
    ld = bpy.data.lights.new(name, 'AREA')
    ld.energy = energy
    ld.size = 7
    lo = bpy.data.objects.new(name, ld)
    lo.location = loc
    d = Vector(target) - Vector(loc)
    lo.rotation_euler = d.to_track_quat('-Z', 'Y').to_euler()
    bpy.context.scene.collection.objects.link(lo)
    light_objs.append(lo)

add_area("key", (-3.5, -9, 6), 4200)     # venant du haut-gauche AVANT : ombre du yeti visible
add_area("fill", (7, -7, 8), 1500)

scene = bpy.context.scene
scene.render.engine = 'CYCLES'
scene.cycles.samples = 96
aspect = FRUSTUM_W / EM
scene.render.resolution_x = 1800
scene.render.resolution_y = int(1800 / aspect)
scene.render.image_settings.file_format = 'PNG'
scene.render.filepath = PREVIEW
bpy.ops.render.render(write_still=True)

# ═══════════════ EXPORT (sans caméra/lumières) ═══════════════
for ob in [cam] + light_objs:
    bpy.context.scene.collection.objects.unlink(ob)
bpy.ops.export_scene.gltf(filepath=OUT_GLB, export_format='GLB', export_image_format='AUTO')
print(f"[DONE] glb={os.path.getsize(OUT_GLB)//1024} KB")

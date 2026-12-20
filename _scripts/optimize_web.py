import bpy, os
from mathutils import Vector

GLB = r"C:\Users\User\Desktop\Anima Studio\vrai Meshy_AI_Fluffy_Little_Yeti_20261220_texture.glb"
OUT_DIR = r"C:\Users\User\Desktop\Anima Studio\assets\mascotte"
os.makedirs(OUT_DIR, exist_ok=True)
WEB_GLB = os.path.join(OUT_DIR, "yeti_web.glb")
TARGET_TRIS = 60000

bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=GLB)

meshes = [o for o in bpy.context.scene.objects if o.type == 'MESH']
bpy.ops.object.select_all(action='DESELECT')
for o in meshes:
    o.select_set(True)
bpy.context.view_layer.objects.active = meshes[0]
if len(meshes) > 1:
    bpy.ops.object.join()
obj = bpy.context.view_layer.objects.active

# ---------- rendu 1 : version originale texturée (contrôle) ----------
mins = Vector((1e9,) * 3); maxs = Vector((-1e9,) * 3)
for c in obj.bound_box:
    w = obj.matrix_world @ Vector(c)
    mins = Vector(map(min, mins, w)); maxs = Vector(map(max, maxs, w))
center = (mins + maxs) / 2
size = max((maxs - mins).length, 0.001)
height = maxs.z - mins.z

world = bpy.data.worlds.new("World"); bpy.context.scene.world = world
world.use_nodes = True
world.node_tree.nodes["Background"].inputs[0].default_value = (0.063, 0.063, 0.075, 1)

def add_light(name, loc, energy):
    ld = bpy.data.lights.new(name, 'AREA'); ld.energy = energy; ld.size = size * 1.5
    lo = bpy.data.objects.new(name, ld); lo.location = loc
    lo.rotation_euler = (center - loc).to_track_quat('-Z', 'Y').to_euler()
    bpy.context.scene.collection.objects.link(lo)

add_light("key", center + Vector((size, -size * 1.2, size * 1.5)), size * size * 60)
add_light("fill", center + Vector((-size * 1.4, -size, size * 0.5)), size * size * 20)
add_light("rim", center + Vector((0, size, size * 0.4)), size * size * 30)

cam_data = bpy.data.cameras.new("Cam"); cam = bpy.data.objects.new("Cam", cam_data)
bpy.context.scene.collection.objects.link(cam)
bpy.context.scene.camera = cam
scene = bpy.context.scene
scene.render.engine = 'CYCLES'
scene.cycles.samples = 64
scene.render.resolution_x = 1280
scene.render.resolution_y = 1280
scene.render.image_settings.file_format = 'PNG'

cam.location = center + Vector((size * 0.55, -size * 0.9, size * 0.35))
cam.rotation_euler = (center - cam.location).to_track_quat('-Z', 'Y').to_euler()
scene.render.filepath = os.path.join(OUT_DIR, "texture_originale.png")
bpy.ops.render.render(write_still=True)

# ---------- décimation 60k ----------
tris_before = sum(len(p.vertices) - 2 for p in obj.data.polygons)
ratio = TARGET_TRIS / tris_before
mod = obj.modifiers.new("Decimate", 'DECIMATE')
mod.ratio = ratio
bpy.context.view_layer.objects.active = obj
bpy.ops.object.modifier_apply(modifier="Decimate")
tris_after = sum(len(p.vertices) - 2 for p in obj.data.polygons)

# lissage pour atténuer le facettage (la normal map fait le reste)
bpy.ops.object.shade_smooth()
try:
    bpy.ops.object.shade_auto_smooth(angle=0.7)
except Exception:
    pass
print(f"[DECIMATE] {tris_before} -> {tris_after} tris")

# ---------- réduction des textures (max 1024px) ----------
for img in bpy.data.images:
    if img.source == 'FILE' and img.size[0] > 0 and img.size[0] > 1024:
        img.scale(1024, 1024)
        print(f"[TEX] {img.name} -> 1024px")

# ---------- rendus 2 et 3 : version web ----------
cam.location = center + Vector((size * 0.55, -size * 0.9, size * 0.35))
cam.rotation_euler = (center - cam.location).to_track_quat('-Z', 'Y').to_euler()
scene.render.filepath = os.path.join(OUT_DIR, "web_corps.png")
bpy.ops.render.render(write_still=True)

head = Vector((center.x, center.y, maxs.z - height * 0.28))
cam.location = head + Vector((size * 0.25, -size * 0.5, size * 0.12))
cam.rotation_euler = (head - cam.location).to_track_quat('-Z', 'Y').to_euler()
scene.render.filepath = os.path.join(OUT_DIR, "web_visage.png")
bpy.ops.render.render(write_still=True)

# ---------- export GLB web ----------
bpy.ops.export_scene.gltf(filepath=WEB_GLB, export_format='GLB', export_image_format='AUTO')
print(f"[DONE] web_glb={os.path.getsize(WEB_GLB)//1024} KB tris={tris_after}")

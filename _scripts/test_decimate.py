import bpy, os
from mathutils import Vector

GLB = r"C:\Users\User\Desktop\Anima Studio\Meshy_AI_Fluffy_Little_Yeti_20261220_generate.glb"
OUT_DIR = r"C:\Users\User\Desktop\Anima Studio\assets\mascotte"
os.makedirs(OUT_DIR, exist_ok=True)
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

tris_before = sum(len(p.vertices) - 2 for p in obj.data.polygons)
ratio = TARGET_TRIS / tris_before
mod = obj.modifiers.new("Decimate", 'DECIMATE')
mod.ratio = ratio
bpy.context.view_layer.objects.active = obj
bpy.ops.object.modifier_apply(modifier="Decimate")
tris_after = sum(len(p.vertices) - 2 for p in obj.data.polygons)
print(f"[DECIMATE] {tris_before} -> {tris_after} tris (ratio {ratio:.3f})")

# matériau fourrure blanc cassé (placeholder en attendant la texture Meshy)
mat = bpy.data.materials.new("Fur")
mat.use_nodes = True
bsdf = mat.node_tree.nodes["Principled BSDF"]
bsdf.inputs["Base Color"].default_value = (0.93, 0.90, 0.85, 1.0)
bsdf.inputs["Roughness"].default_value = 0.75
for name in ("Sheen Weight", "Sheen"):
    if name in bsdf.inputs:
        bsdf.inputs[name].default_value = 0.4
obj.data.materials.append(mat)

mins = Vector((1e9,) * 3); maxs = Vector((-1e9,) * 3)
for c in obj.bound_box:
    w = obj.matrix_world @ Vector(c)
    mins = Vector(map(min, mins, w)); maxs = Vector(map(max, maxs, w))
center = (mins + maxs) / 2
size = max((maxs - mins).length, 0.001)
height = maxs.z - mins.z

world = bpy.data.worlds.new("World"); bpy.context.scene.world = world
world.use_nodes = True
# fond exact du site ANIMA : #101013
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

# --- rendu 1 : corps entier ---
cam.location = center + Vector((size * 0.55, -size * 0.9, size * 0.35))
cam.rotation_euler = (center - cam.location).to_track_quat('-Z', 'Y').to_euler()
scene.render.filepath = os.path.join(OUT_DIR, "test_web_corps.png")
bpy.ops.render.render(write_still=True)

# --- rendu 2 : gros plan sur la tête (haut du modèle) ---
head = Vector((center.x, center.y, maxs.z - height * 0.28))
cam.location = head + Vector((size * 0.25, -size * 0.5, size * 0.12))
cam.rotation_euler = (head - cam.location).to_track_quat('-Z', 'Y').to_euler()
scene.render.filepath = os.path.join(OUT_DIR, "test_web_visage.png")
bpy.ops.render.render(write_still=True)

# --- export GLB de test pour le web ---
web_glb = os.path.join(OUT_DIR, "_test_web.glb")
bpy.ops.export_scene.gltf(filepath=web_glb, export_format='GLB')
print(f"[DONE] glb={os.path.getsize(web_glb)//1024} KB tris={tris_after}")

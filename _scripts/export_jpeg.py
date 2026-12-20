import bpy, os

GLB = r"C:\Users\User\Desktop\Anima Studio\vrai Meshy_AI_Fluffy_Little_Yeti_20261220_texture.glb"
OUT_DIR = r"C:\Users\User\Desktop\Anima Studio\assets\mascotte"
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

tris_before = sum(len(p.vertices) - 2 for p in obj.data.polygons)
ratio = TARGET_TRIS / tris_before
mod = obj.modifiers.new("Decimate", 'DECIMATE')
mod.ratio = ratio
bpy.context.view_layer.objects.active = obj
bpy.ops.object.modifier_apply(modifier="Decimate")
tris_after = sum(len(p.vertices) - 2 for p in obj.data.polygons)

bpy.ops.object.shade_smooth()
try:
    bpy.ops.object.shade_auto_smooth(angle=0.7)
except Exception:
    pass

for img in bpy.data.images:
    if img.source == 'FILE' and img.size[0] > 0 and img.size[0] > 1024:
        img.scale(1024, 1024)

try:
    bpy.ops.export_scene.gltf(filepath=WEB_GLB, export_format='GLB',
                              export_image_format='JPEG', export_jpeg_quality=92)
except TypeError:
    bpy.ops.export_scene.gltf(filepath=WEB_GLB, export_format='GLB',
                              export_image_format='JPEG')
print(f"[DONE] web_glb={os.path.getsize(WEB_GLB)//1024} KB tris={tris_after}")

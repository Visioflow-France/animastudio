import bpy, os
from mathutils import Vector

GLB = r"C:\Users\User\Desktop\Anima Studio\Meshy_AI_Fluffy_Little_Yeti_20261220_generate.glb"
OUT_DIR = r"C:\Users\User\Desktop\Anima Studio\assets\mascotte"
os.makedirs(OUT_DIR, exist_ok=True)
OUT = os.path.join(OUT_DIR, "preview_blender.png")

bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=GLB)

meshes = [o for o in bpy.context.scene.objects if o.type == 'MESH']
total_tris = 0
for o in meshes:
    dg = bpy.context.evaluated_depsgraph_get()
    me = o.evaluated_get(dg).to_mesh()
    tris = sum(len(p.vertices) - 2 for p in me.polygons)
    total_tris += tris
    print(f"[STATS] {o.name}: verts={len(me.vertices)} tris={tris} "
          f"uv={bool(me.uv_layers)} vcolors={bool(me.color_attributes)} mats={len(o.data.materials)}")
    o.to_mesh_clear()

mins = Vector((1e9,) * 3); maxs = Vector((-1e9,) * 3)
for o in meshes:
    for c in o.bound_box:
        w = o.matrix_world @ Vector(c)
        mins = Vector(map(min, mins, w)); maxs = Vector(map(max, maxs, w))
center = (mins + maxs) / 2
size = max((maxs - mins).length, 0.001)
print(f"[BOUNDS] center={tuple(round(v,3) for v in center)} size={round(size,3)}")

cam_data = bpy.data.cameras.new("Cam"); cam = bpy.data.objects.new("Cam", cam_data)
bpy.context.scene.collection.objects.link(cam)
cam.location = center + Vector((size * 0.55, -size * 0.9, size * 0.35))
cam.rotation_euler = (center - cam.location).to_track_quat('-Z', 'Y').to_euler()
bpy.context.scene.camera = cam

def add_light(name, loc, energy):
    ld = bpy.data.lights.new(name, 'AREA'); ld.energy = energy; ld.size = size * 1.5
    lo = bpy.data.objects.new(name, ld); lo.location = loc
    lo.rotation_euler = (center - loc).to_track_quat('-Z', 'Y').to_euler()
    bpy.context.scene.collection.objects.link(lo)

add_light("key", center + Vector((size, -size * 1.2, size * 1.5)), size * size * 60)
add_light("fill", center + Vector((-size * 1.4, -size, size * 0.5)), size * size * 20)
add_light("rim", center + Vector((0, size, size * 0.4)), size * size * 30)

world = bpy.data.worlds.new("World"); bpy.context.scene.world = world
world.use_nodes = True
world.node_tree.nodes["Background"].inputs[0].default_value = (0.06, 0.06, 0.075, 1)

scene = bpy.context.scene
scene.render.engine = 'CYCLES'
scene.cycles.samples = 64
scene.render.resolution_x = 1280
scene.render.resolution_y = 1280
scene.render.filepath = OUT
scene.render.image_settings.file_format = 'PNG'
bpy.ops.render.render(write_still=True)
print("[DONE] tris_total=" + str(total_tris) + " out=" + OUT)
